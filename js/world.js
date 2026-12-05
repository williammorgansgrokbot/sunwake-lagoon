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
  buildCourseEdge(group);
  buildTeeMat(group, mats);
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
      float blob(vec3 d, vec3 c, float r) {
        return smoothstep(r, r * 0.42, length(d - c));
      }
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.78, 0.48), vec3(0.35, 0.78, 0.98), smoothstep(0.0, 0.18, h));
        col = mix(col, vec3(0.12, 0.48, 0.95), smoothstep(0.16, 0.75, h));
        float sun = pow(max(dot(dir, normalize(uSun)), 0.0), 1400.0);
        float glow = pow(max(dot(dir, normalize(uSun)), 0.0), 8.0);
        col += vec3(1.0, 0.95, 0.82) * sun * 1.4;
        col += vec3(1.0, 0.78, 0.48) * glow * 0.22;
        float cloud = 0.0;
        cloud += blob(dir, normalize(vec3(0.6, 0.45, 0.4)), 0.22);
        cloud += blob(dir, normalize(vec3(0.85, 0.42, 0.15)), 0.16);
        cloud += blob(dir, normalize(vec3(-0.4, 0.5, 0.55)), 0.2);
        cloud += blob(dir, normalize(vec3(-0.15, 0.55, 0.7)), 0.14);
        cloud += blob(dir, normalize(vec3(0.15, 0.38, -0.4)), 0.18);
        col = mix(col, vec3(1.0, 0.98, 0.96), clamp(cloud, 0.0, 1.0) * 0.82);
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
    const m = deckMask(x, z);
    pos.setY(i, m > 0.45 ? h - 0.18 : h);
    const e = 0.22;
    const avg = (groundHeight(x - e, z) + groundHeight(x + e, z) + groundHeight(x, z - e) + groundHeight(x, z + e)) / 4;
    const ao = Math.max(0.45, Math.min(1, 1 - Math.max(0, avg - h) * 3.4));
    const patch = 0.5 + 0.5 * Math.sin(x * 0.31 + 0.4) * Math.cos(z * 0.27);
    let r = (1.02 + patch * 0.04) * ao;
    let g = (0.94 + patch * 0.03) * ao;
    let b = (0.74 + patch * 0.03) * ao;
    if (h < 0.02) {
      const wet = Math.min(1, (0.02 - h) / 0.2);
      r *= 1 - wet * 0.15;
      g *= 1 - wet * 0.12;
      b *= 1 - wet * 0.05;
    }
    if (h < -0.25) {
      const deep = Math.min(1, (-0.25 - h) / 1.1);
      r = r * (1 - deep) + 0.04 * deep;
      g = g * (1 - deep) + 0.22 * deep;
      b = b * (1 - deep) + 0.28 * deep;
    }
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

function buildCourseEdge(group) {
  const border = new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.48 });
  const lip = new THREE.MeshStandardMaterial({ color: 0x146b32, roughness: 0.7 });
  const center = Math.atan2(CUP.z, CUP.x);
  for (let i = 0; i < 46; i++) {
    const a = center - 1.0 + (i / 45) * 2.0;
    for (const radius of [2.95, 4.4]) {
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      if (greenMask(x, z) < 0.08) continue;
      const h = groundHeight(x, z);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.11), border);
      board.position.set(x, Math.max(h + 0.03, 0.028), z);
      board.rotation.y = -a + Math.PI / 2;
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.018, 0.028), lip);
      trim.position.set(x, Math.max(h + 0.055, 0.05), z);
      trim.rotation.y = board.rotation.y;
      group.add(trim);
    }
  }
}

function buildTeeMat(group, mats) {
  const y = groundHeight(TEE.x, TEE.z);
  const border = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.06, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.55 })
  );
  border.position.set(TEE.x, y + 0.01, TEE.z - 0.05);
  border.receiveShadow = true;
  group.add(border);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.05, 1.4), mats.turf);
  pad.position.set(TEE.x, y + 0.045, TEE.z - 0.05);
  pad.receiveShadow = true;
  group.add(pad);
  buildPavers(group);
}

function buildPavers(group) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#f3ead8";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#cbb89a";
  g.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 6 + col * 30 + (row % 2) * 8;
      g.strokeRect(x, 6 + row * 30, 22, 22);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, color: 0xfff6ea });
  const path = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 3.2), mat);
  const y = groundHeight(2.15, 5.4);
  path.position.set(2.15, y + 0.03, 5.4);
  path.receiveShadow = true;
  group.add(path);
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
    [7.1, -0.4],
    [7.4, -2.6],
    [-7.5, -0.2],
    [-6.9, -2.8],
    [7.6, 2.4],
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
    dummy.position.set(x, -0.04 + Math.sin(time * 2 + i) * 0.015, z);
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
