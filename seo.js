// The parts of the search pages that depend on today's date: "in 52 days", the next occasion,
// today's date and the highlighted row. The pages stay complete and correct without this script.
import { todayUTC, daysBetween, hijriOf, hijriMonthLength, moonPhase, gParts } from './calendar.js';
import { T } from './i18n.js';

const L = T.ar;
const today = todayUTC();
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
function days(n) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  const r = n % 100;
  return r >= 3 && r <= 10 ? `${n} أيام` : `${n} يوماً`;
}
const relText = (g) => {
  const n = daysBetween(today, g);
  if (n === 0) return 'هذا تاريخ اليوم';
  if (n === 1) return 'غداً';
  if (n === -1) return 'أمس';
  return n > 0 ? `بعد ${days(n)} من اليوم` : `قبل ${days(-n)} من اليوم`;
};

document.querySelectorAll('[data-rel]').forEach((el) => { el.textContent = relText(parse(el.dataset.rel)); });

const todayIso = today.toISOString().slice(0, 10);
document.querySelectorAll(`tr[data-day="${todayIso}"]`).forEach((tr) => {
  tr.classList.add('is-today');
  tr.setAttribute('aria-current', 'date');
});

const next = document.querySelector('[data-next]');
if (next) {
  const list = JSON.parse(next.dataset.next);
  const hit = list.find((x) => daysBetween(today, parse(x.iso)) >= 0) ?? list[list.length - 1];
  const n = daysBetween(today, parse(hit.iso));
  next.querySelector('[data-next-g]').textContent = hit.g;
  next.querySelector('[data-next-h]').textContent = hit.h;
  next.querySelector('[data-next-left]').textContent = n === 0 ? 'اليوم' : n > 0 ? `باقي ${days(n)}` : relText(parse(hit.iso));
}

const td = document.querySelector('[data-today]');
if (td) {
  const h = hijriOf(today);
  const { y, m, d } = gParts(today);
  const pad = (x) => String(x).padStart(2, '0');
  td.querySelector('[data-today-wd]').textContent = `اليوم ${L.weekdays[today.getUTCDay()]}`;
  td.querySelector('[data-today-h]').textContent = `${h.d} ${L.hijriMonths[h.m - 1]} ${h.y} هـ`;
  td.querySelector('[data-today-g]').textContent = `${d} ${L.gregMonths[m - 1]} ${y} م (${h.y}/${pad(h.m)}/${pad(h.d)})`;
  const ph = moonPhase(today);
  td.querySelector('[data-today-moon]').textContent =
    `${L.hijriMonths[h.m - 1]} ${h.y} فيه ${hijriMonthLength(h.y, h.m)} يوماً. ` + (ph.illum < 0.02 ? 'القمر في المحاق.' : `المضاء من القمر ${Math.round(ph.illum * 100)}٪.`);
  const link = td.querySelector('[data-today-month]');
  if (h.y >= 1444 && h.y <= 1452) { link.href = `${link.getAttribute('href').replace(/dates$/, '')}hijri/${h.y}-${pad(h.m)}`; link.textContent = `تقويم ${L.hijriMonths[h.m - 1]} ${h.y} كاملاً`; }
}
