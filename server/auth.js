'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);
const N = 16384, R = 8, P = 1, KEYLEN = 64, MAXMEM = 64 * 1024 * 1024;
const COOKIE = 'mh_sid';

/** Parolni scrypt bilan xeshlaydi (tasodifiy tuz bilan). Format: scrypt$N$r$p$tuz$xesh */
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(pw, stored) {
  const parts = String(stored).split('$');
  if (parts[0] !== 'scrypt' || parts.length !== 6) return false;
  const [, n, r, p, s, h] = parts;
  const expected = Buffer.from(h, 'base64');
  const key = await scrypt(pw, Buffer.from(s, 'base64'), expected.length, { N: +n, r: +r, p: +p, maxmem: MAXMEM });
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

let dummy;
/** Mavjud bo'lmagan foydalanuvchi uchun ham xuddi shuncha vaqt sarflash (vaqt bo'yicha aniqlab bo'lmasligi uchun). */
async function fakeVerify(pw) {
  if (!dummy) dummy = hashPassword('mavjud-emas-' + crypto.randomBytes(8).toString('hex'));
  await verifyPassword(pw, await dummy);
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('base64url');

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookieHeader(token, { maxAgeSec, secure }) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure ? '; Secure' : ''}`;
}

module.exports = { hashPassword, verifyPassword, fakeVerify, sha256, newToken, parseCookies, cookieHeader, COOKIE };
