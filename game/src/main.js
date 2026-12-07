// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and victory. A click on a hotspot runs the
// world's guard for it; a click on an inventory item selects it for use.
//
// ?seed=N fixes the random seed. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';
import { stageShot } from './shots.js';
import { createTweens } from './tween.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const STEP = 1 / 60;
const NOTE_SECONDS = 4;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const tweens = createTweens();

// The harness (and the visual playtest) reads the live game through this handle.
window.__sinyal = { world, tweens };

function runShot(name) {
  const scene = stageShot(name, world, null);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { hover: null, now: world.state.elapsed, noteUntil: -1 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => renderer.view);
  let screen = SCREEN_TITLE;
  let noteUntil = -1;
  let lowBatteryBeeped = false;
  let accumulator = 0;
  let last = performance.now();
  // Scene-change fade, driven by the tween helper.
  const fadeState = { value: 0 };
  let lastScene = world.state.scene;

  // Try to resume a verified checkpoint; a held save starts fresh instead.
  let resumeNote = '';
  try {
    const loaded = world.load(window.localStorage);
    if (loaded.status === 'restored') {
      resumeNote = `Save restored from ${loaded.source}.`;
      screen = SCREEN_TITLE;
    } else if (loaded.status === 'held') {
      resumeNote = 'Save could not be verified. Starting fresh.';
      world.reset();
    }
  } catch {
    world.reset();
  }

  function announce(message) {
    status.textContent = message;
  }
  function startGame() {
    audio.unlock();
    screen = SCREEN_PLAY;
    announce(world.state.message.text);
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    for (const point of clicks) {
      audio.unlock();
      const now = world.state.elapsed;
      if (now < noteUntil) {
        noteUntil = -1;
        continue;
      }
      if (screen !== SCREEN_PLAY) {
        if (screen === SCREEN_TITLE || screen === SCREEN_VICTORY) startGame();
        continue;
      }
      const slot = input.inventorySlotAt(point);
      if (slot !== -1) {
        const item = world.state.inventory[slot];
        if (item !== undefined) {
          world.selectItem(item, now);
          audio.click();
        }
        continue;
      }
      const visible = { scene: world.state.scene, ids: world.visibleHotspots() };
      const spot = input.hotspotAt(point, visible);
      if (spot === null) continue;
      const result = world.click(spot.id, now, window.localStorage);
      if (result.ok) {
        if (result.events & 1) audio.pickup();
        else if (result.events & 2) audio.click();
        else if (result.events & 8) audio.power();
        else if (result.events & 16) audio.victory();
        else audio.click();
      } else {
        audio.deny();
      }
      if (spot.id === 'note' && result.ok) noteUntil = now + NOTE_SECONDS;
      announce(world.state.message.text);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_VICTORY)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    accumulator += Math.min((nowMs - last) / 1000, MAX_FRAME);
    last = nowMs;
    handleActions();
    handleClicks();
    input.updateHover(input.lastPoint(), { scene: world.state.scene, ids: world.visibleHotspots() });
    if (world.state.scene !== lastScene) {
      lastScene = world.state.scene;
      fadeState.value = 1;
      tweens.to(fadeState, { value: 0, duration: 0.4 });
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const beforeLow = world.state.batteryLow;
        const event = world.tick(STEP, window.localStorage);
        if (event === 32) {
          audio.lowBattery();
          lowBatteryBeeped = true;
          announce(world.state.message.text);
        } else if (world.state.batteryLow && !beforeLow && !lowBatteryBeeped) {
          audio.lowBattery();
          lowBatteryBeeped = true;
        } else if (!world.state.batteryLow) {
          lowBatteryBeeped = false;
        }
        if (world.state.victory && screen !== SCREEN_VICTORY) {
          screen = SCREEN_VICTORY;
          announce('Signal sent. Victory.');
        }
        accumulator -= STEP;
      }
      tweens.step(STEP);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {
      hover: input.hover(),
      now: world.state.elapsed,
      noteUntil,
      fade: fadeState.value,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce(resumeNote !== '' ? resumeNote : 'Sinyal Terakhir. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
