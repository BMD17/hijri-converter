import {
  hijriMonthLength, todayUTC, gParts, hijriOf, diffParts, hijriDiff, daysBetween, upcomingOccasions,
  isSupported, ageReport, validateDate, inRange, addDays, addGregorianMonths, addHijriMonthsToDate,
  countWorkingDays, monthGrid, toGregorian, OCCASIONS, occurrences, MIN_HIJRI, MAX_HIJRI, MIN_DATE, MAX_DATE,
} from './calendar.js';
import { Astrolabe } from './astrolabe.js';
import { T } from './i18n.js';
import { buildICS, downloadFile } from './ics.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SITE = 'bmd17.github.io/hijri-converter';

// ---------- preferences ----------
const store = {
  get(k, f) { try { return localStorage.getItem(k) ?? f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};
const savedTheme = store.get('theme', 'night');
const state = {
  lang: store.get('lang', 'ar') === 'en' ? 'en' : 'ar',
  digits: store.get('digits', store.get('lang', 'ar') === 'en' ? 'latn' : 'arab') === 'latn' ? 'latn' : 'arab',
  // Night is the instrument's home; 'dark'/'light' are values saved by the first version.
  theme: ({ dark: 'night', light: 'day', day: 'day' })[savedTheme] ?? 'night',
  mode: 'h', // 'h' = input is Hijri, 'g' = input is Gregorian
  result: null,
  today: todayUTC(),
};
const t = () => T[state.lang];

// ---------- formatting ----------
// Formatters are costly to create, so one per digit style is kept.
const formatters = {};
function fmt(kind) {
  const key = `${state.digits}-${kind}`;
  return (formatters[key] ??= new Intl.NumberFormat(state.digits === 'arab' ? 'ar-u-nu-arab' : 'en-u-nu-latn',
    kind === 'pct' ? { style: 'percent' } : { useGrouping: false }));
}
const n = (x) => fmt('n').format(x);
const pct = (x) => fmt('pct').format(x);
const toLatinDigits = (s) => s.replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0);

const hijriText = ({ y, m, d }) => `${n(d)} ${t().hijriMonths[m - 1]} ${n(y)} ${t().hSuffix}`;
function gregText(date) {
  const { y, m, d } = gParts(date);
  return state.lang === 'ar'
    ? `${n(d)} ${t().gregMonths[m - 1]} ${n(y)} ${t().gSuffix}`.trim()
    : `${t().gregMonths[m - 1]} ${n(d)}, ${n(y)}`;
}
const dateIn = (cal, g) => (cal === 'h' ? hijriText(hijriOf(g)) : gregText(g));

/** "٣ أيام", "يومين", "١١ يوماً"... Arabic number agreement; genitive forms unless `nominative`. */
function plural(count, unit, nominative = false) {
  if (state.lang === 'en') {
    const w = { d: 'day', m: 'month', y: 'year', w: 'week' }[unit];
    return `${n(count)} ${w}${count === 1 ? '' : 's'}`;
  }
  const [one, two, few, many, hundred] = (nominative ? T.ar.unitsNom : T.ar.units)[unit];
  if (count === 1) return one;
  if (count === 2) return two;
  const r = count % 100;
  if (r >= 3 && r <= 10) return `${n(count)} ${few}`;
  if (r <= 2) return `${n(count)} ${hundred}`;
  return `${n(count)} ${many}`;
}

/** Join "years, months, days" parts: "سنتين و٣ أشهر" / "2 years, 3 months". */
function partsPhrase(p, nominative = false) {
  const parts = [];
  if (p.years) parts.push(plural(p.years, 'y', nominative));
  if (p.months) parts.push(plural(p.months, 'm', nominative));
  if (p.days) parts.push(plural(p.days, 'd', nominative));
  return parts.join(t().and);
}

function relative(date) {
  const total = daysBetween(state.today, date);
  if (total === 0) return t().todayIs;
  const p = diffParts(state.today, date);
  let s = partsPhrase(p);
  if (p.years || p.months) s += t().totalDays(plural(Math.abs(total), 'd'));
  return total > 0 ? t().after(s) : t().before(s);
}

/** Turn a validateDate() error into a sentence. */
function errorText(v, mode) {
  const L = t();
  switch (v.error) {
    case 'empty': return null;
    case 'month': return L.errMonth;
    case 'day': return L.errDay;
    case 'monthLength': {
      const { y, m } = v.input;
      const name = (mode === 'h' ? L.hijriMonths : L.gregMonths)[m - 1];
      return L.errMonthLen(name, n(y), n(v.len));
    }
    default:
      return mode === 'h'
        ? L.errHRange(n(MIN_HIJRI.y), n(MAX_HIJRI.y))
        : L.errGRange(gregText(MIN_DATE), gregText(MAX_DATE));
  }
}
function check(mode, input) {
  const v = validateDate(mode, input);
  return v.error ? { ...v, input, message: errorText({ ...v, input }, mode) } : v;
}

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- astrolabe ----------
const astro = new Astrolabe($('astrolabe'));
let astroStarted = false;
function drawInstrument(date, { instant = false } = {}) {
  const ph = astro.update(date, { greg: t().gregMonths, hijri: t().hijriMonths, lang: state.lang }, { intro: !astroStarted, instant });
  astroStarted = true;
  const el = $('astrolabe');
  el.setAttribute('aria-valuenow', String(daysBetween(MIN_DATE, date)));
  el.setAttribute('aria-valuetext', t().astroLabel(hijriText(ph.hijri), gregText(date)));
  const age = Math.max(1, Math.round(ph.age));
  $('moonCaption').innerHTML = ph.illum < 0.02 ? t().moonNew : t().moon(plural(age, 'd'), pct(Math.round(ph.illum * 100) / 100));
}

/** Move the converter to `date` (from the astrolabe, the calendar or an occasion). */
function goTo(date, { instant = false, pushUrl = true, scroll = false } = {}) {
  if (!date || !inRange(date)) return;
  setFields(conv, state.mode === 'h' ? hijriOf(date) : gParts(date));
  convert({ instant, pushUrl });
  if (scroll) document.querySelector('.hero').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
}
const currentDate = () => state.result?.g ?? state.today;

astro.enableScrub({
  getDate: currentDate,
  onScrub: (d) => goTo(d, { instant: true, pushUrl: false }),
  onEnd: () => {
    calendar.follow(currentDate());
    if (state.result) history.replaceState(null, '', shareUrl());
  },
});
$('astrolabe').setAttribute('aria-valuemin', '0');
$('astrolabe').setAttribute('aria-valuemax', String(daysBetween(MIN_DATE, MAX_DATE)));
$('astrolabe').addEventListener('keydown', (e) => {
  const rtl = state.lang === 'ar';
  const cur = currentDate();
  const step = {
    ArrowUp: 1, ArrowDown: -1,
    ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1,
  }[e.key];
  let next = null;
  if (step) next = addDays(cur, step * (e.shiftKey ? 7 : 1));
  else if (e.key === 'PageUp') next = addHijriMonthsToDate(cur, 1);
  else if (e.key === 'PageDown') next = addHijriMonthsToDate(cur, -1);
  else if (e.key === 'Home') next = state.today;
  if (!next) return;
  e.preventDefault();
  goTo(next);
});

// ---------- stars ----------
// Drawn once per width. The canvas is as tall as the screen, so a mobile address bar
// sliding in and out (which changes innerHeight) never reshuffles the sky.
let starsWidth = 0;
function drawStars() {
  const c = $('stars');
  const w = innerWidth;
  if (w === starsWidth) return;
  starsWidth = w;
  const h = Math.max(innerHeight, screen.height || 0);
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr;
  c.style.height = `${h}px`;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const count = Math.round((w * h) / 5200);
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = rnd() < 0.93 ? rnd() * 0.9 + 0.2 : rnd() * 1.4 + 0.9;
    g.globalAlpha = 0.25 + rnd() * 0.6 * (1 - (y / h) * 0.6);
    g.fillStyle = rnd() < 0.15 ? '#E8CD8E' : '#F2E7CC';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
}

// ---------- date input groups (day field, month select, year field) ----------
const group = (d, m, y) => ({ d: $(d), m: $(m), y: $(y) });
const conv = group('d', 'm', 'y');
const born = group('ad', 'am', 'ay');

function fillMonths(g, mode) {
  const names = mode === 'h' ? t().hijriMonths : t().gregMonths;
  const keep = g.m.value || '1';
  g.m.textContent = '';
  names.forEach((name, i) => g.m.append(new Option(`${name} (${n(i + 1)})`, String(i + 1))));
  g.m.value = keep;
}
function setFields(g, { y, m, d }) {
  g.d.value = n(d);
  g.m.value = String(m);
  g.y.value = n(y);
}
function readFields(g) {
  const num = (el) => parseInt(toLatinDigits(el.value.trim()), 10);
  return { y: num(g.y), m: parseInt(g.m.value, 10), d: num(g.d) };
}
function markInvalid(g, field) {
  for (const k of ['d', 'm', 'y']) {
    if (k === field) g[k].setAttribute('aria-invalid', 'true');
    else g[k].removeAttribute('aria-invalid');
  }
}
/** Re-show the fields in the chosen digits, keeping whatever was typed. */
function refreshFields(g, mode) {
  const v = readFields(g);
  fillMonths(g, mode);
  if (Number.isFinite(v.y)) g.y.value = n(v.y);
  if (Number.isFinite(v.d)) g.d.value = n(v.d);
}
/** Digits only, and the chosen digit style once the field is left. */
function wireNumber(el, run) {
  el.addEventListener('input', () => {
    const clean = el.value.replace(/[^0-9٠-٩۰-۹]/g, '');
    if (clean !== el.value) el.value = clean;
    run();
  });
  el.addEventListener('change', () => {
    const v = parseInt(toLatinDigits(el.value), 10);
    if (Number.isFinite(v)) el.value = n(v);
  });
}
function wireGroup(g, run) {
  wireNumber(g.d, run);
  wireNumber(g.y, run);
  g.m.addEventListener('change', run);
}

/**
 * A self-contained date picker for the days calculator: its own Hijri/Gregorian switch
 * plus day, month and year fields. Built into a <div class="dg" data-dg="X" data-label="key">.
 */
class DateGroup {
  constructor(host, onChange) {
    this.mode = 'h';
    this.onChange = onChange;
    const id = host.dataset.dg;
    this.labelKey = host.dataset.label;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-labelledby', `dg${id}L`);
    host.innerHTML = `
      <div class="dg-head">
        <span class="dg-label" id="dg${id}L"></span>
        <div class="mini-tabs" role="group">
          <button type="button" data-cal="h" aria-pressed="true"></button>
          <button type="button" data-cal="g" aria-pressed="false"></button>
        </div>
      </div>
      <div class="fields">
        <div class="field"><label for="dg${id}d"></label><input id="dg${id}d" inputmode="numeric" maxlength="2"></div>
        <div class="field"><label for="dg${id}m"></label><select id="dg${id}m"></select></div>
        <div class="field"><label for="dg${id}y"></label><input id="dg${id}y" inputmode="numeric" maxlength="4"></div>
      </div>`;
    this.host = host;
    this.g = group(`dg${id}d`, `dg${id}m`, `dg${id}y`);
    this.tabs = host.querySelectorAll('.mini-tabs button');
    this.tabs.forEach((b) => b.addEventListener('click', () => this.setMode(b.dataset.cal)));
    wireGroup(this.g, () => onChange());
    this.relabel();
  }
  relabel() {
    const L = t();
    this.host.querySelector('.dg-label').textContent = L[this.labelKey];
    this.host.querySelector('.mini-tabs').setAttribute('aria-label', L.calChoice);
    this.tabs[0].textContent = L.hijriShort;
    this.tabs[1].textContent = L.gregShort;
    const labels = this.host.querySelectorAll('label');
    labels[0].textContent = L.day; labels[1].textContent = L.month; labels[2].textContent = L.year;
    refreshFields(this.g, this.mode);
  }
  setMode(mode) {
    if (mode === this.mode) return;
    const v = this.read();
    this.mode = mode;
    this.tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cal === mode)));
    fillMonths(this.g, mode);
    if (v.g) this.set(v.g);
    this.onChange();
  }
  set(date) { setFields(this.g, this.mode === 'h' ? hijriOf(date) : gParts(date)); }
  read() {
    const v = check(this.mode, readFields(this.g));
    markInvalid(this.g, v.error && v.error !== 'empty' ? v.field : null);
    return v;
  }
}

