// Sinyal Terakhir: every tuning number, colour and hotspot in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The emergency frequency written on the torn note in the warehouse.
export const EMERGENCY_FREQ = '121.5';
export const OLD_FREQ = '88.0';

// Battery: three bars. While the radio is on, one bar drains every DRAIN_SECONDS.
// At zero the spent battery vanishes and a fresh one respawns in the drawer.
export const BATTERY = { bars: 3, drainSeconds: 25, lowBars: 1 };

// Segment ids for the checkpoint log. The last one is the id case 1 checks.
export const SEGMENTS = { control: 'seg-000121', warehouse: 'seg-000122', radio: 'seg-000123' };

// How long a "denied" message stays on the dialogue line.
export const DENY_SECONDS = 2.5;

export const PALETTE = {
  backdrop: '#141210',
  wallControl: '#3a3230',
  wallWarehouse: '#2e2a33',
  floor: '#241f1c',
  floorLine: '#3a2f28',
  desk: '#6b4a2f',
  deskEdge: '#8a6238',
  metal: '#4a4f55',
  metalLight: '#7d838a',
  drawer: '#5d3f27',
  drawerOpen: '#7a5233',
  panel: '#37414d',
  panelOpen: '#4d5d6e',
  radio: '#23282e',
  radioScreen: '#9fd8a4',
  radioScreenOff: '#2c332d',
  screenGlow: '#b8e6bd',
  characterSkin: '#e8b98a',
  characterShirt: '#2f63c9',
  characterPants: '#2b2f38',
  characterCap: '#e8722a',
  npcSkin: '#d9a06b',
  npcShirt: '#7a4a8a',
  npcHair: '#1e1a18',
  key: '#f2c94c',
  screwdriver: '#c94f4f',
  battery: '#58b368',
  cable: '#e8722a',
  note: '#f2e8c9',
  hotActive: '#ffd94d',
  hotLocked: '#8b93a3',
  text: '#f2ede4',
  muted: '#b8a894',
  dialogueBg: '#1d1a17',
  dialogueBorder: '#4a3d2f',
  inventoryBg: '#1d1a17',
  inventorySlot: '#2e2823',
  inventoryBorder: '#4a3d2f',
  victoryBg: '#14231a',
  victoryGold: '#f2c94c',
  deny: '#ff7a6b',
  ok: '#8be28b',
};

// Hotspot rectangles, in field coordinates. Each one is { id, x, y, w, h, label }.
// The renderer draws them; the input layer hit-tests them; world.js decides what a
// click on one does. A hotspot is "usable" when its guard passes.
// Layout: HUD y 0-40, room y 40-540, dialogue bar y 548-600, inventory y 608-706.
export const HOTSPOTS = {
  scene1: [
    { id: 'key', x: 200, y: 478, w: 90, h: 40, label: 'Drawer key' },
    { id: 'drawer', x: 420, y: 420, w: 150, h: 110, label: 'Locked drawer' },
    { id: 'screwdriver', x: 452, y: 448, w: 86, h: 44, label: 'Screwdriver' },
    { id: 'drawerBattery', x: 452, y: 448, w: 86, h: 44, label: 'Fresh battery' },
    { id: 'radio', x: 780, y: 180, w: 280, h: 200, label: 'Radio (needs power)' },
    { id: 'npc', x: 1100, y: 180, w: 110, h: 320, label: 'Sari' },
    { id: 'toWarehouse', x: 1230, y: 280, w: 40, h: 60, label: 'To warehouse' },
    { id: 'toRadio', x: 800, y: 400, w: 140, h: 44, label: 'Radio bench' },
  ],
  scene2: [
    { id: 'panel', x: 480, y: 150, w: 320, h: 280, label: 'Wall panel' },
    { id: 'battery', x: 540, y: 300, w: 70, h: 90, label: 'Battery' },
    { id: 'cable', x: 660, y: 310, w: 90, h: 80, label: 'Cable' },
    { id: 'note', x: 560, y: 190, w: 130, h: 90, label: 'Torn note' },
    { id: 'toControl', x: 10, y: 280, w: 40, h: 60, label: 'Back to control room' },
  ],
  scene3: [
    { id: 'batterySlot', x: 830, y: 380, w: 90, h: 100, label: 'Battery slot' },
    { id: 'cablePort', x: 950, y: 400, w: 70, h: 80, label: 'Cable port' },
    { id: 'power', x: 1050, y: 330, w: 70, h: 70, label: 'Power' },
    { id: 'dial', x: 840, y: 250, w: 210, h: 90, label: 'Frequency dial' },
    { id: 'send', x: 1080, y: 460, w: 120, h: 56, label: 'Send signal' },
    { id: 'npc', x: 180, y: 180, w: 110, h: 320, label: 'Sari' },
    { id: 'toWarehouse', x: 1230, y: 280, w: 40, h: 60, label: 'To warehouse' },
    { id: 'toDrawer', x: 10, y: 280, w: 40, h: 60, label: 'To desk' },
  ],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the save slot, commit record and snapshots live (this browser only). */
export const SAVE_KEYS = {
  slot: 'sinyal-terakhir.save',
  temp: 'sinyal-terakhir.save.tmp',
  commit: 'sinyal-terakhir.commit',
  snapshot: 'sinyal-terakhir.snapshot',
  snapshotPrev: 'sinyal-terakhir.snapshot.prev',
};
