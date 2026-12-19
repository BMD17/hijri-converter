#!/usr/bin/env node
// Builds the search pages: one static page per Hijri and Gregorian day, month and year in a
// window around today, one per occasion per year, a "today" page, an index and a sitemap.
// Each page answers one question people type into Google ("1 رمضان 1448 كم ميلادي",
// "متى رمضان 1448", "تقويم شهر شعبان 1448"), in plain HTML that works without JavaScript.
//
// Usage: node scripts/seo.mjs <outDir>      SITE_URL overrides the canonical origin.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  toGregorian, hijriOf, hijriMonthLength, gregorianMonthLength, gDate, gParts, daysBetween, addDays,
  moonPhase, OCCASIONS, occurrences,
} from '../calendar.js';
import { T } from '../i18n.js';

const OUT = process.argv[2] || '_site';
const SITE = (process.env.SITE_URL || 'https://miqat.basil7.sa').replace(/\/$/, '');
const L = T.ar;
const H_YEARS = [1444, 1452];  // Hijri day pages
const G_YEARS = [2023, 2031];  // Gregorian day pages
const OCC_H_YEARS = [1445, 1452];
const OCC_G_YEARS = [2024, 2031];

// ---------- text ----------
const pad = (n) => String(n).padStart(2, '0');
const HM = L.hijriMonths, GM = L.gregMonths, WD = L.weekdays;
const hText = ({ y, m, d }) => `${d} ${HM[m - 1]} ${y} هـ`;
const gText = (g) => { const { y, m, d } = gParts(g); return `${d} ${GM[m - 1]} ${y} م`; };
const hNum = ({ y, m, d }) => `${y}/${pad(m)}/${pad(d)}`;
const gNum = (g) => { const { y, m, d } = gParts(g); return `${pad(d)}/${pad(m)}/${y}`; };
const wd = (g) => WD[g.getUTCDay()];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function days(n) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  const r = n % 100;
  return r >= 3 && r <= 10 ? `${n} أيام` : `${n} يوماً`;
}

// ---------- URLs (all pages sit at depth 0 or 1, so relative links work on any host or sub-path) ----------
const url = {
  hDay: ({ y, m, d }) => `hijri/${y}-${pad(m)}-${pad(d)}`,
  hMonth: (y, m) => `hijri/${y}-${pad(m)}`,
  hYear: (y) => `hijri/${y}`,
  gDay: (g) => { const { y, m, d } = gParts(g); return `gregorian/${y}-${pad(m)}-${pad(d)}`; },
  gMonth: (y, m) => `gregorian/${y}-${pad(m)}`,
  gYear: (y) => `gregorian/${y}`,
  occ: (slug, y) => (y ? `${slug}-${y}` : slug),
};
const inH = (h) => h.y >= H_YEARS[0] && h.y <= H_YEARS[1];
const inG = (g) => g.getUTCFullYear() >= G_YEARS[0] && g.getUTCFullYear() <= G_YEARS[1];

// ---------- occasions ----------
const OCC_PAGES = {
  ramadan: { slug: 'ramadan', q: 'متى رمضان', name: 'رمضان', what: 'بداية شهر رمضان' },
  fitr: { slug: 'eid-al-fitr', q: 'متى عيد الفطر', name: 'عيد الفطر', what: 'عيد الفطر' },
  arafah: { slug: 'arafah', q: 'متى يوم عرفة', name: 'يوم عرفة', what: 'يوم عرفة' },
  adha: { slug: 'eid-al-adha', q: 'متى عيد الأضحى', name: 'عيد الأضحى', what: 'عيد الأضحى' },
  newyear: { slug: 'islamic-new-year', q: 'متى رأس السنة الهجرية', name: 'رأس السنة الهجرية', what: 'رأس السنة الهجرية' },
  ashura: { slug: 'ashura', q: 'متى يوم عاشوراء', name: 'يوم عاشوراء', what: 'يوم عاشوراء' },
  founding: { slug: 'founding-day', q: 'متى يوم التأسيس', name: 'يوم التأسيس', what: 'يوم التأسيس السعودي' },
  flag: { slug: 'flag-day', q: 'متى يوم العلم', name: 'يوم العلم', what: 'يوم العلم السعودي' },
  national: { slug: 'national-day', q: 'متى اليوم الوطني', name: 'اليوم الوطني', what: 'اليوم الوطني السعودي' },
};

