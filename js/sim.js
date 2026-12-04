// Ball simulation for Atoll Current. No allocations in the step.
// The same step drives the real ball, the aim preview, and the shot search.

import { clamp } from "./math.js";
import {
  BALL_R,
  BLOW,
  CUP,
  DROP,
  HOPPER,
  RAILS,
  TEE,
  TUBE_POINTS,
  WATER_Y,
  blowholeState,
  catmull,
  currentAccel,
  frictionAt,
  greenMask,
  groundHeight,
  groundNormal,
  hutPosts,
  palmTrunks,
  raftPose,
} from "./hole.js";

export const FL = {
  SPLASH: 1,
  HOLE: 2,
  TUBE: 4,
  EXIT: 8,
  BURST: 16,
  REST: 32,
  DROP: 64,
};

const MAX_SPEED = 10;
const POSTS = hutPosts();
const TRUNKS = palmTrunks();
const nrm = { x: 0, y: 1, z: 0 };
const acc = { x: 0, z: 0 };
const tmp = { x: 0, y: 0, z: 0 };
const tmp2 = { x: 0, y: 0, z: 0 };
const raftA = { x: 0, y: 0, z: 0, heading: 0 };
const raftB = { x: 0, y: 0, z: 0, heading: 0 };

export function createBall(x = TEE.x, z = TEE.z) {
  const ball = {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    phase: "still",
    swept: 0,
    hasAngle: false,
    lastAngle: 0,
    beaching: false,
    beachT: 0,
    movingTime: 0,
    slowTime: 0,
    hopperTime: 0,
    tubeT: 0,
    tubeSpeed: 0,
    burstArmed: true,
    sinkT: 0,
    cupR: 0.092,
    lip: 1.28,
    flags: 0,
    splashX: 0,
    splashZ: 0,
    wasWet: false,
  };
  resetBall(ball, x, z);
  return ball;
}

export function resetBall(ball, x = TEE.x, z = TEE.z) {
  ball.x = x;
  ball.z = z;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.phase = "still";
  ball.swept = 0;
  ball.hasAngle = false;
  ball.lastAngle = 0;
  ball.beaching = false;
  ball.beachT = 0;
  ball.movingTime = 0;
  ball.slowTime = 0;
  ball.hopperTime = 0;
  ball.tubeT = 0;
  ball.tubeSpeed = 0;
  ball.burstArmed = true;
  ball.sinkT = 0;
  ball.flags = 0;
  ball.wasWet = false;
  ball.y = groundHeight(x, z) + BALL_R;
}

export function copyBall(dst, src) {
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.vx = src.vx;
  dst.vy = src.vy;
  dst.vz = src.vz;
  dst.phase = src.phase;
  dst.swept = src.swept;
  dst.hasAngle = src.hasAngle;
  dst.lastAngle = src.lastAngle;
  dst.beaching = src.beaching;
  dst.beachT = src.beachT;
  dst.movingTime = src.movingTime;
  dst.slowTime = src.slowTime;
  dst.hopperTime = src.hopperTime;
  dst.tubeT = src.tubeT;
  dst.tubeSpeed = src.tubeSpeed;
  dst.burstArmed = src.burstArmed;
  dst.sinkT = src.sinkT;
  dst.cupR = src.cupR;
  dst.lip = src.lip;
  dst.flags = 0;
  dst.wasWet = src.wasWet;
}

export function speedFromPower(power) {
  const p = clamp(power, 0, 1);
  return 1.45 + p * 6.35;
}

export function stroke(ball, angle, power) {
  const speed = speedFromPower(power);
  ball.vx = Math.sin(angle) * speed;
  ball.vz = Math.cos(angle) * speed;
  ball.vy = 0.04 + power * 0.05;
  ball.phase = "rolling";
  ball.swept = 0;
  ball.hasAngle = false;
  ball.beaching = false;
  ball.beachT = 0;
  ball.movingTime = 0;
  ball.slowTime = 0;
  ball.hopperTime = 0;
  ball.flags = 0;
}

