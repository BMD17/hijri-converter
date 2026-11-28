import {
  toHijri, toGregorian, hijriMonthLength, gregorianMonthLength, todayUTC, gParts, gDate,
  hijriOf, diffParts, daysBetween, upcomingOccasions, isSupported, ageReport, MIN_HIJRI, MAX_HIJRI,
} from './calendar.js';
import { Astrolabe } from './astrolabe.js';

const $ = (id) => document.getElementById(id);

const T = {
  ar: {
    brand: 'ميقات', tagline: 'محوّل التاريخ الهجري والميلادي', title: 'محوّل التاريخ الهجري والميلادي',
    occLead: 'اضغط على أي مناسبة لتحويل تاريخها.', todayMark: 'اليوم',
    fromHijri: 'من الهجري', fromGreg: 'من الميلادي', modeLabel: 'اتجاه التحويل',
    day: 'اليوم', month: 'الشهر', year: 'السنة', today: 'اليوم',
    copy: 'نسخ التاريخ', share: 'نسخ الرابط', copied: 'تم نسخ التاريخ', linkCopied: 'تم نسخ الرابط',
    occTitle: 'المناسبات القادمة',
    occNote: 'مواعيد رمضان والعيدين حسب تقويم أم القرى، وقد تختلف يوماً حسب إعلان رؤية الهلال.',
    foot1: 'التحويل حسب تقويم أم القرى المعتمد في المملكة العربية السعودية، ويغطي من ١٣٠٠ إلى ١٥٠٠ هـ. كل الحساب يتم في متصفحك ولا يُرسل أي شيء.',
    source: 'الكود المصدري على GitHub',
    digitsLabel: 'تبديل الأرقام', themeLabel: 'تبديل الوضع الليلي والنهاري',
    hijriMonths: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
    gregMonths: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    weekdays: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    hSuffix: 'هـ', gSuffix: 'م',
    isHijri: (s) => `يوافق بالهجري`, isGreg: () => `يوافق بالميلادي`,
    meta: (wd, len, mName) => `يوم ${wd}، وشهر ${mName} فيه ${len} يوماً`,
    todayIs: 'هذا تاريخ اليوم',
    after: (s) => `بعد ${s}`, before: (s) => `قبل ${s}`,
    and: ' و',
    units: {
      // Forms used after بعد / قبل (genitive): بعد يومين، قبل ٣ أشهر، بعد ١١ يوماً
      d: ['يوم', 'يومين', 'أيام', 'يوماً', 'يوم'],
      m: ['شهر', 'شهرين', 'أشهر', 'شهراً', 'شهر'],
      y: ['سنة', 'سنتين', 'سنوات', 'سنة', 'سنة'],
    },
    totalDays: (s) => ` (${s})`,
    // Nominative forms for stating an age: عمرك سنتان، ٢٦ سنة، شهر واحد
    unitsNom: {
      d: ['يوم واحد', 'يومان', 'أيام', 'يوماً', 'يوم'],
      m: ['شهر واحد', 'شهران', 'أشهر', 'شهراً', 'شهر'],
      y: ['سنة واحدة', 'سنتان', 'سنوات', 'سنة', 'سنة'],
    },
    ageTitle: 'احسب عمرك',
    ageNote: 'اكتب تاريخ ميلادك بالهجري أو بالميلادي، ويظهر عمرك بالتقويمين. التاريخ لا يُحفظ ولا يُرسل.',
    ageModeLabel: 'تقويم تاريخ الميلاد', ageH: 'بالهجري', ageG: 'بالميلادي',
    birthDate: 'تاريخ الميلاد',
    ageInG: 'عمرك بالميلادي', ageInH: 'عمرك بالهجري',
    ageEmpty: 'اكتب يوم الميلاد وسنته ليظهر عمرك.',
    errFuture: 'تاريخ الميلاد بعد اليوم، راجع السنة.',
    lived: 'الأيام التي عشتها', bornOn: 'وُلدت يوم', nextG: 'ميلادك القادم بالميلادي', nextH: 'ميلادك القادم بالهجري',
    livedVal: (x) => x,
    bornVal: (wd, other) => `${wd}، ويوافق ${other}`,
    nextVal: (date, turns, when) => `${date}، تكمل فيه ${turns}، ${when}`,
    birthdayToday: 'اليوم',
    exact: 'بالتمام',
    errDay: 'اكتب يوماً صحيحاً.',
    errMonthLen: (m, y, len) => `شهر ${m} ${y} فيه ${len} يوماً فقط.`,
    errHRange: (a, b) => `اكتب سنة هجرية بين ${a} و${b}.`,
    errGRange: (a, b) => `اكتب سنة ميلادية بين ${a} و${b}.`,
    errEmpty: 'اكتب اليوم والسنة ليظهر التاريخ المقابل.',
    moon: (age, pct) => `وُلد الهلال قبل <b>${age}</b>، والمضاء من القمر <b>${pct}</b>`,
    moonNew: 'القمر في المحاق',
    occ: { ramadan: 'بداية رمضان', fitr: 'عيد الفطر', arafah: 'يوم عرفة', adha: 'عيد الأضحى', newyear: 'رأس السنة الهجرية', founding: 'يوم التأسيس', national: 'اليوم الوطني' },
    daysLeft: (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غداً' : null),
  },
  en: {
    brand: 'Miqat', tagline: 'Hijri ↔ Gregorian date converter', title: 'Hijri ↔ Gregorian date converter',
    occLead: 'Select an occasion to convert its date.', todayMark: 'Today',
    fromHijri: 'From Hijri', fromGreg: 'From Gregorian', modeLabel: 'Conversion direction',
    day: 'Day', month: 'Month', year: 'Year', today: 'Today',
    copy: 'Copy date', share: 'Copy link', copied: 'Date copied', linkCopied: 'Link copied',
    occTitle: 'Upcoming occasions',
    occNote: 'Ramadan and Eid dates follow the Umm al-Qura calendar and may shift by a day after the official moon sighting.',
    foot1: 'Conversions follow the Umm al-Qura calendar used in Saudi Arabia and cover 1300–1500 AH. Everything runs in your browser; nothing is sent anywhere.',
    source: 'Source code on GitHub',
    digitsLabel: 'Switch digits', themeLabel: 'Switch between night and day',
    hijriMonths: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'],
    gregMonths: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    hSuffix: 'AH', gSuffix: '',
    isHijri: () => 'In Hijri, that is', isGreg: () => 'In Gregorian, that is',
    meta: (wd, len, mName) => `A ${wd}. ${mName} has ${len} days`,
    todayIs: 'This is today',
    after: (s) => `In ${s}`, before: (s) => `${s} ago`,
    and: ', ',
    totalDays: (s) => ` (${s})`,
    ageTitle: 'Age calculator',
    ageNote: 'Enter your birth date in Hijri or Gregorian to see your age in both calendars. The date is never saved or sent.',
    ageModeLabel: 'Birth date calendar', ageH: 'Hijri', ageG: 'Gregorian',
    birthDate: 'Birth date',
    ageInG: 'Gregorian age', ageInH: 'Hijri age',
    ageEmpty: 'Enter your birth day and year to see your age.',
    errFuture: 'That birth date is after today. Check the year.',
    lived: 'Days lived', bornOn: 'Born on', nextG: 'Next Gregorian birthday', nextH: 'Next Hijri birthday',
    livedVal: (x) => x,
    bornVal: (wd, other) => `a ${wd}, which was ${other}`,
    nextVal: (date, turns, when) => `${date}, you turn ${turns}, ${when.charAt(0).toLowerCase() + when.slice(1)}`,
    birthdayToday: 'today',
    exact: 'exactly',
    errDay: 'Enter a valid day.',
    errMonthLen: (m, y, len) => `${m} ${y} has only ${len} days.`,
    errHRange: (a, b) => `Enter a Hijri year between ${a} and ${b}.`,
    errGRange: (a, b) => `Enter a Gregorian year between ${a} and ${b}.`,
    errEmpty: 'Enter the day and year to see the matching date.',
    moon: (age, pct) => `New moon was <b>${age}</b> ago, <b>${pct}</b> illuminated`,
    moonNew: 'New moon',
    occ: { ramadan: 'Start of Ramadan', fitr: 'Eid al-Fitr', arafah: 'Day of Arafah', adha: 'Eid al-Adha', newyear: 'Islamic New Year', founding: 'Founding Day', national: 'Saudi National Day' },
    daysLeft: (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : null),
  },
};

// ---------- preferences ----------
const store = {
  get(k, f) { try { return localStorage.getItem(k) ?? f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const state = {
  lang: store.get('lang', 'ar'),
  digits: store.get('digits', store.get('lang', 'ar') === 'ar' ? 'arab' : 'latn'),
  // Night is the instrument's home; 'dark'/'light' are values saved by the first version.
  theme: ({ dark: 'night', light: 'day' })[store.get('theme', 'night')] ?? store.get('theme', 'night'),
  mode: 'h', // 'h' = input is Hijri, 'g' = input is Gregorian
  result: null,
};
const t = () => T[state.lang];

// ---------- formatting ----------
const nf = () => new Intl.NumberFormat(state.digits === 'arab' ? 'ar-u-nu-arab' : 'en-u-nu-latn', { useGrouping: false });
const n = (x) => nf().format(x);
const toLatinDigits = (s) => s.replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0);

const hijriText = ({ y, m, d }) => `${n(d)} ${t().hijriMonths[m - 1]} ${n(y)} ${t().hSuffix}`;
const gregText = (date) => {
  const { y, m, d } = gParts(date);
  const s = state.lang === 'ar' ? `${n(d)} ${t().gregMonths[m - 1]} ${n(y)} ${t().gSuffix}` : `${t().gregMonths[m - 1]} ${n(d)}, ${n(y)}`;
  return s.trim();
};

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
  if (r === 0 || r === 1 || r === 2) return `${n(count)} ${hundred}`;
  return `${n(count)} ${many}`;
}

function relative(date) {
  const today = todayUTC();
  const total = daysBetween(today, date);
  if (total === 0) return t().todayIs;
  const p = diffParts(today, date);
  const parts = [];
  if (p.years) parts.push(plural(p.years, 'y'));
  if (p.months) parts.push(plural(p.months, 'm'));
  if (p.days) parts.push(plural(p.days, 'd'));
  let s = parts.join(t().and);
  if (p.years || p.months) s += t().totalDays(plural(Math.abs(total), 'd'));
  return total > 0 ? t().after(s) : t().before(s);
}

// ---------- astrolabe ----------
const astro = new Astrolabe($('astrolabe'));
let astroStarted = false;
function drawMoon(date) {
  const ph = astro.update(date, {
    greg: t().gregMonths, hijri: t().hijriMonths, lang: state.lang, digits: state.digits,
  }, { intro: !astroStarted });
  astroStarted = true;
  const age = Math.round(ph.age);
  const pct = new Intl.NumberFormat(state.digits === 'arab' ? 'ar-u-nu-arab' : 'en-u-nu-latn', { style: 'percent' }).format(Math.round(ph.illum * 100) / 100);
  $('moonCaption').innerHTML = ph.illum < 0.02 ? t().moonNew : t().moon(plural(Math.max(1, age), 'd'), pct);
}

// ---------- stars ----------
function drawStars() {
  const c = $('stars');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  c.width = w * dpr; c.height = h * dpr;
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

// ---------- form ----------
// A date input group: day field, month select, year field.
const group = (d, m, y) => ({ d: $(d), m: $(m), y: $(y) });
const conv = group('d', 'm', 'y');
const born = group('ad', 'am', 'ay');
const dIn = conv.d, mIn = conv.m, yIn = conv.y;

function fillMonthsOf(g, mode) {
  const names = mode === 'h' ? t().hijriMonths : t().gregMonths;
  const keep = g.m.value || '1';
  g.m.innerHTML = names.map((name, i) => `<option value="${i + 1}">${name} (${n(i + 1)})</option>`).join('');
  g.m.value = keep;
}
const fillMonths = () => fillMonthsOf(conv, state.mode);

function setFieldsOf(g, y, m, d) {
  g.d.value = n(d);
  g.m.value = String(m);
  g.y.value = n(y);
}
const setFields = (y, m, d) => setFieldsOf(conv, y, m, d);

function readFieldsOf(g) {
  const num = (el) => parseInt(toLatinDigits(el.value.trim()), 10);
  return { y: num(g.y), m: parseInt(g.m.value, 10), d: num(g.d) };
}
const readFields = () => readFieldsOf(conv);

/** Validate a typed date. Returns { g, h } or { error, field }. */
function validate(mode, { y, m, d }) {
  if (!Number.isFinite(d) || !Number.isFinite(y)) return { error: 'empty' };
  if (mode === 'h') {
    if (y < MIN_HIJRI.y || y > MAX_HIJRI.y) return { error: t().errHRange(n(MIN_HIJRI.y), n(MAX_HIJRI.y)), field: 'y' };
    if (d < 1 || d > 30) return { error: t().errDay, field: 'd' };
    const len = hijriMonthLength(y, m);
    if (d > len) return { error: t().errMonthLen(t().hijriMonths[m - 1], n(y), n(len)), field: 'd' };
    const g = toGregorian(y, m, d);
    return g ? { g, h: { y, m, d } } : { error: t().errDay, field: 'd' };
  }
  if (y < 1882 || y > 2077) return { error: t().errGRange(n(1882), n(2077)), field: 'y' };
  const len = gregorianMonthLength(y, m);
  if (d < 1 || d > len) return { error: d > len && d <= 31 ? t().errMonthLen(t().gregMonths[m - 1], n(y), n(len)) : t().errDay, field: 'd' };
  const h = toHijri(y, m, d);
  return h ? { g: gDate(y, m, d), h } : { error: t().errGRange(n(1882), n(2077)), field: 'y' };
}

function showError(msg, field) {
  state.result = null;
  ['rFrom', 'rBig', 'rMeta', 'rWhen'].forEach((id) => ($(id).textContent = ''));
  $('rError').hidden = false;
  $('rError').textContent = msg;
  dIn.setAttribute('aria-invalid', field === 'd');
  yIn.setAttribute('aria-invalid', field === 'y');
  $('copy').disabled = $('share').disabled = true;
}

function convert({ pushUrl = true } = {}) {
  const { y, m, d } = readFields();
  $('rError').hidden = true;
  dIn.removeAttribute('aria-invalid');
  yIn.removeAttribute('aria-invalid');
  const v = validate(state.mode, { y, m, d });
  if (v.error) return showError(v.error === 'empty' ? t().errEmpty : v.error, v.field);
  const { g, h } = v;

  state.result = { g, h };
  const wd = t().weekdays[g.getUTCDay()];
  if (state.mode === 'h') {
    $('rFrom').textContent = t().isGreg();
    $('rBig').textContent = gregText(g);
    $('rMeta').textContent = t().meta(wd, n(hijriMonthLength(h.y, h.m)), t().hijriMonths[h.m - 1]);
  } else {
    $('rFrom').textContent = t().isHijri();
    $('rBig').textContent = hijriText(h);
    $('rMeta').textContent = t().meta(wd, n(hijriMonthLength(h.y, h.m)), t().hijriMonths[h.m - 1]);
  }
  $('rBig').classList.toggle('long', $('rBig').textContent.length > 20);
  $('rWhen').textContent = relative(g);
  $('copy').disabled = $('share').disabled = false;
  drawMoon(g);
  if (pushUrl) history.replaceState(null, '', shareUrl());
}

function shareUrl() {
  const u = new URL(location.href);
  u.search = '';
  if (!state.result) return u.toString();
  const pad = (x) => String(x).padStart(2, '0');
  if (state.mode === 'h') {
    const { y, m, d } = state.result.h;
    u.searchParams.set('h', `${y}-${pad(m)}-${pad(d)}`);
  } else {
    const { y, m, d } = gParts(state.result.g);
    u.searchParams.set('g', `${y}-${pad(m)}-${pad(d)}`);
  }
  return u.toString();
}

function setMode(mode, { keepDate = true } = {}) {
  const prev = state.result;
  state.mode = mode;
  $('modeH').setAttribute('aria-pressed', mode === 'h');
  $('modeG').setAttribute('aria-pressed', mode === 'g');
  fillMonths();
  if (keepDate && prev) {
    // Switching direction flips the input to the date that was just shown as the result.
    if (mode === 'h') setFields(prev.h.y, prev.h.m, prev.h.d);
    else { const p = gParts(prev.g); setFields(p.y, p.m, p.d); }
  }
  convert();
}

function setToday() {
  const g = todayUTC();
  if (state.mode === 'h') { const h = hijriOf(g); setFields(h.y, h.m, h.d); }
  else { const p = gParts(g); setFields(p.y, p.m, p.d); }
  convert();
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
  const rest = more.length
    ? (state.lang === 'ar' ? 'و' + more.join(' و') : more.join(', '))
    : t().exact;
  return { big: first, rest };
}

// "تكمل فيه ٢٧ سنة" / "you turn 27"
const turnsText = (x) => (state.lang === 'ar' ? plural(x, 'y') : n(x));

function setAgeMode(mode) {
  if (age.mode === mode) return;
  age.mode = mode;
  $('ageModeH').setAttribute('aria-pressed', mode === 'h');
  $('ageModeG').setAttribute('aria-pressed', mode === 'g');
  fillMonthsOf(born, mode);
  if (age.last) {
    if (mode === 'h') setFieldsOf(born, age.last.h.y, age.last.h.m, age.last.h.d);
    else { const p = gParts(age.last.g); setFieldsOf(born, p.y, p.m, p.d); }
  }
  calcAge();
}

function calcAge() {
  const out = $('ageOut'), err = $('agErr'), empty = $('agEmpty');
  born.d.removeAttribute('aria-invalid'); born.y.removeAttribute('aria-invalid');
  err.hidden = true; empty.hidden = true; out.hidden = true;
  const v = validate(age.mode, readFieldsOf(born));
  const today = todayUTC();
  if (v.error === 'empty') { age.last = null; empty.hidden = false; empty.textContent = t().ageEmpty; return; }
  let msg = v.error, field = v.field;
  if (!msg && v.g > today) { msg = t().errFuture; field = 'y'; }
  if (msg) {
    age.last = null;
    err.hidden = false; err.textContent = msg;
    if (field) born[field].setAttribute('aria-invalid', 'true');
    return;
  }
  age.last = v;
  const r = ageReport(v.g, today);
  const G = agePhrase(r.gregorian), H = agePhrase(r.hijri);
  $('agG').textContent = G.big; $('agGr').textContent = G.rest;
  $('agH').textContent = H.big; $('agHr').textContent = H.rest;
  $('agLived').textContent = plural(r.daysLived, 'd');
  const other = age.mode === 'h' ? gregText(v.g) : hijriText(r.birthHijri);
  $('agBorn').textContent = t().bornVal(t().weekdays[r.weekday], other);
  const when = (date) => (daysBetween(today, date) === 0 ? t().birthdayToday : relative(date));
  $('agNextG').textContent = t().nextVal(gregText(r.nextGregorian.date), turnsText(r.nextGregorian.turns), when(r.nextGregorian.date));
  $('agNextH').textContent = r.nextHijri
    ? t().nextVal(hijriText(r.nextHijri.hijri), turnsText(r.nextHijri.turns), when(r.nextHijri.date))
    : '';
  out.hidden = false;
}

// ---------- occasions timeline ----------
function renderOccasions() {
  const today = todayUTC();
  const list = upcomingOccasions(today);
  const ol = $('occList');
  ol.innerHTML = '';
  const max = Math.max(...list.map((o) => daysBetween(today, o.date)), 1);
  // Place each label by its real distance from today; stack the ones that would collide.
  const width = $('tl').clientWidth || 1000;
  const gap = (196 / width) * 100;
  const rowEnds = [];
  for (const o of list) {
    const left = daysBetween(today, o.date);
    const x = 9 + (left / max) * 84;
    let row = rowEnds.findIndex((end) => x - end >= gap);
    if (row === -1) { row = rowEnds.length; rowEnds.push(x); } else rowEnds[row] = x;

    const li = document.createElement('li');
    li.className = 'tl-item';
    li.style.setProperty('--x', x.toFixed(2));
    li.style.setProperty('--row', row);
    const b = document.createElement('button');
    b.type = 'button';
    const name = Object.assign(document.createElement('span'), { className: 'tl-name', textContent: t().occ[o.key] });
    const dates = Object.assign(document.createElement('span'), { className: 'tl-dates' });
    dates.append(hijriText(o.hijri), document.createElement('br'), gregText(o.date));
    const count = Object.assign(document.createElement('span'), {
      className: 'tl-count', textContent: t().daysLeft(left) ?? t().after(plural(left, 'd')),
    });
    b.append(name, dates, count);
    b.addEventListener('click', () => {
      if (state.mode === 'h') setFields(o.hijri.y, o.hijri.m, o.hijri.d);
      else { const p = gParts(o.date); setFields(p.y, p.m, p.d); }
      convert();
      document.querySelector('.hero').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    li.append(b);
    ol.append(li);
  }
  $('tl').style.setProperty('--rows', rowEnds.length);
}

// ---------- chrome ----------
function applyLang() {
  const L = t();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = state.lang === 'ar' ? 'ميقات | محوّل التاريخ الهجري والميلادي' : 'Miqat | Hijri ↔ Gregorian Date Converter';
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = L[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', L[el.dataset.i18nAria]));
  $('lang').textContent = state.lang === 'ar' ? 'EN' : 'ع';
  $('lang').setAttribute('aria-label', state.lang === 'ar' ? 'English' : 'العربية');
}
function applyDigits() {
  $('digits').textContent = state.digits === 'arab' ? '123' : '١٢٣';
}
function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  $('theme').textContent = state.theme === 'night' ? '☀' : '☾';
  document.querySelector('meta[name="theme-color"]').content = state.theme === 'night' ? '#0E1F3F' : '#E6ECF2';
}
function rerender() {
  const { y, m, d } = readFields();
  applyLang(); applyDigits(); fillMonths();
  if (Number.isFinite(y) && Number.isFinite(d)) setFields(y, m, d);
  convert({ pushUrl: false });
  const b = readFieldsOf(born);
  fillMonthsOf(born, age.mode);
  if (Number.isFinite(b.y) && Number.isFinite(b.d)) setFieldsOf(born, b.y, b.m, b.d);
  calcAge();
  renderOccasions();
}

$('lang').addEventListener('click', () => {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  // Each language starts with its natural digits; the digits button can still override.
  state.digits = state.lang === 'ar' ? 'arab' : 'latn';
  store.set('lang', state.lang); store.set('digits', state.digits);
  rerender();
});
$('digits').addEventListener('click', () => { state.digits = state.digits === 'arab' ? 'latn' : 'arab'; store.set('digits', state.digits); rerender(); });
$('theme').addEventListener('click', () => { state.theme = state.theme === 'night' ? 'day' : 'night'; store.set('theme', state.theme); applyTheme(); });
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { drawStars(); renderOccasions(); }, 150); });
$('modeH').addEventListener('click', () => state.mode !== 'h' && setMode('h'));
$('modeG').addEventListener('click', () => state.mode !== 'g' && setMode('g'));
$('today').addEventListener('click', setToday);
[dIn, yIn].forEach((el) => el.addEventListener('input', () => convert()));
mIn.addEventListener('change', () => convert());
$('ageModeH').addEventListener('click', () => setAgeMode('h'));
$('ageModeG').addEventListener('click', () => setAgeMode('g'));
[born.d, born.y].forEach((el) => el.addEventListener('input', calcAge));
born.m.addEventListener('change', calcAge);
// When a field loses focus, show its number in the chosen digit style (typed 1420 -> ١٤٢٠).
[dIn, yIn, born.d, born.y].forEach((el) => el.addEventListener('change', () => {
  const v = parseInt(toLatinDigits(el.value.trim()), 10);
  if (Number.isFinite(v)) el.value = n(v);
}));

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(msg);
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
if (!isSupported()) {
  $('unsupported').hidden = false;
  $('unsupported').textContent = 'متصفحك لا يدعم تقويم أم القرى، حدّثه للحصول على نتائج دقيقة. Your browser lacks Umm al-Qura support; please update it.';
}
applyTheme(); applyLang(); applyDigits(); drawStars();

const params = new URLSearchParams(location.search);
const parse = (s) => (s && /^\d{4}-\d{1,2}-\d{1,2}$/.test(s) ? s.split('-').map(Number) : null);
const qh = parse(params.get('h')), qg = parse(params.get('g'));
if (qg) { state.mode = 'g'; $('modeH').setAttribute('aria-pressed', false); $('modeG').setAttribute('aria-pressed', true); }
fillMonths();
if (qh) { setFields(...qh); convert(); }
else if (qg) { setFields(...qg); convert(); }
else setToday();
fillMonthsOf(born, age.mode);
calcAge();
renderOccasions();
