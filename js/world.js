import * as THREE from "three";
import {
  BALL_R,
  BLOW,
  CUP,
  DRESSING,
  HOPPER,
  RAILS,
  ROCKS,
  TEE,
  TUBE_POINTS,
  WATER_Y,
  blowholeState,
  catmull,
  chevronPose,
  deckMask,
  groundHeight,
  hutPosts,
  raftPose,
} from "./hole.js";

const _a = { x: 0, y: 0, z: 0, heading: 0, alpha: 1 };
const _b = { x: 0, y: 0, z: 0 };

export function createWorld(scene, mats, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const sunDir = new THREE.Vector3(22, 28, 14).normalize();
  buildSky(scene, sunDir);
  const sand = buildSand(mats);
  group.add(sand);
  group.add(buildDeck(mats));
  buildRocks(group, mats);
  buildPalms(group, mats);
  buildHut(group, mats, textures);
  buildTube(group, mats);
  const blow = buildBlowhole(group, mats);
  const rafts = [buildRaft(mats), buildRaft(mats)];
  rafts.forEach((r) => group.add(r));
  buildCup(group, mats, textures);
  buildSign(group, mats);
  buildShells(group, mats);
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
    setBallColor(hex) {
      ball.material.color.set(hex);
    },
    setTier(tier) {
      mats.uCaustic.value = tier.caustics;
      fish.mesh.visible = tier.fish;
      contact.visible = tier.contact;
      chevrons.count = tier.chevrons;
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
      if (simBall && simBall.wasWet && Math.hypot(simBall.vx, simBall.vz) > 0.4 && Math.random() < 0.4) {
        emit(bubbles, simBall.x, simBall.y + 0.04, simBall.z, 1, 0.4, 0.02);
      }
    },
  };
  world.setTier({ caustics: 0.7, fish: true, contact: false, chevrons: 10 });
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
        vec3 col = mix(vec3(0.99, 0.84, 0.68), vec3(0.50, 0.80, 0.96), smoothstep(0.0, 0.28, h));
        col = mix(col, vec3(0.23, 0.56, 0.93), smoothstep(0.22, 0.85, h));
        float sun = pow(max(dot(dir, normalize(uSun)), 0.0), 900.0);
        float glow = pow(max(dot(dir, normalize(uSun)), 0.0), 7.0);
        col += vec3(1.0, 0.97, 0.9) * sun * 2.0;
        col += vec3(1.0, 0.75, 0.45) * glow * 0.32;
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
  const stains = [
    { x: 1.2, z: -0.4, color: [1.15, 0.72, 0.68] },
    { x: -1.4, z: 0.8, color: [1.1, 0.78, 0.84] },
    { x: 0.4, z: 1.1, color: [0.95, 0.7, 0.75] },
  ];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    const m = deckMask(x, z);
    pos.setY(i, m > 0.45 ? h - 0.18 : h);
    const e = 0.22;
    const avg = (groundHeight(x - e, z) + groundHeight(x + e, z) + groundHeight(x, z - e) + groundHeight(x, z + e)) / 4;
    const ao = Math.max(0.55, Math.min(1, 1 - Math.max(0, avg - h) * 3.2));
    let r = ao;
    let g = ao;
    let b = ao * 0.98;
    for (let s = 0; s < stains.length; s++) {
      const d = Math.hypot(x - stains[s].x, z - stains[s].z);
      const k = Math.max(0, 1 - d / 0.7);
      r = r * (1 - k) + stains[s].color[0] * k;
      g = g * (1 - k) + stains[s].color[1] * k;
      b = b * (1 - k) + stains[s].color[2] * k;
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

function buildDeck(mats) {
  const group = new THREE.Group();
  const flat = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.9), mats.wood);
  flat.position.set(0, 0.18, 6.55);
  flat.receiveShadow = true;
  flat.castShadow = true;
  group.add(flat);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.06, 1.35), mats.wood);
  ramp.position.set(0, 0.06, 5.15);
  ramp.rotation.x = 0.22;
  ramp.receiveShadow = true;
  ramp.castShadow = true;
  group.add(ramp);
  for (const rail of RAILS) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(rail.hx * 2, rail.h * 0.55, rail.hz * 2), mats.wood);
    mesh.position.set(rail.x, rail.h * 0.45, rail.z);
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

