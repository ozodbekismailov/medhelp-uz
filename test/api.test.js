'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { start, firstFree } = require('./helpers');
const { addDays, nowInTz, weekday } = require('../server/time');

let t;
before(async () => { t = await start(); });
after(async () => { await t.stop(); });

const reg = (c, n = 1, extra = {}) => c('POST', '/api/auth/register', { name: `Aziz Karimov ${'ABCDEFGH'[n]}`, phone: `+99890123450${n}`, password: 'Parol12345', ...extra });
const adminClient = async () => {
  const c = t.client();
  const r = await c('POST', '/api/auth/login', { phone: '+998 90 111 22 33', password: 'AdminPass123' });
  assert.equal(r.status, 200);
  assert.equal(r.json.user.role, 'admin');
  return c;
};

test('katalogda klinika va dorixonalar yo‘q', async () => {
  const c = await t.call('GET', '/api/catalog');
  assert.equal(c.status, 200);
  assert.ok(!('clinics' in c.json) && !('pharmacies' in c.json));
  for (const k of ['specs', 'cities', 'doctors', 'medicines', 'tests', 'diseases', 'articles', 'symptoms']) assert.ok(c.json[k].length > 0, k);
  assert.ok(!('clinic' in c.json.doctors[0]));
  assert.equal((await t.call('GET', '/api/pharmacies')).status, 404);
});

test('ro‘yxatdan o‘tish, cookie bayroqlari, me, logout', async () => {
  const c = t.client();
  const r = await reg(c, 1);
  assert.equal(r.status, 201);
  assert.equal(r.json.user.role, 'user');
  assert.equal(r.json.user.phone, '+998901234501');
  assert.ok(!JSON.stringify(r.json).includes('Parol12345'));
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /mh_sid=/); assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=Lax/i);
  assert.equal((await c('GET', '/api/auth/me')).json.user.name, 'Aziz Karimov B');
  assert.equal((await c('POST', '/api/auth/logout', {})).status, 200);
  assert.equal((await c('GET', '/api/auth/me')).json.user, null);
});

test('ro‘yxatdan o‘tish tekshiruvlari', async () => {
  const c = t.client();
  assert.equal((await reg(c, 2, { password: 'qisqa1' })).json.error.code, 'bad_password');
  assert.equal((await reg(c, 2, { password: '12345678' })).status, 400);
  assert.equal((await reg(c, 2, { phone: '123' })).status, 400);
  assert.equal((await reg(c, 2, { name: 'A' })).status, 400);
  assert.equal((await reg(c, 3)).status, 201);
  assert.equal((await reg(t.client(), 3)).status, 409);
});

test('parol bazada xesh sifatida saqlanadi', () => {
  const row = t.db.prepare('SELECT password_hash FROM users WHERE phone = ?').get('+998901234501');
  assert.match(row.password_hash, /^scrypt\$/);
  assert.ok(!row.password_hash.includes('Parol12345'));
});

test('kirish: noto‘g‘ri parol 401, to‘g‘ri parol 200', async () => {
  const c = t.client();
  assert.equal((await c('POST', '/api/auth/login', { phone: '+998901234501', password: 'xato12345' })).status, 401);
  assert.equal((await c('POST', '/api/auth/login', { phone: '+998000000000', password: 'xato12345' })).status, 401);
  const ok = await c('POST', '/api/auth/login', { phone: '90 123 45 01', password: 'Parol12345' });
  assert.equal(ok.status, 200);
});

test('rollar: oddiy foydalanuvchi admin API ga kira olmaydi', async () => {
  const anon = t.client();
  assert.equal((await anon('GET', '/api/admin/stats')).status, 401);
  assert.equal((await anon('GET', '/api/tickets')).status, 401);
  const u = t.client(); await reg(u, 4);
  for (const url of ['/api/admin/stats', '/api/admin/users', '/api/admin/tickets', '/api/admin/appointments']) assert.equal((await u('GET', url)).status, 403, url);
  assert.equal((await u('POST', '/api/admin/tickets/1/reply', { body: 'salom' })).status, 403);
  const a = await adminClient();
  assert.equal((await a('GET', '/api/admin/stats')).status, 200);
  const users = (await a('GET', '/api/admin/users')).json.users;
  assert.ok(users.every((x) => !('password_hash' in x) && !('passwordHash' in x)));
});

