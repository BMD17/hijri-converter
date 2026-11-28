import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moonPath, shortestTurn } from '../astrolabe.js';

test('rings always turn the short way round', () => {
  assert.equal(shortestTurn(0, -10), -10);
  assert.equal(shortestTurn(-350, -10), -370);   // 20° on, not 340° back
  assert.equal(shortestTurn(10, 350), -10);
  assert.equal(shortestTurn(720, 0), 720);       // already there
  for (let i = 0; i < 500; i++) {
    const cur = (Math.random() - 0.5) * 4000, target = (Math.random() - 0.5) * 4000;
    const next = shortestTurn(cur, target);
    assert.ok(Math.abs(next - cur) <= 180 + 1e-9);
    assert.ok(Math.abs((((next - target) % 360) + 360) % 360) < 1e-6 || Math.abs((((next - target) % 360) + 360) % 360 - 360) < 1e-6);
  }
});

test('moon shadow path: full at new moon, empty at full moon', () => {
  // The shadow drawn is moonPath(f + .5): at f = 0 it must cover the disc, at f = .5 nothing.
  const dark = (f) => moonPath((f + 0.5) % 1);
  assert.match(dark(0), /A150,150 0 0 0 300,450 A150,150 0 0 0 300,150Z/); // both arcs on opposite sides: full disc
  assert.match(dark(0.5), /A150,150 0 0 1 300,450 A150,150 0 0 0 300,150Z/); // same side: zero area
  for (const f of [0.1, 0.25, 0.4, 0.6, 0.75, 0.9]) assert.ok(!/NaN/.test(moonPath(f)));
});
