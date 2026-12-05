// Atoll Current (hole 4). Hand-placed layout: a shallow tidal ring around
// a sandbar, a dry collar for the cup on the north-west shelf, a tee ramp
// at the south, a coral tube on the west, and a blowhole beside the east line.
//
// The tide runs counterclockwise: south entrance is carried east, up the
// east side, then west across the north. Aim upstream (east of the cup)
// and the current finishes the putt. Fighting it carries you past the hole.

import { clamp, lerp, smoothstep } from "./math.js";

export const WATER_Y = 0;
export const BALL_R = 0.052;

export const CUP = { x: -1.02, z: -3.18 };
export const TEE = { x: 0.0, z: 6.68 };
export const DROP = { x: 0.05, z: 4.55 };

export const BLOW = {
  x: 2.15,
  z: -4.42,
  r: 0.62,
  h: 0.2,
  period: 3.6,
  warn: 0.85,
  burst: 0.28,
};

export const HOPPER = { x: -2.38, z: 5.42, r: 0.36 };

export const TUBE_POINTS = [
  { x: -2.38, y: 0.1, z: 5.42 },
  { x: -3.2, y: 0.34, z: 4.15 },
  { x: -4.15, y: 0.5, z: 2.05 },
  { x: -4.35, y: 0.46, z: -0.15 },
  { x: -3.55, y: 0.28, z: -1.7 },
  { x: -2.15, y: 0.1, z: -2.55 },
];

// Collision rocks. Radii are the hemisphere the ball rolls over.
// Kept off the inner tide line; the reef rim and beaches carry the rest.
export const ROCKS = [
  // The sandbar itself keeps shots in the channel. These used to sit on
  // the island and block the view, so they no longer collide.
  { x: -1.55, z: 0.95, r: 0, h: 0, v: 1, tint: "coral" },
  { x: 1.15, z: 1.2, r: 0, h: 0, v: 2, tint: "reef" },
  { x: 0.15, z: 1.45, r: 0, h: 0, v: 3, tint: "reef" },
  { x: -0.85, z: -0.15, r: 0, h: 0, v: 0, tint: "coral" },
  { x: 5.85, z: -1.15, r: 0.5, h: 0.36, v: 0, tint: "reef" },
  { x: -5.65, z: 0.35, r: 0.42, h: 0.3, v: 1, tint: "coral" },
  { x: 6.85, z: 4.55, r: 0.38, h: 0.28, v: 2, tint: "reef" },
  { x: -6.35, z: 3.15, r: 0.44, h: 0.3, v: 3, tint: "reef" },
  { x: 3.55, z: -5.45, r: 0.48, h: 0.34, v: 1, tint: "reef" },
  { x: -4.65, z: -5.25, r: 0.4, h: 0.28, v: 0, tint: "coral" },
  { x: 8.35, z: -1.6, r: 0.72, h: 0.42, v: 2, tint: "reef" },
  { x: -7.85, z: 4.2, r: 0.64, h: 0.38, v: 3, tint: "reef" },
  { x: 1.85, z: 7.15, r: 0.26, h: 0.16, v: 0, tint: "coral" },
];

export const DRESSING = {
  palms: [
    { v: 0, x: -0.42, z: -0.28, rot: 0.35, s: 1.06 },
    { v: 1, x: 0.98, z: 0.38, rot: 1.85, s: 0.94 },
    { v: 2, x: -0.92, z: 0.78, rot: 2.7, s: 1.0 },
    { v: 3, x: 0.28, z: -1.02, rot: 0.15, s: 0.86 },
    { v: 1, x: 6.15, z: 2.05, rot: -0.7, s: 0.8 },
  ],
  hut: { x: 6.15, z: 3.25, rot: Math.atan2(-6.15, -3.25) },
  shells: [
    { x: 1.05, z: 6.35, rot: 0.4, s: 1 },
    { x: -0.85, z: 6.15, rot: 1.2, s: 0.8 },
    { x: 3.4, z: 0.8, rot: 0.2, s: 0.9 },
    { x: -2.6, z: -0.4, rot: 2.1, s: 1.1 },
    { x: -1.8, z: -3.55, rot: 0.6, s: 0.7 },
  ],
  starfish: [
    { x: 2.4, z: -1.2, rot: 0.5, s: 1 },
    { x: -2.15, z: 1.4, rot: 1.4, s: 0.85 },
    { x: 0.6, z: -2.15, rot: 2.2, s: 0.7 },
  ],
  grass: [
    { x: 2.7, z: 1.6, rot: 0.2, s: 1 },
    { x: -2.45, z: -1.05, rot: 1.1, s: 0.9 },
    { x: 3.1, z: -2.4, rot: 0.4, s: 0.8 },
    { x: -3.3, z: 2.2, rot: 2.0, s: 1.05 },
  ],
  coconuts: [
    { x: 0.72, z: 0.1 },
    { x: -0.2, z: 0.85 },
    { x: 5.55, z: 2.7 },
  ],
  lanterns: [
    { x: -1.15, z: 7.25, h: 1.35 },
    { x: 1.2, z: 7.25, h: 1.35 },
    { x: -3.55, z: 4.85, h: 1.15 },
    { x: -4.05, z: 3.15, h: 1.2 },
  ],
};