test('murojaat oqimi: foydalanuvchi yozadi, admin javob beradi', async () => {
  const u = t.client(); await reg(u, 5);
  const other = t.client(); await reg(other, 6);
  const a = await adminClient();

  assert.equal((await u('POST', '/api/tickets', { subject: 'ab', body: 'qisqa' })).status, 400);
  const cr = await u('POST', '/api/tickets', { subject: 'Dori haqida savol', body: 'Paratsetamolni qanday ichish kerak?' });
  assert.equal(cr.status, 201);
  const id = cr.json.ticket.id;
  assert.equal(cr.json.ticket.status, 'open');

  assert.equal((await other('GET', `/api/tickets/${id}`)).status, 404);
  assert.equal((await other('POST', `/api/tickets/${id}/messages`, { body: 'salom!' })).status, 404);

  const list = (await a('GET', '/api/admin/tickets')).json.tickets;
  const row = list.find((x) => x.id === id);
  assert.ok(row && row.unread && row.user.phone === '+998901234505');
  const th = await a('GET', `/api/admin/tickets/${id}`);
  assert.equal(th.json.messages.length, 1);
  assert.equal((await a('GET', '/api/admin/tickets')).json.tickets.find((x) => x.id === id).unread, false);

  const rp = await a('POST', `/api/admin/tickets/${id}/reply`, { body: '<b>Kuniga 3 mahal</b>, shifokor bilan maslahatlashing.' });
  assert.equal(rp.status, 201);
  assert.equal(rp.json.ticket.status, 'answered');

  assert.equal((await u('GET', '/api/auth/me')).json.user.unread, 1);
  const mine = (await u('GET', '/api/tickets')).json.tickets.find((x) => x.id === id);
  assert.equal(mine.unread, true);
  const mt = await u('GET', `/api/tickets/${id}`);
  assert.equal(mt.json.messages.length, 2);
  assert.equal(mt.json.messages[1].role, 'admin');
  assert.equal(mt.json.messages[1].body.startsWith('<b>'), true); // xom matn saqlanadi, UI escape qiladi
  assert.equal((await u('GET', '/api/auth/me')).json.user.unread, 0);

  const fu = await u('POST', `/api/tickets/${id}/messages`, { body: 'Rahmat, tushunarli.' });
  assert.equal(fu.status, 201);
  assert.equal(fu.json.ticket.status, 'open');

  const closeR = await a('POST', `/api/admin/tickets/${id}/reply`, { body: 'Marhamat!', close: true });
  assert.equal(closeR.json.ticket.status, 'closed');
  const afterClose = await u('POST', `/api/tickets/${id}/messages`, { body: 'yana savol' });
  assert.ok([400, 409].includes(afterClose.status));
  assert.equal((await a('POST', `/api/admin/tickets/${id}/status`, { status: 'open' })).json.ticket.status, 'open');
  assert.equal((await a('POST', `/api/admin/tickets/${id}/status`, { status: 'wat' })).status, 400);
});

test('yozilish hisob talab qiladi va egasiga bog‘lanadi', async () => {
  const slot = await firstFree(t.call, 'd1', 10);
  const body = { doctorId: 'd1', ...slot, note: 'Test' };
  assert.equal((await t.call('POST', '/api/appointments', body)).status, 401);
  const u = t.client(); await reg(u, 7);
  const o = t.client(); await reg(o, 0);
  const r = await u('POST', '/api/appointments', body);
  assert.equal(r.status, 201);
  const code = r.json.appointment.code;
  assert.equal(r.json.appointment.name, 'Aziz Karimov H');
  assert.equal((await o('POST', '/api/appointments', body)).status, 409);
  assert.equal((await u('GET', '/api/appointments/mine')).json.appointments.length, 1);
  assert.equal((await o('GET', '/api/appointments/mine')).json.appointments.length, 0);
  assert.equal((await o('POST', '/api/appointments/cancel', { code })).status, 404);
  const a = await adminClient();
  const all = (await a('GET', '/api/admin/appointments')).json.appointments;
  assert.equal(all.find((x) => x.code === code).user.phone, '+998901234507');
  assert.equal((await u('POST', '/api/appointments/cancel', { code })).json.appointment.status, 'cancelled');
  assert.equal((await o('POST', '/api/appointments', body)).status, 201); // bo'shagan slot
});

test('kunlar: yakshanba va o‘tgan vaqt taklif qilinmaydi', async () => {
  const { json } = await t.call('GET', '/api/doctors/d1/availability?days=14');
  assert.ok(json.days.every((d) => weekday(d.date) !== 0));
  const today = nowInTz('Asia/Tashkent');
  const td = json.days.find((d) => d.date === today.date);
  if (td) assert.ok(td.slots.filter((s) => s.time <= today.time).every((s) => !s.free));
  assert.ok(json.days.every((d) => d.date <= addDays(today.date, 14)));
});

test('parolni almashtirish', async () => {
  const c = t.client(); await reg(c, 1, { phone: '+998935550001' });
  const c2 = t.client();
  await c2('POST', '/api/auth/login', { phone: '+998935550001', password: 'Parol12345' });
  assert.equal((await c('PUT', '/api/auth/password', { current: 'noto‘g‘ri', next: 'Yangi123456' })).status, 403);
  assert.equal((await c('PUT', '/api/auth/password', { current: 'Parol12345', next: 'qisqa' })).status, 400);
  assert.equal((await c('PUT', '/api/auth/password', { current: 'Parol12345', next: 'Yangi123456' })).status, 200);
  assert.equal((await c('GET', '/api/auth/me')).json.user.phone, '+998935550001'); // joriy seans saqlanadi
  assert.equal((await c2('GET', '/api/auth/me')).json.user, null); // boshqa seans tugagan
  assert.equal((await t.client()('POST', '/api/auth/login', { phone: '+998935550001', password: 'Parol12345' })).status, 401);
  assert.equal((await t.client()('POST', '/api/auth/login', { phone: '+998935550001', password: 'Yangi123456' })).status, 200);
});

