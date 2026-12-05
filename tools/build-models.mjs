// Offline authoring tool. The game loads the GLBs it writes; playing does not
// run this script. Geometry here is original. Textures stay outside the files
// and are bound by name at runtime.
//
//   node tools/build-models.mjs
//
// Requires three r160 and @gltf-transform/core on disk (this environment keeps
// them under /tmp/gltf-tools). Meshopt compression is applied afterwards.

import { fileURLToPath } from "node:url";
import * as THREE from "/tmp/gltf-tools/node_modules/three/build/three.module.js";
import { Document, NodeIO } from "/tmp/gltf-tools/node_modules/@gltf-transform/core/dist/index.js";
import {
  BLOW,
  CUP,
  DRESSING,
  HOPPER,
  ROCKS,
  TUBE_POINTS,
  catmull,
  groundHeight,
} from "../js/hole.js";

const OUT_PARK = new URL("../assets/models/park.raw.glb", import.meta.url);
const OUT_AVATAR = new URL("../assets/models/avatar.raw.glb", import.meta.url);
const OUT_PIRATE = new URL("../assets/models/pirate.raw.glb", import.meta.url);

function M(name, color, roughness = 0.7, opts = {}) {
  return new THREE.MeshStandardMaterial({
    name,
    color,
    roughness,
    metalness: opts.metal || 0,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    alphaTest: opts.alphaTest || 0,
    depthWrite: opts.transparent ? false : true,
  });
}

const rockMat = M("Rock", 0xffffff, 0.84);
const barkMat = M("Bark", 0xffffff, 0.86);
const woodMat = M("Wood", 0xffffff, 0.62);
const thatchMat = M("Thatch", 0xfff2e4, 0.92);
const leafMat = M("Leaf", 0xffffff, 0.62, { double: true, alphaTest: 0.4 });
const coralMat = M("Coral", 0xffffff, 0.58);
const fanMat = M("Fan", 0xffffff, 0.5, { double: true });
const slideMat = M("Slide", 0x15d0c4, 0.16);
const ropeMat = M("Rope", 0xc6a36a, 0.82);
const fabricMat = M("Fabric", 0xffffff, 0.62, { double: true });
const plasticMat = M("Plastic", 0xffffff, 0.38);
const fiberMat = M("Fiberglass", 0xffffff, 0.2);
const signMat = M("Sign", 0xffffff, 0.7);
const lanternMat = M("Lantern", 0xffe1a8, 0.35);
const glassMat = M("Glass", 0xd9fff6, 0.08, { transparent: true, opacity: 0.55 });
const coconutMat = M("Coconut", 0x6b4423, 0.7);
const grassMat = M("Grass", 0xffffff, 0.75, { double: true, alphaTest: 0.45 });
const flowerMats = [0xff6b8a, 0xffd23f, 0xfff6ea, 0xff8a5b, 0x2ec4b6].map((c, i) =>
  M(`Flower${i}`, c, 0.5)
);
const stemMat = M("Stem", 0x2f7a3a, 0.75);

function boxUV(geo, scale = 1) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const az = Math.abs(z);
    let u;
    let v;
    if (ax >= ay && ax >= az) {
      u = z;
      v = y;
    } else if (ay >= az) {
      u = x;
      v = z;
    } else {
      u = x;
      v = y;
    }
    uv[i * 2] = u * scale + 0.5;
    uv[i * 2 + 1] = v * scale + 0.5;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

function paint(geo, fn) {
  const pos = geo.attributes.position;
  const color = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) fn(i, pos, color);
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
}

function rockGeo(seed) {
  const geo = new THREE.SphereGeometry(1, 56, 42);
  const p = geo.attributes.position;
  const sx = 1.02 + seed * 0.08;
  const sy = 0.58 + (seed % 3) * 0.08;
  const sz = 0.9 + seed * 0.06;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n =
      Math.sin(x * 2.4 + seed * 4) * Math.cos(y * 2.1 + seed) * Math.sin(z * 2.6 + seed * 2);
    const n2 = Math.sin((x + z) * 7.5 + seed) * Math.cos(y * 6.2);
    const s = 1 + n * 0.18 + n2 * 0.035;
    p.setXYZ(i, x * s * sx, y * s * sy, z * s * sz);
  }
  boxUV(geo, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function branchGeo(hue) {
  const g = new THREE.Group();
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.03, 0.22, 0.02),
    new THREE.Vector3(-0.02, 0.48, -0.02),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.07, 16, false), coralMat);
  g.add(trunk);
  const arms = [
    [0.4, 0.42, 0.2, 0.045],
    [-0.55, 0.5, 1.1, 0.04],
    [0.7, 0.36, 2.0, 0.038],
    [-0.2, 0.62, 2.8, 0.032],
    [0.15, 0.48, 3.7, 0.03],
    [0.9, 0.55, 4.5, 0.028],
    [-0.85, 0.4, 5.2, 0.03],
  ];
  for (const [lean, len, yaw, rad] of arms) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.sin(lean) * len * 0.35, len * 0.55, 0.02),
      new THREE.Vector3(Math.sin(lean) * len * 0.7, len, Math.cos(lean) * 0.05),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, rad * 1.35, 16, false), coralMat);
    arm.position.set(Math.cos(yaw) * 0.05, 0.28, Math.sin(yaw) * 0.05);
    arm.rotation.y = yaw;
    g.add(arm);
  }
  g.traverse((obj) => {
    if (!obj.isMesh) return;
    const geo = obj.geometry;
    paint(geo, (i, pos, color) => {
      const y = pos.getY(i);
      color[i * 3] = hue[0] * (0.85 + y * 0.2);
      color[i * 3 + 1] = hue[1] * (0.9 + y * 0.1);
      color[i * 3 + 2] = hue[2];
    });
    geo.computeVertexNormals();
  });
  return g;
}

function brainGeo() {
  const geo = new THREE.SphereGeometry(0.32, 48, 32);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const groove = Math.sin(x * 22 + z * 10) * Math.cos(z * 18 - y * 8);
    const groove2 = Math.sin(x * 9 - z * 14 + y * 6);
    const s = 1 + groove * 0.07 + groove2 * 0.025;
    y = Math.max(-0.02, y * 0.62);
    p.setXYZ(i, x * s, y * s, z * s);
  }
  paint(geo, (i, pos, color) => {
    const y = pos.getY(i);
    color[i * 3] = 0.95;
    color[i * 3 + 1] = 0.42 + Math.max(0, y) * 0.35;
    color[i * 3 + 2] = 0.58;
  });
  boxUV(geo, 1.4);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, coralMat);
}

