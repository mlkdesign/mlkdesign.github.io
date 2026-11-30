// MLK.STUDIO TV — dot-matrix CRT display.
// Everything on the screen is built from individual glowing dots on a 2D canvas that the
// TV uses as a CanvasTexture. During the first power-on the title is a particle matrix that
// rebuilds itself; after that (instant = true) every text change is immediate. The pixel game
// canvas is drawn underneath without smoothing. The canvas is redrawn only when something
// changed; scanlines, curvature and flicker live in the screen shader.

const G = (rows) => rows.split(' ');

// 5 x 7 dot font: Latin, digits, punctuation and Ukrainian Cyrillic.
const FONT = {
  A: G('.###. #...# #...# ##### #...# #...# #...#'),
  B: G('####. #...# #...# ####. #...# #...# ####.'),
  C: G('.###. #...# #.... #.... #.... #...# .###.'),
  D: G('####. #...# #...# #...# #...# #...# ####.'),
  E: G('##### #.... #.... ####. #.... #.... #####'),
  F: G('##### #.... #.... ####. #.... #.... #....'),
  G: G('.###. #...# #.... #.### #...# #...# .####'),
  H: G('#...# #...# #...# ##### #...# #...# #...#'),
  I: G('.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.'),
  J: G('..### ...#. ...#. ...#. ...#. #..#. .##..'),
  K: G('#...# #..#. #.#.. ##... #.#.. #..#. #...#'),
  L: G('#.... #.... #.... #.... #.... #.... #####'),
  M: G('#...# ##.## #.#.# #.#.# #...# #...# #...#'),
  N: G('#...# #...# ##..# #.#.# #..## #...# #...#'),
  O: G('.###. #...# #...# #...# #...# #...# .###.'),
  P: G('####. #...# #...# ####. #.... #.... #....'),
  Q: G('.###. #...# #...# #...# #.#.# #..#. .##.#'),
  R: G('####. #...# #...# ####. #.#.. #..#. #...#'),
  S: G('.###. #...# #.... .###. ....# #...# .###.'),
  T: G('##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..'),
  U: G('#...# #...# #...# #...# #...# #...# .###.'),
  V: G('#...# #...# #...# #...# #...# .#.#. ..#..'),
  W: G('#...# #...# #...# #.#.# #.#.# #.#.# .#.#.'),
  X: G('#...# #...# .#.#. ..#.. .#.#. #...# #...#'),
  Y: G('#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..'),
  Z: G('##### ....# ...#. ..#.. .#... #.... #####'),
  0: G('.###. #...# #..## #.#.# ##..# #...# .###.'),
  1: G('..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.'),
  2: G('.###. #...# ....# ...#. ..#.. .#... #####'),
  3: G('####. ....# ....# .###. ....# ....# ####.'),
  4: G('...#. ..##. .#.#. #..#. ##### ...#. ...#.'),
  5: G('##### #.... ####. ....# ....# #...# .###.'),
  6: G('..##. .#... #.... ####. #...# #...# .###.'),
  7: G('##### ....# ...#. ..#.. .#... .#... .#...'),
  8: G('.###. #...# #...# .###. #...# #...# .###.'),
  9: G('.###. #...# #...# .#### ....# ...#. .##..'),
  '.': G('..... ..... ..... ..... ..... .##.. .##..'),
  ',': G('..... ..... ..... ..... .##.. ..#.. .#...'),
  ':': G('..... .##.. .##.. ..... .##.. .##.. .....'),
  '!': G('..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..'),
  '?': G('.###. #...# ....# ...#. ..#.. ..... ..#..'),
  "'": G('..#.. ..#.. .#... ..... ..... ..... .....'),
  '-': G('..... ..... ..... .###. ..... ..... .....'),
  '/': G('....# ....# ...#. ..#.. .#... #.... #....'),
  '&': G('.##.. #..#. #.#.. .#... #.#.# #..#. .##.#'),
  '>': G('.#... ..#.. ...#. ....# ...#. ..#.. .#...'),
  '<': G('...#. ..#.. .#... #.... .#... ..#.. ...#.'),
  '+': G('..... ..#.. ..#.. ##### ..#.. ..#.. .....'),
  '_': G('..... ..... ..... ..... ..... ..... #####'),
  '%': G('##..# ##..# ...#. ..#.. .#... #..## #..##'),
  '(': G('...#. ..#.. .#... .#... .#... ..#.. ...#.'),
  ')': G('.#... ..#.. ...#. ...#. ...#. ..#.. .#...'),
  '#': G('.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.'),
  ' ': G('..... ..... ..... ..... ..... ..... .....'),
  // Cyrillic letters that differ from Latin shapes
  Б: G('##### #.... #.... ####. #...# #...# ####.'),
  Г: G('##### #.... #.... #.... #.... #.... #....'),
  Ґ: G('....# ##### #.... #.... #.... #.... #....'),
  Д: G('.###. .#.#. .#.#. .#.#. .#.#. ##### #...#'),
  Є: G('.###. #...# #.... ###.. #.... #...# .###.'),
  Ж: G('#.#.# #.#.# .###. ..#.. .###. #.#.# #.#.#'),
  З: G('.###. #...# ....# ..##. ....# #...# .###.'),
  И: G('#...# #...# #..## #.#.# ##..# #...# #...#'),
  Й: G('.#.#. #...# #..## #.#.# ##..# #...# #...#'),
  Ї: G('.#.#. ..... .###. ..#.. ..#.. ..#.. .###.'),
  Л: G('..### .#..# .#..# .#..# .#..# .#..# #...#'),
  П: G('##### #...# #...# #...# #...# #...# #...#'),
  У: G('#...# #...# #...# .#### ....# #...# .###.'),
  Ф: G('..#.. .###. #.#.# #.#.# #.#.# .###. ..#..'),
  Ц: G('#..#. #..#. #..#. #..#. #..#. ##### ....#'),
  Ч: G('#...# #...# #...# .#### ....# ....# ....#'),
  Ш: G('#.#.# #.#.# #.#.# #.#.# #.#.# #.#.# #####'),
  Щ: G('#.#.# #.#.# #.#.# #.#.# #.#.# ##### ....#'),
  Ь: G('#.... #.... #.... ####. #...# #...# ####.'),
  Ю: G('#..#. #.#.# #.#.# ###.# #.#.# #.#.# #..#.'),
  Я: G('.#### #...# #...# .#### ..#.# .#..# #...#'),
};
const ALIAS = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I', '’': "'", '‘': "'", '—': '-', '–': '-' };

