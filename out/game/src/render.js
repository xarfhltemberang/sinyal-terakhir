// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat shapes, canvas text for the HUD, the dialogue
// line and the inventory strip. A painted scene with a character, hotspots that
// look usable, a dialogue line and an inventory strip are what the screenshots
// must show, so every one of those is drawn in every play frame.
import { BATTERY, EMERGENCY_FREQ, FIELD, FONT, HOTSPOTS, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_VICTORY = 'victory';

const ITEM_LABELS = { kunci: 'Key', obeng: 'Screwdriver', baterai: 'Battery', kabel: 'Cable' };
const SCENE_NAMES = { 1: 'Control Room', 2: 'Warehouse', 3: 'Radio Bench' };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function wrap(value, maxWidth, size, bold) {
    context.font = font(size, bold);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (context.measureText(trial).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else line = trial;
    }
    if (line !== '') lines.push(line);
    return lines;
  }
  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }
  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  // ---- characters: flat shapes, readable by silhouette ----
  function drawPlayer(x, y, s) {
    // Legs, body, head, cap backwards, one arm pointing at the room.
    rect(x - 16 * s, y + 78 * s, 12 * s, 42 * s, PALETTE.characterPants);
    rect(x + 4 * s, y + 78 * s, 12 * s, 42 * s, PALETTE.characterPants);
    rect(x - 26 * s, y + 30 * s, 52 * s, 52 * s, PALETTE.characterShirt);
    circle(x, y, 24 * s, PALETTE.characterSkin);
    // Cap, worn backwards: dome plus brim at the back.
    context.fillStyle = PALETTE.characterCap;
    context.beginPath();
    context.arc(x, y - 4 * s, 25 * s, Math.PI, 0);
    context.fill();
    rect(x - 38 * s, y - 8 * s, 16 * s, 8 * s, PALETTE.characterCap);
    // Eyes.
    circle(x - 8 * s, y - 2 * s, 2.5 * s, '#1e1a18');
    circle(x + 8 * s, y - 2 * s, 2.5 * s, '#1e1a18');
    // Pointing arm.
    rect(x + 22 * s, y + 36 * s, 34 * s, 9 * s, PALETTE.characterShirt);
    circle(x + 58 * s, y + 40 * s, 6 * s, PALETTE.characterSkin);
  }
  function drawSari(x, y, s) {
    // Long hair, purple shirt, skirt: a different silhouette from the player.
    rect(x - 14 * s, y + 82 * s, 28 * s, 40 * s, PALETTE.npcShirt);
    context.fillStyle = PALETTE.npcShirt;
    context.beginPath();
    context.moveTo(x - 26 * s, y + 30 * s);
    context.lineTo(x + 26 * s, y + 30 * s);
    context.lineTo(x + 20 * s, y + 84 * s);
    context.lineTo(x - 20 * s, y + 84 * s);
    context.closePath();
    context.fill();
    circle(x, y, 23 * s, PALETTE.npcSkin);
    // Hair: back panel and fringe.
    context.fillStyle = PALETTE.npcHair;
    context.beginPath();
    context.arc(x, y - 3 * s, 24 * s, Math.PI, 0);
    context.fill();
    rect(x - 24 * s, y - 6 * s, 10 * s, 56 * s, PALETTE.npcHair);
    rect(x + 14 * s, y - 6 * s, 10 * s, 56 * s, PALETTE.npcHair);
    circle(x - 8 * s, y - 2 * s, 2.5 * s, '#1e1a18');
    circle(x + 8 * s, y - 2 * s, 2.5 * s, '#1e1a18');
  }

  // ---- item icons, drawn the same in the world and in the inventory strip ----
  function drawItemIcon(item, x, y, s) {
    if (item === 'kunci') {
      context.strokeStyle = PALETTE.key;
      context.lineWidth = 5 * s;
      context.beginPath();
      context.arc(x, y, 9 * s, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(x + 8 * s, y + 6 * s);
      context.lineTo(x + 26 * s, y + 20 * s);
      context.moveTo(x + 20 * s, y + 14 * s);
      context.lineTo(x + 24 * s, y + 10 * s);
      context.moveTo(x + 15 * s, y + 19 * s);
      context.lineTo(x + 19 * s, y + 15 * s);
      context.stroke();
    } else if (item === 'obeng') {
      context.save();
      context.translate(x, y);
      context.rotate(-0.6);
      rect(-4 * s, -14 * s, 8 * s, 18 * s, PALETTE.screwdriver);
      rect(-2 * s, 4 * s, 4 * s, 20 * s, PALETTE.metalLight);
      context.restore();
    } else if (item === 'baterai') {
      rect(x - 10 * s, y - 14 * s, 20 * s, 28 * s, PALETTE.battery);
      rect(x - 4 * s, y - 19 * s, 8 * s, 5 * s, PALETTE.metalLight);
      text('+', x, y + 6 * s, 16, '#12351a', 'center', true);
    } else if (item === 'kabel') {
      context.strokeStyle = PALETTE.cable;
      context.lineWidth = 5 * s;
      context.beginPath();
      context.arc(x, y, 11 * s, 0, Math.PI * 1.6);
      context.stroke();
      context.beginPath();
      context.moveTo(x + 10 * s, y - 4 * s);
      context.lineTo(x + 20 * s, y - 12 * s);
      context.stroke();
    }
  }

  function drawRoomBase(wall) {
    rect(0, 40, FIELD.width, 500, wall);
    rect(0, 440, FIELD.width, 100, PALETTE.floor);
    context.fillStyle = PALETTE.floorLine;
    for (let x = 0; x < FIELD.width; x += 90) context.fillRect(x, 470, 2, 70);
    rect(0, 40, FIELD.width, 6, 'rgba(0,0,0,0.25)');
    // Window with a storm outside.
    rect(60, 90, 220, 150, '#20262e');
    // Rain trails on the window glass, static so every frame matches.
    context.strokeStyle = 'rgba(207,227,245,0.4)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(100, 110); context.lineTo(92, 150);
    context.moveTo(200, 100); context.lineTo(194, 140);
    context.moveTo(250, 120); context.lineTo(242, 165);
    context.moveTo(140, 150); context.lineTo(134, 190);
    context.stroke();
    context.strokeStyle = '#5a6a7a';
    context.lineWidth = 4;
    context.strokeRect(60, 90, 220, 150);
    context.beginPath();
    context.moveTo(170, 90);
    context.lineTo(170, 240);
    context.moveTo(60, 165);
    context.lineTo(280, 165);
    context.stroke();
    context.strokeStyle = '#cfe3f5';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(110, 220);
    context.lineTo(140, 180);
    context.lineTo(125, 180);
    context.lineTo(160, 130);
    context.stroke();
  }

  // A wall clock showing the real time: the room's own clock, and the proof in
  // every screenshot of when it was taken (checklist point 27). The VM clock
  // runs on UTC, so the hands are computed in WIB (UTC+7) explicitly.
  function drawWallClock(x, y) {
    const wib = new Date(Date.now() + 7 * 3600 * 1000);
    circle(x, y, 32, '#f2ede4');
    context.strokeStyle = '#2a2118';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, 32, 0, Math.PI * 2);
    context.stroke();
    const hours = (wib.getUTCHours() % 12) + wib.getUTCMinutes() / 60;
    const minutes = wib.getUTCMinutes() + wib.getUTCSeconds() / 60;
    const hourAngle = (hours / 12) * Math.PI * 2 - Math.PI / 2;
    const minuteAngle = (minutes / 60) * Math.PI * 2 - Math.PI / 2;
    context.strokeStyle = '#2a2118';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(hourAngle) * 17, y + Math.sin(hourAngle) * 17);
    context.stroke();
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(minuteAngle) * 25, y + Math.sin(minuteAngle) * 25);
    context.stroke();
    circle(x, y, 3, '#2a2118');
  }

  function drawRadio(x, y, w, h, state, now) {
    rect(x, y, w, h, PALETTE.radio);
    rect(x + 10, y + 10, w - 20, 14, '#101318');
    const on = state.flags.radioOn;
    rect(x + 20, y + 44, 150, 54, on ? PALETTE.radioScreen : PALETTE.radioScreenOff);
    text(on ? state.dial : '88.0', x + 30, y + 82, 30, on ? '#12351a' : '#5a665c', 'left', true);
    text('MHz', x + 130, y + 82, 16, on ? '#12351a' : '#5a665c', 'left');
    circle(x + w - 46, y + 70, 12, on ? PALETTE.screenGlow : '#3a2f28');
    if (on) {
      // Power LED halo breathes slowly while the radio is on.
      const pulse = 18 + 4 * Math.sin((now ?? 0) * 3);
      context.fillStyle = 'rgba(184,230,189,0.25)';
      context.beginPath();
      context.arc(x + w - 46, y + 70, pulse, 0, Math.PI * 2);
      context.fill();
    }
    // Speaker grille.
    context.fillStyle = '#101318';
    for (let i = 0; i < 5; i += 1) context.fillRect(x + 20, y + 120 + i * 14, w - 40, 4);
  }

  function drawControlRoom(state, closeup, now) {
    drawRoomBase(PALETTE.wallControl);
    drawWallClock(700, 115);
    // Desk with the drawer.
    rect(120, 430, 580, 110, PALETTE.desk);
    rect(120, 430, 580, 10, PALETTE.deskEdge);
    const open = state.flags.drawerUnlocked;
    rect(420, 420, 150, 110, open ? PALETTE.drawerOpen : PALETTE.drawer);
    if (open) {
      rect(430, 430, 130, 60, '#2a1d12');
      if (!state.inventory.includes('obeng')) drawItemIcon('obeng', 495, 462, 1);
      else if (state.drawerHoldsBattery && !state.inventory.includes('baterai') && !state.flags.batteryInstalled) drawItemIcon('baterai', 495, 462, 1);
    } else {
      circle(495, 480, 8, PALETTE.metalLight);
    }
    // The key on the desk.
    if (!state.inventory.includes('kunci')) drawItemIcon('kunci', 245, 498, 1);
    // Radio on the shelf, and Sari at her desk. In the radio close-up she
    // stands on the left, where her scene-3 hotspot is, instead of hiding
    // behind the console.
    drawRadio(780, 180, 280, 200, state, now);
    if (closeup) drawSari(235, 260, 1);
    else drawSari(1155, 260, 1);
    // The player, by the desk.
    drawPlayer(330, 300, 1);
    if (closeup) {
      // Radio bench close-up: the console fills the centre-right.
      rect(740, 120, 470, 380, 'rgba(20,18,16,0.55)');
      drawRadio(780, 150, 390, 260, state, now);
      // Battery slot and cable port on the console.
      rect(830, 380, 90, 100, '#101318');
      if (state.flags.batteryInstalled) drawItemIcon('baterai', 875, 430, 1.4);
      else text('EMPTY', 875, 435, 14, PALETTE.muted, 'center');
      rect(950, 400, 70, 80, '#101318');
      if (state.flags.cableConnected) {
        context.strokeStyle = PALETTE.cable;
        context.lineWidth = 6;
        context.beginPath();
        context.moveTo(985, 400);
        context.lineTo(985, 480);
        context.stroke();
      } else text('EMPTY', 985, 445, 14, PALETTE.muted, 'center');
      // Power button and send button.
      circle(1085, 365, 30, state.flags.radioOn ? PALETTE.screenGlow : '#3a2f28');
      text('PWR', 1085, 372, 14, state.flags.radioOn ? '#12351a' : PALETTE.muted, 'center', true);
      rect(1080, 460, 120, 56, state.flags.frequencySet ? PALETTE.victoryGold : '#3a2f28');
      text('SEND', 1140, 496, 20, state.flags.frequencySet ? '#12351a' : PALETTE.muted, 'center', true);
      text('FREQ ' + state.dial + ' MHz', 945, 300, 22, state.flags.radioOn ? PALETTE.screenGlow : PALETTE.muted, 'center', true);
    }
  }

  function drawWarehouse(state) {
    drawRoomBase(PALETTE.wallWarehouse);
    drawWallClock(1100, 115);
    // Shelves with boxes.
    rect(80, 200, 300, 16, PALETTE.desk);
    rect(80, 330, 300, 16, PALETTE.desk);
    rect(110, 150, 70, 50, '#5d4a33');
    rect(200, 160, 60, 40, '#4a3d2f');
    rect(290, 140, 60, 60, '#5d4a33');
    rect(120, 280, 80, 50, '#4a3d2f');
    rect(230, 290, 70, 40, '#5d4a33');
    // Tape strips on the boxes, so the shelves read as stored goods.
    rect(110, 172, 70, 6, '#3d2f22');
    rect(200, 178, 60, 6, '#33291f');
    rect(290, 168, 60, 6, '#3d2f22');
    rect(120, 302, 80, 6, '#33291f');
    rect(230, 308, 70, 6, '#3d2f22');
    // The wall panel.
    const open = state.flags.panelOpen;
    rect(480, 150, 320, 280, open ? PALETTE.panelOpen : PALETTE.panel);
    context.strokeStyle = '#20262e';
    context.lineWidth = 4;
    context.strokeRect(480, 150, 320, 280);
    if (open) {
      rect(500, 170, 280, 240, '#232a33');
      if (!state.panelBatteryTaken) drawItemIcon('baterai', 575, 345, 1.2);
      if (!state.panelCableTaken) drawItemIcon('kabel', 705, 350, 1.2);
      if (!state.flags.noteRead) {
        rect(560, 190, 130, 90, PALETTE.note);
        text('121.5', 625, 230, 22, '#3a2f28', 'center', true);
        text('MHz', 625, 256, 14, '#3a2f28', 'center');
      }
    } else {
      // Screws on the closed panel.
      for (const [sx, sy] of [[500, 170], [780, 170], [500, 410], [780, 410]]) circle(sx, sy, 6, PALETTE.metalLight);
      text('PANEL', 640, 300, 26, PALETTE.muted, 'center', true);
    }
    drawPlayer(350, 300, 1);
  }

  function drawHud(state, now) {
    rect(0, 0, FIELD.width, 40, '#101010');
    text(SCENE_NAMES[state.scene], 16, 27, 20, PALETTE.text, 'left', true);
    text('Sinyal Terakhir', FIELD.width / 2, 27, 18, PALETTE.muted, 'center');
    // Battery: three bars, blinking red at one bar.
    const low = state.batteryLow && state.flags.radioOn;
    const blink = low && Math.floor(now * 2) % 2 === 0;
    text('BATT', FIELD.width - 150, 27, 16, blink ? PALETTE.deny : PALETTE.muted, 'left', true);
    for (let i = 0; i < BATTERY.bars; i += 1) {
      const filled = i < state.batteryBars;
      let color = '#2e2823';
      if (filled) color = i === 0 && state.batteryBars === 1 ? (blink ? '#ff5a4a' : PALETTE.battery) : PALETTE.battery;
      rect(FIELD.width - 96 + i * 28, 14, 22, 14, color);
      context.strokeStyle = PALETTE.metalLight;
      context.lineWidth = 1;
      context.strokeRect(FIELD.width - 96 + i * 28, 14, 22, 14);
    }
  }

  function drawDialogue(state) {
    rect(16, 548, FIELD.width - 32, 52, PALETTE.dialogueBg);
    context.strokeStyle = PALETTE.dialogueBorder;
    context.lineWidth = 2;
    context.strokeRect(16, 548, FIELD.width - 32, 52);
    const kind = state.message.kind;
    const color = kind === 'deny' ? PALETTE.deny : kind === 'npc' ? '#d9a0e8' : PALETTE.text;
    const lines = wrap(state.message.text, FIELD.width - 80, 20, false);
    lines.slice(0, 2).forEach((line, i) => text(line, 36, 572 + i * 22, 20, color, 'left'));
  }

  function drawInventory(state) {
    rect(16, 608, FIELD.width - 32, 98, PALETTE.inventoryBg);
    context.strokeStyle = PALETTE.inventoryBorder;
    context.lineWidth = 2;
    context.strokeRect(16, 608, FIELD.width - 32, 98);
    text('INVENTORY', 36, 634, 14, PALETTE.muted, 'left', true);
    const slotW = 120;
    const startX = (FIELD.width - 4 * slotW) / 2;
    for (let i = 0; i < 4; i += 1) {
      const x = startX + i * slotW;
      const item = state.inventory[i];
      const selected = item !== undefined && state.selected === item;
      rect(x + 6, 644, 108, 52, PALETTE.inventorySlot);
      context.strokeStyle = selected ? PALETTE.hotActive : PALETTE.inventoryBorder;
      context.lineWidth = selected ? 3 : 1;
      context.strokeRect(x + 6, 644, 108, 52);
      if (item !== undefined) {
        drawItemIcon(item, x + 60, 662, 0.9);
        text(ITEM_LABELS[item], x + 60, 690, 12, PALETTE.text, 'center');
      }
    }
    text('Click an item, then click where it goes. M mutes.', FIELD.width - 36, 634, 14, PALETTE.muted, 'right');
  }

  function drawHover(state, hover) {
    if (hover === null || hover.id === null) return;
    if (hover.id.startsWith('inventory:')) return;
    const list = HOTSPOTS[`scene${state.scene}`];
    const spot = list.find((s) => s.id === hover.id);
    if (spot === undefined) return;
    context.strokeStyle = PALETTE.hotActive;
    context.lineWidth = 3;
    context.setLineDash([8, 6]);
    context.strokeRect(spot.x - 4, spot.y - 4, spot.w + 8, spot.h + 8);
    context.setLineDash([]);
    // Label tooltip above the hotspot.
    const label = spot.label;
    context.font = font(16, true);
    const w = context.measureText(label).width + 20;
    const lx = Math.min(Math.max(spot.x, 8), FIELD.width - w - 8);
    const ly = Math.max(spot.y - 30, 44);
    rect(lx, ly, w, 24, 'rgba(20,18,16,0.9)');
    text(label, lx + 10, ly + 17, 16, PALETTE.hotActive, 'left', true);
  }

  function drawNoteOverlay(state, now, noteUntil) {
    if (now > noteUntil) return;
    context.fillStyle = 'rgba(10,9,8,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    rect(440, 180, 400, 300, PALETTE.note);
    context.strokeStyle = '#8a7a55';
    context.lineWidth = 2;
    context.strokeRect(440, 180, 400, 300);
    text('TORN NOTE', 640, 230, 22, '#3a2f28', 'center', true);
    text('Emergency frequency', 640, 290, 22, '#3a2f28', 'center');
    text('121.5 MHz', 640, 340, 40, '#3a2f28', 'center', true);
    text('Say it twice, then send.', 640, 400, 20, '#3a2f28', 'center');
    text('Click anywhere to put it away.', 640, 450, 16, '#6a5a45', 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 120 + lines.length * 36 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    rect(x, y, width, height, '#1d1a17');
    context.strokeStyle = accent ?? PALETTE.dialogueBorder;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 70, 44, PALETTE.text, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 120 + i * 36, 22, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.victoryGold, 'center');
  }

  /** Paint one frame. `ui` carries the hover state, the clock and the note overlay. */
  function draw(state, screen, ui) {
    const now = ui.now ?? 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawRoomBase(PALETTE.wallControl);
      drawPlayer(330, 300, 1);
      drawSari(1155, 260, 1);
      context.fillStyle = 'rgba(10,9,8,0.72)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('SINYAL TERAKHIR', FIELD.width / 2, 250, 64, PALETTE.text, 'center', true);
      text('The Last Signal', FIELD.width / 2, 300, 26, PALETTE.victoryGold, 'center');
      text('Storm night. The transmitter is dead and the town is cut off.', FIELD.width / 2, 370, 22, PALETTE.muted, 'center');
      text('Fix the radio. Send the signal. Survive the night.', FIELD.width / 2, 402, 22, PALETTE.muted, 'center');
      text('Click or press Space to start', FIELD.width / 2, 480, 24, PALETTE.victoryGold, 'center');
      return;
    }
    if (state.scene === 1) drawControlRoom(state, false, now);
    else if (state.scene === 2) drawWarehouse(state);
    else drawControlRoom(state, true, now);
    drawHud(state, now);
    drawDialogue(state);
    drawInventory(state);
    drawHover(state, ui.hover ?? null);
    drawNoteOverlay(state, now, ui.noteUntil ?? -1);
    if ((ui.fade ?? 0) > 0) {
      context.fillStyle = `rgba(10,9,8,${ui.fade})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(10,9,8,0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('Paused', ['The storm waits for no one.'], 'Press P to resume');
    } else if (screen === SCREEN_VICTORY) {
      context.fillStyle = 'rgba(10,20,14,0.72)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      // Signal arcs radiating around the panel; the panel covers the middle,
      // so only the top, bottom and edge arcs show.
      context.strokeStyle = 'rgba(242,201,76,0.35)';
      context.lineWidth = 3;
      for (const r of [280, 312, 344]) {
        context.beginPath();
        context.arc(FIELD.width / 2, FIELD.height / 2, r, 0, Math.PI * 2);
        context.stroke();
      }
      drawPanel('SIGNAL SENT', ['121.5 MHz. Somewhere out there,', 'someone is listening.'], 'Press Space to play again', PALETTE.victoryGold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