function fanGeo() {
  const seg = 42;
  const rows = 22;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const cols = seg + 1;
  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    for (let j = 0; j <= seg; j++) {
      const u = j / seg;
      const a = -Math.PI * 0.62 + u * Math.PI * 1.24;
      const spread = Math.sin(v * Math.PI) * 0.15 + v;
      const rad = 0.04 + spread * 0.78;
      const x = Math.sin(a) * rad;
      const y = v * 0.95;
      const vein = Math.sin(u * Math.PI * 16) * 0.018 * v;
      const cup = Math.sin(v * Math.PI) * 0.1;
      positions.push(x, y, vein + cup);
      uvs.push(u, v);
      const veinDark = 0.82 + Math.abs(Math.sin(u * Math.PI * 16)) * 0.18;
      colors.push((0.72 + v * 0.2) * veinDark, (0.28 + (1 - v) * 0.08) * veinDark, (0.55 + u * 0.1) * veinDark);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * cols + j;
      indices.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, fanMat);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.18, 12), coralMat);
  stem.position.y = -0.02;
  const g = new THREE.Group();
  g.add(mesh, stem);
  return g;
}

function frondGeo() {
  const geo = new THREE.PlaneGeometry(0.85, 2.25, 4, 16);
  geo.translate(0, 1.12, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const t = Math.max(0, Math.min(1, y / 2.25));
    const taper = Math.sin(t * Math.PI) * (1 - t * 0.25);
    p.setX(i, x * (0.22 + taper));
    p.setZ(i, -Math.sin(t * 1.15) * 0.95);
  }
  geo.computeVertexNormals();
  return geo;
}

function palmProto() {
  const g = new THREE.Group();
  g.name = "Palm";
  const pts = [];
  const h = 2.45;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const r = 0.145 * (1 - t * 0.55) + Math.sin(t * 46) * 0.006;
    pts.push(new THREE.Vector2(Math.max(0.04, r), t * h));
  }
  const trunkGeo = new THREE.LatheGeometry(pts, 20);
  const p = trunkGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = y / h;
    p.setX(i, p.getX(i) + t * t * 0.28);
    p.setZ(i, p.getZ(i) + Math.sin(t * Math.PI) * 0.06);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  g.add(trunk);
  const top = new THREE.Vector3(0.28, h, 0);
  const frond = frondGeo();
  const count = 11;
  for (let i = 0; i < count; i++) {
    const leaf = new THREE.Mesh(frond, leafMat);
    leaf.name = "Frond";
    leaf.position.copy(top);
    leaf.rotation.order = "YXZ";
    leaf.rotation.y = (i / count) * Math.PI * 2;
    leaf.rotation.z = 0.78 + (i % 3) * 0.08;
    leaf.rotation.x = (i % 2 === 0 ? 0.08 : -0.05);
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), coconutMat);
    nut.position.set(top.x + Math.cos(i * 2.1) * 0.12, top.y - 0.16, top.z + Math.sin(i * 2.1) * 0.1);
    g.add(nut);
  }
  return g;
}

function hutProto() {
  const g = new THREE.Group();
  g.name = "Hut";
  const posts = [
    [-0.7, -0.48],
    [0.7, -0.48],
    [-0.7, 0.48],
    [0.7, 0.48],
  ];
  for (const [x, z] of posts) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.95, 14), barkMat);
    post.position.set(x, 0.42, z);
    g.add(post);
  }
  for (let i = 0; i < 8; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.045, 0.14), woodMat);
    plank.position.set(0, 0.86, -0.52 + i * 0.15);
    shiftWoodUV(plank.geometry, i * 0.13);
    g.add(plank);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.05), woodMat);
  rail.position.set(0, 0.72, 0.52);
  g.add(rail);
  const rope = sagRope(
    [new THREE.Vector3(-0.7, 0.78, 0.5), new THREE.Vector3(0, 0.62, 0.5), new THREE.Vector3(0.7, 0.78, 0.5)],
    0.012
  );
  g.add(rope);
  for (let layer = 0; layer < 3; layer++) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25 - layer * 0.16, 0.38, 28), thatchMat);
    roof.position.y = 1.15 + layer * 0.22;
    g.add(roof);
  }
  for (const lx of [-0.42, 0.42]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), lanternMat);
    lantern.position.set(lx, 0.95, 0.42);
    g.add(lantern);
  }
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.28), woodMat);
  step.position.set(0, 0.16, 0.78);
  g.add(step);
  return g;
}

function shiftWoodUV(geo, shift) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uv.getX(i) * 0.45 + shift);
    uv.setY(i, 0.12 + uv.getY(i) * 0.1);
  }
}

function sagRope(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8, false), ropeMat);
}

function umbrellaProto() {
  const g = new THREE.Group();
  g.name = "Umbrella";
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 1.85, 12), woodMat);
  pole.position.y = 0.92;
  g.add(pole);
  const geo = new THREE.ConeGeometry(1.12, 0.36, 64, 5, true);
  const p = geo.attributes.position;
  const stripes = [
    [0.98, 0.4, 0.36],
    [0.98, 0.96, 0.9],
    [0.16, 0.74, 0.7],
    [0.98, 0.8, 0.28],
  ];
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const ang = Math.atan2(z, x);
    const rad = Math.hypot(x, z) || 1;
    const base = y < -0.04 ? 1 : 0;
    const scallop = base * Math.sin(ang * 8) * 0.055;
    p.setX(i, (x / rad) * (rad + scallop));
    p.setZ(i, (z / rad) * (rad + scallop));
    const band = ((Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 4) + 4) % 4;
    const col = stripes[band];
    color[i * 3] = col[0];
    color[i * 3 + 1] = col[1];
    color[i * 3 + 2] = col[2];
  }
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geo.computeVertexNormals();
  const canopy = new THREE.Mesh(geo, fabricMat);
  canopy.position.y = 1.78;
  g.add(canopy);
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.05, 6), woodMat);
    rib.position.y = 1.62;
    rib.rotation.z = Math.PI / 2.35;
    rib.rotation.y = (i / 8) * Math.PI * 2;
    g.add(rib);
  }
  return g;
}

function lifeRingGeo() {
  const geo = new THREE.TorusGeometry(0.24, 0.055, 16, 48);
  paint(geo, (i, pos, color) => {
    const a = Math.atan2(pos.getY(i), pos.getX(i));
    const band = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8) % 2;
    color[i * 3] = band ? 0.97 : 0.93;
    color[i * 3 + 1] = band ? 0.96 : 0.28;
    color[i * 3 + 2] = band ? 0.92 : 0.18;
  });
  geo.computeVertexNormals();
  return geo;
}

