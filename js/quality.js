// Quality tiers from the Sunwake plan. Auto starts on Medium and steps
// down when frame time stays high, then back up only after a calm stretch.

const KEY = "sunwake-lagoon-settings";

export const PRESETS = {
  low: {
    dprCap: 1,
    renderScale: 0.75,
    shadow: 1024,
    shadowEvery: 2,
    shadowRadius: 1,
    soft: false,
    reflectionScale: 0.34,
    refraction: false,
    refractionScale: 0,
    caustics: 0,
    bloom: 0,
    splashes: 8,
    fish: false,
    contact: false,
    chevrons: 6,
    detail: false,
    normalScale: 0.35,
    frondShadow: false,
  },
  med: {
    dprCap: 1,
    renderScale: 1,
    shadow: 2048,
    shadowEvery: 2,
    shadowRadius: 2,
    soft: true,
    reflectionScale: 0.5,
    refraction: true,
    refractionScale: 0.5,
    caustics: 0.72,
    bloom: 0.2,
    splashes: 16,
    fish: true,
    contact: true,
    chevrons: 10,
    detail: true,
    normalScale: 0.85,
    frondShadow: false,
  },
  high: {
    dprCap: 1.6,
    renderScale: 1,
    shadow: 2048,
    shadowEvery: 1,
    shadowRadius: 3.2,
    soft: true,
    reflectionScale: 0.85,
    refraction: true,
    refractionScale: 0.85,
    caustics: 1,
    bloom: 0.32,
    splashes: 28,
    fish: true,
    contact: true,
    chevrons: 12,
    detail: true,
    normalScale: 1.15,
    frondShadow: true,
  },
};

const ORDER = ["low", "med", "high"];

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { quality: "auto", mute: false, seenHint: false };
    const data = JSON.parse(raw);
    return {
      quality: data.quality || "auto",
      mute: !!data.mute,
      seenHint: !!data.seenHint,
    };
  } catch {
    return { quality: "auto", mute: false, seenHint: false };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* private mode */
  }
}

export function createQuality(settings) {
  const q = {
    mode: settings.quality || "auto",
    tierName: "med",
    tier: PRESETS.med,
    samples: [],
    goodWindows: 0,
    lockUntil: 0,
    fps: 0,
    frameMs: 0,
    showFps: false,
  };
  applyMode(q, q.mode === "auto" ? "med" : q.mode);
  return q;
}

export function cycleQuality(q, settings) {
  const modes = ["low", "med", "high", "auto"];
  const i = modes.indexOf(q.mode);
  q.mode = modes[(i + 1) % modes.length];
  settings.quality = q.mode;
  saveSettings(settings);
  if (q.mode !== "auto") applyMode(q, q.mode);
  else applyMode(q, q.tierName || "med");
  q.samples.length = 0;
  q.goodWindows = 0;
  q.lockUntil = performance.now() + 2500;
  return q.mode;
}

export function noteFrame(q, ms, now) {
  q.frameMs = ms;
  q.fps = ms > 0 ? 1000 / ms : 0;
  if (q.mode !== "auto") return;
  if (now < q.lockUntil) return;
  q.samples.push(ms);
  if (q.samples.length < 40) return;
  const arr = q.samples.slice().sort((a, b) => a - b);
  const avg = arr.reduce((s, v) => s + v, 0) / arr.length;
  const p90 = arr[Math.min(arr.length - 1, Math.floor(arr.length * 0.9))];
  q.samples.length = 0;
  const idx = ORDER.indexOf(q.tierName);
  if (avg > 19 || p90 > 25) {
    if (idx > 0) {
      applyMode(q, ORDER[idx - 1]);
      q.goodWindows = 0;
      q.lockUntil = now + 5000;
    }
    return;
  }
  if (avg < 14 && p90 < 18) {
    q.goodWindows += 1;
    if (q.goodWindows >= 3 && idx < ORDER.length - 1) {
      applyMode(q, ORDER[idx + 1]);
      q.goodWindows = 0;
      q.lockUntil = now + 5000;
    }
  } else {
    q.goodWindows = 0;
  }
}

function applyMode(q, name) {
  q.tierName = name;
  q.tier = PRESETS[name];
}

export function qualityLabel(q) {
  if (q.mode === "auto") return `Auto · ${cap(q.tierName)}`;
  return cap(q.mode);
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
