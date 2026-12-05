import * as THREE from "three";
import {
  BALL_R,
  BLOW,
  CUP,
  TEE,
  WATER_Y,
  blowholeState,
  chevronPose,
  deckMask,
  greenMask,
  groundHeight,
  islandDistance,
  raftPose,
} from "./hole.js";

const _splashPos = new THREE.Vector3();
const _a = { x: 0, y: 0, z: 0, heading: 0, alpha: 1 };
const _b = { x: 0, y: 0, z: 0 };

export function createWorld(scene, mats, textures, park, pirate) {
  const group = new THREE.Group();
  scene.add(group);

  const sunDir = new THREE.Vector3(22, 28, 14).normalize();
  buildSky(scene, sunDir);
  const sand = buildSand(mats);
  group.add(sand);
  group.add(buildGreen(mats));
  group.add(buildTeeTurf(mats));
  buildCurbs(group);
  const canalMat = buildCanal(group);
  const mistMat = buildMist(group);
  buildHoleSign(group);
  const mounted = mountPark(group, park, mats, textures);
  const cove = mountPirate(group, pirate, mats);
  const blow = mounted.blow;
  const rafts = mounted.rafts;
  buildCup(group, mats, textures);
  const fish = buildFish();
  group.add(fish.mesh);
  const splashes = buildPool(new THREE.SphereGeometry(0.045, 6, 5), mats.foam, 36);
  const bubbles = buildPool(new THREE.SphereGeometry(0.02, 5, 4), mats.foam, 24);
  group.add(splashes.mesh, bubbles.mesh);
  const chevrons = buildChevrons();
  group.add(chevrons);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 28, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xff5a5a,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.15,
    })
  );
  ball.castShadow = true;
  group.add(ball);
  const contact = buildContact();
  group.add(contact);
  const aim = buildAim();
  group.add(aim);

  const world = {
    sand,
    ball,
    contact,
    aim,
    fish,
    splashes,
    bubbles,
    blow,
    cannon: cove.cannon,
    barrel: cove.barrel,
    setBallColor(hex) {
      ball.material.color.set(hex);
    },
    setTier(tier) {
      mats.uCaustic.value = tier.caustics;
      fish.mesh.visible = tier.fish;
      contact.visible = tier.contact;
      chevrons.count = tier.chevrons;
      const ns = tier.normalScale ?? 0.85;
      if (mats.sand.normalScale) mats.sand.normalScale.set(ns, ns);
      if (mats.turf.normalScale) mats.turf.normalScale.set(ns * 0.75, ns * 0.75);
      const dress = (root) => {
        root.traverse((obj) => {
          if (obj.name && obj.name.startsWith("detail_")) obj.visible = tier.detail !== false;
          if (obj.name === "Frond") obj.castShadow = !!tier.frondShadow;
        });
      };
      dress(park);
      if (pirate) dress(pirate);
    },
    splash(x, z) {
      emit(splashes, x, WATER_Y + 0.02, z, 10, 1.6, 0.05);
    },
    update(time, dt, simBall, tier) {
      mats.uTime.value = time;
      canalMat.uniforms.uTime.value = time;
      mistMat.uniforms.uTime.value = time;
      placeBall(ball, contact, simBall, dt);
      updateRafts(rafts, time);
      updateBlow(blow, time, bubbles, tier);
      updateChevrons(chevrons, time, tier);
      updateFish(fish, time);
      updatePool(splashes, dt, 2.2);
      updatePool(bubbles, dt, 1.1);
      for (let i = 0; i < cove.splashes.length; i++) {
        const s = cove.splashes[i];
        const p = s.getWorldPosition(_splashPos);
        if (Math.random() < 0.65) emit(splashes, p.x, p.y, p.z, 2, 1.4, 0.06);
      }
      if (simBall && simBall.wasWet && Math.hypot(simBall.vx, simBall.vz) > 0.4 && Math.random() < 0.4) {
        emit(bubbles, simBall.x, simBall.y + 0.04, simBall.z, 1, 0.4, 0.02);
      }
    },
  };
  world.setTier({ caustics: 0.7, fish: true, contact: false, chevrons: 10, detail: true, normalScale: 0.85, frondShadow: false });
  return world;
}

