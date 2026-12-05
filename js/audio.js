// Original WebAudio bed. A 120 Hz high-pass sits on the master so the
// mix has no hum. Notes are short plucks, never a held drone.

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const PATTERN = [0, 2, 4, 2, -1, 3, 4, 1, 0, -1, 4, 3, 2, 4, -1, 1];

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    music: null,
    muted: false,
    started: false,
    nextNote: 0,
    step: 0,
    nextLap: 0,
    noise: null,
  };

  function ensure() {
    if (audio.ctx) return audio.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = audio.muted ? 0 : 0.9;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 120;
    hp.Q.value = 0.7;
    master.connect(hp);
    hp.connect(ctx.destination);
    const music = ctx.createGain();
    music.gain.value = 0.16;
    music.connect(master);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 1337;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = seed / 2147483647 * 2 - 1;
    }
    audio.ctx = ctx;
    audio.master = master;
    audio.music = music;
    audio.noise = noise;
    audio.nextNote = ctx.currentTime + 0.2;
    audio.nextLap = ctx.currentTime + 0.8;
    return ctx;
  }

  function pluck(time, freq, dur, gain, type, dest) {
    const ctx = audio.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(140, freq * 0.94), time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest || audio.music);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  return {
    audio,
    start(muted) {
      audio.muted = !!muted;
      const ctx = ensure();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      audio.master.gain.value = audio.muted ? 0 : 0.9;
      audio.started = true;
    },
    setMute(muted) {
      audio.muted = !!muted;
      if (audio.master) audio.master.gain.value = muted ? 0 : 0.9;
    },
    update() {
      const ctx = audio.ctx;
      if (!ctx || !audio.started) return;
      const horizon = ctx.currentTime + 0.25;
      while (audio.nextNote < horizon) {
        const idx = PATTERN[audio.step % PATTERN.length];
        if (idx >= 0) {
          pluck(audio.nextNote, SCALE[idx], 0.22, 0.22, "sine");
          pluck(audio.nextNote, SCALE[idx] * 2.02, 0.08, 0.05, "triangle");
          if (audio.step % 8 === 0) pluck(audio.nextNote, SCALE[0] * 0.5, 0.28, 0.07, "triangle");
        }
        audio.step++;
        audio.nextNote += 0.32;
      }
      if (ctx.currentTime > audio.nextLap) {
        const src = ctx.createBufferSource();
        src.buffer = audio.noise;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 880;
        bp.Q.value = 0.7;
        const g = ctx.createGain();
        const t = ctx.currentTime;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.045, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        src.connect(bp);
        bp.connect(g);
        g.connect(audio.master);
        src.start(t);
        src.stop(t + 0.6);
        audio.nextLap = t + 1.9 + (audio.step % 5) * 0.18;
      }
    },
    putt() {
      const ctx = ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      pluck(t, 210, 0.07, 0.2, "triangle", audio.master);
      pluck(t, 480, 0.05, 0.08, "sine", audio.master);
    },
    splash() {
      burst(audio, 1400, 0.18, 0.08);
    },
    blow() {
      burst(audio, 700, 0.28, 0.1);
    },
    hole() {
      const ctx = ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      [0, 2, 4, 5].forEach((idx, i) => {
        pluck(t + i * 0.07, SCALE[idx], 0.2, 0.2, "sine", audio.master);
      });
    },
    cheer() {
      const ctx = ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      [0, 2, 4, 5, 4, 5].forEach((idx, i) => {
        pluck(t + i * 0.09, SCALE[idx], 0.22, 0.16, "triangle", audio.master);
      });
    },
  };
}

function burst(audio, freq, dur, gain) {
  const ctx = audio.ctx;
  if (!ctx || !audio.noise) return;
  const src = ctx.createBufferSource();
  src.buffer = audio.noise;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq;
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(audio.master);
  src.start(t);
  src.stop(t + dur + 0.02);
}