// ---------- converter ----------
function showConvertError(message, field) {
  state.result = null;
  ['rFrom', 'rBig', 'rMeta', 'rWhen'].forEach((id) => ($(id).textContent = ''));
  $('rError').hidden = false;
  $('rError').textContent = message;
  markInvalid(conv, field);
  $('copy').disabled = $('share').disabled = $('shareImg').disabled = true;
  // Keep the instrument alive: if nothing has been shown yet, set it to today.
  if (!astroStarted) drawInstrument(state.today);
}

function convert({ pushUrl = true, instant = false } = {}) {
  $('rError').hidden = true;
  const v = check(state.mode, readFields(conv));
  if (v.error) return showConvertError(v.message ?? t().errEmpty, v.field);
  markInvalid(conv, null);
  const { g, h } = v;
  state.result = { g, h };
  const L = t();
  const wd = L.weekdays[g.getUTCDay()];
  $('rFrom').textContent = state.mode === 'h' ? L.isGreg : L.isHijri;
  $('rBig').textContent = state.mode === 'h' ? gregText(g) : hijriText(h);
  $('rBig').classList.toggle('long', $('rBig').textContent.length > 20);
  $('rMeta').textContent = L.meta(wd, n(hijriMonthLength(h.y, h.m)), L.hijriMonths[h.m - 1]);
  $('rWhen').textContent = relative(g);
  $('copy').disabled = $('share').disabled = $('shareImg').disabled = false;
  drawInstrument(g, { instant });
  // While the rings are dragged the calendar waits for the drop; during start-up it is built later.
  if (!instant && booted) calendar.follow(g);
  if (pushUrl) history.replaceState(null, '', shareUrl());
}

