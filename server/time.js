'use strict';

/** Berilgan vaqt zonasidagi hozirgi sana (YYYY-MM-DD) va kun boshidan o'tgan daqiqalar. */
function nowInTz(tz, date = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const o = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return { date: `${o.year}-${o.month}-${o.day}`, minutes: parseInt(o.hour, 10) * 60 + parseInt(o.minute, 10) };
}

/** 'YYYY-MM-DD' ni UTC Date ga aylantiradi; noto'g'ri sana bo'lsa null. */
function parseIso(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

function fmt(dt) {
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function addDays(iso, n) {
  const dt = parseIso(iso);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fmt(dt);
}

/** 0 = yakshanba ... 6 = shanba */
function weekday(iso) {
  return parseIso(iso).getUTCDay();
}

const toMinutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** Qabul vaqtlari: 09:00 dan 16:30 gacha, har 30 daqiqada. */
const SLOTS = (() => {
  const out = [];
  for (let h = 9; h < 17; h++) for (const m of ['00', '30']) out.push(`${String(h).padStart(2, '0')}:${m}`);
  return out;
})();

/** Qabul boshlanishiga 30 daqiqadan kam qolgan bo'lsa, vaqt o'tgan hisoblanadi. */
function isPast(date, time, now) {
  return date < now.date || (date === now.date && toMinutes(time) <= now.minutes + 30);
}

module.exports = { nowInTz, parseIso, addDays, weekday, toMinutes, SLOTS, isPast };
