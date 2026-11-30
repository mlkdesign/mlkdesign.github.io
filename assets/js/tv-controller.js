// MLK.STUDIO TV — 3D scene: the Blender-built GLB, PBR materials with procedural micro detail,
// Poly Haven HDRI reflections, physical buttons (raycast), the dot-matrix screen and cursor
// parallax. One requestAnimationFrame loop drives the TV, the screen and the game.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const INTERACTIVE = ['btn_prev', 'btn_next', 'switch_track', 'switch_knob', 'btn_contact', 'screen'];
const BODY_HEIGHT = 1.18;          // feet + body, model units
const FRONT_Z = 0.29;              // front plane used for framing
const SCREEN_SIZE = 0.66;
const SCREEN_CENTER_Y = 0.06 + 0.21 + 0.42;
const KNOB_TRAVEL = 0.1535;
const MAX_TILT_X = THREE.MathUtils.degToRad(3);
const MAX_TILT_Y = THREE.MathUtils.degToRad(5);
export const SCREEN_CURVE = 0.085; // must match the shader

// ---------------------------------------------------------------------------
// Procedural metal maps: fine grain, soft mottling and sparse scratches.
// ---------------------------------------------------------------------------
function makeMetalMaps(size = 512) {
  const rand = (() => {
    let s = 1337;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();
  const height = new Float32Array(size * size);
  const octave = (cells, amp) => {
    const grid = [];
    for (let i = 0; i < (cells + 1) * (cells + 1); i += 1) grid.push(rand());
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const gx = (x / size) * cells;
        const gy = (y / size) * cells;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = gx - x0;
        const fy = gy - y0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const i0 = (y0 % cells) * (cells + 1);
        const i1 = ((y0 + 1) % cells) * (cells + 1);
        const a = grid[i0 + (x0 % cells)];
        const b = grid[i0 + ((x0 + 1) % cells)];
        const c = grid[i1 + (x0 % cells)];
        const d = grid[i1 + ((x0 + 1) % cells)];
        height[y * size + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy);
      }
    }
  };
  octave(4, 0.5);
  octave(16, 0.25);
  octave(64, 0.14);
  for (let i = 0; i < height.length; i += 1) height[i] += (rand() - 0.5) * 0.12;

  // Scratches: short straight hairlines, mostly horizontal like brushed metal handling marks.
  const scratch = new Float32Array(size * size);
  for (let n = 0; n < 70; n += 1) {
    let x = rand() * size;
    let y = rand() * size;
    const angle = (rand() - 0.5) * 0.9 + (rand() < 0.3 ? Math.PI / 2 : 0);
    const len = 20 + rand() * 120;
    const depth = 0.25 + rand() * 0.6;
    for (let t = 0; t < len; t += 0.5) {
      const ix = ((Math.round(x) % size) + size) % size;
      const iy = ((Math.round(y) % size) + size) % size;
      scratch[iy * size + ix] = Math.max(scratch[iy * size + ix], depth * Math.sin((t / len) * Math.PI));
      x += Math.cos(angle) * 0.5;
      y += Math.sin(angle) * 0.5;
    }
  }

  const rough = document.createElement('canvas');
  rough.width = rough.height = size;
  const rctx = rough.getContext('2d');
  const rimg = rctx.createImageData(size, size);
  const norm = document.createElement('canvas');
  norm.width = norm.height = size;
  const nctx = norm.getContext('2d');
  const nimg = nctx.createImageData(size, size);
  const h = (x, y) => {
    const ix = (x + size) % size;
    const iy = (y + size) % size;
    return height[iy * size + ix] * 0.35 - scratch[iy * size + ix] * 0.45;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const r = Math.min(255, Math.max(0, (0.9 + (height[i] - 0.45) * 0.16 + scratch[i] * 0.12) * 255));
      rimg.data[i * 4] = r;
      rimg.data[i * 4 + 1] = r;
      rimg.data[i * 4 + 2] = r;
      rimg.data[i * 4 + 3] = 255;
      const dx = (h(x + 1, y) - h(x - 1, y)) * 2.2;
      const dy = (h(x, y + 1) - h(x, y - 1)) * 2.2;
      const len = Math.hypot(dx, dy, 1);
      nimg.data[i * 4] = (-dx / len * 0.5 + 0.5) * 255;
      nimg.data[i * 4 + 1] = (dy / len * 0.5 + 0.5) * 255;
      nimg.data[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255;
      nimg.data[i * 4 + 3] = 255;
    }
  }
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  const roughness = new THREE.CanvasTexture(rough);
  const normal = new THREE.CanvasTexture(norm);
  [roughness, normal].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
  });
  return { roughness, normal };
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 64, 4, 128, 64, 124);
  grd.addColorStop(0, 'rgba(0,0,0,0.92)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.save();
  g.scale(1, 0.5);
  g.fillRect(0, 0, 256, 256);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Label decals drawn in the site font with tracking, so they localise without a new model.
function drawLabel(canvas, text, { color, size, tracking = 0.16, weight = 300 }) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!text) return;
  const font = `${weight} ${size}px "Noto Sans", "Helvetica Neue", Arial, sans-serif`;
  g.font = font;
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = size * 0.045;
  g.textBaseline = 'middle';
  const chars = Array.from(text.toLocaleUpperCase());
  const spacing = size * tracking;
  const widths = chars.map((ch) => g.measureText(ch).width);
  let total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let scale = 1;
  const maxW = canvas.width * 0.86;
  if (total > maxW) {
    scale = maxW / total;
    total = maxW;
  }
  g.save();
  g.translate(canvas.width / 2 - total / 2, canvas.height / 2 + size * 0.04);
  g.scale(scale, 1);
  let x = 0;
  chars.forEach((ch, i) => {
    g.fillText(ch, x, 0);
    g.strokeText(ch, x, 0);
    x += widths[i] + spacing;
  });
  g.restore();
}

