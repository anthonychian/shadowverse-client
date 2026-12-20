import { createSlice } from "@reduxjs/toolkit";

const getInitialMatchMode = () => {
  if (typeof sessionStorage !== "undefined") {
    return sessionStorage.getItem("sve_match_mode") || "unranked";
  }
  return "unranked";
};

const getInitialGameMode = () => {
  if (typeof sessionStorage !== "undefined") {
    return sessionStorage.getItem("sve_game_mode") || "manual";
  }
  return "manual";
};

const getInitialElo = () => {
  if (typeof sessionStorage !== "undefined") {
    return parseInt(sessionStorage.getItem("sve_elo") || "1000", 10);
  }
  return 1000;
};

export const GameStateSlice = createSlice({
  name: "gameState",
  initialState: {
    gameMode: getInitialGameMode(),
    matchMode: getInitialMatchMode(),
    engineView: null,
    playerSlot: null,
    pendingChoices: null,
    legalActions: [],
    enginePhase: null,
    matchStartEpoch: 0,
    engineWinner: null,
    engineWinnerEpoch: null,
    instanceMap: {},
    selectedAttackerId: null,
    lastSeq: 0,
    uiChromeHidden: false,
    // Expanded game-log view: the chat/log fills the right column and the
    // player/enemy stat panels collapse to minimal bars. Persisted per-tab so
    // the preference survives reloads/reconnects (same pattern as gameMode).
    chatExpanded:
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem("sve_chat_expanded") === "1",
    // ELO system for ranked games
    playerElo: getInitialElo(),
    lastEloChange: 0,
    showResultScreen: false,
  },
  reducers: {
    setGameMode: (state, action) => {
      state.gameMode = action.payload;
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("sve_game_mode", action.payload);
      }
    },
    setMatchMode: (state, action) => {
      state.matchMode = action.payload;
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("sve_match_mode", action.payload);
      }
    },
    setPlayerSlot: (state, action) => {
      state.playerSlot = action.payload;
    },
    setEngineView: (state, action) => {
      const { view, seq, force } = action.payload;
      const freshMulligan =
        view?.state?.phase === "mulligan" && view?.state?.turnNumber === 0;
      if (!force && !freshMulligan && seq != null && seq <= state.lastSeq) return;
      state.engineView = view;
      if (view?.self != null) state.playerSlot = view.self;
      state.pendingChoices = view?.state?.pendingChoices ?? null;
      state.legalActions = view?.legalActions ?? [];
      state.enginePhase = view?.state?.phase ?? null;
      state.engineWinner = view?.state?.winner ?? null;
      state.engineWinnerEpoch = state.matchStartEpoch;
      state.selectedAttackerId = null;
      if (seq != null) state.lastSeq = seq;
    },
    setInstanceMap: (state, action) => {
      state.instanceMap = action.payload;
    },
    setSelectedAttackerId: (state, action) => {
      state.selectedAttackerId = action.payload;
    },
    setUiChromeHidden: (state, action) => {
      state.uiChromeHidden = action.payload;
    },
    setChatExpanded: (state, action) => {
      state.chatExpanded = action.payload;
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("sve_chat_expanded", action.payload ? "1" : "0");
      }
    },
    setElo: (state, action) => {
      state.playerElo = action.payload;
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("sve_elo", action.payload.toString());
      }
    },
    setEloChange: (state, action) => {
      state.lastEloChange = action.payload;
    },
    setShowResultScreen: (state, action) => {
      state.showResultScreen = action.payload;
    },
    setEngineWinner: (state, action) => {
      state.engineWinner = action.payload;
      state.engineWinnerEpoch = state.matchStartEpoch;
    },
    resetEngine: (state) => {
      state.engineView = null;
      state.pendingChoices = null;
      state.legalActions = [];
      state.enginePhase = null;
      state.engineWinner = null;
      state.engineWinnerEpoch = null;
      state.showResultScreen = false;
      state.instanceMap = {};
      state.selectedAttackerId = null;
      state.lastSeq = 0;
      state.uiChromeHidden = false;
    },
  },
});

export const {
  setGameMode,
  setMatchMode,
  setPlayerSlot,
  setEngineView,
  setInstanceMap,
  setSelectedAttackerId,
  setUiChromeHidden,
  setChatExpanded,
  setElo,
  setEloChange,
  setShowResultScreen,
  setEngineWinner,
  resetEngine,
} =
  GameStateSlice.actions;