// Every occasion day in the window, keyed by ISO date, for the day and month pages.
const occByDay = new Map();
const start = gDate(G_YEARS[0] - 1, 1, 1);
for (const o of OCCASIONS) {
  for (const hit of occurrences(o, start, o.m == null ? 140 : 12)) {
    for (let i = 0; i < hit.days; i++) {
      const k = addDays(hit.date, i).toISOString().slice(0, 10);
      occByDay.set(k, [...(occByDay.get(k) ?? []), { key: hit.key, name: L.occ[hit.key] }]);
    }
  }
}
const occOn = (g) => occByDay.get(g.toISOString().slice(0, 10)) ?? [];
function occLinks(g, root) {
  return occOn(g).map(({ key, name }) => {
    const p = OCC_PAGES[key];
    if (!p) return esc(name);
    const y = OCCASIONS.find((o) => o.key === key).cal === 'h' ? hijriOf(g).y : g.getUTCFullYear();
    return `<a href="${root}${url.occ(p.slug, y)}">${esc(name)}</a>`;
  });
}

// ---------- page shell ----------
const pages = [];
function page({ path, title, desc, crumbs, body, scripts = true, jsonld = [] }) {
  const depth = path.split('/').length - 1;
  const root = depth ? '../'.repeat(depth) : './';
  const canonical = path === 'index' ? `${SITE}/` : `${SITE}/${path}`;
  const bc = crumbs.map(([name, href], i) => ({
    '@type': 'ListItem', position: i + 1, name, ...(href != null ? { item: href === '' ? `${SITE}/` : `${SITE}/${href}` } : { item: canonical }),
  }));
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: bc }, ...jsonld];
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:locale" content="ar_SA">
<meta property="og:site_name" content="ميقات">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E1F3F">
<link rel="icon" href="${root}icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png">
<link rel="preload" href="${root}fonts/aref-ruqaa-arabic-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${root}fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${root}fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}seo.css">
<script type="application/ld+json">${JSON.stringify(ld.length === 1 ? ld[0] : ld)}</script>
</head>
<body>
<header class="top">
  <a class="brand" href="${root}">ميقات</a>
  <nav aria-label="روابط الموقع">
    <a href="${root}">المحوّل</a>
    <a href="${root}today">التاريخ اليوم</a>
    <a href="${root}ramadan">رمضان</a>
    <a href="${root}dates">كل التواريخ</a>
  </nav>
</header>
<main>
<nav class="crumbs" aria-label="مسار الصفحة"><ol>${crumbs.map(([name, href]) => (href != null ? `<li><a href="${href === '' ? root : root + href}">${esc(name)}</a></li>` : `<li aria-current="page">${esc(name)}</li>`)).join('')}</ol></nav>
${body.replaceAll('{root}', root)}
</main>
<footer>
  <p>التواريخ حسب تقويم أم القرى المعتمد في المملكة العربية السعودية. مواعيد رمضان والعيدين تُعلن رسمياً برؤية الهلال، وقد تختلف يوماً.</p>
  <p><a href="${root}">ميقات: محوّل التاريخ الهجري والميلادي</a></p>