function buildSky(scene, sunDir) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sunDir.clone() } },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vDir = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(vec3(0.64, 0.84, 0.98), vec3(0.16, 0.48, 0.92), smoothstep(0.42, 0.85, h));
        col = mix(vec3(0.90, 0.95, 0.98), col, smoothstep(0.34, 0.5, h));
        float sun = pow(max(dot(dir, normalize(uSun)), 0.0), 900.0);
        float glow = pow(max(dot(dir, normalize(uSun)), 0.0), 6.0);
        col += vec3(1.0, 0.97, 0.9) * sun;
        col += vec3(1.0, 0.9, 0.7) * glow * 0.18;
        float grain = fract(sin(dot(dir.xy, vec2(12.9898, 78.233))) * 43758.5453);
        col += (grain - 0.5) * 0.015;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 20), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
}

function buildSand(mats) {
  const n = 150;
  const span = 28;
  const geo = new THREE.PlaneGeometry(span, span, n, n);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    let vx = x;
    let vy = h;
    let vz = z;
    if (h < -0.25) {
      const ang = Math.atan2(z - 1.05, x);
      const len = Math.hypot(x, z - 1.05) || 1;
      const push = (0.55 * Math.sin(ang * 3) + 0.28 * Math.sin(ang * 5 + 1.2)) * Math.min(1, (-0.25 - h) / 2.2);
      vx += (x / len) * push;
      vz += ((z - 1.05) / len) * push;
      vy = Math.round(h * 1.7) / 1.7;
    }
    pos.setXYZ(i, vx, vy, vz);
    const e = 0.22;
    const hl = groundHeight(x - e, z);
    const hr = groundHeight(x + e, z);
    const hd = groundHeight(x, z - e);
    const hu = groundHeight(x, z + e);
    const avg = (hl + hr + hd + hu) / 4;
    const slope = Math.hypot(hr - hl, hu - hd) / (2 * e);
    const ao = Math.max(0.42, Math.min(1, 1 - Math.max(0, avg - h) * 2.4 - Math.max(0, slope - 0.4) * 0.15));
    const edge = islandDistance(x, z);
    const radial = Math.hypot(x, z);
    const n = 0.5 + 0.5 * Math.sin(x * 0.83 + 0.4) * Math.cos(z * 0.71);
    let r;
    let g;
    let b;
    if (h < -0.35 || slope > 0.7) {
      r = 0.27 + n * 0.08;
      g = 0.22 + n * 0.05;
      b = 0.18 + n * 0.03;
    } else if (radial < 2.85) {
      r = 0.38 + n * 0.05;
      g = 0.32 + n * 0.03;
      b = 0.24;
    } else if (edge > 0.82) {
      r = 0.15 + n * 0.03;
      g = 0.4 + n * 0.05;
      b = 0.12;
    } else if (h < 0.02) {
      r = 0.4 + n * 0.04;
      g = 0.36 + n * 0.03;
      b = 0.3;
    } else {
      r = 0.2 + n * 0.03;
      g = 0.36 + n * 0.05;
      b = 0.13;
    }
    r *= ao;
    g *= ao;
    b *= ao;
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.sand);
  mesh.receiveShadow = true;
  return mesh;
}


