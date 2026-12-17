let audioCtx = null;
let titleTimer = null;
let baseTitle = null;
let flashOn = false;

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

export function primeJoinChime() {
  if (typeof window === "undefined") return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

export function playJoinChime() {
  if (typeof window === "undefined") return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const play = () => {
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = now + i * 0.13;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  };

  if (ctx.state === "suspended") {
    ctx.resume().then(play).catch(() => {});
  } else {
    play();
  }
}

function stopTitleFlash() {
  if (titleTimer) {
    clearInterval(titleTimer);
    titleTimer = null;
  }
  if (baseTitle !== null) {
    document.title = baseTitle;
    baseTitle = null;
  }
  document.removeEventListener("visibilitychange", handleTitleVisibility);
  window.removeEventListener("focus", stopTitleFlash);
}

function handleTitleVisibility() {
  if (!document.hidden) stopTitleFlash();
}

function startTitleFlash() {
  if (typeof document === "undefined" || !document.hidden) return;
  stopTitleFlash();
  baseTitle = document.title || "Shadowverse";
  flashOn = false;

  const tick = () => {
    flashOn = !flashOn;
    document.title = flashOn ? "Opponent joined! - Shadowverse" : baseTitle;
  };

  tick();
  titleTimer = setInterval(tick, 1000);
  document.addEventListener("visibilitychange", handleTitleVisibility);
  window.addEventListener("focus", stopTitleFlash);
}

export function alertOpponentJoined() {
  playJoinChime();
  startTitleFlash();
}
