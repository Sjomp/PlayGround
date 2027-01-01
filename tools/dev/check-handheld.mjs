#!/usr/bin/env node
// Fast handheld + standard-gamepad smoke test (default 640x480 RG35XX SP).
// Set VIEWPORT=720x480 for the 3:2 RG34XX SP.
// Requires the preview server (start.sh) on URL, default http://localhost:3000/.
// Set SHOT_DIR to also save screenshots.

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.URL || 'http://localhost:3000/';
const runtime = process.env.PLAYWRIGHT_RUNTIME || join(process.env.HOME || '', '.local/share/omgithub-playwright');
const shotDir = process.env.SHOT_DIR || '';
const [viewportW, viewportH] = (process.env.VIEWPORT || '640x480').split('x').map(Number);
if (!Number.isFinite(viewportW) || !Number.isFinite(viewportH) || viewportW < 320 || viewportH < 240) {
  console.error('Ongeldige VIEWPORT; gebruik bijvoorbeeld 640x480 of 720x480.');
  process.exit(2);
}
const { chromium } = createRequire(join(runtime, 'package.json'))('playwright');
const config = JSON.parse(readFileSync(join(runtime, 'linux.json'), 'utf8'));
if (!process.env.DISPLAY) {
  try { process.env.DISPLAY = ':' + readFileSync(join(runtime, 'display'), 'utf8').trim(); } catch { /* ignore */ }
}

const browser = await chromium.launch({
  ...config.browser.launchOptions,
  headless: process.env.HEADED === '1' ? false : true
});
const context = await browser.newContext({ viewport: { width: viewportW, height: viewportH }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
const page = await context.newPage();
const errors = [];
const failures = [];
const checks = {};

page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

const check = (name, ok, detail = '') => {
  checks[name] = ok;
  if (!ok) failures.push(detail ? `${name} (${detail})` : name);
};

const screenshot = async (name) => {
  if (!shotDir) return;
  mkdirSync(shotDir, { recursive: true });
  await page.screenshot({ path: join(shotDir, `${name}.png`) });
};

try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__wegwijs && document.getElementById('title-loading')?.textContent.includes('Klaar'), null, { timeout: 30000 });
  await page.waitForTimeout(250);

  const layout = await page.evaluate(() => ({
    handheld: document.body.classList.contains('handheld-ui'),
    touch: document.body.classList.contains('touch-ui'),
    startVisible: document.getElementById('btn-start').getBoundingClientRect().width > 20,
    hint: getComputedStyle(document.querySelector('.handheld-hint')).display !== 'none',
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    overflowY: document.documentElement.scrollHeight > window.innerHeight
  }));
  check('handheld-layout', layout.handheld && !layout.touch && layout.startVisible && layout.hint && !layout.overflowX && !layout.overflowY, JSON.stringify(layout));
  await screenshot('handheld-title');

  await page.evaluate(() => {
    const state = { ax: 0, ay: 0, hold: [] };
    window.__padState = state;
    window.__setPad = (patch) => {
      if ('ax' in patch) { state.ax = patch.ax; state.ay = patch.ay || 0; }
      if ('hold' in patch) state.hold = patch.hold;
    };
    navigator.getGamepads = () => [{
      connected: true, id: 'WEGWIJS test pad', index: 0, mapping: 'standard', timestamp: performance.now(),
      axes: [state.ax, state.ay, 0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: state.hold.includes(i), touched: false, value: state.hold.includes(i) ? 1 : 0 }))
    }];
    window.dispatchEvent(new Event('gamepadconnected'));
  });

  const tap = async (button) => {
    await page.evaluate((b) => window.__setPad({ hold: [b] }), button);
    await page.waitForTimeout(110);
    await page.evaluate(() => window.__setPad({ hold: [] }));
    await page.waitForTimeout(110);
  };

  await page.waitForTimeout(150);
  check('title-focus', await page.evaluate(() => document.querySelector('.pad-focus')?.id === 'btn-start'));
  await tap(0);
  await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 5000 });
  await page.waitForTimeout(400);
  check('gamepad-start', await page.evaluate(() => window.__wegwijs.G.state === 'playing' && !window.__wegwijs.G.modalOpen));

  const hero0 = await page.evaluate(() => ({ x: window.__wegwijs.G.hero.x, y: window.__wegwijs.G.hero.y }));
  await page.evaluate(() => window.__setPad({ ax: 1 }));
  await page.waitForTimeout(450);
  await page.evaluate(() => window.__setPad({ ax: 0 }));
  const hero1 = await page.evaluate(() => ({ x: window.__wegwijs.G.hero.x, y: window.__wegwijs.G.hero.y }));
  check('stick-walk', hero1.x - hero0.x > 5, `dx=${(hero1.x - hero0.x).toFixed(1)}`);
  await screenshot('handheld-game');

  await tap(9);
  check('options-open', await page.evaluate(() => window.__wegwijs.G.modalOpen === 'modal-options'));
  await tap(1);
  check('options-close', await page.evaluate(() => !window.__wegwijs.G.modalOpen));

  await tap(8);
  check('map-open', await page.evaluate(() => window.__wegwijs.G.modalOpen === 'modal-map'));
  await tap(1);

  await tap(3);
  check('routes-open', await page.evaluate(() => window.__wegwijs.G.modalOpen === 'modal-routes'));
  await tap(1);

  await page.evaluate(() => document.getElementById('btn-options').click());
  await page.waitForTimeout(120);
  await page.evaluate(() => document.getElementById('opt-reset').click());
  await page.waitForTimeout(120);
  check('confirm-modal', await page.evaluate(() => window.__wegwijs.G.modalOpen === 'modal-confirm' && document.querySelector('.pad-focus')?.id === 'confirm-cancel'));
  await screenshot('handheld-confirm');
  await tap(1);
  check('confirm-close', await page.evaluate(() => !window.__wegwijs.G.modalOpen));

  await page.evaluate(() => {
    const w = window.__wegwijs;
    w.G.inTruck = true;
    document.body.classList.add('driving');
    w.G.truck.speed = 0;
  });
  await page.evaluate(() => window.__setPad({ hold: [7] }));
  let truckMoved = true;
  try {
    await page.waitForFunction(() => window.__wegwijs.G.truck.speed > 10, null, { timeout: 2500 });
  } catch {
    truckMoved = false;
  }
  const speed = await page.evaluate(() => window.__wegwijs.G.truck.speed);
  await page.evaluate(() => window.__setPad({ hold: [] }));
  check('truck-throttle', truckMoved, `speed=${speed.toFixed(1)}`);
  await screenshot('handheld-driving');

  check('console-clean', errors.length === 0, errors.slice(0, 3).join('; '));
} catch (error) {
  failures.push(`exception: ${error.message}`);
} finally {
  await browser.close();
}

const passed = Object.values(checks).filter(Boolean).length;
const total = Object.keys(checks).length;
console.log(`handheld smoke: ${passed}/${total} checks${failures.length ? ' — FAIL' : ' — OK'}`);
if (failures.length) {
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
