import * as THREE from "three";

export const LOOKS = {
  skins: ["#F6E2D3", "#E8C4A8", "#D4A574", "#A86B45", "#7A5230", "#4A3124"],
  hairStyles: [
    { id: "bald", label: "Bald" },
    { id: "short", label: "Short" },
    { id: "medium", label: "Medium" },
    { id: "long", label: "Long" },
    { id: "bun", label: "Bun" },
  ],
  hairColors: ["#1C1A19", "#3B2A22", "#6B3E2A", "#A8643A", "#E0C07A", "#B7BCC4"],
  suits: [
    { id: "trunks", label: "Trunks" },
    { id: "onepiece", label: "One-piece" },
    { id: "rash", label: "Rash guard" },
  ],
  suitColors: ["#FF6B6B", "#2EC4B6", "#FFB703", "#FF4D8D", "#5B6CFF", "#16324F", "#F7F4EC", "#6FCF97"],
  hats: [
    { id: "none", label: "None" },
    { id: "cap", label: "Cap" },
    { id: "bucket", label: "Bucket" },
    { id: "visor", label: "Visor" },
    { id: "flowers", label: "Flowers" },
  ],
  glasses: [
    { id: "none", label: "None" },
    { id: "wayfarer", label: "Wayfarers" },
    { id: "round", label: "Round" },
    { id: "sport", label: "Sport" },
  ],
  balls: [
    { id: "coral", hex: "#FF5A5A" },
    { id: "mango", hex: "#FF8A1E" },
    { id: "gold", hex: "#FFD23F" },
    { id: "lime", hex: "#7DDE4A" },
    { id: "aqua", hex: "#2EC4B6" },
    { id: "blue", hex: "#3A86FF" },
    { id: "violet", hex: "#7A5CFF" },
    { id: "pink", hex: "#FF4D8D" },
    { id: "pearl", hex: "#F7F4EC" },
    { id: "navy", hex: "#16324F" },
    { id: "sand", hex: "#E7C39A" },
    { id: "sea", hex: "#1F7A8C" },
  ],
};

const DEFAULTS = [
  { skin: 1, hair: "short", hairColor: 1, suit: "trunks", suitColor: 0, accent: 2, hat: "none", glasses: "none", ball: 0 },
  { skin: 3, hair: "bun", hairColor: 4, suit: "onepiece", suitColor: 1, accent: 2, hat: "visor", glasses: "round", ball: 2 },
  { skin: 5, hair: "bald", hairColor: 0, suit: "rash", suitColor: 5, accent: 8, hat: "cap", glasses: "sport", ball: 8 },
  { skin: 0, hair: "long", hairColor: 5, suit: "trunks", suitColor: 3, accent: 1, hat: "flowers", glasses: "none", ball: 6 },
  { skin: 2, hair: "medium", hairColor: 3, suit: "onepiece", suitColor: 2, accent: 0, hat: "bucket", glasses: "wayfarer", ball: 3 },
  { skin: 4, hair: "short", hairColor: 0, suit: "rash", suitColor: 7, accent: 8, hat: "none", glasses: "sport", ball: 4 },
];

export function defaultLook(index) {
  const d = DEFAULTS[index % DEFAULTS.length];
  return { ...d };
}

export function ballHex(look) {
  return LOOKS.balls[look.ball % LOOKS.balls.length].hex;
}

