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
  g.fillStyle = "#f2dcb6";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2800; i++) {
    const x = hash(i * 3.1) * 512;
    const y = hash(i * 5.7) * 512;
    const s = 0.6 + hash(i * 1.3) * 1.6;
    const a = 0.04 + hash(i * 9.2) * 0.08;
    g.fillStyle = `rgba(120, 86, 48, ${a})`;
    g.beginPath();
    g.ellipse(x, y, s, s * 0.7, hash(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "rgba(255, 248, 230, 0.15)";
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(hash(i + 20) * 512, hash(i + 40) * 512);
    g.bezierCurveTo(80 + i * 20, 40, 200, 300 + i * 8, 480, 80 + i * 18);
    g.lineWidth = 2;
    g.stroke();
  }
  return tex(c);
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
  const { c, g } = canvas(128, 256);
  g.clearRect(0, 0, 128, 256);
  g.translate(64, 8);
  g.fillStyle = "#2f8a45";
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(40, 40, 48, 140, 8, 240);
  g.bezierCurveTo(4, 200, -6, 120, -36, 50);
  g.bezierCurveTo(-20, 30, -8, 16, 0, 0);
  g.fill();
  g.strokeStyle = "#1e5c30";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 4);
  g.lineTo(2, 230);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const y = 24 + i * 22;
    g.beginPath();
    g.moveTo(2, y);
    g.lineTo(28 - i, y + 10);
    g.moveTo(0, y + 6);
    g.lineTo(-24 + i, y + 16);
    g.stroke();
  }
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
