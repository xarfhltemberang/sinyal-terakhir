// Playtest headless Sinyal Terakhir — the real game logic (game/src/world.js),
// not a model of it. Runs the locked fourteen-step solution, the five priority
// playable test cases, the battery respawn loop and the checkpoint system.
// Usage: node tests/playtest-headless.js
// Exit 0 when every assert passes, 1 when any fails.
import { createWorld } from '../game/src/world.js';
import { loadCheckpoint, saveCheckpoint, transitionSegment } from '../game/src/save.js';
import { SOLUTION, playSolution } from '../game/src/shots.js';
import { BATTERY, SEGMENTS } from '../game/src/config.js';

const log = [];
let failures = 0;
function check(ok, label, detail) {
  log.push(`${ok ? 'LOLOS' : 'GAGAL'} ${label}${detail !== undefined ? `: ${detail}` : ''}`);
  if (!ok) failures += 1;
  return ok;
}
function eq(actual, expected, label) {
  return check(JSON.stringify(actual) === JSON.stringify(expected), label, `aktual ${JSON.stringify(actual)}, harap ${JSON.stringify(expected)}`);
}
function wibIso(date) {
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().replace('Z', '+07:00');
}
function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}
const storage = fakeStorage();
const startedAt = new Date();

// ---- Kasus 1: jalur utama utuh, 14 langkah, format log 5 field ----
const world = createWorld(() => 0.5);
let now = 0;
const stepResults = [];
for (let i = 0; i < SOLUTION.length; i += 1) {
  const [hotspot, item] = SOLUTION[i];
  now += 0.5;
  if (item !== null) world.selectItem(item, now);
  const result = world.click(hotspot, now, storage);
  stepResults.push(result.ok);
  world.tick(0.1, storage);
  if (i === 2) eq(world.state.inventory, ['kunci', 'obeng'], 'Kasus 1 langkah 3: inventory 2 item');
  if (i === 5) eq(world.state.inventory, ['kunci', 'obeng', 'baterai'], 'Kasus 1 langkah 6: inventory 3 item');
  if (i === 6) eq(world.state.inventory, ['kunci', 'obeng', 'baterai', 'kabel'], 'Kasus 1 langkah 7: inventory 4 item');
  if (i === 9) eq(world.state.inventory, ['kunci', 'obeng', 'kabel'], 'Kasus 1 langkah 10: inventory 3 item (baterai terpasang)');
  if (i === 10) eq(world.state.inventory, ['kunci', 'obeng'], 'Kasus 1 langkah 11: inventory 2 item (kabel tersambung)');
}
const pathIntact = stepResults.every(Boolean);
check(pathIntact, 'Kasus 1: jalur utama utuh (14/14 langkah ok)', `${stepResults.filter(Boolean).length}/14`);
eq(Object.values(world.state.flags).every(Boolean), true, 'Kasus 1: semua 8 flag true di akhir');
eq(world.state.victory, true, 'Kasus 1: VICTORY tampil di langkah 14');
eq(world.state.segmentId, SEGMENTS.radio, 'Kasus 1: id akhir seg-000123 cocok');
eq(world.state.dial, '121.5', 'Kasus 1: dial 121.5 MHz');
const finishedAt = new Date();
log.push(`Kasus 1 log: jalur utama utuh=${pathIntact}; mulai ${wibIso(startedAt)}; selesai ${wibIso(finishedAt)}; durasi diam ${world.state.idleSeconds.toFixed(2)} detik; id akhir ${world.state.segmentId} cocok`);

// Uji negatif: klik ulang tidak mengubah state.
const before = JSON.stringify({ inv: world.state.inventory, flags: world.state.flags, victory: world.state.victory });
world.click('key', now, storage);
world.click('drawer', now, storage);
world.click('panel', now, storage);
world.click('send', now, storage);
const after = JSON.stringify({ inv: world.state.inventory, flags: world.state.flags, victory: world.state.victory });
eq(after, before, 'Klik ulang: state tidak berubah');