</footer>
${scripts ? `<script type="module" src="${root}seo.js"></script>` : ''}
</body>
</html>
`;
  pages.push(path);
  const file = join(OUT, `${path}.html`);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, html);
}

const moonLine = (g) => {
  const ph = moonPhase(g);
  if (ph.illum < 0.02) return 'القمر في المحاق';
  return `عمر القمر ${days(Math.max(1, Math.round(ph.age)))}، والمضاء منه ${Math.round(ph.illum * 100)}٪`;
};
const iso = (g) => g.toISOString().slice(0, 10);
const appLink = (cal, v) => `{root}?${cal}=${cal === 'h' ? `${v.y}-${pad(v.m)}-${pad(v.d)}` : iso(v)}`;
const rel = (g) => `<p class="when" data-rel="${iso(g)}"></p>`;
const pager = (prev, next) => `<nav class="pager" aria-label="التنقل">${prev ? `<a rel="prev" href="{root}${prev[0]}">${esc(prev[1])}</a>` : '<span></span>'}${next ? `<a rel="next" href="{root}${next[0]}">${esc(next[1])}</a>` : '<span></span>'}</nav>`;

// ---------- Hijri day ----------
for (let y = H_YEARS[0]; y <= H_YEARS[1]; y++) {
  for (let m = 1; m <= 12; m++) {
    const len = hijriMonthLength(y, m);
    for (let d = 1; d <= len; d++) {
      const h = { y, m, d };
      const g = toGregorian(y, m, d);
      const occ = occLinks(g, '{root}');
      const prevG = addDays(g, -1), nextG = addDays(g, 1);
      const ph = hijriOf(prevG), nh = hijriOf(nextG);
      const dayOfYear = daysBetween(toGregorian(y, 1, 1), g) + 1;
      const occText = occOn(g).map((o) => o.name).join('، ');
      page({
        path: url.hDay(h),
        title: `${hText(h)} يوافق ${gText(g)} | ميقات`,
        desc: `${hText(h)} يوافق يوم ${wd(g)} ${gText(g)} (${gNum(g)}) حسب تقويم أم القرى.${occText ? ` ${occText}.` : ''} شهر ${HM[m - 1]} ${y} فيه ${len} يوماً.`,
        crumbs: [['ميقات', ''], [`${y} هـ`, url.hYear(y)], [`${HM[m - 1]} ${y}`, url.hMonth(y, m)], [String(d), null]],
        body: `
<article class="answer">
  <h1>${hText(h)} كم يوافق بالميلادي؟</h1>
  <p class="lead">يوافق يوم <b>${wd(g)}</b></p>
  <p class="big">${gText(g)}</p>
  ${rel(g)}
  ${occ.length ? `<p class="occ">${occ.join('، ')}</p>` : ''}
  <dl class="facts">
    <div><dt>التاريخ الهجري</dt><dd>${hText(h)} <span class="num">(${hNum(h)})</span></dd></div>
    <div><dt>التاريخ الميلادي</dt><dd>${gText(g)} <span class="num">(${gNum(g)})</span></dd></div>
    <div><dt>اليوم</dt><dd>${wd(g)}</dd></div>
    <div><dt>ترتيبه في السنة الهجرية</dt><dd>اليوم ${dayOfYear} من سنة ${y} هـ</dd></div>
    <div><dt>طول الشهر</dt><dd>شهر ${HM[m - 1]} ${y} فيه ${len} يوماً</dd></div>
    <div><dt>القمر</dt><dd>${moonLine(g)}</dd></div>
  </dl>
  <p class="actions"><a class="btn" href="${appLink('h', h)}">افتح التاريخ في المحوّل</a><a class="btn ghost" href="{root}${url.hMonth(y, m)}">تقويم ${HM[m - 1]} ${y} كاملاً</a>${inG(g) ? `<a class="btn ghost" href="{root}${url.gDay(g)}">صفحة ${gText(g)}</a>` : ''}</p>
</article>
${pager(inH(ph) ? [url.hDay(ph), `← ${hText(ph)}`] : null, inH(nh) ? [url.hDay(nh), `${hText(nh)} →`] : null)}`,
      });
    }
  }
}

// ---------- Gregorian day ----------
for (let g = gDate(G_YEARS[0], 1, 1); g.getUTCFullYear() <= G_YEARS[1]; g = addDays(g, 1)) {
  const h = hijriOf(g);
  const { y, m, d } = gParts(g);
  const occ = occLinks(g, '{root}');
  const prev = addDays(g, -1), next = addDays(g, 1);
  const occText = occOn(g).map((o) => o.name).join('، ');
  page({
    path: url.gDay(g),
    title: `${gText(g)} كم يوافق بالهجري؟ ${hText(h)} | ميقات`,
    desc: `${gText(g)} (${gNum(g)}) يوافق يوم ${wd(g)} ${hText(h)} حسب تقويم أم القرى.${occText ? ` ${occText}.` : ''}`,
    crumbs: [['ميقات', ''], [`${y} م`, url.gYear(y)], [`${GM[m - 1]} ${y}`, url.gMonth(y, m)], [String(d), null]],
    body: `
