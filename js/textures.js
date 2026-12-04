// Painted textures. Each one is a deliberate drawing, generated once at boot.

import * as THREE from "three";

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  return { c, g };
}

function tex(canvasEl, wrap = true) {
  const t = new THREE.CanvasTexture(canvasEl);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (wrap) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createTextures() {
  return {
    sand: sandTex(),
    sandNormal: sandNormal(),
    turf: turfTex(),
    grass: grassTex(),
    wood: woodTex(),
    thatch: thatchTex(),
    bark: barkTex(),
    leaf: leafTex(),
    foam: foamTex(),
    flag: flagTex(),
    sign: signTex(),
  };
}

function sandTex() {
  const { c, g } = canvas(512, 512);
  g.fillStyle = "#f3e2c4";
  g.fillRect(0, 0, 512, 512);
  const washes = [
    ["#f7ead0", 80, 60, 140],
    ["#e7c99a", 300, 180, 160],
    ["#f6d7c2", 140, 340, 120],
    ["#efe0b0", 400, 400, 150],
    ["#e8d2ae", 40, 420, 90],
  ];
  for (const [color, x, y, r] of washes) {
    const grd = g.createRadialGradient(x, y, 8, x, y, r);
    grd.addColorStop(0, color);
    grd.addColorStop(1, "rgba(243, 226, 196, 0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 4200; i++) {
    const x = hash(i * 2.17) * 512;
    const y = hash(i * 4.91) * 512;
    const s = 0.4 + hash(i * 1.7) * 1.8;
    const shade = hash(i * 8.2);
    const a = 0.05 + shade * 0.12;
    g.fillStyle = shade > 0.55 ? `rgba(255, 246, 226, ${a})` : `rgba(140, 96, 52, ${a})`;
    g.fillRect(x, y, s, s * 0.65);
  }
  g.fillStyle = "rgba(255, 176, 150, 0.35)";
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.ellipse(hash(i + 3) * 512, hash(i + 9) * 512, 3 + hash(i) * 4, 2, hash(i) * 2, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

function sandNormal() {
  const size = 128;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash(x * 13.1 + y * 7.7);
      h[y * size + x] = n;
    }
  }
  const { c, g } = canvas(size, size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = h[y * size + ((x + size - 1) % size)];
      const hr = h[y * size + ((x + 1) % size)];
      const hd = h[((y + size - 1) % size) * size + x];
      const hu = h[((y + 1) % size) * size + x];
      let nx = (hl - hr) * 0.85;
      let ny = (hd - hu) * 0.85;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function turfTex() {
  const { c, g } = canvas(256, 256);
  g.fillStyle = "#3e9a4a";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = hash(i * 3.3) * 256;
    const y = hash(i * 5.1) * 256;
    g.strokeStyle = hash(i) > 0.5 ? "rgba(232, 255, 214, 0.35)" : "rgba(22, 90, 36, 0.45)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 0.6, y - (3 + hash(i * 2) * 5));
    g.stroke();
  }
  return tex(c);
}

function grassTex() {
  const { c, g } = canvas(64, 128);
  g.clearRect(0, 0, 64, 128);
  g.fillStyle = "#67c45a";
  g.beginPath();
  g.moveTo(32, 124);
  g.quadraticCurveTo(18, 70, 22, 8);
  g.quadraticCurveTo(32, 28, 42, 6);
  g.quadraticCurveTo(48, 70, 32, 124);
  g.fill();
  g.fillStyle = "#8ed96a";
  g.beginPath();
  g.moveTo(30, 120);
  g.quadraticCurveTo(34, 50, 36, 12);
  g.quadraticCurveTo(40, 60, 30, 120);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function woodTex() {
  const { c, g } = canvas(512, 512);
  const planks = ["#c49255", "#b68346", "#d0a066", "#a8743c"];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = planks[i];
    g.fillRect(0, i * 128, 512, 128);
    g.fillStyle = "rgba(90, 52, 24, 0.35)";
    g.fillRect(0, i * 128, 512, 4);
    g.fillRect(0, i * 128 + 124, 512, 4);
    g.strokeStyle = "rgba(255, 226, 180, 0.18)";
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      const y = i * 128 + 16 + k * 15;
      g.moveTo(0, y);
      g.bezierCurveTo(120, y + 4, 280, y - 3, 512, y + 2);
      g.stroke();
    }
    g.fillStyle = "rgba(70, 40, 18, 0.45)";
    const kx = 80 + i * 90;
    g.beginPath();
    g.ellipse(kx, i * 128 + 64, 10, 7, 0.4, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

function thatchTex() {
  const { c, g } = canvas(256, 256);
  g.fillStyle = "#d7b56a";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const x = hash(i * 2.2) * 256;
    const y = hash(i * 4.4) * 256;
    g.strokeStyle = `rgba(${120 + (i % 40)}, ${80 + (i % 30)}, 30, 0.45)`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 18, y + 7);
    g.stroke();
  }
  return tex(c);
}

function barkTex() {
  const { c, g } = canvas(128, 256);
  g.fillStyle = "#8a6240";
  g.fillRect(0, 0, 128, 256);
  g.strokeStyle = "rgba(60, 36, 20, 0.55)";
  for (let i = 0; i < 16; i++) {
    g.beginPath();
    g.moveTo(6 + i * 8, 0);
    g.bezierCurveTo(10 + i * 8, 80, 2 + i * 8, 160, 8 + i * 8, 256);
    g.lineWidth = 2;
    g.stroke();
  }
  g.fillStyle = "rgba(40, 24, 12, 0.35)";
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.ellipse(20 + (i % 4) * 28, 30 + Math.floor(i / 4) * 110, 8, 5, 0.5, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

function leafTex() {
  const { c, g } = canvas(256, 256);
  g.clearRect(0, 0, 256, 256);
  g.translate(128, 18);
  const greens = ["#1f6b32", "#2f8f45", "#3eaa58", "#174f28"];
  for (let i = 0; i < 11; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const y = 8 + i * 18;
    g.fillStyle = greens[i % greens.length];
    g.beginPath();
    g.moveTo(0, y);
    g.quadraticCurveTo(side * 70, y + 6, side * 108, y + 22);
    g.quadraticCurveTo(side * 40, y + 16, 0, y + 14);
    g.fill();
  }
  g.strokeStyle = "#143d20";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 4);
  g.lineTo(0, 230);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function foamTex() {
  const { c, g } = canvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flagTex() {
  const { c, g } = canvas(128, 80);
  g.fillStyle = "#ff6b57";
  g.fillRect(0, 0, 128, 80);
  g.strokeStyle = "#fff6e4";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(64, 28, 12, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(28, 54);
  g.quadraticCurveTo(48, 46, 64, 56);
  g.quadraticCurveTo(84, 66, 104, 52);
  g.stroke();
  g.beginPath();
  g.moveTo(34, 64);
  g.quadraticCurveTo(56, 56, 74, 66);
  g.quadraticCurveTo(96, 76, 108, 62);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTex() {
  const { c, g } = canvas(256, 160);
  g.fillStyle = "#c49255";
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = "rgba(90, 50, 20, 0.35)";
  g.strokeRect(8, 8, 240, 144);
  g.fillStyle = "#3a2414";
  g.font = "700 18px Nunito, sans-serif";
  g.textAlign = "center";
  g.fillText("SUNWAKE LAGOON", 128, 36);
  g.font = "800 64px Fraunces, serif";
  g.fillText("4", 128, 100);
  g.font = "700 16px Nunito, sans-serif";
  g.fillText("Atoll Current  ·  Par 3", 128, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
