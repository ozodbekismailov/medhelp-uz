'use strict';
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');

/** .env faylini oddiy usulda o'qiydi (tashqi paketsiz). Mavjud env o'zgaruvchilarni o'zgartirmaydi. */
function loadDotEnv(file = path.join(root, '.env')) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}

function int(v, d) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
}

function loadConfig(env = process.env, overrides = {}) {
  return {
    root,
    port: int(env.PORT, 3000),
    host: env.HOST || '127.0.0.1',
    dbPath: env.DB_PATH || path.join(root, 'data', 'medhelp.db'),
    publicDir: path.join(root, 'public'),
    adminPhone: env.ADMIN_PHONE || '',
    adminPassword: env.ADMIN_PASSWORD || '',
    adminName: env.ADMIN_NAME || 'Administrator',
    cookieSecure: env.COOKIE_SECURE === '1',
    sessionDays: 14,
    tz: env.APP_TZ || 'Asia/Tashkent',
    trustProxy: env.TRUST_PROXY === '1',
    quiet: env.QUIET === '1',
    horizonDays: 14,
    maxActivePerUser: 5,
    maxOpenTickets: 10,
    limits: {
      api: { windowMs: 60_000, max: 300 },
      register: { windowMs: 3_600_000, max: 10 },
      loginIpFail: { windowMs: 900_000, max: 30 },
      loginPhoneFail: { windowMs: 900_000, max: 8 },
      book: { windowMs: 3_600_000, max: 20 },
      cancel: { windowMs: 3_600_000, max: 30 },
      ticket: { windowMs: 3_600_000, max: 10 },
      ticketMsg: { windowMs: 3_600_000, max: 60 },
      password: { windowMs: 900_000, max: 10 },
    },
    ...overrides,
  };
}

module.exports = { loadConfig, loadDotEnv, root };