<article class="answer">
  <h1>${gText(g)} كم يوافق بالهجري؟</h1>
  <p class="lead">يوافق يوم <b>${wd(g)}</b></p>
  <p class="big">${hText(h)}</p>
  ${rel(g)}
  ${occ.length ? `<p class="occ">${occ.join('، ')}</p>` : ''}
  <dl class="facts">
    <div><dt>التاريخ الميلادي</dt><dd>${gText(g)} <span class="num">(${gNum(g)})</span></dd></div>
    <div><dt>التاريخ الهجري</dt><dd>${hText(h)} <span class="num">(${hNum(h)})</span></dd></div>
    <div><dt>اليوم</dt><dd>${wd(g)}</dd></div>
    <div><dt>الشهر الهجري</dt><dd>${HM[h.m - 1]} ${h.y} فيه ${hijriMonthLength(h.y, h.m)} يوماً</dd></div>
    <div><dt>القمر</dt><dd>${moonLine(g)}</dd></div>
  </dl>
  <p class="actions"><a class="btn" href="${appLink('g', g)}">افتح التاريخ في المحوّل</a><a class="btn ghost" href="{root}${url.gMonth(y, m)}">تقويم ${GM[m - 1]} ${y} كاملاً</a>${inH(h) ? `<a class="btn ghost" href="{root}${url.hDay(h)}">صفحة ${hText(h)}</a>` : ''}</p>
</article>
${pager(inG(prev) ? [url.gDay(prev), `← ${gText(prev)}`] : null, inG(next) ? [url.gDay(next), `${gText(next)} →`] : null)}`,
  });
}

// ---------- month tables ----------
function monthTable(rows) {
  return `<table class="month"><thead><tr><th scope="col">الهجري</th><th scope="col">اليوم</th><th scope="col">الميلادي</th><th scope="col">مناسبة</th></tr></thead><tbody>
${rows.map((r) => `<tr${r.today ? '' : ''} data-day="${iso(r.g)}"><td><a href="{root}${r.hHref}">${esc(r.h)}</a></td><td>${wd(r.g)}</td><td>${r.gHref ? `<a href="{root}${r.gHref}">${esc(gText(r.g))}</a>` : esc(gText(r.g))}</td><td>${occLinks(r.g, '{root}').join('، ')}</td></tr>`).join('\n')}
</tbody></table>`;
}

for (let y = H_YEARS[0]; y <= H_YEARS[1]; y++) {
  for (let m = 1; m <= 12; m++) {
    const len = hijriMonthLength(y, m);
    const first = toGregorian(y, m, 1), last = toGregorian(y, m, len);
    const rows = Array.from({ length: len }, (_, i) => {
      const g = addDays(first, i);
      return { g, h: `${i + 1} ${HM[m - 1]}`, hHref: url.hDay({ y, m, d: i + 1 }), gHref: inG(g) ? url.gDay(g) : null };
    });
    const pm = m === 1 ? [y - 1, 12] : [y, m - 1], nm = m === 12 ? [y + 1, 1] : [y, m + 1];
    page({
      path: url.hMonth(y, m),
      title: `تقويم شهر ${HM[m - 1]} ${y} هـ بالميلادي | ميقات`,
      desc: `شهر ${HM[m - 1]} ${y} هـ يبدأ يوم ${wd(first)} ${gText(first)} وينتهي يوم ${wd(last)} ${gText(last)}، وعدد أيامه ${len} يوماً حسب تقويم أم القرى. جدول كامل بالتاريخ الهجري والميلادي لكل يوم.`,
      crumbs: [['ميقات', ''], [`${y} هـ`, url.hYear(y)], [`${HM[m - 1]} ${y}`, null]],
      body: `
