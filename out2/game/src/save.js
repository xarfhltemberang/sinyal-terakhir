// Checkpoint, segment-commit and snapshot save system for Sinyal Terakhir.
//
// Rules, locked 2026-12-06:
// - One checkpoint per segment. A segment-commit record holds the segment id plus
//   a content hash of the saved state.
// - A snapshot is updated per verified segment commit; one old generation is kept.
// - A crash during a temp write leaves a leftover temp file: startup ignores it
//   and deletes it. A slot is valid only when the canonical name, the content
//   hash and the segment id all match the commit record. A hash failure restores
//   the checkpoint snapshot; if that fails too, the load is held entirely.
// - Startup is four steps: (1) read the commit record, (2) read the canonical
//   slot, (3) verify hash and segment id against the commit record, (4) restore
//   the valid save, the checkpoint snapshot, or hold.
// - A segment transition fires exactly once: its locked status is saved BEFORE
//   the transition event itself fires.
//
// `storage` is any object with getItem/setItem/removeItem (window.localStorage
// in the browser, a Map-backed fake in the headless tests), so this file has no
// browser in it.
import { SAVE_KEYS } from './config.js';

/** FNV-1a 32-bit hash, hex string. Deterministic across runs and runtimes. */
export function hashState(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Save one checkpoint. Writes the temp slot first, verifies it, then promotes
 * it to the canonical slot, writes the commit record, and rotates the snapshot.
 * Returns { ok, segmentId, hash, reason? }.
 */
export function saveCheckpoint(storage, state) {
  const payload = JSON.stringify(state);
  const hash = hashState(payload);
  const record = { segmentId: state.segmentId, hash };
  try {
    storage.setItem(SAVE_KEYS.temp, payload);
    const back = storage.getItem(SAVE_KEYS.temp);
    if (back !== payload || hashState(back) !== hash) {
      return { ok: false, segmentId: state.segmentId, hash, reason: 'temp-verify-failed' };
    }
    storage.setItem(SAVE_KEYS.slot, payload);
    storage.removeItem(SAVE_KEYS.temp);
    // Preserve the exactly-once transition list already in the commit record.
    const prior = safeJsonParse(storage.getItem(SAVE_KEYS.commit));
    if (prior !== null && Array.isArray(prior.transitions)) record.transitions = prior.transitions;
    storage.setItem(SAVE_KEYS.commit, JSON.stringify(record));
    const prev = storage.getItem(SAVE_KEYS.snapshot);
    if (prev !== null) storage.setItem(SAVE_KEYS.snapshotPrev, prev);
    storage.setItem(SAVE_KEYS.snapshot, JSON.stringify({ segmentId: state.segmentId, hash, state }));
    return { ok: true, segmentId: state.segmentId, hash };
  } catch (err) {
    return { ok: false, segmentId: state.segmentId, hash, reason: `save-error:${err.message}` };
  }
}

/**
 * Four-step startup load. Returns one of:
 * - { status: 'fresh', reason } when nothing was ever saved,
 * - { status: 'restored', source: 'slot'|'snapshot', state } on a verified load,
 * - { status: 'held', reason } when every copy fails verification: nothing is
 *   restored and no corrupted state is ever used.
 */
export function loadCheckpoint(storage) {
  // Step 1: read the commit record.
  const commit = safeJsonParse(storage.getItem(SAVE_KEYS.commit));
  // A leftover temp from a crashed write is ignored and deleted at startup.
  storage.removeItem(SAVE_KEYS.temp);
  if (commit === null || typeof commit.segmentId !== 'string' || typeof commit.hash !== 'string') {
    return { status: 'fresh', reason: 'no-commit-record' };
  }
  // Step 2: read the canonical slot.
  const slot = storage.getItem(SAVE_KEYS.slot);
  if (slot !== null) {
    // Step 3: verify hash and segment id against the commit record.
    const parsed = safeJsonParse(slot);
    if (parsed !== null && parsed.segmentId === commit.segmentId && hashState(slot) === commit.hash) {
      // Step 4a: the slot is valid.
      return { status: 'restored', source: 'slot', state: parsed };
    }
  }
  // The slot failed: restore the checkpoint snapshot instead.
  const snapshot = safeJsonParse(storage.getItem(SAVE_KEYS.snapshot));
  if (
    snapshot !== null
    && snapshot.segmentId === commit.segmentId
    && snapshot.hash === commit.hash
    && snapshot.state !== undefined
    && hashState(JSON.stringify(snapshot.state)) === snapshot.hash
  ) {
    return { status: 'restored', source: 'snapshot', state: snapshot.state };
  }
  // Every copy failed verification: hold entirely.
  return { status: 'held', reason: 'hash-or-segment-mismatch' };
}

/**
 * Exactly-once segment transition. The locked status is saved BEFORE the caller
 * fires the transition event. Returns true only the first time a segment is
 * entered; later calls for the same segment return false and change nothing.
 */
export function transitionSegment(storage, segmentId, state) {
  // A move to the wrong segment fails: the state's own segment must be the one
  // being completed. Skipping ahead is refused and nothing is written.
  if (state.segmentId !== segmentId) return false;
  const fired = safeJsonParse(storage.getItem(SAVE_KEYS.commit)) ?? {};
  const seen = Array.isArray(fired.transitions) ? fired.transitions : [];
  if (seen.includes(segmentId)) return false;
  // Save the locked status first.
  const saved = saveCheckpoint(storage, { ...state, segmentId });
  if (!saved.ok) return false;
  const next = safeJsonParse(storage.getItem(SAVE_KEYS.commit)) ?? {};
  next.transitions = [...seen, segmentId];
  storage.setItem(SAVE_KEYS.commit, JSON.stringify(next));
  return true;
}
