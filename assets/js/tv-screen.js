// MLK.STUDIO TV — CRT dot-matrix display.
// A single GRID x GRID lattice of equal dots drives everything on the screen: case titles,
// header, counter, corner marks, the boot sequence and the pixel game. The canvas is the
// TV's CanvasTexture; scanlines, curvature and flicker are added by the screen shader.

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

export const normalizeText = (text) => String(text).toLocaleUpperCase('uk-UA');
export const glyphRows = (ch) => glyph(normalizeText(ch));

// One fixed dot matrix for the whole display: every element (text, corner marks, counter,
// game) lights cells of the same GRID x GRID lattice. Every dot has the same radius and sits
// on a cell centre; heavier type lights more neighbouring cells, never bigger dots.
export const GRID = 160;

const hash = (x, y) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// Text -> list of lit cells. s = matrix scale (one font pixel spans s cells),
// t = stroke thickness in cells. Strokes between neighbouring font pixels are bridged, so
// scaled letters stay continuous lines of dots instead of separate blocks.
export function textCells(text, x, y, { s = 1, t = 1, align = 'left' } = {}) {
  const chars = Array.from(normalizeText(text));
  const width = chars.length ? chars.length * 6 * s - s : 0;
  let left = x;
  if (align === 'center') left = Math.round(x - width / 2);
  else if (align === 'right') left = x - width;
  const set = new Set();
  const put = (cx, cy) => {
    for (let dy = 0; dy < t; dy += 1) {
      for (let dx = 0; dx < t; dx += 1) set.add((cy + dy) * 4096 + (cx + dx));
    }
  };
  chars.forEach((ch, index) => {
    const rows = glyph(ch);
    const on = (r, c) => r >= 0 && r < 7 && c >= 0 && c < 5 && rows[r][c] === '#';
    const ox = left + index * 6 * s;
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (!on(r, c)) continue;
        const bx = ox + c * s;
        const by = y + r * s;
        put(bx, by);
        for (let k = 1; k < s; k += 1) {
          if (on(r, c + 1)) put(bx + k, by);
          if (on(r + 1, c)) put(bx, by + k);
          if (on(r + 1, c + 1) && !on(r, c + 1) && !on(r + 1, c)) put(bx + k, by + k);
          if (on(r + 1, c - 1) && !on(r, c - 1) && !on(r + 1, c)) put(bx - k, by + k);
        }
      }
    }
  });
  const cells = Array.from(set, (key) => [key % 4096, Math.floor(key / 4096)]);
  return { cells, left, top: y, width, height: 7 * s + (t - 1) };
}

