// Sinyal Terakhir: the game's rules and state, with no drawing and no browser in
// it. Three scenes, an inventory, eight flags, a guard on every step of the
// fourteen-step solution, a draining battery with a respawn loop, a frequency
// dial that keeps its last number, and the checkpoint system from save.js.
// click() takes a hotspot id and returns what happened, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, and the module imports cleanly in Node for the
// headless playtest.
import { BATTERY, DENY_SECONDS, EMERGENCY_FREQ, OLD_FREQ, SEGMENTS } from './config.js';
import { loadCheckpoint, saveCheckpoint, transitionSegment } from './save.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_UNLOCK = 2;
export const EVENT_DENY = 4;
export const EVENT_POWER = 8;
export const EVENT_VICTORY = 16;
export const EVENT_BATTERY_SPENT = 32;

export const ITEM_KEY = 'kunci';
export const ITEM_SCREWDRIVER = 'obeng';
export const ITEM_BATTERY = 'baterai';
export const ITEM_CABLE = 'kabel';

const DIALOGUE = {
  intro: 'Storm night. The transmitter is dead, and the town is cut off. Fix the radio, send the signal.',
  needKey: 'The drawer is locked. The key is on the desk, right there.',
  drawerOpen: 'The drawer slides open. A screwdriver, still warm from the last repair.',
  needScrewdriver: 'The panel is screwed shut. I need a screwdriver.',
  panelOpen: 'Panel open. A battery, a cable, and a torn note behind the radio.',
  noteRead: 'The note reads: "Emergency frequency 121.5 MHz. Say it twice, then send."',
  batterySlot: 'The battery clicks into the slot.',
  cablePort: 'The cable seats home with a soft click.',
  powerOn: 'The radio hums alive. The dial glows.',
  freqSet: 'Dial set to 121.5 MHz. The needle holds steady.',
  victory: 'Signal sent. Somewhere out there, someone is listening.',
  denyDrawer: 'Locked. I need the drawer key first.',
  denyObeng: 'The drawer is still shut. Open it first.',
  denyPanel: 'Screwed shut tight. A screwdriver would do it.',
  denyBattery: 'The panel is closed. I cannot reach the battery.',
  denyCable: 'The panel is closed. I cannot reach the cable.',
  denyNote: 'Something is tucked behind the radio, but the panel hides it.',
  denySlot: 'The slot is empty. I need a battery.',
  denyPort: 'The port is empty. I need a cable.',
  denyPowerBattery: 'Nothing. The radio needs a battery first.',
  denyPowerCable: 'Nothing. The radio needs its cable first.',
  denyFreqOff: 'The dial is dead. Power the radio first.',
  denyFreqNote: 'Which frequency? I need the number from the note.',
  denySend: 'The send button is dark. Set the frequency first.',
  batterySpent: 'The battery is spent. A fresh one is back in the drawer, and the drawer locked itself again.',
  wrongItem: 'That does not fit here.',
  alreadyDone: 'Already done.',
};

export function npcLine(state) {
  if (state.flags.signalSent) return 'Sari: "It worked. The whole town heard us."';
  if (state.flags.radioOn) return 'Sari: "It is alive! Set the frequency from the note, quick."';
  if (state.flags.panelOpen) return 'Sari: "You found the note? Read it out loud."';
  if (state.flags.drawerUnlocked) return 'Sari: "Screwdriver! The panel in the warehouse is next."';
  return 'Sari: "The drawer has been stuck since yesterday. The key is on the desk."';
}

