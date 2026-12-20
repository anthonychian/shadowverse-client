import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { classForLeader } from "../../decks/classLeaders";
import { CLASS_LABELS, CLASS_COLORS } from "../deckbuilder/theme";
import { SVGDB_LEADER_PORTRAIT } from "../ui/leaderIds";

// Leader PNG assets (existing leader art used in Game)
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

// Class icon logos (existing assets)
import forestImg from "../../assets/logo/forest.png";
import swordImg from "../../assets/logo/sword.png";
import runeImg from "../../assets/logo/rune.png";
import dragonImg from "../../assets/logo/dragon.png";
import abyssImg from "../../assets/logo/abyss.png";
import havenImg from "../../assets/logo/haven.png";
import idolmasterImg from "../../assets/logo/idolmaster.png";
import umamusumeImg from "../../assets/logo/umamusume.png";
import vanguardImg from "../../assets/logo/vanguard.png";
import priconneImg from "../../assets/logo/priconne.webp";
import grandblueImg from "../../assets/logo/grandblue.png";

// Resolve a leader's texture URL: prefer the SVGDB leader portrait URL; fall
// back to the bundled local PNG if available; return null if neither exists
// — do NOT fall back to Galmieux, that would show the wrong leader.
const leaderImageUrl = (name) => {
  const svgdb = SVGDB_LEADER_PORTRAIT[name];
  if (svgdb) return svgdb;
  const local = LEADER_BY_NAME_LOCAL[name];
  return local || null;
};

const leaderImageFallback = (name) => {
  // On load failure, return null rather than Galmieux to avoid showing
  // the wrong leader art.
  return null;
};

// Local leader PNG assets (bundled fallbacks for leaders without an SVGDB URL).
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

const CLASS_ICON_BY_KEY = {
  forest: forestImg,
  sword: swordImg,
  rune: runeImg,
  dragon: dragonImg,
  abyss: abyssImg,
  haven: havenImg,
  idolmaster: idolmasterImg,
  umamusume: umamusumeImg,
  vanguard: vanguardImg,
  priconne: priconneImg,
  grandblue: grandblueImg,
};

const classKey = (deckClass, leader) =>
  (deckClass || classForLeader(leader) || "").toLowerCase();

// Makes the canvas clear to transparent so nothing black shows around the
// leader portraits on the sides.
function ClearColor() {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    gl.setClearColor(0x000000, 0);
    gl.setClearAlpha(0);
  }, [gl]);
  return null;
}

// Keeps the orthographic frustum 1:1 with viewport pixels so leader sizing is
// predictable (1 three.js unit = 1 screen pixel, 0,0 = screen center).
function OrthoFit() {
  const { size, camera } = useThree();
  useFrame(() => {
    if (!camera || !camera.isOrthographicCamera) return;
    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
  });
  return null;
}