function shareUrl() {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  if (!state.result) return u.toString();
  const pad = (x) => String(x).padStart(2, '0');
  const { y, m, d } = state.mode === 'h' ? state.result.h : gParts(state.result.g);
  u.searchParams.set(state.mode, `${y}-${pad(m)}-${pad(d)}`);
  return u.toString();
}

function setPressed(a, b, firstOn) {
  $(a).setAttribute('aria-pressed', String(firstOn));
  $(b).setAttribute('aria-pressed', String(!firstOn));
}

function setMode(mode) {
  if (state.mode === mode) return;
  const prev = state.result;
  state.mode = mode;
  setPressed('modeH', 'modeG', mode === 'h');
  fillMonths(conv, mode);
  // Switching direction flips the input to the date that was just shown as the result.
  if (prev) setFields(conv, mode === 'h' ? prev.h : gParts(prev.g));
  convert();
}

function setToday({ pushUrl = true } = {}) {
  setFields(conv, state.mode === 'h' ? hijriOf(state.today) : gParts(state.today));
  convert({ pushUrl });
}

// ---------- monthly calendar ----------
const calendar = {
  mode: 'h', y: 0, m: 0,
  /** Show the month that holds `g`. */
  follow(g) {
    const p = this.mode === 'h' ? hijriOf(g) : gParts(g);
    this.y = p.y; this.m = p.m;
    this.render();
  },
  step(k) {
    let { y, m } = this;
    m += k;
    if (m > 12) { m = 1; y += 1; } else if (m < 1) { m = 12; y -= 1; }
    if (!monthGrid(this.mode, y, m)) return;
    this.y = y; this.m = m;
    this.render();
  },
  setMode(mode) {
    if (mode === this.mode) return;
    const anchor = monthGrid(this.mode, this.y, this.m)?.first ?? currentDate();
    this.mode = mode;
    setPressed('calH', 'calG', mode === 'h');
    this.follow(addDays(anchor, 14));
  },
  render() {
    const L = t();
    const grid = monthGrid(this.mode, this.y, this.m);
    if (!grid) return;
    const other = this.mode === 'h' ? 'g' : 'h';
    const last = addDays(grid.first, grid.len - 1);
    $('calMonth').textContent = this.mode === 'h'
      ? `${L.hijriMonths[this.m - 1]} ${n(this.y)} ${L.hSuffix}`
      : state.lang === 'ar' ? `${L.gregMonths[this.m - 1]} ${n(this.y)} ${L.gSuffix}` : `${L.gregMonths[this.m - 1]} ${n(this.y)}`;
    const span = (d) => (other === 'h'
      ? (({ y, m }) => `${L.hijriMonths[m - 1]} ${n(y)}`)(hijriOf(d))
      : (({ y, m }) => `${L.gregMonths[m - 1]} ${n(y)}`)(gParts(d)));
    const a = span(grid.first), b = span(last);
    $('calSub').textContent = a === b ? a : `${a} – ${b}`;
    $('calHead').innerHTML = L.weekdaysShort.map((w) => `<th scope="col">${w}</th>`).join('');

    // occasions falling in this month (each day of multi-day ones)
    const occ = new Map();
    for (const o of OCCASIONS) {
      for (const hit of occurrences(o, addDays(grid.first, -31), 3)) {
        for (let i = 0; i < hit.days; i++) {
          const k = daysBetween(grid.first, addDays(hit.date, i));
          if (k >= 0 && k < grid.len) occ.set(k, [...(occ.get(k) ?? []), L.occ[hit.key]]);
        }
      }
    }
    const sel = state.result?.g;
    const body = $('calBody');
    body.textContent = '';
    let row = document.createElement('tr');
    for (let i = 0; i < grid.offset; i++) row.append(document.createElement('td'));
    for (let k = 0; k < grid.len; k++) {
      const date = addDays(grid.first, k);
      const col = (grid.offset + k) % 7;
      if (col === 0 && k > 0) { body.append(row); row = document.createElement('tr'); }
      const td = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = col >= 5 ? 'day wk' : 'day';
      const op = other === 'h' ? hijriOf(date) : gParts(date);
      const monthStart = op.d === 1 || k === 0;
      const sub = monthStart
        ? `${n(op.d)} ${(other === 'h' ? L.hijriMonths : L.gregMonths)[op.m - 1]}`
        : n(op.d);
      btn.innerHTML = `<span class="p">${n(k + 1)}</span><span class="s${monthStart ? ' mstart' : ''}">${sub}</span>`;
      const names = occ.get(k);
      let label = `${L.weekdays[date.getUTCDay()]} ${dateIn('h', date)}، ${gregText(date)}`;
      if (names) { btn.classList.add('occ'); label += `، ${names.join('، ')}`; btn.title = names.join('، '); }
      if (daysBetween(state.today, date) === 0) { btn.classList.add('today'); btn.setAttribute('aria-current', 'date'); }
      if (sel && daysBetween(sel, date) === 0) btn.classList.add('sel');
      btn.setAttribute('aria-label', state.lang === 'ar' ? label : label.replaceAll('،', ','));
      btn.addEventListener('click', () => goTo(date, { scroll: true }));
      td.append(btn);
      row.append(td);
    }
    const filled = (grid.offset + grid.len) % 7;
    if (filled) for (let c = filled; c < 7; c++) row.append(document.createElement('td'));
    body.append(row);
  },
};
$('calH').addEventListener('click', () => calendar.setMode('h'));
$('calG').addEventListener('click', () => calendar.setMode('g'));
$('calPrev').addEventListener('click', () => calendar.step(-1));
$('calNext').addEventListener('click', () => calendar.step(1));
$('calThis').addEventListener('click', () => calendar.follow(state.today));
$('calPrint').addEventListener('click', () => print());

