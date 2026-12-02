'use strict';

class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function send(res, status, body, headers = {}) {
  const data = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(data);
}

function sendError(res, err) {
  const body = { error: { code: err.code, message: err.message, ...(err.extra || {}) } };
  const headers = {};
  if (err.extra && err.extra.retryAfter) headers['Retry-After'] = String(err.extra.retryAfter);
  if (err.status === 413) headers.Connection = 'close';
  send(res, err.status, body, headers);
}

/** JSON tanani o'qiydi (hajm chegarasi bilan). */
function readJson(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const ct = String(req.headers['content-type'] || '');
    if (!/^application\/json\b/i.test(ct)) {
      return reject(new HttpError(415, 'unsupported_media_type', 'Content-Type application/json bo‘lishi kerak.'));
    }
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', (c) => {
      if (done) return;
      size += c.length;
      if (size > limit) {
        done = true;
        chunks.length = 0;
        reject(new HttpError(413, 'too_large', 'So‘rov hajmi juda katta.'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (done) return;
      done = true;
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null');
        resolve(v);
      } catch {
        reject(new HttpError(400, 'bad_json', 'So‘rov formati noto‘g‘ri (JSON).'));
      }
    });
    req.on('error', (e) => { if (!done) { done = true; reject(e); } });
  });
}

class Router {
  constructor() { this.routes = []; }
  add(method, pattern, handler, opts = {}) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([A-Za-z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    this.routes.push({ method, re, keys, handler, opts });
  }
  get(p, h, o) { this.add('GET', p, h, o); }
  post(p, h, o) { this.add('POST', p, h, o); }
  put(p, h, o) { this.add('PUT', p, h, o); }
  match(method, pathname) {
    const allowed = [];
    for (const r of this.routes) {
      const m = r.re.exec(pathname);
      if (!m) continue;
      if (r.method === method) {
        const params = {};
        try { r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); }
        catch { throw new HttpError(400, 'bad_path', 'Manzil noto‘g‘ri.'); }
        return { route: r, params };
      }
      allowed.push(r.method);
    }
    return { allowed };
  }
}

/** Oddiy xotirada ishlaydigan "fixed window" cheklovchi. */
function createLimiter({ windowMs, max }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, 60_000);
  timer.unref();
  const live = (key) => {
    const v = hits.get(key);
    return v && v.reset > Date.now() ? v : null;
  };
  return {
    /** Urinishni sanaydi. ok=false bo'lsa chegaradan oshgan. */
    hit(key) {
      const now = Date.now();
      let v = live(key);
      if (!v) { v = { count: 0, reset: now + windowMs }; hits.set(key, v); }
      v.count += 1;
      return { ok: v.count <= max, retryAfter: Math.max(1, Math.ceil((v.reset - now) / 1000)) };
    },
    /** Sanamasdan tekshiradi: chegaraga yetgan bo'lsa blocked=true. */
    peek(key) {
      const v = live(key);
      return { blocked: !!v && v.count >= max, retryAfter: v ? Math.max(1, Math.ceil((v.reset - Date.now()) / 1000)) : 0 };
    },
    /** Kalit bo'yicha hisobni tozalaydi (masalan, muvaffaqiyatli kirishdan keyin). */
    reset(key) { hits.delete(key); },
    close() { clearInterval(timer); },
  };
}

module.exports = { HttpError, send, sendError, readJson, Router, createLimiter };