function buildRocks(group, mats) {
  const geos = [0, 1, 2, 3].map((v) => rockGeo(v));
  for (const rock of ROCKS) {
    const mesh = new THREE.Mesh(geos[rock.v % 4], rock.tint === "coral" ? mats.coral : mats.rock);
    mesh.position.set(rock.x, groundHeight(rock.x, rock.z) - 0.05, rock.z);
    mesh.scale.set(rock.r, rock.h, rock.r * (0.85 + rock.v * 0.05));
    mesh.rotation.y = rock.v * 1.3;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function rockGeo(variant) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position;
  const offs = [
    [0.2, 0.5, 0.15],
    [0.7, 0.25, 0.4],
    [0.15, 0.8, 0.55],
    [0.55, 0.35, 0.2],
  ][variant];
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = Math.sin(x * 3.2 + offs[0] * 6) * Math.cos(y * 2.6 + offs[1] * 5) * Math.sin(z * 2.8 + offs[2] * 4);
    const s = 1 + n * 0.16;
    p.setXYZ(i, x * s * (1.05 + offs[0] * 0.3), y * s * (0.72 + offs[1] * 0.25), z * s * (0.9 + offs[2] * 0.3));
    const top = Math.max(0, y);
    color[i * 3] = 0.85 + top * 0.2;
    color[i * 3 + 1] = 0.75 + top * 0.15;
    color[i * 3 + 2] = 0.7 + top * 0.1;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildPalms(group, mats) {
  const frond = frondGeo();
  for (const palm of DRESSING.palms) {
    const tree = new THREE.Group();
    const curve = trunkCurve(palm.v);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.09 * palm.s, 7, false), mats.bark);
    trunk.castShadow = true;
    tree.add(trunk);
    const top = curve.getPoint(1);
    const count = 7 + (palm.v % 3);
    for (let i = 0; i < count; i++) {
      const leaf = new THREE.Mesh(frond, mats.leaf);
      leaf.position.copy(top);
      leaf.rotation.y = (i / count) * Math.PI * 2 + palm.rot;
      leaf.rotation.z = 0.55 + (i % 3) * 0.08;
      leaf.scale.setScalar(0.85 * palm.s);
      leaf.castShadow = true;
      tree.add(leaf);
    }
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mats.wood);
    nut.position.set(top.x + 0.05, top.y - 0.15, top.z);
    tree.add(nut);
    tree.position.set(palm.x, groundHeight(palm.x, palm.z) - 0.02, palm.z);
    tree.rotation.y = palm.rot;
    group.add(tree);
  }
}

function trunkCurve(variant) {
  const lean = [0.18, -0.22, 0.32, -0.08][variant];
  const height = [2.25, 1.9, 2.45, 1.7][variant];
  const pts = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    pts.push(new THREE.Vector3(lean * t * t, t * height, Math.sin(t * Math.PI) * lean * 0.25));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function frondGeo() {
  const geo = new THREE.PlaneGeometry(0.42, 1.7, 1, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = (y + 0.85) / 1.7;
    p.setZ(i, -Math.sin(t * 1.15) * 0.48);
    p.setX(i, p.getX(i) * (1 - t * 0.35));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildHut(group, mats) {
  const hut = DRESSING.hut;
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.25), mats.wood);
  deck.position.y = 0.42;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  for (const post of hutPosts()) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.5, 6), mats.bark);
    mesh.position.set(post.x - hut.x, 0.2, post.z - hut.z);
    const local = g.worldToLocal ? null : mesh;
    g.add(mesh);
    mesh.position.set(
      Math.cos(-hut.rot) * (post.x - hut.x) - Math.sin(-hut.rot) * (post.z - hut.z),
      0.18,
      Math.sin(-hut.rot) * (post.x - hut.x) + Math.cos(-hut.rot) * (post.z - hut.z)
    );
    mesh.castShadow = true;
  }
  for (let i = 0; i < 3; i++) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15 - i * 0.18, 0.42, 8), mats.thatch);
    roof.position.y = 0.85 + i * 0.22;
    roof.castShadow = true;
    g.add(roof);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.06), mats.wood);
  rail.position.set(0, 0.62, 0.58);
  g.add(rail);
  g.position.set(hut.x, groundHeight(hut.x, hut.z), hut.z);
  g.rotation.y = hut.rot;
  group.add(g);
}