// ---------- age ----------
const age = { mode: 'h', last: null };

function agePhrase(p) {
  const parts = [];
  if (p.years) parts.push(['y', p.years]);
  if (p.months) parts.push(['m', p.months]);
  if (p.days) parts.push(['d', p.days]);
  if (!parts.length) return { big: plural(0, 'd', true), rest: '' };
  const [first, ...more] = parts.map(([u, c]) => plural(c, u, true));
  const rest = more.length ? (state.lang === 'ar' ? 'و' + more.join(' و') : more.join(', ')) : t().exact;
  return { big: first, rest };
}

// "تكمل فيه ٢٧ سنة" / "you turn 27"
const turnsText = (x) => (state.lang === 'ar' ? plural(x, 'y') : n(x));

function setAgeMode(mode) {
  if (age.mode === mode) return;
  age.mode = mode;
  setPressed('ageModeH', 'ageModeG', mode === 'h');
  fillMonths(born, mode);
  if (age.last) setFields(born, mode === 'h' ? age.last.h : gParts(age.last.g));
  calcAge();
}

function calcAge() {
  const out = $('ageOut'), err = $('agErr'), empty = $('agEmpty');
  err.hidden = true; empty.hidden = true; out.hidden = true;
  const v = check(age.mode, readFields(born));
  if (v.error === 'empty') {
    markInvalid(born, null);
    age.last = null; empty.hidden = false; empty.textContent = t().ageEmpty;
    return;
  }
  let msg = v.message, field = v.field;
  if (!v.error && v.g > state.today) { msg = t().errFuture; field = 'y'; }
  markInvalid(born, msg ? field : null);
  if (msg) { age.last = null; err.hidden = false; err.textContent = msg; return; }

  age.last = v;
  const r = ageReport(v.g, state.today);
  const L = t();
  const G = agePhrase(r.gregorian), H = agePhrase(r.hijri);
  $('agG').textContent = G.big; $('agGr').textContent = G.rest;
  $('agH').textContent = H.big; $('agHr').textContent = H.rest;
  $('agLived').textContent = plural(r.daysLived, 'd');
  $('agBorn').textContent = L.bornVal(L.weekdays[r.weekday], age.mode === 'h' ? gregText(v.g) : hijriText(r.birthHijri));
  const when = (date) => (daysBetween(state.today, date) === 0 ? L.birthdayToday : relative(date));
  $('agNextG').textContent = L.nextVal(gregText(r.nextGregorian.date), turnsText(r.nextGregorian.turns), when(r.nextGregorian.date));
  $('agNextH').textContent = r.nextHijri ? L.nextVal(hijriText(r.nextHijri.hijri), turnsText(r.nextHijri.turns), when(r.nextHijri.date)) : '';
  out.hidden = false;
}

