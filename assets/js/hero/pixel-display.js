// MLK.STUDIO hero — colour pixel display of the monoblock.
// One low-resolution canvas (DW x DH pixels) is the monitor's texture, sampled with
// nearest-neighbour filtering, so every pixel of the art is a crisp square on the glass.
// The display shows one "view" at a time (a project card, the game, a message); a short
// pixel-block dissolve plays between views.

import { glyphRows, normalizeText } from '../tv-screen.js?v=20261201i';

export const DW = 192;
export const DH = 120;

// Per-project palettes, keyed by the lower-case project name from the portfolio.
const PALETTES = {
  scride: { bg: ['#0c1426', '#13203a', '#1b2d52'], accent: '#4fd1ff', accent2: '#2a6cff', title: '#eef6ff', ink: '#06101f' },
  'banana padel': { bg: ['#141508', '#1f220c', '#2c3112'], accent: '#ffd93b', accent2: '#b6e33b', title: '#fff6c8', ink: '#191500' },
  azerux: { bg: ['#0a0f26', '#111a3d', '#1b2a5e'], accent: '#5b8cff', accent2: '#a46bff', title: '#e3eaff', ink: '#060a1c' },
  pandawin: { bg: ['#140a26', '#1f1038', '#2c1850'], accent: '#3ee08f', accent2: '#ff4fa3', title: '#f6f0ff', ink: '#0b0616' },
  'mr.bone': { bg: ['#141316', '#1e1c1f', '#2b2826'], accent: '#ff6b3d', accent2: '#e9dcc4', title: '#f4ead8', ink: '#120c08' },
  'storm traffic': { bg: ['#0b1222', '#13213b', '#1f3558'], accent: '#ffe14f', accent2: '#7fb2ff', title: '#eef4ff', ink: '#0a0f1c' },
  'black ring': { bg: ['#0f0909', '#1a0f0f', '#2a1716'], accent: '#e0907f', accent2: '#ffd2c4', title: '#fbebe5', ink: '#140807' },
  serenity: { bg: ['#0b1412', '#13211d', '#1d332c'], accent: '#8fe0bb', accent2: '#e6c98f', title: '#effaf4', ink: '#07110d' },
  'kowalski & partners': { bg: ['#050d22', '#0b1a3a', '#122756'], accent: '#d6b25a', accent2: '#7fa3e0', title: '#f2f4f8', ink: '#050b1a' },
};
const DEFAULT_PALETTE = { bg: ['#120a08', '#1d110c', '#2b1810'], accent: '#ff7a1a', accent2: '#ffc27a', title: '#fff1e4', ink: '#140a04' };
export const paletteFor = (name) => PALETTES[String(name || '').toLowerCase()] || DEFAULT_PALETTE;

const hash = (x, y) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------------------
// Pixel text: the site's 5 x 7 matrix font, every font pixel an s x s block.
// ---------------------------------------------------------------------------
export function textWidth(str, s = 1) {
  const n = Array.from(normalizeText(str)).length;
  return n ? n * 6 * s - s : 0;
}

export function drawText(g, str, x, y, { s = 1, color = '#fff', align = 'left', shadow = null } = {}) {
  const chars = Array.from(normalizeText(str));
  const w = textWidth(str, s);
  let left = Math.round(x);
  if (align === 'center') left = Math.round(x - w / 2);
  else if (align === 'right') left = Math.round(x - w);
  const paint = (ox, oy, c) => {
    g.fillStyle = c;
    chars.forEach((ch, i) => {
      const rows = glyphRows(ch);
      for (let r = 0; r < 7; r += 1) {
        for (let k = 0; k < 5; k += 1) {
          if (rows[r][k] === '#') g.fillRect(left + i * 6 * s + k * s + ox, y + r * s + oy, s, s);
        }
      }
    });
  };
  if (shadow) paint(Math.max(1, Math.floor(s / 2)), Math.max(1, Math.floor(s / 2)), shadow);
  paint(0, 0, color);
  return { x: left, y, w, h: 7 * s };
}

