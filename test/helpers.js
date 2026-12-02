'use strict';
const http = require('node:http');
const path = require('node:path');
const { loadConfig } = require('../server/config');
const { openDb } = require('../server/db');
const { createApp } = require('../server/app');

async function start(overrides = {}) {
  const config = loadConfig({}, {
    dbPath: ':memory:', quiet: true, adminPhone: '+998901112233', adminPassword: 'AdminPass123', adminName: 'Test Admin',
    publicDir: path.join(__dirname, '..', 'public'),
    limits: {
      api: { windowMs: 60_000, max: 100000 },
      register: { windowMs: 60_000, max: 100000 },
      loginIpFail: { windowMs: 60_000, max: 100000 },
      book: { windowMs: 60_000, max: 100000 },
      cancel: { windowMs: 60_000, max: 100000 },
      ticket: { windowMs: 60_000, max: 100000 },
      ticketMsg: { windowMs: 60_000, max: 100000 },
      password: { windowMs: 60_000, max: 100000 },
      loginPhoneFail: { windowMs: 60_000, max: 5 },
    },
    ...overrides,
  });
  const db = openDb(config.dbPath);
  const app = createApp(config, db);
  await app.repo.ensureAdmin({ phone: config.adminPhone, name: config.adminName, password: config.adminPassword });
  const server = http.createServer((req, res) => { app.handler(req, res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  /** Alohida "brauzer": o'z cookie-si bilan. */
  const client = () => {
    let cookie = '';
    const c = async (method, url, body, headers = {}) => {
      const r = await call(method, url, body, { ...(cookie ? { Cookie: cookie } : {}), ...headers });
      const sc = r.headers.get('set-cookie');
      if (sc) { const kv = sc.split(';')[0]; cookie = kv.endsWith('=') ? '' : kv; }
      return r;
    };
    return c;
  };
  const stop = () => new Promise((r) => { app.close(); server.close(() => { db.close(); r(); }); });
  return { base, call, client, stop, db, app, config, port: server.address().port };
}

/** Birinchi bo'sh vaqtni topadi (shifokor, kun va vaqt). */
async function firstFree(call, doctorId = 'd1', skip = 0) {
  const { json } = await call('GET', `/api/doctors/${doctorId}/availability?days=14`);
  let n = 0;
  for (const day of json.days) for (const s of day.slots) if (s.free && n++ >= skip) return { date: day.date, time: s.time };
  throw new Error('bo‘sh vaqt topilmadi');
}

module.exports = { start, firstFree };
