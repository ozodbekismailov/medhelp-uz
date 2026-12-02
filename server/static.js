'use strict';
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const ALIASES = { '/': '/index.html', '/admin': '/admin.html' };

/** public/ papkasidagi fayllarni xavfsiz tarzda beradi. Qaytaradi: true (javob berildi) yoki false (topilmadi). */
function createStatic(rootDir) {
  const root = fs.realpathSync(rootDir);

  return function serve(req, res, rawPath) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return 'method';
    let rel = ALIASES[rawPath] || rawPath;
    try { rel = decodeURIComponent(rel); } catch { return false; }
    if (rel.includes('\0') || rel.split('/').some((s) => s.startsWith('.'))) return false;

    let full = path.join(root, rel);
    if (full !== root && !full.startsWith(root + path.sep)) return false;
    let st;
    try {
      full = fs.realpathSync(full);
      if (full !== root && !full.startsWith(root + path.sep)) return false;
      st = fs.statSync(full);
      if (st.isDirectory()) { full = path.join(full, 'index.html'); st = fs.statSync(full); }
    } catch { return false; }
    if (!st.isFile()) return false;

    const type = MIME[path.extname(full).toLowerCase()] || 'application/octet-stream';
    const lastModified = st.mtime.toUTCString();
    const headers = {
      'Content-Type': type,
      'Last-Modified': lastModified,
      'Cache-Control': 'no-cache',
    };
    const ims = req.headers['if-modified-since'];
    if (ims && new Date(ims).getTime() >= Math.floor(st.mtimeMs / 1000) * 1000) {
      res.writeHead(304, headers);
      res.end();
      return true;
    }
    headers['Content-Length'] = st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return true; }
    const stream = fs.createReadStream(full);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
    return true;
  };
}

module.exports = { createStatic };