/** Birthdays for the coming 30 years in both calendars, with a reminder the day before. */
$('ageIcs').addEventListener('click', () => {
  if (!age.last) return;
  const L = t();
  const birth = age.last.g, bh = age.last.h;
  const events = [];
  const th = hijriOf(state.today);
  for (let y = Math.max(th.y, bh.y + 1); y <= Math.min(th.y + 30, MAX_HIJRI.y); y++) {
    const d = Math.min(bh.d, hijriMonthLength(y, bh.m));
    const g = toGregorian(y, bh.m, d);
    if (g && g >= state.today) events.push({ uid: `bh-${y}@miqat`, date: g, summary: L.ageEventH(turnsText(y - bh.y)), description: hijriText({ y, m: bh.m, d }), alarm: true });
  }
  const { m, d } = gParts(birth);
  const gy0 = state.today.getUTCFullYear();
  for (let y = gy0; y <= gy0 + 30; y++) {
    const g = addGregorianMonths(birth, (y - birth.getUTCFullYear()) * 12);
    if (g && g >= state.today && y > birth.getUTCFullYear()) events.push({ uid: `bg-${y}-${m}-${d}@miqat`, date: g, summary: L.ageEventG(turnsText(y - birth.getUTCFullYear())), alarm: true });
  }
  downloadFile('birthday-miqat.ics', buildICS({ name: L.ageIcsName, events }));
  toast(L.occAllDone);
});

