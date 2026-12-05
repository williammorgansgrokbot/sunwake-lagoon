import * as THREE from "three";
import { HOLES, STROKE_CAP } from "./course.js";
import { CUP, TEE, WATER_Y, groundHeight } from "./hole.js";
import { FL, TEE_LINE, createBall, previewShot, resetBall, stepBall, stroke, suggestLine } from "./sim.js";
import { ballHex, createAvatar, defaultLook, setAvatarTemplate } from "./avatar.js";
import { bindPark, loadKit, loadModels, loadTextures } from "./assets.js";
import { createMaterials } from "./materials.js";
import { createWorld, updateAim } from "./world.js";
import { createWater } from "./water.js";
import { createPost } from "./post.js";
import { createAudio } from "./audio.js";
import { createQuality, cycleQuality, loadSettings, noteFrame, qualityLabel, saveSettings } from "./quality.js";
import { createInput } from "./input.js";
import { createUI, scoreWord } from "./ui.js";

const HOLE = HOLES[3];
const DT = 1 / 90;
const PREVIEW = new Float32Array(180);

export async function createGame(canvas) {
  const settings = loadSettings();
  const quality = createQuality(settings);
  const audio = createAudio();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
    stencil: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.2, 220);
  const sun = new THREE.DirectionalLight(0xfff4dd, 3.15);
  sun.position.set(16, 32, 14);
  sun.castShadow = true;
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 78;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.mapSize.set(2048, 2048);
  sun.target.position.set(-0.2, 0, 1.2);
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xd7ecff, 0x8fbf62, 1.05));
  const fill = new THREE.DirectionalLight(0xd5e8ff, 0.38);
  fill.position.set(-12, 12, -10);
  scene.add(fill);

  const textures = await loadTextures();
  const mats = createMaterials(textures);
  const models = await loadModels();
  const kit = await loadKit();
  bindPark(models.park, textures);
  bindPark(models.pirate, textures);
  setAvatarTemplate(models.avatar);
  const world = createWorld(scene, mats, textures, models.park, models.pirate, kit);
  const shotBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd56a, metalness: 0.35, roughness: 0.32 })
  );
  shotBall.visible = false;
  scene.add(shotBall);
  const muzzle = new THREE.Vector3(2.2, 1.05, 5.5);
  const shotEnd = new THREE.Vector3(-0.3, 1.3, -1.4);
  const water = createWater(renderer);
  scene.add(water.mesh);
  water.setSun(sun.position);
  const post = createPost(renderer);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const sky = scene.children.find((obj) => obj.geometry && obj.geometry.type === "SphereGeometry");
  if (sky) envScene.add(sky.clone());
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;

  const input = createInput(canvas);
  const ball = createBall();
  const attract = createBall();
  stroke(attract, TEE_LINE.angle, TEE_LINE.power);
  const avatars = [];
  let preview = null;
  let round = null;
  let state = "title";
  let stateBefore = "aim";
  let strokes = 0;
  let holed = false;
  let aimAngle = Math.PI;
  let power = 0;
  let charging = false;
  let keyCharging = false;
  let safe = { ...TEE_LINE };
  let userCam = false;
  let flyT = 0;
  let celebrateT = 0;
  let cutsceneT = 0;
  let cutscenePlayed = false;
  let hintTimer = 0;
  let attractWait = 0;
  let time = 1.4;
  let last = performance.now();
  let accum = 0;
  let frame = 0;
  let shadowSize = 0;
  const orbit = {
    theta: 0.04,
    phi: 0.9,
    radius: 18,
    target: new THREE.Vector3(-0.3, 0.8, 1.4),
  };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ui = createUI(document.getElementById("ui"), {
    start: () => openSetup(),
    mute: () => toggleMute(),
    quality: () => {
      cycleQuality(quality, settings);
      ui.setQuality(qualityLabel(quality));
      resize();
      ui.toast(`Quality: ${qualityLabel(quality)}`);
      if (state === "pause") ui.renderPause();
    },
    pause: () => togglePause(),
    card: () => openCard(false),
    reset: () => {
      userCam = false;
      applyDefaultFrame();
    },
    skip: () => {
      if (state === "flyover") beginTurn(true);
    },
    cancelAim: () => {
      charging = false;
      power = 0;
      ui.setAim({ show: false, power: 0, tick: null });
    },
    count: (n) => setCount(n),
    edit: (i) => {
      draft.editing = i;
      refreshSetup();
    },
    rename: (value) => {
      const i = draft.editing;
      draft.players[i].name = value.slice(0, 16);
      const tabs = document.querySelectorAll("#setup .tabs button");
      if (tabs[i]) tabs[i].textContent = value || `Player ${i + 1}`;
    },
    look: (key, value) => {
      draft.players[draft.editing].look[key] = value;
      refreshSetup();
    },
    assist: () => {
      draft.assist = !draft.assist;
      if (!draft.assist) draft.kids = false;
      refreshOptions();
    },
    kids: () => {
      draft.kids = !draft.kids;
      if (draft.kids) draft.assist = true;
      refreshOptions();
    },
    teeOff: () => startRound(),
    settings: () => {
      if (state === "aim" || state === "sim" || state === "flyover" || state === "celebrate" || state === "banner") {
        stateBefore = state;
        state = "pause";
      }
      openSettings();
    },
    closeSettings: () => {
      ui.hideSettings();
      if (state === "pause" && stateBefore && stateBefore !== "pause" && stateBefore !== "title" && stateBefore !== "setup") {
        const back = stateBefore;
        state = back;
        if (back === "banner" && round) {
          const p = round.players[round.turn];
          ui.renderBanner({ name: p.name, color: p.color, meta: `Hole 4 · Par ${HOLE.par}` });
        } else {
          ui.showHUD();
          ui.setSkip(back === "flyover");
        }
      }
    },
    setQualityMode: (mode) => {
      quality.mode = mode;
      settings.quality = mode;
      saveSettings(settings);
      quality.tierName = mode === "auto" ? "med" : mode;
      quality.tier = awaitTier(quality.tierName);
      ui.setQuality(qualityLabel(quality));
      resize();
      openSettings();
    },
    step: (step) => {
      draft.step = step;
      refreshSetup();
    },
    preset: (i) => {
      const name = draft.players[draft.editing].name;
      draft.players[draft.editing].look = defaultLook(i);
      draft.players[draft.editing].name = name;
      refreshSetup();
    },
    ready: () => {
      state = "aim";
      ui.showHUD();
      syncHud();
      prepareAim();
    },
    holeInfo: (n) => {
      const hole = HOLES[n - 1];
      ui.toast(hole.status === "play" ? `${hole.name} is the hole you're on.` : `${hole.name} is still being landscaped.`);
    },
    replay: () => startRound(),
    closeCard: () => {
      if (!round || stateBefore === "title") {
        state = "title";
        ui.showTitle();
        return;
      }
      state = stateBefore === "card" ? "aim" : stateBefore;
      if (state === "aim" || state === "sim" || state === "celebrate" || state === "flyover") {
        ui.showHUD();
        syncHud();
      } else ui.showTitle();
    },
    resume: () => {
      state = stateBefore;
      ui.showHUD();
      syncHud();
    },
    restart: () => {
      if (round) startHole();
    },
    quit: () => {
      clearAvatars();
      round = null;
      state = "title";
      ui.showTitle();
      resetBall(attract);
      stroke(attract, TEE_LINE.angle, TEE_LINE.power);
    },
  });

  const draft = {
    count: 1,
    editing: 0,
    step: "count",
    assist: false,
    kids: false,
    players: [{ name: "Player 1", look: defaultLook(0) }],
  };

  ui.setMute(settings.mute);
  ui.setQuality(qualityLabel(quality));
  preview = createAvatar(defaultLook(1));
  preview.group.position.set(0.05, groundHeight(0.05, 6.62), 6.62);
  preview.group.rotation.y = Math.PI;
  scene.add(preview.group);

  function toggleMute() {
    settings.mute = !settings.mute;
    saveSettings(settings);
    audio.setMute(settings.mute);
    if (!audio.audio.started) audio.start(settings.mute);
    ui.setMute(settings.mute);
  }

  function togglePause() {
    if (state === "pause") {
      state = stateBefore;
      ui.showHUD();
      return;
    }
    if (state === "title" || state === "setup") return;
    stateBefore = state;
    state = "pause";
    ui.renderPause();
  }

  function openSetup() {
    audio.start(settings.mute);
    state = "setup";
    draft.step = "count";
    refreshSetup();
  }

  function openSettings() {
    ui.renderSettings({
      quality: quality.mode,
      assist: draft.assist,
      kids: draft.kids,
      inRound: !!(round && state !== "title" && state !== "setup"),
      muted: settings.mute,
    });
  }

  function refreshOptions() {
    const settingsOpen = document.getElementById("settings") && !document.getElementById("settings").classList.contains("hidden");
    if (settingsOpen) openSettings();
    else if (state === "setup") refreshSetup();
  }

  function refreshSetup() {
    ui.renderSetup(draft);
    if (preview) {
      preview.dispose();
      scene.remove(preview.group);
    }
    preview = createAvatar(draft.players[draft.editing].look);
    preview.group.position.set(0.15, groundHeight(0.15, 6.55), 6.55);
    preview.group.rotation.y = Math.PI;
    scene.add(preview.group);
    userCam = true;
    orbit.target.set(0.15, 1.0, 6.45);
    orbit.theta = 0.15;
    orbit.phi = 1.15;
    orbit.radius = 3.8;
  }

  function setCount(n) {
    draft.count = Math.max(1, Math.min(6, n));
    while (draft.players.length < draft.count) {
      const i = draft.players.length;
      draft.players.push({ name: `Player ${i + 1}`, look: defaultLook(i) });
    }
    draft.players.length = draft.count;
    draft.editing = Math.min(draft.editing, draft.count - 1);
    refreshSetup();
  }

  function startRound() {
    audio.start(settings.mute);
    if (preview) {
      preview.dispose();
      scene.remove(preview.group);
      preview = null;
    }
    clearAvatars();
    round = {
      assist: draft.assist || draft.kids,
      kids: draft.kids,
      players: draft.players.map((p) => ({
        name: (p.name || "").trim().slice(0, 16) || "Player",
        look: { ...p.look },
        scores: Array(18).fill(null),
        color: ballHex(p.look),
      })),
    };
    round.players.forEach((p, i) => {
      if (!p.name || p.name === "Player") p.name = `Player ${i + 1}`;
      const avatar = createAvatar(p.look);
      scene.add(avatar.group);
      avatars.push(avatar);
    });
    startHole();
  }

  function startHole() {
    round.turn = 0;
    strokes = 0;
    holed = false;
    cutscenePlayed = false;
    shotBall.visible = false;
    ui.hideCutscene();
    resetBall(ball);
    userCam = false;
    applyDefaultFrame();
    state = "flyover";
    flyT = 0;
    ui.showHUD();
    ui.setSkip(true);
    syncHud();
    placeAvatars();
  }

  function beginTurn(forceAim) {
    strokes = 0;
    holed = false;
    resetBall(ball);
    userCam = false;
    applyDefaultFrame();
    const multi = round.players.length > 1;
    if (!forceAim && multi) {
      state = "banner";
      const p = round.players[round.turn];
      ui.renderBanner({ name: p.name, color: p.color, meta: `Hole 4 · Par ${HOLE.par}` });
      return;
    }
    state = "aim";
    ui.showHUD();
    ui.setSkip(false);
    prepareAim();
    syncHud();
  }

  function prepareAim() {
    charging = false;
    power = 0;
    const p = round.players[round.turn];
    ball.cupR = round.kids ? 0.12 : 0.092;
    ball.lip = round.kids ? 1.7 : 1.28;
    safe = suggestLine(ball.x, ball.z, time);
    aimAngle = Math.atan2(CUP.x - ball.x, CUP.z - ball.z);
    world.setBallColor(p.color);
    if (avatars[round.turn]) avatars[round.turn].play("idle");
    ui.setAim({ show: false, power: 0, tick: null });
    ui.setHint("");
    placeAvatars();
    syncHud();
  }

  function doStroke(angle, spdPower) {
    if (state !== "aim") return;
    strokes += 1;
    settings.seenHint = true;
    saveSettings(settings);
    ui.setHint("");
    audio.putt();
    if (navigator.vibrate) navigator.vibrate(12);
    stroke(ball, angle, spdPower);
    if (avatars[round.turn]) avatars[round.turn].play("putt");
    state = "sim";
    charging = false;
    keyCharging = false;
    power = 0;
    ui.setAim({ show: false, power: 0, tick: null });
    updateAim(world.aim, PREVIEW, 0, 0.04, "#fff");
    syncHud();
  }

  function finishTurn() {
    const p = round.players[round.turn];
    p.scores[3] = strokes;
    const word = scoreWord(strokes, HOLE.par, holed);
    ui.toast(`${p.name} · ${word}`);
    if (holed && avatars[round.turn]) avatars[round.turn].play("cheer");
    else if (avatars[round.turn]) avatars[round.turn].play("miss");
    if (holed) {
      audio.hole();
      audio.cheer();
      state = "celebrate";
      celebrateT = 0;
      userCam = false;
    } else {
      advance();
    }
  }

  function advance() {
    if (round.turn + 1 < round.players.length) {
      round.turn += 1;
      beginTurn(false);
    } else if (!cutscenePlayed && HOLE.cutscene) {
      startCutscene();
    } else {
      stateBefore = "title";
      openCard(true);
    }
  }

  function startCutscene() {
    state = "cutscene";
    cutsceneT = 0;
    cutscenePlayed = true;
    userCam = true;
    shotBall.visible = true;
    if (world.barrel) world.barrel.rotation.x = 0;
    ui.showCutscene("Tap or press any key to skip");
  }

  function finishCutscene() {
    if (state !== "cutscene") return;
    state = "card";
    shotBall.visible = false;
    ui.hideCutscene();
    if (world.barrel) world.barrel.rotation.x = 0;
    stateBefore = "title";
    openCard(true);
  }

  function openCard(end) {
    if (state !== "card") stateBefore = state === "card" ? stateBefore : state;
    if (end) stateBefore = "title";
    state = "card";
    ui.renderCard({
      players: round.players,
      canReplay: end || stateBefore === "title",
    });
  }

  function clearAvatars() {
    while (avatars.length) {
      const a = avatars.pop();
      scene.remove(a.group);
      a.dispose();
    }
  }

  function placeAvatars() {
    if (!round) return;
    let slot = 0;
    for (let i = 0; i < avatars.length; i++) {
      const avatar = avatars[i];
      if (i === round.turn) {
        const x = ball.x - Math.sin(aimAngle) * 0.58;
        const z = ball.z - Math.cos(aimAngle) * 0.58;
        avatar.group.position.set(x, groundHeight(x, z), z);
        avatar.group.rotation.y = aimAngle;
      } else {
        const x = 0.95 + slot * 0.46;
        const z = 7.28;
        avatar.group.position.set(x, groundHeight(x, z), z);
        avatar.group.rotation.y = Math.PI;
        slot++;
      }
    }
  }

  function syncHud() {
    if (!round) return;
    const p = round.players[round.turn];
    ui.setHud({
      who: p.name,
      color: p.color,
      strokes,
    });
  }

  function applyDefaultFrame(ballPos) {
    const aspect = camera.aspect || 1;
    const portrait = aspect < 0.9;
    // ~40° down from the horizon, far enough to hold tee and cup.
    orbit.theta = portrait ? 0.04 : 0.18;
    orbit.phi = portrait ? 0.86 : 0.93;
    orbit.radius = portrait ? 17.6 : 16.4;
    let x = -0.25;
    let z = 1.35;
    if (ballPos) {
      x += (ballPos.x - x) * 0.18;
      z += (ballPos.z - z) * 0.16;
    }
    orbit.target.set(x, 0.85, z);
  }

  function fovFor(aspect) {
    if (aspect < 0.75) return 70;
    if (aspect < 1) return 48;
    return 40;
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const tier = quality.tier;
    const dpr = Math.min(window.devicePixelRatio || 1, tier.dprCap) * tier.renderScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = fovFor(camera.aspect);
    camera.updateProjectionMatrix();
    const bw = Math.max(2, Math.floor(w * dpr));
    const bh = Math.max(2, Math.floor(h * dpr));
    water.resize(bw, bh, tier);
    post.resize(bw, bh, tier);
    world.setTier(tier);
    water.uniforms.uResolution.value.set(bw, bh);
    if (shadowSize !== tier.shadow) {
      shadowSize = tier.shadow;
      sun.shadow.mapSize.set(tier.shadow, tier.shadow);
      sun.shadow.radius = tier.shadowRadius;
      if (sun.shadow.map) sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    renderer.shadowMap.type = tier.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  }

  function activeBall() {
    return state === "title" || state === "setup" ? attract : ball;
  }

  function simBall(target, dt) {
    let guard = 0;
    accum += dt;
    while (accum >= DT && guard < 6) {
      stepBall(target, DT, time);
      if (target.flags & FL.SPLASH) {
        world.splash(target.splashX, target.splashZ);
        audio.splash();
      }
      if (target.flags & FL.BURST) audio.blow();
      if (target === ball && state === "sim") {
        if (target.flags & FL.HOLE) {
          holed = true;
          finishTurn();
        } else if (target.flags & FL.REST || target.flags & FL.DROP) {
          if (strokes >= STROKE_CAP && !holed) finishTurn();
          else {
            state = "aim";
            prepareAim();
          }
        }
      }
      accum -= DT;
      guard++;
    }
  }

  function handleInput(dt) {
    input.pollGamepad();
    if (state === "cutscene") {
      const aim = input.consumeAim();
      input.consumeActions();
      input.consumeMotion();
      if (aim || input.held.size > 0) finishCutscene();
      return;
    }
    const actions = input.consumeActions();
    for (const action of actions) {
      if (action === "quality") {
        cycleQuality(quality, settings);
        ui.setQuality(qualityLabel(quality));
        resize();
        ui.toast(`Quality: ${qualityLabel(quality)}`);
      } else if (action === "mute") toggleMute();
      else if (action === "fps") quality.showFps = !quality.showFps;
      else if (action === "reset") {
        userCam = false;
        applyDefaultFrame();
      } else if (action === "escape") {
        if (charging) {
          charging = false;
          power = 0;
        } else if (state === "card") ui.showHUD(), (state = stateBefore === "card" ? "aim" : stateBefore);
        else if (state === "pause") {
          state = stateBefore;
          ui.showHUD();
        } else if (state !== "title" && state !== "setup") togglePause();
      }
    }
    const motion = input.consumeMotion();
    if (motion.orbitDx || motion.orbitDy || motion.zoom) {
      userCam = true;
      orbit.theta -= motion.orbitDx * 0.005;
      orbit.phi = clamp(orbit.phi + motion.orbitDy * 0.004, 0.74, 1.16);
      orbit.radius = clamp(orbit.radius + motion.zoom, 11, 28);
    }
    if (state === "aim") keyboardAim(dt);
    gamepadAim(dt);
    const aim = input.consumeAim();
    if (aim && state === "aim") pointerAim(aim);
  }

  function keyboardAim(dt) {
    const held = input.held;
    if (held.has("KeyA") || held.has("ArrowLeft")) aimAngle -= 1.15 * dt;
    if (held.has("KeyD") || held.has("ArrowRight")) aimAngle += 1.15 * dt;
    const want = held.has("Space") || held.has("KeyW");
    if (want) {
      keyCharging = true;
      charging = true;
      power = Math.min(1, power + dt / 1.12);
      showGuide();
    } else if (keyCharging) {
      keyCharging = false;
      doStroke(magnet(aimAngle), Math.max(power, 0.08));
    }
  }

  function gamepadAim(dt) {
    if (state !== "aim") return;
    const s = input.state;
    if (Math.hypot(s.padAimX, s.padAimY) > 0.22) {
      const e = camera.matrixWorld.elements;
      const rx = e[0];
      const rz = e[2];
      const fx = -e[8];
      const fz = -e[10];
      const ax = rx * s.padAimX + fx * -s.padAimY;
      const az = rz * s.padAimX + fz * -s.padAimY;
      if (Math.hypot(ax, az) > 0.05) aimAngle = Math.atan2(ax, az);
    }
    if (s.padCancel) {
      charging = false;
      power = 0;
    } else if (s.padCharge) {
      charging = true;
      power = Math.min(1, power + dt / 1.12);
      showGuide();
    } else if (s.padChargeRelease && charging) {
      doStroke(magnet(aimAngle), power);
    }
  }

  function pointerAim(aim) {
    if (aim.phase === "cancel") {
      charging = false;
      power = 0;
      ui.setAim({ show: false, power: 0, tick: null });
      updateAim(world.aim, PREVIEW, 0, 0.04, "#fff");
      return;
    }
    const dx = aim.x - aim.sx;
    const dy = aim.y - aim.sy;
    const e = camera.matrixWorld.elements;
    const rx = e[0];
    const rz = e[2];
    const fx = -e[8];
    const fz = -e[10];
    const ax = rx * -dx + fx * dy;
    const az = rz * -dx + fz * dy;
    const len = Math.hypot(ax, az);
    if (len > 8) aimAngle = Math.atan2(ax, az);
    power = Math.min(1, Math.max(0, (len - 10) / 168));
    charging = true;
    if (aim.phase === "up") {
      if (power < 0.05) {
        charging = false;
        power = 0;
        ui.setAim({ show: false, power: 0, tick: null });
        updateAim(world.aim, PREVIEW, 0, 0.04, "#fff");
      } else doStroke(magnet(aimAngle), power);
      return;
    }
    showGuide();
  }

  function magnet(angle) {
    if (!round || !round.assist) return angle;
    let d = Math.atan2(Math.sin(safe.angle - angle), Math.cos(safe.angle - angle));
    const window = round.kids ? 0.75 : 0.45;
    if (Math.abs(d) > window) return angle;
    const t = (round.kids ? 0.72 : 0.48) * (1 - Math.abs(d) / window);
    return angle + d * t;
  }

  function showGuide() {
    const angle = magnet(aimAngle);
    const shown = Math.max(power, 0.08);
    const seconds = round && round.kids ? 3.2 : round && round.assist ? 2.6 : 2.2;
    const n = previewShot(ball, angle, shown, time, seconds, PREVIEW);
    const width = round && round.kids ? 0.14 : round && round.assist ? 0.1 : 0.07;
    const color = round ? round.players[round.turn].color : "#fff4d2";
    updateAim(world.aim, PREVIEW, n, width, color);
    ui.setAim({
      show: true,
      power,
      tick: round && round.assist ? safe.power : null,
    });
    placeAvatars();
    if (avatars[round.turn]) avatars[round.turn].play("aim");
  }

  function updateCamera(dt) {
    if (state === "title") {
      if (!userCam) {
        orbit.theta += dt * (reduceMotion ? 0 : 0.05);
        const portrait = camera.aspect < 0.9;
        orbit.phi = portrait ? 0.9 : 0.98;
        orbit.radius = portrait ? 18 : 17;
        orbit.target.set(-0.3, 0.9, 1.2);
      }
    } else if (state === "flyover") {
      flyT += dt;
      const u = Math.min(1, flyT / (reduceMotion ? 1.6 : 5.4));
      const aspect = camera.aspect;
      const portrait = aspect < 0.9;
      const endR = portrait ? 17.6 : 16.4;
      const endPhi = portrait ? 0.86 : 0.93;
      const endTheta = portrait ? 0.04 : 0.18;
      const k = smooth(u);
      orbit.theta = lerp(1.35, endTheta, k);
      orbit.phi = lerp(1.02, endPhi, k);
      orbit.radius = lerp(portrait ? 19 : 18, endR, k);
      orbit.target.set(lerp(0.6, -0.25, k), 0.85, lerp(-0.4, 1.35, k));
      if (u >= 1) beginTurn(round.players.length === 1);
    } else if (state === "celebrate") {
      celebrateT += dt;
      const p = avatars[round.turn];
      if (p) {
        const g = p.group.position;
        orbit.target.set(g.x, 1.05, g.z);
        orbit.radius = 4.6;
        orbit.phi = 1.18;
        orbit.theta = p.group.rotation.y + 2.4;
      }
      if (celebrateT > 2.6) advance();
    } else if (state === "cutscene") {
      const dur = reduceMotion ? 4.2 : 6.4;
      cutsceneT += dt;
      const u = Math.min(1, cutsceneT / dur);
      if (world.barrel) {
        world.barrel.updateWorldMatrix(true, false);
        world.barrel.getWorldPosition(muzzle);
      }
      const flight = Math.min(1, Math.max(0, (u - 0.22) / 0.68));
      const ease = flight * flight * (3 - 2 * flight);
      const arc = Math.sin(flight * Math.PI) * 2.6;
      shotBall.position.set(
        muzzle.x + (shotEnd.x - muzzle.x) * ease,
        muzzle.y + (shotEnd.y - muzzle.y) * ease + arc,
        muzzle.z + (shotEnd.z - muzzle.z) * ease
      );
      if (world.barrel) {
        const kick = u > 0.22 ? Math.sin(Math.min(1, (u - 0.22) / 0.1) * Math.PI) * 0.4 : 0;
        world.barrel.rotation.x = -kick;
      }
      if (u < 0.32) {
        camera.position.set(muzzle.x + 2.6, muzzle.y + 1.3, muzzle.z + 2.4);
        camera.lookAt(muzzle.x, muzzle.y + 0.15, muzzle.z - 0.6);
      } else {
        camera.position.set(shotBall.position.x + 3.4, shotBall.position.y + 1.5, shotBall.position.z + 3.2);
        camera.lookAt(shotBall.position);
      }
      if (u >= 1) finishCutscene();
      return;
    } else if ((state === "aim" || state === "sim") && !userCam) {
      applyDefaultFrame(ball);
    }
    const sp = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame++;
    if (state !== "pause") time += dt;
    if (state === "title") {
      if (attract.phase === "still" || attract.phase === "holed") {
        attractWait += dt;
        if (attractWait > 1.3) {
          attractWait = 0;
          resetBall(attract);
          stroke(attract, TEE_LINE.angle, TEE_LINE.power);
          if (preview) preview.play("putt");
        }
      }
      simBall(attract, dt);
    } else if (state === "sim" || state === "celebrate") {
      if (state === "sim") simBall(ball, dt);
    }
    handleInput(dt);
    updateCamera(dt);
    if (preview && (state === "setup" || state === "title")) preview.update(dt, 0);
    for (let i = 0; i < avatars.length; i++) {
      const modePower = state === "aim" && i === (round ? round.turn : -1) ? power : 0;
      avatars[i].update(dt, modePower);
    }
    if (state === "aim") placeAvatars();
    const shown = activeBall();
    world.update(time, dt, shown, quality.tier);
    water.setBall(shown, shown.y < WATER_Y + 0.02);
    water.uniforms.uTime.value = time;
    water.uniforms.uNear.value = camera.near;
    water.uniforms.uFar.value = camera.far;
    const before = quality.tierName;
    noteFrame(quality, dt * 1000, now);
    if (quality.tierName !== before) resize();
    if (frame % quality.tier.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
    water.renderBuffers(scene, camera);
    post.render(scene, camera);
    audio.update();
    ui.setFps(`${quality.fps.toFixed(0)} fps · ${quality.tierName}`, quality.showFps);
    requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener("resize", resize);
  ui.showTitle();
  requestAnimationFrame(loop);

  return {
    debug() {
      return {
        get state() { return state; },
        get fps() { return quality.fps; },
        get tier() { return quality.tierName; },
        get mode() { return quality.mode; },
        get strokes() { return strokes; },
        get phase() { return ball.phase; },
        ball: () => ({ x: ball.x, y: ball.y, z: ball.z, phase: ball.phase }),
        scores: () => (round ? round.players.map((p) => ({ name: p.name, hole4: p.scores[3] })) : []),
        setQuality(mode) {
          quality.mode = mode;
          settings.quality = mode;
          if (mode === "low" || mode === "med" || mode === "high") {
            quality.tierName = mode;
            quality.tier = awaitTier(mode);
          }
          resize();
        },
        forceTier(mode) {
          quality.mode = mode;
          quality.tierName = mode;
          quality.tier = awaitTier(mode);
          resize();
        },
        startMatch(names) {
          draft.count = names.length;
          draft.players = names.map((name, i) => ({ name, look: defaultLook(i) }));
          draft.assist = false;
          draft.kids = false;
          startRound();
        },
        skip() {
          if (state === "flyover") beginTurn(true);
          if (state === "banner") {
            state = "aim";
            ui.showHUD();
            prepareAim();
          }
        },
        ready() {
          if (state === "banner") {
            state = "aim";
            ui.showHUD();
            prepareAim();
          }
        },
        putt(angle, spd) {
          if (state === "flyover" || state === "banner") this.skip();
          if (state !== "aim") return false;
          aimAngle = angle;
          doStroke(angle, spd);
          return true;
        },
        frameWater() {
          userCam = true;
          orbit.target.set(2.4, -0.02, 0.2);
          orbit.radius = 6.2;
          orbit.phi = 1.02;
          orbit.theta = -0.55;
        },
        frameProps() {
          userCam = true;
          orbit.target.set(0.15, 0.7, 0.35);
          orbit.radius = 4.6;
          orbit.phi = 1.12;
          orbit.theta = 0.85;
        },
        frameShip() {
          userCam = true;
          orbit.target.set(0.2, 1.6, -5.4);
          orbit.radius = 8.2;
          orbit.phi = 1.02;
          orbit.theta = 0.25;
        },
        frameFalls() {
          userCam = true;
          orbit.target.set(2.8, 0.6, -4.5);
          orbit.radius = 7.4;
          orbit.phi = 1.08;
          orbit.theta = 0.15;
        },
        frameHero() {
          userCam = true;
          orbit.target.set(-1.5, 0.8, 0.4);
          orbit.radius = 16;
          orbit.phi = 0.92;
          orbit.theta = 0.72;
        },
        playCutscene() {
          startCutscene();
        },
        clearAim() {
          charging = false;
          power = 0;
          ui.setAim({ show: false, power: 0, tick: null });
          updateAim(world.aim, PREVIEW, 0, 0.04, "#fff");
        },
        holdAim(p = 0.66) {
          if (state !== "aim") return false;
          power = p;
          charging = true;
          showGuide();
          return true;
        },
        fastForward() {
          let n = 0;
          while ((state === "sim" || ball.phase === "rolling" || ball.phase === "riding" || ball.phase === "sinking") && n < 1500) {
            stepBall(ball, 1 / 60, time);
            time += 1 / 60;
            n++;
            if (ball.flags & FL.HOLE) {
              holed = true;
              finishTurn();
              break;
            }
            if ((ball.flags & FL.REST || ball.flags & FL.DROP) && state === "sim") {
              if (strokes >= STROKE_CAP && !holed) finishTurn();
              else {
                state = "aim";
                prepareAim();
              }
              break;
            }
            if (state !== "sim" && ball.phase !== "rolling" && ball.phase !== "riding" && ball.phase !== "sinking") break;
          }
          return { state, n, phase: ball.phase, finite: Number.isFinite(ball.x) };
        },
        puttBest() {
          if (state !== "aim") return;
          const line = suggestLine(ball.x, ball.z, time);
          doStroke(line.angle, line.power);
        },
        openCard() { openCard(true); },
        next() {
          if (state === "celebrate") advance();
        },
        assistOn() {
          if (round) round.assist = true;
        },
      };
    },
  };
}

function awaitTier(mode) {
  const table = {
    low: { dprCap: 1, renderScale: 0.75, shadow: 1024, shadowEvery: 2, shadowRadius: 1, soft: false, reflectionScale: 0.34, refraction: false, refractionScale: 0, caustics: 0, bloom: 0, splashes: 8, fish: false, contact: false, chevrons: 6, detail: false, normalScale: 0.35, frondShadow: false },
    med: { dprCap: 1, renderScale: 1, shadow: 2048, shadowEvery: 2, shadowRadius: 2, soft: true, reflectionScale: 0.5, refraction: true, refractionScale: 0.5, caustics: 0.72, bloom: 0.28, splashes: 16, fish: true, contact: true, chevrons: 10, detail: true, normalScale: 0.85, frondShadow: false },
    high: { dprCap: 1.6, renderScale: 1, shadow: 2048, shadowEvery: 1, shadowRadius: 3.2, soft: true, reflectionScale: 0.85, refraction: true, refractionScale: 0.85, caustics: 1, bloom: 0.32, splashes: 28, fish: true, contact: true, chevrons: 12, detail: true, normalScale: 1.15, frondShadow: true },
  };
  return table[mode];
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { return t * t * (3 - 2 * t); }