// ---- Kasus 2: pindah ke segmen yang salah harus gagal ----
{
  const s2 = fakeStorage();
  const w2 = createWorld(() => 0.5);
  // State masih di segmen 121, coba lompat ke segmen 123.
  const jumped = transitionSegment(s2, SEGMENTS.radio, w2.state);
  check(jumped === false, 'Kasus 2: lompat ke segmen 123 dari segmen 121 ditolak');
  check(s2.getItem('sinyal-terakhir.commit') === null, 'Kasus 2: tidak ada commit tertulis oleh lompatan gagal');
  // Urutan benar: 121 dulu, baru 122, baru 123.
  const ok121 = transitionSegment(s2, SEGMENTS.control, w2.state);
  w2.state.segmentId = SEGMENTS.warehouse;
  const ok122 = transitionSegment(s2, SEGMENTS.warehouse, w2.state);
  w2.state.segmentId = SEGMENTS.radio;
  const ok123 = transitionSegment(s2, SEGMENTS.radio, w2.state);
  check(ok121 && ok122 && ok123, 'Kasus 2: transisi berurutan 121-122-123 diterima');
  const again = transitionSegment(s2, SEGMENTS.radio, w2.state);
  check(again === false, 'Kasus 2: transisi yang sama kedua kalinya ditolak (tepat-sekali)');
}

// ---- Kasus 3: hash + segment id, checkpoint basi ditolak ----
{
  const s3 = fakeStorage();
  const w3 = createWorld(() => 0.5);
  playSolution(w3, 3, s3, 0);
  const saved = saveCheckpoint(s3, w3.serializable());
  check(saved.ok, 'Kasus 3: checkpoint segmen 121 tersimpan');
  // Temp sisa dari crash: diabaikan dan dihapus saat startup.
  s3.setItem('sinyal-terakhir.save.tmp', 'sampah-crash');
  const loaded1 = loadCheckpoint(s3);
  check(loaded1.status === 'restored' && loaded1.source === 'slot', 'Kasus 3: temp sisa diabaikan, slot valid dipulihkan');
  check(s3.getItem('sinyal-terakhir.save.tmp') === null, 'Kasus 3: temp sisa dihapus saat startup');
  // Slot dirusak: pulihkan dari snapshot.
  const slot = s3.getItem('sinyal-terakhir.save');
  s3.setItem('sinyal-terakhir.save', `${slot.slice(0, 20)}RUSAK${slot.slice(26)}`);
  const loaded2 = loadCheckpoint(s3);
  check(loaded2.status === 'restored' && loaded2.source === 'snapshot', 'Kasus 3: slot rusak, checkpoint snapshot dipulihkan');
  // Snapshot basi (segmen lama) + slot rusak: tahan total.
  const snap = JSON.parse(s3.getItem('sinyal-terakhir.snapshot'));
  snap.segmentId = 'seg-000999';
  s3.setItem('sinyal-terakhir.snapshot', JSON.stringify(snap));
  const loaded3 = loadCheckpoint(s3);
  check(loaded3.status === 'held', 'Kasus 3: snapshot basi ditolak, load ditahan total');
  // Commit hilang: fresh, bukan pulih diam-diam.
  const s3b = fakeStorage();
  const loaded4 = loadCheckpoint(s3b);
  check(loaded4.status === 'fresh', 'Kasus 3: tanpa commit record, mulai fresh');
}

// ---- Kasus 4: batas soft-lock 30 detik tanpa respons input ----
{
  const w4 = createWorld(() => 0.5);
  const s4 = fakeStorage();
  // 30 detik diam di tengah permainan: game harus tetap merespons klik berikut.
  for (let t = 0; t < 30; t += 1) w4.tick(1, s4);
  const t0 = Date.now();
  const r = w4.click('key', 30, s4);
  const tookMs = Date.now() - t0;
  check(r.ok && tookMs < 30000, 'Kasus 4: klik sesudah 30 detik diam dijawab', `${tookMs} ms`);
  // Radio nyala lalu 30 detik diam: baterai menguras 1 bar, bukan soft-lock.
  const w4b = createWorld(() => 0.5);
  playSolution(w4b, 12, s4, 30);
  const barsBefore = w4b.state.batteryBars;
  for (let t = 0; t < 30; t += 1) w4b.tick(1, s4);
  const r2 = w4b.click('dial', 60, s4);
  check(r2.ok, 'Kasus 4: klik sesudah 30 detik diam saat radio nyala dijawab');
  check(w4b.state.batteryBars === barsBefore - 1, 'Kasus 4: baterai menguras 1 bar selama 30 detik diam', `${barsBefore} ke ${w4b.state.batteryBars}`);
}