function signProto() {
  const g = new THREE.Group();
  g.name = "Sign";
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.15, 12), woodMat);
  postL.position.set(-0.38, 0.55, 0);
  const postR = postL.clone();
  postR.position.x = 0.38;
  g.add(postL, postR);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.06), woodMat);
  beam.position.y = 1.05;
  g.add(beam);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), signMat);
  face.name = "SignFace";
  face.position.set(0, 0.78, 0.02);
  g.add(face);
  const frame = [
    [0, 0.78, 0.86, 0.04, 0.03],
    [0, 1.02, 0.86, 0.05, 0.04],
    [0, 0.54, 0.86, 0.05, 0.04],
    [-0.41, 0.78, 0.05, 0.5, 0.04],
    [0.41, 0.78, 0.05, 0.5, 0.04],
  ];
  for (const [x, y, w, h, d] of frame) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    bar.position.set(x, y, 0);
    g.add(bar);
  }
  g.add(
    sagRope(
      [new THREE.Vector3(-0.38, 0.95, 0.04), new THREE.Vector3(0, 0.86, 0.08), new THREE.Vector3(0.38, 0.95, 0.04)],
      0.01
    )
  );
  return g;
}

function dockProto() {
  const g = new THREE.Group();
  g.name = "Dock";
  const boards = 11;
  for (let i = 0; i < boards; i++) {
    const z = 5.62 + i * 0.18;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.05, 0.15), woodMat);
    plank.position.set(0, 0.195, z);
    shiftWoodUV(plank.geometry, i * 0.07);
    g.add(plank);
  }
  for (let i = 0; i < 7; i++) {
    const z = 4.55 + i * 0.18;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.045, 0.15), woodMat);
    const y = 0.16 - (i / 6) * 0.14;
    plank.position.set(0, y, z);
    plank.rotation.x = 0.18;
    shiftWoodUV(plank.geometry, 0.4 + i * 0.05);
    g.add(plank);
  }
  const posts = [
    [-1.2, 7.45],
    [1.2, 7.45],
    [-1.2, 5.7],
    [1.2, 5.7],
    [-1.15, 4.7],
    [1.15, 4.7],
  ];
  for (const [x, z] of posts) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 12), barkMat);
    post.position.set(x, 0.42, z);
    g.add(post);
  }
  g.add(
    sagRope(
      [new THREE.Vector3(-1.2, 0.7, 7.45), new THREE.Vector3(-1.2, 0.58, 6.55), new THREE.Vector3(-1.2, 0.68, 5.7)],
      0.012
    )
  );
  g.add(
    sagRope(
      [new THREE.Vector3(1.2, 0.7, 7.45), new THREE.Vector3(1.2, 0.58, 6.55), new THREE.Vector3(1.2, 0.68, 5.7)],
      0.012
    )
  );
  g.add(
    sagRope(
      [new THREE.Vector3(-1.2, 0.72, 7.45), new THREE.Vector3(0, 0.6, 7.5), new THREE.Vector3(1.2, 0.72, 7.45)],
      0.012
    )
  );
  return g;
}

function tubeMesh() {
  const tubular = 80;
  const radial = 28;
  const arc = Math.PI * 1.45;
  const radius = 0.28;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const tmp = { x: 0, y: 0, z: 0 };
  const tmp2 = { x: 0, y: 0, z: 0 };
  let px = 0;
  let py = 1;
  let pz = 0;
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    catmull(TUBE_POINTS, t, tmp);
    catmull(TUBE_POINTS, Math.min(1, t + 0.008), tmp2);
    let tx = tmp2.x - tmp.x;
    let ty = tmp2.y - tmp.y;
    let tz = tmp2.z - tmp.z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    let bx = ty * pz - tz * py;
    let by = tz * px - tx * pz;
    let bz = tx * py - ty * px;
    let bl = Math.hypot(bx, by, bz);
    if (bl < 1e-4) {
      bx = 0;
      by = 0;
      bz = 1;
      bl = 1;
    }
    bx /= bl;
    by /= bl;
    bz /= bl;
    px = by * tz - bz * ty;
    py = bz * tx - bx * tz;
    pz = bx * ty - by * tx;
    for (let j = 0; j <= radial; j++) {
      const a = -arc / 2 + (j / radial) * arc;
      const cx = Math.cos(a);
      const sx = Math.sin(a);
      positions.push(
        tmp.x + (cx * px + sx * bx) * radius,
        tmp.y + (cx * py + sx * by) * radius,
        tmp.z + (cx * pz + sx * bz) * radius
      );
      const stripe = Math.sin(t * 46.0) > 0.55;
      colors.push(stripe ? 0.96 : 0.05, stripe ? 0.98 : 0.72, stripe ? 1.0 : 0.74);
      uvs.push(t * 4, j / radial);
    }
  }
  const stride = radial + 1;
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, fiberMat);
  mesh.name = "Tube";
  const group = new THREE.Group();
  group.name = "TubeRig";
  group.add(mesh);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.58, 0.32, 28, 1, true), slideMat);
  hopper.position.set(HOPPER.x, 0.2, HOPPER.z);
  group.add(hopper);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 12, 28), slideMat);
  lip.position.set(HOPPER.x, 0.34, HOPPER.z);
  lip.rotation.x = Math.PI / 2;
  group.add(lip);
  const tmpR = { x: 0, y: 0, z: 0 };
  for (let i = 1; i < 8; i++) {
    catmull(TUBE_POINTS, i / 8, tmpR);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 20, Math.PI * 1.35), slideMat);
    rib.position.set(tmpR.x, tmpR.y, tmpR.z);
    rib.rotation.x = Math.PI / 2;
    group.add(rib);
    if (i % 2 === 0) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.85, 10), woodMat);
      post.position.set(tmpR.x, tmpR.y - 0.5, tmpR.z);
      group.add(post);
    }
  }
  return group;
}

function blowhole() {
  const g = new THREE.Group();
  g.name = "Blowhole";
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 14, 28), coralMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16), glassMat);
  dome.name = "BlowDome";
  dome.position.y = 0.12;
  g.add(dome);
  g.position.set(BLOW.x, groundHeight(BLOW.x, BLOW.z), BLOW.z);
  return g;
}

function raftProto() {
  const g = new THREE.Group();
  g.name = "Raft";
  for (let i = -1; i <= 1; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.98, 12), barkMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0, i * 0.14);
    g.add(log);
  }
  for (let i = 0; i < 4; i++) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 0.09), woodMat);
    deck.position.set(0, 0.07, -0.16 + i * 0.1);
    g.add(deck);
  }
  return g;
}

function shellGeo() {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const r = Math.sin(t * Math.PI) * 0.07 * (1 - t * 0.35);
    pts.push(new THREE.Vector2(Math.max(0.004, r), t * 0.12));
  }
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.scale(1.3, 0.7, 1);
  geo.computeVertexNormals();
  return geo;
}

function starGeo() {
  const g = new THREE.Group();
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), coralMat);
  center.scale.y = 0.45;
  g.add(center);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.07, 3, 8), coralMat);
    const a = (i / 5) * Math.PI * 2;
    arm.position.set(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    g.add(arm);
  }
  return g;
}

