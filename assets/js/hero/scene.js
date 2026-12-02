// MLK.STUDIO hero — interactive 3D scene (Three.js, one WebGL renderer, transparent).
// A modern monoblock on a metal stand with a colour pixel display under a glass, a black
// control panel with five mechanical buttons, the MLK companion robot on the left, an aroma
// diffuser with reed sticks on the right, all on a black metal desk slab.
// Public API mirrors the previous TVController, so tv-hero.js keeps its state machine:
// load(), setMode(), setLabels(), flash(), layout(), hitZones(), onTick(), setActive(), start().
//
// Object groups: HeroScene > MonitorBody, MonitorGlass, MonitorDisplay, ControlPanel
// (ButtonPrevious, ButtonNext, ButtonGame, ButtonProjects, ButtonContact), MonitorStand,
// MLKCompanion (RobotBody, RobotHead), Diffuser (DiffuserVase, DiffuserStick_01..06),
// MetalDesk, SceneLighting. InteractionController = the pointer code in this class.

import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Robot } from './robot.js?v=20261202m3';
import { Diffuser } from './diffuser.js?v=20261202m3';

// ---- monoblock dimensions (model units; the body is 1 wide) -----------------
// Phones get a portrait monitor (3:4 display, three rows of big buttons on a tall column, the
// robot and the vase underneath). The variant is chosen once, at load.
export const PORTRAIT = window.matchMedia('(max-width: 800px)').matches;
const BODY_W = PORTRAIT ? 1.0 : 1.86;  // desktop: two hero-grid cells wider than the 1.3 draft
const MARGIN = 0.016;                 // aluminium rim around the glass and the panel
const GLASS_W = BODY_W - 2 * MARGIN;
const GLASS_H = PORTRAIT ? GLASS_W * 240 / 180 : 0.975;   // display canvas DW x DH
const BTN_H = PORTRAIT ? 0.16 : 0.148;
const BTN_GAP = PORTRAIT ? 0.02 : 0.016;
const BTN_ROWS = PORTRAIT ? 3 : 1;    // portrait: arrows / mode switch / contact
const PANEL_H = BTN_ROWS * BTN_H + (BTN_ROWS - 1) * BTN_GAP + 2 * 0.022;
const BODY_H = MARGIN + PANEL_H + 0.012 + GLASS_H + MARGIN;
const BODY_D = 0.042;
const BODY_R = 0.05;
const LIFT = PORTRAIT ? 0.52 : 0.19;  // portrait: tall column, robot and vase fit underneath
const FRONT_Z = BODY_D / 2 + 0.004;   // front face (with bevel)
const BTN_R = 0.026;
const BTN_D = 0.022;
const PRESS_DEPTH = 0.019;            // momentary press: deep, most of the key's height
const LATCH_DEPTH = 0.014;            // GAME / PROJECTS held down
const PRESS_MS = 80;
const RELEASE_MS = 140;
const MON_YAW = THREE.MathUtils.degToRad(9);     // the monitor swivels toward the cursor
const MON_PITCH = THREE.MathUtils.degToRad(3.5);
const NECK_Z = -BODY_D / 2 - 0.045;              // stand column axis, behind the body
const HINGE_Y = LIFT + BODY_H * 0.5;             // tilt hinge on the column
const SCENE_TARGET_Y = 0.6;
const DESK_T = 0.9;                              // thick slab: its front sinks into the dark

// Spring with a touch of overshoot, for the monitor's swivel, tilt and press kick.
class Spring {
  constructor(k = 60, c = 9) {
    this.v = 0;
    this.vel = 0;
    this.k = k;
    this.c = c;
    this.target = 0;
  }

  step(dt) {
    this.vel += ((this.target - this.v) * this.k - this.vel * this.c) * dt;
    this.v += this.vel * dt;
    return Math.abs(this.vel) > 1e-5 || Math.abs(this.target - this.v) > 1e-5;
  }
}

// Glossy desk: the mirrored scene, softly blurred and faint, added on top of the black metal.
const DESK_REFLECTION = {
  name: 'DeskReflection',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    strength: { value: 0.3 },
    texel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float strength;
    uniform vec2 texel;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      vec3 c = vec3(0.0);
      float w = 0.0;
      for (int x = -2; x <= 2; x++) {
        for (int y = -2; y <= 2; y++) {
          float k = 1.0 - length(vec2(float(x), float(y))) / 3.2;
          c += texture2D(tDiffuse, uv + vec2(float(x), float(y)) * texel * 3.2).rgb * k;
          w += k;
        }
      }
      c /= w;
      // Fades out toward the back, and right before the front edge so the edge line stays even.
      float fade = smoothstep(-0.9, 0.1, vWorld.z) * (1.0 - smoothstep(0.5, 0.7, vWorld.z));
      // The page's warm glow behind the desk shows faintly in its far half.
      vec3 glow = vec3(1.0, 0.34, 0.06) * 0.16 * smoothstep(0.35, -0.95, vWorld.z);
      gl_FragColor = vec4(c * strength * fade + glow, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// Soft highlights for the black glass: a diagonal streak across the top-right corner and a
// thin bright edge along the top, so the dark glass always reads as glass.
function glassSheenTexture() {
  // A broad, soft lighter area in the top-right corner behind a gentle diagonal, as on a
  // glossy black panel in a lit room. No rim along the top edge.
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const d = (x - y) / N;
      const fall = Math.max(0, 1 - Math.hypot(N - x, y) / (N * 1.35));
      // A crisp edge (about one texel of anti-aliasing), not a soft gradient.
      const a = 0.12 * smooth(0.295, 0.305, d) * fall + 0.02 * fall;
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function deskFadeTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  // A soft light line exactly on the top edge, then the face sinks into the page colour.
  grd.addColorStop(0, 'rgba(110,110,116,0.55)');
  grd.addColorStop(0.006, 'rgba(70,70,74,0.4)');
  grd.addColorStop(0.02, 'rgba(11,11,11,0.3)');
  grd.addColorStop(0.3, 'rgba(11,11,11,0.85)');
  grd.addColorStop(1, 'rgba(11,11,11,1)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2;
  const y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

// A rounded slab with a small chamfer, centred on its depth.
function slab(w, h, d, r, bevel, segments = 3) {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.001, r - bevel)), {
    depth: d - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segments,
    curveSegments: 10,
  });
  geo.translate(0, 0, -(d - 2 * bevel) / 2);
  geo.computeVertexNormals();
  return geo;
}

// Flat rounded rectangle with 0..1 UVs across its box (for textures that fill it).
function flatRounded(w, h, r) {
  const geo = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 10);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return geo;
}