export class TVController {
  constructor({ canvas, stage, reducedMotion = false, isMobile = () => false, onAction, onHover, onScreenDown }) {
    this.canvas = canvas;
    this.stage = stage;
    this.reducedMotion = reducedMotion;
    this.isMobile = isMobile;
    this.onAction = onAction || (() => {});
    this.onHover = onHover || (() => {});
    this.onScreenDown = onScreenDown || (() => {});
    this.tickHandlers = [];

    // Throws when WebGL is unavailable; the page shows the static fallback then.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(18, 1, 0.1, 60);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    this.parts = {};
    this.press = {};
    this.knob = { x: 0, v: 0, target: 0 };
    this.hovered = null;
    this.active = true;
    this.needsRender = true;
    this.lastRender = 0;
    this.labels = {};

    const key = new THREE.DirectionalLight(0xffe4cc, 1.25);
    key.position.set(-3, 4, 5);
    const rimL = new THREE.DirectionalLight(0xff7a2a, 1.5);
    rimL.position.set(-5, 1.6, -2.5);
    const rimR = new THREE.DirectionalLight(0xff8a3a, 1.1);
    rimR.position.set(5, 2.6, -1.8);
    const top = new THREE.DirectionalLight(0xfff1e6, 0.5);
    top.position.set(0.5, 6, 1);
    const glow = new THREE.PointLight(0xff7a30, 0.9, 3.2, 1.6);
    glow.position.set(0.9, 1.25, 1.1);
    this.scene.add(key, rimL, rimR, top, glow);

    this.bindPointer();
  }

