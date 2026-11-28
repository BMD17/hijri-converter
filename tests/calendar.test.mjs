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
  assert.equal(list.length, 12);
  for (const o of list) assert.ok(addDays(o.date, o.days - 1) >= from);
  for (let i = 1; i < list.length; i++) assert.ok(list[i].date >= list[i - 1].date);
  assert.equal(list[0].key, 'whiteDays');
  assert.equal(iso(list[0].date), '2026-12-22'); // 13 Rajab 1448
  assert.equal(iso(list.find((o) => o.key === 'ramadan').date), '2027-02-08');
  assert.equal(iso(list.find((o) => o.key === 'flag').date), '2027-03-11');
  assert.equal(list.find((o) => o.key === 'lastTen').days, hijriMonthLength(1448, 9) - 20);
});

test('ongoing occasions stay listed until they end', () => {
  const g = toGregorian(1448, 7, 14); // middle of the white days
  const w = upcomingOccasions(g).find((o) => o.key === 'whiteDays');
  assert.deepEqual(w.hijri, { y: 1448, m: 7, d: 13 });
  const after = upcomingOccasions(toGregorian(1448, 7, 16)).find((o) => o.key === 'whiteDays');
  assert.deepEqual(after.hijri, { y: 1448, m: 8, d: 13 });
});

test('occurrences over several years', () => {
  const ram = occurrences(OCCASIONS.find((o) => o.key === 'ramadan'), gDate(2026, 11, 28), 5);
  assert.deepEqual(ram.map((o) => o.hijri.y), [1448, 1449, 1450, 1451, 1452]);
  const nat = occurrences(OCCASIONS.find((o) => o.key === 'national'), gDate(2026, 11, 28), 3);
  assert.deepEqual(nat.map((o) => iso(o.date)), ['2027-09-23', '2028-09-23', '2029-09-23']);
  // stops at the end of the supported range instead of looping
  assert.ok(occurrences(OCCASIONS.find((o) => o.key === 'ramadan'), gDate(2077, 1, 1), 10).length < 10);
});

test('diffParts', () => {
  assert.deepEqual(diffParts(gDate(2020, 1, 31), gDate(2021, 3, 1)), { years: 1, months: 1, days: 1, sign: 1 });
});

test('diffParts edge cases', () => {
  assert.deepEqual(diffParts(gDate(2026, 11, 28), gDate(2026, 11, 28)), { years: 0, months: 0, days: 0, sign: 0 });
  assert.deepEqual(diffParts(gDate(2000, 2, 29), gDate(2026, 11, 28)), { years: 26, months: 8, days: 30, sign: 1 });
  assert.deepEqual(diffParts(gDate(2026, 12, 1), gDate(2026, 11, 28)), { years: 0, months: 0, days: 3, sign: -1 });
});

import { ageReport, hijriDiff, addHijriMonths } from '../calendar.js';

test('age: 1 Jan 2000 as of 28 Nov 2026', () => {
  const r = ageReport(gDate(2000, 1, 1), gDate(2026, 11, 28));
  assert.deepEqual(r.birthHijri, { y: 1420, m: 9, d: 24 });
  assert.deepEqual(r.gregorian, { years: 26, months: 10, days: 27, sign: 1 });
  assert.equal(r.hijri.years, 27);
  assert.equal(r.daysLived, 9828);
  assert.equal(r.weekday, 6); // Saturday
  assert.equal(iso(r.nextGregorian.date), '2027-01-01');
  assert.equal(r.nextGregorian.turns, 27);
  assert.deepEqual(r.nextHijri.hijri, { y: 1448, m: 9, d: 24 });
  assert.equal(r.nextHijri.turns, 28);
});

test('age: Hijri difference rebuilds the target date', () => {
  for (const [a, b] of [[[1400, 1, 30], [1448, 6, 18]], [[1420, 9, 24], [1448, 6, 18]], [[1445, 12, 29], [1446, 1, 5]], [[1430, 3, 15], [1430, 3, 15]]]) {
    const ha = { y: a[0], m: a[1], d: a[2] }, hb = { y: b[0], m: b[1], d: b[2] };
    const diff = hijriDiff(ha, hb);
    const mid = addHijriMonths(ha, diff.years * 12 + diff.months);
    const back = new Date(toGregorian(mid.y, mid.m, mid.d).getTime() + diff.days * 86400000);
    assert.equal(iso(back), iso(toGregorian(hb.y, hb.m, hb.d)), JSON.stringify({ a, b, diff }));
    assert.ok(diff.days >= 0 && diff.days < 30 && diff.months < 12);
  }
});

test('age: birthday on 29 Feb and on today', () => {
  const r = ageReport(gDate(2000, 2, 29), gDate(2027, 1, 10));
  assert.equal(iso(r.nextGregorian.date), '2027-02-28');
  const t = ageReport(gDate(1990, 11, 28), gDate(2026, 11, 28));
  assert.equal(iso(t.nextGregorian.date), '2026-11-28');
  assert.deepEqual(t.gregorian, { years: 36, months: 0, days: 0, sign: 1 });
});