<article class="answer">
  <h1>تقويم شهر ${HM[m - 1]} ${y} هـ</h1>
  <p class="lead">من ${wd(first)} ${gText(first)} إلى ${wd(last)} ${gText(last)}</p>
  <p class="sum">عدد أيام الشهر: <b>${len} يوماً</b></p>
</article>
${monthTable(rows)}
${pager(pm[0] >= H_YEARS[0] ? [url.hMonth(...pm), `← ${HM[pm[1] - 1]} ${pm[0]}`] : null, nm[0] <= H_YEARS[1] ? [url.hMonth(...nm), `${HM[nm[1] - 1]} ${nm[0]} →`] : null)}`,
    });
  }
  // year
  const months = Array.from({ length: 12 }, (_, i) => {
    const len = hijriMonthLength(y, i + 1);
    return { m: i + 1, len, first: toGregorian(y, i + 1, 1), last: toGregorian(y, i + 1, len) };
  });
  const total = months.reduce((a, b) => a + b.len, 0);
  page({
    path: url.hYear(y),
    title: `التقويم الهجري ${y} هـ: بداية ونهاية كل شهر بالميلادي | ميقات`,
    desc: `تقويم سنة ${y} هـ حسب أم القرى: تبدأ ${gText(months[0].first)} وتنتهي ${gText(months[11].last)}، وعدد أيامها ${total} يوماً. بداية ونهاية وعدد أيام كل شهر هجري.`,
    crumbs: [['ميقات', ''], ['كل التواريخ', 'dates'], [`${y} هـ`, null]],
    body: `
<article class="answer">
  <h1>التقويم الهجري لسنة ${y} هـ</h1>
  <p class="lead">من ${gText(months[0].first)} إلى ${gText(months[11].last)}</p>
  <p class="sum">عدد أيام السنة: <b>${total} يوماً</b></p>
</article>
<table class="month"><thead><tr><th scope="col">الشهر</th><th scope="col">يبدأ</th><th scope="col">ينتهي</th><th scope="col">الأيام</th></tr></thead><tbody>
${months.map((x) => `<tr><td><a href="{root}${url.hMonth(y, x.m)}">${HM[x.m - 1]}</a></td><td>${wd(x.first)} ${esc(gText(x.first))}</td><td>${wd(x.last)} ${esc(gText(x.last))}</td><td>${x.len}</td></tr>`).join('\n')}
</tbody></table>
${pager(y > H_YEARS[0] ? [url.hYear(y - 1), `← ${y - 1} هـ`] : null, y < H_YEARS[1] ? [url.hYear(y + 1), `${y + 1} هـ →`] : null)}`,
  });
}

for (let y = G_YEARS[0]; y <= G_YEARS[1]; y++) {
  for (let m = 1; m <= 12; m++) {
    const len = gregorianMonthLength(y, m);
    const first = gDate(y, m, 1), last = gDate(y, m, len);
    const rows = Array.from({ length: len }, (_, i) => {
      const g = addDays(first, i);
      const h = hijriOf(g);
      return { g, h: hText(h), hHref: inH(h) ? url.hDay(h) : url.gDay(g), gHref: url.gDay(g) };
    });
    const pm = m === 1 ? [y - 1, 12] : [y, m - 1], nm = m === 12 ? [y + 1, 1] : [y, m + 1];
    page({
      path: url.gMonth(y, m),
      title: `تقويم ${GM[m - 1]} ${y} بالهجري | ميقات`,
      desc: `شهر ${GM[m - 1]} ${y} م يوافق من ${hText(hijriOf(first))} إلى ${hText(hijriOf(last))} حسب تقويم أم القرى. جدول كامل بالتاريخ الهجري لكل يوم.`,
      crumbs: [['ميقات', ''], [`${y} م`, url.gYear(y)], [`${GM[m - 1]} ${y}`, null]],
      body: `
<article class="answer">
  <h1>تقويم ${GM[m - 1]} ${y} بالهجري</h1>
  <p class="lead">من ${hText(hijriOf(first))} إلى ${hText(hijriOf(last))}</p>
