import { CUP, TEE, WATER_Y, groundHeight, currentAccel, greenMask } from "../js/hole.js";
import { findBestShot, simulateShot, createBall, stroke, stepBall } from "../js/sim.js";

function trace(angle, power, label) {
  const b = createBall(TEE.x, TEE.z);
  stroke(b, angle, power);
  console.log("\ntrace", label);
  for (let t = 0; t < 9; t += 0.4) {
    for (let s = 0; s < 0.4; s += 1 / 50) stepBall(b, 1 / 50, 2 + t + s);
    console.log(
      t.toFixed(1),
      b.phase.padEnd(7),
      "p", b.x.toFixed(2), b.z.toFixed(2),
      "v", Math.hypot(b.vx, b.vz).toFixed(2),
      "sw", b.swept.toFixed(2),
      "d", Math.hypot(b.x - CUP.x, b.z - CUP.z).toFixed(2)
    );
    if (b.phase === "still" || b.phase === "holed") break;
  }
}

const acc = { x: 0, z: 0 };

console.log("cross section x=0, z from 8 to -6");
for (let z = 8; z >= -6; z -= 0.5) {
  const y = groundHeight(0, z);
  const mark = y >= WATER_Y ? "land" : "wet ";
  console.log(z.toFixed(1).padStart(5), y.toFixed(3), mark, "r", Math.abs(z).toFixed(2));
}

console.log("\nnorth ring z=-3.2, x from -5 to 5");
for (let x = -5; x <= 5; x += 0.5) {
  const y = groundHeight(x, -3.2);
  const g = greenMask(x, -3.2);
  console.log(x.toFixed(1).padStart(5), "y", y.toFixed(3), "g", g.toFixed(2));
}

console.log("\ncurrent samples");
const pts = [
  [0, 4.4],
  [3.2, 3.2],
  [4.2, 0.2],
  [3.2, -3.0],
  [0.2, -4.2],
  [-2.2, -3.2],
  [-4.0, 0],
  [-2.5, 3],
];
for (const [x, z] of pts) {
  currentAccel(x, z, acc);
  const h = groundHeight(x, z);
  console.log(
    `(${x.toFixed(1)},${z.toFixed(1)})`,
    "h", h.toFixed(3),
    "a", acc.x.toFixed(2), acc.z.toFixed(2),
    "g", greenMask(x, z).toFixed(2)
  );
}

console.log("\ncup", CUP, "height", groundHeight(CUP.x, CUP.z).toFixed(3), "green", greenMask(CUP.x, CUP.z).toFixed(2));
console.log("tee", TEE, "height", groundHeight(TEE.x, TEE.z).toFixed(3));

console.log("\nsearching tee shots at t=2...");
const best = findBestShot(TEE.x, TEE.z, 2, 11);
console.log(JSON.stringify(best, null, 2));

if (best && best.result.phase !== "holed") {
  console.log("\nsecond putt from rest...");
  const b2 = findBestShot(best.result.x, best.result.z, 2 + best.result.t, 8);
  console.log(JSON.stringify(b2, null, 2));
  if (b2 && b2.result.phase !== "holed") {
    console.log("\nthird putt...");
    const b3 = findBestShot(b2.result.x, b2.result.z, 2 + best.result.t + b2.result.t, 8);
    console.log(JSON.stringify(b3, null, 2));
  }
}

const baseAng = Math.atan2(CUP.x - TEE.x, CUP.z - TEE.z);
trace(baseAng - 0.35, 0.58, "upstream");
trace(baseAng, 0.7, "straight");
trace(best.angle, best.power, "best");

console.log("\na few named shots");
for (const [name, ang, pow] of [
  ["at cup", Math.atan2(CUP.x - TEE.x, CUP.z - TEE.z), 0.55],
  ["east of cup", Math.atan2(CUP.x - TEE.x, CUP.z - TEE.z) + 0.35, 0.6],
  ["hard east", Math.atan2(CUP.x - TEE.x, CUP.z - TEE.z) + 0.55, 0.75],
  ["west", Math.atan2(CUP.x - TEE.x, CUP.z - TEE.z) - 0.45, 0.55],
]) {
  const r = simulateShot(TEE.x, TEE.z, ang, pow, 2, 10);
  console.log(name, "phase", r.phase, "min", r.minD.toFixed(2), "rest", r.x.toFixed(2), r.z.toFixed(2), "t", r.t.toFixed(1), "swept", r.swept.toFixed(2));
}