export function stepBall(ball, dt, time) {
  ball.flags = 0;
  if (ball.phase === "still" || ball.phase === "holed") return;
  if (ball.phase === "sinking") return stepSink(ball, dt);
  if (ball.phase === "riding") return stepRide(ball, dt);

  ball.movingTime += dt;
  const wetBefore = ball.y < WATER_Y + 0.012;

  const hNow = groundHeight(ball.x, ball.z);
  const onGround = ball.y - BALL_R <= hNow + 0.045 && ball.vy < 2.2;
  if (onGround && hNow < WATER_Y - 0.008 && !ball.beaching) {
    currentAccel(ball.x, ball.z, acc);
    const depth = clamp((WATER_Y - hNow) / 0.12, 0, 1);
    const drag = 0.48 + depth * 0.32;
    ball.vx += acc.x * dt;
    ball.vz += acc.z * dt;
    ball.vx -= ball.vx * drag * dt;
    ball.vz -= ball.vz * drag * dt;
  } else if (onGround && ball.beaching) {
    const fade = clamp(1 - ball.beachT * 0.85, 0, 1);
    currentAccel(ball.x, ball.z, acc);
    ball.vx += acc.x * fade * dt;
    ball.vz += acc.z * fade * dt;
    ball.vx -= ball.vx * (1.35 + ball.beachT) * dt;
    ball.vz -= ball.vz * (1.35 + ball.beachT) * dt;
  }

  ball.vy -= 9.8 * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  resolveGround(ball, dt);
  resolveRails(ball);
  resolveCircles(ball, TRUNKS);
  resolveCircles(ball, POSTS);
  resolveRafts(ball, time);
  resolveBlowhole(ball, time);
  resolveCup(ball);
  resolveHopper(ball, dt);
  trackTide(ball, dt);
  clampSpeed(ball);

  const wet = ball.y < WATER_Y + 0.012 && groundHeight(ball.x, ball.z) < WATER_Y + 0.02;
  if (wet && !wetBefore && ball.movingTime > 0.05) {
    ball.flags |= FL.SPLASH;
    ball.splashX = ball.x;
    ball.splashZ = ball.z;
  }
  ball.wasWet = wet;

  if (ball.phase === "rolling") {
    const r = Math.hypot(ball.x, ball.z);
    if (r > 9.35 || ball.y < -1.3) {
      resetBall(ball, DROP.x, DROP.z);
      ball.phase = "rolling";
      ball.flags |= FL.DROP;
      ball.slowTime = 0.2;
      return;
    }
    tryRest(ball, dt);
  }
}

function stepSink(ball, dt) {
  ball.sinkT += dt;
  const k = clamp(ball.sinkT / 0.42, 0, 1);
  ball.x += (CUP.x - ball.x) * 0.18;
  ball.z += (CUP.z - ball.z) * 0.18;
  const floor = groundHeight(CUP.x, CUP.z) + BALL_R - 0.16;
  ball.y += (floor - ball.y) * clamp(k * 0.35 + 0.08, 0, 1);
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  if (ball.sinkT >= 0.42) {
    ball.phase = "holed";
    ball.y = floor;
    ball.flags |= FL.HOLE;
  }
}

function stepRide(ball, dt) {
  ball.tubeSpeed = Math.min(6.2, ball.tubeSpeed + 3.4 * dt);
  catmull(TUBE_POINTS, ball.tubeT, tmp);
  catmull(TUBE_POINTS, Math.min(1, ball.tubeT + 0.012), tmp2);
  const ds = Math.hypot(tmp2.x - tmp.x, tmp2.y - tmp.y, tmp2.z - tmp.z) / 0.012;
  ball.x = tmp.x;
  ball.y = tmp.y;
  ball.z = tmp.z;
  ball.tubeT += (ball.tubeSpeed / Math.max(0.25, ds)) * dt;
  if (ball.tubeT >= 1) {
    const dx = CUP.x - ball.x;
    const dz = CUP.z - ball.z;
    const dl = Math.hypot(dx, dz) || 1;
    const sp = 1.35;
    ball.phase = "rolling";
    ball.vx = (dx / dl) * sp;
    ball.vy = 0.08;
    ball.vz = (dz / dl) * sp;
    ball.movingTime = 0.2;
    ball.swept = 0;
    ball.hasAngle = false;
    ball.beaching = false;
    ball.flags |= FL.EXIT;
    ball.splashX = ball.x;
    ball.splashZ = ball.z;
  }
}