</article>
${monthTable(rows)}
${pager(pm[0] >= G_YEARS[0] ? [url.gMonth(...pm), `← ${GM[pm[1] - 1]} ${pm[0]}`] : null, nm[0] <= G_YEARS[1] ? [url.gMonth(...nm), `${GM[nm[1] - 1]} ${nm[0]} →`] : null)}`,
    });
  }
  const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, first: gDate(y, i + 1, 1), last: gDate(y, i + 1, gregorianMonthLength(y, i + 1)) }));
  page({
    path: url.gYear(y),
    title: `تقويم ${y} ميلادي بالهجري | ميقات`,
    desc: `سنة ${y} م تبدأ ${hText(hijriOf(months[0].first))} وتنتهي ${hText(hijriOf(months[11].last))}. ما يوافقه كل شهر ميلادي بالتقويم الهجري (أم القرى).`,
    crumbs: [['ميقات', ''], ['كل التواريخ', 'dates'], [`${y} م`, null]],
    body: `
<article class="answer">
  <h1>تقويم سنة ${y} ميلادي بالهجري</h1>
  <p class="lead">من ${hText(hijriOf(months[0].first))} إلى ${hText(hijriOf(months[11].last))}</p>
</article>
<table class="month"><thead><tr><th scope="col">الشهر</th><th scope="col">يبدأ</th><th scope="col">ينتهي</th></tr></thead><tbody>
${months.map((x) => `<tr><td><a href="{root}${url.gMonth(y, x.m)}">${GM[x.m - 1]}</a></td><td>${esc(hText(hijriOf(x.first)))}</td><td>${esc(hText(hijriOf(x.last)))}</td></tr>`).join('\n')}
</tbody></table>
${pager(y > G_YEARS[0] ? [url.gYear(y - 1), `← ${y - 1} م`] : null, y < G_YEARS[1] ? [url.gYear(y + 1), `${y + 1} م →`] : null)}`,
  });
}

// ---------- occasions ----------
const occIndex = [];
for (const [key, p] of Object.entries(OCC_PAGES)) {
  const o = OCCASIONS.find((x) => x.key === key);
  const isH = o.cal === 'h';
  const [y0, y1] = isH ? OCC_H_YEARS : OCC_G_YEARS;
  const list = [];
  for (let y = y0; y <= y1; y++) {
    const g = isH ? toGregorian(y, o.m, o.d) : gDate(y, o.m, o.d);
    list.push({ y, g, h: hijriOf(g) });
  }
  occIndex.push({ key, p, list, isH });
  const faq = (y, g, h) => {
    const qa = [[`${p.q} ${y}${isH ? ' هـ' : ''}؟`, `${p.what} ${y}${isH ? ' هـ' : ''} يوافق يوم ${wd(g)} ${gText(g)}، الموافق ${hText(h)} حسب تقويم أم القرى.`]];
    if (key === 'ramadan') {
      const len = hijriMonthLength(y, 9);
      const end = toGregorian(y, 9, len), eid = toGregorian(y, 10, 1), ten = toGregorian(y, 9, 21);
      qa.push([`كم يوم رمضان ${y}؟`, `شهر رمضان ${y} هـ في تقويم أم القرى ${len} يوماً، وآخر أيامه ${wd(end)} ${gText(end)}.`]);
      qa.push([`متى العشر الأواخر من رمضان ${y}؟`, `تبدأ العشر الأواخر ليلة ${wd(ten)} ${gText(ten)} (21 رمضان ${y} هـ).`]);
      qa.push([`متى عيد الفطر ${y}؟`, `عيد الفطر ${y} هـ يوافق ${wd(eid)} ${gText(eid)} حسب تقويم أم القرى.`]);
    }
    if (key === 'adha' || key === 'arafah') {
      const ar = toGregorian(y, 12, 9), ad = toGregorian(y, 12, 10), tenS = toGregorian(y, 12, 1);
      qa.push([`متى عشر ذي الحجة ${y}؟`, `تبدأ عشر ذي الحجة ${y} هـ يوم ${wd(tenS)} ${gText(tenS)}، ويوم عرفة ${wd(ar)} ${gText(ar)}، وعيد الأضحى ${wd(ad)} ${gText(ad)}.`]);
    }
    if (isH) qa.push(['هل هذا الموعد نهائي؟', 'هذا الموعد حسب تقويم أم القرى. بداية رمضان والعيدين تُعلن رسمياً برؤية الهلال، وقد تتقدم أو تتأخر يوماً.']);
    return qa;
  };
  for (const { y, g, h } of list) {
    const qa = faq(y, g, h);
    const others = list.filter((x) => x.y !== y);
    page({
      path: url.occ(p.slug, y),
      title: `${p.q} ${y}${isH ? ' هـ' : ''}؟ ${gText(g)} | ميقات`,
      desc: `${p.what} ${y}${isH ? ' هـ' : ''} يوافق ${wd(g)} ${gText(g)} (${hText(h)}) حسب تقويم أم القرى، مع العد التنازلي.`,
      crumbs: [['ميقات', ''], [p.name, p.slug], [String(y), null]],
      jsonld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
      body: `
