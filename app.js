import {
  hijriMonthLength, todayUTC, gParts, hijriOf, diffParts, daysBetween, upcomingOccasions,
  isSupported, ageReport, validateDate, MIN_HIJRI, MAX_HIJRI, MIN_DATE, MAX_DATE,
} from './calendar.js';
import { Astrolabe } from './astrolabe.js';
import { T } from './i18n.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
const locale = () => (state.digits === 'arab' ? 'ar-u-nu-arab' : 'en-u-nu-latn');
const n = (x) => new Intl.NumberFormat(locale(), { useGrouping: false }).format(x);
const pct = (x) => new Intl.NumberFormat(locale(), { style: 'percent' }).format(x);
const toLatinDigits = (s) => s.replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0);

const hijriText = ({ y, m, d }) => `${n(d)} ${t().hijriMonths[m - 1]} ${n(y)} ${t().hSuffix}`;
function gregText(date) {
  const { y, m, d } = gParts(date);
  return state.lang === 'ar'
    ? `${n(d)} ${t().gregMonths[m - 1]} ${n(y)} ${t().gSuffix}`.trim()
    : `${t().gregMonths[m - 1]} ${n(d)}, ${n(y)}`;
}

/** "٣ أيام", "يومين", "١١ يوماً"... Arabic number agreement; genitive forms unless `nominative`. */
function plural(count, unit, nominative = false) {
  if (state.lang === 'en') {
    const w = { d: 'day', m: 'month', y: 'year' }[unit];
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

function relative(date) {
  const total = daysBetween(state.today, date);
  if (total === 0) return t().todayIs;
  const p = diffParts(state.today, date);
  const parts = [];
  if (p.years) parts.push(plural(p.years, 'y'));
  if (p.months) parts.push(plural(p.months, 'm'));
  if (p.days) parts.push(plural(p.days, 'd'));
  let s = parts.join(t().and);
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

// ---------- astrolabe ----------
const astro = new Astrolabe($('astrolabe'));
let astroStarted = false;
function drawInstrument(date) {
  const ph = astro.update(date, { greg: t().gregMonths, hijri: t().hijriMonths, lang: state.lang }, { intro: !astroStarted });
  astroStarted = true;
  $('astrolabe').setAttribute('aria-label', t().astroLabel(hijriText(ph.hijri), gregText(date)));
  const age = Math.max(1, Math.round(ph.age));
  $('moonCaption').innerHTML = ph.illum < 0.02 ? t().moonNew : t().moon(plural(age, 'd'), pct(Math.round(ph.illum * 100) / 100));
}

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

// ---------- converter ----------
function showConvertError(message, field) {
  state.result = null;
  ['rFrom', 'rBig', 'rMeta', 'rWhen'].forEach((id) => ($(id).textContent = ''));
  $('rError').hidden = false;
  $('rError').textContent = message;
  markInvalid(conv, field);
  $('copy').disabled = $('share').disabled = true;
  // Keep the instrument alive: if nothing has been shown yet, set it to today.
  if (!astroStarted) drawInstrument(state.today);
}

function convert({ pushUrl = true } = {}) {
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
  $('copy').disabled = $('share').disabled = false;
  drawInstrument(g);
  if (pushUrl) history.replaceState(null, '', shareUrl());
}

function shareUrl() {
  const u = new URL(location.href);
  u.search = '';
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

// ---------- occasions timeline ----------
function renderOccasions() {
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
    const x = 9 + (left / max) * 84;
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
    b.append(span('tl-name', t().occ[o.key]), dates, span('tl-count', t().daysLeft(left) ?? t().after(plural(left, 'd'))));
    b.addEventListener('click', () => {
      setFields(conv, state.mode === 'h' ? o.hijri : gParts(o.date));
      convert();
      document.querySelector('.hero').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
    li.append(b);
    ol.append(li);
  }
  $('tl').style.setProperty('--rows', rowEnds.length);
}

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
  $('lang').setAttribute('aria-label', `${langText}، ${L.langLabel}`.replace('،', state.lang === 'ar' ? '،' : ','));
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

for (const [g, run] of [[conv, () => convert()], [born, calcAge]]) {
  for (const el of [g.d, g.y]) {
    // Digits only (Western, Arabic-Indic or Persian), so "1a" can't quietly become 1.
    el.addEventListener('input', () => {
      const clean = el.value.replace(/[^0-9٠-٩۰-۹]/g, '');
      if (clean !== el.value) el.value = clean;
      run();
    });
    // When the field loses focus, show its number in the chosen digits (typed 1420 -> ١٤٢٠).
    el.addEventListener('change', () => {
      const v = parseInt(toLatinDigits(el.value), 10);
      if (Number.isFinite(v)) el.value = n(v);
    });
  }
  g.m.addEventListener('change', run);
}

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
  calcAge();
  renderOccasions();
});

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}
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

// ---------- boot ----------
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
fillMonths(born, age.mode);
calcAge();
renderOccasions();