export function createAvatar(look) {
  const skinMat = new THREE.MeshStandardMaterial({ color: LOOKS.skins[look.skin], roughness: 0.58 });
  const suitMat = new THREE.MeshStandardMaterial({ color: LOOKS.suitColors[look.suitColor], roughness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: LOOKS.suitColors[look.accent % LOOKS.suitColors.length], roughness: 0.38 });
  const hairMat = new THREE.MeshStandardMaterial({ color: LOOKS.hairColors[look.hairColor], roughness: 0.65 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.25, metalness: 0.1 });
  const putterMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, metalness: 0.15 });

  const root = new THREE.Group();
  root.name = "guest";
  const hips = joint(root, 0, 0.5, 0);
  const torso = joint(hips, 0, 0.16, 0);
  const head = joint(torso, 0, 0.28, 0);
  const armL = joint(torso, 0.2, 0.12, 0);
  const armR = joint(torso, -0.2, 0.12, 0);
  const foreL = joint(armL, 0, -0.2, 0);
  const foreR = joint(armR, 0, -0.2, 0);
  const legL = joint(hips, 0.09, -0.02, 0);
  const legR = joint(hips, -0.09, -0.02, 0);
  const shinL = joint(legL, 0, -0.22, 0);
  const shinR = joint(legR, 0, -0.22, 0);

  const bones = { root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR };

  addMesh(hips, capsule(0.13, 0.12, skinMat), 0, -0.02, 0);
  addMesh(torso, capsule(0.15, 0.16, skinMat), 0, 0.02, 0);
  const headMesh = addMesh(head, new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), skinMat), 0, 0.08, 0);
  headMesh.castShadow = true;

  addMesh(armL, capsule(0.045, 0.12, skinMat), 0, -0.1, 0);
  addMesh(armR, capsule(0.045, 0.12, skinMat), 0, -0.1, 0);
  addMesh(foreL, capsule(0.04, 0.12, skinMat), 0, -0.1, 0);
  addMesh(foreR, capsule(0.04, 0.12, skinMat), 0, -0.1, 0);
  addMesh(legL, capsule(0.055, 0.14, skinMat), 0, -0.12, 0);
  addMesh(legR, capsule(0.055, 0.14, skinMat), 0, -0.12, 0);
  addMesh(shinL, capsule(0.048, 0.14, skinMat), 0, -0.12, 0);
  addMesh(shinR, capsule(0.048, 0.14, skinMat), 0, -0.12, 0);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ec, roughness: 0.4 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 });
  const eyes = new THREE.Group();
  head.add(eyes);
  eyes.position.set(0, 0.09, 0.1);
  for (const x of [-0.045, 0.045]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
    e.position.set(x, 0, 0);
    e.scale.z = 0.7;
    eyes.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), pupil);
    p.position.set(x, 0, 0.02);
    eyes.add(p);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 10, Math.PI), accentMat);
  smile.position.set(0, 0.02, 0.13);
  smile.rotation.x = Math.PI;
  smile.rotation.z = Math.PI;
  head.add(smile);

  buildHair(head, look.hair, hairMat);
  buildHat(head, look.hat, suitMat, accentMat);
  buildGlasses(head, look.glasses, dark);
  buildSuit(bones, look.suit, suitMat, accentMat);

  const putter = new THREE.Group();
  foreR.add(putter);
  putter.position.set(0, -0.18, 0.04);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), putterMat);
  shaft.position.y = -0.2;
  putter.add(shaft);
  const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.045), putterMat);
  pHead.position.set(0.02, -0.55, 0.02);
  putter.add(pHead);
  bones.putter = putter;

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const avatar = {
    group: root,
    bones,
    eyes,
    mode: "idle",
    modeT: 0,
    time: 0,
    look,
    play(mode) {
      this.mode = mode;
      this.modeT = 0;
    },
    update(dt, aimPower = 0) {
      this.time += dt;
      this.modeT += dt;
      address(bones);
      if (this.mode === "aim") poseAim(bones, aimPower);
      else if (this.mode === "putt") posePutt(bones, this.modeT);
      else if (this.mode === "miss") poseMiss(bones, this.modeT);
      else if (this.mode === "cheer") poseCheer(bones, this.modeT, look.ball % 3);
      else poseIdle(bones, this.time);
      const glance = this.mode === "idle" ? Math.sin(this.time * 0.8) * 0.35 : 0;
      eyes.rotation.y = glance;
      if (this.mode === "putt" && this.modeT > 0.85) this.mode = "idle";
      if (this.mode === "miss" && this.modeT > 1.1) this.mode = "idle";
    },
    dispose() {
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry.dispose();
          if (obj.material && obj.material.dispose) obj.material.dispose();
        }
      });
    },
  };
  address(bones);
  return avatar;
}

function joint(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.order = "YXZ";
  parent.add(g);
  return g;
}

function addMesh(parent, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function capsule(radius, length, material) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material);
}

function buildHair(head, style, mat) {
  if (style === "bald") return;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
  cap.position.y = 0.12;
  head.add(cap);
  if (style === "short") return;
  if (style === "medium" || style === "long") {
    const drop = style === "long" ? 0.34 : 0.18;
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mat);
    back.scale.set(1.1, 1.3, 0.7);
    back.position.set(0, 0.02 - drop * 0.2, -0.08);
    head.add(back);
    if (style === "long") {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, drop, 3, 6), mat);
      tail.position.set(0, -0.08, -0.1);
      head.add(tail);
    }
  }
  if (style === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mat);
    bun.position.set(0, 0.22, -0.04);
    head.add(bun);
  }
}

function buildHat(head, hat, suit, accent) {
  if (hat === "none") return;
  if (hat === "cap" || hat === "visor") {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), suit);
    crown.position.y = 0.16;
    if (hat === "cap") head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16), suit);
    brim.scale.set(1.15, 1, 0.7);
    brim.position.set(0, 0.15, 0.08);
    head.add(brim);
  }
  if (hat === "bucket") {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.1, 16), suit);
    crown.position.y = 0.2;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 18), accent);
    brim.position.y = 0.15;
    head.add(brim);
  }
  if (hat === "flowers") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 6, 16), accent);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.18;
    head.add(band);
    const colors = [0xff6b6b, 0xffd23f, 0xffffff, 0xff4d8d, 0x2ec4b6];
    for (let i = 0; i < 5; i++) {
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 8, 6),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.5 })
      );
      const a = (i / 5) * Math.PI * 2;
      petal.position.set(Math.cos(a) * 0.15, 0.2, Math.sin(a) * 0.15);
      head.add(petal);
    }
  }
}