// Fine procedural grain for metal and plastic: roughness + normal maps.
function makeGrainMaps(size = 256, seed = 7, streak = 0) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i += 1) height[i] = rnd();
  if (streak) {
    // Horizontal streaks: brushed / anodised look.
    for (let y = 0; y < size; y += 1) {
      let acc = 0;
      for (let x = 0; x < size * 2; x += 1) {
        const i = y * size + (x % size);
        acc = acc * streak + height[i] * (1 - streak);
        if (x >= size) height[i] = acc;
      }
    }
  }
  const rough = document.createElement('canvas');
  const norm = document.createElement('canvas');
  rough.width = rough.height = norm.width = norm.height = size;
  const rc = rough.getContext('2d');
  const nc = norm.getContext('2d');
  const ri = rc.createImageData(size, size);
  const ni = nc.createImageData(size, size);
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const v = 200 + (h(x, y) - 0.5) * 60;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = v;
      ri.data[i + 3] = 255;
      const dx = (h(x + 1, y) - h(x - 1, y)) * 0.9;
      const dy = (h(x, y + 1) - h(x, y - 1)) * 0.9;
      const len = Math.hypot(dx, dy, 1);
      ni.data[i] = (-dx / len * 0.5 + 0.5) * 255;
      ni.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      ni.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      ni.data[i + 3] = 255;
    }
  }
  rc.putImageData(ri, 0, 0);
  nc.putImageData(ni, 0, 0);
  const out = [rough, norm].map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  });
  return { roughness: out[0], normal: out[1] };
}

function blobShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.5, 'rgba(0,0,0,0.45)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Studio reflections: a dimmed HDRI dome, a neutral soft box in front, a soft top light and
// warm orange strips behind (the site's glow). Pre-filtered once into a PMREM env map.
export function buildEnvironment(renderer, hdr, { glass = false } = {}) {
  const scene = new THREE.Scene();
  const trash = [];
  if (hdr) {
    hdr.mapping = THREE.UVMapping;
    const geo = new THREE.SphereGeometry(30, 48, 24);
    const mat = new THREE.MeshBasicMaterial({ map: hdr, side: THREE.BackSide, color: new THREE.Color(glass ? 0.06 : 0.22, glass ? 0.06 : 0.21, glass ? 0.06 : 0.2) });
    scene.add(new THREE.Mesh(geo, mat));
    trash.push(geo, mat);
  }
  const panel = (w, h, color, k, x, y, z) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.lookAt(0, 0.5, 0);
    scene.add(m);
    trash.push(geo, mat);
  };
  if (glass) {
    // The glass sees a dark room with two soft highlights at its top corners only.
    panel(1.6, 0.5, 0xffffff, 1.4, -2.4, 3.2, 4.2);
    panel(1.2, 0.4, 0xfff1e6, 0.9, 2.6, 3.0, 4.0);
    panel(0.6, 3.0, 0xff8a3a, 0.5, -4.5, 1.2, -1.0);
  } else {
    panel(4.0, 2.0, 0xffffff, 2.4, -1.6, 3.2, 4.4);    // key soft box, front left, neutral
    panel(2.6, 1.4, 0xf2f4f8, 1.4, 2.8, 2.6, 3.6);     // fill, front right
    panel(7.0, 1.0, 0xffffff, 0.9, 0, 5.6, 0.5);       // top
    panel(1.4, 4.4, 0xff7a2a, 2.2, -3.6, 1.2, -3.2);   // warm rim strips behind
    panel(1.4, 4.4, 0xff8a3a, 1.8, 3.6, 1.4, -3.2);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  trash.forEach((t) => t.dispose());
  return env;
}

const LABEL_FONT = '"Noto Sans", Arial, sans-serif';
function drawLabel(canvas, text, { color, size = 0.42, tracking = 0.06, weight = 400, align = 'center', px = 0 }) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!text) return;
  const chars = Array.from(text.toLocaleUpperCase());
  const measure = (px) => {
    g.font = `${weight} ${px}px ${LABEL_FONT}`;
    const sp = px * tracking;
    const widths = chars.map((ch) => g.measureText(ch).width);
    return { px, sp, widths, total: widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1) };
  };
  let m = measure(px || Math.round(canvas.height * size));
  const room = canvas.width * 0.92;
  if (!px && m.total > room) m = measure(Math.floor(m.px * room / m.total));
  g.fillStyle = color;
  g.textBaseline = 'alphabetic';
  const cap = g.measureText('H').actualBoundingBoxAscent || m.px * 0.714;
  let x = align === 'left' ? canvas.width * 0.02 : (canvas.width - m.total) / 2;
  const y = (canvas.height + cap) / 2;
  chars.forEach((ch, i) => {
    g.fillText(ch, x, y);
    x += m.widths[i] + m.sp;
  });
}

function drawChevron(canvas, dir, color) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  const s = canvas.height * 0.2;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  g.strokeStyle = color;
  g.lineWidth = canvas.height * 0.055;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(cx + dir * -s * 0.5, cy - s);
  g.lineTo(cx + dir * s * 0.5, cy);
  g.lineTo(cx + dir * -s * 0.5, cy + s);
  g.stroke();
}

const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

