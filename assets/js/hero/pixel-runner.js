// MLK.STUDIO hero — colour pixel-art endless runner.
// The same mechanics as the original TV runner (start, one jump from the ground, obstacles
// with fair gaps, speed ramp, distance score, high score, restart), redrawn in colour on the
// monoblock's DW x DH pixel display: sky, sun, clouds, two mountain ranges and the ground
// scroll at different speeds. There are no lives: one hit ends the run. Coins along the way
// add a small bonus.

import { DW, DH } from './pixel-display.js';

const GROUND_Y = 98;                  // top of the grass
const HERO_X = 30;
const GRAVITY = 700;                  // px / s^2
const JUMP_VELOCITY = 215;            // px / s  -> ~33 px high, ~0.61 s in the air
const AIR_TIME = (2 * JUMP_VELOCITY) / GRAVITY;
const START_SPEED = 92;               // px / s
const MAX_SPEED = 220;
const ACCEL = 1.8;
const SCORE_PER_PX = 0.107;
const COIN_BONUS = 10;
const HI_KEY = 'mlk-tv-runner-hi';

const O = '#1a1226';                  // outline
const PAL = {
  o: O,
  w: '#f3f0ea',                       // white plastic
  s: '#bdb7ae',                       // shade
  v: '#121019',                       // visor
  g: '#3cf0a0',                       // eyes
  x: '#ff4f6d',                       // crash eyes
  d: '#5d5866',                       // dark joints
};

const sprite = (rows) => rows.map((r) => r.split(''));
// The runner is a tiny MLK companion robot, side view facing right.
const HEAD = [
  '..oooooooo..',
  '.owwwwwwwwo.',
  '.owvvvvvvwwo',
  '.owvvvgvgvwo',
  '.owvvvgvgvwo',
  '.owvvvvvvvwo',
  '.owwwwwwwwwo',
  '..ooooooooo.',
  '....odo.....',
  '..oowwwwoo..',
  '.owwwwwwwso.',
  '.owwwwwwwso.',
  '..oowwwwoo..',
];
const LEGS = {
  run1: ['...od..od...', '..od....od..', '..oo....oo..'],
  run2: ['....od.od...', '....od.od...', '....oo.oo...'],
  run3: ['...od..od...', '...od...od..', '..oo.....oo.'],
  jump: ['..od...od...', '.od.....od..', '.oo......oo.'],
  stand: ['...od..od...', '...od..od...', '...oo..oo...'],
};
const FRAMES = Object.fromEntries(Object.entries(LEGS).map(([k, legs]) => [k, sprite([...HEAD, ...legs])]));
const CRASH = sprite([...HEAD.map((r) => r.replace(/g/g, 'x')), ...LEGS.stand]);
const HERO_H = FRAMES.run1.length;    // 16
const RUN_CYCLE = ['run1', 'run2', 'run3', 'run2'];

// Obstacles: wooden crates and a striped barrier. w x h in pixels.
const TYPES = [
  { kind: 'crate', w: 12, h: 12 },
  { kind: 'barrier', w: 18, h: 9 },
  { kind: 'double', w: 24, h: 12 },
  { kind: 'tall', w: 12, h: 22 },
];

