'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const data = require('./data');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS doctors(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, spec TEXT NOT NULL, city TEXT NOT NULL,
  exp INTEGER NOT NULL, price INTEGER NOT NULL, rating REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS medicines(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, form TEXT NOT NULL, grp TEXT NOT NULL,
  rx INTEGER NOT NULL DEFAULT 0, info TEXT NOT NULL, analogs TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tests(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, prep TEXT NOT NULL, time TEXT NOT NULL, price INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS diseases(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, spec TEXT NOT NULL, about TEXT NOT NULL,
  symptoms TEXT NOT NULL, prevention TEXT NOT NULL, when_text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS articles(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, tag TEXT NOT NULL, minutes INTEGER NOT NULL, body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS symptoms(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, weights TEXT NOT NULL, red INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS appointments(
  code TEXT PRIMARY KEY,
  doctor_id TEXT NOT NULL REFERENCES doctors(id),
  user_id INTEGER REFERENCES users(id),
  date TEXT NOT NULL, time TEXT NOT NULL,
  name TEXT NOT NULL, phone TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled','completed')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  user_unread INTEGER NOT NULL DEFAULT 0,
  admin_unread INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('user','admin')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

// Indekslar ustunlar mavjud bo'lgandan keyin yaratiladi (eski bazani yangilashda ham ishlashi uchun).
const INDEXES = `
-- Bir shifokorning bir vaqtiga faqat bitta faol yozilish bo'lishi mumkin (ikki marta yozilishni bazaning o'zi to'sadi).
CREATE UNIQUE INDEX IF NOT EXISTS uq_appt_slot ON appointments(doctor_id, date, time) WHERE status IN ('confirmed','completed');
CREATE INDEX IF NOT EXISTS ix_appt_user ON appointments(user_id);
CREATE INDEX IF NOT EXISTS ix_appt_date ON appointments(date);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS ix_tickets_user ON tickets(user_id);
CREATE INDEX IF NOT EXISTS ix_tickets_status ON tickets(status, updated_at);
CREATE INDEX IF NOT EXISTS ix_msgs_ticket ON ticket_messages(ticket_id);
`;

function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* ignore */ }
    throw e;
  }
}

const tableExists = (db, t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
const columns = (db, t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);

/** Oldingi versiyadagi bazani (klinikalar, dorixonalar, telefon bo'yicha yozilish) yangi sxemaga o'tkazadi. */
function migrateLegacy(db) {
  if (tableExists(db, 'doctors') && columns(db, 'doctors').includes('clinic_id')) {
    db.exec('PRAGMA foreign_keys = OFF');
    try {
      tx(db, () => {
        db.exec(`CREATE TABLE doctors_new(
          id TEXT PRIMARY KEY, name TEXT NOT NULL, spec TEXT NOT NULL, city TEXT NOT NULL,
          exp INTEGER NOT NULL, price INTEGER NOT NULL, rating REAL NOT NULL);
          INSERT INTO doctors_new SELECT id, name, spec, city, exp, price, rating FROM doctors;
          DROP TABLE doctors;
          ALTER TABLE doctors_new RENAME TO doctors;`);
      });
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
  }
  db.exec('DROP TABLE IF EXISTS pharmacy_stock; DROP TABLE IF EXISTS pharmacies; DROP TABLE IF EXISTS clinics;');
  if (tableExists(db, 'appointments') && !columns(db, 'appointments').includes('user_id')) {
    db.exec('ALTER TABLE appointments ADD COLUMN user_id INTEGER REFERENCES users(id)');
  }
}

function seed(db) {
  tx(db, () => {
    const j = JSON.stringify;
    const insDoc = db.prepare('INSERT INTO doctors VALUES (?,?,?,?,?,?,?)');
    for (const d of data.DOCS) insDoc.run(d.id, d.name, d.spec, d.city, d.exp, d.price, d.rating);
    const insMed = db.prepare('INSERT INTO medicines VALUES (?,?,?,?,?,?,?)');
    for (const m of data.MEDS) insMed.run(m.id, m.name, m.form, m.group, m.rx ? 1 : 0, m.info, j(m.an));
    const insTest = db.prepare('INSERT INTO tests VALUES (?,?,?,?,?)');
    for (const t of data.TESTS) insTest.run(t.id, t.name, t.prep, t.time, t.price);
    const insDis = db.prepare('INSERT INTO diseases VALUES (?,?,?,?,?,?,?)');
    for (const k of data.DISEASES) insDis.run(k.id, k.name, k.spec, k.about, j(k.sym), j(k.prev), k.when);
    const insArt = db.prepare('INSERT INTO articles VALUES (?,?,?,?,?)');
    for (const a of data.ARTICLES) insArt.run(a.id, a.title, a.tag, a.min, j(a.body));
    const insSym = db.prepare('INSERT INTO symptoms VALUES (?,?,?,?)');
    for (const s of data.SYMS) insSym.run(s.id, s.t, j(s.w), s.red ? 1 : 0);
  });
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA);
  migrateLegacy(db);
  db.exec(INDEXES);
  if (db.prepare('SELECT COUNT(*) AS n FROM doctors').get().n === 0) seed(db);
  return db;
}

module.exports = { openDb, tx };
