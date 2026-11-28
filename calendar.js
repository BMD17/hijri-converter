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

/** Gregorian -> Hijri. Returns {y,m,d} or null if out of range / invalid. */
export function toHijri(y, m, d) {
  const date = utc(y, m, d);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (!inRange(date)) return null;
  return hijriOf(date);
}

/** Hijri -> Gregorian. Returns a Date (12:00 UTC) or null if that Hijri day doesn't exist. */
export function toGregorian(hy, hm, hd) {
  if (hm < 1 || hm > 12 || hd < 1 || hd > 30) return null;
  if (hy < MIN_HIJRI.y || hy > MAX_HIJRI.y) return null;
  // Estimate from the mean lunar year, then walk to the exact day.
  const epoch = Date.UTC(622, 6, 19, 12); // ~1 Muharram 1 AH
  const approxDays = (hy - 1) * 354.36707 + (hm - 1) * 29.530589 + (hd - 1);
  let t = new Date(epoch + Math.round(approxDays) * DAY);
  const target = ord({ y: hy, m: hm, d: hd });
  for (let i = 0; i < 60; i++) {
    const cur = ord(hijriOf(t));
    if (cur === target) return t;
    t = new Date(t.getTime() + (cur < target ? DAY : -DAY));
    // Day 30 of a 29-day month: we jump from 29 straight to the next month's 1.
    const next = ord(hijriOf(t));
    if ((cur < target && next > target) || (cur > target && next < target)) return null;
  }
  return null;
}

export function hijriMonthLength(hy, hm) {
  return toGregorian(hy, hm, 30) ? 30 : 29;
}

export function gregorianMonthLength(y, m) {
  return utc(y, m + 1, 0).getUTCDate();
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

export { hijriOf };
