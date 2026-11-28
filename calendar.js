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

const monthLengths = new Map();
/** 29 or 30, per Umm al-Qura. Memoised: the calendar grid and the rings ask for it often. */
export function hijriMonthLength(hy, hm) {
  const key = hy * 13 + hm;
  let len = monthLengths.get(key);
  if (len === undefined) {
    len = toGregorian(hy, hm, 30) ? 30 : 29;
    monthLengths.set(key, len);
  }
  return len;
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

// ---------- date arithmetic ----------

export const addDays = (date, n) => new Date(date.getTime() + n * DAY);

/** Same day n Gregorian months later (day clamped: 31 Jan + 1 month = 28/29 Feb). Null outside the range. */
export function addGregorianMonths(date, n) {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + n;
  const y = Math.floor(total / 12), m = (total % 12) + 1;
  const r = utc(y, m, Math.min(date.getUTCDate(), gregorianMonthLength(y, m)));
  return inRange(r) ? r : null;
}

/** Same day n Hijri months later (30th clamped to 29th when needed). Null outside 1300–1500 AH. */
export function addHijriMonthsToDate(date, n) {
  const h = addHijriMonths(hijriOf(date), n);
  return toGregorian(h.y, h.m, h.d);
}

/** Days in [from, to) that are not weekend days (Saudi weekend: Friday 5, Saturday 6). */
export function countWorkingDays(from, to, weekend = [5, 6]) {
  const [a, b] = from <= to ? [from, to] : [to, from];
  const total = daysBetween(a, b);
  let count = Math.floor(total / 7) * (7 - weekend.length);
  const start = a.getUTCDay();
  for (let i = 0; i < total % 7; i++) if (!weekend.includes((start + i) % 7)) count++;
  return count;
}

/** First day, length and weekday offset of a month in either calendar (null if out of range). */
export function monthGrid(cal, y, m) {
  const first = cal === 'h' ? toGregorian(y, m, 1) : utc(y, m, 1);
  if (!first || !inRange(first)) return null;
  const len = cal === 'h' ? hijriMonthLength(y, m) : gregorianMonthLength(y, m);
  return { first, len, offset: first.getUTCDay() };
}

// ---------- occasions ----------

/**
 * Yearly occasions on a Hijri or Gregorian date. `m: null` repeats every Hijri month.
 * `span` is the length in days for occasions that last more than one day.
 */
export const OCCASIONS = [
  { key: 'ramadan', cal: 'h', m: 9, d: 1 },
  { key: 'lastTen', cal: 'h', m: 9, d: 21, span: (y) => hijriMonthLength(y, 9) - 20 },
  { key: 'fitr', cal: 'h', m: 10, d: 1 },
  { key: 'dhulHijjahTen', cal: 'h', m: 12, d: 1, span: 10 },
  { key: 'arafah', cal: 'h', m: 12, d: 9 },
  { key: 'adha', cal: 'h', m: 12, d: 10 },
  { key: 'newyear', cal: 'h', m: 1, d: 1 },
  { key: 'ashura', cal: 'h', m: 1, d: 10 },
  { key: 'whiteDays', cal: 'h', m: null, d: 13, span: 3 },
  { key: 'founding', cal: 'g', m: 2, d: 22 },
  { key: 'flag', cal: 'g', m: 3, d: 11 },
  { key: 'national', cal: 'g', m: 9, d: 23 },
];

/** The next `count` occurrences of occasion `o` that have not ended before `from`. */
export function occurrences(o, from, count = 1) {
  const out = [];
  const spanOf = (y) => (typeof o.span === 'function' ? o.span(y) : o.span ?? 1);
  if (o.cal === 'g') {
    for (let y = from.getUTCFullYear() - 1; out.length < count; y++) {
      const g = utc(y, o.m, o.d);
      if (g > MAX_DATE) break;
      if (g >= from) out.push({ key: o.key, date: g, hijri: hijriOf(g), days: 1 });
    }
    return out;
  }
  const start = hijriOf(from);
  let y = start.y - (o.m == null ? 0 : 1), m = o.m ?? start.m;
  if (o.m == null) { m -= 1; if (m < 1) { m = 12; y -= 1; } }
  for (let guard = 0; out.length < count && guard < 2400; guard++) {
    if (y > MAX_HIJRI.y) break;
    const g = toGregorian(y, m, o.d);
    if (g) {
      const days = spanOf(y);
      if (addDays(g, days - 1) >= from) out.push({ key: o.key, date: g, hijri: { y, m, d: o.d }, days });
    }
    if (o.m == null) { m += 1; if (m > 12) { m = 1; y += 1; } } else y += 1;
  }
  return out;
}

/** The next occurrence of every occasion (ongoing ones included), soonest first. */
export function upcomingOccasions(from) {
  return OCCASIONS.flatMap((o) => occurrences(o, from, 1)).sort((a, b) => a.date - b.date);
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
