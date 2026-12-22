import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { socket, playerId } from "../../sockets";
import {
  advancePregameRound,
  chooseFirstPlayer,
  restorePregameRolls,
  rollPregameDice,
  setEnemyDeckClass,
  setEnemyIdentity,
  setEnemyLeader,
} from "../../redux/CardSlice";
import { resetEngine } from "../../redux/GameStateSlice";
import { getSavedRoom, getSavedState } from "../../sockets";
import { DiceFace } from "./DiceRoll";
import {
  savePregameState,
  getPregameState,
  clearPregameState,
  clearPendingRoll,
} from "./diceBus";
import Leader from "../ui/Leader";
import PregameAnimation from "../reactbits/PregameAnimation";
import sword from "../../assets/logo/sword.png";
import forest from "../../assets/logo/forest.png";
import abyss from "../../assets/logo/abyss.png";
import dragon from "../../assets/logo/dragon.png";
import haven from "../../assets/logo/haven.png";
import rune from "../../assets/logo/rune.png";
import umamusume from "../../assets/logo/umamusume.png";
import idolmaster from "../../assets/logo/idolmaster.png";
import vanguard from "../../assets/logo/vanguard.png";
import priconne from "../../assets/logo/priconne.webp";
import grandblue from "../../assets/logo/grandblue.png";
import { CLASS_COLORS, CLASS_LABELS } from "../deckbuilder/theme";
import { classForLeader } from "../../decks/classLeaders";

const RESEND_MS = 2000;

const CLASS_ICONS = {
  forest,
  sword,
  rune,
  dragon,
  abyss,
  haven,
  idolmaster,
  umamusume,
  vanguard,
  priconne,
  grandblue,
};

const getClassInfo = (deckClass, leader) => {
  const key = (deckClass || classForLeader(leader) || "").toLowerCase();
  return {
    label: CLASS_LABELS[key] || key || "Unknown",
    color: CLASS_COLORS[key] || "#cfd8e3",
    icon: CLASS_ICONS[key] || null,
  };
};

const buttonStyle = {
  padding: "10px 22px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.18)",
  color: "white",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
};

function OpponentCard({ name, deckClass, leader }) {
  const classInfo = getClassInfo(deckClass, leader);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        width: "100%",
        boxSizing: "border-box",
        marginTop: 0,
        padding: "14px 16px",
        borderRadius: 14,
        background:
          "linear-gradient(135deg, rgba(49,77,112,0.9), rgba(17,31,49,0.95))",
        border: "1px solid rgba(120,170,220,0.4)",
        boxShadow:
          "0 10px 26px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12)",
        textAlign: "left",
      }}
    >
      <div
        style={{
          width: 128,
          height: 128,
          flexShrink: 0,
          borderRadius: 12,
          overflow: "hidden",
          background:
            "radial-gradient(circle at 50% 35%, rgba(98,150,210,0.35), rgba(8,16,28,0.85))",
          border: "1px solid rgba(255,255,255,0.14)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {leader ? (
          <Leader
            name={leader}
            active
            width={128}
            height={128}
            side="enemy"
          />
        ) : (
          <span style={{ fontSize: 12, color: "#9fb3c8" }}>Loading...</span>
        )}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: 1.2,
            textTransform: "uppercase",
            color: "#9fb3c8",
            fontWeight: 700,
          }}
        >
          Opponent
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            lineHeight: 1.2,
            marginTop: 2,
            overflowWrap: "anywhere",
          }}
        >
          {name || "Player 2"}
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
    </div>
  );
}

function DiceBox({ label, value, rollKey, highlight }) {
  return (
    <div
      aria-label={value ? `${label} rolled ${value}` : `${label} rolling`}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        width: 170,
      }}
    >
      <motion.div
        key={rollKey || "empty"}
        initial={rollKey ? { rotate: -200, scale: 0.4, opacity: 0 } : false}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        style={{
          width: 84,
          height: 84,
          borderRadius: 14,
          background: value
            ? "linear-gradient(145deg, #ffffff 0%, #dde2ea 100%)"
            : "rgba(255,255,255,0.12)",
          boxShadow: highlight
            ? "0 0 0 3px #ffd54f, 0 10px 24px rgba(0,0,0,0.45)"
            : "0 10px 24px rgba(0,0,0,0.45)",
        }}
      >
        {value ? <DiceFace value={value} /> : null}
      </motion.div>
      <div style={{ color: "#cfd8e3", fontSize: 14, fontWeight: 700 }}>
        {label}
      </div>
    </div>
  );
}