function tuftGeo() {
  const geo = new THREE.PlaneGeometry(0.34, 0.48);
  geo.translate(0, 0.24, 0);
  const g = new THREE.Group();
  const a = new THREE.Mesh(geo, grassMat);
  const b = new THREE.Mesh(geo, grassMat);
  b.rotation.y = Math.PI / 2;
  g.add(a, b);
  return g;
}

function buildPark() {
  const root = new THREE.Group();
  root.name = "park";
  const rocks = [0, 1, 2].map((s) => new THREE.Mesh(rockGeo(s + 1), rockMat));
  for (const rock of ROCKS) {
    const mesh = rocks[rock.v % 3].clone();
    mesh.position.set(rock.x, groundHeight(rock.x, rock.z) - 0.04, rock.z);
    mesh.scale.set(rock.r * 1.15, rock.h * 1.35, rock.r * (0.9 + (rock.v % 3) * 0.08));
    mesh.rotation.y = rock.v * 1.7;
    mesh.name = "Rock";
    root.add(mesh);
  }
  const branch = branchGeo([1, 0.5, 0.46]);
  const brain = brainGeo();
  const fan = fanGeo();
  const spots = [
    { x: 2.15, z: -0.35, k: "branch", s: 0.95, rot: 0.4 },
    { x: -1.85, z: 0.55, k: "brain", s: 0.8, rot: 1.2 },
    { x: 0.85, z: 1.55, k: "fan", s: 0.9, rot: 2.1 },
    { x: -2.4, z: -0.9, k: "brain", s: 0.62, rot: 0.2 },
    { x: 5.4, z: -2.2, k: "branch", s: 1.05, rot: 0.8 },
    { x: -5.2, z: 1.4, k: "fan", s: 1, rot: 1.6 },
    { x: 3.6, z: 2.5, k: "fan", s: 0.75, rot: 0.5, detail: true },
    { x: 4.6, z: -0.4, k: "branch", s: 0.55, rot: 2.4, detail: true },
    { x: -3.9, z: -2.1, k: "brain", s: 0.5, rot: 0.8, detail: true },
  ];
  const protos = { branch, brain, fan };
  for (const spot of spots) {
    const mesh = protos[spot.k].clone(true);
    mesh.position.set(spot.x, groundHeight(spot.x, spot.z), spot.z);
    mesh.scale.setScalar(spot.s);
    mesh.rotation.y = spot.rot;
    mesh.name = spot.detail ? "detail_coral" : "Coral";
    root.add(mesh);
  }
  const palm = palmProto();
  for (const p of DRESSING.palms) {
    const tree = palm.clone(true);
    tree.position.set(p.x, groundHeight(p.x, p.z) - 0.02, p.z);
    tree.rotation.y = p.rot;
    tree.scale.setScalar(p.s);
    root.add(tree);
  }
  const hut = hutProto();
  hut.position.set(DRESSING.hut.x, groundHeight(DRESSING.hut.x, DRESSING.hut.z), DRESSING.hut.z);
  hut.rotation.y = DRESSING.hut.rot;
  root.add(hut);
  const umbrella = umbrellaProto();
  umbrella.position.set(2.25, groundHeight(2.25, 6.7), 6.7);
  root.add(umbrella);
  root.add(dockProto());
  root.add(tubeMesh());
  const ringGeo = lifeRingGeo();
  for (const place of [
    { x: -1.85, z: 6.35, y: 0.55 },
    { x: 6.55, z: 2.55, y: 0.85 },
  ]) {
    const ring = new THREE.Mesh(ringGeo, plasticMat);
    ring.name = "LifeRing";
    ring.position.set(place.x, groundHeight(place.x, place.z) + place.y, place.z);
    ring.rotation.y = place.x;
    root.add(ring);
  }
  const sign = signProto();
  sign.position.set(-1.15, groundHeight(-1.15, 7.35), 7.35);
  sign.rotation.y = 0.35;
  root.add(sign);
  root.add(blowhole());
  root.add(raftProto());
  const shell = shellGeo();
  for (const s of DRESSING.shells) {
    const mesh = new THREE.Mesh(shell, coralMat);
    mesh.name = "detail_shell";
    mesh.position.set(s.x, groundHeight(s.x, s.z) + 0.02, s.z);
    mesh.rotation.y = s.rot;
    mesh.scale.setScalar(s.s);
    root.add(mesh);
  }
  const star = starGeo();
  for (const s of DRESSING.starfish) {
    const mesh = star.clone(true);
    mesh.name = "detail_star";
    mesh.position.set(s.x, groundHeight(s.x, s.z) + 0.02, s.z);
    mesh.rotation.y = s.rot;
    mesh.scale.setScalar(s.s);
    root.add(mesh);
  }
  const tuft = tuftGeo();
  const tufts = [
    [6.4, 1.5],
    [5.7, 3.6],
    [-6.1, 2.2],
    [-5.4, 3.8],
    [7.1, 4.8],
    [4.6, 6.4],
    [-4.6, 5.6],
    [3.4, 5.5],
  ];
  for (let i = 0; i < tufts.length; i++) {
    const x = tufts[i][0];
    const z = tufts[i][1];
    const h = groundHeight(x, z);
    if (h < 0.02) continue;
    const mesh = tuft.clone(true);
    mesh.name = "detail_grass";
    mesh.position.set(x, h, z);
    mesh.rotation.y = i;
    mesh.scale.setScalar(0.85 + (i % 3) * 0.15);
    root.add(mesh);
  }
  const clusters = [
    { x: -1.35, z: 7.05 },
    { x: 5.85, z: 3.55 },
    { x: 1.4, z: 1.7 },
  ];
  for (const cluster of clusters) {
    for (let i = 0; i < 4; i++) {
      const x = cluster.x + Math.cos(i * 1.4) * 0.16;
      const z = cluster.z + Math.sin(i * 1.4) * 0.16;
      const h = groundHeight(x, z);
      if (h < 0.02) continue;
      const flower = new THREE.Group();
      flower.name = "detail_flower";
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.18, 6), stemMat);
      stem.position.y = 0.09;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), flowerMats[i % flowerMats.length]);
      bloom.position.y = 0.2;
      flower.add(stem, bloom);
      flower.position.set(x, h, z);
      root.add(flower);
    }
  }
  return root;
}

function capsule(r, len, mat) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 16), mat);
}

