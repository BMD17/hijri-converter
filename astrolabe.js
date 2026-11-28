// The astrolabe: a brass instrument whose two rings (Gregorian outside, Hijri inside)
// turn so the chosen day sits under the fixed pointer, with the moon's phase at the centre.
//
// It is built as four stacked SVG layers so motion stays cheap:
//   base   plate, scales and the filtered moon texture (painted once)
//   ringG  Gregorian months  } turned with a CSS transform on the <svg> element itself,
//   ringH  Hijri months      } so the compositor rotates them without repainting anything
//   top    moon shadow, age marker and pointer (a few plain paths)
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

/** Collects radial tick marks into one path per style: ~700 marks become 2 DOM nodes. */
class Ticks {
  constructor() { this.d = { 'a-tick': [], 'a-div': [] }; }
  add(deg, r1, r2, cls) {
    const [x1, y1] = polar(r1, deg), [x2, y2] = polar(r2, deg);
    this.d[cls].push(`M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}`);
  }
  draw(parent) {
    for (const cls in this.d) el('path', { d: this.d[cls].join(''), class: cls }, parent);
  }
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

/** Turn from `cur` to `target` degrees along the shortest way round. */
export function shortestTurn(cur, target) {
  const delta = ((((target - cur) % 360) + 540) % 360) - 180;
  return cur + delta;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Astrolabe {
  constructor(container) {
    this.root = container;
    this.angG = 0;
    this.angH = 0;
    this.moonFrac = null;
    this.key = '';
    this.build();
  }

  layer(cls, parent = this.root) {
    return el('svg', { viewBox: '0 0 600 600', class: `a-layer ${cls}`, 'aria-hidden': 'true', focusable: 'false' }, parent);
  }

  build() {
    this.root.textContent = '';

    // ---- base: plate, lunar scale, moon texture (static, painted once) ----
    const base = this.layer('a-base');
    el('defs', {}, base).innerHTML = `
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
    el('circle', { cx: C, cy: C, r: R.plate, fill: 'url(#aPlate)', class: 'a-rim-strong' }, base);
    el('circle', { cx: C, cy: C, r: R.plate - 5, class: 'a-rim' }, base);
    // Fixed lunar-cycle scale: 28 lunar mansions, a larger mark every seventh.
    el('circle', { cx: C, cy: C, r: R.scaleOut, class: 'a-rim' }, base);
    el('circle', { cx: C, cy: C, r: R.scaleIn, class: 'a-rim-faint' }, base);
    for (let i = 0; i < 28; i++) {
      const [x, y] = polar((R.scaleOut + R.scaleIn) / 2, (i * 360) / 28);
      el('circle', { cx: f2(x), cy: f2(y), r: i % 7 === 0 ? 2.6 : 1.4, class: 'a-dot' }, base);
    }
    el('circle', { cx: C, cy: C, r: R.moon + 26, fill: 'url(#aGlow)', class: 'a-moonglow' }, base);
    const moon = el('g', { 'clip-path': 'url(#aMoonClip)' }, base);
    el('circle', { cx: C, cy: C, r: R.moon, fill: 'url(#aMoon)' }, moon);
    el('rect', { x: C - R.moon, y: C - R.moon, width: R.moon * 2, height: R.moon * 2, filter: 'url(#aMaria)' }, moon);
    for (const [dx, dy, rr] of [[-48, 62, 13], [36, -54, 9], [62, 38, 7], [-20, -86, 6], [-80, -10, 8], [14, 92, 5], [88, -20, 5]]) {
      el('circle', { cx: C + dx, cy: C + dy, r: rr, class: 'a-crater' }, moon);
      el('circle', { cx: C + dx - rr * 0.18, cy: C + dy - rr * 0.18, r: rr * 0.8, class: 'a-crater-in' }, moon);
    }
    el('rect', { x: C - R.moon, y: C - R.moon, width: R.moon * 2, height: R.moon * 2, filter: 'url(#aGrain)' }, moon);
    el('circle', { cx: C, cy: C, r: R.moon, fill: 'url(#aShade)' }, moon);

    // ---- rings: turned as whole layers ----
    // A rotated square pokes its corners outside the page and would make it scroll sideways,
    // so the rings turn inside a box that clips them (the corners are empty anyway).
    const clip = document.createElement('div');
    clip.className = 'a-clip';
    this.root.append(clip);
    this.ringG = this.layer('a-spin', clip);
    this.ringH = this.layer('a-spin', clip);

    // ---- top: moon shadow, age marker, pointer ----
    const top = this.layer('a-top');
    el('defs', {}, top).innerHTML = `<clipPath id="aMoonClipTop"><circle cx="${C}" cy="${C}" r="${R.moon}"/></clipPath>`;
    this.dark = el('path', { class: 'a-dark', 'clip-path': 'url(#aMoonClipTop)' }, top);
    el('circle', { cx: C, cy: C, r: R.moon, class: 'a-rim' }, top);
    this.ageMark = el('circle', { r: 5.5, class: 'a-agemark', cx: C, cy: C - (R.scaleOut + R.scaleIn) / 2 }, top);
    el('path', { d: `M${C - 9},${C - R.plate - 2} L${C + 9},${C - R.plate - 2} L${C},${C - R.hIn + 6} Z`, class: 'a-window' }, top);
    el('line', { x1: C, y1: C - R.plate + 2, x2: C, y2: C - R.hIn + 4, class: 'a-needle' }, top);
    el('circle', { cx: C, cy: C - R.plate + 4, r: 6, class: 'a-jewel' }, top);
  }

  buildRings(g, h, names) {
    const gy = g.getUTCFullYear();
    const key = `${gy}|${h.y}|${names.lang}`;
    if (key === this.key) return;
    this.key = key;

    // Gregorian ring: one tick per day, a full divider at each month start
    const G = this.ringG;
    G.textContent = '';
    el('circle', { cx: C, cy: C, r: R.gOut, class: 'a-rim' }, G);
    el('circle', { cx: C, cy: C, r: R.gIn, class: 'a-rim' }, G);
    const jan1 = gDate(gy, 1, 1);
    const gLen = daysBetween(jan1, gDate(gy + 1, 1, 1));
    const gt = new Ticks();
    for (let m = 1; m <= 12; m++) {
      const start = daysBetween(jan1, gDate(gy, m, 1));
      const end = daysBetween(jan1, m === 12 ? gDate(gy + 1, 1, 1) : gDate(gy, m + 1, 1));
      for (let d = start; d < end; d++) {
        const deg = (d / gLen) * 360;
        if (d === start) gt.add(deg, R.gIn, R.gOut, 'a-div');
        else gt.add(deg, R.gOut - ((d - start) % 5 === 0 ? 9 : 5), R.gOut, 'a-tick');
      }
      ringLabel(G, names.greg[m - 1], (R.gOut + R.gIn) / 2 - 3, (((start + end) / 2) / gLen) * 360, 'a-lbl-g');
    }
    gt.draw(G);
    this.gLen = gLen;
    this.jan1 = jan1;

    // Hijri ring: the real 29/30-day months of this Hijri year
    const H = this.ringH;
    H.textContent = '';
    el('circle', { cx: C, cy: C, r: R.hOut, class: 'a-rim' }, H);
    el('circle', { cx: C, cy: C, r: R.hIn, class: 'a-rim' }, H);
    const lens = Array.from({ length: 12 }, (_, i) => hijriMonthLength(h.y, i + 1));
    const hLen = lens.reduce((a, b) => a + b, 0);
    let acc = 0;
    const ht = new Ticks();
    lens.forEach((len, i) => {
      for (let d = 0; d < len; d++) {
        const deg = ((acc + d) / hLen) * 360;
        if (d === 0) ht.add(deg, R.hIn, R.hOut, 'a-div');
        else ht.add(deg, R.hIn, R.hIn + (d % 5 === 0 ? 9 : 5), 'a-tick');
      }
      ringLabel(H, names.hijri[i], (R.hOut + R.hIn) / 2 + 2, ((acc + len / 2) / hLen) * 360, 'a-lbl-h');
      acc += len;
    });
    ht.draw(H);
    this.hLen = hLen;
    this.hStart = toGregorian(h.y, 1, 1);
  }

  spin(intro) {
    const set = () => {
      this.ringG.style.transform = `rotate(${this.angG}deg)`;
      this.ringH.style.transform = `rotate(${this.angH}deg)`;
    };
    if (!intro) return set();
    // Start wound away from the date, then let both rings settle onto it.
    const [g, h] = [this.angG, this.angH];
    this.angG = g + 140; this.angH = h - 140;
    this.ringG.style.transition = this.ringH.style.transition = 'none';
    set();
    // Two frames: the wound-up angle is painted before the transition is switched back on.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      this.ringG.style.transition = this.ringH.style.transition = '';
      this.angG = g; this.angH = h;
      set();
    }));
  }

  /** Show date `g`. `names` holds the month names for the current language. */
  update(g, names, { intro = false } = {}) {
    const h = hijriOf(g);
    this.buildRings(g, h, names);
    const gDeg = (daysBetween(this.jan1, g) / this.gLen) * 360;
    const hDeg = (daysBetween(this.hStart, g) / this.hLen) * 360;
    const reduce = reducedMotion();
    this.angG = shortestTurn(this.angG, -gDeg);
    this.angH = shortestTurn(this.angH, -hDeg);
    this.spin(intro && !reduce);

    // Moon: tween the shadow so the terminator sweeps rather than jumps.
    const ph = moonPhase(g);
    const [mx, my] = polar((R.scaleOut + R.scaleIn) / 2, ph.fraction * 360);
    this.ageMark.setAttribute('cx', f2(mx));
    this.ageMark.setAttribute('cy', f2(my));
    cancelAnimationFrame(this.raf);
    const target = ph.fraction;
    const paint = (f) => this.dark.setAttribute('d', moonPath((f + 0.5) % 1));
    if (this.moonFrac === null || reduce) {
      this.moonFrac = target;
      paint(target);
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
    return { ...ph, hijri: h };
  }
}