const glyph = (ch) => FONT[ch] || FONT[ALIAS[ch]] || FONT['?'];
export const glyphRows = (ch) => glyph(normalizeText(ch));

export const normalizeText = (text) => String(text).toLocaleUpperCase('uk-UA');

// Dot centres for one line of text. Returns { dots, width } in canvas px.
export function lineDots(text, cell, x, y, align = 'center') {
  const chars = Array.from(normalizeText(text));
  const width = Math.max(0, chars.length * 6 - 1) * cell;
  let left = x;
  if (align === 'center') left = x - width / 2;
  else if (align === 'right') left = x - width;
  const dots = [];
  chars.forEach((ch, index) => {
    const rows = glyph(ch);
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (rows[r][c] === '#') {
          dots.push({ x: left + (index * 6 + c + 0.5) * cell, y: y + (r + 0.5) * cell });
        }
      }
    }
  });
  return { dots, width, height: 7 * cell, left, top: y };
}

// Splits text into 1..3 lines and picks the largest dot size that fits the box.
export function fitTitle(text, box, maxCell) {
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  let best = null;
  const tryLines = (lines) => {
    const longest = Math.max(...lines.map((l) => Array.from(l).length));
    const cell = Math.min(maxCell, box.w / (longest * 6 - 1), box.h / (lines.length * 7 + (lines.length - 1) * 2.6));
    if (!best || cell > best.cell + 0.01) best = { lines, cell };
  };
  tryLines([words.join(' ')]);
  for (let i = 1; i < words.length; i += 1) tryLines([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  for (let i = 1; i < words.length; i += 1) {
    for (let j = i + 1; j < words.length; j += 1) {
      tryLines([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
    }
  }
  const { lines, cell } = best;
  const gap = 2.6 * cell;
  const total = lines.length * 7 * cell + (lines.length - 1) * gap;
  let y = box.cy - total / 2;
  const dots = [];
  lines.forEach((line) => {
    dots.push(...lineDots(line, cell, box.cx, y, 'center').dots);
    y += 7 * cell + gap;
  });
  return { dots, cell, lines, top: box.cy - total / 2, height: total };
}

// Stable pseudo-random value per dot position: the slight brightness unevenness of old LEDs.
const hash = (x, y) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function makeDotSprite(size, core, glow) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, core);
  grd.addColorStop(0.32, core);
  grd.addColorStop(0.5, glow);
  grd.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

export class TVScreen {
  constructor({ size = 1024, reducedMotion = false } = {}) {
    this.size = size;
    this.reducedMotion = reducedMotion;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.sprite = makeDotSprite(64, 'rgba(255,236,200,1)', 'rgba(255,170,80,0.45)');
    this.spriteDim = makeDotSprite(64, 'rgba(255,214,160,1)', 'rgba(255,150,60,0.35)');
    this.small = size / 172;            // small text dot pitch
    this.particles = [];
    this.layers = new Map();            // key -> { dots, reveal, dir, alpha, rect }
    this.noise = null;                  // boot noise state
    this.regions = [];                  // clickable areas in canvas px
    this.hover = null;
    this.dirty = true;
    this.time = 0;
    this.mode = 'idle';
    this.instant = false;               // true after the boot: text changes without animation
    this.game = null;                   // pixel game canvas drawn under the text
    this.gameAlpha = 1;
  }

  setGame(canvas, alpha = 1) {
    this.game = canvas;
    this.gameAlpha = alpha;
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Title particles: the same dot matrix rearranges into new text.
  // -------------------------------------------------------------------------
  setTitle(text, { box, maxCell, duration = 0.55, instant = false } = {}) {
    const S = this.size;
    const b = box || { cx: S * 0.5, cy: S * 0.47, w: S * 0.76, h: S * 0.34 };
    const fit = text ? fitTitle(text, b, maxCell || S / 34) : { dots: [], cell: S / 34 };
    this.titleCell = fit.cell;
    this.titleRect = text ? { x: b.cx - b.w / 2, y: fit.top, w: b.w, h: fit.height } : null;
    this.morphTo(fit.dots, fit.cell * 0.46, instant || this.instant || this.reducedMotion ? 0 : duration);
  }

  morphTo(targets, radius, duration) {
    const alive = this.particles.filter((p) => p.ta > 0);
    const sortKey = (p) => p.x * 0.7 + p.y * 0.3;
    alive.sort((a, b) => sortKey(a) - sortKey(b));
    const sorted = targets.slice().sort((a, b) => sortKey(a) - sortKey(b));
    const next = [];
    const used = new Set();
    const S = this.size;
    sorted.forEach((t, i) => {
      let p;
      if (alive.length) {
        p = alive[Math.min(alive.length - 1, Math.floor((i / sorted.length) * alive.length))];
        used.add(p);
      } else {
        p = { x: S * (0.2 + Math.random() * 0.6), y: S * (0.3 + Math.random() * 0.35), r: radius * 0.3, a: 0 };
      }
      next.push(this.retarget(p, t.x, t.y, radius, 1, duration));
    });
    alive.forEach((p) => {
      if (!used.has(p) && duration) {
        next.push(this.retarget(p, p.x + (Math.random() - 0.5) * 30, p.y + (Math.random() - 0.5) * 30, p.r * 0.4, 0, duration * 0.7));
      }
    });
    this.particles = next;
    this.dirty = true;
  }

  retarget(p, tx, ty, tr, ta, duration) {
    if (!duration) {
      // Instant: the dot is simply where the new text needs it.
      return { x: tx, y: ty, r: tr, a: ta, sx: tx, sy: ty, sr: tr, sa: ta, tx, ty, tr, ta, t: 1, d: 1, b: 0.82 + hash(tx, ty) * 0.18 };
    }
    return {
      x: p.x, y: p.y, r: p.r, a: p.a,
      sx: p.x, sy: p.y, sr: p.r, sa: p.a,
      tx, ty, tr, ta,
      t: duration ? -Math.random() * 0.22 : 1,
      d: Math.max(0.001, duration),
      b: 0.82 + hash(tx, ty) * 0.18,
      claimed: false,
    };
  }

  // -------------------------------------------------------------------------
  // Static text layers revealed dot by dot.
  // -------------------------------------------------------------------------
  setLayer(key, dots, { radius, rect = null, action = null, alpha = 1, instant: forced = false } = {}) {
    const instant = forced || this.instant;
    const prev = this.layers.get(key);
    const signature = dots.map((d) => `${d.x | 0},${d.y | 0}`).join(';');
    if (prev && prev.signature === signature && prev.dir >= 0) {
      prev.rect = rect;
      prev.action = action;
      prev.alpha = alpha;
      return;
    }
    if (prev && !instant) {
      // The old text dissolves while the new one appears dot by dot.
      prev.dir = -1;
      this.layers.set(`${key}~${Math.random()}`, prev);
    }
    const r = radius || this.small * 0.44;
    this.layers.set(key, {
      dots: dots.map((d) => ({ ...d, k: hash(d.y, d.x), b: 0.8 + hash(d.x, d.y) * 0.2 })),
      reveal: instant || this.reducedMotion ? 1 : 0,
      dir: 1,
      radius: r,
      rect,
      action,
      alpha,
      signature,
    });
    this.dirty = true;
  }

  clearLayer(key) {
    const layer = this.layers.get(key);
    if (layer && this.instant) this.layers.delete(key);
    else if (layer) layer.dir = -1;
    this.dirty = true;
  }

  clearLayers(except = []) {
    for (const key of Array.from(this.layers.keys())) {
      if (!except.includes(key)) this.clearLayer(key);
    }
    this.dirty = true;
  }

  text(key, value, x, y, { align = 'center', scale = 1, action = null, alpha = 1, underline = false, instant = false } = {}) {
    if (!value) {
      this.clearLayer(key);
      return null;
    }
    const cell = this.small * scale;
    const line = lineDots(value, cell, x, y, align);
    const dots = line.dots.slice();
    if (underline) {
      for (let px = line.left; px <= line.left + line.width; px += cell) {
        dots.push({ x: px + cell / 2, y: y + 9 * cell });
      }
    }
    const rect = { x: line.left - cell * 2, y: y - cell * 2, w: line.width + cell * 4, h: line.height + cell * (underline ? 6 : 4) };
    this.setLayer(key, dots, { radius: cell * 0.44, rect, action, alpha, instant });
    return rect;
  }

  corners(on, rect) {
    if (!on) {
      this.clearLayer('corners');
      return;
    }
    const S = this.size;
    const r = rect || { x: S * 0.13, y: S * 0.235, w: S * 0.74, h: S * 0.475 };
    const c = this.small * 0.9;
    const len = 9;
    const dots = [];
    const corner = (x, y, dx, dy) => {
      for (let i = 0; i < len; i += 1) dots.push({ x: x + dx * i * c, y });
      for (let i = 1; i < len; i += 1) dots.push({ x, y: y + dy * i * c });
    };
    corner(r.x, r.y, 1, 1);
    corner(r.x + r.w, r.y, -1, 1);
    corner(r.x, r.y + r.h, 1, -1);
    corner(r.x + r.w, r.y + r.h, -1, -1);
    this.setLayer('corners', dots, { radius: c * 0.34, alpha: 0.75 });
  }

  // -------------------------------------------------------------------------
  // Boot: random amber pixels, scan rows and character fragments.
  // -------------------------------------------------------------------------
  startNoise(duration = 0.6) {
    this.noise = { t: 0, d: duration };
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Frame update. Returns true when the canvas changed.
  // -------------------------------------------------------------------------
  update(dt) {
    this.time += dt;
    let animating = false;

    for (const p of this.particles) {
      if (p.t < 1) {
        p.t = Math.min(1, p.t + dt / p.d);
        const k = easeInOut(Math.max(0, p.t));
        p.x = p.sx + (p.tx - p.sx) * k;
        p.y = p.sy + (p.ty - p.sy) * k;
        p.r = p.sr + (p.tr - p.sr) * k;
        p.a = p.sa + (p.ta - p.sa) * k;
        animating = true;
      }
    }
    if (!animating && this.particles.some((p) => p.ta === 0)) {
      this.particles = this.particles.filter((p) => p.ta > 0);
    }

    for (const [key, layer] of this.layers) {
      if (layer.dir > 0 && layer.reveal < 1) {
        layer.reveal = Math.min(1, layer.reveal + dt / 0.32);
        animating = true;
      } else if (layer.dir < 0) {
        layer.reveal -= dt / 0.2;
        animating = true;
        if (layer.reveal <= 0) this.layers.delete(key);
      }
    }

    if (this.noise) {
      this.noise.t += dt;
      animating = true;
      if (this.noise.t >= this.noise.d) this.noise = null;
    }

    if (this.pulse) {
      this.pulse.t += dt;
      animating = true;
      if (this.pulse.t > this.pulse.d) this.pulse = null;
    }

    if (animating || this.dirty) {
      this.draw();
      this.dirty = false;
      return true;
    }
    return false;
  }

  draw() {
    const { ctx, size: S } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = 'lighter';

    if (this.game) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = this.gameAlpha;
      ctx.drawImage(this.game, 0, 0, S, S);
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'lighter';
    }
    if (this.noise) this.drawNoise();

    const pulseScale = this.pulse ? 1 + 0.18 * Math.max(0, 1 - this.pulse.t / this.pulse.d) ** 2 : 1;
    const pcx = S / 2;
    const pcy = this.titleRect ? this.titleRect.y + this.titleRect.h / 2 : S / 2;
    for (const p of this.particles) {
      if (p.a <= 0.01) continue;
      const x = pulseScale === 1 ? p.x : pcx + (p.x - pcx) * pulseScale;
      const y = pulseScale === 1 ? p.y : pcy + (p.y - pcy) * pulseScale;
      this.dot(x, y, p.r * pulseScale, p.a * p.b, this.sprite);
    }

    for (const layer of this.layers.values()) {
      const hovered = this.hover && layer.action && this.hover === layer.action;
      const alpha = Math.min(1, layer.alpha * (hovered ? 1.25 : 1));
      for (const d of layer.dots) {
        if (d.k > layer.reveal) continue;
        this.dot(d.x, d.y, layer.radius * (hovered ? 1.08 : 1), alpha * d.b, hovered ? this.sprite : this.spriteDim);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  dot(x, y, r, a, sprite) {
    const s = r * 3.1;
    this.ctx.globalAlpha = a;
    this.ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  }

  drawNoise() {
    const { size: S } = this;
    const n = this.noise;
    const k = n.t / n.d;
    const cell = this.small * 1.4;
    const count = Math.floor(160 * Math.sin(Math.min(1, k) * Math.PI) + 20);
    for (let i = 0; i < count; i += 1) {
      const x = Math.floor(Math.random() * (S / cell)) * cell + cell / 2;
      const y = Math.floor(Math.random() * (S / cell)) * cell + cell / 2;
      this.dot(x, y, cell * 0.42, 0.25 + Math.random() * 0.6, this.spriteDim);
    }
    // Horizontal sync lines rolling down and short character fragments.
    const rows = 3;
    for (let r = 0; r < rows; r += 1) {
      const y = ((k * 1.7 + r / rows) % 1) * S;
      const yy = Math.floor(y / cell) * cell + cell / 2;
      const start = Math.random() * S * 0.4;
      const len = S * (0.25 + Math.random() * 0.5);
      for (let x = start; x < start + len; x += cell) this.dot(x, yy, cell * 0.38, 0.45, this.spriteDim);
    }
    if (k > 0.35) {
      const frag = 'MLK#/:01ABCDEFЖЯ'[Math.floor(Math.random() * 16)];
      const line = lineDots(frag + frag, this.small * 1.6, Math.random() * S * 0.7 + S * 0.15, Math.random() * S * 0.7 + S * 0.15, 'center');
      for (const d of line.dots) if (Math.random() > 0.35) this.dot(d.x, d.y, this.small * 0.7, 0.55, this.spriteDim);
    }
  }

  popTitle(duration = 0.35) {
    if (this.reducedMotion) return;
    this.pulse = { t: 0, d: duration };
  }

  // -------------------------------------------------------------------------
  // Hit testing in canvas px (the caller maps UV through the same curvature).
  // -------------------------------------------------------------------------
  hitTest(x, y) {
    for (const layer of this.layers.values()) {
      if (!layer.action || !layer.rect || layer.dir < 0) continue;
      const r = layer.rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return layer.action;
    }
    return null;
  }

  setHover(action) {
    if (this.hover === action) return;
    this.hover = action;
    this.dirty = true;
  }
}