function buildGlasses(head, kind, dark) {
  if (kind === "none") return;
  const g = new THREE.Group();
  g.position.set(0, 0.09, 0.12);
  head.add(g);
  if (kind === "round") {
    for (const x of [-0.05, 0.05]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), dark);
      ring.position.set(x, 0, 0);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), dark);
      lens.position.set(x, 0, 0.002);
      g.add(lens);
    }
  } else if (kind === "wayfarer") {
    for (const x of [-0.05, 0.05]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.01), dark);
      lens.position.set(x, 0, 0);
      g.add(lens);
    }
  } else {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.012), dark);
    g.add(bar);
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x16324f, roughness: 0.15, metalness: 0.2 });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.008), lensMat);
    lens.position.z = 0.006;
    g.add(lens);
  }
}

function buildSuit(bones, suit, suitMat, accent) {
  const trunks = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.16, 14), suitMat);
  trunks.position.y = -0.02;
  bones.hips.add(trunks);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 14), accent);
  band.position.y = 0.06;
  bones.hips.add(band);
  if (suit === "trunks") return;
  const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.16, 4, 8), suitMat);
  top.position.y = 0.04;
  bones.torso.add(top);
  if (suit === "rash") {
    for (const arm of [bones.armL, bones.armR]) {
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.1, 3, 6), suitMat);
      sleeve.position.y = -0.08;
      arm.add(sleeve);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.18), accent);
    stripe.position.set(0, 0.08, 0.04);
    bones.torso.add(stripe);
  } else {
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 14), accent);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = -0.08;
    bones.torso.add(belt);
  }
}

function address(b) {
  b.hips.rotation.set(0.08, 0, 0);
  b.torso.rotation.set(0.28, 0, 0);
  b.head.rotation.set(-0.22, 0, 0);
  b.armL.rotation.set(0.35, 0, 0.25);
  b.armR.rotation.set(0.45, 0.1, -0.15);
  b.foreL.rotation.set(0.4, 0, 0);
  b.foreR.rotation.set(0.55, 0, 0);
  b.legL.rotation.set(-0.18, 0, 0.04);
  b.legR.rotation.set(-0.12, 0, -0.04);
  b.shinL.rotation.set(0.28, 0, 0);
  b.shinR.rotation.set(0.22, 0, 0);
  b.root.position.y = 0;
}

function poseIdle(b, t) {
  const w = Math.sin(t * 1.7);
  b.hips.rotation.z = w * 0.035;
  b.torso.rotation.z = -w * 0.03;
  b.head.rotation.y = Math.sin(t * 0.55) * 0.22;
  b.head.rotation.x = -0.18 + Math.sin(t * 1.3) * 0.03;
}

function poseAim(b, power) {
  const p = Math.max(0, Math.min(1, power));
  b.torso.rotation.y = -0.15 - 0.4 * p;
  b.hips.rotation.y = -0.1 * p;
  b.head.rotation.y = 0.2 + 0.15 * p;
  b.armR.rotation.x = 0.45 - 1.05 * p;
  b.foreR.rotation.x = 0.55 - 0.35 * p;
  b.torso.rotation.x = 0.28 + 0.12 * p;
}

function posePutt(b, t) {
  const k = Math.min(1, t / 0.42);
  const swing = Math.sin(k * Math.PI);
  b.torso.rotation.y = -0.45 + swing * 0.9;
  b.hips.rotation.y = -0.2 + swing * 0.55;
  b.armR.rotation.x = -0.6 + swing * 1.5;
  b.foreR.rotation.x = 0.2 + swing * 0.4;
  b.head.rotation.x = -0.15;
}

function poseMiss(b, t) {
  const k = Math.sin(Math.min(1, t) * Math.PI * 3);
  b.head.rotation.y = k * 0.25;
  b.torso.rotation.x = 0.4;
  b.head.rotation.x = 0.05;
}

function poseCheer(b, t, variant) {
  const pop = Math.sin(Math.min(1, t * 1.6) * Math.PI);
  if (variant === 0) {
    b.armL.rotation.z = 0.3 + pop * 1.8;
    b.armR.rotation.z = -0.2 - pop * 1.8;
    b.armL.rotation.x = -0.4 * pop;
    b.armR.rotation.x = -0.4 * pop;
    b.root.position.y = Math.max(0, Math.sin(t * 10)) * 0.06 * (t < 0.7 ? 1 : 0.3);
  } else if (variant === 1) {
    b.torso.rotation.y = Math.sin(t * 6) * 0.4 * pop;
    b.armL.rotation.z = 1.2 * pop;
    b.armR.rotation.z = -1.2 * pop;
    b.hips.rotation.y = Math.sin(t * 6) * 0.3 * pop;
  } else {
    b.torso.rotation.x = 0.5 - pop * 0.7;
    b.head.rotation.x = -0.4 * pop;
    b.armL.rotation.x = -1.1 * pop;
    b.armR.rotation.x = -1.1 * pop;
  }
  b.head.rotation.y = Math.sin(t * 3) * 0.1;
}