// Largest matrix scale (and 1-3 line split) that fits the box, in cells.
export function fitTitle(text, box, maxS = 3) {
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  const splits = [[words.join(' ')]];
  for (let i = 1; i < words.length; i += 1) splits.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  for (let i = 1; i < words.length; i += 1) {
    for (let j = i + 1; j < words.length; j += 1) {
      splits.push([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
    }
  }
  for (let s = maxS; s >= 1; s -= 1) {
    const t = s >= 3 ? 2 : 1;
    let best = null;
    for (const lines of splits) {
      const longest = Math.max(...lines.map((l) => Array.from(l).length));
      const w = longest * 6 * s - s;
      const h = lines.length * 7 * s + (lines.length - 1) * 3 * s;
      if (w <= box.w && h <= box.h && (!best || lines.length < best.lines.length)) best = { lines, h };
    }
    if (best) {
      const cells = [];
      let y = Math.round(box.y + (box.h - best.h) / 2);
      best.lines.forEach((line) => {
        cells.push(...textCells(line, Math.round(box.x + box.w / 2), y, { s, t, align: 'center' }).cells);
        y += 10 * s;
      });
      return { cells, s, rect: { x: box.x, y: Math.round(box.y + (box.h - best.h) / 2), w: box.w, h: best.h } };
    }
  }
  return { cells: [], s: 1, rect: null };
}

export class TVScreen {
  constructor({ size = 960, reducedMotion = false } = {}) {
    this.size = size;
    this.cell = size / GRID;
    this.reducedMotion = reducedMotion;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.sprite = this.makeSprite();
    this.layers = new Map();      // key -> { cells, bright, action, rect, phase }
    this.lit = new Float32Array(GRID * GRID);
    this.game = null;
    this.gameAlpha = 1;
    this.gameCtx = null;
    this.hover = null;
    this.dirty = true;
    this.boot = null;
    this.titleRect = null;
  }

  // One dot: crisp round core + thin glow. Same sprite, same size, for every lit cell.
  makeSprite() {
    const px = Math.ceil(this.cell * 2);
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    const r = px / 2;
    const glow = g.createRadialGradient(r, r, 0, r, r, r);
    glow.addColorStop(0, 'rgba(255, 196, 120, 0.55)');
    glow.addColorStop(0.45, 'rgba(255, 150, 60, 0.16)');
    glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, px, px);
    g.fillStyle = 'rgb(255, 228, 182)';
    g.beginPath();
    g.arc(r, r, this.cell * 0.36, 0, Math.PI * 2);
    g.fill();
    this.spriteSize = px;
    return c;
  }

  // ---- layers -------------------------------------------------------------
  setCells(key, cells, { bright = 1, action = null, rect = null, phase = 'main' } = {}) {
    this.layers.set(key, {
      cells,
      bright,
      action,
      rect,
      phase,
      thr: cells.map(([x, y]) => hash(x + 0.3, y + 0.7)),
    });
    this.dirty = true;
  }

  text(key, value, x, y, { align = 'left', s = 1, t = 1, bright = 1, action = null, underline = false, phase = 'main' } = {}) {
    if (!value) {
      this.clearLayer(key);
      return null;
    }
    const line = textCells(value, x, y, { s, t, align });
    const cells = line.cells.slice();
    if (underline) {
      for (let cx = line.left; cx < line.left + line.width; cx += 1) cells.push([cx, y + 7 * s + 2]);
    }
    const rect = { x: line.left - 2, y: y - 2, w: line.width + 4, h: 7 * s + (underline ? 6 : 4) };
    this.setCells(key, cells, { bright, action, rect, phase });
    return rect;
  }

  title(key, value, box, { maxS = 3, bright = 1, action = null } = {}) {
    if (!value) {
      this.clearLayer(key);
      this.titleRect = null;
      return;
    }
    const fit = fitTitle(value, box, maxS);
    this.titleRect = fit.rect;
    this.setCells(key, fit.cells, { bright, action, rect: fit.rect });
  }

  corners(key, rect, len = 7) {
    const cells = [];
    const { x0, y0, x1, y1 } = rect;
    for (let i = 0; i < len; i += 1) {
      cells.push([x0 + i, y0], [x1 - i, y0], [x0 + i, y1], [x1 - i, y1]);
      if (i) cells.push([x0, y0 + i], [x1, y0 + i], [x0, y1 - i], [x1, y1 - i]);
    }
    this.setCells(key, cells, { bright: 0.7 });
  }

  clearLayer(key) {
    if (this.layers.delete(key)) this.dirty = true;
  }

  // ---- swipe between cases: whole-cell steps, clipped to the interface band ----
  beginSwipe(keys, dir, band = { x0: 14, x1: 146 }) {
    const out = [];
    keys.forEach((key) => {
      const layer = this.layers.get(key);
      if (layer) out.push(layer);
    });
    this.swipe = { keys, dir: dir >= 0 ? 1 : -1, out, band, t: 0, d: this.reducedMotion ? 0.001 : 0.42 };
  }

  endSwipe() {
    const sw = this.swipe;
    if (!sw) return;
    sw.in = sw.keys.map((key) => this.layers.get(key)).filter(Boolean);
    sw.span = sw.band.x1 - sw.band.x0 + 8;
    this.applySwipe(0);
    this.dirty = true;
  }

  applySwipe(p) {
    const sw = this.swipe;
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    const shift = Math.round(e * sw.span) * sw.dir;
    sw.out.forEach((layer) => { layer.ox = -shift; });
    sw.in.forEach((layer) => { layer.ox = sw.dir * sw.span - shift; });
  }

  clearLayers(except = []) {
    for (const key of Array.from(this.layers.keys())) if (!except.includes(key)) this.layers.delete(key);
    this.dirty = true;
  }

  setGame(canvas, alpha = 1) {
    this.game = canvas;
    this.gameAlpha = alpha;
    this.gameCtx = canvas ? canvas.getContext('2d', { willReadFrequently: true }) : null;
    this.dirty = true;
  }

  // ---- first power-on: an amber terminal matrix waking up ------------------
  startBoot(duration = 1.5) {
    if (this.reducedMotion) return;
    this.boot = { t: 0, d: duration, noise: [], next: 0 };
    this.dirty = true;
  }

  get booting() {
    return Boolean(this.boot);
  }

  bootNoise(k) {
    // A fresh random field every ~55 ms: single dots, short runs and glyph fragments.
    const cells = [];
    const count = Math.floor(30 + 1300 * k);
    for (let i = 0; i < count; i += 1) {
      cells.push([Math.floor(Math.random() * GRID), Math.floor(Math.random() * GRID), 0.35 + Math.random() * 0.65]);
    }
    const runs = Math.floor(4 + 40 * k);
    for (let i = 0; i < runs; i += 1) {
      const x = Math.floor(Math.random() * GRID);
      const y = Math.floor(Math.random() * GRID);
      const len = 3 + Math.floor(Math.random() * 10);
      const vertical = Math.random() < 0.35;
      for (let j = 0; j < len; j += 1) cells.push([vertical ? x : x + j, vertical ? y + j : y, 0.8]);
    }
    const glyphs = Math.floor(2 + 26 * k);
    const pool = 'MLK0123456789ABCDEF#/:<>ЖЯ';
    for (let i = 0; i < glyphs; i += 1) {
      const ch = pool[Math.floor(Math.random() * pool.length)];
      const g = textCells(ch, Math.floor(Math.random() * (GRID - 8)), Math.floor(Math.random() * (GRID - 9)));
      g.cells.forEach(([x, y]) => cells.push([x, y, 0.9]));
    }
    return cells;
  }

  // ---- frame ---------------------------------------------------------------
  update(dt) {
    let changed = this.dirty;
    if (this.boot) {
      const b = this.boot;
      b.t += dt;
      b.next -= dt;
      const p = b.t / b.d;
      if (p >= 1) {
        this.boot = null;
      } else if (b.next <= 0) {
        // activity rises, peaks, then gives way to the interface
        const k = p < 0.1 ? 0 : p < 0.5 ? (p - 0.1) / 0.4 : Math.max(0, 1 - (p - 0.5) / 0.3);
        b.noise = k > 0 ? this.bootNoise(k) : [];
        b.next = 0.055;
      }
      changed = true;
    }
    if (this.swipe && this.swipe.in) {
      this.swipe.t += dt;
      const p = Math.min(1, this.swipe.t / this.swipe.d);
      this.applySwipe(p);
      if (p >= 1) {
        this.swipe.in.forEach((layer) => { layer.ox = 0; });
        this.swipe = null;
      }
      changed = true;
    }
    if (this.game) changed = changed || this.gameLive;
    if (!changed) return false;
    this.draw();
    this.dirty = false;
    return true;
  }

  draw() {
    const { ctx, size: S, cell } = this;
    const lit = this.lit;
    lit.fill(0);

    if (this.game && this.gameCtx) {
      const data = this.gameCtx.getImageData(0, 0, GRID, GRID).data;
      for (let i = 0, p = 0; i < lit.length; i += 1, p += 4) {
        const a = data[p + 3];
        if (a) lit[i] = (data[p] / 255) * (a / 255) * this.gameAlpha;
      }
    }

    // Boot phases: header appears from the noise first, then the rest of the interface.
    let headerReveal = 1;
    let mainReveal = 1;
    if (this.boot) {
      const p = this.boot.t / this.boot.d;
      headerReveal = Math.min(1, Math.max(0, (p - 0.45) / 0.25));
      mainReveal = Math.min(1, Math.max(0, (p - 0.66) / 0.3));
      for (const [x, y, v] of this.boot.noise) {
        if (x >= 0 && x < GRID && y >= 0 && y < GRID) lit[y * GRID + x] = Math.max(lit[y * GRID + x], v);
      }
    }

    // During a swipe the outgoing case name is drawn too; both are clipped to the UI band.
    const swipeOut = this.swipe?.in ? this.swipe.out : [];
    const band = this.swipe?.band;
    for (const layer of [...this.layers.values(), ...swipeOut]) {
      const reveal = layer.phase === 'header' ? headerReveal : mainReveal;
      if (reveal <= 0) continue;
      // Clickable text (VIEW PROJECT, LET'S WORK TOGETHER) rests dimmer and lights up fully on hover.
      const hovered = this.hover && layer.action === this.hover;
      const v = hovered ? 1 : layer.bright;
      const ox = layer.ox || 0;
      layer.cells.forEach(([cx, y], i) => {
        const x = cx + ox;
        if (ox && (x < band.x0 || x > band.x1)) return;
        if (layer.thr[i] > reveal || x < 0 || y < 0 || x >= GRID || y >= GRID) return;
        const idx = y * GRID + x;
        if (v > lit[idx]) lit[idx] = v;
      });
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = 'lighter';
    const half = this.spriteSize / 2;
    for (let y = 0; y < GRID; y += 1) {
      const row = y * GRID;
      for (let x = 0; x < GRID; x += 1) {
        const v = lit[row + x];
        if (v < 0.03) continue;
        // Brightness varies a little from dot to dot (old phosphor); the size never does.
        ctx.globalAlpha = Math.min(1, v * (0.86 + 0.14 * hash(x, y)));
        ctx.drawImage(this.sprite, (x + 0.5) * cell - half, (y + 0.5) * cell - half);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- hit testing (u, v in 0..1 after the screen curvature) ----------------
  hitTest(u, v) {
    const x = u * GRID;
    const y = v * GRID;
    for (const layer of this.layers.values()) {
      const r = layer.rect;
      if (!layer.action || !r) continue;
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
