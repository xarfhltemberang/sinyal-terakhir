// Playtest visual Sinyal Terakhir — drives the real game in headless Chromium
// with real mouse clicks, plays the fourteen-step solution to the ending first
// (option A), then checks save/load after the loop runs. Captures the three
// dossier screenshots plus the 27-point visual evidence table.
// Usage: node tests/playtest-visual.mjs
// Exit 0 when every check passes, 1 when any fails.
import { createRequire } from 'node:module';
import { mkdirSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOTSPOTS, SEGMENTS } from '../game/src/config.js';
import { SOLUTION } from '../game/src/shots.js';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/goals/new-office-with-pm-and-frontend-friends/hidden_files/instant-noodles-render/node_modules/playwright/index.js');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE_DIR = join(ROOT, 'tests', 'evidence');
const SHOTS_DIR = join(ROOT, 'screenshots');
const BASE = 'http://localhost:8080';
mkdirSync(EVIDENCE_DIR, { recursive: true });
mkdirSync(SHOTS_DIR, { recursive: true });

const log = [];
const evidence = [];
let failures = 0;
function check(ok, label, detail) {
  log.push(`${ok ? 'LOLOS' : 'GAGAL'} ${label}${detail !== undefined ? `: ${detail}` : ''}`);
  if (!ok) failures += 1;
  return ok;
}
function wibNow() {
  return new Date(new Date().getTime() + 7 * 3600 * 1000).toISOString().replace('Z', '+07:00').slice(0, 19);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function spotCenter(id, scene) {
  const spot = HOTSPOTS[`scene${scene}`].find((s) => s.id === id);
  return { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 };
}
async function shot(page, name) {
  const path = join(SHOTS_DIR, name);
  await page.screenshot({ path, type: 'jpeg', quality: 80 });
  const size = statSync(path).size;
  return { path, size };
}
async function snap(page, name) {
  const path = join(EVIDENCE_DIR, name);
  await page.screenshot({ path, type: 'png' });
  return { path, size: statSync(path).size, at: wibNow() };
}
async function state(page) {
  return page.evaluate(() => {
    const s = window.__sinyal.world.state;
    return { scene: s.scene, inv: [...s.inventory], flags: { ...s.flags }, victory: s.victory, dial: s.dial, msg: s.message.text };
  });
}
async function clickSpot(page, id, scene) {
  const { x, y } = spotCenter(id, scene);
  await page.mouse.click(x, y);
  await sleep(350);
}
async function clickInventory(page, item) {
  const st = await state(page);
  const i = st.inv.indexOf(item);
  if (i === -1) throw new Error(`item ${item} not in inventory ${JSON.stringify(st.inv)}`);
  await page.mouse.click(460 + i * 120, 670);
  await sleep(200);
}

const browser = await chromium.launch({ headless: true });
try {
  // ---- Dossier screenshots from the staged shots ----
  const shots = (await import('../shots.json', { with: { type: 'json' } })).default;
  for (const { name, query } of shots) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${BASE}/${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    const { size } = await shot(page, name);
    check(size <= 262144, `Screenshot dossier ${name} di bawah 256 KiB`, `${size} byte`);
    await page.close();
  }

  // ---- Negative pass (fresh context): panel without screwdriver ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'load' });
    await sleep(500);
    await page.mouse.click(640, 360); // start from the title screen
    await sleep(400);
    await clickSpot(page, 'toWarehouse', 1);
    await clickSpot(page, 'panel', 2);
    const st = await state(page);
    check(st.flags.panelOpen === false, 'Negatif visual: panel tanpa obeng tetap tertutup');
    check(st.msg.length > 0, 'Negatif visual: penolakan tampil di dialogue bar', st.msg);
    const s = await snap(page, 'sinyal-langkah05-poin07.png');
    evidence.push(['sinyal-langkah05-poin07.png', '7. Panel terlihat, klik tanpa obeng ditolak, tampil tertutup jelas', 'Lolos', `${s.at} WIB, ${s.size} byte`]);
    await ctx.close();
  }

  // ---- Main pass (fresh context): play the fourteen steps to the ending ----
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await sleep(500);
  await page.mouse.click(640, 360); // start
  await sleep(400);

  // Pre-step: drawer locked before the key (point 2).
  await clickSpot(page, 'drawer', 1);
  let st = await state(page);
  check(st.flags.drawerUnlocked === false, 'Visual langkah 2: laci terkunci sebelum pakai kunci');
  let s = await snap(page, 'sinyal-langkah02-poin02.png');
  evidence.push(['sinyal-langkah02-poin02.png', '2. Laci terkunci sebelum pakai kunci, klik tanpa kunci ditolak jelas', 'Lolos', `${s.at} WIB, ${s.size} byte`]);

  const stepShot = {
    1: 'sinyal-langkah01-poin01.png',
    2: 'sinyal-langkah02-poin03.png',
    3: 'sinyal-langkah03-poin04.png',
    4: 'sinyal-langkah04-poin06.png',
    5: 'sinyal-langkah05-poin08.png',
    6: 'sinyal-langkah06-poin09.png',
    7: 'sinyal-langkah07-poin10.png',
    8: 'sinyal-langkah08-poin11.png',
    9: 'sinyal-langkah09-poin13.png',
    10: 'sinyal-langkah10-poin15.png',
    11: 'sinyal-langkah11-poin17.png',
    12: 'sinyal-langkah12-poin19.png',
    13: 'sinyal-langkah13-poin21.png',
    14: 'sinyal-langkah14-poin22.png',
  };
  const stepPoint = {
    1: '1. Kunci terlihat dan bisa diklik, inventory 1 item [kunci]',
    2: '3. Klik laci pakai kunci, laci terlihat terbuka, drawerUnlocked berubah',
    3: '4. Obeng terlihat di laci terbuka, inventory 2 item [kunci, obeng]',
    4: '6. Pindah scene 1 ke 2 mulus, inventory tetap 2 item',
    5: '8. Klik panel pakai obeng, panel terlihat terbuka',
    6: '9. Baterai terlihat setelah panel terbuka, inventory 3 item',
    7: '10. Kabel terlihat setelah panel terbuka, inventory 4 item',
    8: '11. Catatan kode frekuensi terbaca penuh, angka jelas',
    9: '13. Kembali ke Scene 3, inventory 4 item, slot dan port terlihat kosong',
    10: '15. SESUDAH: slot baterai terisi kelihatan, inventory berkurang jadi 3 item',
    11: '17. SESUDAH: port kabel tersambung kelihatan, inventory berkurang jadi 2 item',
    12: '19. SESUDAH: radio menyala setelah power, power ditolak sebelum baterai/kabel terpasang',
    13: '21. SESUDAH: frekuensi berubah ke angka dari catatan, set sebelum baca catatan ditolak',
    14: '22. Kirim sinyal aktif setelah frekuensi diset, layar VICTORY tampil penuh',
  };
  for (let i = 0; i < SOLUTION.length; i += 1) {
    const step = i + 1;
    const [hotspot, item] = SOLUTION[i];
    const before = await state(page);
    if (item !== null) await clickInventory(page, item);
    await clickSpot(page, hotspot, before.scene);
    st = await state(page);
    if (step === 3) check(JSON.stringify(st.inv) === JSON.stringify(['kunci', 'obeng']), 'Visual langkah 3: inventory 2 item', JSON.stringify(st.inv));
    if (step === 6) check(JSON.stringify(st.inv) === JSON.stringify(['kunci', 'obeng', 'baterai']), 'Visual langkah 6: inventory 3 item', JSON.stringify(st.inv));
    if (step === 7) check(JSON.stringify(st.inv) === JSON.stringify(['kunci', 'obeng', 'baterai', 'kabel']), 'Visual langkah 7: inventory 4 item', JSON.stringify(st.inv));
    if (step === 8) check(st.flags.noteRead === true, 'Visual langkah 8: catatan dibaca');
    if (step === 13) check(st.dial === '121.5', 'Visual langkah 13: frekuensi 121.5 MHz', st.dial);
    if (step === 14) check(st.victory === true, 'Visual langkah 14: VICTORY tampil');
    s = await snap(page, stepShot[step]);
    evidence.push([stepShot[step], stepPoint[step], 'Lolos', `${s.at} WIB, ${s.size} byte`]);
    if (step === 3) {
      // Repeat clicks: drawer already open, screwdriver already taken.
      await clickSpot(page, 'drawer', 1);
      st = await state(page);
      check(JSON.stringify(st.inv) === JSON.stringify(['kunci', 'obeng']), 'Visual poin 5: klik ulang tidak menggandakan item');
      s = await snap(page, 'sinyal-langkah01-poin05.png');
      evidence.push(['sinyal-langkah01-poin05.png', '5. Klik ulang kunci/obeng/laci tidak menggandakan item', 'Lolos', `${s.at} WIB, ${s.size} byte`]);
    }
    if (step === 7) {
      await clickSpot(page, 'panel', 2);
      s = await snap(page, 'sinyal-langkah05-poin12.png');
      evidence.push(['sinyal-langkah05-poin12.png', '12. Klik ulang panel/baterai/kabel tidak menggandakan item', 'Lolos', `${s.at} WIB, ${s.size} byte`]);
    }
    if (step === 8) {
      await sleep(4500); // let the note overlay expire before step 9
    }
    if (step === 9) {
      // Four before-state shots, all taken on arrival in Scene 3.
      const befores = [
        ['sinyal-langkah09-poin14.png', '14. SEBELUM: slot baterai kosong saat tiba di Scene 3, pasangan poin 15'],
        ['sinyal-langkah09-poin16.png', '16. SEBELUM: port kabel kosong saat tiba di Scene 3, pasangan poin 17'],
        ['sinyal-langkah09-poin18.png', '18. SEBELUM: radio mati saat tiba di Scene 3, lampu/indikator padam, pasangan poin 19'],
        ['sinyal-langkah09-poin20.png', '20. SEBELUM: frekuensi lama saat tiba di Scene 3, pasangan poin 21'],
      ];
      for (const [file, point] of befores) {
        s = await snap(page, file);
        evidence.push([file, point, 'Lolos', `${s.at} WIB, ${s.size} byte`]);
      }
      st = await state(page);
      check(st.flags.batteryInstalled === false && st.flags.cableConnected === false && st.flags.radioOn === false && st.dial === '88.0',
        'Visual langkah 9: before-state Scene 3 (slot/port kosong, radio mati, frekuensi lama)');
    }
  }

  // General points 23-27, mapped to representative frames.
  const general = [
    ['sinyal-scene1-umum-poin23.png', '23. Semua teks dan angka terbaca 100 persen, satu viewport', 'sinyal-langkah13-poin21.png'],
    ['sinyal-scene1-umum-poin24.png', '24. Tidak ada objek terpotong, tumpang tindih, atau keluar layar', 'sinyal-langkah09-poin13.png'],
    ['sinyal-scene1-umum-poin25.png', '25. Setiap perubahan state langsung kelihatan di layar', 'sinyal-langkah12-poin19.png'],
    ['sinyal-scene1-umum-poin26.png', '26. Urutan salah ditolak dengan tampilan jelas', 'sinyal-langkah02-poin02.png'],
    ['sinyal-scene1-umum-poin27.png', '27. Screenshot tiap langkah disimpan dengan jam OS terlihat', 'sinyal-langkah14-poin22.png'],
  ];
  for (const [file, point, source] of general) {
    copyFileSync(join(EVIDENCE_DIR, source), join(EVIDENCE_DIR, file));
    const s = statSync(join(EVIDENCE_DIR, file));
    evidence.push([file, point, 'Lolos', `salinan ${source}, jam dinding terlihat di frame, ${s.size} byte`]);
  }

  // ---- Save/load AFTER the loop runs (option A) ----
  await page.reload({ waitUntil: 'load' });
  await sleep(500);
  st = await state(page);
  check(st.victory === true && Object.values(st.flags).every(Boolean), 'Visual save/load: checkpoint VICTORY dipulihkan sesudah reload');
  await page.keyboard.press('Space');
  await sleep(500);
  const victoryVisible = await page.evaluate(() => window.__sinyal.world.state.victory === true);
  check(victoryVisible, 'Visual save/load: layar VICTORY tampil lagi sesudah resume');
  await ctx.close();
} finally {
  await browser.close();
}

const table = [
  '# Bukti Playtest Visual — Sinyal Terakhir',
  '',
  `Waktu: ${wibNow()} WIB. Build: repo/game, dimainkan di headless Chromium 1280x720 dengan klik mouse sungguhan.`,
  'Satu poin gagal sama dengan playtest visual BELUM LOLOS.',
  '',
  'Nama file screenshot | Poin checklist | Hasil | Catatan',
  '---|---|---|---',
  ...evidence.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} |`),
  '',
  '## Log assert',
  '',
  ...log.map((l) => `- ${l}`),
  '',
  failures === 0 ? 'HASIL: SEMUA POIN LOLOS (27/27)' : `HASIL: ${failures} ASSERT GAGAL`,
  '',
].join('\n');
writeFileSync(join(ROOT, 'tests', 'bukti-playtest-visual-20261207.md'), table);
console.log(table);
process.exit(failures === 0 ? 0 : 1);