function buildAvatar() {
  const skin = M("Skin", 0xe8c4a8, 0.52);
  const suit = M("Suit", 0xff6b6b, 0.42);
  const accent = M("Accent", 0xffb703, 0.4);
  const hair = M("Hair", 0x3b2a22, 0.62);
  const dark = M("Dark", 0x1c1c1c, 0.22, { metal: 0.15 });
  const putter = M("Putter", 0xf4f1ea, 0.32, { metal: 0.12 });
  const eye = M("Eye", 0xf7f4ec, 0.35);
  const pupil = M("Pupil", 0x1a1a1a, 0.3);
  const blush = M("Blush", 0xffb0a0, 0.6);

  const root = new THREE.Group();
  root.name = "guest";
  const hips = joint(root, "hips", 0, 0.5, 0);
  const torso = joint(hips, "torso", 0, 0.16, 0);
  const head = joint(torso, "head", 0, 0.28, 0);
  const armL = joint(torso, "armL", 0.2, 0.12, 0);
  const armR = joint(torso, "armR", -0.2, 0.12, 0);
  const foreL = joint(armL, "foreL", 0, -0.2, 0);
  const foreR = joint(armR, "foreR", 0, -0.2, 0);
  const legL = joint(hips, "legL", 0.09, -0.02, 0);
  const legR = joint(hips, "legR", -0.09, -0.02, 0);
  const shinL = joint(legL, "shinL", 0, -0.22, 0);
  const shinR = joint(legR, "shinR", 0, -0.22, 0);

  add(hips, capsule(0.145, 0.1, skin), 0, -0.02, 0);
  add(torso, capsule(0.165, 0.16, skin), 0, 0.02, 0);
  const headMesh = add(head, new THREE.Mesh(new THREE.SphereGeometry(0.168, 32, 24), skin), 0, 0.09, 0);
  headMesh.scale.set(1, 1.05, 0.96);
  add(armL, capsule(0.05, 0.12, skin), 0, -0.1, 0);
  add(armR, capsule(0.05, 0.12, skin), 0, -0.1, 0);
  add(foreL, capsule(0.044, 0.12, skin), 0, -0.1, 0);
  add(foreR, capsule(0.044, 0.12, skin), 0, -0.1, 0);
  add(legL, capsule(0.06, 0.14, skin), 0, -0.12, 0);
  add(legR, capsule(0.06, 0.14, skin), 0, -0.12, 0);
  add(shinL, capsule(0.05, 0.14, skin), 0, -0.12, 0);
  add(shinR, capsule(0.05, 0.14, skin), 0, -0.12, 0);

  const eyes = new THREE.Group();
  eyes.name = "eyes";
  head.add(eyes);
  eyes.position.set(0, 0.1, 0.1);
  for (const x of [-0.05, 0.05]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), eye);
    e.position.set(x, 0, 0);
    e.scale.z = 0.65;
    eyes.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), pupil);
    p.position.set(x, -0.002, 0.02);
    eyes.add(p);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 16, Math.PI), accent);
  smile.position.set(0, 0.02, 0.145);
  smile.rotation.z = Math.PI;
  smile.rotation.x = Math.PI;
  head.add(smile);
  for (const x of [-0.07, 0.07]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), blush);
    cheek.position.set(x, 0.03, 0.14);
    cheek.scale.z = 0.5;
    head.add(cheek);
  }

  hairStyle(head, "hair_short", hair, 0);
  hairStyle(head, "hair_medium", hair, 1);
  hairStyle(head, "hair_long", hair, 2);
  hairStyle(head, "hair_bun", hair, 3);
  hatStyle(head, suit, accent);
  glassesStyle(head, dark);

  const trunks = add(hips, new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.16, 20), suit), 0, -0.02, 0);
  trunks.name = "suit_trunks";
  const band = add(hips, new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.028, 20), accent), 0, 0.06, 0);
  band.name = "suit_band";
  const top = add(torso, capsule(0.168, 0.15, suit), 0, 0.04, 0);
  top.name = "suit_top";
  for (const arm of [armL, armR]) {
    const sleeve = add(arm, capsule(0.058, 0.1, suit), 0, -0.08, 0);
    sleeve.name = "suit_sleeve";
  }
  const stripe = add(torso, new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.16), accent), 0, 0.1, 0.06);
  stripe.name = "suit_stripe";
  const belt = add(torso, new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 8, 20), accent), 0, -0.08, 0);
  belt.rotation.x = Math.PI / 2;
  belt.name = "suit_belt";

  const putterG = new THREE.Group();
  putterG.name = "putter";
  foreR.add(putterG);
  putterG.position.set(0, -0.18, 0.04);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 10), putter);
  shaft.position.y = -0.2;
  putterG.add(shaft);
  const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.05), putter);
  pHead.position.set(0.02, -0.55, 0.02);
  putterG.add(pHead);
  return root;
}

function joint(parent, name, x, y, z) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function add(parent, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function hairStyle(head, name, mat, kind) {
  const g = new THREE.Group();
  g.name = name;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
  cap.position.y = 0.14;
  g.add(cap);
  if (kind === 1 || kind === 2) {
    const drop = kind === 2 ? 0.34 : 0.18;
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat);
    back.scale.set(1.15, 1.35, 0.72);
    back.position.set(0, 0.02 - drop * 0.25, -0.09);
    g.add(back);
    if (kind === 2) {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, drop, 6, 10), mat);
      tail.position.set(0, -0.1, -0.1);
      g.add(tail);
    }
  }
  if (kind === 3) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), mat);
    bun.position.set(0, 0.26, -0.04);
    g.add(bun);
  }
  head.add(g);
}

function hatStyle(head, suit, accent) {
  const cap = new THREE.Group();
  cap.name = "hat_cap";
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.175, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), suit);
  crown.position.y = 0.18;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 24), suit);
  brim.scale.set(1.15, 1, 0.72);
  brim.position.set(0, 0.16, 0.06);
  cap.add(crown, brim);
  head.add(cap);

  const visor = new THREE.Group();
  visor.name = "hat_visor";
  const vbrim = brim.clone();
  visor.add(vbrim);
  head.add(visor);

  const bucket = new THREE.Group();
  bucket.name = "hat_bucket";
  const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 20), suit);
  bc.position.y = 0.22;
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 24), accent);
  bb.position.y = 0.16;
  bucket.add(bc, bb);
  head.add(bucket);

  const flowers = new THREE.Group();
  flowers.name = "hat_flowers";
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 20), accent);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.2;
  flowers.add(band);
  const cols = [0xff6b6b, 0xffd23f, 0xffffff, 0xff4d8d, 0x2ec4b6];
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), M(`Petal${i}`, cols[i], 0.48));
    const a = (i / 5) * Math.PI * 2;
    petal.position.set(Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16);
    flowers.add(petal);
  }
  head.add(flowers);
}

function glassesStyle(head, dark) {
  const kinds = ["glasses_round", "glasses_wayfarer", "glasses_sport"];
  for (const name of kinds) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(0, 0.1, 0.13);
    if (name === "glasses_round") {
      for (const x of [-0.052, 0.052]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 8, 16), dark);
        ring.position.set(x, 0, 0);
        g.add(ring);
      }
    } else if (name === "glasses_wayfarer") {
      for (const x of [-0.05, 0.05]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.01), dark);
        lens.position.set(x, 0, 0);
        g.add(lens);
      }
    } else {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.012), dark);
      g.add(bar);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), dark);
    g.add(bridge);
    head.add(g);
  }
}