// ---------- days calculator ----------
const days = { tab: 'diff' };
function calcDiff() {
  const L = t();
  const A = days.A.read(), B = days.B.read();
  const out = $('diffOut'), err = $('diffErr'), empty = $('diffEmpty');
  out.hidden = err.hidden = empty.hidden = true;
  const bad = [A, B].find((v) => v.error && v.error !== 'empty');
  if (bad) { err.hidden = false; err.textContent = bad.message; return; }
  if (A.error || B.error) { empty.hidden = false; empty.textContent = L.diffEmpty; return; }
  const raw = daysBetween(A.g, B.g);
  const inclusive = $('inclusive').checked ? 1 : 0;
  const total = Math.abs(raw) + inclusive;
  const [x, y] = raw >= 0 ? [A, B] : [B, A];
  $('diffDir').textContent = raw < 0 ? L.diffBackwards : raw === 0 && !inclusive ? L.sameDay : '';
  $('diffTotal').textContent = plural(total, 'd', true);
  const hp = hijriDiff(x.h, y.h), gp = diffParts(x.g, y.g);
  $('diffH').textContent = partsPhrase(hp, true) || L.sameDay;
  $('diffG').textContent = partsPhrase(gp, true) || L.sameDay;
  const w = Math.floor(total / 7), r = total % 7;
  $('diffW').textContent = [w && plural(w, 'w', true), r && plural(r, 'd', true)].filter(Boolean).join(L.and) || plural(0, 'd', true);
  $('diffWork').textContent = plural(countWorkingDays(x.g, addDays(y.g, inclusive)), 'd', true);
  out.hidden = false;
}
function fillUnits() {
  const L = t();
  const keep = $('addUnit').value || 'd';
  $('addUnit').textContent = '';
  for (const [k, label] of Object.entries(L.addUnits)) $('addUnit').append(new Option(label, k));
  $('addUnit').value = keep;
}
function calcAdd() {
  const L = t();
  const C = days.C.read();
  const out = $('addOut'), err = $('addErr'), empty = $('addEmpty');
  out.hidden = err.hidden = empty.hidden = true;
  const amount = parseInt(toLatinDigits($('addN').value), 10);
  if (C.error && C.error !== 'empty') { err.hidden = false; err.textContent = C.message; return; }
  if (C.error || !Number.isFinite(amount)) { empty.hidden = false; empty.textContent = L.addEmpty; return; }
  const k = amount * Number($('addDir').value);
  const unit = $('addUnit').value;
  const res = {
    d: () => addDays(C.g, k), w: () => addDays(C.g, k * 7),
    hm: () => addHijriMonthsToDate(C.g, k), gm: () => addGregorianMonths(C.g, k),
    hy: () => addHijriMonthsToDate(C.g, k * 12), gy: () => addGregorianMonths(C.g, k * 12),
  }[unit]();
  if (!res || !inRange(res)) { err.hidden = false; err.textContent = L.addOut; return; }
  const cal = days.C.mode;
  $('addBig').textContent = dateIn(cal, res);
  $('addBig').classList.toggle('long', $('addBig').textContent.length > 20);
  $('addOther').textContent = dateIn(cal === 'h' ? 'g' : 'h', res);
  $('addMeta').textContent = `${L.weekdays[res.getUTCDay()]}، ${relative(res)}`.replace('،', state.lang === 'ar' ? '،' : ',');
  out.hidden = false;
}
function setDaysTab(tab) {
  days.tab = tab;
  setPressed('daysDiffTab', 'daysAddTab', tab === 'diff');
  $('diffPane').hidden = tab !== 'diff';
  $('addPane').hidden = tab !== 'add';
}
days.A = new DateGroup(document.querySelector('[data-dg="A"]'), calcDiff);
days.B = new DateGroup(document.querySelector('[data-dg="B"]'), calcDiff);
days.C = new DateGroup(document.querySelector('[data-dg="C"]'), calcAdd);
$('daysDiffTab').addEventListener('click', () => setDaysTab('diff'));
$('daysAddTab').addEventListener('click', () => setDaysTab('add'));
$('inclusive').addEventListener('change', calcDiff);
wireNumber($('addN'), calcAdd);
$('addDir').addEventListener('change', calcAdd);
$('addUnit').addEventListener('change', calcAdd);

