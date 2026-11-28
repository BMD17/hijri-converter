// Share card: a 1080×1350 picture of the astrolabe set to a date, with the date in both calendars.
// Drawn on a canvas so it uses the page's own fonts and needs no server.
import { moonPhase } from './calendar.js';
import { moonPath, ringLayout, RADII as R, MOON_TEXTURE } from './astrolabe.js';

const W = 1080, H = 1350;
const C = 300; // the instrument is drawn in the same 600×600 space as the SVG
const PAL = {
  night: { bg0: '#1B3768', bg1: '#0E1F3F', bg2: '#091631', plate0: '#1A3566', plate1: '#0B1935', brass: '#C9A25C', brassHi: '#E8CD8E', text: '#F2E7CC', soft: '#A9B4C9', lblG: '#C6CFE0', moonDark: 'rgba(10,21,46,.9)', stars: true },
  day: { bg0: '#F4F7FA', bg1: '#E6ECF2', bg2: '#D7E0EA', plate0: '#FBFCFD', plate1: '#DCE4EE', brass: '#9A7432', brassHi: '#7A5820', text: '#13254A', soft: '#4F5E78', lblG: '#3A4A68', moonDark: 'rgba(28,47,87,.86)', stars: false },
};

function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Shrink the font until `text` fits `max` pixels wide. */
function fit(ctx, text, weightFamily, size, max) {
  let s = size;
  do { ctx.font = `${weightFamily.replace('{s}', s)}`; s -= 2; } while (ctx.measureText(text).width > max && s > 20);
}