// Largest scale (and 1-2 line split) at which a title fits the box.
export function fitText(str, box, maxS = 3) {
  const words = normalizeText(str).split(/\s+/).filter(Boolean);
  const splits = [[words.join(' ')]];
  for (let i = 1; i < words.length; i += 1) splits.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  for (let s = maxS; s >= 1; s -= 1) {
    for (const lines of splits) {
      const w = Math.max(...lines.map((l) => textWidth(l, s)));
      const h = lines.length * 7 * s + (lines.length - 1) * 3 * s;
      if (w <= box.w && h <= box.h) return { lines, s, h };
    }
  }
  return { lines: [words.join(' ')], s: 1, h: 7 };
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------
export class PixelDisplay {
  constructor({ reducedMotion = false } = {}) {
    this.reducedMotion = reducedMotion;
    this.canvas = document.createElement('canvas');
    this.canvas.width = DW;
    this.canvas.height = DH;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.prev = document.createElement('canvas');
    this.prev.width = DW;
    this.prev.height = DH;
    this.view = null;
    this.actions = [];
    this.hover = null;
    this.time = 0;
    this.dirty = true;
    this.trans = null;
    this.frameClock = 0;
  }

  setView(view, { transition = false } = {}) {
    if (transition && this.view && !this.reducedMotion) {
      const p = this.prev.getContext('2d');
      p.clearRect(0, 0, DW, DH);
      p.drawImage(this.canvas, 0, 0);
      this.trans = { t: 0, d: 0.2 };
    }
    this.view = view;
    this.dirty = true;
  }

  // Power-on: random coloured pixel noise that settles into the first view.
  boot(duration = 0.7) {
    if (this.reducedMotion) return;
    this.booting = { t: 0, d: duration };
    this.dirty = true;
  }

  update(dt) {
    this.time += dt;
    let changed = this.dirty;
    if (this.trans) {
      this.trans.t += dt;
      if (this.trans.t >= this.trans.d) this.trans = null;
      changed = true;
    }
    if (this.booting) {
      this.booting.t += dt;
      if (this.booting.t >= this.booting.d) this.booting = null;
      changed = true;
    }
    if (this.view?.live) changed = true;
    else if (this.view?.animated && !this.reducedMotion) {
      // Decorative twinkles step at ~8 fps: pixel art, not smooth motion.
      this.frameClock += dt;
      if (this.frameClock > 0.125) {
        this.frameClock = 0;
        changed = true;
      }
    }
    if (!changed) return false;
    this.draw();
    this.dirty = false;
    return true;
  }

  draw() {
    const g = this.ctx;
    this.actions = [];
    g.globalAlpha = 1;
    g.fillStyle = '#000';
    g.fillRect(0, 0, DW, DH);
    if (this.view) this.view.draw(this, g, this.time);
    if (this.trans) {
      // Pixel dissolve: 8 x 8 blocks of the old frame drop out in a fixed random order.
      const p = this.trans.t / this.trans.d;
      for (let by = 0; by < DH; by += 8) {
        for (let bx = 0; bx < DW; bx += 8) {
          if (hash(bx * 0.37, by * 0.71) > p) g.drawImage(this.prev, bx, by, 8, 8, bx, by, 8, 8);
        }
      }
    }
    if (this.booting) {
      const p = this.booting.t / this.booting.d;
      const cols = ['#ff7a1a', '#3cf0a0', '#5b8cff', '#ff4fa3', '#ffd93b', '#ffffff'];
      const n = Math.floor(900 * (1 - p));
      for (let i = 0; i < n; i += 1) {
        g.fillStyle = cols[i % cols.length];
        g.fillRect(Math.floor(Math.random() * DW / 2) * 2, Math.floor(Math.random() * DH / 2) * 2, 2, 2);
      }
      g.fillStyle = `rgba(0,0,0,${(1 - p) * 0.6})`;
      g.fillRect(0, 0, DW, DH);
    }
  }

  action(name, rect) {
    this.actions.push({ name, rect });
  }

  // u, v in 0..1 with v = 0 at the top of the glass.
  hitTest(u, v) {
    const x = u * DW;
    const y = v * DH;
    for (const { name, rect: r } of this.actions) {
      if (x >= r.x - 2 && x <= r.x + r.w + 2 && y >= r.y - 2 && y <= r.y + r.h + 2) return name;
    }
    return null;
  }

  setHover(action) {
    if (this.hover === action) return;
    this.hover = action;
    this.dirty = true;
  }
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------
function header(g, left, right, color, shadow) {
  drawText(g, left, 7, 6, { color, shadow });
  drawText(g, right, DW - 7, 6, { color, shadow, align: 'right' });
}

function paintBands(g, colors, y0, y1) {
  const n = colors.length;
  const h = (y1 - y0) / n;
  colors.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, Math.round(y0 + i * h), DW, Math.ceil(h) + 1);
  });
  // Dithered seams between the bands, the classic 2-colour step.
  for (let i = 1; i < n; i += 1) {
    const y = Math.round(y0 + i * h);
    g.fillStyle = colors[i];
    for (let x = 0; x < DW; x += 2) g.fillRect(x + ((y / 1) % 2), y - 2, 1, 1);
    g.fillStyle = colors[i - 1];
    for (let x = 1; x < DW; x += 2) g.fillRect(x, y + 1, 1, 1);
  }
}

