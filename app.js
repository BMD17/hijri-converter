import {
  toHijri, toGregorian, hijriMonthLength, gregorianMonthLength, todayUTC, gParts, gDate,
  hijriOf, diffParts, daysBetween, moonPhase, upcomingOccasions, isSupported, MIN_HIJRI, MAX_HIJRI,
} from './calendar.js';

const $ = (id) => document.getElementById(id);

const T = {
  ar: {
    brand: 'محوّل التاريخ', title: 'محوّل التاريخ الهجري والميلادي',
    fromHijri: 'من الهجري', fromGreg: 'من الميلادي', modeLabel: 'اتجاه التحويل',
    day: 'اليوم', month: 'الشهر', year: 'السنة', today: 'اليوم',
    copy: 'نسخ التاريخ', share: 'نسخ الرابط', copied: 'تم نسخ التاريخ', linkCopied: 'تم نسخ الرابط',
    occTitle: 'المناسبات القادمة',
    occNote: 'مواعيد رمضان والعيدين حسب تقويم أم القرى، وقد تختلف يوماً حسب إعلان رؤية الهلال. اضغط على أي مناسبة لتحويل تاريخها.',
    foot1: 'التحويل حسب تقويم أم القرى المعتمد في المملكة العربية السعودية، ويغطي من ١٣٠٠ إلى ١٥٠٠ هـ. كل الحساب يتم في متصفحك ولا يُرسل أي شيء.',
    source: 'الكود المصدري على GitHub',
    digitsLabel: 'تبديل الأرقام', themeLabel: 'تبديل الوضع الداكن',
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
    errDay: 'اكتب يوماً صحيحاً.',
    errMonthLen: (m, y, len) => `شهر ${m} ${y} فيه ${len} يوماً فقط.`,
    errHRange: (a, b) => `اكتب سنة هجرية بين ${a} و${b}.`,
    errGRange: (a, b) => `اكتب سنة ميلادية بين ${a} و${b}.`,
    errEmpty: 'اكتب اليوم والسنة ليظهر التاريخ المقابل.',
    moon: (age, pct) => `وُلد الهلال قبل <b>${age}</b>، والمضاء من القمر <b>${pct}</b>`,
    moonNew: 'القمر في المحاق',
    occ: { ramadan: 'بداية رمضان', fitr: 'عيد الفطر', arafah: 'يوم عرفة', adha: 'عيد الأضحى', newyear: 'رأس السنة الهجرية', founding: 'يوم التأسيس', national: 'اليوم الوطني' },
    daysLeft: (n) => (n === 0 ? 'اليوم' : n === 1 ? 'غداً' : null),
    dayWord: (n) => (n % 100 >= 3 && n % 100 <= 10 ? 'أيام' : 'يوماً'),
  },
  en: {
    brand: 'Date Converter', title: 'Hijri ↔ Gregorian date converter',
    fromHijri: 'From Hijri', fromGreg: 'From Gregorian', modeLabel: 'Conversion direction',
    day: 'Day', month: 'Month', year: 'Year', today: 'Today',
    copy: 'Copy date', share: 'Copy link', copied: 'Date copied', linkCopied: 'Link copied',
    occTitle: 'Upcoming occasions',
    occNote: 'Ramadan and Eid dates follow the Umm al-Qura calendar and may shift by a day after the official moon sighting. Select an occasion to convert its date.',
    foot1: 'Conversions follow the Umm al-Qura calendar used in Saudi Arabia and cover 1300–1500 AH. Everything runs in your browser; nothing is sent anywhere.',
    source: 'Source code on GitHub',
    digitsLabel: 'Switch digits', themeLabel: 'Toggle dark mode',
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
    errDay: 'Enter a valid day.',
    errMonthLen: (m, y, len) => `${m} ${y} has only ${len} days.`,
    errHRange: (a, b) => `Enter a Hijri year between ${a} and ${b}.`,
    errGRange: (a, b) => `Enter a Gregorian year between ${a} and ${b}.`,
    errEmpty: 'Enter the day and year to see the matching date.',
    moon: (age, pct) => `New moon was <b>${age}</b> ago, <b>${pct}</b> illuminated`,
    moonNew: 'New moon',
    occ: { ramadan: 'Start of Ramadan', fitr: 'Eid al-Fitr', arafah: 'Day of Arafah', adha: 'Eid al-Adha', newyear: 'Islamic New Year', founding: 'Founding Day', national: 'Saudi National Day' },
    daysLeft: (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : null),
    dayWord: (n) => (n === 1 ? 'day left' : 'days left'),
  },
};

