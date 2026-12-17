import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { socket, playerId } from "../../sockets";
import {
  advancePregameRound,
  chooseFirstPlayer,
  rollPregameDice,
} from "../../redux/CardSlice";
import { DiceFace } from "./DiceRoll";
import Leader from "../ui/Leader";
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
export default function PregameRoll() {
  const dispatch = useDispatch();
  const gameMode = useSelector((s) => s.gameState.gameMode);
  const automated = gameMode === "automated";
  const room = useSelector((s) => s.card.room);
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

  const active = !automated && !!room && !firstPlayer;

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

  useEffect(() => {
    if (!active) return;
    if (myRoll && myRoll.round === pregameRound) return;
    const value = 1 + Math.floor(Math.random() * 6);
    dispatch(rollPregameDice({ round: pregameRound, value }));
  }, [active, pregameRound, myRoll, dispatch]);

  useEffect(() => {
    if (!active || !isTie) return;
    dispatch(advancePregameRound());
  }, [active, isTie, dispatch]);

  // Keep re-sending our identity (class + leader) while the roll is undecided
  // so a late-joining opponent always has it before choosing first/second.
  useEffect(() => {
    if (!active || !room) return undefined;
    const send = () => {
      if (myLeader) {
        socket.emit("send msg", { type: "leader", data: myLeader, room });
      }
      if (myDeckClass) {
        socket.emit("send msg", {
          type: "deckClass",
          data: myDeckClass,
          room,
        });
      }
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

  // Keep re-sending our roll until the first player is decided so a lost
  // initial message (or a late joiner) still converges.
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

  if (!active) return null;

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