function resolveGround(ball, dt) {
  const h = groundHeight(ball.x, ball.z);
  if (ball.y - BALL_R >= h) return;
  ball.y = h + BALL_R;
  groundNormal(ball.x, ball.z, nrm);
  const vn = ball.vx * nrm.x + ball.vy * nrm.y + ball.vz * nrm.z;
  if (vn < 0) {
    ball.vx -= nrm.x * vn;
    ball.vy -= nrm.y * vn;
    ball.vz -= nrm.z * vn;
  }
  // The sandbar's reef rim is a wall, not a ramp. Keep putts out of the interior.
  const rad = Math.hypot(ball.x, ball.z);
  if (rad < 2.45 && rad > 0.25 && greenMask(ball.x, ball.z) < 0.2) {
    const ox = ball.x / rad;
    const oz = ball.z / rad;
    ball.vx += ox * 16 * dt;
    ball.vz += oz * 16 * dt;
    ball.x += ox * 0.03;
    ball.z += oz * 0.03;
    if (ball.vy > 0.2) ball.vy = 0.2;
  }
  let fr = frictionAt(ball.x, ball.z, h);
  if (ball.beaching) fr += 1.4;
  if (nrm.y < 0.65) fr *= nrm.y;
  const sp = Math.hypot(ball.vx, ball.vz);
  if (sp > 1e-5) {
    const drop = Math.min(sp, fr * dt);
    ball.vx -= (ball.vx / sp) * drop;
    ball.vz -= (ball.vz / sp) * drop;
  }
}

function resolveRails(ball) {
  for (let i = 0; i < RAILS.length; i++) {
    const rail = RAILS[i];
    if (ball.y > rail.h) continue;
    const minX = rail.x - rail.hx;
    const maxX = rail.x + rail.hx;
    const minZ = rail.z - rail.hz;
    const maxZ = rail.z + rail.hz;
    if (ball.x < minX - BALL_R || ball.x > maxX + BALL_R) continue;
    if (ball.z < minZ - BALL_R || ball.z > maxZ + BALL_R) continue;
    const penL = ball.x - (minX - BALL_R);
    const penR = maxX + BALL_R - ball.x;
    const penD = ball.z - (minZ - BALL_R);
    const penU = maxZ + BALL_R - ball.z;
    const m = Math.min(penL, penR, penD, penU);
    if (m === penL) {
      ball.x = minX - BALL_R;
      if (ball.vx > 0) ball.vx *= -0.25;
    } else if (m === penR) {
      ball.x = maxX + BALL_R;
      if (ball.vx < 0) ball.vx *= -0.25;
    } else if (m === penD) {
      ball.z = minZ - BALL_R;
      if (ball.vz > 0) ball.vz *= -0.25;
    } else {
      ball.z = maxZ + BALL_R;
      if (ball.vz < 0) ball.vz *= -0.25;
    }
  }
}

function resolveCircles(ball, list) {
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (ball.y > c.h) continue;
    let dx = ball.x - c.x;
    let dz = ball.z - c.z;
    const d = Math.hypot(dx, dz);
    const min = c.r + BALL_R;
    if (d >= min || d < 1e-6) continue;
    dx /= d;
    dz /= d;
    const push = min - d;
    ball.x += dx * push;
    ball.z += dz * push;
    const vn = ball.vx * dx + ball.vz * dz;
    if (vn < 0) {
      ball.vx -= vn * dx * 1.4;
      ball.vz -= vn * dz * 1.4;
    }
  }
}

