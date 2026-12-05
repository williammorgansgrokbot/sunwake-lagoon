import { COURSE_PAR, HOLES, STROKE_CAP, ZONES } from "./course.js";
import { LOOKS, ballHex } from "./avatar.js";

export function createUI(root, handlers) {
  root.innerHTML = `
    <div id="title" class="veil">
      <div>
        <h1 class="logo"><span>Sunwake</span><span>Lagoon</span></h1>
        <p class="perks">18 holes · Pirate Cove · Skull Mountain</p>
        <button class="btn primary wide" id="start">Tap to start</button>
        <div class="row" style="justify-content:center;margin-top:12px">
          <button class="text-btn" id="title-mute">Mute</button>
          <button class="text-btn" id="title-quality">Auto</button>
        </div>
      </div>
    </div>
    <div id="setup" class="sheet hidden"></div>
    <div id="hud" class="hidden">
      <div class="topbar">
        <div class="hole-chip"><b id="hole-name">4 · Atoll Current</b><span id="hole-par">Par 3 · Pirate Cove</span></div>
        <div class="spacer"></div>
        <div class="who"><b id="who-name">Player 1</b><span id="who-meta">Stroke 1</span><div class="dots" id="stroke-dots"></div></div>
        <button class="icon-btn" id="btn-card" aria-label="Scorecard">☰</button>
        <button class="icon-btn" id="btn-mute" aria-label="Mute">♪</button>
        <button class="icon-btn" id="btn-menu" aria-label="Menu">⏸</button>
      </div>
      <div class="bottombar">
        <button class="text-btn" id="btn-reset">Reset view</button>
        <button class="text-btn" id="btn-skip">Skip</button>
        <button class="text-btn" id="btn-quality">Auto</button>
      </div>
      <div class="power hidden" id="power"><div class="fill" id="power-fill"></div><div class="tick" id="power-tick"></div></div>
      <button class="btn hidden" id="cancel-aim">Cancel</button>
      <div class="hint hidden" id="hint"></div>
    </div>
    <div id="banner" class="panel center hidden"></div>
    <div id="card" class="sheet hidden"></div>
    <div id="pause" class="panel center hidden"></div>
    <div id="toast" class="toast hidden"></div>
    <div id="letterbox" class="hidden">
      <div class="letter top"></div>
      <div class="letter bot"></div>
      <p class="cut-caption" id="cut-caption">Tap to skip</p>
    </div>
    <div id="fps"></div>
  `;

  const $ = (id) => root.querySelector(id);
  $("#start").onclick = () => handlers.start();
  $("#title-mute").onclick = () => handlers.mute();
  $("#title-quality").onclick = () => handlers.quality();
  $("#btn-mute").onclick = () => handlers.mute();
  $("#btn-quality").onclick = () => handlers.quality();
  $("#btn-menu").onclick = () => handlers.pause();
  $("#btn-card").onclick = () => handlers.card();
  $("#btn-reset").onclick = () => handlers.reset();
  $("#btn-skip").onclick = () => handlers.skip();
  $("#cancel-aim").onclick = () => handlers.cancelAim();

  let toastTimer = 0;

  return {
    setMute(muted) {
      const label = muted ? "Sound off" : "Sound on";
      $("#title-mute").textContent = label;
      $("#btn-mute").textContent = muted ? "✕" : "♪";
      $("#btn-mute").setAttribute("aria-label", label);
    },
    setQuality(label) {
      $("#title-quality").textContent = label;
      $("#btn-quality").textContent = label;
    },
    show(id) {
      for (const key of ["#title", "#setup", "#hud", "#banner", "#card", "#pause"]) {
        $(key).classList.toggle("hidden", key !== id && !(id === "hud" && key === "#hud"));
      }
      if (id !== "hud") $("#hud").classList.add("hidden");
      if (id === "hud") $("#hud").classList.remove("hidden");
      $(id).classList.remove("hidden");
    },
    showTitle() { this.show("#title"); },
    showCutscene(caption) {
      this.show("#hud");
      $("#hud").classList.add("hidden");
      $("#letterbox").classList.remove("hidden");
      $("#cut-caption").textContent = caption || "Tap to skip";
    },
    hideCutscene() {
      $("#letterbox").classList.add("hidden");
    },
    showHUD() { this.show("#hud"); },
    setSkip(on) { $("#btn-skip").classList.toggle("hidden", !on); },
    setHud(info) {
      $("#hole-name").textContent = info.hole;
      $("#hole-par").textContent = info.par;
      $("#who-name").textContent = info.who;
      $("#who-name").style.color = info.color;
      $("#who-meta").textContent = info.meta;
      const dots = $("#stroke-dots");
      dots.innerHTML = "";
      for (let i = 0; i < STROKE_CAP; i++) {
        const el = document.createElement("i");
        if (i < info.strokes) el.className = "on";
        dots.appendChild(el);
      }
    },
    setAim(aim) {
      $("#power").classList.toggle("hidden", !aim.show);
      $("#cancel-aim").classList.toggle("hidden", !aim.show);
      $("#power-fill").style.height = `${Math.round(aim.power * 100)}%`;
      const tick = $("#power-tick");
      if (aim.tick == null) tick.style.display = "none";
      else {
        tick.style.display = "block";
        tick.style.bottom = `${Math.round(aim.tick * 100)}%`;
      }
    },
    setHint(text) {
      const el = $("#hint");
      el.textContent = text || "";
      el.classList.toggle("hidden", !text);
    },
    toast(text) {
      const el = $("#toast");
      el.textContent = text;
      el.classList.remove("hidden");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
    },
    setFps(text, on) {
      const el = $("#fps");
      el.textContent = text;
      el.style.display = on ? "block" : "none";
    },
    renderSetup(draft) {
      this.show("#setup");
      const player = draft.players[draft.editing];
      const host = $("#setup");
      host.innerHTML = "";
      host.append(el("h2", "Who's playing?"));
      const step = el("div", "", "stepper");
      const minus = button("−", () => handlers.count(draft.count - 1));
      const plus = button("+", () => handlers.count(draft.count + 1));
      step.append(minus, el("span", `${draft.count} player${draft.count > 1 ? "s" : ""}`), plus);
      host.append(step);
      const tabs = el("div", "", "tabs");
      draft.players.forEach((p, i) => {
        const b = button(p.name || `P${i + 1}`, () => handlers.edit(i));
        b.style.background = ballHex(p.look);
        b.style.color = i === draft.editing ? "#14343a" : "white";
        if (i === draft.editing) b.classList.add("on");
        tabs.append(b);
      });
      host.append(tabs);
      const name = document.createElement("input");
      name.type = "text";
      name.maxLength = 16;
      name.value = player.name;
      name.setAttribute("aria-label", "Player name");
      name.oninput = () => handlers.rename(name.value);
      host.append(el("label", "Name", "block"), name);
      host.append(swatchRow("Skin tone", LOOKS.skins, player.look.skin, (i) => handlers.look("skin", i)));
      host.append(choiceRow("Hair", LOOKS.hairStyles, player.look.hair, (id) => handlers.look("hair", id)));
      host.append(swatchRow("Hair color", LOOKS.hairColors, player.look.hairColor, (i) => handlers.look("hairColor", i)));
      host.append(choiceRow("Swimwear", LOOKS.suits, player.look.suit, (id) => handlers.look("suit", id)));
      host.append(swatchRow("Suit color", LOOKS.suitColors, player.look.suitColor, (i) => handlers.look("suitColor", i)));
      host.append(swatchRow("Accent", LOOKS.suitColors, player.look.accent, (i) => handlers.look("accent", i)));
      host.append(choiceRow("Hat", LOOKS.hats, player.look.hat, (id) => handlers.look("hat", id)));
      host.append(choiceRow("Sunglasses", LOOKS.glasses, player.look.glasses, (id) => handlers.look("glasses", id)));
      host.append(swatchRow("Ball", LOOKS.balls.map((b) => b.hex), player.look.ball, (i) => handlers.look("ball", i), LOOKS.balls.map((b) => b.id)));
      host.append(toggle("Aim assist", "A magnetic line toward a safe putt. Off by default.", draft.assist, () => handlers.assist()));
      host.append(toggle("Kids play", "Turns aim assist on, with a thicker guide and a kinder cup.", draft.kids, () => handlers.kids()));
      const go = button("Tee off", () => handlers.teeOff());
      go.className = "btn primary wide";
      go.style.marginTop = "14px";
      host.append(go);
    },
    renderBanner(info) {
      this.show("#banner");
      const host = $("#banner");
      host.innerHTML = "";
      host.append(el("p", "Pass the phone", "note"));
      const name = el("h2", info.name);
      name.style.color = info.color;
      host.append(name);
      host.append(el("p", info.meta));
      const go = button("I'm ready", () => handlers.ready());
      go.className = "btn primary wide";
      host.append(go);
    },
    renderCard(model) {
      this.show("#card");
      const host = $("#card");
      host.innerHTML = "";
      host.append(el("h2", "Scorecard"));
      host.append(el("p", "Only Atoll Current is open. The rest of Pirate Cove and Skull Mountain is still being built.", "note"));
      const scroll = el("div", "", "card-scroll");
      const table = document.createElement("table");
      table.className = "card";
      const head = document.createElement("tr");
      head.append(cell("th", "Player", "name"));
      HOLES.forEach((h) => {
        const th = cell("th", String(h.number), h.status === "play" ? "play" : "soon");
        th.onclick = () => handlers.holeInfo(h.number);
        head.append(th);
      });
      head.append(cell("th", "Out"), cell("th", "In"), cell("th", "Total"));
      const par = document.createElement("tr");
      par.append(cell("td", "Par", "name"));
      HOLES.forEach((h) => par.append(cell("td", String(h.par), h.status === "play" ? "play" : "soon")));
      par.append(cell("td", "29"), cell("td", "34"), cell("td", String(COURSE_PAR)));
      table.append(head, par);
      model.players.forEach((p) => {
        const tr = document.createElement("tr");
        const name = cell("td", p.name, "name");
        name.style.color = p.color;
        tr.append(name);
        let total = 0;
        let counted = 0;
        HOLES.forEach((h, i) => {
          const s = p.scores[i];
          const td = cell("td", s == null ? "·" : String(s), h.status === "play" ? "play" : "soon");
          if (s != null) {
            total += s;
            counted++;
            const d = s - h.par;
            if (d < 0) td.classList.add("under");
            if (d > 0) td.classList.add("over");
          }
          tr.append(td);
        });
        const out = zoneSum(p.scores, 0, 9);
        const inn = zoneSum(p.scores, 9, 18);
        tr.append(cell("td", out), cell("td", inn), cell("td", counted ? String(total) : "·"));
        table.append(tr);
      });
      scroll.append(table);
      host.append(scroll);
      host.append(el("p", `Stroke cap ${STROKE_CAP}. Zone pars: ${ZONES.map((z) => z.name + " " + z.par).join(", ")}.`, "note"));
      const row = el("div", "", "row");
      if (model.canReplay) {
        const again = button("Play Atoll Current again", () => handlers.replay());
        again.className = "btn primary";
        row.append(again);
      }
      const close = button(model.canReplay ? "Back to the cove" : "Close", () => handlers.closeCard());
      close.className = "btn";
      row.append(close);
      host.append(row);
    },
    renderPause() {
      this.show("#pause");
      const host = $("#pause");
      host.innerHTML = "";
      host.append(el("h2", "Paused"));
      const resume = button("Resume", () => handlers.resume());
      resume.className = "btn primary wide";
      const card = button("Scorecard", () => handlers.card());
      card.className = "btn wide";
      const restart = button("Restart hole", () => handlers.restart());
      restart.className = "btn wide";
      const quit = button("Quit to title", () => handlers.quit());
      quit.className = "btn wide";
      host.append(resume, card, restart, quit);
    },
  };
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(text, onclick) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.onclick = onclick;
  return b;
}
function cell(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function zoneSum(scores, start, end) {
  for (let i = start; i < end; i++) if (scores[i] == null) return "·";
  let n = 0;
  for (let i = start; i < end; i++) n += scores[i];
  return String(n);
}
function swatchRow(label, colors, selected, onPick, names) {
  const wrap = document.createElement("div");
  wrap.append(el("label", label, "block"));
  const row = el("div", "", "swatches");
  colors.forEach((color, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.background = color;
    b.setAttribute("aria-label", `${label} ${names ? names[i] : i + 1}`);
    if (i === selected) b.classList.add("on");
    b.onclick = () => onPick(i);
    row.append(b);
  });
  wrap.append(row);
  return wrap;
}
function choiceRow(label, options, selected, onPick) {
  const wrap = document.createElement("div");
  wrap.append(el("label", label, "block"));
  const row = el("div", "", "swatches");
  options.forEach((opt) => {
    const b = button(opt.label, () => onPick(opt.id));
    b.className = "choice" + (opt.id === selected ? " on" : "");
    row.append(b);
  });
  wrap.append(row);
  return wrap;
}
function toggle(title, copy, on, onclick) {
  const box = el("div", "", "toggle");
  const text = document.createElement("div");
  text.append(el("strong", title));
  text.append(el("p", copy));
  const b = button(on ? "On" : "Off", onclick);
  b.className = "text-btn";
  b.style.background = on ? "#0c7c86" : "white";
  b.style.color = on ? "white" : "#14343a";
  box.append(text, b);
  return box;
}

export function scoreWord(strokes, par, holed) {
  if (!holed && strokes >= STROKE_CAP) return "Picked up";
  if (strokes === 1) return "Ace";
  const d = strokes - par;
  if (d <= -2) return "Eagle";
  if (d === -1) return "Birdie";
  if (d === 0) return "Par";
  if (d === 1) return "Bogey";
  if (d === 2) return "Double bogey";
  return `${d} over`;
}