export const RAILS = [
  { x: 0, z: 7.58, hx: 1.58, hz: 0.1, h: 0.52 },
  { x: 1.5, z: 6.45, hx: 0.09, hz: 1.05, h: 0.46 },
  { x: -1.5, z: 7.05, hx: 0.09, hz: 0.42, h: 0.46 },
];

const normalOut = { x: 0, y: 1, z: 0 };

export function deckMask(x, z) {
  const inX = 1 - smoothstep(1.26, 1.64, Math.abs(x));
  const inZ = smoothstep(4.35, 4.82, z) * (1 - smoothstep(7.42, 7.88, z));
  return inX * inZ;
}

export function deckTop(z) {
  const ramp = smoothstep(5.72, 4.48, z);
  return lerp(0.22, -0.1, ramp);
}

export function greenMask(x, z) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const center = Math.atan2(CUP.z, CUP.x);
  const around = angleGate(ang, center - 0.08, 0.92);
  const band = smoothstep(2.45, 3.15, r) * (1 - smoothstep(4.15, 4.72, r));
  return around * band;
}

export function trenchMask(x, z) {
  const ax = -1.28;
  const az = 6.02;
  const bx = HOPPER.x;
  const bz = HOPPER.z;
  const abx = bx - ax;
  const abz = bz - az;
  const ab2 = abx * abx + abz * abz;
  let t = ((x - ax) * abx + (z - az) * abz) / ab2;
  t = clamp(t, 0, 1);
  const d = Math.hypot(x - (ax + abx * t), z - (az + abz * t));
  return 1 - smoothstep(0.16, 0.4, d);
}

function angleGate(ang, center, half) {
  const d = Math.atan2(Math.sin(ang - center), Math.cos(ang - center));
  return 1 - smoothstep(half * 0.42, half, Math.abs(d));
}

function terrainCore(x, z) {
  const r = Math.hypot(x, z);
  let y = -1.55;
  if (r < 14) {
    const shelf = 1 - smoothstep(9.5, 12.6, r);
    y = lerp(-1.55, 0.12, shelf);
  }
  if (r < 3.35) {
    const t = 1 - smoothstep(0.2, 2.7, r);
    y = Math.max(y, 0.02 + t * t * 0.4);
  }
  const groove = smoothstep(2.72, 3.4, r) * (1 - smoothstep(4.85, 5.55, r));
  if (groove > 0) y = lerp(y, -0.1, groove);
  if (r > 5.2) {
    const bank = smoothstep(5.2, 6.35, r);
    y = lerp(y, Math.max(y, 0.24), bank);
  }
  if (r > 7.45 && r < 9.7) {
    const lip = smoothstep(7.45, 8.15, r) * (1 - smoothstep(8.6, 9.55, r));
    y = Math.max(y, 0.16 + lip * 0.7);
  }
  return y;
}

function approachFunnel(x, z, y) {
  const ang = Math.atan2(z, x);
  const cupAng = Math.atan2(CUP.z, CUP.x);
  const start = -0.55;
  const end = cupAng + 0.05;
  if (ang > start || ang < end) return y;
  const u = clamp((start - ang) / (start - end), 0, 1);
  const r = Math.hypot(x, z);
  const ideal = lerp(4.3, 3.35, u);
  const troughY = lerp(-0.09, 0.0, u * u);
  const fade = smoothstep(0.0, 0.25, u);
  let shaped = y;
  if (r > ideal + 0.15 && r < 5.45) {
    const lift = smoothstep(ideal + 0.12, ideal + 0.7, r) * fade;
    shaped = lerp(shaped, Math.max(shaped, 0.0), lift);
  }
  const radial = 1 - smoothstep(0.05, 0.85, Math.abs(r - ideal));
  shaped = lerp(shaped, troughY, radial * fade);
  return shaped;
}