function buildCup(group, mats, textures) {
  const y = groundHeight(CUP.x, CUP.z);
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.06, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x102226, roughness: 0.9 })
  );
  hole.position.set(CUP.x, y + 0.02, CUP.z);
  group.add(hole);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.018, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.4 })
  );
  rim.position.set(CUP.x, y + 0.12, CUP.z);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 6), mats.wood);
  pole.position.set(CUP.x, y + 0.8, CUP.z);
  pole.castShadow = true;
  group.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28, 6, 2), mats.flag);
  flag.position.set(CUP.x + 0.22, y + 1.28, CUP.z);
  flag.material = mats.flag.clone();
  flag.material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mats.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        transformed.z += sin(uv.x * 6.0 + uTime * 3.0) * 0.03 * uv.x;`
      );
  };
  group.add(flag);
}


function buildGreen(mats) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const x0 = -3.5;
  const x1 = 1.9;
  const z0 = -5.3;
  const z1 = -1.4;
  const nx = 40;
  const nz = 32;
  const verts = new Map();
  function vid(ix, iz) {
    const key = `${ix},${iz}`;
    if (verts.has(key)) return verts.get(key);
    const x = x0 + (ix / nx) * (x1 - x0);
    const z = z0 + (iz / nz) * (z1 - z0);
    const id = positions.length / 3;
    verts.set(key, id);
    const h = groundHeight(x, z);
    positions.push(x, h + 0.012, z);
    uvs.push(x * 0.55, z * 0.55);
    return id;
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const cx = x0 + ((ix + 0.5) / nx) * (x1 - x0);
      const cz = z0 + ((iz + 0.5) / nz) * (z1 - z0);
      if (greenMask(cx, cz) < 0.2) continue;
      if (Math.hypot(cx + 1.02, cz + 3.18) < 0.2) continue;
      const a = vid(ix, iz);
      const b = vid(ix + 1, iz);
      const c = vid(ix, iz + 1);
      const d = vid(ix + 1, iz + 1);
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.turf);
  mesh.receiveShadow = true;
  return mesh;
}

function buildTeeTurf(mats) {
  const positions = [];
  const indices = [];
  const x0 = -1.22;
  const x1 = 1.22;
  const z0 = 4.95;
  const z1 = 7.62;
  const nx = 14;
  const nz = 20;
  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + (ix / nx) * (x1 - x0);
      const z = z0 + (iz / nz) * (z1 - z0);
      positions.push(x, groundHeight(x, z) + 0.02, z);
    }
  }
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iz * (nx + 1) + ix;
      const b = a + 1;
      const c = a + (nx + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.turf);
  mesh.receiveShadow = true;
  return mesh;
}

const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.62 });

function buildCurbs(group) {
  const center = Math.atan2(CUP.z, CUP.x);
  const inner = [];
  for (let i = 0; i <= 16; i++) {
    const a = center - 0.78 + (i / 16) * 1.5;
    const radius = 2.72;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    inner.push({ x, y: groundHeight(x, z) + 0.08, z });
  }
  addCurb(group, inner);
  // Back and both sides. The front, toward the cup, stays open.
  addCurb(group, curbLine([-1.28, 7.58], [1.28, 7.58]));
  addCurb(group, curbLine([1.28, 7.58], [1.28, 5.35]));
  addCurb(group, curbLine([-1.28, 7.58], [-1.28, 5.35]));
}

function curbLine(a, b) {
  const steps = 6;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[1] + (b[1] - a[1]) * t;
    pts.push({ x, y: groundHeight(x, z) + 0.09, z });
  }
  return pts;
}

function addCurb(group, points) {
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    dir.set(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = dir.length();
    if (len < 0.04) continue;
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, Math.max(0.02, len - 0.06), 2, 8), stoneMat);
    mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function buildCanal(group) {
  const geo = new THREE.RingGeometry(3.05, 5.4, 72, 3);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        float r = length(vWorld.xz);
        float bank = smoothstep(3.15, 3.45, r) * (1.0 - smoothstep(5.05, 5.35, r));
        float flow = sin(atan(vWorld.z, vWorld.x) * 3.0 - uTime * 1.4);
        vec3 shallow = vec3(0.20, 0.82, 0.78);
        vec3 deep = vec3(0.02, 0.45, 0.58);
        vec3 col = mix(deep, shallow, 0.45 + 0.2 * flow);
        col += vec3(0.7, 0.95, 0.9) * pow(max(sin(vWorld.x * 1.7 + vWorld.z * 1.3 - uTime), 0.0), 8.0) * 0.25;
        gl_FragColor = vec4(col, 0.88 * bank);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -0.02;
  mesh.renderOrder = 1;
  mesh.name = "canal";
  group.add(mesh);
  return mat;
}

function buildMist(group) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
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
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float puff = 0.5 + 0.5 * sin(p.x * 7.0 + uTime * 0.15) * cos(p.y * 6.0 - uTime * 0.1);
        float ring = smoothstep(0.42, 0.55, r) * (1.0 - smoothstep(0.82, 1.05, r));
        float alpha = ring * (0.4 + 0.6 * puff) * 0.28;
        gl_FragColor = vec4(0.96, 0.98, 1.0, alpha);
      }
    `,
  });
  for (const y of [-4.6, -3.3]) {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(22, 40), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, 1.0);
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  return mat;
}

