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

let template = null;

export function setAvatarTemplate(scene) {
  template = scene.getObjectByName("guest") || scene;
}

export function createAvatar(look) {
  if (!template) throw new Error("Avatar model is not loaded");
  const root = template.clone(true);
  const slots = ["Skin", "Suit", "Accent", "Hair", "Dark", "Putter", "Eye", "Pupil"];
  const made = new Map();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const name = obj.material.name;
    if (!slots.includes(name)) return;
    if (!made.has(name)) made.set(name, obj.material.clone());
    obj.material = made.get(name);
  });
  made.get("Skin").color.set(LOOKS.skins[look.skin]);
  made.get("Suit").color.set(LOOKS.suitColors[look.suitColor]);
  made.get("Accent").color.set(LOOKS.suitColors[look.accent % LOOKS.suitColors.length]);
  made.get("Hair").color.set(LOOKS.hairColors[look.hairColor]);

  const hair = look.hair;
  const hat = look.hat;
  const glasses = look.glasses;
  const suit = look.suit;
  root.traverse((obj) => {
    if (!obj.name) return;
    if (obj.name.startsWith("hair_")) obj.visible = obj.name === `hair_${hair}`;
    if (obj.name.startsWith("hat_")) obj.visible = obj.name === `hat_${hat}`;
    if (obj.name.startsWith("glasses_")) obj.visible = obj.name === `glasses_${glasses}`;
    if (obj.name === "suit_top") obj.visible = suit !== "trunks";
    if (obj.name === "suit_sleeve") obj.visible = suit === "rash";
    if (obj.name === "suit_stripe") obj.visible = suit === "rash";
    if (obj.name === "suit_belt") obj.visible = suit === "onepiece";
  });

  const names = ["hips", "torso", "head", "armL", "armR", "foreL", "foreR", "legL", "legR", "shinL", "shinR"];
  const bones = { root };
  for (const name of names) {
    bones[name] = root.getObjectByName(name);
    if (bones[name]) bones[name].rotation.order = "YXZ";
  }
  const eyes = root.getObjectByName("eyes");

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
      if (eyes) eyes.rotation.y = glance;
      if (this.mode === "putt" && this.modeT > 0.85) this.mode = "idle";
      if (this.mode === "miss" && this.modeT > 1.1) this.mode = "idle";
    },
    dispose() {
      root.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.dispose && made.has(obj.material.name)) {
          obj.material.dispose();
        }
      });
    },
  };
  address(bones);
  return avatar;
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
