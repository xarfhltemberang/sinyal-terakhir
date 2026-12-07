// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world with the fourteen-step solution, so the frame
// is what a short game really looks like. The same seed always gives the same
// frame: the game has no randomness in its puzzle chain, and the seed is kept
// for the harness that stages it.
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';

// The fourteen steps of the locked autopilot, as (hotspot, item to select first).
// Steps 1-3 in the control room, 4-8 in the warehouse, 9-14 at the radio bench.
export const SOLUTION = [
  ['key', null],
  ['drawer', 'kunci'],
  ['screwdriver', null],
  ['toWarehouse', null],
  ['panel', 'obeng'],
  ['battery', null],
  ['cable', null],
  ['note', null],
  ['toControl', null],
  ['batterySlot', 'baterai'],
  ['cablePort', 'kabel'],
  ['power', null],
  ['dial', null],
  ['send', null],
];

/** Play the solution forward `count` steps from a fresh world. */
export function playSolution(world, count, storage, startTime) {
  let now = startTime ?? 0;
  for (let i = 0; i < count && i < SOLUTION.length; i += 1) {
    const [hotspot, item] = SOLUTION[i];
    now += 0.5;
    if (item !== null) world.selectItem(item, now);
    const result = world.click(hotspot, now, storage);
    if (!result.ok) throw new Error(`autopilot step ${i + 1} (${hotspot}) refused: ${result.message}`);
    world.tick(0.1, storage);
  }
  return now;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world, storage) {
  world.reset();
  if (name === 'end') {
    playSolution(world, SOLUTION.length, storage, 0);
    return { screen: SCREEN_VICTORY };
  }
  if (name === 'play') {
    // Thirteen steps in: the radio is on, the frequency is set, two items sit
    // in the inventory strip. The game's most complete single frame.
    playSolution(world, 13, storage, 0);
    return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}