function buildTube(group, mats) {
  const tubular = 48;
  const radial = 10;
  const arc = Math.PI * 1.45;
  const radius = 0.26;
  const positions = [];
  const colors = [];
  const indices = [];
  const tmp = { x: 0, y: 0, z: 0 };
  const tmp2 = { x: 0, y: 0, z: 0 };
  let px = 0;
  let py = 1;
  let pz = 0;
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    catmull(TUBE_POINTS, t, tmp);
    catmull(TUBE_POINTS, Math.min(1, t + 0.01), tmp2);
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
      const aqua = j / radial;
      colors.push(0.96 - aqua * 0.35, 0.62 + aqua * 0.22, 0.58 + aqua * 0.28);
    }
  }
  const cols = radial + 1;
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      indices.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mats.fiberglass);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 0.28, 16, 1, true), mats.fiberglass);
  hopper.position.set(HOPPER.x, 0.18, HOPPER.z);
  hopper.castShadow = true;
  group.add(hopper);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 18), mats.coral);
  lip.position.set(HOPPER.x, 0.3, HOPPER.z);
  lip.rotation.x = Math.PI / 2;
  group.add(lip);
}

function buildBlowhole(group) {
  const g = new THREE.Group();
  const baseY = groundHeight(BLOW.x, BLOW.z);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.1, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xffb0a2, roughness: 0.55 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  ring.castShadow = true;
  g.add(ring);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0xd9fff6,
      roughness: 0.05,
      transmission: 0,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1,
    })
  );
  dome.position.y = 0.12;
  g.add(dome);
  g.position.set(BLOW.x, baseY, BLOW.z);
  group.add(g);
  return { group: g, dome };
}

function buildRaft(mats) {
  const g = new THREE.Group();
  for (let i = -1; i <= 1; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), mats.bark);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0, i * 0.14);
    log.castShadow = true;
    g.add(log);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.42), mats.wood);
  deck.position.y = 0.08;
  deck.castShadow = true;
  g.add(deck);
  return g;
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

function buildSign(group, mats) {
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 0.05), mats.sign);
  board.position.set(-1.15, 0.72, 7.35);
  board.castShadow = true;
  group.add(board);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), mats.wood);
  post.position.set(-1.15, 0.35, 7.35);
  group.add(post);
}

function buildShells(group, mats) {
  const shell = new THREE.SphereGeometry(0.08, 8, 6);
  shell.scale(1.4, 0.45, 1);
  for (const s of DRESSING.shells) {
    const mesh = new THREE.Mesh(shell, mats.coral);
    mesh.position.set(s.x, groundHeight(s.x, s.z) + 0.03, s.z);
    mesh.rotation.y = s.rot;
    mesh.scale.setScalar(s.s);
    group.add(mesh);
  }
  const star = new THREE.IcosahedronGeometry(0.07, 0);
  for (const s of DRESSING.starfish) {
    const mesh = new THREE.Mesh(star, mats.coral);
    mesh.position.set(s.x, groundHeight(s.x, s.z) + 0.03, s.z);
    mesh.rotation.y = s.rot;
    mesh.scale.set(s.s, 0.35 * s.s, s.s);
    group.add(mesh);
  }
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