export function groundHeight(x, z) {
  let y = approachFunnel(x, z, terrainCore(x, z));

  const g = greenMask(x, z);
  if (g > 0.001) {
    let gy = 0.04;
    const d = Math.hypot(x - CUP.x, z - CUP.z);
    if (d < 2.5) gy -= (2.5 - d) * 0.042;
    y = lerp(y, gy, g * g * (3 - 2 * g));
  }

  // Soft pillow just downstream of the cup so a fair arrival settles
  // instead of riding off the west side of the shelf.
  {
    const px = CUP.x - 0.15 - x;
    const pz = z - CUP.z;
    if (px > 0 && px < 1.15 && Math.abs(pz) < 0.85) {
      const hump = Math.exp(-(px * px) / 0.22) * Math.exp(-(pz * pz) / 0.28);
      y += hump * 0.14;
    }
  }

  const dm = deckMask(x, z);
  if (dm > 0.001) {
    const front = smoothstep(5.2, 4.42, z);
    const top = lerp(deckTop(z), y, front);
    y = lerp(y, top, dm);
  }

  const tr = trenchMask(x, z);
  if (tr > 0.01) {
    const ax = -1.28;
    const az = 6.02;
    const abx = HOPPER.x - ax;
    const abz = HOPPER.z - az;
    const ab2 = abx * abx + abz * abz;
    let t = ((x - ax) * abx + (z - az) * abz) / ab2;
    t = clamp(t, 0, 1);
    const floor = lerp(0.1, 0.02, t);
    y = lerp(y, Math.min(y, floor), tr);
  }

  const hd = Math.hypot(x - HOPPER.x, z - HOPPER.z);
  if (hd < 0.72) {
    const bowl = 1 - smoothstep(0.02, 0.5, hd);
    const lip = smoothstep(0.42, 0.62, hd) * (1 - smoothstep(0.62, 0.75, hd));
    y = lerp(y, 0.015 - bowl * 0.02, smoothstep(0.66, 0.22, hd));
    y = Math.max(y, y + lip * 0.06);
  }

  const bd = Math.hypot(x - BLOW.x, z - BLOW.z);
  if (bd < BLOW.r) {
    const k = Math.sqrt(Math.max(0, 1 - (bd / BLOW.r) ** 2));
    y = Math.max(y, y - 0.02 + k * BLOW.h);
  }

  for (let i = 0; i < ROCKS.length; i++) {
    const rock = ROCKS[i];
    const d = Math.hypot(x - rock.x, z - rock.z);
    if (d < rock.r) {
      const k = Math.sqrt(Math.max(0, 1 - (d / rock.r) ** 2));
      y = Math.max(y, y - 0.04 + k * rock.h);
    }
  }

  // The course sits on a plateau. Past the rim the ground falls away so a
  // shot that leaves the hole drops into the lagoon. Inside the rim this
  // is a no-op, so the tide, the tee, and the cup stay as tuned.
  const edge = islandDistance(x, z);
  if (edge > 0.94) {
    const ang = Math.atan2(z - 1.05, x);
    const bulge = 0.7 * Math.sin(ang * 3) + 0.38 * Math.sin(ang * 6 + 0.8);
    const t = smoothstep(0.94, 1.06, edge);
    y = lerp(y, -8.4 + bulge, t * t);
  }

  const cd = Math.hypot(x - CUP.x, z - CUP.z);
  if (cd < 0.26) {
    const bowl = 1 - smoothstep(0.045, 0.24, cd);
    y -= bowl * 0.22;
  }

  return y;
}

// 1 at the cliff lip. The playable ring, tee deck, tube, and blowhole
// all sit comfortably inside 0.9.
export function islandDistance(x, z) {
  const dx = x;
  const dz = z - 1.05;
  const ang = Math.atan2(dz, dx);
  const wobble = 1 + 0.05 * Math.sin(ang * 3) + 0.025 * Math.sin(ang * 6 + 1.1);
  return Math.hypot(dx / (7.15 * wobble), dz / (7.4 * wobble));
}

export function groundNormal(x, z, out) {
  const e = 0.1;
  const hL = groundHeight(x - e, z);
  const hR = groundHeight(x + e, z);
  const hD = groundHeight(x, z - e);
  const hU = groundHeight(x, z + e);
  const nx = (hL - hR) / (2 * e);
  const nz = (hD - hU) / (2 * e);
  const ny = 1;
  const len = Math.hypot(nx, ny, nz) || 1;
  out.x = nx / len;
  out.y = ny / len;
  out.z = nz / len;
  return out;
}