function exportTree(doc, buffer, object, parent) {
  const meshCache = new Map();
  const matCache = new Map();

  function materialFor(tm) {
    if (matCache.has(tm.uuid)) return matCache.get(tm.uuid);
    const c = tm.color || new THREE.Color(0xffffff);
    const alpha = tm.transparent ? tm.opacity : 1;
    const m = doc
      .createMaterial(tm.name || "Mat")
      .setBaseColorFactor([c.r, c.g, c.b, alpha])
      .setRoughnessFactor(tm.roughness ?? 0.7)
      .setMetallicFactor(tm.metalness ?? 0)
      .setDoubleSided(tm.side === THREE.DoubleSide);
    if (tm.alphaTest > 0) m.setAlphaMode("MASK").setAlphaCutoff(tm.alphaTest);
    else if (tm.transparent && tm.opacity < 0.99) m.setAlphaMode("BLEND");
    if (tm.name === "Lantern") m.setEmissiveFactor([1, 0.62, 0.28]);
    matCache.set(tm.uuid, m);
    return m;
  }

  function meshFor(geo, tm) {
    const key = `${geo.uuid}|${tm.uuid}`;
    if (meshCache.has(key)) return meshCache.get(key);
    if (!geo.attributes.uv) boxUV(geo, 1);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.index) {
      const n = geo.attributes.position.count;
      const idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    const pos = copyAttr(geo.attributes.position);
    const nrm = copyAttr(geo.attributes.normal);
    const uv = copyAttr(geo.attributes.uv);
    const indexAttr = geo.index;
    const index = indexAttr.count > 65535 ? new Uint32Array(indexAttr.count) : new Uint16Array(indexAttr.count);
    for (let i = 0; i < indexAttr.count; i++) index[i] = indexAttr.getX(i);
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", acc(pos, "VEC3"))
      .setAttribute("NORMAL", acc(nrm, "VEC3"))
      .setAttribute("TEXCOORD_0", acc(uv, "VEC2"))
      .setIndices(acc(index, "SCALAR"))
      .setMaterial(materialFor(tm));
    if (geo.attributes.color) {
      prim.setAttribute("COLOR_0", acc(copyAttr(geo.attributes.color), "VEC3"));
    }
    const mesh = doc.createMesh(tm.name || "mesh").addPrimitive(prim);
    meshCache.set(key, mesh);
    return mesh;
  }

  function acc(array, type) {
    return doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
  }

  function walk(obj, parentNode) {
    const node = doc.createNode(obj.name || "node");
    if (obj.position.lengthSq() > 1e-10) node.setTranslation([obj.position.x, obj.position.y, obj.position.z]);
    const q = obj.quaternion;
    if (q.x * q.x + q.y * q.y + q.z * q.z > 1e-8) node.setRotation([q.x, q.y, q.z, q.w]);
    const s = obj.scale;
    if (Math.abs(s.x - 1) + Math.abs(s.y - 1) + Math.abs(s.z - 1) > 1e-6) node.setScale([s.x, s.y, s.z]);
    if (obj.isMesh) node.setMesh(meshFor(obj.geometry, obj.material));
    parentNode.addChild(node);
    for (const child of obj.children) walk(child, node);
  }

  walk(object, parent);
}

function copyAttr(attr) {
  const item = attr.itemSize;
  const out = new Float32Array(attr.count * item);
  for (let i = 0; i < attr.count; i++) {
    for (let k = 0; k < item; k++) out[i * item + k] = attr.getComponent(i, k);
  }
  return out;
}

async function writeDoc(object, url) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene("Sunwake");
  exportTree(doc, buffer, object, scene);
  const io = new NodeIO();
  const path = fileURLToPath(url);
  await io.write(path, doc);
  console.log("wrote", path);
}

const ironMat = M("Iron", 0x2c3136, 0.38, { metal: 0.62 });
const sailMat = M("Sail", 0xfff4df, 0.72, { double: true });
const flagMat = M("Flag", 0x1a120e, 0.7, { double: true });
const goldMat = M("Gold", 0xffc94a, 0.32, { metal: 0.72 });
const wallMat = M("RockWall", 0xffe0c2, 0.86);

function hullGeo() {
  const lenSeg = 32;
  const radSeg = 18;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= lenSeg; i++) {
    const u = i / lenSeg;
    const x = (u - 0.42) * 7.4;
    const bow = Math.pow(Math.max(0, (u - 0.58) / 0.42), 1.15);
    const stern = Math.pow(Math.max(0, (0.16 - u) / 0.16), 1.05);
    const beam = 1.22 * (1 - bow * 0.9 - stern * 0.28);
    const depth = 0.95 * (1 - bow * 0.15);
    for (let j = 0; j <= radSeg; j++) {
      const t = j / radSeg;
      const ang = t * Math.PI;
      const z = Math.cos(ang) * beam;
      const y = 0.48 - Math.sin(ang) * depth;
      positions.push(x + bow * 0.55, y + bow * 0.42, z);
      uvs.push(u * 6, t * 2);
    }
  }
  const cols = radSeg + 1;
  for (let i = 0; i < lenSeg; i++) {
    for (let j = 0; j < radSeg; j++) {
      const a = i * cols + j;
      indices.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function sailGeo(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 10, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const nx = x / (w * 0.5);
    const ny = (y + h * 0.5) / h;
    p.setZ(i, (1 - nx * nx) * (0.28 + ny * 0.22));
  }
  geo.computeVertexNormals();
  return geo;
}

function rockWallGeo() {
  const geo = new THREE.BoxGeometry(1.55, 0.72, 0.48, 8, 4, 3);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = Math.sin(x * 4.2) * Math.cos(y * 6.1) * Math.sin(z * 5.4);
    p.setXYZ(i, x * (1 + n * 0.08), y * (0.85 + n * 0.18) + 0.1, z * (1 + Math.abs(n) * 0.25));
  }
  boxUV(geo, 0.8);
  geo.computeVertexNormals();
  return geo;
}

function woodWallGeo() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, 0.08), woodMat);
    plank.position.y = 0.12 + i * 0.18;
    g.add(plank);
  }
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), barkMat);
  postL.position.set(-0.62, 0.4, 0);
  const postR = postL.clone();
  postR.position.x = 0.62;
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10), ropeMat);
  rope.position.set(-0.62, 0.55, 0);
  rope.rotation.x = Math.PI / 2;
  g.add(postL, postR, rope);
  return g;
}