<article class="answer">
  <h1>${p.q} ${y}${isH ? ' هـ' : ''}؟</h1>
  <p class="lead">${p.what} يوافق يوم <b>${wd(g)}</b></p>
  <p class="big">${gText(g)}</p>
  <p class="sub">${hText(h)}</p>
  ${rel(g)}
  <p class="actions"><a class="btn" href="${appLink('g', g)}">افتح التاريخ في المحوّل</a>${inG(g) ? `<a class="btn ghost" href="{root}${url.gDay(g)}">تفاصيل اليوم</a>` : ''}</p>
</article>
<section class="faq"><h2>أسئلة شائعة</h2>
${qa.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
</section>
<section class="more"><h2>${p.name} في سنوات أخرى</h2><ul>
${others.map((x) => `<li><a href="{root}${url.occ(p.slug, x.y)}">${p.name} ${x.y}${isH ? ' هـ' : ''}</a>: ${wd(x.g)} ${esc(gText(x.g))}</li>`).join('\n')}
</ul></section>`,
    });
  }
  // evergreen: "متى رمضان" / "كم باقي على رمضان"; the page script picks the next one.
  const data = list.map(({ y, g, h }) => ({ y, iso: iso(g), g: `${wd(g)} ${gText(g)}`, h: hText(h), href: url.occ(p.slug, y) }));
  // Filled in at build time so the page is complete without JavaScript; seo.js refreshes it.
  const built = gDate(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, new Date().getUTCDate());
  const upcoming = data.find((x) => x.iso >= iso(built)) ?? data[data.length - 1];
  page({
    path: p.slug,
    title: `${p.q}؟ كم باقي على ${p.name} | ميقات`,
    desc: `موعد ${p.what} القادم بالتاريخ الهجري والميلادي حسب تقويم أم القرى، وعدد الأيام المتبقية، ومواعيده للسنوات القادمة.`,
    crumbs: [['ميقات', ''], [p.name, null]],
    body: `
<article class="answer" data-next='${esc(JSON.stringify(data))}'>
  <h1>${p.q}؟ كم باقي على ${p.name}؟</h1>
  <p class="lead" data-next-lead>${p.what} القادم</p>
  <p class="big" data-next-g>${upcoming.g}</p>
  <p class="sub" data-next-h>${upcoming.h}</p>
  <p class="when" data-next-left></p>
</article>
<section class="more"><h2>مواعيد ${p.name} حسب تقويم أم القرى</h2>
<table class="month"><thead><tr><th scope="col">السنة</th><th scope="col">الميلادي</th><th scope="col">الهجري</th></tr></thead><tbody>
${list.map(({ y, g, h }) => `<tr data-day="${iso(g)}"><td><a href="{root}${url.occ(p.slug, y)}">${y}</a></td><td>${wd(g)} ${esc(gText(g))}</td><td>${esc(hText(h))}</td></tr>`).join('\n')}
</tbody></table></section>`,
  });
}

// ---------- today ----------
page({
  path: 'today',
  title: 'التاريخ الهجري اليوم والميلادي | ميقات',
  desc: 'تاريخ اليوم بالهجري والميلادي حسب تقويم أم القرى، مع اسم اليوم وطور القمر والمناسبات القادمة.',
  crumbs: [['ميقات', ''], ['التاريخ اليوم', null]],
  body: `
<article class="answer" data-today>
  <h1>التاريخ الهجري اليوم</h1>
  <p class="lead" data-today-wd>اليوم حسب تقويم أم القرى</p>
  <p class="big" data-today-h></p>
  <p class="sub" data-today-g></p>
  <p class="when" data-today-moon></p>
  <noscript><p>فعّل JavaScript لعرض تاريخ اليوم، أو افتح <a href="{root}">المحوّل</a>.</p></noscript>
  <p class="actions"><a class="btn" href="{root}">افتح المحوّل</a><a class="btn ghost" data-today-month href="{root}dates">تقويم هذا الشهر</a></p>
</article>`,
});

// ---------- index of everything ----------
const yearsH = Array.from({ length: H_YEARS[1] - H_YEARS[0] + 1 }, (_, i) => H_YEARS[0] + i);
const yearsG = Array.from({ length: G_YEARS[1] - G_YEARS[0] + 1 }, (_, i) => G_YEARS[0] + i);
page({
  path: 'dates',
  title: 'كل التواريخ: التقويم الهجري والميلادي والمناسبات | ميقات',
  desc: 'فهرس تقاويم السنوات الهجرية والميلادية، وتقاويم الأشهر، ومواعيد رمضان والعيدين واليوم الوطني ويوم التأسيس حسب تقويم أم القرى.',
  crumbs: [['ميقات', ''], ['كل التواريخ', null]],
  body: `
<article class="answer"><h1>كل التواريخ</h1><p class="lead">تقاويم السنوات والأشهر ومواعيد المناسبات حسب تقويم أم القرى</p></article>
<section class="more"><h2>المناسبات</h2><ul class="cols">
${occIndex.map(({ p }) => `<li><a href="{root}${p.slug}">${p.q}؟</a></li>`).join('\n')}
<li><a href="{root}today">التاريخ الهجري اليوم</a></li>
</ul></section>
<section class="more"><h2>السنوات الهجرية</h2><ul class="cols">
${yearsH.map((y) => `<li><a href="{root}${url.hYear(y)}">التقويم الهجري ${y} هـ</a></li>`).join('\n')}
</ul></section>
${yearsH.map((y) => `<section class="more"><h2>أشهر ${y} هـ</h2><ul class="cols">${HM.map((n, i) => `<li><a href="{root}${url.hMonth(y, i + 1)}">${n} ${y}</a></li>`).join('')}</ul></section>`).join('\n')}
<section class="more"><h2>السنوات الميلادية</h2><ul class="cols">
${yearsG.map((y) => `<li><a href="{root}${url.gYear(y)}">تقويم ${y} م بالهجري</a></li>`).join('\n')}
</ul></section>
${yearsG.map((y) => `<section class="more"><h2>أشهر ${y} م</h2><ul class="cols">${GM.map((n, i) => `<li><a href="{root}${url.gMonth(y, i + 1)}">${n} ${y}</a></li>`).join('')}</ul></section>`).join('\n')}`,
});

// ---------- sitemap + robots ----------
const pri = (p) => (/^(today|dates|ramadan|eid-|arafah|islamic-new-year|ashura|founding-day|flag-day|national-day)/.test(p) ? 0.8 : /^(hijri|gregorian)\/\d{4}(-\d\d)?$/.test(p) ? 0.6 : 0.4);
const urls = [`${SITE}/`, ...pages.map((p) => `${SITE}/${p}`)];
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc><priority>1.0</priority></url>
${pages.map((p) => `<url><loc>${SITE}/${p}</loc><priority>${pri(p)}</priority></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`seo: ${pages.length} pages + sitemap (${urls.length} URLs) for ${SITE}`);