test('age: Hijri birthday on the 30th falls back to the 29th', () => {
  // find a 30-day month followed a year later by a 29-day one
  for (let y = 1400; y < 1440; y++) for (let m = 1; m <= 12; m++) {
    if (hijriMonthLength(y, m) === 30 && hijriMonthLength(y + 1, m) === 29) {
      const birth = toGregorian(y, m, 30);
      const today = toGregorian(y + 1, m, 1);
      const r = ageReport(birth, today);
      assert.deepEqual(r.nextHijri.hijri, { y: y + 1, m, d: 29 });
      return;
    }
  }
  assert.fail('no case found');
});

import { validateDate, addDays, addGregorianMonths, addHijriMonthsToDate, countWorkingDays, monthGrid, OCCASIONS, occurrences } from '../calendar.js';

test('adding months in both calendars clamps the day', () => {
  assert.equal(iso(addGregorianMonths(gDate(2027, 1, 31), 1)), '2027-02-28');
  assert.equal(iso(addGregorianMonths(gDate(2028, 1, 31), 1)), '2028-02-29');
  assert.equal(iso(addGregorianMonths(gDate(2026, 11, 28), -12)), '2025-11-28');
  assert.equal(addGregorianMonths(gDate(2077, 11, 1), 1), null);
  const h = hijriOf(addHijriMonthsToDate(toGregorian(1448, 6, 18), 3));
  assert.deepEqual(h, { y: 1448, m: 9, d: 18 });
  // 30 Jumada I 1448 + 1 month -> Jumada II has 29 days -> 29th
  assert.equal(hijriMonthLength(1448, 5), 30);
  assert.deepEqual(hijriOf(addHijriMonthsToDate(toGregorian(1448, 5, 30), 1)), { y: 1448, m: 6, d: 29 });
  assert.equal(addHijriMonthsToDate(toGregorian(1500, 12, 1), 1), null);
});

test('working days skip Friday and Saturday', () => {
  // Sun 29 Nov 2026 .. Sun 6 Dec 2026 (7 days) -> 5 working days
  assert.equal(countWorkingDays(gDate(2026, 11, 29), gDate(2026, 12, 6)), 5);
  assert.equal(countWorkingDays(gDate(2026, 11, 27), gDate(2026, 11, 29)), 0); // Fri, Sat
  assert.equal(countWorkingDays(gDate(2026, 12, 6), gDate(2026, 11, 29)), 5); // order doesn't matter
  // brute-force check over a long span
  let n = 0;
  for (let d = gDate(2026, 1, 1); d < gDate(2027, 1, 1); d = addDays(d, 1)) if (![5, 6].includes(d.getUTCDay())) n++;
  assert.equal(countWorkingDays(gDate(2026, 1, 1), gDate(2027, 1, 1)), n);
});

test('month grid', () => {
  const g = monthGrid('h', 1448, 9);
  assert.equal(iso(g.first), '2027-02-08');
  assert.equal(g.offset, 1); // Monday
  assert.equal(g.len, hijriMonthLength(1448, 9));
  assert.deepEqual(monthGrid('g', 2026, 2).len, 28);
  assert.equal(monthGrid('h', 1501, 1), null);
});

test('NaN and non-integer input never reaches Intl', () => {
  assert.equal(toGregorian(1448, NaN, 15), null);
  assert.equal(toGregorian(1448, 6.5, 15), null);
  assert.equal(toGregorian(NaN, 1, 1), null);
  assert.equal(toHijri(2026, NaN, 1), null);
  assert.doesNotThrow(() => validateDate('h', { y: 1448, m: NaN, d: 15 }));
});

test('validateDate', () => {
  assert.deepEqual(validateDate('h', { y: 1448, m: 6, d: NaN }), { error: 'empty' });
  assert.deepEqual(validateDate('h', { y: 1448, m: 13, d: 15 }), { error: 'month', field: 'm' });
  assert.deepEqual(validateDate('g', { y: 2026, m: 0, d: 10 }), { error: 'month', field: 'm' });
  assert.deepEqual(validateDate('h', { y: 1448, m: 6, d: 0 }), { error: 'day', field: 'd' });
  assert.deepEqual(validateDate('h', { y: 1448, m: 6, d: 30 }), { error: 'monthLength', field: 'd', len: 29 });
  assert.deepEqual(validateDate('g', { y: 2026, m: 2, d: 30 }), { error: 'monthLength', field: 'd', len: 28 });
  assert.deepEqual(validateDate('h', { y: 1600, m: 1, d: 1 }), { error: 'range', field: 'y' });
  assert.deepEqual(validateDate('g', { y: 1882, m: 1, d: 1 }), { error: 'range', field: 'y' });
  const ok = validateDate('g', { y: 2026, m: 11, d: 28 });
  assert.deepEqual(ok.h, { y: 1448, m: 6, d: 18 });
  assert.equal(iso(validateDate('h', { y: 1448, m: 6, d: 18 }).g), '2026-11-28');
});