export class HeroScene {
  constructor({ canvas, stage, reducedMotion = false, isMobile = () => false, onAction, onHover, onScreenDown }) {
    this.canvas = canvas;
    this.stage = stage;
    this.hero = stage.closest('.hero') || stage;
    this.reducedMotion = reducedMotion;
    this.isMobile = isMobile;
    this.onAction = onAction || (() => {});
    this.onHover = onHover || (() => {});
    this.onScreenDown = onScreenDown || (() => {});
    this.tickHandlers = [];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.name = 'HeroScene';
    this.camera = new THREE.PerspectiveCamera(20, 1, 0.1, 80);
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.orbit = { yaw: 0, pitch: 0 };          // the camera stays fixed
    this.mon = { yaw: new Spring(42, 8), pitch: new Spring(60, 8) };
    this.monCursor = { yaw: 0, pitch: 0 };       // turn toward the cursor
    this.monPress = { yaw: 0, pitch: 0 };        // pushed in while a button is held
    this.siteContactHover = false;
    this.parts = {};
    this.press = {};
    this.labels = {};
    this.mode = 'cases';
    this.hovered = null;
    this.down = null;
    this.active = true;
    this.needsRender = true;
    this.lastFrame = 0;
    this.pointer = { x: 0, y: 0, inside: false, moved: false, last: null, vel: new THREE.Vector3() };
    this.gameRunning = false;
  }

  async load({ hdrUrl, screenTexture }) {
    const envPromise = new RGBELoader().loadAsync(hdrUrl).catch(() => null).then((hdr) => {
      this.scene.environment = buildEnvironment(this.renderer, hdr);
      this.glassEnv = buildEnvironment(this.renderer, hdr, { glass: true });
      if (this.glassMaterial) {
        this.glassMaterial.envMap = this.glassEnv;
        this.glassMaterial.needsUpdate = true;
      }
      hdr?.dispose();
      this.needsRender = true;
    });

    const mobile = this.isMobile();
    const grain = makeGrainMaps(mobile ? 128 : 256, 11, 0.86);
    const fine = makeGrainMaps(mobile ? 128 : 256, 23, 0);
    grain.roughness.repeat.set(3, 3);
    grain.normal.repeat.set(3, 3);
    fine.roughness.repeat.set(6, 6);
    fine.normal.repeat.set(6, 6);
    this.materials = {
      aluminium: new THREE.MeshStandardMaterial({
        color: 0x8e9096, metalness: 0.9, roughness: 0.42, envMapIntensity: 0.85,
        roughnessMap: grain.roughness, normalMap: grain.normal, normalScale: new THREE.Vector2(0.06, 0.06),
      }),
      panel: new THREE.MeshStandardMaterial({
        color: 0x111113, metalness: 0.0, roughness: 0.7, envMapIntensity: 0.5,
        roughnessMap: fine.roughness, normalMap: fine.normal, normalScale: new THREE.Vector2(0.12, 0.12),
      }),
      button: new THREE.MeshStandardMaterial({
        color: 0x1d1d20, metalness: 0.0, roughness: 0.62, envMapIntensity: 0.65,
        roughnessMap: fine.roughness, normalMap: fine.normal, normalScale: new THREE.Vector2(0.1, 0.1),
      }),
      contact: new THREE.MeshStandardMaterial({
        color: 0xff5a10, metalness: 0.0, roughness: 0.58, envMapIntensity: 0.45,
        roughnessMap: fine.roughness, normalMap: fine.normal, normalScale: new THREE.Vector2(0.08, 0.08),
      }),
      desk: new THREE.MeshStandardMaterial({
        color: 0x0b0b0c, metalness: 0.3, roughness: 0.62, envMapIntensity: 0.28,
        roughnessMap: fine.roughness, normalMap: fine.normal, normalScale: new THREE.Vector2(0.05, 0.05),
      }),
      plastic: new THREE.MeshStandardMaterial({ color: 0xe9e6e0, metalness: 0, roughness: 0.52, envMapIntensity: 0.7 }),
      darkPlastic: new THREE.MeshStandardMaterial({ color: 0x2a2a2d, metalness: 0, roughness: 0.6, envMapIntensity: 0.5 }),
      ceramic: new THREE.MeshStandardMaterial({
        color: 0xc9ae95, metalness: 0, roughness: 0.82, envMapIntensity: 0.55,
        roughnessMap: fine.roughness, normalMap: fine.normal, normalScale: new THREE.Vector2(0.2, 0.2),
      }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc58a5a, metalness: 1, roughness: 0.3, envMapIntensity: 1.1 }),
      reed: new THREE.MeshStandardMaterial({ color: 0x1c1714, metalness: 0, roughness: 0.55, envMapIntensity: 0.9 }),
    };

    this.buildLights();
    this.buildDesk();
    this.buildMonitor(screenTexture);
    this.buildStand();
    this.robot = new Robot({ plastic: this.materials.plastic, darkPlastic: this.materials.darkPlastic, reducedMotion: this.reducedMotion });
    this.scene.add(this.robot.group);
    this.diffuser = new Diffuser({ ceramic: this.materials.ceramic, metal: this.materials.brass, wood: this.materials.reed });
    this.scene.add(this.diffuser.group);
    this.buildBlobShadows();
    this.bindPointer();
    this.layout();
    this.model = this.scene;     // tv-hero.js checks "model" to know the scene is ready