function shipProto() {
  const g = new THREE.Group();
  g.name = "Ship";
  const hull = new THREE.Mesh(hullGeo(), woodMat);
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 1.7), woodMat);
  deck.position.set(-0.35, 0.52, 0);
  g.add(deck);
  const castle = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.7, 1.45), woodMat);
  castle.position.set(-2.15, 0.9, 0);
  g.add(castle);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 1.05), woodMat);
  cabin.position.set(-2.15, 1.4, 0);
  g.add(cabin);
  for (const z of [-0.42, 0.42]) {
    for (const x of [-1.7, -2.15, -2.6]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.04), ironMat);
      win.position.set(x, 1.05, z > 0 ? 0.74 : -0.74);
      g.add(win);
    }
  }
  for (const z of [-1.05, 1.05]) {
    for (let i = 0; i < 6; i++) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.06), ironMat);
      port.position.set(-1.5 + i * 0.7, 0.12, z);
      g.add(port);
    }
  }
  for (const z of [-0.82, 0.82]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), barkMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0.1, 0.78, z);
    g.add(rail);
    for (let i = 0; i < 8; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6), barkMat);
      post.position.set(-1.8 + i * 0.55, 0.66, z);
      g.add(post);
    }
  }
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.8, 8), barkMat);
  bowsprit.rotation.z = Math.PI / 2.35;
  bowsprit.position.set(3.55, 0.7, 0);
  g.add(bowsprit);
  const masts = [
    [1.15, 4.2],
    [-0.85, 3.3],
  ];
  masts.forEach(([x, h], index) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, h, 10), barkMat);
    mast.position.set(x, 0.55 + h / 2, 0);
    g.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 6), barkMat);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(x, 0.55 + h * 0.72, 0);
    g.add(yard);
    const sail = new THREE.Mesh(sailGeo(1.55, h * 0.38), sailMat);
    sail.name = "Sail";
    sail.position.set(x, 0.55 + h * 0.58, 0.02);
    g.add(sail);
    if (index === 0) {
      const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 12), woodMat);
      nest.position.set(x, 0.55 + h * 0.78, 0);
      g.add(nest);
      const nestRail = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 12), barkMat);
      nestRail.rotation.x = Math.PI / 2;
      nestRail.position.set(x, 0.55 + h * 0.84, 0);
      g.add(nestRail);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.3), flagMat);
      flag.name = "WakeFlag";
      flag.position.set(x + 0.28, 0.55 + h * 0.96, 0);
      g.add(flag);
    }
  });
  const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.6, 5), ropeMat);
  stay.position.set(2.2, 2.4, 0);
  stay.rotation.z = 0.55;
  g.add(stay);
  const stay2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 5), ropeMat);
  stay2.position.set(0.15, 3.3, 0);
  stay2.rotation.z = 0.35;
  g.add(stay2);
  return g;
}

function cannonProto(name) {
  const g = new THREE.Group();
  g.name = name;
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.42), woodMat);
  carriage.position.y = 0.28;
  g.add(carriage);
  for (const x of [-0.28, 0.28]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), woodMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.16, 0);
    g.add(wheel);
  }
  const barrelPivot = new THREE.Group();
  barrelPivot.name = name === "CutsceneCannon" ? "CannonBarrel" : "Barrel";
  barrelPivot.position.set(0, 0.42, 0);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.85, 14), ironMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -0.28;
  barrelPivot.add(barrel);
  g.add(barrelPivot);
  return g;
}

function barrelProto() {
  const g = new THREE.Group();
  g.name = "Barrel";
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.48, 14), woodMat);
  body.position.y = 0.26;
  g.add(body);
  for (const y of [0.12, 0.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.015, 6, 14), ironMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  return g;
}

function chestProto() {
  const g = new THREE.Group();
  g.name = "Chest";
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.3), woodMat);
  box.position.y = 0.16;
  g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.32), goldMat);
  lid.position.y = 0.32;
  g.add(lid);
  return g;
}

function crateProto() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), woodMat);
  mesh.name = "Crate";
  mesh.position.y = 0.2;
  return mesh;
}

function anchorProto() {
  const g = new THREE.Group();
  g.name = "Anchor";
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), ironMat);
  shank.position.y = 0.4;
  const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), ironMat);
  stock.rotation.z = Math.PI / 2;
  stock.position.y = 0.7;
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 10, Math.PI), ironMat);
  arm.rotation.x = Math.PI;
  arm.position.y = 0.12;
  g.add(shank, stock, arm);
  return g;
}

function pilingProto() {
  const g = new THREE.Group();
  g.name = "Piling";
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 12), barkMat);
  post.position.y = 0.55;
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12), ropeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.7;
  const rope2 = rope.clone();
  rope2.position.y = 0.95;
  g.add(post, rope, rope2);
  return g;
}

function caveProto() {
  const g = new THREE.Group();
  g.name = "SkullCave";
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.38, 12, 18, Math.PI), wallMat);
  arch.position.y = 0.7;
  g.add(arch);
  const mouth = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 16),
    new THREE.MeshStandardMaterial({ name: "CaveDark", color: 0x1a120e, roughness: 1 })
  );
  mouth.position.set(0, 0.62, -0.05);
  g.add(mouth);
  return g;
}

function fernProto() {
  const g = new THREE.Group();
  g.name = "detail_fern";
  const geo = new THREE.PlaneGeometry(0.45, 0.7);
  geo.translate(0, 0.35, 0);
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(geo, leafMat);
    leaf.rotation.y = (i / 3) * Math.PI;
    leaf.rotation.z = -0.4;
    g.add(leaf);
  }
  return g;
}

function fallsProto(height) {
  const g = new THREE.Group();
  g.name = "Falls";
  const mat = () =>
    new THREE.MeshStandardMaterial({
      name: "Falls",
      color: 0xf4fdff,
      roughness: 0.08,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, height, 1, 16), mat());
  sheet.name = "Waterfall";
  sheet.position.set(0, height * 0.48, 0);
  g.add(sheet);
  const sheet2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, height * 0.72, 1, 12), mat());
  sheet2.name = "Waterfall";
  sheet2.position.set(0.15, height * 0.28, 0.18);
  g.add(sheet2);
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(rockWallGeo(), wallMat);
    step.position.set(0, height * (0.35 + i * 0.28), -0.15 * i);
    step.scale.set(1.6 - i * 0.15, 0.42, 0.85);
    g.add(step);
  }
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), mat());
  foam.name = "Waterfall";
  foam.rotation.x = -Math.PI / 2.4;
  foam.position.set(0, 0.15, 0.45);
  g.add(foam);
  const splash = new THREE.Group();
  splash.name = "Splash";
  splash.position.set(0, 0.12, 0.55);
  g.add(splash);
  return g;
}

const foliageMat = M("Foliage", 0x1c9a38, 0.58, { double: true });
const bloomOrange = M("BloomHot", 0xff7a1a, 0.45);
const bloomBlue = M("BloomCool", 0x2f6dff, 0.45);
const bloomPink = M("BloomPink", 0xff4d8d, 0.45);

