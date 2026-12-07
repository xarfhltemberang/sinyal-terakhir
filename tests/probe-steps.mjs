// Quick probe: play steps 1-5 with real clicks, print state after each.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/goals/new-office-with-pm-and-frontend-friends/hidden_files/instant-noodles-render/node_modules/playwright/index.js');
import { HOTSPOTS } from '../game/src/config.js';
import { SOLUTION } from '../game/src/shots.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => console.log('CONSOLE', m.type(), m.text()));
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('http://localhost:8080/', { waitUntil: 'load' });
await sleep(600);
const state = () => page.evaluate(() => {
  const s = window.__sinyal.world.state;
  return { scene: s.scene, inv: [...s.inventory], flags: { ...s.flags }, msg: s.message.text, selected: s.selectedItem };
});
await page.mouse.click(640, 360);
await sleep(400);
console.log('after start:', JSON.stringify(await state()));
for (let i = 0; i < 5; i += 1) {
  const [hotspot, item] = SOLUTION[i];
  const st0 = await state();
  if (item !== null) {
    const idx = st0.inv.indexOf(item);
    console.log(`step ${i + 1}: select ${item} at slot ${idx}`);
    await page.mouse.click(460 + idx * 120, 670);
    await sleep(250);
  }
  const spot = HOTSPOTS[`scene${st0.scene}`].find((s) => s.id === hotspot);
  console.log(`step ${i + 1}: click ${hotspot} at ${spot.x + spot.w / 2},${spot.y + spot.h / 2} scene ${st0.scene}`);
  await page.mouse.click(spot.x + spot.w / 2, spot.y + spot.h / 2);
  await sleep(400);
  console.log(`step ${i + 1} result:`, JSON.stringify(await state()));
}
await browser.close();
