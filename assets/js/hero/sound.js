// MLK.STUDIO hero — sound effects, synthesised with Web Audio (no files, no melodies):
// mechanical clicks of the monitor, game blips, and the robot's little voice for its emotions.
// Off by default; the monitor's toggle turns it on and the choice is remembered. Phones have
// no monitor (and no toggle), so nothing plays there.

const KEY = 'mlk-sound';
const MOBILE = window.matchMedia('(max-width: 800px)');

class SoundFX {
  constructor() {
    try {
      this.on = localStorage.getItem(KEY) === 'on';
    } catch {
      this.on = false;
    }
    this.ctx = null;
    this.last = {};
    this.listeners = new Set();
  }

  get active() {
    return this.on && !MOBILE.matches;
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  // Called from a click, so the audio context may start.
  setOn(on) {
    this.on = on;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // Storage blocked: the choice lasts for this visit.
    }
    if (on) this.ensure();
    this.listeners.forEach((fn) => fn(on));
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  // ---- primitives ---------------------------------------------------------
  tone({ type = 'square', f0, f1 = f0, dur = 0.1, vol = 0.06, at = 0, vibrato = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (vibrato) {
      const lfo = c.createOscillator();
      const lg = c.createGain();
      lfo.frequency.value = vibrato;
      lg.gain.value = f0 * 0.04;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise({ dur = 0.05, vol = 0.2, filter = 'highpass', freq = 2000, q = 0.7, at = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  // ---- sounds -------------------------------------------------------------
  play(name, { force = false } = {}) {
    if (!force && !this.active) return;
    if (!this.ensure()) return;
    const now = performance.now();
    const gap = { curious: 4000, sleeping: 6000, tickled: 450, laughing: 450, coin: 60 }[name] ?? 90;
    if (now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    const fx = SOUNDS[name];
    if (fx) fx(this);
  }
}

const SOUNDS = {
  // Monitor: mechanical keys, the latching mode keys, the toggle, the screen.
  press: (s) => {
    s.noise({ dur: 0.03, vol: 0.22, freq: 1800 });
    s.tone({ type: 'triangle', f0: 190, f1: 110, dur: 0.045, vol: 0.09 });
  },
  release: (s) => s.noise({ dur: 0.02, vol: 0.1, freq: 3200 }),
  latch: (s) => {
    s.noise({ dur: 0.035, vol: 0.25, freq: 1500 });
    s.tone({ type: 'triangle', f0: 150, f1: 85, dur: 0.08, vol: 0.1 });
  },
  toggle: (s) => {
    s.noise({ dur: 0.014, vol: 0.32, freq: 4200 });
    s.noise({ dur: 0.02, vol: 0.18, freq: 2600, at: 0.035 });
  },
  boot: (s) => {
    s.tone({ type: 'sine', f0: 55, f1: 110, dur: 0.45, vol: 0.05 });
    s.noise({ dur: 0.35, vol: 0.04, filter: 'lowpass', freq: 900 });
  },
  blip: (s) => s.tone({ type: 'square', f0: 620, f1: 1240, dur: 0.06, vol: 0.035 }),
  // Game
  beep: (s) => s.tone({ type: 'square', f0: 660, dur: 0.08, vol: 0.04 }),
  go: (s) => s.tone({ type: 'square', f0: 990, dur: 0.16, vol: 0.045 }),
  jump: (s) => s.tone({ type: 'square', f0: 280, f1: 720, dur: 0.12, vol: 0.045 }),
  coin: (s) => {
    s.tone({ type: 'square', f0: 1046, dur: 0.05, vol: 0.035 });
    s.tone({ type: 'square', f0: 1568, dur: 0.12, vol: 0.035, at: 0.05 });
  },
  crash: (s) => {
    s.noise({ dur: 0.28, vol: 0.28, filter: 'lowpass', freq: 1100 });
    s.tone({ type: 'square', f0: 420, f1: 70, dur: 0.32, vol: 0.06 });
  },
  lose: (s) => s.tone({ type: 'triangle', f0: 330, f1: 110, dur: 0.55, vol: 0.07 }),
  // Robot: a small electronic voice, one short phrase per emotion.
  hurt: (s) => {
    s.noise({ dur: 0.06, vol: 0.32, filter: 'bandpass', freq: 700, q: 1.2 });
    s.tone({ type: 'triangle', f0: 980, f1: 320, dur: 0.2, vol: 0.09, at: 0.02 });
  },
  sad: (s) => {
    s.tone({ type: 'triangle', f0: 560, f1: 380, dur: 0.42, vol: 0.06, vibrato: 7 });
    s.tone({ type: 'triangle', f0: 500, f1: 300, dur: 0.5, vol: 0.05, vibrato: 7, at: 0.5 });
  },
  happy: (s) => {
    s.tone({ type: 'sine', f0: 620, f1: 920, dur: 0.1, vol: 0.07 });
    s.tone({ type: 'sine', f0: 900, f1: 1250, dur: 0.12, vol: 0.06, at: 0.11 });
  },
  tickled: (s) => {
    for (let i = 0; i < 5; i += 1) {
      const f = 900 + Math.random() * 450;
      s.tone({ type: 'sine', f0: f, f1: f * 1.25, dur: 0.05, vol: 0.05, at: i * 0.075 });
    }
  },
  laughing: (s) => {
    for (let i = 0; i < 3; i += 1) s.tone({ type: 'sine', f0: 820 + i * 60, f1: 1100 + i * 60, dur: 0.06, vol: 0.05, at: i * 0.09 });
  },
  excited: (s) => s.tone({ type: 'sine', f0: 480, f1: 1450, dur: 0.22, vol: 0.06 }),
  surprised: (s) => s.tone({ type: 'sine', f0: 380, f1: 1050, dur: 0.13, vol: 0.07 }),
  curious: (s) => s.tone({ type: 'sine', f0: 720, f1: 960, dur: 0.12, vol: 0.035 }),
  annoyed: (s) => s.tone({ type: 'square', f0: 210, f1: 150, dur: 0.16, vol: 0.035 }),
  sleeping: (s) => s.tone({ type: 'sine', f0: 230, f1: 150, dur: 0.7, vol: 0.03 }),
};

export const sound = new SoundFX();