function resolveRafts(ball, time) {
  if (ball.y > 0.4) return;
  for (let i = 0; i < 2; i++) {
    raftPose(i, time, raftA);
    raftPose(i, time + 0.02, raftB);
    const rvx = (raftB.x - raftA.x) / 0.02;
    const rvz = (raftB.z - raftA.z) / 0.02;
    let dx = ball.x - raftA.x;
    let dz = ball.z - raftA.z;
    const d = Math.hypot(dx, dz);
    const min = 0.5 + BALL_R;
    if (d >= min || d < 1e-6) continue;
    dx /= d;
    dz /= d;
    ball.x += dx * (min - d);
    ball.z += dz * (min - d);
    const vn = (ball.vx - rvx) * dx + (ball.vz - rvz) * dz;
    if (vn < 0) {
      ball.vx -= vn * dx * 1.15;
      ball.vz -= vn * dz * 1.15;
      ball.vx += rvx * 0.45;
      ball.vz += rvz * 0.45;
    }
  }
}

function resolveBlowhole(ball, time) {
  const st = blowholeState(time);
  if (st.phase !== "burst") {
    if (st.phase === "idle" && st.k > 0.2) ball.burstArmed = true;
    return;
  }
  if (!ball.burstArmed || st.k > 0.42) return;
  const d = Math.hypot(ball.x - BLOW.x, ball.z - BLOW.z);
  if (d > BLOW.r || ball.y > 0.85) return;
  const k = 1 - d / BLOW.r;
  ball.vy += 4.6 * k;
  const ox = ball.x - BLOW.x;
  const oz = ball.z - BLOW.z;
  const ol = Math.hypot(ox, oz) || 1;
  ball.vx += (ox / ol) * 1.1 * k;
  ball.vz += (oz / ol) * 1.1 * k;
  ball.burstArmed = false;
  ball.flags |= FL.BURST;
  ball.splashX = ball.x;
  ball.splashZ = ball.z;
}