  async load({ modelUrl, hdrUrl, screenTexture, gameUniforms }) {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const hdrPromise = new RGBELoader().loadAsync(hdrUrl).then((hdr) => {
      // HDRI only for lighting and reflections: the page background stays the site's own shader.
      const env = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
      this.scene.environment = env;
      this.needsRender = true;
    }).catch((error) => console.warn('TV HDRI failed, using lights only.', error));

    const gltf = await new GLTFLoader().loadAsync(modelUrl);
    this.model = gltf.scene;
    this.scene.add(this.model);
    this.root = this.model.getObjectByName('tv_root');
    this.podium = this.model.getObjectByName('podium');

    const maps = makeMetalMaps(this.isMobile() ? 256 : 512);
    const tune = {
      tv_body: { color: '#9a7462', metalness: 0.86, roughness: 0.42, env: 1.0, maps: true, repeat: 1 },
      tv_frame: { color: '#dcb8a3', metalness: 0.88, roughness: 0.34, env: 1.05, maps: true, repeat: 1 },
      tv_tunnel: { color: '#4a3326', metalness: 0.6, roughness: 0.5, env: 0.55 },
      tv_tray: { color: '#2e231d', metalness: 0.7, roughness: 0.55, env: 0.6, maps: true, repeat: 2 },
      tv_button: { color: '#4b3b32', metalness: 0.55, roughness: 0.44, env: 0.7 },
      tv_switch_track: { color: '#3b2e27', metalness: 0.6, roughness: 0.48, env: 0.6 },
      tv_switch_knob: { color: '#a08c7f', metalness: 0.75, roughness: 0.38, env: 0.8 },
      tv_contact: { color: '#ff6410', metalness: 0.0, roughness: 0.32, env: 0.45, emissive: '#ff4a00', emissiveIntensity: 0.3 },
      tv_icon: { color: '#efe4d6', metalness: 0.0, roughness: 0.5, env: 0.4 },
      tv_rubber: { color: '#1c1512', metalness: 0.0, roughness: 0.7, env: 0.4 },
      tv_screw: { color: '#b48e70', metalness: 1.0, roughness: 0.3, env: 0.9 },
      tv_vent: { color: '#0b0806', metalness: 0.2, roughness: 0.8, env: 0.2 },
      tv_podium: { color: '#1b1613', metalness: 0.6, roughness: 0.6, env: 0.32, maps: true, repeat: 1.5 },
    };
    const seen = new Set();
    this.model.traverse((obj) => {
      if (!obj.isMesh) return;
      const mat = obj.material;
      const t = tune[mat.name];
      if (t && !seen.has(mat)) {
        seen.add(mat);
        mat.color.set(t.color);
        mat.metalness = t.metalness;
        mat.roughness = t.roughness;
        mat.envMapIntensity = t.env;
        if (t.emissive) {
          mat.emissive.set(t.emissive);
          mat.emissiveIntensity = t.emissiveIntensity;
        }
        if (t.maps) {
          mat.roughnessMap = maps.roughness;
          mat.normalMap = maps.normal;
          mat.normalScale.set(0.05, 0.05);
        }
      }
    });

    // Interactive parts get their own material copies so hover/press only light that part.
    INTERACTIVE.forEach((name) => {
      const obj = this.model.getObjectByName(name);
      if (!obj) return;
      this.parts[name] = obj;
      obj.userData.baseZ = obj.position.z;
      obj.traverse((m) => {
        if (m.isMesh) {
          m.material = m.material.clone();
          m.userData.part = name;
          if (!m.material.emissive) return;
          m.userData.baseEmissive = m.material.emissive.clone();
          m.userData.baseEmissiveIntensity = m.material.emissiveIntensity;
        }
      });
      this.press[name] = { z: 0, target: 0, hover: 0, hoverTarget: 0 };
    });

    this.setupScreen(screenTexture, gameUniforms);
    this.addShadow();
    this.addLabels();
    this.layout();

    await Promise.race([hdrPromise, new Promise((r) => setTimeout(r, 1500))]);
    this.needsRender = true;
    return this;
  }

  setupScreen(screenTexture, gameUniforms) {
    const screen = this.parts.screen;
    const mesh = screen.isMesh ? screen : screen.children.find((c) => c.isMesh);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = 4;
    // glTF UVs have v = 0 at the top of the glass, which matches canvas rows directly.
    screenTexture.flipY = false;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x030202,
      roughness: 0.16,
      metalness: 0,
      emissive: 0xffffff,
      emissiveIntensity: 1.55,
      emissiveMap: screenTexture,
      envMapIntensity: 0.42,
    });
    this.screenUniforms = {
      uGame: { value: gameUniforms.texture },
      uGameMix: gameUniforms.mix,
      uDots: { value: 128 },
      uLines: { value: 110 },
      uTime: { value: 0 },
      uFlicker: { value: 1 },
    };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.screenUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D uGame;