// Automated pre-game roll: both clients roll immediately (ties auto re-roll),
// and the winner picks who takes the first turn. The choice gates the "Next
// Turn" button in PlayPoints so only the chosen first player can start.
export default function PregameRoll({ setPregameActive }) {
  const dispatch = useDispatch();
  const gameMode = useSelector((s) => s.gameState.gameMode);
  const automated = gameMode === "automated";
  const reduxRoom = useSelector((s) => s.card.room);
  const room = reduxRoom || getSavedRoom();
  const pregameRound = useSelector((s) => s.card.pregameRound);
  const myRoll = useSelector((s) => s.card.pregameMyRoll);
  const enemyRoll = useSelector((s) => s.card.pregameEnemyRoll);
  const firstPlayer = useSelector((s) => s.card.firstPlayer);
  const firstPlayerAck = useSelector((s) => s.card.firstPlayerAck);
  const myLeader = useSelector((s) => s.card.leader);
  const myDeckClass = useSelector((s) => s.card.deckClass);
  const enemyLeader = useSelector((s) => s.card.enemyLeader);
  const enemyDeckClass = useSelector((s) => s.card.enemyDeckClass);
  const enemyName = useSelector((s) => s.card.enemyName);
  const myName = useSelector((s) => s.card.myName);
  const myAvatar = useSelector((s) => s.card.myAvatar);

  // Ref that always holds the latest myRoll so the 4s fallback timer doesn't
  // roll a fresh random dice on refresh using a stale closure (myRoll=null
  // from the render before the restore effect runs).
  const myRollRef = useRef(myRoll);
  useEffect(() => {
    myRollRef.current = myRoll;
  });

  // Read firstPlayer from persisted session state during render so a refresh
  // during mulligan skips straight to the mulligan screen instead of flashing
  // the dice roll screen while the restore effect updates Redux. Checks only
  // the current room's keys so stale keys from previous games don't block a
  // fresh game.
  const persistedFirstPlayer = (() => {
    if (!room) return null;
    const stored = getPregameState(room);
    const fp = stored && stored.firstPlayer;
    if (fp === "self" || fp === "enemy") return fp;
    const saved = getSavedState(room);
    const savedFp = saved && saved.firstPlayer;
    if (savedFp === "self" || savedFp === "enemy") return savedFp;
    return null;
  })();

  const active = !automated && !!room && !firstPlayer && !persistedFirstPlayer;
  const [animationDone, setAnimationDone] = useState(() => {
    const stored = getPregameState(room);
    return !!(stored && stored.animationDone === true);
  });
  // Bump to recompute `active` after the persisted pregame state is cleared
  // on a rematch (clearing sessionStorage alone doesn't trigger a render).
  const [, setPregameResetTick] = useState(0);
const showAnimation = active && !animationDone;
const pregameInitializedRef = useRef(false);
const prevFirstPlayerRef = useRef(firstPlayer);

// Tell Game.js whether the pregame overlay is showing so it can hide the
// board/buttons/UIs behind it. Only gate the board when pregame is actually
// active; otherwise leave the board visible.
useEffect(() => {
  setPregameActive(showAnimation);
}, [showAnimation, setPregameActive]);

// Reset animation state when a new game starts (rematch)
// When pregame becomes active with no firstPlayer decided yet, reset the
// animation so the VS screen and dice roll always show for the new game.
useEffect(() => {
    // Only treat as a rematch if firstPlayer was genuinely decided in this
    // session ("self"/"enemy"), not on a fresh page load where the ref starts
    // undefined. Otherwise a refresh would wipe the in-flight pregame rolls.
    const firstPlayerJustChangedToNull =
      (prevFirstPlayerRef.current === "self" ||
        prevFirstPlayerRef.current === "enemy") &&
      firstPlayer === null;
    prevFirstPlayerRef.current = firstPlayer;

    if (firstPlayerJustChangedToNull) {
      // Rematch: firstPlayer went from non-null to null
      pregameInitializedRef.current = false;
      // Clear old session state from the previous game so the rematch starts
      // fresh with a new animation and dice roll.
      clearPregameState(room);
      setPregameResetTick((n) => n + 1);
    }

    if (active && firstPlayer === null && !pregameInitializedRef.current) {
      pregameInitializedRef.current = true;
      const persisted = getPregameState(room);
      if (!persisted) {
        // Genuine new game with no persisted rolls: reset and animate.
        console.log("[PregameRoll] RESET EFFECT: new game -> resetting animation");
        setAnimationDone(false);
        // Clear any stale result screen state from the previous game so it
        // doesn't reappear during the new game's dice/mulligan phase.
        dispatch(resetEngine());
      }
      // If persisted state exists (refresh during dice/mulligan), leave
      // animationDone as-is (lazy-init to true from sessionStorage) so the
      // refresh does not re-animate or re-roll; the restore effect below
      // reapplies the saved rolls.
    }
  }, [active, firstPlayer, dispatch]);

  const myCurrent =
    myRoll &&
    myRoll.round === pregameRound &&
    (!myRoll.owner || myRoll.owner === playerId)
      ? myRoll
      : null;
  const enemyCurrent =
    enemyRoll &&
    enemyRoll.round === pregameRound &&
    (!enemyRoll.owner || enemyRoll.owner !== playerId)
      ? enemyRoll
      : null;
  const bothRolled = !!myCurrent && !!enemyCurrent;
  const isTie =
    bothRolled && myCurrent.value === enemyCurrent.value;
  const winner =
    bothRolled && !isTie
      ? myCurrent.value > enemyCurrent.value
        ? "self"
        : "enemy"
      : null;

// DEBUG: Log all key state values on every render
console.log("[PregameRoll] render:", {
  active,
  animationDone,
  showAnimation,
  firstPlayer,
  firstPlayerAck,
  pregameRound,
  myRoll,
  enemyRoll,
  myCurrent,
  enemyCurrent,
  bothRolled,
  isTie,
  winner,
});

  const handleAnimationComplete = () => {
    console.log("[PregameRoll] handleAnimationComplete called");
    setAnimationDone(true);
    // Clear any stale result screen state from the previous game so it
    // doesn't reappear during the new game's dice/mulligan phase.
    dispatch(resetEngine());
    // Trigger dice roll immediately after animation
    if (active && !myRoll) {
      const value = 1 + Math.floor(Math.random() * 6);
      console.log("[PregameRoll] handleAnimationComplete: rolling dice, value=", value);
      dispatch(rollPregameDice({ round: pregameRound, value }));
    } else {
      console.log("[PregameRoll] handleAnimationComplete: NOT rolling (active=", active, ", myRoll=", myRoll, ")");
    }
  };

  // ALL useEffects at the top - before any conditional returns
  // Auto-advance on tie
  useEffect(() => {
    if (!active || !isTie) return;
    dispatch(advancePregameRound());
  }, [active, isTie, dispatch]);

  // Keep re-sending our identity (class + leader) while the roll is undecided
  useEffect(() => {
    if (!active || !room) return undefined;
    const send = () => {
      socket.emit("send msg", { type: "leader", data: myLeader, room });
      socket.emit("send msg", {
        type: "deckClass",
        data: myDeckClass,
        room,
      });
      if (myName || myAvatar) {
        socket.emit("send msg", {
          type: "identity",
          data: { name: myName || "", avatar: myAvatar || "" },
          room,
        });
      }
    };
    send();
    const id = setInterval(send, RESEND_MS);
    return () => clearInterval(id);
  }, [active, room, myLeader, myDeckClass, myName, myAvatar]);

  // Field.js is unmounted while pregameActive is true, so its socket listener
  // can't process incoming identity messages. Listen here so the opponent's
  // leader, deck class, and name are received during the pregame animation.
  useEffect(() => {
    if (!active || !room) return undefined;
    const onMessage = (data) => {
      const update = data;
      switch (update?.type) {
        case "leader":
          dispatch(setEnemyLeader(update.data));
          break;
        case "deckClass":
          dispatch(setEnemyDeckClass(update.data));
          break;
        case "identity":
          if (update.data && typeof update.data === "object") {
            dispatch(
              setEnemyIdentity({
                name: update.data.name || "",
                avatar: update.data.avatar || "",
              }),
            );
          }
          break;
        default:
          break;
      }
    };
    socket.on("receive msg", onMessage);
    return () => socket.off("receive msg", onMessage);
  }, [active, room, dispatch]);

  // Keep re-sending our roll until the first player is decided
  useEffect(() => {
    if (!active || !myRoll || myRoll.round !== pregameRound) return undefined;
    const send = () =>
      socket.emit("send msg", {
        type: "pregameDice",
        data: {
          round: myRoll.round,
          value: myRoll.value,
          owner: myRoll.owner,
        },
        room,
      });
    const id = setInterval(send, RESEND_MS);
    return () => clearInterval(id);
  }, [active, room, pregameRound, myRoll]);

  // The resolved choice is re-sent until the opponent acknowledges it.
  useEffect(() => {
    if (automated || !room || !firstPlayer || firstPlayerAck) return undefined;
    const send = () =>
      socket.emit("send msg", {
        type: "firstPlayer",
        data: firstPlayer,
        room,
      });
    const id = setInterval(send, RESEND_MS);
    return () => clearInterval(id);
  }, [automated, room, firstPlayer, firstPlayerAck]);

  // Single fallback: if animation doesn't complete in 4 seconds, force proceed.
  // Depends only on `active` so the timer reliably starts when pregame begins
  // (e.g., after a rematch reset), regardless of `animationDone` state.
  useEffect(() => {
    console.log("[PregameRoll] FALLBACK EFFECT: active=", active, " animationDone=", animationDone);
    if (active) {
      console.log("[PregameRoll] FALLBACK EFFECT: starting 4s timer");
      const timer = setTimeout(() => {
        console.log("[PregameRoll] FALLBACK TIMER: fired after 4s");
        setAnimationDone(true);
        if (!myRollRef.current) {
          const value = 1 + Math.floor(Math.random() * 6);
          console.log("[PregameRoll] FALLBACK TIMER: rolling dice, value=", value);
          dispatch(rollPregameDice({ round: pregameRound, value }));
        } else {
          console.log("[PregameRoll] FALLBACK TIMER: NOT rolling (myRoll=", myRollRef.current, ")");
        }
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [active, pregameRound]);

  // Persist pregame roll state so a page refresh does not change the dice
  // values or generate a new roll. AnimationDone is persisted so a refresh
  // during the dice roll or mulligan does not replay the pregame animation.
  // Cleared once the game properly starts (handleAnimationComplete clears it
  // before a new game's animation plays).
  // Avoid saving initial empty state so we never clobber stored values before
  // the restore effect can read them.
  useEffect(() => {
    if (!room) return;
    if (!myRoll && !enemyRoll && !firstPlayer && !firstPlayerAck) return;
    savePregameState(room, {
      pregameRound,
      pregameMyRoll: myRoll,
      pregameEnemyRoll: enemyRoll,
      firstPlayer,
      firstPlayerAck,
      animationDone,
    });
  }, [room, pregameRound, myRoll, enemyRoll, firstPlayer, firstPlayerAck, animationDone]);

  // Clear the pending dice roll once firstPlayer is decided, so a refresh
  // during mulligan skips the dice roll screen entirely. DiceRoll's restore
  // effect reads sv_dice_roll: — once we're past the dice phase there's
  // nothing left to restore.
  useEffect(() => {
    if (room && firstPlayer) {
      clearPendingRoll(room);
    }
  }, [room, firstPlayer]);

  // Restore pregame rolls after a refresh so the dice values do not change
  // and no new roll is generated. Also restores a decided firstPlayer so a
  // refresh during mulligan goes straight back to the Mulligan screen.
  useEffect(() => {
    if (!room || firstPlayer || myRoll) return;
    const stored = getPregameState(room);
    if (!stored || typeof stored.pregameRound !== "number") return;
    const { pregameMyRoll, pregameEnemyRoll } = stored;
    const decided =
      stored.firstPlayer === "self" || stored.firstPlayer === "enemy";
    // Ignore stale snapshots from earlier rounds of a previous game unless the
    // snapshot already carries the decided first player.
    if (!decided && stored.pregameRound !== 0) return;
    if (!decided && !pregameMyRoll && !pregameEnemyRoll) return;
    dispatch(
      restorePregameRolls({
        pregameRound: stored.pregameRound,
        pregameMyRoll,
        pregameEnemyRoll,
        firstPlayer: stored.firstPlayer,
        firstPlayerAck: stored.firstPlayerAck,
      }),
    );
  }, [room, firstPlayer, myRoll, dispatch]);

  if (!active) return null;

  // Show the epic pregame animation BEFORE dice roll
  if (showAnimation) {
    return (
      <PregameAnimation
        myName={myName}
        myDeckClass={myDeckClass}
        myLeader={myLeader}
        enemyName={enemyName}
        enemyDeckClass={enemyDeckClass}
        enemyLeader={enemyLeader}
        winner={null}
        onComplete={handleAnimationComplete}
      />
    );
  }

  const status = isTie
    ? "Tie! Rolling again..."
    : !bothRolled
      ? "Rolling..."
      : winner === "self"
        ? "You won the roll!"
        : "Opponent won the roll";

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 95000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(5, 12, 24, 0.72)",
        backdropFilter: "blur(3px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(94vw, 520px)",
          boxSizing: "border-box",
          padding: "24px 28px 22px",
          borderRadius: 16,
          background: "linear-gradient(160deg, #16263c 0%, #0c1626 100%)",
          border: "1px solid rgba(120, 170, 220, 0.35)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
          color: "white",
          textAlign: "center",
        }}
      >
        {pregameRound > 0 ? (
          <div style={{ fontSize: 13, color: "#9fb3c8", marginBottom: 12 }}>
            Round {pregameRound + 1}
          </div>
        ) : null}
        <OpponentCard
          name={enemyName}
          deckClass={enemyDeckClass}
          leader={enemyLeader}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 24,
            margin: "20px 0 16px",
          }}
        >
          <DiceBox
            label="You"
            value={myCurrent?.value}
            rollKey={
              myCurrent ? `${myCurrent.round}:${myCurrent.value}` : null
            }
            highlight={winner === "self"}
          />
          <DiceBox
            label="Opponent"
            value={enemyCurrent?.value}
            rollKey={
              enemyCurrent
                ? `${enemyCurrent.round}:${enemyCurrent.value}`
                : null
            }
            highlight={winner === "enemy"}
          />
        </div>
        <div
          style={{
            fontSize: 15,
            fontWeight: 600,
            color: winner === "self" ? "#ffd54f" : "#cfd8e3",
          }}
        >
          {status}
        </div>
        {winner === "self" ? (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 12,
              marginTop: 16,
            }}
          >
            <button
              type="button"
              onClick={() => dispatch(chooseFirstPlayer("self"))}
              style={{ ...buttonStyle, background: "#2c7be5" }}
            >
              Go First
            </button>
            <button
              type="button"
              onClick={() => dispatch(chooseFirstPlayer("enemy"))}
              style={{ ...buttonStyle, background: "#3a4a5e" }}
            >
              Go Second
            </button>
          </div>
        ) : winner === "enemy" ? (
          <div
            style={{
              marginTop: 16,
              fontSize: 13,
              color: "#9fb3c8",
              minHeight: 22,
            }}
          >
            Waiting for opponent to choose who goes first...
          </div>
        ) : (
          <div style={{ marginTop: 16, minHeight: 22 }} />
        )}
      </div>
    </div>,
    document.body,
  );
}