// MLK.STUDIO TV — pixel Endless Runner (side view, Chrome-Dino-style mechanics, own art).
// Drawn on a GRID x GRID canvas (one pixel = one cell of the display matrix). The canvas holds
// brightness only; the screen turns each lit pixel into the same amber dot as the text.
// Physics and speed use delta time; obstacles and clouds are pooled.

import { glyphRows, GRID } from './tv-screen.js?v=20261201c';

export const SIZE = GRID;             // 160
const GROUND_Y = 130;                 // top of the ground line
const ROBOT_X = Math.round(SIZE * 0.17);
const HUD_RIGHT = Math.round(SIZE * 0.88);
const HUD_Y = 12;                     // same row as the CASES header
const GRAVITY = 700;                  // px / s^2
const JUMP_VELOCITY = 215;            // px / s  -> ~33 px high, ~0.61 s in the air
const AIR_TIME = (2 * JUMP_VELOCITY) / GRAVITY;
const START_SPEED = 78;               // px / s
const MAX_SPEED = 188;
const ACCEL = 1.55;                   // px / s per second
const SCORE_PER_PX = 0.128;
const HI_KEY = 'mlk-tv-runner-hi';

// Brightness levels of the shared dot matrix (on / dim / off).
const C_MAIN = '#ffffff';
const C_DIM = '#707070';
const C_EYE = '#ffffff';

const sprite = (rows) => rows.map((r) => r.split(''));

// Robot, side view facing right: square head, one glowing eye, antenna, compact body, arm, legs.
const HEAD = [
  '.....#......',
  '....###.....',
  '..hhhhhhhh..',
  '..hhhhhEEh..',
  '..hhhhhEEh..',
  '..hhhhhhhh..',
  '..hhhhhhhh..',
  '...######...',
  '..########..',
  '..#######.##',
  '..#######...',
  '..########..',
];
const LEGS = {
  run1: ['...##...##..', '..##.....##.', '..#.......#.'],
  run2: ['....##.##...', '....##.##...', '....#...#...'],
  run3: ['...##..##...', '...##...##..', '..##.....#..'],
  jump: ['..##...##...', '.##.....##..', '............'],
  stand: ['...##..##...', '...##..##...', '...##..##...'],
};
const ROBOT = Object.fromEntries(Object.entries(LEGS).map(([k, legs]) => [k, sprite([...HEAD, ...legs])]));
const ROBOT_CRASH = sprite([...HEAD.map((r) => r.replace(/E/g, 'x')), ...LEGS.stand]);
const ROBOT_H = ROBOT.run1.length;     // 15
const RUN_CYCLE = ['run1', 'run2', 'run3', 'run2'];

const OBSTACLES = {
  chip: sprite([
    '.#.#.#.#.',
    '#########',
    '#.......#',
    '#.##.##.#',
    '#.......#',
    '#########',
    '.#.#.#.#.',
  ]),
  pillar: sprite([
    '#####', '#.#.#', '#####', '.###.',
    '#####', '#...#', '#####', '.###.',
    '#####', '#.#.#', '#####', '.###.',
    '#####', '#...#', '#####', '#####',
  ]),
  double: sprite([
    '.#.#.#.#....#.#.#.#.',
    '########....########',
    '#......#....#......#',
    '#.##.#.#....#.#.##.#',
    '#......#....#......#',
    '########....########',
    '.#.#.#.#....#.#.#.#.',
  ]),
  barrier: sprite([
    '################',
    '#..##..##..##..#',
    '################',
    '.#............#.',
    '.#............#.',
  ]),
};
const TYPES = Object.keys(OBSTACLES);
const CLOUD = sprite([
  '....####.....',
  '..##....##...',
  '.#........##.',
  '#############',
]);

