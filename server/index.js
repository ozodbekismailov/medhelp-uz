'use strict';
const http = require('node:http');
const { loadConfig, loadDotEnv } = require('./config');

loadDotEnv();
const config = loadConfig();

const { openDb } = require('./db');
const { createApp } = require('./app');

const db = openDb(config.dbPath);
const app = createApp(config, db);
const server = http.createServer((req, res) => { app.handler(req, res); });

server.on('clientError', (err, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
});

async function bootAdmin() {
  if (config.adminPhone && config.adminPassword) {
    try {
      const r = await app.repo.ensureAdmin({ phone: config.adminPhone, name: config.adminName, password: config.adminPassword });
      if (r !== 'exists') console.log(`Admin hisobi ${r === 'created' ? 'yaratildi' : 'admin qilindi'}: ${config.adminPhone}`);
    } catch (e) { console.error('Admin yaratib bo‘lmadi:', e.message); }
  }
  if (!app.repo.hasAdmin()) console.warn('DIQQAT: admin yo‘q. ADMIN_PHONE va ADMIN_PASSWORD ni o‘rnating yoki `npm run create-admin` ni ishlating.');
}

server.listen(config.port, config.host, () => {
  console.log(`MedHelp Uz ishga tushdi: http://${config.host}:${config.port}`);
  console.log(`Baza: ${config.dbPath}`);
  console.log('Admin panel: /admin');
  bootAdmin();
});

function shutdown(signal) {
  console.log(`${signal} qabul qilindi, server to‘xtatilmoqda...`);
  server.close(() => {
    app.close();
    try { db.close(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
