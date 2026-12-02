'use strict';
// Foydalanish: ADMIN_PASSWORD='...' node server/create-admin.js +998901234567 "Ism Familiya" [--reset]
const { loadConfig, loadDotEnv } = require('./config');
loadDotEnv();
const config = loadConfig();
const { openDb } = require('./db');
const { createRepo } = require('./repo');

async function main() {
  const args = process.argv.slice(2);
  const reset = args.includes('--reset');
  const [phone, name] = args.filter((a) => a !== '--reset');
  const password = process.env.ADMIN_PASSWORD || '';
  if (!phone) { console.error('Foydalanish: ADMIN_PASSWORD=... node server/create-admin.js +998901234567 "Ism" [--reset]'); process.exit(1); }
  const db = openDb(config.dbPath);
  const repo = createRepo(db, config);
  try {
    if (reset) {
      await repo.resetPassword(phone, password);
      console.log('Parol yangilandi, barcha seanslar tugatildi.');
    } else {
      const r = await repo.ensureAdmin({ phone, name: name || 'Administrator', password });
      console.log({ created: 'Admin yaratildi.', promoted: 'Foydalanuvchi admin qilindi.', exists: 'Bu foydalanuvchi allaqachon admin.' }[r]);
    }
  } catch (e) { console.error('Xato:', e.message); process.exitCode = 1; }
  db.close();
}
main();