export function createWorld(random) {
  const state = {
    scene: 1,
    segmentId: SEGMENTS.control,
    inventory: [],
    flags: {
      drawerUnlocked: false, panelOpen: false, batteryInstalled: false,
      cableConnected: false, radioOn: false, noteRead: false,
      frequencySet: false, signalSent: false,
    },
    victory: false,
    batteryBars: BATTERY.bars,
    batteryTimer: 0,
    batteryLow: false,
    drawerHoldsBattery: false,
    panelBatteryTaken: false,
    panelCableTaken: false,
    dial: OLD_FREQ,
    selected: null,
    message: { text: DIALOGUE.intro, kind: 'info', until: 0 },
    elapsed: 0,
    idleSeconds: 0,
    lastInputAt: 0,
    transitionsFired: [],
  };

  function say(text, kind, now) {
    state.message = { text, kind: kind ?? 'info', until: (now ?? state.elapsed) + DENY_SECONDS };
  }
  function has(item) {
    return state.inventory.includes(item);
  }
  function take(item) {
    if (!has(item)) state.inventory.push(item);
  }
  function remove(item) {
    const at = state.inventory.indexOf(item);
    if (at !== -1) state.inventory.splice(at, 1);
  }

  /** The hotspots the player can see and click in the current scene. */
  function visibleHotspots() {
    if (state.scene === 1) {
      const list = ['drawer', 'radio', 'npc', 'toWarehouse', 'toRadio'];
      if (!has(ITEM_KEY)) list.unshift('key');
      if (state.flags.drawerUnlocked && !has(ITEM_SCREWDRIVER)) list.push('screwdriver');
      if (state.flags.drawerUnlocked && state.drawerHoldsBattery && !has(ITEM_BATTERY) && !state.flags.batteryInstalled) list.push('drawerBattery');
      return list;
    }
    if (state.scene === 2) {
      const list = ['panel', 'toControl'];
      if (state.flags.panelOpen) {
        if (!state.panelBatteryTaken) list.push('battery');
        if (!state.panelCableTaken) list.push('cable');
        list.push('note');
      }
      return list;
    }
    return ['batterySlot', 'cablePort', 'power', 'dial', 'send', 'npc', 'toWarehouse', 'toDrawer'];
  }

  function deny(text, now) {
    say(text, 'deny', now);
    return { ok: false, events: EVENT_DENY, message: text };
  }
  function done(text, events, now) {
    say(text, 'info', now);
    return { ok: true, events, message: text };
  }

  function finishSegment(storage, segmentId) {
    if (storage) transitionSegment(storage, segmentId, serializable());
  }
  function serializable() {
    return {
      scene: state.scene,
      segmentId: state.segmentId,
      inventory: [...state.inventory],
      flags: { ...state.flags },
      victory: state.victory,
      batteryBars: state.batteryBars,
      drawerHoldsBattery: state.drawerHoldsBattery,
      panelBatteryTaken: state.panelBatteryTaken,
      panelCableTaken: state.panelCableTaken,
      dial: state.dial,
    };
  }

  /**
   * One click on a hotspot. `now` is the game's clock in seconds. Returns
   * { ok, events, message }: ok false means the guard refused the action and
   * nothing changed; every refusal still shows a clear message.
   */
  function click(id, now, storage) {
    state.lastInputAt = now ?? state.elapsed;
    const selected = state.selected;
    const useItem = (item) => selected === item;

    if (id === 'key') {
      if (has(ITEM_KEY)) return deny(DIALOGUE.alreadyDone, now);
      take(ITEM_KEY);
      return done('Picked up the drawer key.', EVENT_PICKUP, now);
    }
    if (id === 'drawer') {
      if (state.flags.drawerUnlocked) return deny(DIALOGUE.alreadyDone, now);
      if (!has(ITEM_KEY)) return deny(DIALOGUE.denyDrawer, now);
      if (selected !== null && selected !== ITEM_KEY) return deny(DIALOGUE.wrongItem, now);
      state.flags.drawerUnlocked = true;
      state.selected = null;
      return done(DIALOGUE.drawerOpen, EVENT_UNLOCK, now);
    }
    if (id === 'screwdriver') {
      if (!state.flags.drawerUnlocked) return deny(DIALOGUE.denyObeng, now);
      if (has(ITEM_SCREWDRIVER)) return deny(DIALOGUE.alreadyDone, now);
      take(ITEM_SCREWDRIVER);
      finishSegment(storage, SEGMENTS.control);
      return done('Picked up the screwdriver.', EVENT_PICKUP, now);
    }
    if (id === 'drawerBattery') {
      if (!state.flags.drawerUnlocked) return deny(DIALOGUE.denyObeng, now);
      if (!state.drawerHoldsBattery) return deny(DIALOGUE.alreadyDone, now);
      if (has(ITEM_BATTERY) || state.flags.batteryInstalled) return deny(DIALOGUE.alreadyDone, now);
      take(ITEM_BATTERY);
      state.drawerHoldsBattery = false;
      return done('Picked up a fresh battery.', EVENT_PICKUP, now);
    }
    if (id === 'toRadio') {
      state.scene = 3;
      state.segmentId = SEGMENTS.radio;
      state.selected = null;
      say('At the radio bench. The transmitter waits.', 'info', now);
      return { ok: true, events: EVENT_NONE, message: state.message.text };
    }
    if (id === 'toDrawer') {
      state.scene = 1;
      state.segmentId = SEGMENTS.control;
      state.selected = null;
      say('Back at the desk.', 'info', now);
      return { ok: true, events: EVENT_NONE, message: state.message.text };
    }
    if (id === 'panel') {
      if (state.flags.panelOpen) return deny(DIALOGUE.alreadyDone, now);
      if (!has(ITEM_SCREWDRIVER)) return deny(DIALOGUE.denyPanel, now);
      if (selected !== null && selected !== ITEM_SCREWDRIVER) return deny(DIALOGUE.wrongItem, now);
      state.flags.panelOpen = true;
      state.selected = null;
      return done(DIALOGUE.panelOpen, EVENT_UNLOCK, now);
    }
    if (id === 'note') {
      if (!state.flags.panelOpen) return deny(DIALOGUE.denyNote, now);
      if (state.flags.noteRead) return deny(DIALOGUE.alreadyDone, now);
      state.flags.noteRead = true;
      finishSegment(storage, SEGMENTS.warehouse);
      return done(DIALOGUE.noteRead, EVENT_PICKUP, now);
    }
    if (id === 'battery') {
      if (!state.flags.panelOpen) return deny(DIALOGUE.denyBattery, now);
      if (state.panelBatteryTaken || has(ITEM_BATTERY) || state.flags.batteryInstalled) return deny(DIALOGUE.alreadyDone, now);
      take(ITEM_BATTERY);
      state.panelBatteryTaken = true;
      return done('Picked up the battery.', EVENT_PICKUP, now);
    }
    if (id === 'cable') {
      if (!state.flags.panelOpen) return deny(DIALOGUE.denyCable, now);
      if (state.panelCableTaken || has(ITEM_CABLE) || state.flags.cableConnected) return deny(DIALOGUE.alreadyDone, now);
      take(ITEM_CABLE);
      state.panelCableTaken = true;
      return done('Picked up the cable.', EVENT_PICKUP, now);
    }
    if (id === 'batterySlot') {
      if (state.flags.batteryInstalled) return deny(DIALOGUE.alreadyDone, now);
      if (!has(ITEM_BATTERY)) return deny(DIALOGUE.denySlot, now);
      if (selected !== null && selected !== ITEM_BATTERY) return deny(DIALOGUE.wrongItem, now);
      remove(ITEM_BATTERY);
      state.flags.batteryInstalled = true;
      state.batteryBars = BATTERY.bars;
      state.batteryTimer = 0;
      state.batteryLow = false;
      state.selected = null;
      return done(DIALOGUE.batterySlot, EVENT_PICKUP, now);
    }
    if (id === 'cablePort') {
      if (state.flags.cableConnected) return deny(DIALOGUE.alreadyDone, now);
      if (!has(ITEM_CABLE)) return deny(DIALOGUE.denyPort, now);
      if (selected !== null && selected !== ITEM_CABLE) return deny(DIALOGUE.wrongItem, now);
      remove(ITEM_CABLE);
      state.flags.cableConnected = true;
      state.selected = null;
      return done(DIALOGUE.cablePort, EVENT_PICKUP, now);
    }
    if (id === 'power') {
      if (state.flags.radioOn) return deny(DIALOGUE.alreadyDone, now);
      if (!state.flags.batteryInstalled) return deny(DIALOGUE.denyPowerBattery, now);
      if (!state.flags.cableConnected) return deny(DIALOGUE.denyPowerCable, now);
      state.flags.radioOn = true;
      state.batteryTimer = 0;
      return done(DIALOGUE.powerOn, EVENT_POWER, now);
    }
    if (id === 'dial') {
      if (!state.flags.radioOn) return deny(DIALOGUE.denyFreqOff, now);
      if (!state.flags.noteRead) return deny(DIALOGUE.denyFreqNote, now);
      if (state.flags.frequencySet) return deny(DIALOGUE.alreadyDone, now);
      state.dial = EMERGENCY_FREQ;
      state.flags.frequencySet = true;
      return done(DIALOGUE.freqSet, EVENT_PICKUP, now);
    }
    if (id === 'send') {
      if (state.flags.signalSent) return deny(DIALOGUE.alreadyDone, now);
      if (!state.flags.frequencySet) return deny(DIALOGUE.denySend, now);
      state.flags.signalSent = true;
      state.victory = true;
      finishSegment(storage, SEGMENTS.radio);
      return done(DIALOGUE.victory, EVENT_VICTORY, now);
    }
    if (id === 'npc') {
      say(npcLine(state), 'npc', now);
      return { ok: true, events: EVENT_NONE, message: state.message.text };
    }
    if (id === 'radio') {
      if (state.scene === 1) {
        say('The radio is dead. It needs a battery and a cable, both in the warehouse.', 'hint', now);
        return { ok: true, events: EVENT_NONE, message: state.message.text };
      }
      return deny(DIALOGUE.alreadyDone, now);
    }
    if (id === 'toWarehouse') {
      state.scene = 2;
      state.segmentId = SEGMENTS.warehouse;
      state.selected = null;
      say('The warehouse smells of dust and old solder.', 'info', now);
      return { ok: true, events: EVENT_NONE, message: state.message.text };
    }
    if (id === 'toControl') {
      state.scene = 3;
      state.segmentId = SEGMENTS.radio;
      state.selected = null;
      say('Back in the control room. The radio waits.', 'info', now);
      return { ok: true, events: EVENT_NONE, message: state.message.text };
    }
    return deny('Nothing there.', now);
  }

  /** Click an inventory item to select it (click again to put it back). */
  function selectItem(item, now) {
    state.lastInputAt = now ?? state.elapsed;
    state.selected = state.selected === item ? null : item;
    return state.selected;
  }

  /** One fixed step. Drains the battery while the radio is on. */
  function tick(dt, storage) {
    state.elapsed += dt;
    if (state.elapsed - state.lastInputAt > 1) state.idleSeconds += dt;
    if (state.flags.radioOn && !state.victory) {
      state.batteryTimer += dt;
      if (state.batteryTimer >= BATTERY.drainSeconds) {
        state.batteryTimer = 0;
        state.batteryBars -= 1;
        if (state.batteryBars <= BATTERY.lowBars) state.batteryLow = true;
        if (state.batteryBars <= 0) {
          // Spent battery: it vanishes, the radio dies, the drawer locks again
          // and a fresh battery respawns inside it. The dial keeps its number.
          state.flags.batteryInstalled = false;
          state.flags.radioOn = false;
          state.flags.frequencySet = false;
          state.flags.drawerUnlocked = false;
          state.drawerHoldsBattery = true;
          state.batteryBars = BATTERY.bars;
          state.batteryLow = false;
          say(DIALOGUE.batterySpent, 'deny', state.elapsed);
          return EVENT_BATTERY_SPENT;
        }
      }
    }
    return EVENT_NONE;
  }

  function reset() {
    state.scene = 1;
    state.segmentId = SEGMENTS.control;
    state.inventory = [];
    state.flags = {
      drawerUnlocked: false, panelOpen: false, batteryInstalled: false,
      cableConnected: false, radioOn: false, noteRead: false,
      frequencySet: false, signalSent: false,
    };
    state.victory = false;
    state.batteryBars = BATTERY.bars;
    state.batteryTimer = 0;
    state.batteryLow = false;
    state.drawerHoldsBattery = false;
    state.panelBatteryTaken = false;
    state.panelCableTaken = false;
    state.dial = OLD_FREQ;
    state.selected = null;
    state.elapsed = 0;
    state.idleSeconds = 0;
    state.lastInputAt = 0;
    state.transitionsFired = [];
    say(DIALOGUE.intro, 'info', 0);
  }

  function save(storage) {
    return saveCheckpoint(storage, serializable());
  }
  function load(storage) {
    const result = loadCheckpoint(storage);
    if (result.status !== 'restored') return result;
    const saved = result.state;
    state.scene = saved.scene;
    state.segmentId = saved.segmentId;
    state.inventory = [...saved.inventory];
    state.flags = { ...saved.flags };
    state.victory = saved.victory;
    state.batteryBars = saved.batteryBars;
    state.drawerHoldsBattery = saved.drawerHoldsBattery === true;
    state.panelBatteryTaken = saved.panelBatteryTaken === true;
    state.panelCableTaken = saved.panelCableTaken === true;
    state.dial = saved.dial;
    state.batteryTimer = 0;
    state.batteryLow = state.batteryBars <= BATTERY.lowBars;
    return result;
  }

  return { state, click, selectItem, tick, reset, save, load, visibleHotspots, serializable };
}
