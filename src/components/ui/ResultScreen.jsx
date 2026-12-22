import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import Leader from "./Leader";
import { useDispatch, useSelector } from "react-redux";
import { setShowResultScreen } from "../../redux/GameStateSlice";
import { CLASS_COLORS, CLASS_LABELS } from "../deckbuilder/theme";
import { socket } from "../../sockets";
import { setRematchStatus, gameEndedBySurrender } from "../../redux/CardSlice";
import forest from "../../assets/logo/forest.png";
import sword from "../../assets/logo/sword.png";
import rune from "../../assets/logo/rune.png";
import dragon from "../../assets/logo/dragon.png";
import abyss from "../../assets/logo/abyss.png";
import haven from "../../assets/logo/haven.png";
import umamusume from "../../assets/logo/umamusume.png";
import idolmaster from "../../assets/logo/idolmaster.png";
import vanguard from "../../assets/logo/vanguard.png";
import priconne from "../../assets/logo/priconne.webp";
import grandblue from "../../assets/logo/grandblue.png";

const CLASS_ICONS = {
  forest,
  sword,
  rune,
  dragon,
  shadow: abyss,
  abyss,
  haven,
  umamusume,
  idolmaster,
  vanguard,
  priconne,
  grandblue,
};

const getClassInfo = (deckClass) => {
  const key = (deckClass || "").toLowerCase();
  return {
    label: CLASS_LABELS[key] || key || "Unknown",
    color: CLASS_COLORS[key] || "#cfd8e3",
    icon: CLASS_ICONS[key] || null,
  };
};

