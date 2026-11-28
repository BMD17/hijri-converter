import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toHijri, toGregorian, hijriMonthLength, gParts, gDate, hijriOf,
  MIN_DATE, MAX_DATE, isSupported, moonPhase, upcomingOccasions, diffParts,
} from '../calendar.js';

const iso = (d) => d.toISOString().slice(0, 10);

test('runtime uses Umm al-Qura', () => assert.ok(isSupported()));

test('acceptance: Hijri -> Gregorian', () => {
  assert.equal(iso(toGregorian(1447, 9, 1)), '2026-02-18');
  assert.equal(iso(toGregorian(1448, 1, 1)), '2026-06-16');
  assert.equal(iso(toGregorian(1300, 1, 1)), '1882-11-12');
  assert.equal(iso(toGregorian(1500, 12, 30)), '2077-11-16');
});

test('acceptance: Gregorian -> Hijri', () => {
  assert.deepEqual(toHijri(2026, 11, 28), { y: 1448, m: 6, d: 18 });
  assert.deepEqual(toHijri(2026, 2, 18), { y: 1447, m: 9, d: 1 });
});

test('day 30 of a 29-day month is rejected', () => {
  let found = 0;
  for (let y = 1440; y <= 1450; y++) for (let m = 1; m <= 12; m++) {
    if (hijriMonthLength(y, m) === 29) { assert.equal(toGregorian(y, m, 30), null); found++; }
    else assert.ok(toGregorian(y, m, 30));
  }
  assert.ok(found > 30);
});

test('invalid input is rejected', () => {
  assert.equal(toGregorian(1448, 13, 1), null);
  assert.equal(toGregorian(1299, 12, 29), null);
  assert.equal(toGregorian(1501, 1, 1), null);
  assert.equal(toHijri(2026, 2, 30), null);
  assert.equal(toHijri(1800, 1, 1), null);
});

test('round trip for every day 1300–1500 AH', () => {
  let n = 0;
  for (let t = MIN_DATE.getTime(); t <= MAX_DATE.getTime(); t += 86400000, n++) {
    const g = new Date(t);
    const h = hijriOf(g);
    const back = toGregorian(h.y, h.m, h.d);
    assert.equal(back?.getTime(), t, `round trip failed at ${iso(g)}`);
    const { y, m, d } = gParts(g);
    assert.deepEqual(toHijri(y, m, d), h);
  }
  assert.ok(n > 70000);
});

test('month lengths are 29 or 30 and years are 354/355 days', () => {
  for (let y = 1300; y < 1500; y++) {
    let total = 0;
    for (let m = 1; m <= 12; m++) {
      const len = hijriMonthLength(y, m);
      assert.ok(len === 29 || len === 30);
      total += len;
    }
    assert.ok(total === 354 || total === 355, `year ${y}: ${total}`);
  }
});

test('moon is new-ish at the start of a Hijri month and full mid-month', () => {
  assert.ok(moonPhase(toGregorian(1448, 6, 15)).illum > 0.9);
  assert.ok(moonPhase(toGregorian(1448, 6, 1)).illum < 0.15);
});

test('occasions are upcoming and sorted', () => {
  const from = gDate(2026, 11, 28);
  const list = upcomingOccasions(from);
  assert.equal(list.length, 7);
  for (const o of list) assert.ok(o.date >= from);
  assert.equal(list[0].key, 'ramadan');
  assert.equal(iso(list.find((o) => o.key === 'ramadan').date), '2027-02-08');
});

test('diffParts', () => {
  assert.deepEqual(diffParts(gDate(2020, 1, 31), gDate(2021, 3, 1)), { years: 1, months: 1, days: 1, sign: 1 });
});

test('diffParts edge cases', () => {
  assert.deepEqual(diffParts(gDate(2026, 11, 28), gDate(2026, 11, 28)), { years: 0, months: 0, days: 0, sign: 0 });
  assert.deepEqual(diffParts(gDate(2000, 2, 29), gDate(2026, 11, 28)), { years: 26, months: 8, days: 30, sign: 1 });
  assert.deepEqual(diffParts(gDate(2026, 12, 1), gDate(2026, 11, 28)), { years: 0, months: 0, days: 3, sign: -1 });
});
