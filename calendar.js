// Hijri (Umm al-Qura) <-> Gregorian conversion, built on the browser's ICU calendar data.
// All dates are handled at 12:00 UTC so a time zone can never shift the day.

const DAY = 86400000;
export const MIN_HIJRI = { y: 1300, m: 1, d: 1 };
export const MAX_HIJRI = { y: 1500, m: 12, d: 30 };

const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric',
});

export const isSupported = () =>
  fmt.resolvedOptions().calendar === 'islamic-umalqura';

// Years in this tool are always >= 100, so Date.UTC's two-digit-year quirk never applies.
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 12));

function hijriOf(date) {
  const p = {};
  for (const { type, value } of fmt.formatToParts(date)) {
    if (type === 'year' || type === 'month' || type === 'day') p[type] = +value;
  }
  return { y: p.year, m: p.month, d: p.day };
}

const ord = ({ y, m, d }) => y * 10000 + m * 100 + d;

export const MIN_DATE = utc(1882, 11, 12);
export const MAX_DATE = utc(2077, 11, 16);

export function inRange(date) {
  return date >= MIN_DATE && date <= MAX_DATE;
}

const isInt = (...xs) => xs.every(Number.isInteger);

/** Gregorian -> Hijri. Returns {y,m,d} or null if out of range / invalid. */
export function toHijri(y, m, d) {
  if (!isInt(y, m, d)) return null;
  const date = utc(y, m, d);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (!inRange(date)) return null;
  return hijriOf(date);
}

/** Hijri -> Gregorian. Returns a Date (12:00 UTC) or null if that Hijri day doesn't exist. */
export function toGregorian(hy, hm, hd) {
  // Guard first: NaN slips through plain comparisons and would reach Intl as an invalid date.
  if (!isInt(hy, hm, hd)) return null;
  if (hm < 1 || hm > 12 || hd < 1 || hd > 30) return null;
  if (hy < MIN_HIJRI.y || hy > MAX_HIJRI.y) return null;
  // Estimate from the mean lunar year, then walk to the exact day.
  const epoch = Date.UTC(622, 6, 19, 12); // ~1 Muharram 1 AH
  const approxDays = (hy - 1) * 354.36707 + (hm - 1) * 29.530589 + (hd - 1);
  let t = new Date(epoch + Math.round(approxDays) * DAY);
  const target = ord({ y: hy, m: hm, d: hd });
  let cur = ord(hijriOf(t));
  for (let i = 0; i < 60; i++) {
    if (cur === target) return t;
    const forward = cur < target;
    t = new Date(t.getTime() + (forward ? DAY : -DAY));
    const next = ord(hijriOf(t));
    // Day 30 of a 29-day month: the walk jumps from the 29th straight to the next month's 1st.
    if ((forward && next > target) || (!forward && next < target)) return null;
    cur = next;
  }
  return null;
}

export function hijriMonthLength(hy, hm) {
  return toGregorian(hy, hm, 30) ? 30 : 29;
}

export function gregorianMonthLength(y, m) {
  return utc(y, m + 1, 0).getUTCDate();
}

/**
 * Validate a typed date in either calendar.
 * Returns { g, h } on success, or { error, field?, len? } where error is one of:
 * 'empty' (day or year missing), 'month', 'day', 'monthLength' (day past the month's end),
 * 'range' (outside 1300–1500 AH / 12 Nov 1882 – 16 Nov 2077).
 */
export function validateDate(mode, { y, m, d }) {
  if (!Number.isFinite(d) || !Number.isFinite(y)) return { error: 'empty' };
  if (!isInt(m) || m < 1 || m > 12) return { error: 'month', field: 'm' };
  if (!isInt(d) || d < 1 || d > 31) return { error: 'day', field: 'd' };
  if (mode === 'h') {
    if (!isInt(y) || y < MIN_HIJRI.y || y > MAX_HIJRI.y) return { error: 'range', field: 'y' };
    const len = hijriMonthLength(y, m);
    if (d > len) return { error: d > 30 ? 'day' : 'monthLength', field: 'd', len };
    return { g: toGregorian(y, m, d), h: { y, m, d } };
  }
  if (!isInt(y)) return { error: 'range', field: 'y' };
  const len = gregorianMonthLength(y, m);
  if (d > len) return { error: 'monthLength', field: 'd', len };
  const h = toHijri(y, m, d);
  return h ? { g: utc(y, m, d), h } : { error: 'range', field: 'y' };
}