// ---------- preferences ----------
const store = {
  get(k, f) { try { return localStorage.getItem(k) ?? f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const prefersDark = matchMedia('(prefers-color-scheme: dark)').matches;
const state = {
  lang: store.get('lang', 'ar'),
  digits: store.get('digits', store.get('lang', 'ar') === 'ar' ? 'arab' : 'latn'),
  theme: store.get('theme', prefersDark ? 'dark' : 'light'),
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

function plural(count, unit) {
  if (state.lang === 'en') {
    const w = { d: 'day', m: 'month', y: 'year' }[unit];
    return `${n(count)} ${w}${count === 1 ? '' : 's'}`;
  }
  const [one, two, few, many, hundred] = T.ar.units[unit];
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

// ---------- moon ----------
let moonFrac = null;
let moonAnim = 0;
function moonPath(f) {
  const r = 86, cx = 100, cy = 100;
  const k = Math.cos(2 * Math.PI * f);
  const rx = Math.abs(k) * r;
  const waxing = f < 0.5;
  if (waxing) {
    const sweep = k > 0 ? 0 : 1;
    return `M${cx},${cy - r} A${r},${r} 0 0 1 ${cx},${cy + r} A${rx},${r} 0 0 ${sweep} ${cx},${cy - r}Z`;
  }
  const sweep = k > 0 ? 1 : 0;
  return `M${cx},${cy - r} A${r},${r} 0 0 0 ${cx},${cy + r} A${rx},${r} 0 0 ${sweep} ${cx},${cy - r}Z`;
}
function drawMoon(date) {
  const ph = moonPhase(date);
  const target = ph.fraction;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cancelAnimationFrame(moonAnim);
  if (moonFrac === null || reduce) {
    moonFrac = target;
    $('moonLit').setAttribute('d', moonPath(target));
  } else {
    const from = moonFrac;
    let delta = target - from;
    if (delta > 0.5) delta -= 1; else if (delta < -0.5) delta += 1;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / 600);
      const e = 1 - Math.pow(1 - p, 3);
      moonFrac = (((from + delta * e) % 1) + 1) % 1;
      $('moonLit').setAttribute('d', moonPath(moonFrac));
      if (p < 1) moonAnim = requestAnimationFrame(step);
    };
    moonAnim = requestAnimationFrame(step);
  }
  const age = Math.round(ph.age);
  const pct = new Intl.NumberFormat(state.digits === 'arab' ? 'ar-u-nu-arab' : 'en-u-nu-latn', { style: 'percent' }).format(Math.round(ph.illum * 100) / 100);
  $('moonCaption').innerHTML = ph.illum < 0.02 ? t().moonNew : t().moon(plural(Math.max(1, age), 'd'), pct);
}

// ---------- form ----------
const dIn = $('d'), mIn = $('m'), yIn = $('y');

function fillMonths() {
  const names = state.mode === 'h' ? t().hijriMonths : t().gregMonths;
  const keep = mIn.value || '1';
  mIn.innerHTML = names.map((name, i) => `<option value="${i + 1}">${name} (${n(i + 1)})</option>`).join('');
  mIn.value = keep;
}

function setFields(y, m, d) {
  dIn.value = n(d);
  mIn.value = String(m);
  yIn.value = n(y);
}

function readFields() {
  const d = parseInt(toLatinDigits(dIn.value.trim()), 10);
  const m = parseInt(mIn.value, 10);
  const y = parseInt(toLatinDigits(yIn.value.trim()), 10);
  return { y, m, d };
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
  if (!Number.isFinite(d) || !Number.isFinite(y)) return showError(t().errEmpty);

  let g, h;
  if (state.mode === 'h') {
    if (y < MIN_HIJRI.y || y > MAX_HIJRI.y) return showError(t().errHRange(n(MIN_HIJRI.y), n(MAX_HIJRI.y)), 'y');
    if (d < 1 || d > 30) return showError(t().errDay, 'd');
    const len = hijriMonthLength(y, m);
    if (d > len) return showError(t().errMonthLen(t().hijriMonths[m - 1], n(y), n(len)), 'd');
    g = toGregorian(y, m, d);
    h = { y, m, d };
  } else {
    if (y < 1882 || y > 2077) return showError(t().errGRange(n(1882), n(2077)), 'y');
    const len = gregorianMonthLength(y, m);
    if (d < 1 || d > len) return showError(d > len && d <= 31 ? t().errMonthLen(t().gregMonths[m - 1], n(y), n(len)) : t().errDay, 'd');
    h = toHijri(y, m, d);
    if (!h) return showError(t().errGRange(n(1882), n(2077)), 'y');
    g = gDate(y, m, d);
  }
  if (!g) return showError(t().errDay, 'd');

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

// ---------- occasions ----------
function renderOccasions() {
  const today = todayUTC();
  const list = upcomingOccasions(today);
  $('occList').innerHTML = '';
  for (const o of list) {
    const left = daysBetween(today, o.date);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    const special = t().daysLeft(left);
    b.innerHTML = `
      <span>
        <span class="occ-name"></span>
        <span class="occ-dates"></span>
      </span>
      <span class="occ-count">${special ? `<b>${special}</b>` : `<b>${n(left)}</b><span>${t().dayWord(left)}</span>`}</span>`;
    b.querySelector('.occ-name').textContent = t().occ[o.key];
    b.querySelector('.occ-dates').textContent = hijriText(o.hijri) + (state.lang === 'ar' ? '، ' : ', ') + gregText(o.date);
    b.addEventListener('click', () => {
      if (state.mode === 'h') setFields(o.hijri.y, o.hijri.m, o.hijri.d);
      else { const p = gParts(o.date); setFields(p.y, p.m, p.d); }
      convert();
      $('rBig').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
    li.append(b);
    $('occList').append(li);
  }
}

// ---------- chrome ----------
function applyLang() {
  const L = t();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = state.lang === 'ar' ? 'محوّل التاريخ الهجري والميلادي | تقويم أم القرى' : 'Hijri ↔ Gregorian Date Converter | Umm al-Qura';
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
  $('theme').textContent = state.theme === 'dark' ? '☀' : '☾';
}
function rerender() {
  const { y, m, d } = readFields();
  applyLang(); applyDigits(); fillMonths();
  if (Number.isFinite(y) && Number.isFinite(d)) setFields(y, m, d);
  convert({ pushUrl: false });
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
$('theme').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; store.set('theme', state.theme); applyTheme(); });
$('modeH').addEventListener('click', () => state.mode !== 'h' && setMode('h'));
$('modeG').addEventListener('click', () => state.mode !== 'g' && setMode('g'));
$('today').addEventListener('click', setToday);
[dIn, yIn].forEach((el) => el.addEventListener('input', () => convert()));
mIn.addEventListener('change', () => convert());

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
applyTheme(); applyLang(); applyDigits();

const params = new URLSearchParams(location.search);
const parse = (s) => (s && /^\d{4}-\d{1,2}-\d{1,2}$/.test(s) ? s.split('-').map(Number) : null);
const qh = parse(params.get('h')), qg = parse(params.get('g'));
if (qg) { state.mode = 'g'; $('modeH').setAttribute('aria-pressed', false); $('modeG').setAttribute('aria-pressed', true); }
fillMonths();
if (qh) { setFields(...qh); convert(); }
else if (qg) { setFields(...qg); convert(); }
else setToday();
renderOccasions();
