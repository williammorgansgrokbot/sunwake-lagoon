// Small runtime canvases. Sand, turf, rock, bark, wood, and thatch are CC0
// photographs loaded in assets.js. The sign is drawn here so the lettering
// stays crisp and original.

import * as THREE from "three";

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d") };
}

export function createGeneratedTextures() {
  return {
    foam: foamTex(),
    flag: flagTex(),
    sign: signTex(),
    flagPirate: pirateFlag(),
  };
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

function pirateFlag() {
  const { c, g } = canvas(128, 96);
  g.fillStyle = "#1a120e";
  g.fillRect(0, 0, 128, 96);
  g.strokeStyle = "#fff6e4";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(28, 78);
  g.lineTo(100, 22);
  g.moveTo(100, 78);
  g.lineTo(28, 22);
  g.stroke();
  g.fillStyle = "#fff6e4";
  g.beginPath();
  g.arc(64, 46, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#1a120e";
  g.beginPath();
  g.arc(58, 44, 3, 0, Math.PI * 2);
  g.arc(70, 44, 3, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTex() {
  const { c, g } = canvas(512, 320);
  g.fillStyle = "#f3e2c0";
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#e7d3a4";
  g.fillRect(18, 18, 476, 284);
  g.strokeStyle = "#6a4a28";
  g.lineWidth = 8;
  g.strokeRect(28, 28, 456, 264);
  g.fillStyle = "#3a2414";
  g.textAlign = "center";
  g.font = "700 36px Nunito, sans-serif";
  g.fillText("PIRATE COVE", 256, 92);
  g.font = "800 120px Fraunces, serif";
  g.fillText("4", 256, 210);
  g.font = "700 28px Nunito, sans-serif";
  g.fillText("Atoll Current   ·   Par 3", 256, 262);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