function buildHoleSign(group) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 512, 320);
  roundRect(ctx, 16, 16, 480, 288, 36);
  ctx.fillStyle = "#1c4f86";
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = "#e6c36a";
  ctx.stroke();
  ctx.fillStyle = "#f4f7fb";
  ctx.textAlign = "center";
  ctx.font = "600 42px Georgia, serif";
  ctx.fillText("the", 256, 88);
  ctx.font = "700 58px Georgia, serif";
  ctx.fillText("Atoll Current", 256, 168);
  ctx.font = "800 44px sans-serif";
  ctx.fillStyle = "#f6e7a8";
  ctx.fillText("PAR 3", 256, 244);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 1.7),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })
  );
  const x = -3.15;
  const z = 6.45;
  const y = groundHeight(x, z);
  board.position.set(x, y + 1.75, z);
  board.castShadow = true;
  group.add(board);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.8 });
  for (const dx of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 8), postMat);
    post.position.set(x + dx, y + 0.9, z);
    post.castShadow = true;
    group.add(post);
  }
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

function mountPark(group, park, mats, textures) {
  const raftProto = park.getObjectByName("Raft");
  const rafts = [];
  if (raftProto) {
    rafts.push(raftProto.clone(true), raftProto.clone(true));
    raftProto.removeFromParent();
    rafts.forEach((r) => group.add(r));
  }
  const face = park.getObjectByName("SignFace");
  if (face) {
    face.material = face.material.clone();
    face.material.map = textures.sign;
    face.material.color.set(0xffffff);
    face.material.roughness = 0.62;
    face.material.needsUpdate = true;
  }
  enableSway(park, mats.uTime);
  group.add(park);
  clearCourse(park, null);
  dressDiorama(park, null);
  return {
    blow: { group: park.getObjectByName("Blowhole"), dome: park.getObjectByName("BlowDome") },
    rafts,
  };
}

function mountPirate(group, pirate, mats) {
  if (!pirate) return { splashes: [] };
  enableFalls(pirate, mats.uTime);
  enableCloth(pirate, mats.uTime);
  const splashes = [];
  pirate.traverse((obj) => {
    if (obj.name === "Splash") splashes.push(obj);
    if (obj.isMesh) {
      obj.castShadow = obj.name !== "Waterfall";
      obj.receiveShadow = true;
    }
  });
  group.add(pirate);
  clearCourse(null, pirate);
  dressDiorama(null, pirate);
  return { splashes, cannon: pirate.getObjectByName("CutsceneCannon"), barrel: pirate.getObjectByName("CannonBarrel") };
}

const ASIDE = new Set([
  "Palm",
  "Umbrella",
  "Rock",
  "Coral",
  "detail_coral",
  "detail_shell",
  "detail_star",
  "detail_flower",
  "detail_fern",
  "detail_ear",
  "detail_bird",
  "detail_bloom",
  "Barrel",
  "Chest",
  "Crate",
  "CutsceneCannon",
  "Cannon",
  "LifeRing",
  "Anchor",
]);

function inTheWay(x, z) {
  const r = Math.hypot(x, z);
  if (r < 2.85) return true;
  if (greenMask(x, z) > 0.1) return true;
  if (Math.abs(x) < 2.2 && z > 4.45 && z < 8.2) return true;
  if (r > 3.0 && r < 5.45 && x > -2.35) return true;
  return false;
}

