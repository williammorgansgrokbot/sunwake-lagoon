import * as THREE from "three";
import { groundHeight, islandDistance } from "./hole.js";

const _dummy = new THREE.Object3D();
const _box = new THREE.Box3();

export function mountKit(group, kit, mats) {
  const root = new THREE.Group();
  root.name = "kit";
  group.add(root);
  const extra = new THREE.Group();
  extra.name = "kit-extra";
  root.add(extra);

  const cliffsA = scatter(kit.cliff_a, cliffRing(), root);
  const cliffsB = scatter(kit.cliff_b, pillars(), root);
  const walls = scatter(kit.rockwall, wallsSpots(), root);
  const flowers = scatter(kit.flowerbush, flowersSpots(), extra);

  const galleon = spawn(kit.galleon, 0.05, -5.55, 5.5, 0.15);
  galleon.position.y += 0.2;
  root.add(galleon);

  const fallAt = lipPoint(0.9);
  const falls = spawn(kit.waterfall, fallAt.x + 0.4, fallAt.z, 3.6, 0.4);
  root.add(falls);
  const sheet = waterfallSheet(mats.uTime);
  falls.add(sheet);

  const sign = spawn(kit.signpost, -2.85, 6.15, 2.35, 0.15);
  sign.add(signBoard());
  root.add(sign);

  const skull = spawn(kit.skullrock, -4.35, 3.15, 1.7, 0.6);
  root.add(skull);

  const cannon = spawn(kit.cannon, 2.45, 7.05, 1.35, -0.6);
  const cannonPivot = new THREE.Group();
  cannonPivot.name = "CannonBarrel";
  cannonPivot.position.copy(cannon.position);
  cannonPivot.rotation.y = cannon.rotation.y;
  cannon.position.set(0, 0, 0);
  cannon.rotation.set(0, 0, 0);
  cannonPivot.add(cannon);
  root.add(cannonPivot);

  scatter(kit.barrel, [
    { x: 1.85, z: 7.25, s: 0.72, ry: 0.4 },
    { x: 2.35, z: 6.85, s: 0.64, ry: 1.2 },
    { x: -2.7, z: 6.2, s: 0.7, ry: 0.9 },
  ], root);
  scatter(kit.palm, [
    { x: -4.15, z: 4.85, s: 2.55, ry: 0.8 },
    { x: -5.2, z: 2.6, s: 2.4, ry: 1.4 },
    { x: 5.05, z: -2.15, s: 2.45, ry: 2.1 },
  ], root);
  scatter(kit.ropepost, [
    { x: -1.85, z: 7.55, s: 1.25, ry: 0.2 },
    { x: -3.35, z: 6.35, s: 1.15, ry: 0.7 },
    { x: 3.4, z: 6.4, s: 1.15, ry: 1.1 },
  ], root);

  extra.add(spawn(kit.palm, 4.55, 4.35, 2.2, 1.4));
  extra.add(spawn(kit.chest, 5.15, 2.85, 1.15, -0.8));
  extra.add(spawn(kit.dock, -5.35, -1.2, 2.15, 1.2));

  return {
    root,
    extra,
    flowers,
    cliffsA,
    cliffsB,
    walls,
    barrel: cannonPivot,
    sheet,
  };
}

function lipPoint(angle) {
  let radius = 6.55;
  let x = 0;
  let z = 0;
  for (let step = 0; step < 10; step++) {
    x = Math.cos(angle) * radius;
    z = Math.sin(angle) * radius + 0.9;
    if (groundHeight(x, z) > -0.05 && islandDistance(x, z) > 0.84) break;
    radius -= 0.22;
  }
  return { x, z };
}

function cliffRing() {
  const spots = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const p = lipPoint(a);
    if (p.z > 6.15 && Math.abs(p.x) < 2.3) continue;
    if (coversShip(p.x, p.z)) continue;
    spots.push({
      x: p.x,
      z: p.z,
      s: 2.85 + (i % 3) * 0.28,
      ry: -a + Math.PI,
      lift: -0.7,
    });
  }
  return spots;
}

function coversShip(x, z) {
  return z < -3.7 && Math.abs(x) < 3.8;
}