uniform float uGameMix;
uniform float uDots;
uniform float uLines;
uniform float uTime;
uniform float uFlicker;`)
        .replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
  vec2 cc = vEmissiveMapUv - 0.5;
  float r2 = dot(cc, cc);
  vec2 cuv = 0.5 + cc * (1.0 + ${SCREEN_CURVE.toFixed(3)} * r2 * 4.0);
  float inside = step(0.0, cuv.x) * step(cuv.x, 1.0) * step(0.0, cuv.y) * step(cuv.y, 1.0);
  vec3 ui = texture2D(emissiveMap, cuv).rgb;
  vec3 col = ui;
  if (uGameMix > 0.001) {
    vec2 g = cuv * uDots;
    vec2 cell = floor(g) + 0.5;
    vec3 gs = texture2D(uGame, vec2(cell.x, uDots - cell.y) / uDots).rgb;
    float lum = clamp(dot(gs, vec3(0.299, 0.587, 0.114)), 0.0, 1.6);
    float d = length(fract(g) - 0.5);
    float dotMask = smoothstep(0.52, 0.16, d);
    vec3 amber = vec3(1.0, 0.64, 0.30) * lum + vec3(0.25, 0.18, 0.08) * lum * lum;
    col += amber * dotMask * uGameMix;
  }
  float scan = 0.8 + 0.2 * sin(cuv.y * 3.14159265 * uLines * 2.0);
  float vig = 1.0 - smoothstep(0.3, 0.74, length(cc));
  float grain = fract(sin(dot(floor(vEmissiveMapUv * 420.0) + floor(uTime * 24.0), vec2(12.9898, 78.233))) * 43758.5453);
  col *= inside * scan * (0.6 + 0.4 * vig) * uFlicker;
  col += vec3(0.018, 0.008, 0.003) * inside * vig * (0.7 + 0.3 * grain);
  totalEmissiveRadiance *= col;
#endif`);
    };
    mesh.material = mat;
    mesh.userData.part = 'screen';
    this.screenMesh = mesh;
    this.screenTexture = screenTexture;
  }

  addShadow() {
    const tex = makeShadowTexture();
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 0.86),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9, toneMapped: false }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, 0.0015, 0);
    plane.renderOrder = 1;
    this.model.add(plane);
  }

  // Text on the physical controls as small decals that press with their button.
  addLabels() {
    const make = (key, parentName, x, y, w, h, z) => {
      const parent = this.parts[parentName];
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = Math.round((512 * h) / w);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      mesh.position.set(x, y, z);
      mesh.renderOrder = 2;
      mesh.userData.part = parentName;
      parent.add(mesh);
      this.labels[key] = { canvas, tex, mesh };
    };
    const bbox = (name) => new THREE.Box3().setFromObject(this.parts[name]);
    const track = bbox('switch_track');
    const contact = bbox('btn_contact');
    const cy = (track.min.y + track.max.y) / 2;
    const tcx = (track.min.x + track.max.x) / 2;
    const half = (track.max.x - track.min.x) / 2;
    make('game', 'switch_track', tcx - half / 2, cy, half, 0.06, 0.2988);
    make('cases', 'switch_track', tcx + half / 2, cy, half, 0.06, 0.2988);
    make('contact', 'btn_contact', (contact.min.x + contact.max.x) / 2, (contact.min.y + contact.max.y) / 2,
      contact.max.x - contact.min.x, 0.06, contact.max.z + 0.0006);
  }

  setLabels({ game, cases, contact, mode }) {
    const on = '#f6eee4';
    const off = 'rgba(232, 220, 208, 0.62)';
    const size = 92;
    if (!this.labels.game) return;
    drawLabel(this.labels.game.canvas, game, { color: mode === 'game' ? on : off, size, tracking: 0.2 });
    drawLabel(this.labels.cases.canvas, cases, { color: mode === 'cases' ? on : off, size, tracking: 0.2 });
    drawLabel(this.labels.contact.canvas, contact, { color: '#fff8ef', size: 98, tracking: 0.16, weight: 300 });
    Object.values(this.labels).forEach((l) => { l.tex.needsUpdate = true; });
    this.needsRender = true;
  }

  setMode(mode, instant = false) {
    this.knob.target = mode === 'game' ? -KNOB_TRAVEL : 0;
    if (instant || this.reducedMotion) {
      this.knob.x = this.knob.target;
      this.knob.v = 0;
      if (this.parts.switch_knob) this.parts.switch_knob.position.x = this.knob.x;
    }
    this.needsRender = true;
  }

  flash(name) {
    const p = this.press[name];
    if (!p) return;
    p.target = 1;
    setTimeout(() => { p.target = 0; this.needsRender = true; }, 140);
    this.needsRender = true;
  }

  // -------------------------------------------------------------------------
  // Framing: a fixed-size TV anchored at its feet. The camera never tilts, so the TV stays
  // vertical; setViewOffset shifts the image instead of rotating the camera.
  // -------------------------------------------------------------------------
  layout() {
    const rect = this.stage.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const mobile = this.isMobile();
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    let ppu;
    let ax;
    let ay;
    if (mobile) {
      ay = h * 0.9;
      ppu = Math.min(w * 0.88, (ay - 24) / BODY_HEIGHT);
      ax = w / 2;
    } else {
      const vw = window.innerWidth;
      ay = h * 0.815;
      ppu = Math.min(h * 0.53, vw * 0.32, (ay - 120) / BODY_HEIGHT);
      ax = Math.max(vw * 0.3, ppu * 0.72 + 24) - rect.left;
    }
    this.ppu = ppu;
    const fov = 18;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dist = h / 2 / (ppu * tanHalf);
    const camY = 0.62;
    this.camera.fov = fov;
    this.camera.aspect = w / h;
    this.camera.position.set(0, camY, FRONT_Z + dist);
    this.camera.lookAt(0, camY, 0);
    const shiftX = ax - w / 2;
    const shiftY = ay - (h / 2 + camY * ppu);
    this.camera.setViewOffset(w, h, -shiftX, -shiftY, w, h);
    this.camera.updateProjectionMatrix();
    this.stageRect = rect;
    this.tvCenter = { x: rect.left + ax, y: rect.top + ay - BODY_HEIGHT * ppu * 0.5 };
    // Scanline count follows the on-screen size so the lines never alias.
    if (this.screenUniforms) this.screenUniforms.uLines.value = Math.max(60, (SCREEN_SIZE * ppu) / 3.2);
    this.needsRender = true;
    this.hitZonesDirty = true;
  }

  // -------------------------------------------------------------------------
  // Pointer: raycast against named meshes. Screen hits report UV (curvature applied).
  // -------------------------------------------------------------------------
  bindPointer() {
    const canvas = this.canvas;
    const pick = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const meshes = [];
      Object.values(this.parts).forEach((p) => p.traverse((m) => { if (m.isMesh && !m.material.transparent) meshes.push(m); }));
      let hit = this.raycaster.intersectObjects(meshes, false)[0];
      if (!hit && event.pointerType === 'touch') {
        // Fingers are wider than the controls: try a small ring of nearby rays.
        const r = 14;
        for (const [dx, dy] of [[0, -r], [0, r], [-r, 0], [r, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) {
          this.pointer.set(((event.clientX + dx - rect.left) / rect.width) * 2 - 1, -((event.clientY + dy - rect.top) / rect.height) * 2 + 1);
          this.raycaster.setFromCamera(this.pointer, this.camera);
          hit = this.raycaster.intersectObjects(meshes, false)[0];
          if (hit && hit.object.userData.part !== 'screen') break;
          hit = null;
        }
      }
      if (!hit) return null;
      let name = hit.object.userData.part;
      if (name === 'switch_knob') name = 'switch_track';
      const result = { name };
      if (name === 'screen' && hit.uv) result.uv = this.curveUV(hit.uv);
      return result;
    };
    this.pick = pick;

    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const hit = this.model ? pick(event) : null;
      const action = hit ? this.onHover(hit.name, hit.uv) : null;
      const interactive = Boolean(hit && (hit.name !== 'screen' || action));
      this.setHovered(hit && hit.name !== 'screen' ? hit.name : null);
      canvas.style.cursor = interactive ? 'pointer' : '';
      document.body.classList.toggle('is-interactive', interactive);
    });
    canvas.addEventListener('pointerleave', () => {
      this.setHovered(null);
      this.onHover(null);
      canvas.style.cursor = '';
      document.body.classList.remove('is-interactive');
    });
    let down = null;
    canvas.addEventListener('pointerdown', (event) => {
      if (!this.model || (event.button !== undefined && event.button !== 0)) return;
      const hit = pick(event);
      if (!hit) return;
      down = { ...hit, x: event.clientX, y: event.clientY, t: performance.now() };
      if (hit.name === 'screen') {
        if (this.onScreenDown(hit.uv, event.pointerType)) down.consumed = true;
      } else {
        this.press[hit.name].target = 1;
        this.needsRender = true;
      }
    });
    const release = (event) => {
      if (!down) return;
      const start = down;
      down = null;
      Object.values(this.press).forEach((p) => { p.target = 0; });
      this.needsRender = true;
      if (!event || event.type === 'pointercancel' || start.consumed) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      if (moved > 12) return;
      const hit = pick(event);
      if (hit && hit.name === start.name) this.onAction(hit.name, hit.uv, event.pointerType);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    // Parallax follows the cursor anywhere on the page.
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || this.isMobile() || this.reducedMotion || !this.tvCenter) return;
      const nx = THREE.MathUtils.clamp((event.clientX - this.tvCenter.x) / (window.innerWidth * 0.5), -1, 1);
      const ny = THREE.MathUtils.clamp((event.clientY - this.tvCenter.y) / (window.innerHeight * 0.5), -1, 1);
      this.tilt.ty = nx * MAX_TILT_Y;
      this.tilt.tx = ny * MAX_TILT_X;
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      this.tilt.tx = 0;
      this.tilt.ty = 0;
    });
    window.addEventListener('blur', () => {
      this.tilt.tx = 0;
      this.tilt.ty = 0;
    });
  }

  curveUV(uv) {
    const cx = uv.x - 0.5;
    const cy = uv.y - 0.5;
    const r2 = cx * cx + cy * cy;
    const k = 1 + SCREEN_CURVE * r2 * 4;
    return { x: 0.5 + cx * k, y: 0.5 + cy * k };
  }

  setHovered(name) {
    if (this.hovered === name) return;
    if (this.hovered && this.press[this.hovered]) this.press[this.hovered].hoverTarget = 0;
    this.hovered = name;
    if (name && this.press[name]) this.press[name].hoverTarget = 1;
    this.needsRender = true;
  }

  // Screen-space rectangles of the controls, for the keyboard mirror buttons.
  hitZones() {
    const zones = {};
    if (!this.model) return zones;
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const rect = this.canvas.getBoundingClientRect();
    Object.entries(this.parts).forEach(([name, obj]) => {
      box.setFromObject(obj);
      let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
      for (let i = 0; i < 8; i += 1) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        v.project(this.camera);
        const x = (v.x * 0.5 + 0.5) * rect.width;
        const y = (-v.y * 0.5 + 0.5) * rect.height;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      zones[name] = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    });
    return zones;
  }

  // -------------------------------------------------------------------------
  // Loop
  // -------------------------------------------------------------------------
  onTick(fn) {
    this.tickHandlers.push(fn);
  }

  setActive(active) {
    this.active = active;
    if (active) this.start();
  }

  start() {
    if (this.frame || !this.active || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  loop(now) {
    this.frame = 0;
    if (!this.active || document.hidden) return;
    const mobile = this.isMobile();
    const minInterval = mobile ? 1000 / 31 : 0;
    if (now - this.lastFrame < minInterval) {
      this.frame = requestAnimationFrame((t) => this.loop(t));
      return;
    }
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;

    let busy = false;
    for (const fn of this.tickHandlers) {
      if (fn(dt, now) === true) busy = true;
    }
    if (busy) this.needsRender = true;

    if (this.model) {
      // Tilt with inertia (critically damped towards the cursor target).
      const k = 1 - Math.exp(-dt * 4.2);
      const t = this.tilt;
      const prevX = t.x;
      const prevY = t.y;
      t.x += (t.tx - t.x) * k;
      t.y += (t.ty - t.y) * k;
      if (Math.abs(t.x - prevX) > 1e-5 || Math.abs(t.y - prevY) > 1e-5) {
        this.root.rotation.set(t.x, t.y, 0);
        this.needsRender = true;
        this.hitZonesDirty = true;
      }

      // Buttons: press depth and hover light.
      for (const [name, p] of Object.entries(this.press)) {
        const kp = 1 - Math.exp(-dt * 28);
        const kh = 1 - Math.exp(-dt * 12);
        const z0 = p.z;
        const h0 = p.hover;
        p.z += (p.target - p.z) * kp;
        p.hover += (p.hoverTarget - p.hover) * kh;
        if (Math.abs(p.z - z0) > 1e-4 || Math.abs(p.hover - h0) > 1e-3) {
          const obj = this.parts[name];
          if (name !== 'screen') {
            const depth = name === 'switch_track' ? 0.003 : 0.0065;
            obj.position.z = obj.userData.baseZ - p.z * depth;
            if (name === 'switch_track' && this.parts.switch_knob) {
              this.parts.switch_knob.position.z = this.parts.switch_knob.userData.baseZ - p.z * depth;
            }
            obj.traverse((m) => {
              if (!m.isMesh || !m.userData.baseEmissive || m.material.transparent) return;
              const isContact = name === 'btn_contact';
              m.material.emissive.copy(m.userData.baseEmissive);
              if (!isContact) m.material.emissive.lerp(new THREE.Color(0x3a2416), p.hover * 0.55);
              m.material.emissiveIntensity = (m.userData.baseEmissiveIntensity || 1) * (isContact ? 1 + p.hover * 0.6 - p.z * 0.35 : 1);
            });
          }
          this.needsRender = true;
        }
      }

      // Segmented control: a slightly under-damped spring gives the plate a physical feel.
      const kn = this.knob;
      const stiffness = 260;
      const damping = 24;
      const prevKnob = kn.x;
      kn.v += ((kn.target - kn.x) * stiffness - kn.v * damping) * dt;
      kn.x += kn.v * dt;
      if (Math.abs(kn.x - kn.target) < 1e-5 && Math.abs(kn.v) < 1e-4) {
        kn.x = kn.target;
        kn.v = 0;
      }
      if (kn.x !== prevKnob && this.parts.switch_knob) {
        this.parts.switch_knob.position.x = kn.x;
        this.needsRender = true;
      }

      // Subtle phosphor flicker. Idle frames are throttled to ~20 fps.
      const u = this.screenUniforms;
      if (u) {
        u.uTime.value += dt;
        if (!this.reducedMotion) {
          u.uFlicker.value = 0.985 + Math.sin(now * 0.05) * 0.008 + (Math.random() - 0.5) * 0.012;
        }
      }
      const idleDue = !this.reducedMotion && now - this.lastRender > 50;
      if (this.needsRender || idleDue) {
        this.renderer.render(this.scene, this.camera);
        this.lastRender = now;
        this.needsRender = false;
      }
    }
    this.frame = requestAnimationFrame((t) => this.loop(t));
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
  }
}
