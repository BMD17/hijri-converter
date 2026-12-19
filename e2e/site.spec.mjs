import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Fixed "today" so every assertion is stable: Saturday 28 Nov 2026 = 18 Jumada al-Akhirah 1448.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-28T09:00:00+03:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const errorsOf = (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
};
const big = (page) => page.locator('#rBig');

test('opens on today with no errors and a clean address', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/');
  await expect(big(page)).toHaveText('٢٨ نوفمبر ٢٠٢٦ م');
  await expect(page.locator('#rWhen')).toHaveText('هذا تاريخ اليوم');
  await expect(page.locator('.a-spin text')).toHaveCount(24);
  expect(new URL(page.url()).search).toBe('');
  expect(errors).toEqual([]);
});

test('converts both ways and keeps the share link', async ({ page }) => {
  await page.goto('/');
  await page.locator('#d').fill('1');
  await page.locator('#m').selectOption('9');
  await expect(big(page)).toHaveText('٨ فبراير ٢٠٢٧ م');
  expect(page.url()).toContain('?h=1448-09-01');
  await page.locator('#modeG').click();
  await expect(big(page)).toHaveText('١ رمضان ١٤٤٨ هـ');
});

test('rejects a day the month does not have', async ({ page }) => {
  await page.goto('/?h=1448-06-30');
  await expect(page.locator('#rError')).toHaveText('شهر جمادى الآخرة ١٤٤٨ فيه ٢٩ يوماً فقط.');
  await expect(page.locator('.a-spin text')).toHaveCount(24); // the instrument still renders
});

test('a broken share link does not break the page', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/?h=1448-13-15');
  await expect(page.locator('#rError')).toHaveText('اختر شهراً من القائمة.');
  await expect(page.locator('.tl-item')).toHaveCount(12);
  expect(errors).toEqual([]);
});

test('arrow keys on the astrolabe move the date', async ({ page }) => {
  await page.goto('/');
  await page.locator('#astrolabe').focus();
  await page.keyboard.press('ArrowUp');
  await expect(big(page)).toHaveText('٢٩ نوفمبر ٢٠٢٦ م');
  await page.keyboard.press('PageUp');
  await expect(page.locator('#astrolabe')).toHaveAttribute('aria-valuetext', /١٩ رجب ١٤٤٨/);
  await page.keyboard.press('Home');
  await expect(big(page)).toHaveText('٢٨ نوفمبر ٢٠٢٦ م');
});

test('dragging the outer ring a quarter turn goes back about three months', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag');
  await page.goto('/');
  const box = await page.locator('#astrolabe').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2, r = (box.width / 2) * 0.9;
  await page.mouse.move(cx, cy - r);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * (i / 30);
    await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  await page.mouse.up();
  await expect(big(page)).toHaveText('٢٩ أغسطس ٢٠٢٦ م');
});

test('calendar: month, navigation and selecting a day', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#calMonth')).toHaveText('جمادى الآخرة ١٤٤٨ هـ');
  await expect(page.locator('#calBody .day')).toHaveCount(29);
  await expect(page.locator('#calBody .day.today .p')).toHaveText('١٨');
  await page.locator('#calNext').click();
  await expect(page.locator('#calMonth')).toHaveText('رجب ١٤٤٨ هـ');
  await page.locator('#calBody .day').first().click();
  await expect(big(page)).toHaveText('١٠ ديسمبر ٢٠٢٦ م');
});

test('every timeline occasion opens its own date', async ({ page }) => {
  await page.goto('/');
  const names = page.locator('.tl-name');
  await expect(names).toHaveCount(12);
  await page.locator('.tl-name', { hasText: 'يوم عرفة' }).click();
  await expect(big(page)).toHaveText('١٥ مايو ٢٠٢٧ م');
  await page.locator('.tl-name', { hasText: 'عيد الأضحى' }).click();
  await expect(big(page)).toHaveText('١٦ مايو ٢٠٢٧ م');
});

test('age calculator', async ({ page }) => {
  await page.goto('/');
  await page.locator('#ad').fill('24');
  await page.locator('#am').selectOption('9');
  await page.locator('#ay').fill('1420');
  await expect(page.locator('#agG')).toHaveText('٢٦ سنة');
  await expect(page.locator('#agH')).toHaveText('٢٧ سنة');
  await expect(page.locator('#agLived')).toHaveText('٩٨٢٨ يوماً');
});