function clearCourse(park, pirate) {
  const roots = [park, pirate].filter(Boolean);
  const palmHomes = [
    [5.15, 3.15],
    [-5.05, 2.4],
    [4.7, -2.55],
    [-4.55, 4.55],
    [3.15, 6.85],
  ];
  let palmSlot = 0;
  for (const root of roots) {
    const found = [];
    root.traverse((obj) => {
      const base = obj.name.replace(/_\d+$/, "");
      if (ASIDE.has(base) || ASIDE.has(obj.name)) found.push(obj);
    });
    for (const obj of found) {
      const x = obj.position.x;
      const z = obj.position.z;
      const base = obj.name.replace(/_\d+$/, "");
      if (base === "Palm" && Math.hypot(x, z) < 3.2) {
        const home = palmHomes[palmSlot % palmHomes.length];
        palmSlot += 1;
        obj.position.set(home[0], groundHeight(home[0], home[1]) - 0.02, home[1]);
        obj.scale.multiplyScalar(0.62);
        continue;
      }
      if (base === "Umbrella") {
        obj.position.set(7.8, groundHeight(7.8, 5.6), 5.6);
        continue;
      }
      if (base === "CutsceneCannon") {
        obj.position.set(5.15, groundHeight(5.15, 7.55), 7.55);
        obj.lookAt(-0.2, obj.position.y + 0.25, 2.2);
        continue;
      }
      if (!inTheWay(x, z)) continue;
      const ang = Math.atan2(z, x);
      let nx = Math.cos(ang) * 7.35;
      let nz = Math.sin(ang) * 7.35;
      if (Math.abs(nx) < 2.5 && nz > 4.2) nx = nx >= 0 ? 3.8 : -3.8;
      obj.position.set(nx, groundHeight(nx, nz), nz);
    }
  }
}

const PARK_KEEP = new Set(["TubeRig", "Blowhole", "Palm", "Raft"]);
const PIRATE_KEEP = new Set(["Ship", "Falls", "SkullCave", "CutsceneCannon", "Barrel"]);

function contentRoot(root) {
  if (root.children.length === 1 && (root.children[0].name === "pirate" || root.children[0].name === "park")) {
    return root.children[0];
  }
  return root;
}

function dressDiorama(park, pirate) {
  const root = contentRoot(pirate || park);
  if (!root) return;
  const keep = pirate ? PIRATE_KEEP : PARK_KEEP;
  const palms = [];
  const barrels = [];
  for (const child of root.children) {
    if (!keep.has(child.name)) child.visible = false;
    if (child.name === "Palm") palms.push(child);
    if (child.name === "Barrel") barrels.push(child);
  }
  palms.forEach((palm, i) => {
    const homes = [
      [4.6, 2.2],
      [-4.7, 1.5],
    ];
    const home = homes[i];
    if (!home) {
      palm.visible = false;
      return;
    }
    palm.position.set(home[0], groundHeight(home[0], home[1]), home[1]);
    palm.scale.setScalar(0.95);
    palm.visible = true;
  });
  if (!pirate) return;
  const ship = pirate.getObjectByName("Ship");
  if (ship) {
    const x = 0.15;
    const z = -5.75;
    const y = groundHeight(x, z);
    ship.position.set(x, y, z);
    ship.rotation.y = 0.65;
    ship.scale.setScalar(0.78);
    ship.visible = true;
  }
  const falls = [];
  pirate.traverse((obj) => {
    if (obj.name === "Falls") falls.push(obj);
  });
  falls.forEach((fallsGroup) => {
    fallsGroup.visible = false;
  });
  root.traverse((obj) => {
    if (obj.name.startsWith("detail_")) obj.visible = false;
  });
  const cave = pirate.getObjectByName("SkullCave");
  if (cave) {
    const x = -3.4;
    const z = -4.15;
    cave.position.set(x, groundHeight(x, z) - 0.05, z);
    cave.rotation.y = 1.1;
    cave.scale.setScalar(1.05);
    cave.visible = true;
  }
  const cannon = pirate.getObjectByName("CutsceneCannon");
  if (cannon) {
    const x = 2.35;
    const z = 7.15;
    cannon.position.set(x, groundHeight(x, z), z);
    cannon.lookAt(-0.15, cannon.position.y + 0.25, 2.2);
    cannon.visible = true;
  }
  const spots = [
    [1.95, 7.4],
    [2.45, 7.05],
  ];
  barrels.forEach((barrel, i) => {
    const spot = spots[i];
    if (!spot) {
      barrel.visible = false;
      return;
    }
    barrel.position.set(spot[0], groundHeight(spot[0], spot[1]), spot[1]);
    barrel.rotation.y = 0.4 + i;
    barrel.visible = true;
  });
}

