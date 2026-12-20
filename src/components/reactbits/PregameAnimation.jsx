import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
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
import imageAlbert from "../../assets/leaders/Albert.png";
import imageAnisage from "../../assets/leaders/Anisage.png";
import imageBunny from "../../assets/leaders/Bunny.png";
import imageCC from "../../assets/leaders/CC.png";
import imageCeridwen from "../../assets/leaders/Ceridwen.png";
import imageDaria from "../../assets/leaders/Daria.png";
import imageForte from "../../assets/leaders/Forte.png";
import imageGalmieux from "../../assets/leaders/Galmieux.png";
import imageIcy from "../../assets/leaders/Icy.png";
import imageJeanne from "../../assets/leaders/Jeanne.png";
import imageKuon from "../../assets/leaders/Kuon.png";
import imageLishenna from "../../assets/leaders/Lishenna.png";
import imageManhattenCafe from "../../assets/leaders/ManhattenCafe.png";
import imageMaru from "../../assets/leaders/Maru.png";
import imageMio from "../../assets/leaders/Mio.png";
import imageMono from "../../assets/leaders/Mono.png";
import imageRin from "../../assets/leaders/Rin.png";
import imageRola from "../../assets/leaders/Rola.png";
import imageSekka from "../../assets/leaders/Sekka.png";
import imageSiLong from "../../assets/leaders/SiLong.png";
import imageUzuki from "../../assets/leaders/Uzuki.png";
import imageVania from "../../assets/leaders/Vania.png";
import imageVanguard from "../../assets/leaders/Vanguard.png";
import { CLASS_COLORS, CLASS_LABELS } from "../deckbuilder/theme";
import { classForLeader } from "../../decks/classLeaders";
import { SVGDB_LEADER_PORTRAIT } from "../ui/leaderIds";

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

const LEADER_BY_NAME_LOCAL = {
  Albert: imageAlbert,
  Anisage: imageAnisage,
  Bunny: imageBunny,
  CC: imageCC,
  Ceridwen: imageCeridwen,
  Daria: imageDaria,
  Forte: imageForte,
  Galmieux: imageGalmieux,
  Icy: imageIcy,
  Jeanne: imageJeanne,
  Kuon: imageKuon,
  Lishenna: imageLishenna,
  "Manhatten Cafe": imageManhattenCafe,
  Maruzensky: imageMaru,
  Mio: imageMio,
  Mono: imageMono,
  Rin: imageRin,
  Rola: imageRola,
  Sekka: imageSekka,
  SiLong: imageSiLong,
  Uzuki: imageUzuki,
  Vania: imageVania,
  Vanguard: imageVanguard,
};

const leaderImageUrl = (name) => {
  // Local bundled PNG first (same asset Leader.js uses in Game).
  const local = LEADER_BY_NAME_LOCAL[name];
  if (local) return local;
  // Fall back to SVGDB leader portrait URL for leaders without bundled PNG.
  const svgdb = SVGDB_LEADER_PORTRAIT[name];
  if (svgdb) return svgdb;
  // Return null if we don't have this leader's PNG or SVGDB URL — don't fall back
  // to Galmieux, that would show the wrong leader art.
  return null;
};

const leaderImageFallback = (name) => {
  // On load failure, return null rather than Galmieux to avoid showing
  // the wrong leader art.
  return null;
};

// Renders a leader portrait directly (no <Leader> wrapper) so SVGDB URLs and
// local PNGs resolve with explicit error fallback — no silent Galmieux fallback.
function LeaderImage({ name, side }) {
  const [src, setSrc] = useState(leaderImageUrl(name));
  useEffect(() => {
    const img = new Image();
    img.src = leaderImageUrl(name);
    img.onload = () => setSrc(leaderImageUrl(name));
    img.onerror = () => setSrc(leaderImageFallback(name));
  }, [name]);
  if (!name || !src) return null;
  return (
    <img
      key={src}
      src={src}
      alt={name}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "contain",
        display: "block",
      }}
    />
  );
}

const getClassInfo = (deckClass, leader) => {
  const key = (deckClass || classForLeader(leader) || "").toLowerCase();
  return {
    label: CLASS_LABELS[key] || key || "Unknown",
    color: CLASS_COLORS[key] || "#cfd8e3",
    icon: CLASS_ICONS[key] || null,
    bg: classBg[key] || "radial-gradient(circle at 50% 35%, rgba(98,150,210,0.35), rgba(8,16,28,0.9))",
  };
};

const classBg = {
  forest: "radial-gradient(circle at 50% 35%, rgba(60,180,90,0.35), rgba(8,16,28,0.9))",
  sword: "radial-gradient(circle at 50% 35%, rgba(180,120,50,0.35), rgba(8,16,28,0.9))",
  rune: "radial-gradient(circle at 50% 35%, rgba(120,80,200,0.35), rgba(8,16,28,0.9))",
  dragon: "radial-gradient(circle at 50% 35%, rgba(220,140,40,0.35), rgba(8,16,28,0.9))",
  abyss: "radial-gradient(circle at 50% 35%, rgba(140,50,200,0.35), rgba(8,16,28,0.9))",
  haven: "radial-gradient(circle at 50% 35%, rgba(255,200,80,0.35), rgba(8,16,28,0.9))",
  umamusume: "radial-gradient(circle at 50% 35%, rgba(255,150,180,0.35), rgba(8,16,28,0.9))",
  idolmaster: "radial-gradient(circle at 50% 35%, rgba(200,100,220,0.35), rgba(8,16,28,0.9))",
  vanguard: "radial-gradient(circle at 50% 35%, rgba(255,180,60,0.35), rgba(8,16,28,0.9))",
  priconne: "radial-gradient(circle at 50% 35%, rgba(255,140,200,0.35), rgba(8,16,28,0.9))",
  grandblue: "radial-gradient(circle at 50% 35%, rgba(60,160,255,0.35), rgba(8,16,28,0.9))",
};

