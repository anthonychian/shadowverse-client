import { setEngineView, setInstanceMap, resetEngine, setEngineWinner } from "../redux/GameStateSlice";
import {
  syncFromEngine,
  setLeaderSilent,
  setEnemyLeader,
  setShowEnemyCard,
  setEnemyCard,
} from "../redux/CardSlice";
import { engineViewToRedux } from "./adapter";
import { getNameByCardNoClient } from "./cardLookup";
import { store } from "../redux/store";

/**
 * Apply authoritative engine payload to Redux.
 * Accepts either a room broadcast `{ 0, 1, seq, winner, phase, matchMode }` or a single `PlayerView`.
 */
export function applyEnginePayload(dispatch, payload, knownSlot = null) {
  // Guard against null/undefined payload
  if (!payload || typeof payload !== 'object') return false;

  let view;
  let seq;

  // Extract winner from broadcast payload if present
  const winner = payload.winner;

  // Detect broadcast: has both player views (keys 0 and 1) AND top-level winner/phase
  const isBroadcast = payload[0] != null && payload[1] != null && payload.winner !== undefined;

  if (isBroadcast) {
    view = null; // Not used for broadcast
    seq = payload.seq ?? Date.now();
  } else {
    const hasBoth = payload[0] != null && payload[1] != null;
    const slot =
      knownSlot ??
      store.getState().gameState.playerSlot ??
      (payload[0] != null && payload[1] != null ? null : payload.slot != null ? payload.slot : null) ??
      (!hasBoth && payload[0] != null ? 0 : null) ??
      (!hasBoth && payload[1] != null ? 1 : null);
    if (slot == null) return false;
    view = payload[slot];
    seq = payload.seq;
    if (!view) return false;
  }

  const freshGame =
    view?.state?.phase === "mulligan" && view?.state?.turnNumber === 0 && seq === 1;
  if (freshGame) {
    dispatch(resetEngine());
  }

  // Dispatch winner if present in payload (from broadcast)
  if (payload.winner !== undefined) {
    dispatch(setEngineWinner(payload.winner));
  }

  if (view) {
    dispatch(setEngineView({ view, seq, force: freshGame }));
  }
  const mapped = engineViewToRedux(view, view?.self);
  if (!mapped) return false;
  dispatch(syncFromEngine(mapped));
  dispatch(setInstanceMap(mapped.instanceMap));
  if (view?.selfLeader) dispatch(setLeaderSilent(view.selfLeader));
  if (view?.opponentLeader) dispatch(setEnemyLeader(view.opponentLeader));

  const self = view?.self;
  const opponentReveals = (view?.state?.revealedCards ?? []).filter((r) => r.owner !== self);
  if (opponentReveals.length > 0) {
    const latest = opponentReveals[opponentReveals.length - 1];
    const name = getNameByCardNoClient(latest.cardNo) || latest.cardNo;
    dispatch(setEnemyCard(name));
    dispatch(setShowEnemyCard(true));
  }

  return true;
}