    await Promise.race([envPromise, new Promise((r) => setTimeout(r, 1500))]);
    this.needsRender = true;
    return this;
  }

  // ---------------------------------------------------------------------------
  // Scene parts
  // ---------------------------------------------------------------------------
  buildLights() {
    const group = new THREE.Group();
    group.name = 'SceneLighting';
    const key = new THREE.DirectionalLight(0xfff6ee, 1.5);     // soft neutral key, front
    key.position.set(-1.2, 3.2, 3.6);
    key.castShadow = true;
    const sm = key.shadow;
    sm.mapSize.set(this.isMobile() ? 1024 : 2048, this.isMobile() ? 1024 : 2048);
    sm.camera.left = -2.2;
    sm.camera.right = 2.2;
    sm.camera.top = 1.8;
    sm.camera.bottom = -1.2;
    sm.camera.near = 1;
    sm.camera.far = 9;
    sm.radius = 6;
    sm.bias = -0.0004;
    sm.normalBias = 0.01;
    const rimL = new THREE.DirectionalLight(0xff7a2a, 1.6);    // warm back light
    rimL.position.set(-2.6, 1.6, -3.2);
    const rimR = new THREE.DirectionalLight(0xff8a3a, 1.2);
    rimR.position.set(2.8, 1.8, -3.0);
    const top = new THREE.DirectionalLight(0xffffff, 0.5);     // soft fill from above
    top.position.set(0.3, 5, 0.6);
    const amb = new THREE.HemisphereLight(0xffffff, 0x1a0d06, 0.25);
    group.add(key, key.target, rimL, rimR, top, amb);
    this.scene.add(group);
    this.keyLight = key;
  }

  buildDesk() {
    const W = 14;
    const D = 1.7;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(W, DESK_T, D), this.materials.desk);
    desk.name = 'MetalDesk';
    desk.position.set(0, -DESK_T / 2, D / 2 - 1.0);
    desk.receiveShadow = true;
    this.scene.add(desk);
    this.deskFrontZ = D - 1.0;
    // Glossy top: a faint, blurred mirror image of what stands on the desk.
    const size = this.isMobile() ? 512 : 1024;
    this.reflector = new Reflector(new THREE.PlaneGeometry(W, D), {
      textureWidth: size, textureHeight: size, clipBias: 0.002, shader: DESK_REFLECTION,
    });
    this.reflector.material.transparent = true;
    this.reflector.material.blending = THREE.AdditiveBlending;
    this.reflector.material.depthWrite = false;
    this.reflector.rotation.x = -Math.PI / 2;
    this.reflector.position.set(0, 0.0004, D / 2 - 1.0);
    this.reflector.renderOrder = 0;
    this.scene.add(this.reflector);
    // A crisp front edge catching the light, then the thick front sinks into the page colour.
    const fade = new THREE.Mesh(new THREE.PlaneGeometry(W, DESK_T), new THREE.MeshBasicMaterial({ map: deskFadeTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    fade.position.set(0, -DESK_T / 2, this.deskFrontZ + 0.001);
    this.scene.add(fade);
  }

  buildMonitor(screenTexture) {
    // Hierarchy: Monitor (fixed base) > swivel (turns on the column) > tilt (hinge) > head.
    const root = new THREE.Group();
    root.name = 'Monitor';
    this.scene.add(root);
    this.monitorRoot = root;
    this.swivel = new THREE.Group();
    this.swivel.position.set(0, 0, NECK_Z);
    root.add(this.swivel);
    this.tilt = new THREE.Group();
    this.tilt.position.set(0, HINGE_Y, 0);
    this.swivel.add(this.tilt);
    const monitor = new THREE.Group();
    monitor.position.set(0, -HINGE_Y, -NECK_Z);
    this.tilt.add(monitor);
    this.monitor = monitor;
    const y0 = LIFT;

    const body = new THREE.Mesh(slab(BODY_W, BODY_H, BODY_D, BODY_R, 0.006, 4), this.materials.aluminium);
    body.name = 'MonitorBody';
    body.position.set(0, y0 + BODY_H / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    monitor.add(body);
    // Back cover: a slightly smaller rounded shell, so the side profile has depth.
    const back = new THREE.Mesh(slab(BODY_W - 0.09, BODY_H - 0.09, 0.03, BODY_R, 0.01, 4), this.materials.aluminium);
    back.position.set(0, y0 + BODY_H / 2, -BODY_D / 2 - 0.012);
    back.castShadow = true;
    monitor.add(back);

    // Display: the pixel canvas, nearest-neighbour, filling the whole glass.
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.magFilter = THREE.NearestFilter;
    screenTexture.minFilter = THREE.NearestFilter;
    screenTexture.generateMipmaps = false;
    const glassY = y0 + MARGIN + PANEL_H + 0.012 + GLASS_H / 2;
    const display = new THREE.Mesh(flatRounded(GLASS_W, GLASS_H, 0.03), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }));
    display.name = 'MonitorDisplay';
    display.position.set(0, glassY, FRONT_Z + 0.0006);
    display.userData.part = 'screen';
    monitor.add(display);
    this.parts.screen = display;
    this.screenTexture = screenTexture;

    // Glass: a separate glossy sheet over the display. Black diffuse + additive blending means
    // it only adds soft reflections; the pixels underneath stay fully readable.
    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x000000, metalness: 0, roughness: 0.05,
      envMapIntensity: 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    if (this.glassEnv) this.glassMaterial.envMap = this.glassEnv;
    const glass = new THREE.Mesh(flatRounded(GLASS_W, GLASS_H, 0.03), this.glassMaterial);
    glass.name = 'MonitorGlass';
    glass.position.set(0, glassY, FRONT_Z + 0.0022);
    glass.renderOrder = 2;
    monitor.add(glass);
    const sheen = new THREE.Mesh(flatRounded(GLASS_W, GLASS_H, 0.03), new THREE.MeshBasicMaterial({
      map: glassSheenTexture(), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    sheen.name = 'MonitorGlassSheen';
    sheen.position.set(0, glassY, FRONT_Z + 0.0026);
    sheen.renderOrder = 3;
    monitor.add(sheen);

    // Control panel: black matte plastic, flush with the front.
    const panelGroup = new THREE.Group();
    panelGroup.name = 'ControlPanel';
    monitor.add(panelGroup);
    const panelY = y0 + MARGIN + PANEL_H / 2;
    const plate = new THREE.Mesh(slab(GLASS_W, PANEL_H, 0.004, 0.04, 0.0012, 2), this.materials.panel);
    plate.position.set(0, panelY, FRONT_Z - 0.0005);
    plate.receiveShadow = true;
    panelGroup.add(plate);
    this.panelY = panelY;

    // Buttons: [<] [>] [● GAME] [● PROJECTS] [CONTACT US], same height, radius and chamfer,
    // equal gaps and equal outer margins (the vertical margin).
    const outer = 0.022;
    const names = ['btn_prev', 'btn_next', 'btn_game', 'btn_cases', 'btn_contact'];
    const titles = ['ButtonPrevious', 'ButtonNext', 'ButtonGame', 'ButtonProjects', 'ButtonContact'];
    // Slots: [x centre, y centre, width] per button.
    const slots = [];
    if (PORTRAIT) {
      const full = GLASS_W - 2 * outer;
      const half = (full - BTN_GAP) / 2;
      const top = y0 + MARGIN + PANEL_H - outer - BTN_H / 2;
      const rowY = (k) => top - k * (BTN_H + BTN_GAP);
      slots.push([-half / 2 - BTN_GAP / 2, rowY(0), half], [half / 2 + BTN_GAP / 2, rowY(0), half]);
      slots.push([-half / 2 - BTN_GAP / 2, rowY(1), half], [half / 2 + BTN_GAP / 2, rowY(1), half]);
      slots.push([0, rowY(2), full]);
    } else {
      const room = GLASS_W - 2 * outer - 4 * BTN_GAP;
      const ratios = [0.42, 0.42, 0.62, 0.62, 0.8];
      const unit = room / ratios.reduce((a, b) => a + b, 0);
      let x = -GLASS_W / 2 + outer;
      ratios.forEach((k) => {
        slots.push([x + (k * unit) / 2, panelY, k * unit]);
        x += k * unit + BTN_GAP;
      });
    }
    const widths = slots.map((sl) => sl[2]);
    const baseZ = FRONT_Z + 0.0015 + BTN_D / 2;
    names.forEach((name, i) => {
      const w = widths[i];
      const mat = name === 'btn_contact' ? this.materials.contact.clone() : this.materials.button.clone();
      const btn = new THREE.Mesh(slab(w, BTN_H, BTN_D, BTN_R, 0.0045, 3), mat);
      btn.name = titles[i];
      btn.position.set(slots[i][0], slots[i][1], baseZ);
      btn.castShadow = true;
      btn.receiveShadow = true;
      btn.userData.part = name;
      btn.userData.baseZ = baseZ;
      btn.userData.baseColor = mat.color.clone();
      btn.userData.w = w;
      panelGroup.add(btn);
      this.parts[name] = btn;
      this.press[name] = { v: 0, from: 0, to: 0, t: 1, dur: 1, hover: 0, hoverTarget: 0, held: false, latch: 0 };
    });

    // Labels and icons on the button faces (children, so they press with the button).
    const face = BTN_D / 2 + 0.0004;
    const decal = (part, key, w, h, xOff = 0) => {
      const canvas = document.createElement('canvas');
      canvas.height = 128;
      canvas.width = Math.round((128 * w) / h);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      mesh.position.set(xOff, 0, face);
      mesh.userData.part = part;
      mesh.userData.label = true;
      this.parts[part].add(mesh);
      this.labels[key] = { canvas, tex, mesh };
    };
    decal('btn_prev', 'prev', BTN_H * 1.1, BTN_H * 0.9);
    decal('btn_next', 'next', BTN_H * 1.1, BTN_H * 0.9);
    // Portrait buttons are wide: the lamp and the word sit together near the middle.
    const ledX = PORTRAIT ? -0.11 : -widths[2] / 2 + 0.046;
    const capW = PORTRAIT ? 0.3 : widths[2] - 0.1;
    const capX = PORTRAIT ? 0.06 : 0.024;
    decal('btn_game', 'game', capW, BTN_H * 0.62, capX);
    decal('btn_cases', 'cases', capW, BTN_H * 0.62, capX);
    decal('btn_contact', 'contact', Math.min(widths[4] * 0.9, 0.5), BTN_H * 0.62);
    drawChevron(this.labels.prev.canvas, -1, '#d9d6d2');
    drawChevron(this.labels.next.canvas, 1, '#d9d6d2');
    this.labels.prev.tex.needsUpdate = true;
    this.labels.next.tex.needsUpdate = true;

    // Indicator lamps: tiny domes left of GAME / PROJECTS, orange when that mode is on.
    this.leds = {};
    ['btn_game', 'btn_cases'].forEach((name) => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: 0.3, metalness: 0, emissive: 0xff7a1a, emissiveIntensity: 0 });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      led.rotation.x = Math.PI / 2;
      led.position.set(ledX, 0, face - 0.0004);
      led.userData.part = name;
      this.parts[name].add(led);
      this.leds[name] = mat;
    });
    this.monitorBase = { y0, glassY };
  }

  buildStand() {
    const stand = new THREE.Group();
    stand.name = 'MonitorStand';
    this.monitorRoot.add(stand);
    // The column and the base stay put; only the head swivels and tilts on top of it.
    const neckH = LIFT + BODY_H * 0.55;
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.3, neckH, 0.03, 4, 0.01), this.materials.aluminium);
    neck.position.set(0, neckH / 2 + 0.01, NECK_Z);
    stand.add(neck);
    neck.castShadow = true;
    neck.receiveShadow = true;
    const base = new THREE.Mesh(slab(0.62, 0.26, 0.014, 0.04, 0.003, 3), this.materials.aluminium);
    base.rotation.x = -Math.PI / 2;
    base.position.set(0, 0.006, -0.035);
    base.castShadow = true;
    base.receiveShadow = true;
    stand.add(base);
  }

  // Soft contact shadows on the desk (the shadow map adds the directional ones).
  buildBlobShadows() {
    const tex = blobShadowTexture();
    const make = (w, d, opacity) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity, toneMapped: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.0008;
      m.renderOrder = 1;
      this.scene.add(m);
      return m;
    };
    const stand = make(1.0, 0.4, 0.75);
    stand.position.z = -0.03;
    this.robotShadow = make(0.3, 0.24, 0.8);
    this.diffuserShadow = make(0.2, 0.2, 0.8);
  }

  // ---------------------------------------------------------------------------
  // Labels, modes, presses
  // ---------------------------------------------------------------------------
  setLabels({ game, cases, contact, mode }) {
    if (!this.labels.game) return;
    const on = '#f4f1ec';
    const off = 'rgba(200, 195, 190, 0.66)';
    // All three labels share one font size: CONTACT US's, unless a word needs less to fit.
    const fitPx = (canvas, text) => {
      const g = canvas.getContext('2d');
      let px = Math.round(canvas.height * 0.52);
      g.font = `500 ${px}px ${LABEL_FONT}`;
      const w = Array.from(text.toLocaleUpperCase()).reduce((a, ch) => a + g.measureText(ch).width + px * 0.06, 0);
      if (w > canvas.width * 0.92) px = Math.floor(px * canvas.width * 0.92 / w);
      return px;
    };
    const px = Math.min(
      fitPx(this.labels.game.canvas, game),
      fitPx(this.labels.cases.canvas, cases),
      fitPx(this.labels.contact.canvas, contact),
    );
    drawLabel(this.labels.game.canvas, game, { color: mode === 'game' ? on : off, align: 'left', weight: 500, px });
    drawLabel(this.labels.cases.canvas, cases, { color: mode === 'cases' ? on : off, align: 'left', weight: 500, px });
    drawLabel(this.labels.contact.canvas, contact, { color: '#ffffff', weight: 500, px });
    ['game', 'cases', 'contact'].forEach((k) => { this.labels[k].tex.needsUpdate = true; });
    this.needsRender = true;
  }

  setMode(mode, instant = false) {
    this.mode = mode;
    ['btn_game', 'btn_cases'].forEach((name) => {
      const p = this.press[name];
      if (!p) return;
      p.latch = (name === 'btn_game') === (mode === 'game') ? 1 : 0;
      this.retarget(name, instant);
      this.leds[name].emissiveIntensity = p.latch ? 2.4 : 0;
      this.leds[name].color.set(p.latch ? 0xff7a1a : 0x2b2420);
    });
    this.needsRender = true;
  }

  retarget(name, instant = false) {
    const p = this.press[name];
    const to = Math.max(p.latch, p.held ? 1 : 0);
    if (p.to === to && (p.t < 1 || p.v === to)) return;
    p.from = p.v;
    p.to = to;
    p.t = 0;
    const latchKind = name === 'btn_game' || name === 'btn_cases';
    p.dur = to > p.v ? PRESS_MS * (latchKind ? 1.6 : 1) : RELEASE_MS * (latchKind ? 1.7 : 1);
    if (instant || this.reducedMotion) {
      p.t = 1;
      p.v = to;
      this.applyPress(name, p);
    }
    this.needsRender = true;
  }

  hold(name, held) {
    const p = this.press[name];
    if (!p) return;
    p.held = held;
    this.retarget(name);
    if (held && !this.reducedMotion) {
      // A press pushes the head in at that spot: the bottom goes back, the pressed side too.
      // It stays pushed in for as long as the button is held, and comes back on release.
      const x = this.parts[name].position.x;
      this.monPress.pitch = 0.075;
      this.monPress.yaw = Math.sign(x) * Math.min(1, Math.abs(x) * 2) * 0.06;
    } else if (!held && !Object.values(this.press).some((q) => q.held)) {
      this.monPress.pitch = 0;
      this.monPress.yaw = 0;
    }
  }

  // Keyboard / mirror-control activation: the same physical press and release.
  flash(name) {
    if (name === 'switch_track') return;    // the mode buttons latch through setMode()
    this.hold(name, true);
    setTimeout(() => this.hold(name, false), PRESS_MS + 40);
  }

  applyPress(name, p) {
    const btn = this.parts[name];
    if (!btn || name === 'screen') return;
    const latchKind = name === 'btn_game' || name === 'btn_cases';
    const depth = latchKind ? LATCH_DEPTH + (p.held && p.latch ? 0.0012 : 0) : PRESS_DEPTH;
    btn.position.z = btn.userData.baseZ - p.v * depth;
    const k = 1 - 0.14 * p.v + (name === 'btn_contact' ? 0.07 : 0.12) * p.hover;
    btn.material.color.copy(btn.userData.baseColor).multiplyScalar(k);
  }

  // ---------------------------------------------------------------------------
  // Framing. The whole composition is anchored at the desk: desktop keeps the old TV's
  // proportions on the hero grid, mobile fits the monitor and its two neighbours.
  // ---------------------------------------------------------------------------
  layout() {
    const rect = this.stage.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const mobile = this.isMobile();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    this.renderer.setSize(w, h, false);

    const cell = parseFloat(getComputedStyle(this.hero).getPropertyValue('--tvh-cell')) || w / 12;
    let ppu;
    let ax;
    let deskY;
    if (PORTRAIT) {
      // The monitor fills 80 % of the width and its top sits 100 px under the menu.
      ppu = w * 0.8;
      ax = w / 2;
      deskY = Math.min(h - 20, 100 + (LIFT + BODY_H) * ppu * 1.02);
      this.robot.group.scale.setScalar(1.16);
      this.robot.setZone({ x0: -0.4, x1: -0.3, z0: 0.12, z1: 0.24 }, this.robotPlaced ? null : { x: -0.33, z: 0.16 });
      this.diffuser.group.scale.setScalar(1.96);
      this.diffuser.group.position.set(0.34, 0, -0.17);   // behind the column: the reeds rise behind the monitor
    } else {
      ppu = cell * 3.55;
      ax = w / 2;
      deskY = Math.min(h - 8, cell * 5.3);
      this.robot.group.scale.setScalar(1.5);
      this.robot.setZone({ x0: -1.2, x1: -1.1, z0: 0.08, z1: 0.3 }, this.robotPlaced ? null : { x: -1.13, z: 0.16 });
      this.diffuser.group.scale.setScalar(2.24);
      this.diffuser.group.position.set(1.24, 0, 0.08);
    }
    this.robotPlaced = true;
    this.ppu = ppu;
    this.frame = { w, h, ax, deskY };
    if (PORTRAIT) {
      // Perspective moves the top a little: measure where the monitor's top edge lands and
      // shift the frame so it sits exactly 100 px under the menu (the top of the stage).
      this.applyCamera();
      const top = new THREE.Vector3(0, LIFT + BODY_H, FRONT_Z).project(this.camera);
      const topY = (-top.y * 0.5 + 0.5) * h;
      this.frame.deskY += 100 - topY;
    }
    const dpr = this.renderer.getPixelRatio();
    this.reflector?.getRenderTarget().setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
    if (this.reflector) this.reflector.material.uniforms.texel.value.set(2 / (w * dpr), 2 / (h * dpr));
    this.applyCamera();
    this.needsRender = true;
    this.hitZonesDirty = true;
  }

  applyCamera() {
    const { w, h, ax, deskY } = this.frame;
    const fov = 20;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dist = h / 2 / (this.ppu * tanHalf);
    const target = new THREE.Vector3(0, SCENE_TARGET_Y, 0);
    const pitch0 = THREE.MathUtils.degToRad(3.6);
    const yaw = this.orbit.yaw;
    const pitch = pitch0 + this.orbit.pitch;
    this.camera.fov = fov;
    this.camera.aspect = w / h;
    this.camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    this.camera.lookAt(target);
    // Shift the image so the target lands where the layout wants it (the desk line at deskY).
    const shiftX = ax - w / 2;
    const shiftY = deskY - SCENE_TARGET_Y * this.ppu - h / 2;
    this.camera.setViewOffset(w, h, -shiftX, -shiftY, w, h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  // ---------------------------------------------------------------------------
  // Pointer (InteractionController): raycasts against the buttons, the display and the robot.
  // ---------------------------------------------------------------------------
  pickables() {
    if (!this._pickables) {
      const list = [];
      Object.values(this.parts).forEach((p) => p.traverse((m) => { if (m.isMesh && !m.userData.label) list.push(m); }));
      list.push(...this.robot.meshes);
      this._pickables = list;
    }
    return this._pickables;
  }

  setNdc(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  }

  pick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const cast = (dx, dy) => {
      this.ndc.set(((event.clientX + dx - rect.left) / rect.width) * 2 - 1, -((event.clientY + dy - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.ndc, this.camera);
      return this.raycaster.intersectObjects(this.pickables(), false)[0] || null;
    };
    let hit = cast(0, 0);
    if (!hit && event.pointerType === 'touch') {
      const r = 14;
      for (const [dx, dy] of [[0, -r], [0, r], [-r, 0], [r, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) {
        hit = cast(dx, dy);
        if (hit && hit.object.userData.part !== 'screen') break;
        hit = null;
      }
    }
    if (!hit) return null;
    const part = hit.object.userData.part;
    // GAME / PROJECTS keep the old segmented-control contract with tv-hero.js.
    if (part === 'btn_game' || part === 'btn_cases') return { name: 'switch_track', part, segment: part === 'btn_game' ? 'game' : 'cases' };
    const result = { name: part, part, point: hit.point };
    if (part === 'screen' && hit.uv) result.uv = { x: hit.uv.x, y: 1 - hit.uv.y };
    return result;
  }

  isInert(hit) {
    return hit && hit.name === 'switch_track' && hit.segment === this.mode;
  }

  bindPointer() {
    const canvas = this.canvas;

    canvas.addEventListener('pointermove', (event) => {
      if (this.down) {
        const hit = this.pick(event);
        const same = hit && hit.part === this.down.part && !this.isInert(hit);
        if (!same && !this.down.cancelled && this.down.name !== 'screen' && this.down.name !== 'robot') {
          this.down.cancelled = true;
          this.hold(this.down.part, false);
        }
        return;
      }
      if (event.pointerType !== 'mouse') return;
      const hit = this.pick(event);
      // Stroking the robot with the cursor tickles it.
      if (hit?.name === 'robot' && this.strokeFrom) {
        this.robot.stroke(Math.hypot(event.clientX - this.strokeFrom.x, event.clientY - this.strokeFrom.y));
      }
      this.strokeFrom = { x: event.clientX, y: event.clientY };
      const inert = this.isInert(hit);
      const action = hit && hit.name === 'screen' ? this.onHover('screen', hit.uv) : this.onHover(null);
      const interactive = Boolean(hit && !inert && (hit.name !== 'screen' || action));
      this.setHovered(hit && !inert && hit.name !== 'screen' ? hit.part : null);
      canvas.style.cursor = interactive ? 'pointer' : '';
      document.body.classList.toggle('is-interactive', interactive);
    });

    canvas.addEventListener('pointerleave', () => {
      if (this.down) return;
      this.setHovered(null);
      this.onHover(null);
      canvas.style.cursor = '';
      document.body.classList.remove('is-interactive');
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (!this.model || this.down || (event.button !== undefined && event.button !== 0)) return;
      const hit = this.pick(event);
      if (!hit || this.isInert(hit)) return;
      if (hit.name === 'robot') {
        this.robot.poke(hit.point);
        this.needsRender = true;
        return;
      }
      this.down = { ...hit, id: event.pointerId, x: event.clientX, y: event.clientY };
      try { canvas.setPointerCapture(event.pointerId); } catch { /* synthetic events */ }
      if (hit.name === 'screen') {
        if (this.onScreenDown(hit.uv, event.pointerType)) this.down.consumed = true;
      } else {
        this.hold(hit.part, true);
      }
    });

    const finish = (event, fire) => {
      const start = this.down;
      if (!start || (event && event.pointerId !== undefined && start.id !== undefined && event.pointerId !== start.id)) return;
      this.down = null;
      try { canvas.releasePointerCapture(start.id); } catch { /* already released */ }
      if (start.name !== 'screen') this.hold(start.part, false);
      if (!fire || start.cancelled || start.consumed) return;
      if (start.name === 'screen' && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 14) return;
      const hit = this.pick(event);
      if (!hit || hit.part !== start.part || this.isInert(hit)) return;
      this.onAction(start.name, hit.uv, hit.segment);
    };
    canvas.addEventListener('pointerup', (event) => finish(event, true));
    canvas.addEventListener('pointercancel', (event) => finish(event, false));
    canvas.addEventListener('lostpointercapture', (event) => {
      if (this.down && this.down.id === event.pointerId) finish(event, false);
    });
    window.addEventListener('blur', () => finish(null, false));

    // Page-wide input: wakes the robot, drives the parallax and the cursor tracking.
    const wake = () => this.robot?.activity();
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((type) => window.addEventListener(type, wake, { passive: true }));
    window.addEventListener('pointermove', (event) => {
      wake();
      const hero = this.hero.getBoundingClientRect();
      const inside = event.clientX >= hero.left && event.clientX <= hero.right && event.clientY >= hero.top && event.clientY <= hero.bottom;
      this.pointer.inside = inside;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.moved = true;
      this.pointer.type = event.pointerType;
      if (this.reducedMotion || event.pointerType !== 'mouse') return;
      if (!inside) {
        this.monCursor.yaw = 0;
        this.monCursor.pitch = 0;
        return;
      }
      // Only the monitor (and the robot) turn toward the cursor; the desk and camera stay put.
      const nx = THREE.MathUtils.clamp((event.clientX - (hero.left + hero.width / 2)) / (hero.width / 2), -1, 1);
      const ny = THREE.MathUtils.clamp((event.clientY - (hero.top + hero.height * 0.4)) / (hero.height / 2), -1, 1);
      this.monCursor.yaw = nx * MON_YAW;
      this.monCursor.pitch = ny * MON_PITCH;
    }, { passive: true });
    const settle = () => {
      this.monCursor.yaw = 0;
      this.monCursor.pitch = 0;
      this.pointer.inside = false;
    };
    // Any "contact us" control on the page makes the robot happy too.
    document.addEventListener('pointerover', (event) => {
      this.siteContactHover = Boolean(event.target instanceof Element && event.target.closest('[data-open-form]'));
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', settle);
    window.addEventListener('blur', settle);
  }

  setHovered(part) {
    if (this.hovered === part) return;
    if (this.hovered && this.press[this.hovered]) this.press[this.hovered].hoverTarget = 0;
    this.hovered = part;
    if (part && this.press[part]) this.press[part].hoverTarget = 1;
    this.needsRender = true;
  }

  // Screen-space rectangles of the controls, for the keyboard mirror buttons.
  hitZones() {
    const zones = {};
    if (!this.model) return zones;
    const rect = this.canvas.getBoundingClientRect();
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    const project = (objs) => {
      let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
      objs.forEach((obj) => {
        box.setFromObject(obj);
        for (let i = 0; i < 8; i += 1) {
          v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(this.camera);
          const x = (v.x * 0.5 + 0.5) * rect.width;
          const y = (-v.y * 0.5 + 0.5) * rect.height;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
      });
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    };
    ['btn_prev', 'btn_next', 'btn_contact', 'screen'].forEach((n) => { zones[n] = project([this.parts[n]]); });
    zones.switch_track = project([this.parts.btn_game, this.parts.btn_cases]);
    return zones;
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------
  onTick(fn) {
    this.tickHandlers.push(fn);
  }

  setActive(active) {
    this.active = active;
    if (active) this.start();
  }

  start() {
    if (this.raf || !this.active || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  // Where the robot should look: a point along the cursor ray, a little in front of it.
  cursorLookPoint() {
    if (!this.pointer.inside || this.pointer.type !== 'mouse') return null;
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((this.pointer.x - rect.left) / rect.width) * 2 - 1, -((this.pointer.y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(this.robot.group.position.z + 1.4));
    const p = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, p) ? p : null;
  }

  updateDiffuser(dt) {
    const d = this.diffuser;
    if (this.pointer.moved && this.pointer.inside && this.pointer.type === 'mouse') {
      const rect = this.canvas.getBoundingClientRect();
      this.ndc.set(((this.pointer.x - rect.left) / rect.width) * 2 - 1, -((this.pointer.y - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.ndc, this.camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -d.group.position.z);
      const p = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(plane, p)) {
        if (this.pointer.last) {
          this.pointer.vel.copy(p).sub(this.pointer.last).divideScalar(Math.max(dt, 1 / 120));
          d.group.updateMatrixWorld();
          d.push(this.raycaster.ray, this.pointer.vel);
        }
        this.pointer.last = p;
      }
      this.pointer.moved = false;
    } else if (!this.pointer.inside) {
      this.pointer.last = null;
    }
    return d.update(dt);
  }

  loop(now) {
    this.raf = 0;
    if (!this.active || document.hidden) return;
    const mobile = this.isMobile();
    if (mobile && now - this.lastFrame < 1000 / 31) {
      this.raf = requestAnimationFrame((t) => this.loop(t));
      return;
    }
    this.lastFrame = now;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;

    for (const fn of this.tickHandlers) {
      if (fn(dt, now) === true) this.needsRender = true;
    }

    if (this.model) {
      // The monitor swivels on its column and tilts on its hinge (cursor + press kicks).
      this.mon.yaw.target = this.monCursor.yaw + this.monPress.yaw;
      this.mon.pitch.target = this.monCursor.pitch + this.monPress.pitch;
      const movedYaw = this.mon.yaw.step(dt);
      const movedPitch = this.mon.pitch.step(dt);
      if (movedYaw || movedPitch) {
        this.swivel.rotation.y = this.mon.yaw.v;
        this.tilt.rotation.x = this.mon.pitch.v;
        this.hitZonesDirty = true;
      }

      for (const [name, p] of Object.entries(this.press)) {
        let changed = false;
        if (p.t < 1) {
          p.t = Math.min(1, p.t + (dt * 1000) / p.dur);
          const e = p.to > p.from ? easeOutQuad(p.t) : easeOutCubic(p.t);
          p.v = p.from + (p.to - p.from) * e;
          changed = true;
        }
        const h0 = p.hover;
        p.hover += (p.hoverTarget - p.hover) * (1 - Math.exp(-dt * 14));
        if (Math.abs(p.hover - h0) > 1e-3) changed = true;
        if (changed) this.applyPress(name, p);
      }

      // Robot: context for its controller.
      const r = this.robot;
      const headScreen = r.headPivot.getWorldPosition(new THREE.Vector3()).project(this.camera);
      const rect = this.canvas.getBoundingClientRect();
      const hx = rect.left + (headScreen.x * 0.5 + 0.5) * rect.width;
      const hy = rect.top + (-headScreen.y * 0.5 + 0.5) * rect.height;
      const near = this.pointer.inside && this.pointer.type === 'mouse'
        && Math.hypot(this.pointer.x - hx, this.pointer.y - hy) < (mobile ? 90 : 150);
      const watch = new THREE.Vector3(0, this.monitorBase.glassY, FRONT_Z).applyMatrix4(this.monitor.matrixWorld);
      r.update(dt, {
        look: this.cursorLookPoint(),
        pointerNear: near,
        hoverRobot: this.hovered === 'robot',
        hoverContact: this.hovered === 'btn_contact' || this.siteContactHover,
        gameRunning: this.gameRunning,
        watch,
      });
      this.robotShadow.position.set(r.group.position.x, 0.0008, r.group.position.z + 0.01);
      this.robotShadow.scale.setScalar(r.group.scale.x);
      this.diffuserShadow.position.set(this.diffuser.group.position.x, 0.0009, this.diffuser.group.position.z + 0.01);
      this.diffuserShadow.scale.setScalar(this.diffuser.group.scale.x);
      this.updateDiffuser(dt);

      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
  }
}
