import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { socket } from "../../sockets";
import {
  confirmMulligan,
  dealOpeningHand,
  reorderMulliganHand,
} from "../../redux/CardSlice";
import { artImage, artThumb } from "../../decks/getCards";
import CardInspector from "../deckbuilder/CardInspector";

const RESEND_MS = 2000;

const buttonStyle = {
  padding: "10px 24px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.18)",
  color: "white",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
};

// Automated opening hand + ordered mulligan (manual mode): both players deal 4
// cards once the first player is decided, the first player chooses keep or
// mulligan, then the second player chooses. Large card faces are shown only for
// this phase. The second player receives 3 evo points when they finish.
export default function Mulligan() {
  const dispatch = useDispatch();
  const gameMode = useSelector((s) => s.gameState.gameMode);
  const automated = gameMode === "automated";
  const room = useSelector((s) => s.card.room);
  const firstPlayer = useSelector((s) => s.card.firstPlayer);
  const openingHandDealt = useSelector((s) => s.card.openingHandDealt);
  const mulliganDone = useSelector((s) => s.card.mulliganDone);
  const enemyMulliganDone = useSelector((s) => s.card.enemyMulliganDone);
  const enemyMulliganKept = useSelector((s) => s.card.enemyMulliganKept);
  const mulliganAck = useSelector((s) => s.card.mulliganAck);
  const hand = useSelector((s) => s.card.hand);
  const deck = useSelector((s) => s.card.deck);
  const evoPoints = useSelector((s) => s.card.evoPoints);
  const myArt = useSelector((s) => s.card.myArt);
  // Hand indices in the order the player clicked them; 1 = first card.
  const [clickedOrder, setClickedOrder] = useState([]);
  // Index of the card currently being hovered over, for preview display.
  const [hoveredCardIdx, setHoveredCardIdx] = useState(null);

  useEffect(() => {
    setClickedOrder([]);
  }, [hand]);

  const toggleCardOrder = (i) => {
    setClickedOrder((prev) =>
      prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
    );
  };

  const handleKeep = () => {
    if (clickedOrder.length > 0) {
      const orderedIndices = [
        ...clickedOrder,
        ...hand.map((_, i) => i).filter((i) => !clickedOrder.includes(i)),
      ];
      dispatch(reorderMulliganHand(orderedIndices));
    }
    dispatch(confirmMulligan(false));
  };

  const handleMulligan = () => {
    dispatch(confirmMulligan({ redraw: true, mulliganIndices: clickedOrder }));
  };

  useEffect(() => {
    if (automated || !room || !firstPlayer) return;
    if (openingHandDealt || mulliganDone) return;
    dispatch(dealOpeningHand());
  }, [automated, room, firstPlayer, openingHandDealt, mulliganDone, dispatch]);

  useEffect(() => {
    if (automated || !room || !mulliganDone || mulliganAck) return undefined;
    const send = () => {
      const updates = [
        { type: "hand", data: hand },
        { type: "deckSize", data: deck.length },
        { type: "mulliganDone", data: true },
      ];
      if (firstPlayer === "enemy") {
        updates.push({ type: "evoPoints", data: evoPoints });
      }
      socket.emit("send msg", { type: "mulliganDone", updates, room });
    };
    const id = setInterval(send, RESEND_MS);
    return () => clearInterval(id);
  }, [
    automated,
    room,
    mulliganDone,
    mulliganAck,
    hand,
    deck.length,
    firstPlayer,
    evoPoints,
  ]);

  const inMulligan =
    !automated &&
    !!room &&
    !!firstPlayer &&
    openingHandDealt &&
    !(mulliganDone && enemyMulliganDone);

  if (!inMulligan) return null;

  const matchesFirst = firstPlayer === "self";
  // Player 2 may only choose after Player 1 has fully completed their mulligan.
  // enemyMulliganDone is reset per game (and receiveMulliganDone ignores
  // updates until the opening hand is dealt), so it's safe to rely on it even
  // if the optional kept/mulliganed label data wasn't restored after a refresh.
  const canChoose = !mulliganDone && (matchesFirst || enemyMulliganDone);
  const canReorder = !mulliganDone;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 96000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(5, 12, 24, 0.78)",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(96vw, 1080px)",
          boxSizing: "border-box",
          padding: "24px 30px 24px",
          borderRadius: 16,
          background: "linear-gradient(160deg, #16263c 0%, #0c1626 100%)",
          border: "1px solid rgba(120, 170, 220, 0.35)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
          color: "white",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 0.5 }}>
          Mulligan
        </div>
        <div style={{ marginTop: 4, fontSize: 13, color: "#9fb3c8" }}>
          You go {matchesFirst ? "first" : "second"}
        </div>

        {!mulliganDone ? (
          <>
            <div
              style={{
                display: "flex",
                gap: 20,
                justifyContent: "center",
                flexWrap: "wrap",
                margin: "24px 0 18px",
              }}
            >
              {hand.map((card, i) => {
                const orderIdx = clickedOrder.indexOf(i);
                return (
                <div
                  key={`${card}-${i}`}
                  onClick={() => {
                    if (canReorder) toggleCardOrder(i);
                  }}
                  onMouseEnter={() => setHoveredCardIdx(i)}
                  onMouseLeave={() => setHoveredCardIdx(null)}
                  style={{
                    position: "relative",
                    width: "clamp(150px, 18vw, 230px)",
                    cursor: canReorder ? "pointer" : "default",
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      aspectRatio: "110 / 150",
                      borderRadius: 12,
                      overflow: "hidden",
                      border: "1px solid rgba(255,255,255,0.14)",
                      background: "rgba(0,0,0,0.35)",
                      boxShadow:
                        orderIdx >= 0
                          ? "0 0 0 2px #1565c0, 0 14px 34px rgba(0,0,0,0.55)"
                          : "0 14px 34px rgba(0,0,0,0.55)",
                    }}
                  >
                    <img
                      src={artImage(card, myArt)}
                      alt={card}
                      title={card}
                      draggable={false}
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallback) return;
                        img.dataset.fallback = "1";
                        img.src = artThumb(card, myArt);
                      }}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </div>
                  {orderIdx >= 0 && (
                    <div
                      style={{
                        position: "absolute",
                        top: -8,
                        right: -8,
                        minWidth: 26,
                        height: 26,
                        padding: "0 6px",
                        borderRadius: 13,
                        background: "#1565c0",
                        border: "2px solid #ffffff",
                        color: "#ffffff",
                        fontFamily: "Noto Serif JP, serif",
                        fontSize: 16,
                        fontWeight: 800,
                        lineHeight: 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 1002,
                        pointerEvents: "none",
                        textShadow: "0 1px 3px rgba(0,0,0,0.95)",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.85)",
                      }}
                    >
                      {orderIdx + 1}
                    </div>
                  )}
                </div>
                );
              })}
            </div>

            {hoveredCardIdx !== null && (
              <div
                style={{
                  position: "fixed",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  // right: 0,
                  zIndex: 99999,
                  pointerEvents: "none",
                  background:
                    "linear-gradient(180deg, rgba(30,36,47,0.99) 0%, rgba(18,22,30,0.99) 100%)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    padding: "17px 19px",
                    boxSizing: "border-box",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      width: "600px",
                      marginLeft: 0,
                      display: "flex",
                      flexDirection: "column",
                      overflow: "hidden",
                      maxHeight: "calc(100vh - 38px)",
                      flexShrink: 0,
                      flexGrow: 0,
                      textAlign: "left",
                    }}
                  >
                    <CardInspector
                      name={hand[hoveredCardIdx]}
                      cardNo={myArt[hand[hoveredCardIdx]]}
                      readOnly
                      imageMaxHeight="46vh"
                      fitEffect
                      gameStyle
                      nameScale={1.1}
                      effectScale={1.1}
                      effectPadding="17px 19px"
                    />
                  </div>
                </div>
              </div>
            )}

            {canChoose ? (
              <>
                <div style={{ fontSize: 14, color: "#cfd8e3" }}>
                  Click cards to reorder. Then keep your hand or mulligan for 4
                  new cards.
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: 14,
                    marginTop: 16,
                  }}
                >
                  <button
                    type="button"
                    onClick={handleKeep}
                    style={{ ...buttonStyle, background: "#2c7be5" }}
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={handleMulligan}
                    style={{ ...buttonStyle, background: "#8a3a3a" }}
                  >
                    Mulligan
                  </button>
                </div>
                {firstPlayer === "enemy" && enemyMulliganKept !== null && (
                  <div
                    style={{
                      marginTop: 10,
                      fontSize: 13,
                      color: enemyMulliganKept ? "#4ade80" : "#f87171",
                      fontWeight: 600,
                    }}
                  >
                    Player 1 {enemyMulliganKept ? "kept" : "mulliganed"} their
                    opening hand.
                  </div>
                )}
                {firstPlayer === "enemy" && (
                  <div
                    style={{
                      marginTop: 12,
                      fontSize: 12,
                      color: "#9fb3c8",
                    }}
                  >
                    You will start with 3 evolve points.
                  </div>
                )}
              </>
            ) : (
              <div
                style={{
                  fontSize: 14,
                  color: "#9fb3c8",
                  minHeight: 22,
                  marginTop: 16,
                }}
              >
                Waiting for Player 1 to finish mulligan...
              </div>
            )}
          </>
        ) : (
          <div
            style={{
              marginTop: 24,
              fontSize: 14,
              color: "#9fb3c8",
              minHeight: 22,
            }}
          >
            Waiting for opponent to finish their mulligan...
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