function noise1(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Periodic stepped ridge for a mountain range, width = period in px.
function ridge(period, base, amp, seed, step) {
  const h = new Array(period);
  const peaks = 5;
  for (let x = 0; x < period; x += 1) {
    let v = 0;
    for (let k = 0; k < peaks; k += 1) {
      const cx = (noise1(seed + k) * period);
      const width = 26 + noise1(seed + k + 40) * 30;
      const height = amp * (0.45 + noise1(seed + k + 80) * 0.55);
      let dx = Math.abs(x - cx);
      dx = Math.min(dx, period - dx);
      v = Math.max(v, height * Math.max(0, 1 - dx / width));
    }
    h[x] = Math.round(base - Math.floor(v / step) * step);
  }
  return h;
}

export class ColorRunner {
  constructor({ onCrash, onEvent } = {}) {
    this.onCrash = onCrash || (() => {});
    this.onEvent = onEvent || (() => {});
    this.obstacles = Array.from({ length: 5 }, () => ({ active: false, type: TYPES[0], x: 0, passed: false }));
    this.coins = Array.from({ length: 12 }, () => ({ active: false, x: 0, y: 0 }));
    this.clouds = Array.from({ length: 4 }, (_, i) => ({ x: 20 + i * 56, y: 16 + (i % 2) * 10, w: 22 + (i % 3) * 6 }));
    this.far = ridge(DW * 2, 78, 26, 3, 3);
    this.near = ridge(DW * 2, 92, 22, 11, 2);
    this.sky = this.makeSky();
    try {
      this.hi = Number.parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0;
    } catch {
      this.hi = 0;
    }
    this.reset();
  }

  makeSky() {
    const c = document.createElement('canvas');
    c.width = DW;
    c.height = DH;
    const g = c.getContext('2d');
    const bands = ['#130b26', '#1c0f33', '#2a1440', '#3d1a4a', '#5a2250', '#7e2c4d'];
    const h = GROUND_Y / bands.length;
    bands.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, Math.round(i * h), DW, Math.ceil(h) + 1);
      if (i) {
        g.fillStyle = col;
        for (let x = 0; x < DW; x += 2) g.fillRect(x + (i % 2), Math.round(i * h) - 1, 1, 1);
      }
    });
    // Sun: a stepped disc with the classic stripes cut through its lower half.
    const cx = 150;
    const cy = 52;
    const r = 20;
    for (let y = -r; y <= r; y += 1) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      const yy = cy + y;
      const k = (y + r) / (2 * r);
      if (y > 2 && (y % 5 === 0 || (y > 10 && y % 3 === 0))) continue;
      g.fillStyle = k < 0.35 ? '#ffd23f' : k < 0.6 ? '#ff9a2e' : '#ff5a3c';
      g.fillRect(cx - half, yy, half * 2, 1);
    }
    // A few fixed stars.
    for (let i = 0; i < 24; i += 1) {
      g.fillStyle = i % 4 ? '#8c7ab8' : '#ffffff';
      g.fillRect(Math.floor(noise1(i) * DW), Math.floor(noise1(i + 50) * 40) + 2, 1, 1);
    }
    return c;
  }

  reset() {
    this.state = 'idle';            // idle | running | over
    this.speed = START_SPEED;
    this.elapsed = 0;
    this.distance = 0;
    this.bonus = 0;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.anim = 0;
    this.nextGap = 90;
    this.record = false;
    this.obstacles.forEach((o) => { o.active = false; });
    this.coins.forEach((c) => { c.active = false; });
  }

  get score() {
    return Math.floor(this.distance * SCORE_PER_PX) + this.bonus;
  }

  start() {
    this.reset();
    this.state = 'running';
  }

  jump() {
    if (this.state !== 'running' || !this.grounded) return false;
    this.vy = JUMP_VELOCITY;
    this.grounded = false;
    this.onEvent('jump');
    return true;
  }

  update(dt) {
    dt = Math.min(dt, 1 / 20);
    if (this.state !== 'running') return;
    this.elapsed += dt;
    this.speed = Math.min(MAX_SPEED, START_SPEED + this.elapsed * ACCEL);
    const move = this.speed * dt;
    this.distance += move;
    this.anim += dt * (8 + this.speed * 0.05);

    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.grounded = true;
      }
    }

    for (const o of this.obstacles) {
      if (!o.active) continue;
      o.x -= move;
      if (!o.passed && o.x + o.type.w < HERO_X + 2) {
        o.passed = true;
        this.onEvent('clear');
      }
      if (o.x + o.type.w < -2) o.active = false;
    }
    for (const c of this.coins) {
      if (!c.active) continue;
      c.x -= move;
      if (c.x < -8) c.active = false;
    }
    for (const c of this.clouds) {
      c.x -= move * 0.12;
      if (c.x < -c.w - 4) {
        c.x = DW + Math.random() * 40;
        c.y = 12 + Math.floor(Math.random() * 22);
      }
    }
    this.spawn(move);
    this.collect();
    if (this.collides()) this.crash();
  }

  // Controlled randomness: every gap lets the runner land and jump again.
  spawn(move) {
    this.nextGap -= move;
    if (this.nextGap > 0) return;
    const o = this.obstacles.find((k) => !k.active);
    if (!o) return;
    const unlocked = this.elapsed > 18 ? 4 : this.elapsed > 8 ? 3 : 2;
    o.type = TYPES[Math.floor(Math.random() * unlocked)];
    o.x = DW + 4;
    o.active = true;
    o.passed = false;
    const minGap = this.speed * AIR_TIME + o.type.w + 26;
    this.nextGap = minGap + Math.random() * (46 + this.speed * 0.5);
    // Coins: an arc over the obstacle, or a short row on the ground before it.
    const r = Math.random();
    if (r < 0.45) {
      for (let i = 0; i < 3; i += 1) {
        this.addCoin(o.x + o.type.w / 2 - 12 + i * 12, GROUND_Y - o.type.h - 14 - (i === 1 ? 6 : 0));
      }
    } else if (r < 0.7) {
      for (let i = 0; i < 3; i += 1) this.addCoin(o.x - 40 - i * 10, GROUND_Y - 10);
    }
  }

  addCoin(x, y) {
    const c = this.coins.find((k) => !k.active);
    if (!c) return;
    c.active = true;
    c.x = x;
    c.y = y;
  }

  heroBox() {
    const top = GROUND_Y - HERO_H - Math.round(this.y);
    return { x0: HERO_X + 2, x1: HERO_X + 10, y0: top + 1, y1: top + HERO_H };
  }

  collect() {
    const r = this.heroBox();
    for (const c of this.coins) {
      if (!c.active) continue;
      if (r.x1 > c.x && r.x0 < c.x + 6 && r.y1 > c.y && r.y0 < c.y + 6) {
        c.active = false;
        this.bonus += COIN_BONUS;
        this.onEvent('coin');
      }
    }
  }

  collides() {
    const r = this.heroBox();
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const x0 = Math.round(o.x) + 1;
      const x1 = Math.round(o.x) + o.type.w - 1;
      const y0 = GROUND_Y - o.type.h + 1;
      if (r.x1 > x0 && r.x0 < x1 && r.y1 > y0) return true;
    }
    return false;
  }

  crash() {
    this.state = 'over';
    this.record = this.score > this.hi && this.score > 0;
    if (this.record) {
      this.hi = this.score;
      try {
        localStorage.setItem(HI_KEY, String(this.hi));
      } catch {
        // Storage blocked: the record lasts for this visit.
      }
    }
    this.onCrash(this.score, this.record);
  }

  // -------------------------------------------------------------------------
  // Drawing (into the display's context)
  // -------------------------------------------------------------------------
  blit(g, rows, x, y, pal) {
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c];
        if (ch === '.') continue;
        g.fillStyle = pal[ch] || '#fff';
        g.fillRect(Math.round(x) + c, Math.round(y) + r, 1, 1);
      }
    }
  }

  drawRange(g, heights, offset, top, mid, base) {
    const period = heights.length;
    const off = Math.floor(offset) % period;
    for (let x = 0; x < DW; x += 1) {
      const y = heights[(x + off) % period];
      g.fillStyle = top;
      g.fillRect(x, y, 1, 2);
      g.fillStyle = mid;
      g.fillRect(x, y + 2, 1, GROUND_Y - y - 2);
    }
    if (base) {
      g.fillStyle = base;
      g.fillRect(0, GROUND_Y - 4, DW, 4);
    }
  }

  drawCrate(g, x, y, w, h) {
    g.fillStyle = O;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#b8642e';
    g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = '#7a3b1a';
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle = '#d98a45';
    g.fillRect(x + 1, y + 1, w - 2, 1);
    g.fillStyle = '#b8642e';
    // The X brace
    const n = Math.min(w, h) - 4;
    for (let i = 0; i < n; i += 1) {
      g.fillRect(x + 2 + i, y + 2 + Math.round((i * (h - 5)) / (n - 1 || 1)), 1, 1);
      g.fillRect(x + w - 3 - i, y + 2 + Math.round((i * (h - 5)) / (n - 1 || 1)), 1, 1);
    }
  }

  drawObstacle(g, o) {
    const x = Math.round(o.x);
    const { w, h, kind } = o.type;
    const y = GROUND_Y - h;
    if (kind === 'crate') this.drawCrate(g, x, y, 12, 12);
    else if (kind === 'double') {
      this.drawCrate(g, x, y, 12, 12);
      this.drawCrate(g, x + 12, y, 12, 12);
    } else if (kind === 'tall') {
      this.drawCrate(g, x, y + 11, 12, 11);
      this.drawCrate(g, x, y, 12, 12);
    } else {
      g.fillStyle = O;
      g.fillRect(x, y, w, 4);
      g.fillRect(x + 1, y + 4, 2, h - 4);
      g.fillRect(x + w - 3, y + 4, 2, h - 4);
      for (let i = 0; i < w - 2; i += 1) {
        g.fillStyle = Math.floor((i + 0) / 3) % 2 ? '#ffd23f' : '#ff5a3c';
        g.fillRect(x + 1 + i, y + 1, 1, 2);
      }
      g.fillStyle = '#9a8fb0';
      g.fillRect(x + 2, y + 4, 1, h - 4);
      g.fillRect(x + w - 2, y + 4, 1, h - 4);
    }
  }

  drawCoin(g, c, t) {
    const frame = Math.floor(t * 10 + c.x * 0.05) % 4;
    const w = [6, 4, 2, 4][frame];
    const x = Math.round(c.x + (6 - w) / 2);
    const y = Math.round(c.y);
    g.fillStyle = O;
    g.fillRect(x, y, w, 6);
    g.fillStyle = '#ffc93c';
    g.fillRect(x + (w > 2 ? 1 : 0), y + 1, Math.max(1, w - 2), 4);
    if (w > 2) {
      g.fillStyle = '#fff1a8';
      g.fillRect(x + 1, y + 1, 1, 2);
    }
  }

  draw(g) {
    const d = this.distance;
    g.drawImage(this.sky, 0, 0);
    // Clouds: flat pink pixel puffs.
    for (const c of this.clouds) {
      const x = Math.round(c.x);
      g.fillStyle = '#e7a3c9';
      g.fillRect(x + 4, c.y, c.w - 8, 2);
      g.fillRect(x, c.y + 2, c.w, 3);
      g.fillStyle = '#b8709e';
      g.fillRect(x + 2, c.y + 5, c.w - 4, 1);
    }
    this.drawRange(g, this.far, d * 0.18, '#5b2a7a', '#3a1b57', null);
    this.drawRange(g, this.near, d * 0.4, '#7a3a8e', '#4a2366', '#3a1b52');

    // Ground: bright grass with a jagged edge, dirt with scrolling stones.
    const off = Math.floor(d);
    g.fillStyle = '#5c2f1f';
    g.fillRect(0, GROUND_Y, DW, DH - GROUND_Y);
    for (let x = 0; x < DW; x += 1) {
      const n = noise1(Math.floor((x + off) / 2));
      g.fillStyle = '#9be22e';
      g.fillRect(x, GROUND_Y, 1, 3);
      g.fillStyle = '#4fa82a';
      g.fillRect(x, GROUND_Y + 3, 1, n > 0.5 ? 2 : 1);
      if (n > 0.8) {
        g.fillStyle = '#c7f25a';
        g.fillRect(x, GROUND_Y - 1, 1, 1);
      }
      const m = noise1(Math.floor((x + off) / 5) + 300);
      if (m > 0.72) {
        g.fillStyle = '#8a4a2c';
        g.fillRect(x, GROUND_Y + 9 + Math.floor(m * 8), 1, 2);
      } else if (m < 0.08) {
        g.fillStyle = '#3e1f16';
        g.fillRect(x, GROUND_Y + 14, 1, 1);
      }
    }

    for (const c of this.coins) if (c.active) this.drawCoin(g, c, this.elapsed);
    for (const o of this.obstacles) if (o.active) this.drawObstacle(g, o);

    let frame;
    if (this.state === 'over') frame = CRASH;
    else if (this.state === 'idle') frame = FRAMES.stand;
    else if (!this.grounded) frame = FRAMES.jump;
    else frame = FRAMES[RUN_CYCLE[Math.floor(this.anim) % RUN_CYCLE.length]];
    const top = GROUND_Y - HERO_H - Math.round(this.y);
    this.blit(g, frame, HERO_X, top, PAL);
  }
}