// A project card: palette background, perspective pixel floor, twinkles, big title.
export function projectView({ item, index, total, label, viewLabel }) {
  const pal = paletteFor(item.name);
  return {
    animated: true,
    draw(d, g, time) {
      paintBands(g, pal.bg, 0, DH);
      // Perspective floor under the horizon in the accent colour.
      const horizon = 84;
      g.fillStyle = pal.accent2;
      g.globalAlpha = 0.35;
      g.fillRect(0, horizon, DW, 1);
      for (let k = 1; k < 7; k += 1) {
        const y = horizon + Math.round((k * k) * 0.75);
        if (y < DH) g.fillRect(0, y, DW, 1);
      }
      for (let k = -9; k <= 9; k += 1) {
        for (let y = horizon; y < DH; y += 1) {
          const x = Math.round(DW / 2 + k * 6 + (k * (y - horizon) * 1.6));
          if (x >= 0 && x < DW) g.fillRect(x, y, 1, 1);
        }
      }
      g.globalAlpha = 1;
      // Twinkling stars above the horizon.
      const tick = Math.floor(time * 8);
      for (let i = 0; i < 26; i += 1) {
        const x = Math.floor(hash(i, 3.1) * DW);
        const y = 18 + Math.floor(hash(i, 7.7) * 60);
        const on = hash(i, tick * 0.13) > 0.35;
        if (!on) continue;
        g.fillStyle = i % 3 ? pal.title : pal.accent;
        g.globalAlpha = 0.35 + hash(i, tick) * 0.4;
        g.fillRect(x, y, 1, 1);
      }
      g.globalAlpha = 1;

      header(g, label, `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, pal.title, pal.ink);

      const box = { x: 10, y: 24, w: DW - 20, h: 42 };
      const fit = fitText(item.name, box, 3);
      let y = Math.round(box.y + (box.h - fit.h) / 2);
      fit.lines.forEach((line) => {
        drawText(g, line, DW / 2, y, { s: fit.s, color: pal.title, align: 'center', shadow: pal.accent2 });
        y += 10 * fit.s;
      });
      if (item.kind) {
        drawText(g, item.kind, DW / 2, y + 2, { color: pal.accent, align: 'center', shadow: pal.ink });
      }

      // VIEW PROJECT: a pixel button with a one-pixel drop edge; brighter on hover.
      const w = textWidth(viewLabel) + 14;
      const bx = Math.round(DW / 2 - w / 2);
      const by = 95;
      const hovered = d.hover === 'view';
      g.fillStyle = pal.ink;
      g.fillRect(bx + 1, by + 2, w, 13);
      g.fillStyle = hovered ? pal.title : pal.accent;
      g.fillRect(bx, by, w, 13);
      g.fillRect(bx - 1, by + 1, w + 2, 11);
      drawText(g, viewLabel, DW / 2, by + 3, { color: pal.ink, align: 'center' });
      d.action('view', { x: bx, y: by, w, h: 13 });
    },
  };
}

export function messageView({ label, right = '', title, sub, palette = DEFAULT_PALETTE }) {
  return {
    animated: false,
    draw(d, g) {
      paintBands(g, palette.bg, 0, DH);
      header(g, label, right, palette.title, palette.ink);
      const fit = fitText(title, { x: 10, y: 30, w: DW - 20, h: 40 }, 3);
      let y = Math.round(30 + (40 - fit.h) / 2);
      fit.lines.forEach((line) => {
        drawText(g, line, DW / 2, y, { s: fit.s, color: palette.title, align: 'center', shadow: palette.accent2 });
        y += 10 * fit.s;
      });
      if (sub) drawText(g, sub, DW / 2, 92, { color: palette.accent, align: 'center', shadow: palette.ink });
    },
  };
}

// The game: the runner's world plus HUD and an overlay for the current game state.
// overlay: { type: 'start', text } | { type: 'count', text } | { type: 'over', ... } | null
export function gameView({ runner, brand, scoreLabel, overlay = null }) {
  return {
    live: true,
    draw(d, g, time) {
      runner.draw(g);
      const ink = '#140c22';
      drawText(g, brand, 7, 6, { color: '#ffffff', shadow: ink });
      drawText(g, `${scoreLabel} ${String(runner.score).padStart(5, '0')}`, DW - 7, 6, { color: '#ffffff', shadow: ink, align: 'right' });
      if (!overlay) return;
      if (overlay.type === 'start') {
        if (Math.floor(time * 2.2) % 2 === 0 || d.reducedMotion) {
          const s = textWidth(overlay.text, 2) <= DW - 12 ? 2 : 1;
          drawText(g, overlay.text, DW / 2, 40, { s, color: '#ffe14f', align: 'center', shadow: ink });
        }
        d.action('start', { x: 0, y: 0, w: DW, h: DH });
      } else if (overlay.type === 'count') {
        const s = overlay.text.length > 1 ? 3 : 4;
        drawText(g, overlay.text, DW / 2, 34, { s, color: '#ffe14f', align: 'center', shadow: '#ff4f6d' });
      } else if (overlay.type === 'over') {
        g.fillStyle = 'rgba(12, 6, 24, 0.72)';
        g.fillRect(0, 0, DW, DH);
        drawText(g, overlay.title, DW / 2, 24, { s: textWidth(overlay.title, 2) <= DW - 12 ? 2 : 1, color: '#ff4f6d', align: 'center', shadow: '#ffe14f' });
        drawText(g, overlay.score, DW / 2, 46, { color: '#ffffff', align: 'center', shadow: ink });
        drawText(g, overlay.hi, DW / 2, 57, { color: overlay.record ? '#ffe14f' : '#b9a9d6', align: 'center', shadow: ink });
        if (overlay.contact) {
          const hovered = d.hover === 'contact';
          const r = drawText(g, overlay.contact, DW / 2, 74, { color: hovered ? '#ffffff' : '#ff9a4a', align: 'center', shadow: ink });
          g.fillStyle = hovered ? '#ffffff' : '#ff9a4a';
          g.fillRect(r.x, r.y + 9, r.w, 1);
          d.action('contact', { x: r.x, y: r.y, w: r.w, h: 10 });
        }
        if (Math.floor(time * 2.2) % 2 === 0 || d.reducedMotion) {
          drawText(g, overlay.retry, DW / 2, 98, { color: '#3cf0a0', align: 'center', shadow: ink });
        }
        d.action('retry', { x: 0, y: 88, w: DW, h: 32 });
      }
    },
  };
}