test('days calculator: difference and adding', async ({ page }) => {
  await page.goto('/');
  await page.locator('#dgBd').fill('1');
  await page.locator('#dgBm').selectOption('9');
  await page.locator('#dgBy').fill('1448');
  await expect(page.locator('#diffTotal')).toHaveText('٧٢ يوماً');
  await expect(page.locator('#diffWork')).toHaveText('٥١ يوماً');
  await page.locator('#daysAddTab').click();
  await page.locator('#dgCd').fill('18');
  await page.locator('#dgCm').selectOption('6');
  await page.locator('#dgCy').fill('1448');
  await page.locator('#addN').fill('90');
  await expect(page.locator('#addBig')).toHaveText('١٩ رمضان ١٤٤٨ هـ');
});

test('calendar files download with valid content', async ({ page }) => {
  await page.goto('/');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#occIcs').click()]);
  const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  expect(text).toContain('SUMMARY:بداية رمضان');
  expect(text.match(/BEGIN:VEVENT/g).length).toBeGreaterThan(50);
});

test('share as image produces a PNG', async ({ page, browserName }) => {
  await page.goto('/');
  await page.evaluate(() => { navigator.canShare = () => false; });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#shareImg').click()]);
  expect(dl.suggestedFilename()).toBe('miqat-1448-6-18.png');
});

test('English and day mode', async ({ page }) => {
  await page.goto('/');
  await page.locator('#lang').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(big(page)).toHaveText('November 28, 2026');
  await page.locator('#theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
});

test('no sideways scrolling', async ({ page }) => {
  await page.goto('/');
  const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(sw).toBeLessThanOrEqual(w);
});

test('installable: manifest and service worker', async ({ page }) => {
  await page.goto('/');
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.short_name).toBe('ميقات');
  expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state ?? navigator.serviceWorker.getRegistration().then((r) => r?.active?.state)))
    .toBe('activated');
});

for (const theme of ['night', 'day']) {
  test(`accessibility (axe, WCAG 2.2 AA) — ${theme}`, async ({ page }) => {
    await page.goto('/');
    if (theme === 'day') await page.locator('#theme').click();
    await page.locator('#ad').fill('24');
    await page.locator('#ay').fill('1420');
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

// ---------- search pages ----------
test('Hijri day page answers the question in plain HTML', async ({ page }) => {
  await page.goto('/hijri/1448-09-01.html');
  await expect(page).toHaveTitle('1 رمضان 1448 هـ يوافق 8 فبراير 2027 م | ميقات');
  await expect(page.locator('h1')).toHaveText('1 رمضان 1448 هـ كم يوافق بالميلادي؟');
  await expect(page.locator('.big')).toHaveText('8 فبراير 2027 م');
  await expect(page.locator('.when')).toHaveText('بعد 72 يوماً من اليوم');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://miqat.basil7.sa/hijri/1448-09-01');
  await page.locator('a', { hasText: 'افتح التاريخ في المحوّل' }).click();
  await expect(page.locator('#rBig')).toHaveText('٨ فبراير ٢٠٢٧ م');
});

test('"When is Ramadan" counts down to the next one', async ({ page }) => {
  await page.goto('/ramadan.html');
  await expect(page.locator('[data-next-g]')).toHaveText('الإثنين 8 فبراير 2027 م');
  await expect(page.locator('[data-next-left]')).toHaveText('باقي 72 يوماً');
});

test('month page highlights today', async ({ page }) => {
  await page.goto('/hijri/1448-06.html');
  await expect(page.locator('tr.is-today td').first()).toHaveText('18 جمادى الآخرة');
});

test('the offline worker does not replace search pages with the app', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the worker
  await page.goto('/gregorian/2027-09-23.html');
  await expect(page.locator('h1')).toHaveText('23 سبتمبر 2027 م كم يوافق بالهجري؟');
});

test('sitemap and robots', async ({ request }) => {
  const sm = await (await request.get('/sitemap.xml')).text();
  expect(sm).toContain('<loc>https://miqat.basil7.sa/ramadan-1448</loc>');
  expect((sm.match(/<url>/g) || []).length).toBeGreaterThan(6000);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://miqat.basil7.sa/sitemap.xml');
});