function enableFalls(root, uTime) {
  root.traverse((obj) => {
    if (!obj.isMesh || obj.name !== "Waterfall") return;
    const mat = obj.material;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec2 vFall;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFall = uv;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec2 vFall;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float streak = sin((vFall.y * 18.0 - uTime * 3.2) + vFall.x * 12.0);
          float foam = smoothstep(0.15, 0.85, streak * 0.5 + 0.5);
          diffuseColor.rgb = mix(vec3(0.35, 0.82, 0.9), vec3(1.0), foam);
          diffuseColor.a = 0.45 + foam * 0.5;`
        );
    };
    mat.customProgramCacheKey = () => "falls";
    mat.needsUpdate = true;
  });
}

function enableCloth(root, uTime) {
  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh || (obj.name !== "Sail" && obj.name !== "WakeFlag")) return;
    if (seen.has(obj.material)) return;
    seen.add(obj.material);
    const mat = obj.material;
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          transformed.z += sin(uTime * 1.6 + position.y * 3.0) * 0.04 * uv.x;`
        );
    };
    mat.customProgramCacheKey = () => "cloth";
    mat.needsUpdate = true;
  });
}

function enableSway(root, uTime) {
  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh || obj.name !== "Frond" || seen.has(obj.material)) return;
    seen.add(obj.material);
    const mat = obj.material;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float swTip = uv.y;
          float swPhase = uv.x * 6.283 + position.x * 0.2;
          transformed.x += sin(uTime * 1.35 + swPhase) * 0.07 * swTip;
          transformed.z += cos(uTime * 1.05 + swPhase) * 0.045 * swTip;`
        );
    };
    mat.customProgramCacheKey = () => "frond-sway";
    mat.needsUpdate = true;
  });
}

function buildFish() {
  const geo = new THREE.SphereGeometry(0.08, 8, 6);
  geo.scale(1.8, 0.4, 0.65);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    8
  );
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(8 * 3), 3);
  const colors = [0xff8a1e, 0x2ec4b6, 0xffd23f, 0xff6b6b, 0xf7f4ec, 0x7a5cff, 0x6fcf97, 0xff4d8d];
  const dummy = new THREE.Object3D();
  const phases = [];
  for (let i = 0; i < 8; i++) {
    phases.push(i * 0.8);
    const c = new THREE.Color(colors[i]);
    mesh.setColorAt(i, c);
    dummy.position.set(0, -2, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return { mesh, phases, dummy };
}

function buildChevrons() {
  const geo = new THREE.ConeGeometry(0.07, 0.16, 4);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshBasicMaterial({ color: 0xfff6df, transparent: true, opacity: 0.75, depthWrite: false }),
    12
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 10;
  return mesh;
}

function buildPool(geo, mat, n) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const parts = [];
  const arr = mesh.instanceMatrix.array;
  for (let i = 0; i < n; i++) {
    parts.push({ life: 0, x: 0, y: -4, z: 0, vx: 0, vy: 0, vz: 0, s: 0 });
    writeTRS(arr, i, 0, -4, 0, 0);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, parts };
}

function buildContact() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  grd.addColorStop(0, "rgba(0,0,0,0.45)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.42),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.visible = false;
  return mesh;
}

function buildAim() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(90 * 6);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: 0xfff4d2, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return mesh;
}

export function updateAim(mesh, points, count, width, colorHex) {
  if (!count) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.material.color.set(colorHex);
  const arr = mesh.geometry.attributes.position.array;
  const n = Math.min(count, 80);
  let v = 0;
  for (let i = 0; i < n - 1; i++) {
    const x1 = points[i * 3];
    const y1 = points[i * 3 + 1];
    const z1 = points[i * 3 + 2];
    const x2 = points[(i + 1) * 3];
    const y2 = points[(i + 1) * 3 + 1];
    const z2 = points[(i + 1) * 3 + 2];
    let dx = x2 - x1;
    let dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const px = -dz * width;
    const pz = dx * width;
    const o = v * 3;
    arr[o] = x1 + px;
    arr[o + 1] = y1 + 0.08;
    arr[o + 2] = z1 + pz;
    arr[o + 3] = x1 - px;
    arr[o + 4] = y1 + 0.08;
    arr[o + 5] = z1 - pz;
    v += 2;
  }
  mesh.geometry.attributes.position.needsUpdate = true;
  mesh.geometry.setDrawRange(0, Math.max(0, v - 2));
}

function placeBall(ball, contact, sim, dt) {
  if (!sim) return;
  ball.position.set(sim.x, sim.y, sim.z);
  const sp = Math.hypot(sim.vx, sim.vz);
  if (sp > 0.05) {
    const axis = _spinAxis;
    axis.set(sim.vz, 0, -sim.vx).normalize();
    ball.rotateOnWorldAxis(axis, (sp / BALL_R) * dt);
  }
  const h = groundHeight(sim.x, sim.z);
  contact.position.set(sim.x, h + 0.025, sim.z);
}

const _spinAxis = new THREE.Vector3();

function updateRafts(rafts, time) {
  for (let i = 0; i < rafts.length; i++) {
    raftPose(i, time, _a);
    const y = Math.max(WATER_Y + 0.02, groundHeight(_a.x, _a.z) + 0.08);
    rafts[i].position.set(_a.x, y, _a.z);
    rafts[i].rotation.y = _a.heading;
  }
}

function updateBlow(blow, time, bubbles, tier) {
  const st = blowholeState(time);
  let s = 0.2;
  if (st.phase === "warn") s = 0.25 + st.k * 0.85;
  else if (st.phase === "burst") s = 1.1 - st.k;
  blow.dome.scale.setScalar(Math.max(0.05, s));
  blow.dome.position.y = 0.1 + s * 0.16;
  if (st.phase === "burst" && st.k < 0.35 && tier.splashes > 8) {
    emit(bubbles, BLOW.x, blow.group.position.y + 0.3, BLOW.z, 3, 2.4, 0.03);
  }
}

function updateChevrons(mesh, time, tier) {
  const dummy = _dummy;
  const count = tier.chevrons;
  mesh.count = count;
  for (let i = 0; i < count; i++) {
    chevronPose(i, count, time, _a);
    dummy.position.set(_a.x, WATER_Y + 0.05, _a.z);
    dummy.rotation.set(-Math.PI / 2, 0, _a.heading);
    dummy.scale.setScalar(0.7 + _a.alpha);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

const _dummy = new THREE.Object3D();

function updateFish(fish, time) {
  if (!fish.mesh.visible) return;
  const dummy = fish.dummy;
  for (let i = 0; i < 8; i++) {
    const a = -time * 0.35 - fish.phases[i];
    const r = 3.85 + (i % 3) * 0.18;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    dummy.position.set(x, -0.1 + Math.sin(time * 2 + i) * 0.012, z);
    dummy.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));
    dummy.scale.setScalar(0.85 + (i % 3) * 0.12);
    dummy.updateMatrix();
    fish.mesh.setMatrixAt(i, dummy.matrix);
  }
  fish.mesh.instanceMatrix.needsUpdate = true;
}

function emit(pool, x, y, z, n, speed, size) {
  let left = n;
  for (let i = 0; i < pool.parts.length && left > 0; i++) {
    const p = pool.parts[i];
    if (p.life > 0) continue;
    const a = (i * 2.3 + x) % (Math.PI * 2);
    p.life = 0.7 + (i % 4) * 0.08;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = Math.cos(a) * speed * 0.35;
    p.vz = Math.sin(a) * speed * 0.35;
    p.vy = speed * (0.6 + (i % 5) * 0.08);
    p.s = size;
    left--;
  }
}

function updatePool(pool, dt, gravity) {
  const arr = pool.mesh.instanceMatrix.array;
  let dirty = false;
  for (let i = 0; i < pool.parts.length; i++) {
    const p = pool.parts[i];
    if (p.life <= 0) continue;
    dirty = true;
    p.life -= dt;
    p.vy -= gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const s = p.life > 0 ? p.s * (0.6 + p.life) : 0;
    writeTRS(arr, i, p.x, p.y, p.z, s);
    if (p.life <= 0) writeTRS(arr, i, 0, -4, 0, 0);
  }
  if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
}

function writeTRS(arr, i, x, y, z, s) {
  const o = i * 16;
  arr[o] = s;
  arr[o + 1] = 0;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = 0;
  arr[o + 5] = s;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = s;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}
