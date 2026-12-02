'use strict';
const { Router, HttpError, send, sendError, readJson, createLimiter } = require('./http-utils');
const { createRepo, normalizePhone } = require('./repo');
const { createStatic } = require('./static');
const auth = require('./auth');

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function createApp(config, db) {
  const repo = createRepo(db, config);
  const router = new Router();
  const serveStatic = createStatic(config.publicDir);
  const limiters = Object.fromEntries(Object.entries(config.limits).map(([k, v]) => [k, createLimiter(v)]));

  const clientIp = (req) => {
    if (config.trustProxy) {
      const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (xf) return xf;
    }
    return req.socket.remoteAddress || 'unknown';
  };

  const isSecure = (req) => config.cookieSecure || (config.trustProxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');

  const tooMany = (retryAfter) => new HttpError(429, 'rate_limited', 'So‘rovlar juda ko‘p. Birozdan keyin qayta urinib ko‘ring.', { retryAfter });

  /** Urinishni sanaydi; chegaradan oshsa 429. */
  function limit(name, key) {
    const r = limiters[name].hit(`${key}`);
    if (!r.ok) throw tooMany(r.retryAfter);
  }

  function setCookie(ctx, token) {
    return { 'Set-Cookie': auth.cookieHeader(token, { maxAgeSec: config.sessionDays * 86400, secure: isSecure(ctx.req) }) };
  }
  const clearCookie = (ctx) => ({ 'Set-Cookie': auth.cookieHeader('', { maxAgeSec: 0, secure: isSecure(ctx.req) }) });

  function currentUser(ctx) {
    if (ctx.user === undefined) {
      const token = auth.parseCookies(ctx.req.headers.cookie)[auth.COOKIE] || '';
      ctx.token = token;
      ctx.user = repo.userBySession(token);
    }
    return ctx.user;
  }
  function requireUser(ctx) {
    const u = currentUser(ctx);
    if (!u) throw new HttpError(401, 'unauthorized', 'Avval hisobingizga kiring.');
    return u;
  }
  function requireAdmin(ctx) {
    const u = requireUser(ctx);
    if (u.role !== 'admin') throw new HttpError(403, 'forbidden', 'Bu bo‘lim faqat administratorlar uchun.');
    return u;
  }
  const body = async (ctx) => (await ctx.json()) || {};

  // ---------- ommaviy API ----------
  router.get('/api/health', () => ({ body: { ok: true, time: new Date().toISOString() } }));
  router.get('/api/catalog', () => ({ body: repo.catalog(), headers: { 'Cache-Control': 'public, max-age=60' } }));
  router.get('/api/doctors', (ctx) => ({
    body: { doctors: repo.listDoctors({ spec: ctx.query.get('spec') || '', city: ctx.query.get('city') || '', q: ctx.query.get('q') || '', sort: ctx.query.get('sort') || '' }) },
  }));
  router.get('/api/doctors/:id', (ctx) => {
    const d = repo.getDoctor(ctx.params.id);
    if (!d) throw new HttpError(404, 'doctor_not_found', 'Shifokor topilmadi.');
    return { body: { doctor: d } };
  });
  router.get('/api/doctors/:id/availability', (ctx) => {
    if (!repo.getDoctor(ctx.params.id)) throw new HttpError(404, 'doctor_not_found', 'Shifokor topilmadi.');
    const days = Math.min(Math.max(parseInt(ctx.query.get('days'), 10) || 7, 1), 14);
    return { body: repo.availability(ctx.params.id, days) };
  });

  // ---------- hisob ----------
  router.get('/api/auth/me', (ctx) => {
    const u = currentUser(ctx);
    return { body: { user: u ? repo.userDto(u) : null } };
  });

  router.post('/api/auth/register', async (ctx) => {
    limit('register', ctx.ip);
    const row = await repo.register(await body(ctx));
    const token = repo.createSession(row.id);
    return { status: 201, body: { user: repo.userDto(row) }, headers: setCookie(ctx, token) };
  });

  router.post('/api/auth/login', async (ctx) => {
    const b = await body(ctx);
    const phoneKey = `${normalizePhone(typeof b.phone === 'string' ? b.phone : '') || '-'}`;
    const ipKey = ctx.ip;
    for (const [name, key] of [['loginIpFail', ipKey], ['loginPhoneFail', phoneKey]]) {
      const pk = limiters[name].peek(key);
      if (pk.blocked) throw tooMany(pk.retryAfter);
    }
    const row = await repo.authenticate(b.phone, b.password);
    if (!row) {
      limiters.loginIpFail.hit(ipKey);
      limiters.loginPhoneFail.hit(phoneKey);
      throw new HttpError(401, 'bad_credentials', 'Telefon raqami yoki parol noto‘g‘ri.');
    }
    limiters.loginPhoneFail.reset(phoneKey);
    const token = repo.createSession(row.id);
    return { body: { user: repo.userDto(row) }, headers: setCookie(ctx, token) };
  });

  router.post('/api/auth/logout', (ctx) => {
    currentUser(ctx);
    repo.destroySession(ctx.token);
    return { body: { ok: true }, headers: clearCookie(ctx) };
  });

  router.put('/api/auth/password', async (ctx) => {
    const u = requireUser(ctx);
    limit('password', `u${u.id}`);
    const b = await body(ctx);
    await repo.changePassword(u, b.current, b.next, ctx.token);
    return { body: { ok: true } };
  });

  // ---------- yozilishlar (hisob talab qilinadi) ----------
  router.post('/api/appointments', async (ctx) => {
    const u = requireUser(ctx);
    limit('book', `u${u.id}`);
    return { status: 201, body: { appointment: repo.createAppointment(u, await ctx.json()) } };
  });
  router.get('/api/appointments/mine', (ctx) => ({ body: { appointments: repo.myAppointments(requireUser(ctx)) } }));
  router.post('/api/appointments/cancel', async (ctx) => {
    const u = requireUser(ctx);
    limit('cancel', `u${u.id}`);
    return { body: { appointment: repo.cancelMine(u, (await body(ctx)).code) } };
  });

  // ---------- murojaatlar (foydalanuvchi) ----------
  router.get('/api/tickets', (ctx) => ({ body: { tickets: repo.listTickets(requireUser(ctx)) } }));
  router.post('/api/tickets', async (ctx) => {
    const u = requireUser(ctx);
    limit('ticket', `u${u.id}`);
    return { status: 201, body: repo.createTicket(u, await ctx.json()) };
  });
  router.get('/api/tickets/:id', (ctx) => ({ body: repo.getTicket(requireUser(ctx), ctx.params.id) }));
  router.post('/api/tickets/:id/messages', async (ctx) => {
    const u = requireUser(ctx);
    limit('ticketMsg', `u${u.id}`);
    return { status: 201, body: repo.addMessage(u, ctx.params.id, await ctx.json()) };
  });

  // ---------- admin ----------
  router.get('/api/admin/stats', (ctx) => { requireAdmin(ctx); return { body: repo.adminStats() }; });
  router.get('/api/admin/users', (ctx) => { requireAdmin(ctx); return { body: { users: repo.adminUsers() } }; });
  router.get('/api/admin/appointments', (ctx) => {
    requireAdmin(ctx);
    return { body: { appointments: repo.adminListAppointments({ date: ctx.query.get('date') || '', status: ctx.query.get('status') || '', doctorId: ctx.query.get('doctorId') || '' }) } };
  });
  router.post('/api/admin/appointments/status', async (ctx) => {
    requireAdmin(ctx);
    const b = await body(ctx);
    return { body: { appointment: repo.adminSetAppointmentStatus(b.code, b.status) } };
  });
  router.get('/api/admin/tickets', (ctx) => {
    requireAdmin(ctx);
    return { body: { tickets: repo.adminListTickets({ status: ctx.query.get('status') || '' }) } };
  });
  router.get('/api/admin/tickets/:id', (ctx) => { requireAdmin(ctx); return { body: repo.adminGetTicket(ctx.params.id) }; });
  router.post('/api/admin/tickets/:id/reply', async (ctx) => {
    const a = requireAdmin(ctx);
    return { status: 201, body: repo.adminReply(a, ctx.params.id, await ctx.json()) };
  });
  router.post('/api/admin/tickets/:id/status', async (ctx) => {
    requireAdmin(ctx);
    return { body: repo.adminSetTicketStatus(ctx.params.id, (await body(ctx)).status) };
  });

  // ---------- so'rovni qayta ishlash ----------
  /** Boshqa saytdan kelgan o'zgartiruvchi so'rovlarni (CSRF) rad etadi. */
  function checkOrigin(req) {
    if (req.method === 'GET' || req.method === 'HEAD') return;
    const origin = req.headers.origin;
    if (!origin) return;
    let host;
    try { host = new URL(origin).host; } catch { host = null; }
    if (host !== req.headers.host) throw new HttpError(403, 'bad_origin', 'So‘rov manbasi ruxsat etilmagan.');
  }

  async function handler(req, res) {
    const started = Date.now();
    const ip = clientIp(req);
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    const qi = (req.url || '/').indexOf('?');
    const pathname = qi === -1 ? req.url || '/' : req.url.slice(0, qi);
    const query = new URLSearchParams(qi === -1 ? '' : req.url.slice(qi + 1));

    res.on('finish', () => {
      if (!config.quiet) console.log(`${new Date().toISOString()} ${ip} ${req.method} ${pathname} ${res.statusCode} ${Date.now() - started}ms`);
    });

    try {
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        limit('api', ip);
        checkOrigin(req);
        const m = router.match(req.method, pathname);
        if (!m.route) {
          if (m.allowed && m.allowed.length) return sendError(res, new HttpError(405, 'method_not_allowed', 'Bu usul qo‘llab-quvvatlanmaydi.'));
          return sendError(res, new HttpError(404, 'not_found', 'Manzil topilmadi.'));
        }
        const ctx = { req, res, ip, query, params: m.params, json: () => readJson(req) };
        const out = await m.route.handler(ctx);
        return send(res, out.status || 200, out.body, out.headers);
      }
      const r = serveStatic(req, res, pathname);
      if (r === true) return undefined;
      if (r === 'method') return sendError(res, new HttpError(405, 'method_not_allowed', 'Bu usul qo‘llab-quvvatlanmaydi.'));
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — Sahifa topilmadi');
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e);
      console.error('Kutilmagan xato:', e);
      return sendError(res, new HttpError(500, 'internal', 'Serverda xatolik yuz berdi. Keyinroq qayta urinib ko‘ring.'));
    }
  }

  function close() { Object.values(limiters).forEach((l) => l.close()); }

  return { handler, close, repo };
}

module.exports = { createApp };