// ---- Kasus 5: enam jalur gagal, satu per satu ----
{
  const cases = [
    ['drawer tanpa kunci', (w) => w.click('drawer', 0, null), (w) => w.state.flags.drawerUnlocked === false],
    ['obeng tanpa laci terbuka', (w) => w.click('screwdriver', 0, null), (w) => !w.state.inventory.includes('obeng')],
    ['panel tanpa obeng', (w) => { w.click('toWarehouse', 0, null); return w.click('panel', 0, null); }, (w) => w.state.flags.panelOpen === false],
    ['baterai tanpa panel terbuka', (w) => { w.click('toWarehouse', 0, null); return w.click('battery', 0, null); }, (w) => !w.state.inventory.includes('baterai')],
    ['power tanpa baterai/kabel', (w) => { w.click('toRadio', 0, null); return w.click('power', 0, null); }, (w) => w.state.flags.radioOn === false],
    ['frekuensi tanpa catatan/radio', (w) => { w.click('toRadio', 0, null); return w.click('dial', 0, null); }, (w) => w.state.flags.frequencySet === false],
  ];
  for (const [label, act, unchanged] of cases) {
    const w = createWorld(() => 0.5);
    const snapBefore = JSON.stringify({ inv: w.state.inventory, flags: w.state.flags });
    const result = act(w);
    const snapAfter = JSON.stringify({ inv: w.state.inventory, flags: w.state.flags });
    check(result.ok === false, `Kasus 5: ${label} ditolak`);
    check(result.message !== undefined && result.message.length > 0, `Kasus 5: ${label} ditolak dengan pesan jelas`);
    check(snapBefore === snapAfter && unchanged(w), `Kasus 5: ${label} tidak mengubah state`);
  }
}

// ---- Loop reset baterai: habis, hilang, baru di laci, laci terkunci lagi ----
{
  const w5 = createWorld(() => 0.5);
  const s5 = fakeStorage();
  playSolution(w5, 13, s5, 0);
  eq(w5.state.dial, '121.5', 'Reset baterai: dial 121.5 sebelum radio menguras');
  eq(w5.state.batteryBars, BATTERY.bars, 'Reset baterai: 3 bar saat radio nyala');
  // Kuras sampai habis: 3 bar x 25 detik.
  let spentEvent = 0;
  for (let t = 0; t < BATTERY.bars * BATTERY.drainSeconds + 1; t += 1) spentEvent |= w5.tick(1, s5);
  check((spentEvent & 32) !== 0, 'Reset baterai: event baterai habis jalan');
  eq(w5.state.flags.batteryInstalled, false, 'Reset baterai: baterai habis hilang dari slot');
  eq(w5.state.flags.radioOn, false, 'Reset baterai: radio mati');
  eq(w5.state.flags.drawerUnlocked, false, 'Reset baterai: laci terkunci lagi');
  eq(w5.state.drawerHoldsBattery, true, 'Reset baterai: baterai baru ada di laci');
  eq(w5.state.dial, '121.5', 'Reset baterai: dial tetap di angka terakhir');
  check(!w5.state.inventory.includes('baterai'), 'Reset baterai: tidak ada duplikasi baterai');
  // Pulihkan: buka laci pakai kunci, ambil baterai baru, pasang, nyalakan, set, kirim.
  const r1 = w5.click('toDrawer', 100, s5);
  const r2 = w5.click('drawer', 100, s5);
  const r3 = w5.click('drawerBattery', 100, s5);
  check(r1.ok && r2.ok && r3.ok, 'Reset baterai: kunci membuka laci, baterai baru diambil');
  check(w5.state.inventory.filter((i) => i === 'baterai').length === 1, 'Reset baterai: tepat satu baterai di inventory');
  w5.click('toRadio', 100, s5);
  w5.click('batterySlot', 100, s5);
  w5.click('power', 100, s5);
  const rDial = w5.click('dial', 100, s5);
  check(rDial.ok && w5.state.dial === '121.5', 'Reset baterai: dial 121.5 langsung bisa diset lagi');
  const rSend = w5.click('send', 100, s5);
  check(rSend.ok && w5.state.victory, 'Reset baterai: sinyal tetap bisa dikirim, VICTORY tercapai');
}

// ---- Save/load round-trip ----
{
  const s6 = fakeStorage();
  const w6 = createWorld(() => 0.5);
  playSolution(w6, 8, s6, 0);
  const saved = w6.save(s6);
  check(saved.ok, 'Save/load: checkpoint tersimpan');
  const w6b = createWorld(() => 0.5);
  const loaded = w6b.load(s6);
  check(loaded.status === 'restored', 'Save/load: checkpoint dipulihkan');
  eq(w6b.state.inventory, w6.state.inventory, 'Save/load: inventory sama');
  eq(w6b.state.flags, w6.state.flags, 'Save/load: flags sama');
}

console.log(log.join('\n'));
console.log(failures === 0 ? 'HASIL: SEMUA ASSERT LOLOS' : `HASIL: ${failures} ASSERT GAGAL`);
process.exit(failures === 0 ? 0 : 1);