const classBorder = {
  forest: "rgba(60,180,90,0.5)",
  sword: "rgba(180,120,50,0.5)",
  rune: "rgba(120,80,200,0.5)",
  dragon: "rgba(220,140,40,0.5)",
  abyss: "rgba(140,50,200,0.5)",
  haven: "rgba(255,200,80,0.5)",
  umamusume: "rgba(255,150,180,0.5)",
  idolmaster: "rgba(200,100,220,0.5)",
  vanguard: "rgba(255,180,60,0.5)",
  priconne: "rgba(255,140,200,0.5)",
  grandblue: "rgba(60,160,255,0.5)",
};

function VSDivider({ winner }) {
  return (
        <motion.div
          initial={{ scale: 0, opacity: 0, rotate: -90 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 180, damping: 12, delay: 0.8 }}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            margin: "0 24px",
          }}
        >
          <span style={{ fontSize: 28, fontWeight: 900, color: "#ffd23c", textShadow: "0 0 24px rgba(255,210,60,0.7)", letterSpacing: 1 }}>VS</span>
          {winner && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 100, damping: 15, delay: 1.0 }}
              style={{
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: 0.5,
                textTransform: "uppercase",
                color: winner === "self" ? "#4ade80" : "#f87171",
                textShadow: winner === "self" ? "0 0 12px #4ade8080" : "0 0 12px #f8717180",
              }}
            >
              {winner === "self" ? "YOU WON THE ROLL" : "OPPONENT WON THE ROLL"}
            </motion.div>
          )}
        </motion.div>
  );
}

function PregameAnimation({
  myName,
  myDeckClass,
  myLeader,
  enemyName,
  enemyDeckClass,
  enemyLeader,
  winner,
  onComplete,
}) {
  const [showContent, setShowContent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const completedRef = useRef(false);

  // Preload both leader images before revealing so nothing flashes blank.
  useEffect(() => {
    const urls = [
      leaderImageUrl(myLeader),
      leaderImageUrl(enemyLeader),
    ];
    let done = 0;
    const total = urls.length;
    urls.forEach((u) => {
      const img = new Image();
      img.src = u;
      img.onload = () => {
        done += 1;
        if (done >= total) setLoaded(true);
      };
      img.onerror = () => {
        done += 1;
        if (done >= total) setLoaded(true);
      };
    });
  }, [myLeader, enemyLeader]);

  useEffect(() => {
    if (!loaded) return undefined;
    const timer = setTimeout(() => setShowContent(true), 100);
    return () => clearTimeout(timer);
  }, [loaded]);

  useEffect(() => {
    const delay = 4500;
    const timer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [onComplete]);

  const myClassInfo = getClassInfo(myDeckClass, myLeader);
  const enemyClassInfo = getClassInfo(enemyDeckClass, enemyLeader);
  const accent = myClassInfo.color || "#cfd8e3";
  const enemyAccent = enemyClassInfo.color || "#cfd8e3";

  if (!showContent) return null;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 96000,
        background: "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Noto Serif JP', 'Share Tech Mono', Georgia, serif",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 40,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, color: "#fff", textShadow: "0 2px 16px rgba(0,0,0,0.7)", marginBottom: 10 }}>
            {myName || "Player 1"}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {myClassInfo.icon && (
              <img src={myClassInfo.icon} alt={myClassInfo.label} style={{ width: 34, height: 34, objectFit: "contain", filter: `drop-shadow(0 2px 10px ${accent}80)` }} />
            )}
            <div style={{ fontSize: 14, fontWeight: 700, color: accent, letterSpacing: 0.4, textShadow: `0 0 14px ${accent}60` }}>
              {myClassInfo.label}
            </div>
          </div>
          <div style={{ width: "90vw", height: "80vh", maxWidth: 560, maxHeight: 560, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <LeaderImage name={myLeader} side="self" />
          </div>
        </div>

        <VSDivider winner={winner} />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, color: "#fff", textShadow: "0 2px 16px rgba(0,0,0,0.7)", marginBottom: 10 }}>
            {enemyName || "Opponent"}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {enemyClassInfo.icon && (
              <img src={enemyClassInfo.icon} alt={enemyClassInfo.label} style={{ width: 34, height: 34, objectFit: "contain", filter: `drop-shadow(0 2px 10px ${enemyAccent}80)` }} />
            )}
            <div style={{ fontSize: 14, fontWeight: 700, color: enemyAccent, letterSpacing: 0.4, textShadow: `0 0 14px ${enemyAccent}60` }}>
              {enemyClassInfo.label}
            </div>
          </div>
          <div style={{ width: "90vw", height: "80vh", maxWidth: 560, maxHeight: 560, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <LeaderImage name={enemyLeader} side="enemy" />
          </div>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        style={{ position: "absolute", bottom: 60, fontSize: 14, color: "#9fb3c8", fontFamily: "'Share Tech Mono', monospace", letterSpacing: 0.5, textAlign: "center", width: "100%", pointerEvents: "none" }}
      >
        {!winner ? "Determining who goes first..." : null}
      </motion.div>
    </div>,
    document.body
  );
}

export default PregameAnimation;