function pillars() {
  return [2.2, 0.55, -0.4].map((a, i) => {
    const p = lipPoint(a);
    if (coversShip(p.x, p.z)) return null;
    return { x: p.x, z: p.z, s: 3.4 + (i % 2) * 0.55, ry: a, lift: -0.45 };
  }).filter(Boolean);
}

function wallsSpots() {
  return [
    { x: -2.55, z: 5.4, s: 2.3, ry: 0.35, lift: 0.02 },
    { x: 2.7, z: 5.15, s: 2.2, ry: -0.4, lift: 0.02 },
    { x: 5.6, z: 3.6, s: 2.5, ry: 1.15, lift: 0 },
    { x: -5.7, z: 0.4, s: 2.4, ry: 0.2, lift: 0 },
    { x: -4.8, z: 5.5, s: 2.1, ry: 0.5, lift: 0.02 },
  ];
}

function flowersSpots() {
  return [
    { x: -4.6, z: 3.6, s: 1.35, ry: 0.4 },
    { x: 3.7, z: 5.7, s: 1.2, ry: 1.5 },
    { x: 5.5, z: -3.4, s: 1.45, ry: 2.2 },
  ];
}

function baked(template) {
  template.scene.updateMatrixWorld(true);
  let mesh = null;
  template.scene.traverse((obj) => {
    if (obj.isMesh && !mesh) mesh = obj;
  });
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  geo.computeBoundingBox();
  return { geo, mat: mesh.material, box: geo.boundingBox };
}

function scatter(template, spots, parent) {
  if (!spots.length) return null;
  const { geo, mat, box } = baked(template);
  const inst = new THREE.InstancedMesh(geo, mat, spots.length);
  inst.name = template.scene.name;
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.frustumCulled = false;
  spots.forEach((spot, i) => {
    const s = spot.s || 1;
    const y = groundHeight(spot.x, spot.z) - box.min.y * s + (spot.lift || 0);
    _dummy.position.set(spot.x, y, spot.z);
    _dummy.rotation.set(0, spot.ry || 0, 0);
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
  return inst;
}

function spawn(template, x, z, s, ry) {
  const obj = template.scene.clone(true);
  sit(obj, template, x, z, s, ry);
  return obj;
}

function sit(obj, template, x, z, s, ry) {
  obj.scale.setScalar(s);
  obj.rotation.y = ry;
  obj.position.set(x, 0, z);
  obj.updateMatrixWorld(true);
  _box.setFromObject(obj);
  obj.position.y += groundHeight(x, z) - _box.min.y;
  obj.userData.seat = template.box;
}

function waterfallSheet(uTime) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.48, 0.12, abs(vUv.x - 0.5));
        float flow = fract(vUv.y * 3.0 - uTime * 0.65);
        float foam = smoothstep(0.82, 1.0, flow) + pow(abs(sin(vUv.y * 28.0 - uTime * 8.0)), 10.0);
        vec3 col = mix(vec3(0.55, 0.86, 0.95), vec3(1.0), clamp(foam, 0.0, 1.0));
        float alpha = edge * (0.45 + foam * 0.5);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const group = new THREE.Group();
  for (const z of [0.2, -0.2]) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.72), mat);
    sheet.position.set(0, 0.05, z);
    if (z < 0) sheet.rotation.y = Math.PI;
    sheet.renderOrder = 3;
    group.add(sheet);
  }
  const foam = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), mat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.32, 0.16);
  foam.renderOrder = 3;
  group.add(foam);
  return group;
}

function signBoard() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 512, 280);
  ctx.fillStyle = "#1c4f86";
  roundRect(ctx, 12, 12, 488, 256, 28);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#e6c36a";
  ctx.stroke();
  ctx.fillStyle = "#f7f4ee";
  ctx.textAlign = "center";
  ctx.font = "600 40px Georgia, serif";
  ctx.fillText("the", 256, 78);
  ctx.font = "700 52px Georgia, serif";
  ctx.fillText("Atoll Current", 256, 148);
  ctx.fillStyle = "#f6e7a8";
  ctx.font = "800 40px sans-serif";
  ctx.fillText("PAR 3", 256, 214);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.38), mat);
  board.position.set(0, 0.22, 0.1);
  board.name = "HoleSign";
  board.renderOrder = 2;
  const back = board.clone();
  back.position.z = -0.1;
  back.rotation.y = Math.PI;
  const group = new THREE.Group();
  group.add(board, back);
  return group;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
