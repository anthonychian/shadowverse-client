// Local dice-roll pub/sub. The dice button (ShowDice) publishes a roll and the
// DiceRoll overlay plays the toss for the local player. The opponent's roll is
// delivered separately over the existing synced `dice` socket message (Redux
// enemyDice), which DiceRoll also watches — so both players see the same throw
// and the same result.
const listeners = new Set();
let nextId = 0;

// sessionStorage key prefix for the in-flight dice roll, keyed by room so a
// page refresh mid-toss re-shows the same result instead of re-rolling or
// showing nothing. Each entry carries the roll id so a later toss's timer
// never wipes an earlier in-flight roll. The entry is consumed once its toss
// finishes. sessionStorage is per browser tab, and each player is on their own
// device, so a room key is per-client and players do not clobber each other.
const STORAGE_PREFIX = "sv_dice_roll:";

export const savePendingRoll = (room, value, id) => {
  if (!room) return;
  try {
    sessionStorage.setItem(
      `${STORAGE_PREFIX}${room}`,
      JSON.stringify({ value, id, t: Date.now() }),
    );
  } catch (e) {}
};

export const getPendingRoll = (room) => {
  if (!room) return null;
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${room}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const clearPendingRoll = (room, id) => {
  if (!room) return;
  try {
    // No id supplied (e.g. unmount / consume): clear unconditionally.
    if (id === undefined) {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${room}`);
      return;
    }
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${room}`);
    if (!raw) return;
    let current;
    try {
      current = JSON.parse(raw);
    } catch (e) {
      return;
    }
    // Only clear if this entry still belongs to the roll being removed, so a
    // later roll's timer doesn't wipe an in-flight earlier roll.
    if (current && current.id === id) {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${room}`);
    }
  } catch (e) {}
};

// Persisted pregame automated-roll state, keyed by room. Survives a page
// refresh so neither player's roll changes and no new roll is generated.
const PREGAME_PREFIX = "sv_pregame_roll:";

export const savePregameState = (room, state) => {
  if (!room) return;
  try {
    sessionStorage.setItem(`${PREGAME_PREFIX}${room}`, JSON.stringify(state));
  } catch (e) {}
};

export const getPregameState = (room) => {
  if (!room) return null;
  try {
    const raw = sessionStorage.getItem(`${PREGAME_PREFIX}${room}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const clearPregameState = (room) => {
  if (!room) return;
  try {
    sessionStorage.removeItem(`${PREGAME_PREFIX}${room}`);
  } catch (e) {}
};

export const onDiceRoll = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const playDiceRoll = (value) => {
  const evt = { id: ++nextId, value };
  listeners.forEach((cb) => cb(evt));
};