function ResultScreen() {
  const dispatch = useDispatch();
  const matchMode = useSelector((s) => s.gameState.matchMode);
  const engineWinner = useSelector((s) => s.gameState.engineWinner);
  const playerSlot = useSelector((s) => s.gameState.playerSlot);
  const myLeader = useSelector((s) => s.card.leader);
  const myDeckClass = useSelector((s) => s.card.deckClass);
  const myName = useSelector((s) => s.card.myName);
  const myElo = useSelector((s) => s.gameState.playerElo);
  const eloChange = useSelector((s) => s.gameState.lastEloChange);
  const showResultScreen = useSelector((s) => s.gameState.showResultScreen);
  const room = useSelector((s) => s.card.room);
  const rematchStatus = useSelector((s) => s.card.rematchStatus);
  const enemyRematchStatus = useSelector((s) => s.card.enemyRematchStatus);
  const matchStartEpoch = useSelector((s) => s.card.matchStartEpoch);
  const engineWinnerEpoch = useSelector((s) => s.gameState.engineWinnerEpoch);
  const gameEndedBySurrender = useSelector((s) => s.card.gameEndedBySurrender);
  const mulliganDone = useSelector((s) => s.card.mulliganDone);

  const resultShownRef = useRef(false);

  const isRanked = matchMode === "ranked";
  const isWinner = engineWinner === playerSlot;
  // Only show the result screen if engineWinner was set during the current
  // match (engineWinnerEpoch >= matchStartEpoch). Stale engine_state messages
  // from a previous game after a rematch will have an older epoch and are
  // ignored, preventing old Victory/Defeat screens from reappearing.
  const isRankedGame =
    isRanked && engineWinner !== null && engineWinnerEpoch >= matchStartEpoch;

  useEffect(() => {
    if (isRankedGame && !showResultScreen && !resultShownRef.current) {
      const baseChange = 25;
      const change = isWinner ? baseChange : -baseChange;
      const newElo = Math.max(0, (myElo || 1000) + change);
      dispatch({ type: "gameState/setEloChange", payload: change });
      dispatch({ type: "gameState/setElo", payload: newElo });
      resultShownRef.current = true;
      dispatch({ type: "gameState/setShowResultScreen", payload: true });
    }
  }, [isRankedGame, isWinner, myElo, dispatch, showResultScreen]);

  // Reset the ref when matchStartEpoch changes (every rematch), so ELO can
  // compute again for the new game.
  useEffect(() => {
    resultShownRef.current = false;
  }, [matchStartEpoch]);

  // Close the result screen immediately when the local player requests a
  // rematch, so the modal dismisses before any socket echo or opponent
  // acceptance can re-trigger it.
  // Guard with mulliganDone to avoid firing on stale flags during initial game start.
  useEffect(() => {
    if (!mulliganDone) return;
    if (rematchStatus) {
      dispatch(setShowResultScreen(false));
    }
  }, [rematchStatus, mulliganDone, dispatch]);

  // Close the result screen once both players have accepted rematch, so the
  // new pregame animation can render without the result overlay blocking it.
  useEffect(() => {
    if (!mulliganDone) return;
    if (rematchStatus && enemyRematchStatus) {
      dispatch(setShowResultScreen(false));
    }
  }, [rematchStatus, enemyRematchStatus, mulliganDone, dispatch]);

  // Casual/unranked games never show a victory/defeat screen.
  if (matchMode !== "ranked" || !showResultScreen) return null;

  const classInfo = getClassInfo(myDeckClass);
  const accentColor = isWinner ? "#4ade80" : "#f87171";
  const borderColor = "rgba(255,255,255,0.12)";

  const handleContinue = () => {
    dispatch(setShowResultScreen(false));
  };

  const handleRematch = () => {
    if (matchMode === "ranked" && !gameEndedBySurrender) return;
    dispatch(setRematchStatus(true));
    dispatch(setShowResultScreen(false));
  };

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 95000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(5, 12, 24, 0.6)",
        padding: "20px",
      }}
    >
      <motion.div
        initial={{ scale: 0.95, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
        style={{
          width: "min(94vw, 520px)",
          boxSizing: "border-box",
          padding: "24px 28px 22px",
          borderRadius: 16,
          background: "linear-gradient(160deg, #16263c 0%, #0c1626 100%)",
          border: "1px solid " + borderColor,
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
          color: "white",
        }}
      >
        {/* Victory/Defeat Title */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 180, damping: 18 }}
          style={{
            fontSize: "30px",
            fontWeight: 900,
            letterSpacing: "4px",
            marginBottom: 16,
            textAlign: "center",
            color: "white",
            textTransform: "uppercase",
            fontFamily: "Share Tech Mono, monospace",
          }}
        >
          {isWinner ? "VICTORY" : "DEFEAT"}
        </motion.div>

        {/* Player Card - mirrors OpponentCard from PregameRoll */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 150, damping: 18 }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            width: "100%",
            boxSizing: "border-box",
            padding: "14px 16px",
            borderRadius: 14,
            background: "linear-gradient(135deg, rgba(49,77,112,0.9), rgba(17,31,49,0.95))",
            border: "1px solid rgba(120,170,220,0.4)",
            boxShadow: "0 10px 26px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12)",
            textAlign: "left",
          }}
        >
          {/* Leader Artwork */}
          <div
            style={{
              width: 128,
              height: 128,
              flexShrink: 0,
              borderRadius: 12,
              overflow: "hidden",
              background: "radial-gradient(circle at 50% 35%, rgba(98,150,210,0.35), rgba(8,16,28,0.85))",
              border: "1px solid rgba(255,255,255,0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {myLeader ? (
              <Leader
                name={myLeader}
                active
                width={128}
                height={128}
                side="self"
              />
            ) : (
              <span style={{ fontSize: 12, color: "#9fb3c8" }}>Loading...</span>
            )}
          </div>

          {/* Info Panel */}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 800,
                lineHeight: 1.2,
                marginTop: 2,
                overflowWrap: "anywhere",
              }}
            >
              {myName || "Player"}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 10,
              }}
            >
              {classInfo.icon ? (
                <img
                  src={classInfo.icon}
                  alt={classInfo.label}
                  style={{
                    width: 38,
                    height: 38,
                    objectFit: "contain",
                    filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.6))",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 16,
                    color: "#9fb3c8",
                  }}
                >
                  ?
                </div>
              )}
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "#9fb3c8",
                    textTransform: "uppercase",
                    letterSpacing: 0.8,
                  }}
                >
                  Class
                </div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: classInfo.color,
                    lineHeight: 1.25,
                  }}
                >
                  {classInfo.label}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* ELO Change Section */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 180, damping: 18 }}
          style={{
            marginTop: 16,
            padding: "18px 24px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.4, type: "spring", stiffness: 200, damping: 14 }}
            style={{
              fontSize: "40px",
              fontWeight: 900,
              color: accentColor,
              fontFamily: "Share Tech Mono, monospace",
              marginBottom: 4,
              lineHeight: 1,
              textAlign: "center",
            }}
          >
            {isWinner ? "+" : ""}{eloChange !== 0 ? eloChange : (isWinner ? 25 : -25)}
          </motion.div>
          
          <div style={{ fontSize: "13px", color: "#cbd5e1", fontWeight: 500, textAlign: "center" }}>
            Total ELO: <span style={{ 
              color: "white", 
              fontWeight: 700, 
              fontSize: "16px", 
              fontFamily: "Share Tech Mono, monospace",
              marginLeft: "6px"
            }}>
              {myElo !== undefined && myElo !== null ? myElo : (eloChange !== 0 ? 1000 + (isWinner ? 25 : -25) : 1000)}
            </span>
          </div>
        </motion.div>

        {/* Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          style={{
            marginTop: 16,
            display: "flex",
            gap: 12,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          <motion.button
            onClick={handleRematch}
            disabled={matchMode === "ranked" && !gameEndedBySurrender}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            style={{
              padding: "14px 32px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.05)",
              color: "white",
              fontSize: "14px",
              fontWeight: 700,
              fontFamily: "Share Tech Mono, monospace",
              textTransform: "uppercase",
              letterSpacing: "1.5px",
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
              minWidth: 160,
            }}
          >
            REMATCH
          </motion.button>
          <motion.button
            onClick={handleContinue}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            style={{
              padding: "14px 40px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg, #3a4a5e, #2c3e50)",
              color: "white",
              fontSize: "14px",
              fontWeight: 700,
              fontFamily: "Share Tech Mono, monospace",
              textTransform: "uppercase",
              letterSpacing: "1.5px",
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
              minWidth: 160,
            }}
          >
            CONTINUE
          </motion.button>
        </motion.div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export default ResultScreen;