function resolveCup(ball) {
  if (ball.phase !== "rolling") return;
  const dx = ball.x - CUP.x;
  const dz = ball.z - CUP.z;
  const d = Math.hypot(dx, dz);
  const sp = Math.hypot(ball.vx, ball.vz);
  if (d < ball.cupR && sp < ball.lip && ball.y < 0.4) {
    ball.phase = "sinking";
    ball.sinkT = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  if (d < ball.cupR + 0.045 && d > ball.cupR * 0.45 && sp >= ball.lip) {
    const nx = dx / (d || 1);
    const nz = dz / (d || 1);
    const vn = ball.vx * nx + ball.vz * nz;
    if (vn < 0) {
      ball.vx -= vn * nx * 1.55;
      ball.vz -= vn * nz * 1.55;
    }
  }
}

function resolveHopper(ball, dt) {
  if (ball.phase !== "rolling") return;
  const d = Math.hypot(ball.x - HOPPER.x, ball.z - HOPPER.z);
  const sp = Math.hypot(ball.vx, ball.vz);
  if (d < HOPPER.r && ball.y < 0.42 && sp < 3.4) {
    ball.hopperTime += dt;
    if (ball.hopperTime > 0.09) {
      ball.phase = "riding";
      ball.tubeT = 0.02;
      ball.tubeSpeed = Math.max(2.4, sp);
      ball.flags |= FL.TUBE;
      ball.hopperTime = 0;
    }
  } else {
    ball.hopperTime = 0;
  }
}

function trackTide(ball, dt) {
  const r = Math.hypot(ball.x, ball.z);
  const h = groundHeight(ball.x, ball.z);
  const inRing = r > 3.05 && r < 5.6 && h < WATER_Y + 0.01;
  if (inRing) {
    const a = Math.atan2(ball.z, ball.x);
    if (ball.hasAngle) {
      let d = a - ball.lastAngle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      ball.swept += Math.max(0, -d);
    } else {
      ball.hasAngle = true;
    }
    ball.lastAngle = a;
  }
  const cupD = Math.hypot(ball.x - CUP.x, ball.z - CUP.z);
  if (!ball.beaching && ball.swept > 3.55 && greenMask(ball.x, ball.z) < 0.25 && cupD > 0.9) {
    ball.beaching = true;
  }
  if (!ball.beaching && ball.movingTime > 12.5 && greenMask(ball.x, ball.z) < 0.35) ball.beaching = true;
  if (ball.beaching) ball.beachT += dt;
}

function tryRest(ball, dt) {
  const sp = Math.hypot(ball.vx, ball.vy, ball.vz);
  const h = groundHeight(ball.x, ball.z);
  const on = ball.y - BALL_R <= h + 0.03;
  const calm = sp < (ball.beaching ? 0.16 : 0.07);
  if (on && calm && ball.vy < 0.4) ball.slowTime += dt;
  else ball.slowTime = 0;
  if (ball.slowTime > 0.32) {
    ball.phase = "still";
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.y = h + BALL_R;
    ball.flags |= FL.REST;
  }
}

function clampSpeed(ball) {
  if (!Number.isFinite(ball.x) || !Number.isFinite(ball.y) || !Number.isFinite(ball.z) || !Number.isFinite(ball.vx)) {
    resetBall(ball, DROP.x, DROP.z);
    ball.phase = "rolling";
    ball.flags |= FL.DROP;
    return;
  }
  const sp = Math.hypot(ball.vx, ball.vy, ball.vz);
  if (sp > MAX_SPEED) {
    const s = MAX_SPEED / sp;
    ball.vx *= s;
    ball.vy *= s;
    ball.vz *= s;
  }
}

const previewBall = createBall();
const searchBall = createBall();

export function previewShot(ball, angle, power, time, seconds, out) {
  copyBall(previewBall, ball);
  previewBall.phase = "still";
  stroke(previewBall, angle, power);
  const dt = 1 / 60;
  const max = Math.min(seconds, 4);
  const cap = Math.floor(out.length / 3);
  let steps = 0;
  let n = 0;
  for (let t = 0; t < max && n < cap; t += dt) {
    stepBall(previewBall, dt, time + t);
    if ((steps & 1) === 0) {
      const i = n * 3;
      const gy = groundHeight(previewBall.x, previewBall.z) + BALL_R;
      out[i] = previewBall.x;
      out[i + 1] = Math.max(previewBall.y, gy);
      out[i + 2] = previewBall.z;
      n++;
    }
    steps++;
    if (previewBall.phase === "still" || previewBall.phase === "holed") break;
  }
  out.count = n;
  return n;
}

export function simulateShot(x, z, angle, power, time, duration, cupR, lip) {
  resetBall(searchBall, x, z);
  searchBall.cupR = cupR || 0.092;
  searchBall.lip = lip || 1.28;
  stroke(searchBall, angle, power);
  const dt = 1 / 50;
  let minD = 999;
  let minX = 0;
  let minZ = 0;
  let t = 0;
  for (; t < duration; t += dt) {
    stepBall(searchBall, dt, time + t);
    const d = Math.hypot(searchBall.x - CUP.x, searchBall.z - CUP.z);
    if (d < minD) {
      minD = d;
      minX = searchBall.x;
      minZ = searchBall.z;
    }
    if (searchBall.phase === "holed" || searchBall.phase === "still") break;
  }
  return {
    phase: searchBall.phase,
    minD,
    minX,
    minZ,
    x: searchBall.x,
    z: searchBall.z,
    y: searchBall.y,
    t,
    swept: searchBall.swept,
    onGreen: greenMask(searchBall.x, searchBall.z),
  };
}

export const TEE_LINE = { angle: -3.528511, power: 0.5 };

export function suggestLine(x, z, time) {
  if (Math.hypot(x - TEE.x, z - TEE.z) < 0.45) return TEE_LINE;
  const dist = Math.hypot(x - CUP.x, z - CUP.z);
  return findBestShot(x, z, time, dist > 4 ? 7.5 : 3.8);
}

export function findBestShot(x, z, time, duration = 8) {
  const base = Math.atan2(CUP.x - x, CUP.z - z);
  let best = null;
  for (let ia = -6; ia <= 6; ia++) {
    const angle = base + ia * 0.1;
    for (let ip = 2; ip <= 10; ip += 2) {
      const power = ip / 10;
      const result = simulateShot(x, z, angle, power, time, duration);
      let score = -result.minD;
      if (result.phase === "holed") score = 80 - result.t;
      else if (result.minD < 0.45) score += 3;
      else if (result.onGreen > 0.4 && result.minD < 1.4) score += 1.2;
      if (!best || score > best.score) best = { angle, power, score, result };
    }
  }
  return best;
}
