// Pointer and keyboard input for a point-and-click game. The canvas reports
// clicks in field coordinates (the renderer owns the scale), hover moves the
// cursor to a pointer over a usable hotspot and shows its label, and one-shot
// presses (start, pause, mute) are queued as bit flags taken once by the loop.
import { FIELD, HOTSPOTS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas, getView) {
  let actions = 0;
  let hoverId = null;
  let hoverLabel = '';
  const clicks = [];

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const view = getView();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  }
  // When hotspots overlap (an item drawn inside its container: the screwdriver
  // inside the open drawer, the battery inside the open panel), the smallest
  // matching rect wins: the item answers before its container does.
  function hotspotAt(point, visible) {
    const scene = visible.scene;
    const list = HOTSPOTS[`scene${scene}`];
    let best = null;
    let bestArea = Infinity;
    for (const spot of list) {
      if (!visible.ids.includes(spot.id)) continue;
      if (point.x >= spot.x && point.x <= spot.x + spot.w && point.y >= spot.y && point.y <= spot.y + spot.h) {
        const area = spot.w * spot.h;
        if (area < bestArea) {
          best = spot;
          bestArea = area;
        }
      }
    }
    return best;
  }

  // Inventory strip: four slots at the bottom of the field.
  function inventorySlotAt(point) {
    if (point.y < FIELD.height - 64 || point.y > FIELD.height - 14) return -1;
    const slotWidth = 120;
    const startX = (FIELD.width - 4 * slotWidth) / 2;
    if (point.x < startX || point.x > startX + 4 * slotWidth) return -1;
    return Math.floor((point.x - startX) / slotWidth);
  }

  canvas.addEventListener('pointerdown', (event) => {
    clicks.push(toField(event));
  });
  let lastPoint = null;
  canvas.addEventListener('pointermove', (event) => {
    lastPoint = toField(event);
  });
  canvas.addEventListener('pointerleave', () => {
    lastPoint = null;
  });
  window.addEventListener('keydown', (event) => {
    if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });

  return {
    /** Clicks since the last call, in field coordinates. */
    takeClicks() {
      const taken = clicks.splice(0, clicks.length);
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer position in field coordinates, or null outside the canvas. */
    lastPoint() {
      return lastPoint;
    },
    /** Recompute hover from the last pointer position: the cursor says what answers back. */
    updateHover(point, visible) {
      if (point === null) {
        hoverId = null;
        hoverLabel = '';
        canvas.style.cursor = 'default';
        return;
      }
      const slot = inventorySlotAt(point);
      if (slot !== -1) {
        hoverId = `inventory:${slot}`;
        hoverLabel = '';
        canvas.style.cursor = 'pointer';
        return;
      }
      const spot = hotspotAt(point, visible);
      if (spot !== null) {
        hoverId = spot.id;
        hoverLabel = spot.label;
        canvas.style.cursor = 'pointer';
      } else {
        hoverId = null;
        hoverLabel = '';
        canvas.style.cursor = 'default';
      }
    },
    hover() {
      return { id: hoverId, label: hoverLabel };
    },
    hotspotAt,
    inventorySlotAt,
  };
}