function earProto() {
  const g = new THREE.Group();
  g.name = "detail_ear";
  const geo = new THREE.CircleGeometry(0.62, 16);
  geo.scale(0.82, 1.2, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, -Math.pow(Math.max(0, y + 0.2), 2) * 0.28);
  }
  geo.computeVertexNormals();
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(geo, foliageMat);
    leaf.rotation.y = (i / 4) * Math.PI * 2;
    leaf.rotation.z = -0.55;
    leaf.position.y = 0.15;
    g.add(leaf);
  }
  return g;
}

function birdProto() {
  const g = new THREE.Group();
  g.name = "detail_bird";
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.7, 6), foliageMat);
  stem.position.y = 0.35;
  g.add(stem);
  const bract = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), bloomOrange);
  bract.position.set(0.05, 0.72, 0);
  bract.rotation.z = -0.6;
  const petal = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), bloomBlue);
  petal.position.set(-0.04, 0.68, 0.04);
  petal.rotation.z = 0.5;
  g.add(bract, petal);
  return g;
}

function buildPirate() {
  const root = new THREE.Group();
  root.name = "pirate";
  const ship = shipProto();
  ship.position.set(-7.1, Math.max(0.05, groundHeight(-7.1, 1.1)) - 0.15, 1.1);
  ship.rotation.y = 1.15;
  root.add(ship);

  const hero = cannonProto("CutsceneCannon");
  hero.position.set(2.55, groundHeight(2.55, 6.2), 6.2);
  hero.lookAt(-0.4, hero.position.y + 0.2, 1.5);
  root.add(hero);
  const cannon2 = cannonProto("Cannon");
  cannon2.position.set(5.4, groundHeight(5.4, -1.2), -1.2);
  cannon2.rotation.y = -0.8;
  root.add(cannon2);

  const barrel = barrelProto();
  const chest = chestProto();
  const crate = crateProto();
  const spots = [
    [3.4, 4.6, barrel],
    [3.7, 4.35, barrel],
    [4.8, 3.4, chest],
    [5.1, 3.15, crate],
    [-5.6, 2.4, barrel],
    [-6.2, -2.2, chest],
    [6.4, 1.2, crate],
  ];
  for (const [x, z, proto] of spots) {
    const mesh = proto.clone(true);
    mesh.position.set(x, groundHeight(x, z), z);
    mesh.rotation.y = x * 0.4;
    root.add(mesh);
  }

  const anchor = anchorProto();
  anchor.position.set(-5.4, groundHeight(-5.4, 2.6), 2.6);
  anchor.rotation.z = 0.4;
  root.add(anchor);

  const piling = pilingProto();
  for (const [x, z] of [[-1.7, 7.2], [1.7, 7.2], [6.2, 2.4], [-6.6, -0.4], [4.2, -4.6]]) {
    const p = piling.clone(true);
    p.position.set(x, groundHeight(x, z) - 0.15, z);
    root.add(p);
  }

  const cave = caveProto();
  cave.position.set(1.5, groundHeight(1.5, -6.6), -6.6);
  cave.rotation.y = 0.4;
  root.add(cave);

  const wood = woodWallGeo();
  const rock = new THREE.Mesh(rockWallGeo(), wallMat);
  rock.name = "RockWall";
  for (let i = 0; i < 26; i++) {
    const a = -2.4 + i * 0.2;
    const r = 6.35;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (z > 4.6 && Math.abs(x) < 2.4) continue;
    const h = groundHeight(x, z);
    if (h < 0.04) continue;
    const wall = i % 2 === 0 ? wood.clone(true) : rock.clone(true);
    wall.position.set(x, h, z);
    wall.rotation.y = -a + Math.PI / 2;
    wall.scale.setScalar(0.85 + (i % 3) * 0.12);
    root.add(wall);
  }

  const fern = fernProto();
  const fernSpots = [
    [4.2, 5.2], [5.5, 4.2], [6.8, 3.2], [-6.8, 3.4], [-5.2, -3.2],
    [2.2, -6.2], [6.2, -2.4], [-3.4, 6.4], [7.2, 0.4], [-7.2, -1.6],
    [3.2, 2.8], [-2.8, -5.6],
  ];
  for (let i = 0; i < fernSpots.length; i++) {
    const x = fernSpots[i][0];
    const z = fernSpots[i][1];
    const f = fern.clone(true);
    f.position.set(x, groundHeight(x, z), z);
    f.rotation.y = i;
    f.scale.setScalar(0.8 + (i % 4) * 0.2);
    root.add(f);
  }

  const flowerColors = [0xff4d8d, 0xc86bff, 0xffd23f, 0xff6b6b];
  for (let i = 0; i < 16; i++) {
    const a = i * 0.9;
    const rad = 6.8 + (i % 3) * 0.45;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    if (groundHeight(x, z) < 0.05) continue;
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 10, 8),
      M(`Bloom${i % 4}`, flowerColors[i % 4], 0.45)
    );
    bloom.name = "detail_bloom";
    bloom.position.set(x, groundHeight(x, z) + 0.12, z);
    root.add(bloom);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), stemMat);
    stem.position.set(x, groundHeight(x, z) + 0.06, z);
    stem.name = "detail_bloom";
    root.add(stem);
  }

  const fallsA = fallsProto(3.3);
  fallsA.position.set(3.6, groundHeight(3.6, -5.6), -5.6);
  fallsA.rotation.y = 2.2;
  root.add(fallsA);
  const fallsB = fallsProto(2.7);
  fallsB.position.set(-6.4, groundHeight(-6.4, -2.8), -2.8);
  fallsB.rotation.y = 2.4;
  root.add(fallsB);
  const ear = earProto();
  const bird = birdProto();
  const plantSpots = [
    [2.4, 2.2, ear, 1.1],
    [4.4, 1.4, ear, 0.9],
    [-2.2, 2.4, ear, 1],
    [5.8, -3.4, ear, 1.15],
    [-4.2, -4.2, ear, 0.85],
    [1.2, 4.8, bird, 1],
    [6.1, 4.4, bird, 0.9],
    [-3.6, 5.2, bird, 1.05],
    [2.8, -4.4, bird, 1],
    [-5.5, 4.2, ear, 0.8],
    [7.1, -1.2, ear, 1],
    [-1.2, -5.4, ear, 0.95],
  ];
  for (const [x, z, proto, s] of plantSpots) {
    const plant = proto.clone(true);
    plant.position.set(x, groundHeight(x, z), z);
    plant.scale.setScalar(s);
    plant.rotation.y = x + z;
    root.add(plant);
  }
  return root;
}

const park = buildPark();
const avatar = buildAvatar();
const pirate = buildPirate();
await writeDoc(park, OUT_PARK);
await writeDoc(avatar, OUT_AVATAR);
await writeDoc(pirate, OUT_PIRATE);
console.log("park children", park.children.length, "pirate", pirate.children.length);