// ---------- occasions timeline ----------
function renderOccasions() {
  const L = t();
  const list = upcomingOccasions(state.today);
  const ol = $('occList');
  ol.textContent = '';
  const max = Math.max(...list.map((o) => daysBetween(state.today, o.date)), 1);
  // Place each label by its real distance from today; stack the ones that would collide.
  const width = $('tl').clientWidth || 1000;
  const gap = (196 / width) * 100;
  const rowEnds = [];
  for (const o of list) {
    const left = daysBetween(state.today, o.date);
    const x = 9 + (Math.max(0, left) / max) * 84;
    let row = rowEnds.findIndex((end) => x - end >= gap);
    if (row === -1) { row = rowEnds.length; rowEnds.push(x); } else rowEnds[row] = x;

    const li = document.createElement('li');
    li.className = 'tl-item';
    li.style.setProperty('--x', x.toFixed(2));
    li.style.setProperty('--row', row);
    const b = document.createElement('button');
    b.type = 'button';
    const span = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text ?? '' });
    const dates = span('tl-dates');
    dates.append(hijriText(o.hijri), document.createElement('br'), gregText(o.date));
    const count = left < 0 ? L.ongoing : L.daysLeft(left) ?? L.after(plural(left, 'd'));
    b.append(span('tl-name', L.occ[o.key]), dates, span('tl-count', count));
    b.addEventListener('click', () => goTo(o.date, { scroll: true }));
    li.append(b);
    ol.append(li);
  }
  $('tl').style.setProperty('--rows', rowEnds.length);
}

/** Every occasion for the next five years, as one calendar file. */
$('occIcs').addEventListener('click', () => {
  const L = t();
  const events = OCCASIONS.flatMap((o) => occurrences(o, state.today, o.m == null ? 60 : 5)).map((o) => ({
    uid: `${o.key}-${gParts(o.date).y}-${gParts(o.date).m}-${gParts(o.date).d}@miqat`,
    date: o.date, days: o.days, summary: L.occ[o.key], description: `${hijriText(o.hijri)}. ${L.icsNote}`,
  }));
  downloadFile('occasions-miqat.ics', buildICS({ name: L.icsName, events }));
  toast(L.occAllDone);
});