export function sampleNormal(x, z) {
  return groundNormal(x, z, normalOut);
}

export function frictionAt(x, z, h) {
  const height = h === undefined ? groundHeight(x, z) : h;
  if (deckMask(x, z) > 0.55 && trenchMask(x, z) < 0.25) return 1.7;
  if (greenMask(x, z) > 0.4 && height > -0.04) {
    return Math.hypot(x - CUP.x, z - CUP.z) < 0.7 ? 2.5 : 0.72;
  }
  if (height < WATER_Y - 0.06) return 0.16;
  if (height < WATER_Y - 0.01) return 0.85;
  return 2.05;
}

// Counterclockwise tide. Magnitude is an acceleration (m/s^2).
export function currentAccel(x, z, out) {
  const r = Math.hypot(x, z) || 1;
  const h = groundHeight(x, z);
  const depth = WATER_Y - h;
  const ring = smoothstep(3.0, 3.5, r) * (1 - smoothstep(5.0, 5.5, r));
  const wet = smoothstep(0.012, 0.07, depth);
  const g = greenMask(x, z);
  const mag = 2.65 * ring * wet * (1 - Math.min(1, g * 1.15));
  out.x = (z / r) * mag;
  out.z = (-x / r) * mag;

  const dx = CUP.x - x;
  const dz = CUP.z - z;
  const d = Math.hypot(dx, dz) || 1;
  if (d < 3.1 && depth > -0.04) {
    const pull = 2.9 * Math.exp(-((d - 1.05) ** 2) / 1.55) * smoothstep(0.28, 0.72, d);
    // Upstream is the side the tide arrives from: east of the cup, greater x.
    const upstream = smoothstep(CUP.x - 0.05, CUP.x + 1.1, x);
    out.x += (dx / d) * pull * upstream;
    out.z += (dz / d) * pull * upstream;
  }
  return out;
}

export function blowholeState(time) {
  const p = BLOW.period;
  let t = time % p;
  if (t < 0) t += p;
  const burstStart = p - BLOW.burst;
  const warnStart = burstStart - BLOW.warn;
  if (t >= burstStart) return { phase: "burst", k: (t - burstStart) / BLOW.burst };
  if (t >= warnStart) return { phase: "warn", k: (t - warnStart) / BLOW.warn };
  return { phase: "idle", k: warnStart > 0 ? t / warnStart : 0 };
}

export function raftPose(index, time, out) {
  const span = 0.78;
  const center = index === 0 ? -0.15 : Math.PI + 0.2;
  const w = 0.4;
  const ping = Math.sin(time * w + index * 1.7);
  const a = center + ping * span;
  const r = 4.95;
  out.x = Math.cos(a) * r;
  out.z = Math.sin(a) * r;
  out.y = 0;
  const s = Math.cos(time * w + index * 1.7) >= 0 ? 1 : -1;
  out.heading = Math.atan2(-Math.sin(a) * s, Math.cos(a) * s);
  return out;
}

export function chevronPose(i, count, time, out) {
  const a = -time * 0.42 - (i / count) * Math.PI * 2;
  const r = 4.2;
  out.x = Math.cos(a) * r;
  out.z = Math.sin(a) * r;
  out.heading = Math.atan2(Math.sin(a), -Math.cos(a));
  const south = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
  const g = greenMask(out.x, out.z);
  out.alpha = (1 - smoothstep(0.45, 1.05, south)) * (1 - g);
  return out;
}

export function catmull(points, t, out) {
  const n = points.length - 1;
  const x = clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const u = x - i;
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  const u2 = u * u;
  const u3 = u2 * u;
  out.x = 0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
  out.y = 0.5 * (2 * p1.y + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);
  out.z = 0.5 * (2 * p1.z + (-p0.z + p2.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3);
  return out;
}

export function hutPosts() {
  const h = DRESSING.hut;
  const c = Math.cos(h.rot);
  const s = Math.sin(h.rot);
  const local = [
    [-0.72, -0.52],
    [0.72, -0.52],
    [-0.72, 0.52],
    [0.72, 0.52],
  ];
  return local.map(([lx, lz]) => ({
    x: h.x + c * lx - s * lz,
    z: h.z + s * lx + c * lz,
    r: 0.08,
    h: 1.3,
  }));
}

export function palmTrunks() {
  return DRESSING.palms.map((p) => ({ x: p.x, z: p.z, r: 0.11 * p.s, h: 1.6 }));
}