function hashNoise(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class PixelRunner {
  constructor({ onCrash } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = SIZE;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.ctx.imageSmoothingEnabled = false;
    this.onCrash = onCrash || (() => {});
    this.obstacles = Array.from({ length: 5 }, () => ({ active: false, type: 'chip', x: 0 }));
    this.clouds = Array.from({ length: 3 }, (_, i) => ({ x: 24 + i * 58, y: 30 + (i % 2) * 9 }));
    try {
      this.hi = Number.parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0;
    } catch {
      this.hi = 0;
    }
    this.dim = 1;
    this.reset();
  }

  reset() {
    this.state = 'idle';          // idle | running | over
    this.speed = START_SPEED;
    this.elapsed = 0;
    this.distance = 0;
    this.y = 0;                   // height above the ground, px
    this.vy = 0;
    this.grounded = true;
    this.anim = 0;
    this.groundOffset = 0;
    this.nextGap = 70;
    this.obstacles.forEach((o) => { o.active = false; });
    this.draw();
  }

  get score() {
    return Math.floor(this.distance * SCORE_PER_PX);
  }

  start() {
    this.reset();
    this.state = 'running';
  }

  // No double jump: a jump only starts from the ground.
  jump() {
    if (this.state !== 'running' || !this.grounded) return false;
    this.vy = JUMP_VELOCITY;
    this.grounded = false;
    return true;
  }

  update(dt) {
    dt = Math.min(dt, 1 / 20);
    if (this.state === 'running') {
      this.elapsed += dt;
      this.speed = Math.min(MAX_SPEED, START_SPEED + this.elapsed * ACCEL);
      const move = this.speed * dt;
      this.distance += move;
      this.groundOffset += move;
      this.anim += dt * (8 + this.speed * 0.05);

      if (!this.grounded) {
        this.vy -= GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) {          // land exactly on the ground line
          this.y = 0;
          this.vy = 0;
          this.grounded = true;
        }
      }

      for (const o of this.obstacles) {
        if (!o.active) continue;
        o.x -= move;
        if (o.x + OBSTACLES[o.type][0].length < -2) o.active = false;
      }
      for (const c of this.clouds) {
        c.x -= move * 0.25;
        if (c.x < -16) {
          c.x = SIZE + Math.random() * 40;
          c.y = 28 + Math.random() * 14;
        }
      }
      this.spawn(move);
      if (this.collides()) this.crash();
    }
    this.draw();
  }

  // Controlled randomness: the gap always lets the robot land and jump again.
  spawn(move) {
    this.nextGap -= move;
    if (this.nextGap > 0) return;
    const o = this.obstacles.find((k) => !k.active);
    if (!o) return;
    const unlocked = this.elapsed > 18 ? 4 : this.elapsed > 8 ? 3 : 2;
    o.type = TYPES[Math.floor(Math.random() * unlocked)];
    o.x = SIZE + 4;
    o.active = true;
    const width = OBSTACLES[o.type][0].length;
    const minGap = this.speed * AIR_TIME + width + 22;
    this.nextGap = minGap + Math.random() * (40 + this.speed * 0.5);
  }

  robotBox() {
    const top = GROUND_Y - ROBOT_H - Math.round(this.y);
    return { x0: ROBOT_X + 3, x1: ROBOT_X + 10, y0: top + 2, y1: top + ROBOT_H };
  }

  collides() {
    const r = this.robotBox();
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const s = OBSTACLES[o.type];
      const x0 = Math.round(o.x) + 1;
      const x1 = Math.round(o.x) + s[0].length - 1;
      const y0 = GROUND_Y - s.length + 1;
      if (r.x1 > x0 && r.x0 < x1 && r.y1 > y0) return true;
    }
    return false;
  }

  crash() {
    this.state = 'over';
    if (this.score > this.hi) {
      this.hi = this.score;
      try {
        localStorage.setItem(HI_KEY, String(this.hi));
      } catch {
        // Storage blocked: the record lasts for this visit.
      }
    }
    this.draw();
    this.onCrash(this.score);
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------
  blit(rows, x, y, colors) {
    const g = this.ctx;
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c];
        if (ch === '.') continue;
        g.fillStyle = colors[ch] || C_MAIN;
        g.fillRect(Math.round(x) + c, Math.round(y) + r, 1, 1);
      }
    }
  }

  text(str, x, y, color = C_MAIN) {
    const g = this.ctx;
    g.fillStyle = color;
    Array.from(str).forEach((ch, i) => {
      const rows = glyphRows(ch);
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 5; c += 1) {
          if (rows[r][c] === '#') g.fillRect(x + i * 6 + c, y + r, 1, 1);
        }
      }
    });
  }

  draw() {
    const g = this.ctx;
    g.clearRect(0, 0, SIZE, SIZE);
    g.globalAlpha = this.dim;

    // HUD: HI 00100 00036
    const hi = `HI ${String(this.hi).padStart(5, '0')}`;
    const cur = String(this.score).padStart(5, '0');
    const hudX = HUD_RIGHT - ((hi.length + 1 + cur.length) * 6 - 1);
    this.text(hi, hudX, HUD_Y, C_DIM);
    this.text(cur, hudX + (hi.length + 1) * 6, HUD_Y, C_MAIN);

    for (const c of this.clouds) this.blit(CLOUD, c.x, c.y, { '#': C_DIM });

    // Ground line with small irregular bumps and pebbles that scroll.
    g.fillStyle = C_MAIN;
    g.fillRect(0, GROUND_Y, SIZE, 1);
    const off = Math.floor(this.groundOffset);
    for (let x = 0; x < SIZE; x += 1) {
      const n = hashNoise(x + off);
      if (n > 0.94) {
        g.fillRect(x, GROUND_Y - 1, 1, 1);
      } else if (n < 0.05) {
        g.fillRect(x, GROUND_Y + 2, 2, 1);
      } else if (n > 0.87) {
        g.fillStyle = C_DIM;
        g.fillRect(x, GROUND_Y + 4, 1, 1);
        g.fillStyle = C_MAIN;
      }
    }

    for (const o of this.obstacles) {
      if (!o.active) continue;
      const s = OBSTACLES[o.type];
      this.blit(s, o.x, GROUND_Y - s.length, { '#': C_MAIN });
    }

    let frame;
    if (this.state === 'over') frame = ROBOT_CRASH;
    else if (this.state === 'idle') frame = ROBOT.stand;
    else if (!this.grounded) frame = ROBOT.jump;
    else frame = ROBOT[RUN_CYCLE[Math.floor(this.anim) % RUN_CYCLE.length]];
    const top = GROUND_Y - ROBOT_H - Math.round(this.y) + (this.state === 'over' ? 1 : 0);
    this.blit(frame, ROBOT_X, top, { '#': C_MAIN, h: '#8a8a8a', E: C_EYE, x: '#000000' });
    g.globalAlpha = 1;
  }
}
