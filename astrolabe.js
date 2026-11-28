// The astrolabe: a brass instrument whose two rings (Gregorian outside, Hijri inside)
// turn so the chosen day sits under the fixed pointer, with the moon's phase at the centre.
//
// It is built as four stacked SVG layers so motion stays cheap:
//   base   plate and scales (painted once); the moon's surface is an <img> above it
//   ringG  Gregorian months  } turned with a CSS transform on the <svg> element itself,
//   ringH  Hijri months      } so the compositor rotates them without repainting anything
//   top    moon shadow, age marker and pointer (a few plain paths)
import { toGregorian, hijriMonthLength, hijriOf, daysBetween, gDate, moonPhase } from './calendar.js';

const NS = 'http://www.w3.org/2000/svg';
export const MOON_TEXTURE = 'icons/moon.webp';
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

/**
 * Where everything sits on the two rings for date `g`: month spans in days from the start of
 * each year, year lengths, and how far each ring must turn to bring `g` under the pointer.
 * Shared by the live instrument and the share-image card.
 */
export function ringLayout(g) {
  const h = hijriOf(g);
  const gy = g.getUTCFullYear();
  const jan1 = gDate(gy, 1, 1);
  const gLen = daysBetween(jan1, gDate(gy + 1, 1, 1));
  const greg = Array.from({ length: 12 }, (_, i) => ({
    start: daysBetween(jan1, gDate(gy, i + 1, 1)),
    end: daysBetween(jan1, i === 11 ? gDate(gy + 1, 1, 1) : gDate(gy, i + 2, 1)),
  }));
  const lens = Array.from({ length: 12 }, (_, i) => hijriMonthLength(h.y, i + 1));
  const hLen = lens.reduce((a, b) => a + b, 0);
  let acc = 0;
  const hijri = lens.map((len) => { const m = { start: acc, end: acc + len }; acc += len; return m; });
  const hStart = toGregorian(h.y, 1, 1);
  return {
    h, gLen, hLen, greg, hijri,
    gDeg: (daysBetween(jan1, g) / gLen) * 360,
    hDeg: (daysBetween(hStart, g) / hLen) * 360,
  };
}
export const RADII = R;

export class Astrolabe {
  constructor(container) {
    this.root = container;
    this.angG = 0;
    this.angH = 0;
    this.moonFrac = null;
    this.key = '';
    this.build();
  }

  layer(cls, parent = this.root, before = null) {
    const svg = el('svg', { viewBox: '0 0 600 600', class: `a-layer ${cls}`, 'aria-hidden': 'true', focusable: 'false' });
    parent.insertBefore(svg, before);
    return svg;
  }

  build() {
    // The moon's surface is an <img> already in the page (so the browser fetches and paints it
    // before any script runs); the SVG layers are built around it.
    let moon = this.root.querySelector('.a-moon');
    if (!moon) {
      moon = Object.assign(document.createElement('img'), { className: 'a-moon', src: MOON_TEXTURE, alt: '' });
    }
    this.root.textContent = '';
    this.root.append(moon);

    // ---- base: plate and lunar scale (static, painted once) ----
    const base = this.layer('a-base', this.root, moon); // under the moon
    el('defs', {}, base).innerHTML = `
      <radialGradient id="aPlate" cx="50%" cy="42%" r="60%">
        <stop offset="0" class="a-plate-0"/><stop offset="1" class="a-plate-1"/>
      </radialGradient>
      <clipPath id="aGripClip" clipPathUnits="objectBoundingBox">
        <path clip-rule="evenodd" d="M.0067,.5a.4933,.4933 0 1,0 .9866,0a.4933,.4933 0 1,0 -.9866,0Z M.17,.5a.33,.33 0 1,0 .66,0a.33,.33 0 1,0 -.66,0Z"/>
      </clipPath>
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
    // The surface itself is the pre-rendered icons/moon.webp <img> above this layer: computing
    // its noise filters live cost a few hundred milliseconds on phones at every load.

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

    // ---- grip: an invisible annulus over the two rings that takes the drag ----
    // Only the ring band catches touches, so the page still scrolls when you swipe the moon.
    this.grip = document.createElement('div');
    this.grip.className = 'a-grip';
    this.root.append(this.grip);
  }

  /**
   * Let the person turn the rings by hand.
   * onScrub(date) fires each time the turned ring passes a day; onEnd() when the drag stops.
   */
  enableScrub({ getDate, onScrub, onEnd }) {
    const g = this.grip;
    const centre = () => {
      const r = this.root.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width };
    };
    const angleOf = (e, c) => (Math.atan2(e.clientY - c.y, e.clientX - c.x) * 180) / Math.PI;
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const c = centre();
      const radius = (Math.hypot(e.clientX - c.x, e.clientY - c.y) / c.size) * 600;
      // Outer band turns the Gregorian ring (a year per turn), inner band the Hijri ring.
      const ring = radius > (R.gIn + R.hOut) / 2 ? 'g' : 'h';
      this.drag = { id: e.pointerId, c, ring, last: angleOf(e, c), turned: 0, days: 0, base: getDate() };
      g.setPointerCapture(e.pointerId);
      this.root.classList.add('dragging', `dragging-${ring}`);
      e.preventDefault();
    });
    g.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const a = angleOf(e, d.c);
      let step = a - d.last;
      if (step > 180) step -= 360; else if (step < -180) step += 360;
      d.last = a;
      d.turned += step;
      // Turning a ring clockwise brings earlier days under the pointer, like a real dial.
      const len = d.ring === 'g' ? this.gLen : this.hLen;
      const days = Math.round((-d.turned / 360) * len);
      if (days !== d.days) {
        d.days = days;
        onScrub(new Date(d.base.getTime() + days * 86400000));
      }
    });
    const end = (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      this.drag = null;
      this.root.classList.remove('dragging', 'dragging-g', 'dragging-h');
      onEnd();
    };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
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

  /**
   * Show date `g`. `names` holds the month names for the current language.
   * `instant` skips the easing (used while the rings are being dragged).
   */
  update(g, names, { intro = false, instant = false } = {}) {
    const h = hijriOf(g);
    this.buildRings(g, h, names);
    const gDeg = (daysBetween(this.jan1, g) / this.gLen) * 360;
    const hDeg = (daysBetween(this.hStart, g) / this.hLen) * 360;
    const reduce = reducedMotion() || instant;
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
