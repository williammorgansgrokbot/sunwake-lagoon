// Pointer, keyboard, and gamepad. The game decides which of these become a putt.

export function createInput(canvas) {
  const pointers = new Map();
  const held = new Set();
  const state = {
    pointers,
    orbitDx: 0,
    orbitDy: 0,
    zoom: 0,
    aim: null,
    actions: [],
    padAimX: 0,
    padAimY: 0,
    padCharge: false,
    padChargeRelease: false,
    padCancel: false,
  };
  let prevPad = { charge: false, buttons: {} };

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* already captured */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, button: e.button });
    if (e.button === 2 || e.altKey) return;
    if (pointers.size >= 2) {
      state.aim = { phase: "cancel" };
      return;
    }
    state.aim = { phase: "down", x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, pointer: e.pointerId };
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size >= 2) {
      state.orbitDx += dx;
      state.orbitDy += dy;
      const pts = [...pointers.values()];
      if (pts.length >= 2 && state.lastPinch) {
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        state.zoom += (state.lastPinch - d) * 0.01;
        state.lastPinch = d;
      }
      return;
    }
    if (e.buttons === 2 || e.altKey) {
      state.orbitDx += dx;
      state.orbitDy += dy;
      return;
    }
    if (state.aim && state.aim.pointer === e.pointerId && state.aim.phase !== "cancel") {
      state.aim = { phase: "move", x: e.clientX, y: e.clientY, sx: state.aim.sx, sy: state.aim.sy, pointer: e.pointerId };
    }
  });
  const end = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) state.lastPinch = 0;
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      state.lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
    if (!p || !state.aim || state.aim.pointer !== e.pointerId) return;
    const cancel = document.getElementById("cancel-aim");
    const over = cancel && cancel.contains(document.elementFromPoint(e.clientX, e.clientY));
    state.aim = {
      phase: over ? "cancel" : "up",
      x: e.clientX,
      y: e.clientY,
      sx: state.aim.sx,
      sy: state.aim.sy,
      pointer: e.pointerId,
    };
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      state.zoom += Math.sign(e.deltaY) * 0.45;
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === "KeyQ") state.actions.push("quality");
    if (e.code === "KeyM") state.actions.push("mute");
    if (e.code === "KeyC" || e.code === "KeyR") state.actions.push("reset");
    if (e.code === "Backquote") state.actions.push("fps");
    if (e.code === "Escape") state.actions.push("escape");
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));

  return {
    state,
    held,
    consumeAim() {
      const aim = state.aim;
      if (aim && (aim.phase === "up" || aim.phase === "cancel")) state.aim = null;
      return aim;
    },
    consumeMotion() {
      const m = { orbitDx: state.orbitDx, orbitDy: state.orbitDy, zoom: state.zoom };
      state.orbitDx = 0;
      state.orbitDy = 0;
      state.zoom = 0;
      return m;
    },
    consumeActions() {
      const a = state.actions.slice();
      state.actions.length = 0;
      return a;
    },
    pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let pad = null;
      for (let i = 0; i < pads.length; i++) if (pads[i]) pad = pads[i];
      state.padAimX = 0;
      state.padAimY = 0;
      state.padChargeRelease = false;
      state.padCancel = false;
      if (!pad) {
        state.padCharge = false;
        return;
      }
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.22) {
        state.padAimX = ax;
        state.padAimY = ay;
      }
      const rt = pad.axes.length > 5 ? pad.axes[5] : 0;
      const charge = (pad.buttons[5] && pad.buttons[5].pressed) || (pad.buttons[7] && pad.buttons[7].pressed) || rt > 0.55;
      if (prevPad.charge && !charge) state.padChargeRelease = true;
      state.padCharge = charge;
      prevPad.charge = charge;
      const edge = (i) => {
        const down = pad.buttons[i] && pad.buttons[i].pressed;
        const was = !!prevPad.buttons[i];
        prevPad.buttons[i] = down;
        return down && !was;
      };
      if (edge(1)) state.padCancel = true;
      if (edge(9)) state.actions.push("escape");
      if (edge(3)) state.actions.push("reset");
      if (edge(4)) state.actions.push("quality");
      if (edge(12)) state.zoom -= 0.4;
      if (edge(13)) state.zoom += 0.4;
      const rx = pad.axes[2] || 0;
      const ry = pad.axes[3] || 0;
      if (Math.hypot(rx, ry) > 0.2) {
        state.orbitDx += rx * 8;
        state.orbitDy += ry * 8;
      }
    },
  };
}