export function todayUTC() {
  const n = new Date();
  return utc(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

export const gParts = (date) => ({ y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() });
export const gDate = (y, m, d) => utc(y, m, d);

/** Whole days between two noon-UTC dates (b - a). */
export const daysBetween = (a, b) => Math.round((b - a) / DAY);

/** Calendar difference split into years, months, days (a <= b). */
export function diffParts(a, b) {
  const [x, y] = a <= b ? [a, b] : [b, a];
  const addMonths = (n) => {
    const ty = x.getUTCFullYear() + Math.floor((x.getUTCMonth() + n) / 12);
    const tm = ((x.getUTCMonth() + n) % 12) + 1;
    return utc(ty, tm, Math.min(x.getUTCDate(), gregorianMonthLength(ty, tm)));
  };
  let total = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth());
  while (total > 0 && addMonths(total) > y) total--;
  const days = daysBetween(addMonths(total), y);
  return { years: Math.floor(total / 12), months: total % 12, days, sign: Math.sign(b - a) };
}

/** Moon age in days (0 = new moon) and illuminated fraction, from a reference new moon. */
export function moonPhase(date) {
  const SYNODIC = 29.530588853;
  const ref = Date.UTC(2000, 0, 6, 18, 14); // new moon, 6 Jan 2000 18:14 UTC
  const age = ((((date - ref) / DAY) % SYNODIC) + SYNODIC) % SYNODIC;
  const illum = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
  return { age, illum, waxing: age < SYNODIC / 2, fraction: age / SYNODIC };
}

/** Next occurrence (today included) of each occasion after `from`. */
export function upcomingOccasions(from) {
  const h = hijriOf(from);
  const list = [];
  const hijriEvents = [
    ['ramadan', 9, 1], ['fitr', 10, 1], ['arafah', 12, 9], ['adha', 12, 10], ['newyear', 1, 1],
  ];
  for (const [key, m, d] of hijriEvents) {
    for (const y of [h.y, h.y + 1]) {
      const g = toGregorian(y, m, d);
      if (g && g >= from) { list.push({ key, date: g, hijri: { y, m, d } }); break; }
    }
  }
  const gregEvents = [['founding', 2, 22], ['national', 9, 23]];
  const gy = from.getUTCFullYear();
  for (const [key, m, d] of gregEvents) {
    for (const y of [gy, gy + 1]) {
      const g = utc(y, m, d);
      if (g >= from) { list.push({ key, date: g, hijri: hijriOf(g) }); break; }
    }
  }
  return list.sort((a, b) => a.date - b.date);
}

// ---------- age ----------

/** Add n months to a Hijri date, clamping the day to the target month's length. */
export function addHijriMonths(h, n) {
  const total = h.y * 12 + (h.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return { y, m, d: Math.min(h.d, hijriMonthLength(y, m)) };
}

/** Hijri calendar difference from a to b (a <= b) as years, months, days. */
export function hijriDiff(a, b) {
  const gb = toGregorian(b.y, b.m, b.d);
  const at = (n) => { const h = addHijriMonths(a, n); return toGregorian(h.y, h.m, h.d); };
  let total = (b.y - a.y) * 12 + (b.m - a.m);
  while (total > 0 && at(total) > gb) total--;
  return { years: Math.floor(total / 12), months: total % 12, days: daysBetween(at(total), gb) };
}

function nextGregorianBirthday(birth, today) {
  const m = birth.getUTCMonth() + 1, d = birth.getUTCDate();
  for (let y = today.getUTCFullYear(); ; y++) {
    const g = utc(y, m, Math.min(d, gregorianMonthLength(y, m))); // 29 Feb -> 28 Feb
    if (g >= today) return { date: g, turns: y - birth.getUTCFullYear() };
  }
}

function nextHijriBirthday(birthH, today) {
  const th = hijriOf(today);
  for (let y = th.y; y <= th.y + 1; y++) {
    const d = Math.min(birthH.d, hijriMonthLength(y, birthH.m)); // 30th in a 29-day month -> 29th
    const g = toGregorian(y, birthH.m, d);
    if (g && g >= today) return { date: g, hijri: { y, m: birthH.m, d }, turns: y - birthH.y };
  }
  return null;
}

/** Everything the age calculator shows, for a birth date (noon UTC) as of `today`. */
export function ageReport(birth, today) {
  const bh = hijriOf(birth);
  return {
    gregorian: diffParts(birth, today),
    hijri: hijriDiff(bh, hijriOf(today)),
    daysLived: daysBetween(birth, today),
    weekday: birth.getUTCDay(),
    birthHijri: bh,
    nextGregorian: nextGregorianBirthday(birth, today),
    nextHijri: nextHijriBirthday(bh, today),
  };
}

export { hijriOf };