// Floating ambient particles (pixel units).
function Particles() {
  const { size } = useThree();
  const count = 140;
  const geoRef = useRef();
  const pos = useRef(new Float32Array(count * 3)).current;
  const col = useRef(new Float32Array(count * 3)).current;
  const speed = useRef(new Float32Array(count)).current;
  const init = useRef(false);
  if (!init.current) {
    init.current = true;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      pos[i3] = (Math.random() - 0.5) * size.width * 1.15;
      pos[i3 + 1] = (Math.random() - 0.5) * size.height * 1.15;
      pos[i3 + 2] = (Math.random() - 0.5) * 400;
      const v = 0.6 + Math.random() * 0.4;
      col[i3] = v;
      col[i3 + 1] = v;
      col[i3 + 2] = v;
      speed[i] = 0.15 + Math.random() * 0.4;
    }
  }
  useFrame((state) => {
    if (!geoRef.current) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += speed[i];
      if (pos[i * 3 + 1] > size.height / 2 + 40) pos[i * 3 + 1] = -size.height / 2 - 40;
      pos[i * 3] += Math.sin(t + i) * 0.06;
    }
    geoRef.current.attributes.position.needsUpdate = true;
  });
  return (
    <points>
      <bufferGeometry ref={geoRef}>
        <bufferAttribute attach="attributes-position" count={count} array={pos} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={col} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        size={2.5}
        transparent
        opacity={0.55}
        vertexColors
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// A glowing additive ring behind a leader.
function GlowRing({ color, scale = 1 }) {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[scale, scale, scale]}
    >
      <circleGeometry args={[1, 64]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.18}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// One huge leader card facing its opponent.
// The leader portrait is rendered as an HTML image via drei's Html so SVGDB
// URLs load exactly like they do in Leader.js during the dice roll (no CORS
// texture restrictions). Glow and decoration are Three.js meshes.
function LeaderCard({ name, side, classColor, x }) {
  const { size } = useThree();
  const [src, setSrc] = useState(leaderImageUrl(name));
  const htmlRef = useRef();
  const glowRef = useRef();
  const decorRef = useRef();
  const bobOffset = useRef(Math.random() * Math.PI * 2);

  const leaderW = size.width * 0.26;
  const leaderH = size.height * 0.72;

  // Try the SVGDB URL first, fall back to this leader's local bundled PNG on
  // error — same resolution logic as Leader.js in Game.
  useEffect(() => {
    const img = new Image();
    img.src = leaderImageUrl(name);
    img.onload = () => setSrc(leaderImageUrl(name));
    img.onerror = () => setSrc(leaderImageFallback(name));
  }, [name]);

  useFrame((state) => {
    if (!htmlRef.current || !glowRef.current || !decorRef.current) return;
    const t = state.clock.elapsedTime;
    const dir = side === "self" ? 1 : -1;
    const y = Math.sin(t * 1.6 + bobOffset.current) * 14;
    const z = Math.sin(t * 0.9 + bobOffset.current) * 12;
    const rz = Math.sin(t * 1.1 + bobOffset.current) * 0.018;
    const ry = dir * 0.05;
    htmlRef.current.object3D.position.set(x, y, z);
    htmlRef.current.object3D.rotation.set(0, ry, rz);
    glowRef.current.position.set(x, y, z);
    glowRef.current.rotation.set(-Math.PI / 2, ry, rz);
    decorRef.current.position.set(x, -leaderH / 2 - 12 + y, 1 + z);
    decorRef.current.rotation.set(0, ry, rz);
  });

  return (
    <>
      <mesh
        ref={glowRef}
        scale={[1.5, 1.5, 1.5]}
      >
        <circleGeometry args={[1, 64]} />
        <meshBasicMaterial
          color={classColor}
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <Html
        ref={htmlRef}
        position={[x, 0, 0]}
        sprite={true}
        transform={["translate(-50%, -50%)"]}
      >
        <div
          style={{
            width: leaderW,
            height: leaderH,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {src && (
            <img
              key={src}
              src={src}
              alt="Leader"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.5))",
              }}
            />
          )}
        </div>
      </Html>
      <mesh
        ref={decorRef}
        position={[x, -leaderH / 2 - 12, 1]}
        scale={[leaderW * 0.5, leaderH * 0.14, 1]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color={classColor}
          transparent
          opacity={0.3}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

export default function PregameAnimation3D({
  myName,
  myDeckClass,
  myLeader,
  enemyName,
  enemyDeckClass,
  enemyLeader,
  winner,
  onComplete,
}) {
  const [delayReady, setDelayReady] = useState(false);
  const [showing, setShowing] = useState(false);

  // Brief delay so leader textures (loaded by LeaderCard via Image elements,
  // same method as Leader.js in Game) have time to fetch before revealing.
  useEffect(() => {
    const t = setTimeout(() => setDelayReady(true), 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!delayReady) return undefined;
    setShowing(true);
    const t = setTimeout(() => {
      onComplete?.();
    }, 3000);
    return () => clearTimeout(t);
  }, [delayReady, onComplete]);

  if (!showing) return null;

  const mk = classKey(myDeckClass, myLeader);
  const ek = classKey(enemyDeckClass, enemyLeader);
  const myColor = CLASS_COLORS[mk] || "#cfd8e3";
  const enemyColor = CLASS_COLORS[ek] || "#cfd8e3";
  const myLabel = CLASS_LABELS[mk] || mk || "Unknown";
  const enemyLabel = CLASS_LABELS[ek] || ek || "Unknown";
  const myIcon = CLASS_ICON_BY_KEY[mk] || null;
  const enemyIcon = CLASS_ICON_BY_KEY[ek] || null;

  // Leaders sit at 32% / 68% of screen width; sized 28% wide x 72% tall so the
  // full portrait is always visible with margins on all sides.
  const w = window.innerWidth;
  const selfX = -w * 0.32;
  const enemyX = w * 0.32;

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
      }}
    >
      <Canvas
        orthographic
        gl={{ antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }}
        style={{
          position: "absolute",
          inset: 0,
          width: "100vw",
          height: "100vh",
          display: "block",
          backgroundColor: "transparent",
        }}
      >
        <OrthoFit />
        <ClearColor />
        <ambientLight intensity={0.85} />        <pointLight
          position={[-400, 100, 200]}
          intensity={1.4}
          color={myColor}
          decay={0}
        />
        <pointLight
          position={[400, 100, 200]}
          intensity={1.4}
          color={enemyColor}
          decay={0}
        />
        <Particles />
        <LeaderCard name={myLeader} side="self" classColor={myColor} x={selfX} />
        <LeaderCard
          name={enemyLeader}
          side="enemy"
          classColor={enemyColor}
          x={enemyX}
        />
      </Canvas>

      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: 24,
          color: "#fff",
          fontFamily:
            "'Noto Serif JP', 'Share Tech Mono', Georgia, serif",
        }}
      >
        <motion.h2
          style={{
            margin: 0,
            fontSize: 20,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#78aadc",
            textShadow: "0 0 24px rgba(120,170,220,0.5)",
            fontWeight: 700,
            marginBottom: 10,
          }}
        >
          READY
        </motion.h2>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 34,
            marginTop: 8,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              textAlign: "left",
            }}
          >
            <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", color: "#9fb3c8", fontWeight: 700, marginBottom: 2 }}>YOU</div>
            <div
              style={{
                fontSize: 27,
                fontWeight: 800,
                lineHeight: 1.1,
                color: "#fff",
                textShadow: "0 2px 16px rgba(0,0,0,0.7)",
                marginBottom: 10,
              }}
            >
              {myName || "Player 1"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-start" }}>
              {myIcon && (
                <img
                  src={myIcon}
                  alt={myLabel}
                  style={{
                    width: 34,
                    height: 34,
                    objectFit: "contain",
                    filter: `drop-shadow(0 2px 10px ${myColor}80)`,
                  }}
                />
              )}
              <div style={{ fontSize: 13, fontWeight: 700, color: myColor, letterSpacing: 0.4, textShadow: `0 0 14px ${myColor}60` }}>
                {myLabel}
              </div>
            </div>
          </div>
          <div
            style={{
              width: 62,
              height: 62,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "radial-gradient(circle, rgba(255,210,60,0.25), rgba(255,120,120,0.15))",
              border: "2px solid rgba(255,210,60,0.4)",
              boxShadow: "0 0 34px rgba(255,210,60,0.35), inset 0 0 30px rgba(255,210,60,0.15)",
            }}
          >
            <span style={{ fontSize: 30, fontWeight: 900, color: "#ffd23c", textShadow: "0 0 24px rgba(255,210,60,0.7)", letterSpacing: 1 }}>VS</span>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              textAlign: "right",
            }}
          >
            <div style={{ fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase", color: "#9fb3c8", fontWeight: 700, marginBottom: 2 }}>OPPONENT</div>
            <div
              style={{
                fontSize: 27,
                fontWeight: 800,
                lineHeight: 1.1,
                color: "#fff",
                textShadow: "0 2px 16px rgba(0,0,0,0.7)",
                marginBottom: 10,
              }}
            >
              {enemyName || "Opponent"}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
              {enemyIcon && (
                <img
                  src={enemyIcon}
                  alt={enemyLabel}
                  style={{
                    width: 34,
                    height: 34,
                    objectFit: "contain",
                    filter: `drop-shadow(0 2px 10px ${enemyColor}80)`,
                  }}
                />
              )}
              <div style={{ fontSize: 13, fontWeight: 700, color: enemyColor, letterSpacing: 0.4, textShadow: `0 0 14px ${enemyColor}60` }}>
                {enemyLabel}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