// ---------- share as image ----------
$('shareImg').addEventListener('click', async () => {
  if (!state.result) return;
  const btn = $('shareImg');
  btn.disabled = true;
  try {
    const { makeCard } = await import('./card.js');
    const L = t();
    const { g, h } = state.result;
    const blob = await makeCard(g, {
      lang: state.lang, theme: state.theme, brand: L.brand, tagline: L.cardTagline,
      hijriText: hijriText(h), gregLine: `${L.weekdays[g.getUTCDay()]}${state.lang === 'ar' ? '، ' : ', '}${gregText(g)}`,
      url: SITE, names: { greg: L.gregMonths, hijri: L.hijriMonths },
    });
    const { y, m, d } = h;
    const file = new File([blob], `miqat-${y}-${m}-${d}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: L.brand, text: `${hijriText(h)} = ${gregText(g)}` });
    } else {
      downloadFile(file.name, file);
      toast(L.imageReady);
    }
  } catch (e) {
    if (e?.name !== 'AbortError') toast(t().imageFailed);
  } finally {
    btn.disabled = false;
  }
});

// ---------- page chrome ----------
function applyLang() {
  const L = t();
  const html = document.documentElement;
  html.lang = state.lang;
  html.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = L.docTitle;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = L[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', L[el.dataset.i18nAria]));
  // Accessible names start with the visible text (WCAG 2.5.3 label in name).
  const langText = state.lang === 'ar' ? 'EN' : 'ع';
  $('lang').textContent = langText;
  $('lang').setAttribute('aria-label', `${langText}${state.lang === 'ar' ? '،' : ','} ${L.langLabel}`);
  $('astrolabe').setAttribute('aria-label', L.astroName);
  if (!isSupported()) { $('unsupported').hidden = false; $('unsupported').textContent = L.unsupported; }
}
function applyDigits() {
  const text = state.digits === 'arab' ? '123' : '١٢٣';
  $('digits').textContent = text;
  $('digits').setAttribute('aria-label', `${text} ${t().digitsLabel}`);
}
function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  $('theme').textContent = state.theme === 'night' ? '☀' : '☾';
  document.querySelector('meta[name="theme-color"]').content = state.theme === 'night' ? '#0E1F3F' : '#E6ECF2';
}
function rerender() {
  applyLang(); applyDigits();
  refreshFields(conv, state.mode);
  convert({ pushUrl: false });
  refreshFields(born, age.mode);
  calcAge();
  for (const k of ['A', 'B', 'C']) days[k].relabel();
  fillUnits();
  if (Number.isFinite(parseInt(toLatinDigits($('addN').value), 10))) $('addN').value = n(parseInt(toLatinDigits($('addN').value), 10));
  calcDiff(); calcAdd();
  renderOccasions();
}

// ---------- events ----------
$('lang').addEventListener('click', () => {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  // Each language starts with its natural digits; the digits button can still override.
  state.digits = state.lang === 'ar' ? 'arab' : 'latn';
  store.set('lang', state.lang); store.set('digits', state.digits);
  rerender();
});
$('digits').addEventListener('click', () => {
  state.digits = state.digits === 'arab' ? 'latn' : 'arab';
  store.set('digits', state.digits);
  rerender();
});
$('theme').addEventListener('click', () => {
  state.theme = state.theme === 'night' ? 'day' : 'night';
  store.set('theme', state.theme);
  applyTheme();
});
$('modeH').addEventListener('click', () => setMode('h'));
$('modeG').addEventListener('click', () => setMode('g'));
$('today').addEventListener('click', () => setToday());
$('ageModeH').addEventListener('click', () => setAgeMode('h'));
$('ageModeG').addEventListener('click', () => setAgeMode('g'));
document.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));
wireGroup(conv, () => convert());
wireGroup(born, calcAge);

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (innerWidth === starsWidth) return; // height-only changes (mobile address bar) need nothing
    drawStars();
    renderOccasions();
  }, 150);
});

// A tab left open past midnight: move "today" forward when the page is looked at again.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const now = todayUTC();
  if (now.getTime() === state.today.getTime()) return;
  state.today = now;
  convert({ pushUrl: false });
  calcAge(); calcDiff(); calcAdd();
  renderOccasions();
});

async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? msg : t().copyFailed);
  }
}
$('copy').addEventListener('click', () => {
  if (!state.result) return;
  const { g, h } = state.result;
  const joiner = state.lang === 'ar' ? ' الموافق ' : ' = ';
  const text = state.mode === 'h' ? hijriText(h) + joiner + gregText(g) : gregText(g) + joiner + hijriText(h);
  copyText(text, t().copied);
});
$('share').addEventListener('click', () => copyText(shareUrl(), t().linkCopied));

// ---------- installable app ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
let installPrompt = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('install').hidden = false;
});
$('install').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  $('install').hidden = true;
});
addEventListener('appinstalled', () => { $('install').hidden = true; });

// ---------- boot ----------
// The converter and instrument are drawn first; everything below the fold follows a frame later,
// so the first screen paints as early as possible.
let booted = false;
applyTheme(); applyLang(); applyDigits(); drawStars();

const params = new URLSearchParams(location.search);
const parseParam = (s) => (s && /^\d{1,4}-\d{1,2}-\d{1,2}$/.test(s) ? s.split('-').map(Number) : null);
const qh = parseParam(params.get('h')), qg = parseParam(params.get('g'));
if (qg && !qh) { state.mode = 'g'; setPressed('modeH', 'modeG', false); }
fillMonths(conv, state.mode);
const q = qh || qg;
if (q) {
  const [y, m, d] = q;
  setFields(conv, { y, m: m >= 1 && m <= 12 ? m : 1, d });
  if (m < 1 || m > 12) conv.m.value = ''; // let validation report the bad month
  convert({ pushUrl: false });
} else {
  setToday({ pushUrl: false }); // opening the page shouldn't rewrite its address
}
// Each part runs as its own short task, so the page stays responsive while it fills in.
const later = (fn) => new Promise((done) => setTimeout(() => { fn(); done(); }, 0));
requestAnimationFrame(async () => {
  await later(() => { booted = true; calendar.follow(currentDate()); });
  await later(() => { fillMonths(born, age.mode); calcAge(); });
  await later(() => { days.A.set(state.today); fillUnits(); calcDiff(); calcAdd(); });
  await later(renderOccasions);
});
