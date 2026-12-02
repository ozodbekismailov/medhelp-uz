'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nowInTz, parseIso, addDays, weekday, isPast, SLOTS } = require('../server/time');
const { normalizePhone } = require('../server/repo');

test('vaqt zonasi: Toshkent UTC+5', () => {
  assert.deepEqual(nowInTz('Asia/Tashkent', new Date('2026-11-05T20:30:00Z')), { date: '2026-11-06', minutes: 90 });
  assert.deepEqual(nowInTz('Asia/Tashkent', new Date('2026-11-05T10:00:00Z')), { date: '2026-11-05', minutes: 900 });
});

test('sana yordamchilari', () => {
  assert.equal(parseIso('2026-02-30'), null);
  assert.equal(parseIso('2026-2-3'), null);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(weekday('2026-11-08'), 0);
  assert.equal(SLOTS[0], '09:00');
  assert.equal(SLOTS[SLOTS.length - 1], '16:30');
});

test('o‘tgan vaqt qoidasi (30 daqiqa zaxira)', () => {
  const now = { date: '2026-11-05', minutes: 10 * 60 };
  assert.equal(isPast('2026-11-05', '10:30', now), true);
  assert.equal(isPast('2026-11-05', '11:00', now), false);
  assert.equal(isPast('2026-11-04', '16:30', now), true);
  assert.equal(isPast('2026-11-06', '09:00', now), false);
});

test('telefon normallashtirish', () => {
  assert.equal(normalizePhone('90 123 45 67'), '+998901234567');
  assert.equal(normalizePhone('+998 (90) 123-45-67'), '+998901234567');
  assert.equal(normalizePhone('998901234567'), '+998901234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone('+79001234567'), null);
  assert.equal(normalizePhone(null), null);
});
