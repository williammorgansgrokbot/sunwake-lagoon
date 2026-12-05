import { COURSE_PAR, HOLES, STROKE_CAP, ZONES } from "./course.js";
import { LOOKS, ballHex, defaultLook } from "./avatar.js";

export function createUI(root, handlers) {
  root.innerHTML = `
    <div id="title" class="veil title-screen">
      <div class="title-tools">
        <button class="icon-btn" id="title-mute" aria-label="Sound">♪</button>
        <button class="icon-btn" id="title-settings" aria-label="Settings">⚙</button>
      </div>
      <div class="title-stack">
        <div class="title-sign">
          <p class="sign-kicker">Pirate Cove</p>
          <h1 class="logo"><span>Sunwake</span><span>Lagoon</span></h1>
          <p class="perks">18 holes · pass and play</p>
        </div>
        <button class="btn primary wide" id="start">Play</button>
      </div>
    </div>
    <div id="settings" class="sheet settings-sheet hidden"></div>
    <div id="setup" class="sheet hidden"></div>
    <div id="hud" class="hidden">
      <button class="hud-pill" id="btn-score" type="button">SCORE</button>
      <button class="hud-pill right" id="btn-options" type="button">OPTIONS</button>
      <div class="player-hud">
        <i id="who-dot"></i>
        <b id="who-name">Player 1</b>
        <span id="who-strokes">0</span>
      </div>
      <button class="text-btn skip-btn hidden" id="btn-skip" type="button">Skip</button>
      <div class="power hidden" id="power"><div class="fill" id="power-fill"></div><div class="tick" id="power-tick"></div></div>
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
  $("#title-settings").onclick = () => handlers.settings();
  $("#btn-score").onclick = () => handlers.card();
  $("#btn-options").onclick = () => handlers.settings();
  $("#btn-skip").onclick = () => handlers.skip();

  let toastTimer = 0;
  let qualityText = "Auto";

  return {
    setMute(muted) {
      const titleMute = $("#title-mute");
      if (titleMute) {
        titleMute.textContent = muted ? "✕" : "♪";
        titleMute.setAttribute("aria-label", muted ? "Sound off" : "Sound on");
      }
    },
    setQuality(label) {
      qualityText = label;
    },
    hideSettings() {
      $("#settings").classList.add("hidden");
    },
    show(id) {
      for (const key of ["#title", "#setup", "#hud", "#banner", "#card", "#pause"]) {
        $(key).classList.toggle("hidden", key !== id && !(id === "hud" && key === "#hud"));
      }
      if (id !== "hud") $("#hud").classList.add("hidden");
      if (id === "hud") $("#hud").classList.remove("hidden");
      $(id).classList.remove("hidden");
      $("#settings").classList.add("hidden");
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
      $("#who-name").textContent = info.who;
      $("#who-strokes").textContent = String(info.strokes);
      const dot = $("#who-dot");
      if (dot) dot.style.background = info.color;
    },
    setAim(aim) {
      $("#power").classList.toggle("hidden", !aim.show);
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
      this.hideSettings();
      const host = $("#setup");
      host.innerHTML = "";
      host.classList.add("setup-flow");
      if (draft.step !== "card") {
        host.append(el("p", "Step 1 of 2", "note"));
        host.append(el("h2", "How many players?"));
        const chips = el("div", "", "count-chips");
        for (let n = 1; n <= 6; n++) {
          const chip = button(String(n), () => handlers.count(n));
          chip.className = "count-chip" + (n === draft.count ? " on" : "");
          chips.append(chip);
        }
        host.append(chips);
        host.append(el("p", `${draft.count} player${draft.count > 1 ? "s" : ""} on this phone.`, "note"));
        const next = button("Next", () => handlers.step("card"));
        next.className = "btn wide";
        host.append(next);
      } else {
        const player = draft.players[draft.editing];
        host.append(el("p", `Step 2 of 2 · Player ${draft.editing + 1} of ${draft.count}`, "note"));
        host.append(el("h2", player.name || `Player ${draft.editing + 1}`));
        const name = document.createElement("input");
        name.type = "text";
        name.maxLength = 16;
        name.value = player.name;
        name.setAttribute("aria-label", "Player name");
        name.oninput = () => handlers.rename(name.value);
        host.append(name);
        host.append(el("label", "Outfit", "block"));
        const outfits = el("div", "", "count-chips");
        ["Coral", "Aqua", "Navy", "Pink", "Gold", "Leaf"].forEach((label, i) => {
          const preset = defaultLook(i);
          const chip = button(label, () => handlers.preset(i));
          const selected = player.look.suit === preset.suit && player.look.suitColor === preset.suitColor && player.look.hair === preset.hair;
          chip.className = "outfit-chip" + (selected ? " on" : "");
          chip.style.background = LOOKS.suitColors[preset.suitColor];
          outfits.append(chip);
        });
        host.append(outfits);
        host.append(swatchRow("Ball", LOOKS.balls.map((b) => b.hex), player.look.ball, (i) => handlers.look("ball", i)));
        const nav = el("div", "", "row");
        if (draft.editing > 0) {
          const back = button("Previous", () => handlers.edit(draft.editing - 1));
          back.className = "btn";
          nav.append(back);
        } else {
          const back = button("Players", () => handlers.step("count"));
          back.className = "btn";
          nav.append(back);
        }
        if (draft.editing < draft.count - 1) {
          const more = button("Next player", () => handlers.edit(draft.editing + 1));
          more.className = "btn";
          nav.append(more);
        }
        host.append(nav);
      }
      const go = button("Start", () => handlers.teeOff());
      go.className = "btn primary wide setup-start";
      host.append(go);
    },
    renderSettings(model) {
      const host = $("#settings");
      host.innerHTML = "";
      host.classList.remove("hidden");
      host.append(el("h2", "Settings"));
      host.append(el("label", "Quality", "block"));
      const chips = el("div", "", "count-chips");
      for (const [id, label] of [["auto", "Auto"], ["low", "Low"], ["med", "Med"], ["high", "High"]]) {
        const chip = button(label, () => handlers.setQualityMode(id));
        chip.className = "count-chip" + (model.quality === id ? " on" : "");
        chips.append(chip);
      }
      host.append(chips);
      host.append(toggle("Aim assist", "A gentle guide toward a safe putt. Off unless you turn it on.", model.assist, () => handlers.assist()));
      host.append(toggle("Kids play", "A wider cup and a thicker aim line.", model.kids, () => handlers.kids()));
      host.append(el("p", `Stroke cap is ${STROKE_CAP} on every hole.`, "note"));
      if (model.inRound) {
        const reset = button("Reset view", () => handlers.reset());
        reset.className = "btn wide";
        const sound = button(model.muted ? "Sound on" : "Sound off", () => handlers.mute());
        sound.className = "btn wide";
        const restart = button("Restart hole", () => handlers.restart());
        restart.className = "btn wide";
        const quit = button("Quit to title", () => handlers.quit());
        quit.className = "btn wide";
        host.append(reset, sound, restart, quit);
      }
      const close = button("Done", () => handlers.closeSettings());
      close.className = "btn primary wide";
      close.style.marginTop = "16px";
      host.append(close);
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
      host.append(el("h2", "Menu"));
      const resume = button("Resume", () => handlers.resume());
      resume.className = "btn primary wide";
      const card = button("Scorecard", () => handlers.card());
      card.className = "btn wide";
      const reset = button("Reset view", () => handlers.reset());
      reset.className = "btn wide";
      const sound = button("Sound", () => handlers.mute());
      sound.className = "btn wide";
      const settingsBtn = button("Settings", () => handlers.settings());
      settingsBtn.className = "btn wide";
      const restart = button("Restart hole", () => handlers.restart());
      restart.className = "btn wide";
      const quit = button("Quit to title", () => handlers.quit());
      quit.className = "btn wide";
      host.append(resume, card, reset, settingsBtn, sound, restart, quit);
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
