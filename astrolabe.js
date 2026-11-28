// The astrolabe: a brass instrument whose two rings (Gregorian outside, Hijri inside)
// turn so the chosen day sits under the fixed pointer, with the moon's phase at the centre.
import { toGregorian, hijriMonthLength, hijriOf, daysBetween, gDate, moonPhase } from './calendar.js';

const NS = 'http://www.w3.org/2000/svg';
const C = 300;
const R = { plate: 296, gOut: 290, gIn: 250, hOut: 244, hIn: 198, scaleOut: 190, scaleIn: 166, moon: 150 };

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
}
const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};
const f2 = (x) => Math.round(x * 100) / 100;

function tick(parent, deg, r1, r2, cls) {
  const [x1, y1] = polar(r1, deg), [x2, y2] = polar(r2, deg);
  el('line', { x1: f2(x1), y1: f2(y1), x2: f2(x2), y2: f2(y2), class: cls }, parent);
}

/** Label set tangentially on a ring: upright at the top, turning with the ring. */
function ringLabel(parent, text, r, deg, cls) {
  const g = el('g', { transform: `rotate(${f2(deg)} ${C} ${C})` }, parent);
  const t = el('text', { x: C, y: C - r, class: cls, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
  t.textContent = text;
}

/** Lit region of the moon for cycle fraction f (0 new, .5 full), waxing lit on the right. */
export function moonPath(f, r = R.moon) {
  const k = Math.cos(2 * Math.PI * f);
  const rx = f2(Math.abs(k) * r);
  const top = `${C},${C - r}`, bottom = `${C},${C + r}`;
  if (f < 0.5) return `M${top} A${r},${r} 0 0 1 ${bottom} A${rx},${r} 0 0 ${k > 0 ? 0 : 1} ${top}Z`;
  return `M${top} A${r},${r} 0 0 0 ${bottom} A${rx},${r} 0 0 ${k > 0 ? 1 : 0} ${top}Z`;
}

export class Astrolabe {
  constructor(svg) {
    this.svg = svg;
    this.angG = 0;
    this.angH = 0;
    this.moonFrac = null;
    this.key = '';
    this.build();
  }

  build() {
    const s = this.svg;
    s.setAttribute('viewBox', '0 0 600 600');
    s.innerHTML = '';
    const defs = el('defs', {}, s);
    defs.innerHTML = `
      <radialGradient id="aPlate" cx="50%" cy="42%" r="60%">
        <stop offset="0" class="a-plate-0"/><stop offset="1" class="a-plate-1"/>
      </radialGradient>
      <radialGradient id="aMoon" cx="42%" cy="38%" r="70%">
        <stop offset="0" stop-color="#FBF3DD"/><stop offset=".7" stop-color="#E9DAB4"/><stop offset="1" stop-color="#CDBA8C"/>
      </radialGradient>
      <filter id="aMaria" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="11"/>
        <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .49  0 0 0 0 .36  0 0 0 -2.2 1.25"/>
        <feGaussianBlur stdDeviation="1.4"/>
      </filter>
      <filter id="aGrain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/>
        <feColorMatrix values="0 0 0 0 .4  0 0 0 0 .35  0 0 0 0 .25  0 0 0 .18 0"/>
      </filter>
      <radialGradient id="aShade" cx="50%" cy="50%" r="50%">
        <stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/>
      </radialGradient>
      <clipPath id="aMoonClip"><circle cx="${C}" cy="${C}" r="${R.moon}"/></clipPath>
      <radialGradient id="aGlow" cx="50%" cy="50%" r="50%">
        <stop offset=".55" stop-color="#F3E3B5" stop-opacity=".22"/><stop offset="1" stop-color="#F3E3B5" stop-opacity="0"/>
      </radialGradient>`;

    // Plate and rims
    el('circle', { cx: C, cy: C, r: R.plate, fill: 'url(#aPlate)', class: 'a-rim-strong' }, s);
    el('circle', { cx: C, cy: C, r: R.plate - 5, class: 'a-rim' }, s);

    // Rotating rings
    this.gG = el('g', { class: 'a-ring' }, s);
    this.gH = el('g', { class: 'a-ring' }, s);

    // Fixed lunar-cycle scale (28 lunar mansions) with a marker for the moon's age
    const scale = el('g', {}, s);
    el('circle', { cx: C, cy: C, r: R.scaleOut, class: 'a-rim' }, scale);
    el('circle', { cx: C, cy: C, r: R.scaleIn, class: 'a-rim-faint' }, scale);
    for (let i = 0; i < 28; i++) {
      const [x, y] = polar((R.scaleOut + R.scaleIn) / 2, (i * 360) / 28);
      el('circle', { cx: f2(x), cy: f2(y), r: i % 7 === 0 ? 2.6 : 1.4, class: 'a-dot' }, scale);
    }
    this.ageMark = el('circle', { r: 5.5, class: 'a-agemark', cx: C, cy: C - (R.scaleOut + R.scaleIn) / 2 }, s);

    // Moon
    el('circle', { cx: C, cy: C, r: R.moon + 26, fill: 'url(#aGlow)', class: 'a-moonglow' }, s);
    const moon = el('g', { 'clip-path': 'url(#aMoonClip)' }, s);
    el('circle', { cx: C, cy: C, r: R.moon, fill: 'url(#aMoon)' }, moon);
    el('rect', { x: C - R.moon, y: C - R.moon, width: R.moon * 2, height: R.moon * 2, filter: 'url(#aMaria)' }, moon);
    for (const [dx, dy, rr] of [[-48, 62, 13], [36, -54, 9], [62, 38, 7], [-20, -86, 6], [-80, -10, 8], [14, 92, 5], [88, -20, 5]]) {
      el('circle', { cx: C + dx, cy: C + dy, r: rr, class: 'a-crater' }, moon);
      el('circle', { cx: C + dx - rr * 0.18, cy: C + dy - rr * 0.18, r: rr * 0.8, class: 'a-crater-in' }, moon);
    }
    el('rect', { x: C - R.moon, y: C - R.moon, width: R.moon * 2, height: R.moon * 2, filter: 'url(#aGrain)' }, moon);
    el('circle', { cx: C, cy: C, r: R.moon, fill: 'url(#aShade)' }, moon);
    this.dark = el('path', { class: 'a-dark' }, moon);
    el('circle', { cx: C, cy: C, r: R.moon, class: 'a-rim' }, s);

    // Fixed pointer (the alidade) at the top
    const ptr = el('g', { class: 'a-pointer' }, s);
    el('path', { d: `M${C - 9},${C - R.plate - 2} L${C + 9},${C - R.plate - 2} L${C},${C - R.hIn + 6} Z`, class: 'a-window' }, ptr);
    el('line', { x1: C, y1: C - R.plate + 2, x2: C, y2: C - R.hIn + 4, class: 'a-needle' }, ptr);
    el('circle', { cx: C, cy: C - R.plate + 4, r: 6, class: 'a-jewel' }, ptr);
  }

  buildRings(g, h, names) {
    const gy = g.getUTCFullYear();
    const key = `${gy}|${h.y}|${names.lang}|${names.digits}`;
    if (key === this.key) return;
    this.key = key;

    // Gregorian ring: one tick per day, a full divider at each month start
    this.gG.innerHTML = '';
    el('circle', { cx: C, cy: C, r: R.gOut, class: 'a-rim' }, this.gG);
    el('circle', { cx: C, cy: C, r: R.gIn, class: 'a-rim' }, this.gG);
    const jan1 = gDate(gy, 1, 1);
    const gLen = daysBetween(jan1, gDate(gy + 1, 1, 1));
    for (let m = 1; m <= 12; m++) {
      const start = daysBetween(jan1, gDate(gy, m, 1));
      const end = daysBetween(jan1, m === 12 ? gDate(gy + 1, 1, 1) : gDate(gy, m + 1, 1));
      for (let d = start; d < end; d++) {
        const deg = (d / gLen) * 360;
        if (d === start) tick(this.gG, deg, R.gIn, R.gOut, 'a-div');
        else tick(this.gG, deg, R.gOut - ((d - start) % 5 === 0 ? 9 : 5), R.gOut, 'a-tick');
      }
      ringLabel(this.gG, names.greg[m - 1], (R.gOut + R.gIn) / 2 - 3, (((start + end) / 2) / gLen) * 360, 'a-lbl-g');
    }
    this.gLen = gLen;
    this.jan1 = jan1;

    // Hijri ring: real 29/30-day months of this Hijri year
    this.gH.innerHTML = '';
    el('circle', { cx: C, cy: C, r: R.hOut, class: 'a-rim' }, this.gH);
    el('circle', { cx: C, cy: C, r: R.hIn, class: 'a-rim' }, this.gH);
    const lens = Array.from({ length: 12 }, (_, i) => hijriMonthLength(h.y, i + 1));
    const hLen = lens.reduce((a, b) => a + b, 0);
    let acc = 0;
    lens.forEach((len, i) => {
      for (let d = 0; d < len; d++) {
        const deg = ((acc + d) / hLen) * 360;
        if (d === 0) tick(this.gH, deg, R.hIn, R.hOut, 'a-div');
        else tick(this.gH, deg, R.hIn, R.hIn + (d % 5 === 0 ? 9 : 5), 'a-tick');
      }
      ringLabel(this.gH, names.hijri[i], (R.hOut + R.hIn) / 2 + 2, ((acc + len / 2) / hLen) * 360, 'a-lbl-h');
      acc += len;
    });
    this.hLen = hLen;
    this.hStart = toGregorian(h.y, 1, 1);
  }

  /** Turn a ring to `target` degrees along the shortest way round. */
  static turn(cur, target) {
    const delta = ((((target - cur) % 360) + 540) % 360) - 180;
    return cur + delta;
  }

  update(g, names, { intro = false } = {}) {
    const h = hijriOf(g);
    this.buildRings(g, h, names);
    const gDeg = (daysBetween(this.jan1, g) / this.gLen) * 360;
    const hDeg = (daysBetween(this.hStart, g) / this.hLen) * 360;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (intro && !reduce) {
      // Start wound away from the date, then let both rings settle onto it.
      this.angG = -gDeg + 140;
      this.angH = -hDeg - 140;
      this.gG.style.transition = this.gH.style.transition = 'none';
      this.gG.style.transform = `rotate(${this.angG}deg)`;
      this.gH.style.transform = `rotate(${this.angH}deg)`;
      this.gG.getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.gG.style.transition = this.gH.style.transition = '';
        this.angG = -gDeg; this.angH = -hDeg;
        this.gG.style.transform = `rotate(${this.angG}deg)`;
        this.gH.style.transform = `rotate(${this.angH}deg)`;
      }));
    } else {
      this.angG = Astrolabe.turn(this.angG, -gDeg);
      this.angH = Astrolabe.turn(this.angH, -hDeg);
      this.gG.style.transform = `rotate(${this.angG}deg)`;
      this.gH.style.transform = `rotate(${this.angH}deg)`;
    }

    // Moon phase: tween the shadow so the terminator sweeps rather than jumps.
    const ph = moonPhase(g);
    const [mx, my] = polar((R.scaleOut + R.scaleIn) / 2, ph.fraction * 360);
    this.ageMark.setAttribute('cx', f2(mx));
    this.ageMark.setAttribute('cy', f2(my));
    cancelAnimationFrame(this.raf);
    const target = ph.fraction;
    const paint = (f) => this.dark.setAttribute('d', moonPath((f + 0.5) % 1));
    if (this.moonFrac === null || reduce) {
      this.moonFrac = target; paint(target);
    } else {
      const from = this.moonFrac;
      let delta = target - from;
      if (delta > 0.5) delta -= 1; else if (delta < -0.5) delta += 1;
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 1100);
        const e = 1 - Math.pow(1 - p, 3);
        this.moonFrac = (((from + delta * e) % 1) + 1) % 1;
        paint(this.moonFrac);
        if (p < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }
    return ph;
  }
}
