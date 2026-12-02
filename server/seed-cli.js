'use strict';
// Bazani noldan yaratadi: mavjud faylni o'chirib, namunaviy ma'lumotlarni qayta kiritadi.
// Foydalanish: npm run seed
const fs = require('node:fs');
const { loadConfig, loadDotEnv } = require('./config');

loadDotEnv();
const config = loadConfig();
if (config.dbPath === ':memory:') { console.log('Xotiradagi baza uchun seed kerak emas.'); process.exit(0); }

for (const suffix of ['', '-wal', '-shm']) {
  try { fs.rmSync(config.dbPath + suffix); } catch { /* yo'q bo'lsa e'tibor bermaymiz */ }
}
const { openDb } = require('./db');
const db = openDb(config.dbPath);
console.log('Baza qayta yaratildi:', config.dbPath);
db.close();