test('CSRF: begona Origin rad etiladi', async () => {
  const c = t.client();
  const r = await c('POST', '/api/auth/login', { phone: '+998901234501', password: 'Parol12345' }, { Origin: 'https://evil.example' });
  assert.equal(r.status, 403);
  assert.equal((await c('POST', '/api/auth/login', { phone: '+998901234501', password: 'Parol12345' }, { Origin: t.base })).status, 200);
});

test('Content-Type va noto‘g‘ri JSON', async () => {
  const res = await fetch(t.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
  assert.equal(res.status, 415);
  const res2 = await fetch(t.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(res2.status, 400);
});

test('statik fayllar va xavfsizlik sarlavhalari', async () => {
  const home = await t.call('GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.text, /id="acctBtn"/);
  assert.match(home.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal((await t.call('GET', '/admin')).status, 200);
  assert.equal((await t.call('GET', '/js/app.js')).status, 200);
  assert.equal((await t.call('GET', '/%2e%2e/package.json')).status, 404);
  assert.equal((await t.call('GET', '/..%2fserver/config.js')).status, 404);
  assert.equal((await t.call('GET', '/server/config.js')).status, 404);
});

test('parolni taxmin qilishga qarshi blok (telefon bo‘yicha)', async () => {
  const c = t.client(); await reg(c, 1, { phone: '+998937770001' });
  const x = t.client();
  let last;
  for (let i = 0; i < 7; i++) last = await x('POST', '/api/auth/login', { phone: '+998937770001', password: 'xato12345' });
  assert.equal(last.status, 429);
  assert.equal((await x('POST', '/api/auth/login', { phone: '+998937770001', password: 'Parol12345' })).status, 429);
});

test('eski bazadan (klinika/dorixona bilan) migratsiya', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const { openDb } = require('../server/db');
  const file = path.join(os.tmpdir(), `mh-legacy-${process.pid}-${Date.now()}.db`);
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE clinics (id TEXT PRIMARY KEY, name TEXT);
    CREATE TABLE pharmacies (id TEXT PRIMARY KEY, name TEXT);
    CREATE TABLE pharmacy_stock (pharmacy_id TEXT, medicine_id TEXT, price INTEGER);
    CREATE TABLE doctors (id TEXT PRIMARY KEY, name TEXT NOT NULL, spec TEXT NOT NULL, clinic_id TEXT, city TEXT NOT NULL, exp INTEGER NOT NULL, price INTEGER NOT NULL, rating REAL NOT NULL);
    CREATE TABLE appointments (code TEXT PRIMARY KEY, doctor_id TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'confirmed', created_at TEXT NOT NULL);
    INSERT INTO clinics VALUES ('c1','Klinika'); INSERT INTO pharmacies VALUES ('p1','Dorixona');
    INSERT INTO doctors VALUES ('d1','Dr Test','Terapevt','c1','Toshkent',5,100000,4.5);
    INSERT INTO appointments VALUES ('MH-OLD1','d1','2030-01-07','10:00','Eski Bemor','+998901112200','', 'confirmed','2026-01-01T00:00:00Z');`);
  old.close();
  const db = openDb(file);
  try {
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
    for (const gone of ['clinics', 'pharmacies', 'pharmacy_stock']) assert.ok(!names.includes(gone), gone);
    for (const have of ['users', 'sessions', 'tickets', 'ticket_messages']) assert.ok(names.includes(have), have);
    assert.ok(!db.prepare('PRAGMA table_info(doctors)').all().some((c) => c.name === 'clinic_id'));
    const ap = db.prepare('SELECT * FROM appointments WHERE code = ?').get('MH-OLD1');
    assert.equal(ap.user_id, null);
    assert.equal(ap.name, 'Eski Bemor');
  } finally { db.close(); for (const s of ['', '-wal', '-shm']) fs.rmSync(file + s, { force: true }); }
});

test('admin yaratish va parol tiklash (repo)', async () => {
  const r = t.app.repo;
  assert.equal(r.hasAdmin(), true);
  assert.equal(await r.ensureAdmin({ phone: '+998901112233', name: 'X', password: 'AdminPass123' }), 'exists');
  const u = t.client(); await reg(u, 1, { phone: '+998939990001' });
  assert.equal(await r.ensureAdmin({ phone: '+998939990001', name: 'X', password: '' }), 'promoted');
  assert.equal((await u('GET', '/api/admin/stats')).status, 200);
  await r.resetPassword('+998939990001', 'Tiklangan123');
  assert.equal((await u('GET', '/api/auth/me')).json.user, null);
  assert.equal((await t.client()('POST', '/api/auth/login', { phone: '+998939990001', password: 'Tiklangan123' })).status, 200);
});