function drawRing(ctx, P, { months, len, rOut, rIn, deg, names, lblR, lblFont, lblColor, ticksOutside }) {
  ctx.save();
  ctx.translate(C, C); ctx.rotate((-deg * Math.PI) / 180); ctx.translate(-C, -C);
  ctx.strokeStyle = P.brass;
  ctx.lineWidth = 1.1;
  for (const r of [rOut, rIn]) { ctx.beginPath(); ctx.arc(C, C, r, 0, Math.PI * 2); ctx.stroke(); }
  const line = (a, r1, r2, w, alpha) => {
    const t = ((a - 90) * Math.PI) / 180;
    ctx.globalAlpha = alpha; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(C + r1 * Math.cos(t), C + r1 * Math.sin(t)); ctx.lineTo(C + r2 * Math.cos(t), C + r2 * Math.sin(t)); ctx.stroke();
  };
  months.forEach(({ start, end }, i) => {
    for (let d = start; d < end; d++) {
      const a = (d / len) * 360, k = d - start;
      if (k === 0) line(a, rIn, rOut, 1.5, 1);
      else if (ticksOutside) line(a, rOut - (k % 5 === 0 ? 9 : 5), rOut, 0.8, 0.65);
      else line(a, rIn, rIn + (k % 5 === 0 ? 9 : 5), 0.8, 0.65);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(C, C); ctx.rotate(((((start + end) / 2) / len) * 360 * Math.PI) / 180);
    ctx.font = lblFont; ctx.fillStyle = lblColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(names[i], 0, -lblR);
    ctx.restore();
  });
  ctx.restore();
}

function drawAstrolabe(ctx, P, date, names, lang, moonImg) {
  const L = ringLayout(date);
  // plate
  const plate = ctx.createRadialGradient(C, C * 0.84, 0, C, C, R.plate * 1.2);
  plate.addColorStop(0, P.plate0); plate.addColorStop(1, P.plate1);
  ctx.fillStyle = plate;
  ctx.beginPath(); ctx.arc(C, C, R.plate, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = P.brass; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(C, C, R.plate - 5, 0, Math.PI * 2); ctx.stroke();

  const hFont = lang === 'en' ? '600 15px "Cormorant Garamond"' : '400 20px "Aref Ruqaa"';
  drawRing(ctx, P, { months: L.greg, len: L.gLen, rOut: R.gOut, rIn: R.gIn, deg: L.gDeg, names: names.greg, lblR: (R.gOut + R.gIn) / 2 - 3, lblFont: '500 14.5px "IBM Plex Sans Arabic"', lblColor: P.lblG, ticksOutside: true });
  drawRing(ctx, P, { months: L.hijri, len: L.hLen, rOut: R.hOut, rIn: R.hIn, deg: L.hDeg, names: names.hijri, lblR: (R.hOut + R.hIn) / 2 + 2, lblFont: hFont, lblColor: P.brassHi, ticksOutside: false });

  // lunar scale: 28 mansions + the moon's age
  ctx.strokeStyle = P.brass; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(C, C, R.scaleOut, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(C, C, R.scaleIn, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  const mid = (R.scaleOut + R.scaleIn) / 2;
  ctx.fillStyle = P.brass;
  for (let i = 0; i < 28; i++) {
    const t = ((i * 360) / 28 - 90) * Math.PI / 180;
    ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(C + mid * Math.cos(t), C + mid * Math.sin(t), i % 7 === 0 ? 2.6 : 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const ph = moonPhase(date);
  const ta = (ph.fraction * 360 - 90) * Math.PI / 180;
  ctx.fillStyle = P.brassHi; ctx.strokeStyle = P.plate1; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(C + mid * Math.cos(ta), C + mid * Math.sin(ta), 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // moon: lit disc, a mottled surface, craters, then the shadow for this phase
  ctx.save();
  ctx.beginPath(); ctx.arc(C, C, R.moon, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(moonImg, C - R.moon, C - R.moon, R.moon * 2, R.moon * 2);
  ctx.fillStyle = P.moonDark;
  ctx.fill(new Path2D(moonPath((ph.fraction + 0.5) % 1)));
  ctx.restore();
  ctx.strokeStyle = P.brass; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(C, C, R.moon, 0, Math.PI * 2); ctx.stroke();

  // pointer
  ctx.strokeStyle = P.brassHi; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(C, C - R.plate + 2); ctx.lineTo(C, C - R.hIn + 4); ctx.stroke();
  ctx.fillStyle = P.brassHi; ctx.strokeStyle = P.plate1; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(C, C - R.plate + 4, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

/**
 * Render the card and resolve to a PNG Blob.
 * t: { lang, theme, brand, tagline, hijriText, gregLine, url, names: { greg, hijri } }
 */
export async function makeCard(date, t) {
  const P = PAL[t.theme] ?? PAL.night;
  const display = t.lang === 'en' ? '"Cormorant Garamond"' : '"Aref Ruqaa"';
  const moonImg = new Image();
  // Reuse the texture already in the page; fall back to the file.
  moonImg.src = document.querySelector('.a-moon')?.src || MOON_TEXTURE;
  await Promise.all([
    moonImg.decode(),
    document.fonts.load(`700 90px ${display}`, t.hijriText),
    document.fonts.load('400 20px "Aref Ruqaa"', 'رمضان'),
    document.fonts.load('500 30px "IBM Plex Sans Arabic"', t.gregLine),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.direction = t.lang === 'ar' ? 'rtl' : 'ltr';

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, P.bg0); bg.addColorStop(0.45, P.bg1); bg.addColorStop(1, P.bg2);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (P.stars) {
    const rnd = seeded(7);
    for (let i = 0; i < 260; i++) {
      ctx.globalAlpha = 0.25 + rnd() * 0.6;
      ctx.fillStyle = rnd() < 0.15 ? '#E8CD8E' : '#F2E7CC';
      ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 1.4 + 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.brassHi; ctx.font = `700 70px ${display}`;
  ctx.fillText(t.brand, W / 2, 118);
  ctx.fillStyle = P.soft; ctx.font = '500 26px "IBM Plex Sans Arabic"';
  ctx.fillText(t.tagline, W / 2, 166);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
  const k = 760 / 600;
  ctx.translate(W / 2 - C * k, 600 - C * k);
  ctx.scale(k, k);
  ctx.beginPath(); ctx.arc(C, C, R.plate, 0, Math.PI * 2); ctx.fillStyle = P.plate1; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(W / 2 - C * k, 600 - C * k);
  ctx.scale(k, k);
  drawAstrolabe(ctx, P, date, t.names, t.lang, moonImg);
  ctx.restore();

  ctx.fillStyle = P.text;
  fit(ctx, t.hijriText, `700 {s}px ${display}`, 96, W - 120);
  ctx.fillText(t.hijriText, W / 2, 1120);
  ctx.fillStyle = P.soft;
  fit(ctx, t.gregLine, '500 {s}px "IBM Plex Sans Arabic"', 38, W - 140);
  ctx.fillText(t.gregLine, W / 2, 1184);
  ctx.fillStyle = P.brass; ctx.font = '500 24px "IBM Plex Sans Arabic"';
  ctx.direction = 'ltr';
  ctx.fillText(t.url, W / 2, 1290);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}
