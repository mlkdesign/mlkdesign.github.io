// MLK.STUDIO TV — 3D scene: the Blender-built GLB, PBR materials (supplied bronze and podium
// textures plus procedural micro detail), studio reflections built around the Poly Haven HDRI,
// mechanical buttons (raycast), the CRT screen and cursor parallax. One requestAnimationFrame
// loop drives the TV, the screen and the game.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const INTERACTIVE = ['btn_prev', 'btn_next', 'switch_track', 'switch_knob', 'btn_contact', 'screen'];
const BODY_HEIGHT = 1.148;         // feet + body, model units (body width = 1)
const FRONT_Z = 0.37;              // front plane used for framing
const SCREEN_SIZE = 0.68;
const KNOB_TRAVEL = 0.162;
const MAX_TILT_X = THREE.MathUtils.degToRad(6);
const MAX_TILT_Y = THREE.MathUtils.degToRad(10);
const PRESS_DEPTH = 0.005;         // ~2 mm on a 40 cm wide set
const PRESS_MS = 75;
const RELEASE_MS = 120;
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

// Label decals in the site's Noto Sans (assets/fonts/NotoSans-300.woff2), drawn at high
// resolution with tracking. A thin stroke of the same colour gives the slightly heavier
// look of the reference without switching to another font.
const LABEL_FONT = '"Noto Sans"';
function drawLabel(canvas, text, { color, size = 0.5, tracking = 0.12, weight = 300, stroke = 0.055 }) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!text) return;
  const chars = Array.from(text.toLocaleUpperCase());
  // A long word (PROJECTS, ПРОЄКТИ) shrinks to fit its button instead of running off it.
  const measure = (px) => {
    g.font = `${weight} ${px}px ${LABEL_FONT}`;
    const spacing = px * tracking;
    const widths = chars.map((ch) => g.measureText(ch).width);
    return { px, spacing, widths, total: widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1) };
  };
  let fit = measure(Math.round(canvas.height * size));
  const room = canvas.width * 0.84;
  if (fit.total > room) fit = measure(Math.floor(fit.px * room / fit.total));
  const { px, spacing, widths, total } = fit;
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = px * stroke;
  g.lineJoin = 'round';
  g.textBaseline = 'alphabetic';
  const metrics = g.measureText('H');
  const capHeight = metrics.actualBoundingBoxAscent || px * 0.714;
  let x = (canvas.width - total) / 2;
  const y = (canvas.height + capHeight) / 2;
  chars.forEach((ch, i) => {
    g.fillText(ch, x, y);
    g.strokeText(ch, x, y);
    x += widths[i] + spacing;
  });
}

// Soft contact shadow for a control: a blurred rounded rectangle.
function makeContactShadow(aspect) {
  const h = 64;
  const w = Math.round(h * aspect);
  const c = document.createElement('canvas');
  c.width = w + 48;
  c.height = h + 48;
  const g = c.getContext('2d');
  g.filter = 'blur(9px)';
  g.fillStyle = 'rgba(0, 0, 0, 1)';
  const r = 14;
  const x = 24;
  const y = 28;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, scaleX: c.width / w, scaleY: c.height / h };
}

// Studio reflections: the Poly Haven HDRI as a dimmed dome plus soft boxes placed where the
// reference shows highlights (top corners of the glass, soft warm strips on the sides). It is
// pre-filtered once into an environment map; the page background is never touched.
function buildStudioEnvironment(renderer, hdr, { glass = false } = {}) {
  const scene = new THREE.Scene();
  const disposables = [];
  if (hdr) {
    hdr.mapping = THREE.UVMapping;
    const domeGeo = new THREE.SphereGeometry(30, 48, 24);
    const domeMat = new THREE.MeshBasicMaterial({ map: hdr, side: THREE.BackSide, color: new THREE.Color(0.3, 0.28, 0.26) });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.rotation.y = 2.1;   // keeps the HDRI soft box off the axis behind the camera
    scene.add(dome);
    disposables.push(domeGeo, domeMat);
  }
  // Behind the camera: a black flag for the glass (its middle stays dark for the text), a broad
  // warm fill for the metal (front faces get the soft bronze sheen of the reference).
  const flagGeo = new THREE.PlaneGeometry(glass ? 7 : 9, glass ? 5 : 6);
  const flagMat = new THREE.MeshBasicMaterial({
    color: glass ? new THREE.Color(0x000000) : new THREE.Color(0xffd9bb).multiplyScalar(0.75),
    side: THREE.DoubleSide,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0, 0.6, 7);
  scene.add(flag);
  disposables.push(flagGeo, flagMat);
  const panel = (w, h, color, strength, x, y, z) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0.6, 0);
    scene.add(mesh);
    disposables.push(geo, mat);
  };
  panel(3.0, 1.5, 0xfff1e4, 6.0, -2.6, 3.6, 3.4);   // key soft box, upper left front
  panel(2.2, 1.1, 0xffe8d2, 3.6, 2.8, 3.4, 3.0);    // fill soft box, upper right front
  panel(1.1, 4.2, 0xffb27a, 1.3, -4.4, 1.3, -0.6);  // warm side strip, left
  panel(0.9, 3.2, 0xffa468, 0.8, 4.4, 1.7, -1.2);   // warm side strip, right
  panel(7, 0.7, 0xfff6ee, 0.55, 0, 5.4, 0.6);       // overhead
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.015).texture;
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return env;
}

const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

export class TVController {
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

    // Throws when WebGL is unavailable; the page shows the static fallback then.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(18, 1, 0.1, 60);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    this.parts = {};
    this.press = {};
    this.knob = { x: 0, v: 0, target: 0 };
    this.mode = 'cases';
    this.hovered = null;
    this.down = null;
    this.active = true;
    this.needsRender = true;
    this.lastRender = 0;
    this.lastFrame = 0;
    this.labels = {};

    // Direct lights add the soft warm edge highlights; reflections come from the studio env.
    const key = new THREE.DirectionalLight(0xffe9d6, 1.1);
    key.position.set(-3, 4, 5);
    const rimL = new THREE.DirectionalLight(0xffa25e, 0.9);
    rimL.position.set(-5, 1.8, -2.2);
    const rimR = new THREE.DirectionalLight(0xffb27a, 0.55);
    rimR.position.set(5, 2.8, -1.6);
    const top = new THREE.DirectionalLight(0xfff3ea, 0.45);
    top.position.set(0.5, 6, 1.5);
    this.scene.add(key, rimL, rimR, top);

    this.bindPointer();
  }

  async load({ modelUrl, hdrUrl, bodyTextureUrl, podiumTextureUrl, screenTexture }) {
    const texLoader = new THREE.TextureLoader();
    const loadTex = (url) => (url ? texLoader.loadAsync(url).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    }).catch(() => null) : Promise.resolve(null));
    const texturesPromise = Promise.all([loadTex(bodyTextureUrl), loadTex(podiumTextureUrl)]);

    const envPromise = new RGBELoader().loadAsync(hdrUrl).catch((error) => {
      console.warn('TV HDRI failed, studio panels only.', error);
      return null;
    }).then((hdr) => {
      this.scene.environment = buildStudioEnvironment(this.renderer, hdr);
      this.glassEnvironment = buildStudioEnvironment(this.renderer, hdr, { glass: true });
      if (this.screenMaterial) {
        this.screenMaterial.envMap = this.glassEnvironment;
        this.screenMaterial.needsUpdate = true;
      }
      hdr?.dispose();
      this.needsRender = true;
    });

    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
    this.model = gltf.scene;
    this.scene.add(this.model);
    this.root = this.model.getObjectByName('tv_root');
    this.podium = this.model.getObjectByName('podium');
    // The TV and its podium tilt together as one object.
    if (this.podium) this.root.attach(this.podium);

    const [bodyTex, podiumTex] = await texturesPromise;
    const maps = makeMetalMaps(this.isMobile() ? 256 : 512);
    const tune = {
      tv_body: { color: bodyTex ? '#ffffff' : '#463024', map: bodyTex, repeat: 0.55, metalness: 0.75, roughness: 0.38, env: 1.0, normal: 0.04 },
      tv_frame: { color: '#b7886a', metalness: 0.65, roughness: 0.32, env: 1.25, normal: 0.03 },
      tv_tunnel: { color: '#5c3f2f', metalness: 0.6, roughness: 0.4, env: 0.9 },
      tv_tray: { color: '#1a120e', metalness: 0.35, roughness: 0.5, env: 0.55, normal: 0.03 },
      tv_well: { color: '#0b0807', metalness: 0.0, roughness: 0.85, env: 0.25 },
      tv_button: { color: '#3b2d25', metalness: 0.45, roughness: 0.4, env: 0.95 },
      tv_switch_track: { color: '#2b211c', metalness: 0.4, roughness: 0.45, env: 0.85 },
      tv_switch_knob: { color: '#8e7a6c', metalness: 0.55, roughness: 0.36, env: 1.0 },
      tv_contact: { color: '#ff6a00', metalness: 0.0, roughness: 0.25, env: 0.3, emissive: '#ff7000', emissiveIntensity: 0.78, exact: true },
      tv_icon: { color: '#f2e8dc', metalness: 0.0, roughness: 0.5, env: 0.5, emissive: '#f2e8dc', emissiveIntensity: 0.18 },
      tv_rubber: { color: '#1a1411', metalness: 0.0, roughness: 0.7, env: 0.4 },
      tv_screw: { color: '#a8866c', metalness: 0.9, roughness: 0.32, env: 0.9 },
      tv_vent: { color: '#0b0806', metalness: 0.2, roughness: 0.8, env: 0.2 },
      tv_podium: { color: podiumTex ? '#ffffff' : '#211b18', map: podiumTex, repeat: 0.5, metalness: 0.5, roughness: 0.58, env: 0.5, normal: 0.03 },
    };
    const seen = new Set();
    this.model.traverse((obj) => {
      if (!obj.isMesh) return;
      const mat = obj.material;
      const t = tune[mat.name];
      if (!t || seen.has(mat)) return;
      seen.add(mat);
      mat.color.set(t.color);
      mat.metalness = t.metalness;
      mat.roughness = t.roughness;
      mat.envMapIntensity = t.env;
      if (t.map) {
        const map = t.map.clone();
        map.repeat.set(t.repeat, t.repeat);
        map.needsUpdate = true;
        mat.map = map;
      }
      if (t.emissive) {
        mat.emissive.set(t.emissive);
        mat.emissiveIntensity = t.emissiveIntensity;
      }
      // The CTA keeps its exact brand orange: film tone mapping would desaturate it.
      if (t.exact) mat.toneMapped = false;
      if (t.normal) {
        mat.roughnessMap = maps.roughness;
        mat.normalMap = maps.normal;
        mat.normalScale.set(t.normal, t.normal);
      }
      mat.needsUpdate = true;
    });

    // Interactive parts get their own material copies so hover/press only light that part.
    INTERACTIVE.forEach((name) => {
      const obj = this.model.getObjectByName(name);
      if (!obj) return;
      this.parts[name] = obj;
      obj.userData.baseZ = obj.position.z;
      obj.traverse((m) => {
        if (!m.isMesh) return;
        m.material = m.material.clone();
        m.userData.part = name;
        m.userData.baseColor = m.material.color.clone();
        m.userData.baseEnv = m.material.envMapIntensity;
        m.userData.baseEmissiveIntensity = m.material.emissiveIntensity;
      });
      this.press[name] = { v: 0, from: 0, to: 0, t: 1, dur: 1, hover: 0, hoverTarget: 0 };
    });
    const track = new THREE.Box3().setFromObject(this.parts.switch_track);
    this.trackCenterX = (track.min.x + track.max.x) / 2;

    this.setupScreen(screenTexture);
    this.addShadow();
    this.addLabels();
    this.addControlShadows();
    this.layout();

    await Promise.race([envPromise, new Promise((r) => setTimeout(r, 1500))]);
    this.needsRender = true;
    return this;
  }

  setupScreen(screenTexture) {
    const screen = this.parts.screen;
    const mesh = screen.isMesh ? screen : screen.children.find((c) => c.isMesh);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = 8;
    screenTexture.generateMipmaps = false;   // keep every dot crisp: no mip blur
    screenTexture.minFilter = THREE.LinearFilter;
    // glTF UVs have v = 0 at the top of the glass, which matches canvas rows directly.
    screenTexture.flipY = false;
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x090807,
      roughness: 0.18,
      metalness: 0,
      ior: 1.45,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
      emissive: 0xffffff,
      emissiveIntensity: 1.5,
      emissiveMap: screenTexture,
      envMapIntensity: 0.75,
    });
    this.screenUniforms = {
      uLines: { value: 110 },
      uTime: { value: 0 },
      uFlicker: { value: 1 },
    };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.screenUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uLines;
uniform float uTime;
uniform float uFlicker;`)
        .replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
  vec2 cc = vEmissiveMapUv - 0.5;
  float r2 = dot(cc, cc);
  vec2 cuv = 0.5 + cc * (1.0 + ${SCREEN_CURVE.toFixed(3)} * r2 * 4.0);
  float inside = step(0.0, cuv.x) * step(cuv.x, 1.0) * step(0.0, cuv.y) * step(cuv.y, 1.0);
  vec3 col = texture2D(emissiveMap, cuv).rgb;
  float scan = 0.8 + 0.2 * sin(cuv.y * 3.14159265 * uLines * 2.0);
  float vig = 1.0 - smoothstep(0.3, 0.74, length(cc));
  float grain = fract(sin(dot(floor(vEmissiveMapUv * 420.0) + floor(uTime * 24.0), vec2(12.9898, 78.233))) * 43758.5453);
  col *= inside * scan * (0.6 + 0.4 * vig) * uFlicker;
  col += vec3(0.016, 0.007, 0.003) * inside * vig * (0.7 + 0.3 * grain);
  totalEmissiveRadiance *= col;
#endif`);
    };
    if (this.glassEnvironment) mat.envMap = this.glassEnvironment;
    this.screenMaterial = mat;
    mesh.material = mat;
    mesh.userData.part = 'screen';
    this.screenMesh = mesh;
    this.screenTexture = screenTexture;
  }

  addShadow() {
    const tex = makeShadowTexture();
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.0),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9, toneMapped: false }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, 0.0015, 0);
    plane.renderOrder = 1;
    this.root.add(plane);
  }

  // Text on the physical controls: decals parented to their button, so they press with it.
  addLabels() {
    const bbox = (name) => new THREE.Box3().setFromObject(this.parts[name]);
    const make = (key, parentName, x, y, w, h, z) => {
      const canvas = document.createElement('canvas');
      canvas.height = 192;
      canvas.width = Math.round((192 * w) / h);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
      );
      mesh.position.set(x, y, z);
      mesh.renderOrder = 2;
      mesh.userData.part = parentName;
      mesh.userData.label = true;
      this.parts[parentName].add(mesh);
      this.labels[key] = { canvas, tex, mesh };
    };
    const track = bbox('switch_track');
    const knob = bbox('switch_knob');
    const contact = bbox('btn_contact');
    const cy = (track.min.y + track.max.y) / 2;
    const half = (track.max.x - track.min.x) / 2;
    const h = (track.max.y - track.min.y) * 0.8;
    make('game', 'switch_track', this.trackCenterX - half / 2, cy, half, h, knob.max.z + 0.0009);
    make('cases', 'switch_track', this.trackCenterX + half / 2, cy, half, h, knob.max.z + 0.0009);
    make('contact', 'btn_contact', (contact.min.x + contact.max.x) / 2, (contact.min.y + contact.max.y) / 2,
      contact.max.x - contact.min.x, h, contact.max.z + 0.0006);
  }

  // Contact shadows on the panel floor, darker while a control is pressed.
  addControlShadows() {
    this.shadows = {};
    ['btn_prev', 'btn_next', 'switch_track', 'btn_contact'].forEach((name) => {
      const box = new THREE.Box3().setFromObject(this.parts[name]);
      const w = box.max.x - box.min.x;
      const h = box.max.y - box.min.y;
      const { tex, scaleX, scaleY } = makeContactShadow(w / h);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.55, toneMapped: false });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * scaleX, h * scaleY), mat);
      plane.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2 - 0.004, box.min.z + 0.0015);
      plane.renderOrder = 1;
      this.root.add(plane);
      this.shadows[name] = mat;
    });
  }

  setLabels({ game, cases, contact, mode }) {
    if (!this.labels.game) return;
    const on = '#f4ece2';
    const off = 'rgba(222, 210, 198, 0.6)';
    drawLabel(this.labels.game.canvas, game, { color: mode === 'game' ? on : off });
    drawLabel(this.labels.cases.canvas, cases, { color: mode === 'cases' ? on : off });
    drawLabel(this.labels.contact.canvas, contact, { color: '#ffffff', size: 0.44, tracking: 0.13, stroke: 0.075 });
    Object.values(this.labels).forEach((l) => { l.tex.needsUpdate = true; });
    this.needsRender = true;
  }

  setMode(mode, instant = false) {
    this.mode = mode;
    this.knob.target = mode === 'game' ? -KNOB_TRAVEL : 0;
    if (instant || this.reducedMotion) {
      this.knob.x = this.knob.target;
      this.knob.v = 0;
      if (this.parts.switch_knob) this.parts.switch_knob.position.x = this.knob.x;
    }
    this.needsRender = true;
  }

  // -------------------------------------------------------------------------
  // Mechanical press: timed tween of a real geometry offset (press 75 ms, release 120 ms).
  // -------------------------------------------------------------------------
  tweenPress(name, to) {
    const p = this.press[name];
    if (!p || p.to === to && p.t < 1) return;
    p.from = p.v;
    p.to = to;
    p.t = 0;
    p.dur = to > p.v ? PRESS_MS : RELEASE_MS;
    if (this.reducedMotion) p.t = 1;
    this.needsRender = true;
  }

  // Keyboard / mirror-control activation: the same physical press and release.
  flash(name) {
    if (!this.press[name]) return;
    this.tweenPress(name, 1);
    setTimeout(() => this.tweenPress(name, 0), PRESS_MS + 30);
  }

  segmentAt(point) {
    if (!this.root) return null;
    const local = this.root.worldToLocal(point.clone());
    return local.x < this.trackCenterX ? 'game' : 'cases';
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
      ppu = Math.min(w * 0.86, (ay - 24) / BODY_HEIGHT);
      ax = w / 2;
    } else {
      // Desktop: the stage is 7.2 grid cells wide and centred; the TV body is 4.9 cells wide
      // and the podium top sits 6.5 cells below the top of the hero (reference composition).
      const cell = w / 7.2;
      ppu = cell * 4.9;
      ax = w / 2;
      ay = cell * 6.5;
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
    this.tvCenter = { x: rect.left + ax, y: rect.top + ay - BODY_HEIGHT * ppu * 0.5 };
    // Scanline count follows the on-screen size so the lines never alias.
    if (this.screenUniforms) this.screenUniforms.uLines.value = Math.max(60, (SCREEN_SIZE * ppu) / 3.2);
    this.needsRender = true;
    this.hitZonesDirty = true;
  }

  // -------------------------------------------------------------------------
  // Pointer: raycast against named meshes. Screen hits report UV (curvature applied).
  // -------------------------------------------------------------------------
  pick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const meshes = [];
    Object.values(this.parts).forEach((p) => p.traverse((m) => { if (m.isMesh && !m.userData.label) meshes.push(m); }));
    const cast = (dx, dy) => {
      this.pointer.set(((event.clientX + dx - rect.left) / rect.width) * 2 - 1, -((event.clientY + dy - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      return this.raycaster.intersectObjects(meshes, false)[0] || null;
    };
    let hit = cast(0, 0);
    if (!hit && event.pointerType === 'touch') {
      // Fingers are wider than the controls: try a small ring of nearby rays.
      const r = 14;
      for (const [dx, dy] of [[0, -r], [0, r], [-r, 0], [r, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) {
        hit = cast(dx, dy);
        if (hit && hit.object.userData.part !== 'screen') break;
        hit = null;
      }
    }
    if (!hit) return null;
    let name = hit.object.userData.part;
    if (name === 'switch_knob') name = 'switch_track';
    const result = { name };
    if (name === 'switch_track') result.segment = this.segmentAt(hit.point);
    if (name === 'screen' && hit.uv) result.uv = this.curveUV(hit.uv);
    return result;
  }

  // The selected segment is not a control: no hover, no press, no action.
  isInert(hit) {
    return hit && hit.name === 'switch_track' && hit.segment === this.mode;
  }

  bindPointer() {
    const canvas = this.canvas;

    canvas.addEventListener('pointermove', (event) => {
      if (!this.model) return;
      if (this.down) {
        // Holding: leaving the pressed control releases it without firing.
        const hit = this.pick(event);
        const same = hit && hit.name === this.down.name && !this.isInert(hit)
          && (this.down.name !== 'switch_track' || hit.segment === this.down.segment);
        if (!same && !this.down.cancelled && this.down.name !== 'screen') {
          this.down.cancelled = true;
          this.tweenPress(this.down.name, 0);
        }
        return;
      }
      if (event.pointerType !== 'mouse') return;
      const hit = this.pick(event);
      const inert = this.isInert(hit);
      const action = hit && hit.name === 'screen' ? this.onHover('screen', hit.uv) : this.onHover(null);
      const interactive = Boolean(hit && !inert && (hit.name !== 'screen' || action));
      this.setHovered(hit && !inert && hit.name !== 'screen' ? hit.name : null);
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
      this.down = { ...hit, id: event.pointerId, x: event.clientX, y: event.clientY };
      try { canvas.setPointerCapture(event.pointerId); } catch { /* synthetic events */ }
      if (hit.name === 'screen') {
        if (this.onScreenDown(hit.uv, event.pointerType)) this.down.consumed = true;
      } else {
        this.tweenPress(hit.name, 1);
      }
    });

    const finish = (event, fire) => {
      const start = this.down;
      if (!start || (event && event.pointerId !== undefined && start.id !== undefined && event.pointerId !== start.id)) return;
      this.down = null;
      try { canvas.releasePointerCapture(start.id); } catch { /* already released */ }
      if (start.name !== 'screen') this.tweenPress(start.name, 0);
      if (!fire || start.cancelled || start.consumed) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 14 && start.name === 'screen') return;
      const hit = this.pick(event);
      if (!hit || hit.name !== start.name || this.isInert(hit)) return;
      if (start.name === 'switch_track' && hit.segment !== start.segment) return;
      this.onAction(start.name, hit.uv, hit.segment);
    };
    canvas.addEventListener('pointerup', (event) => finish(event, true));
    canvas.addEventListener('pointercancel', (event) => finish(event, false));
    canvas.addEventListener('lostpointercapture', (event) => {
      if (this.down && this.down.id === event.pointerId) finish(event, false);
    });
    window.addEventListener('blur', () => finish(null, false));

    // Parallax: the TV looks towards the cursor while it is over the hero, then settles back.
    window.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || this.isMobile() || this.reducedMotion || !this.tvCenter) return;
      if (this.down) return;            // hold the angle while a control is pressed
      const hero = this.hero.getBoundingClientRect();
      const inside = event.clientX >= hero.left && event.clientX <= hero.right
        && event.clientY >= hero.top && event.clientY <= hero.bottom;
      if (!inside) {
        this.tilt.tx = 0;
        this.tilt.ty = 0;
        return;
      }
      const nx = THREE.MathUtils.clamp((event.clientX - this.tvCenter.x) / (window.innerWidth * 0.5), -1, 1);
      const ny = THREE.MathUtils.clamp((event.clientY - this.tvCenter.y) / (window.innerHeight * 0.5), -1, 1);
      this.tilt.ty = nx * MAX_TILT_Y;
      this.tilt.tx = ny * MAX_TILT_X;
    }, { passive: true });
    const settle = () => {
      this.tilt.tx = 0;
      this.tilt.ty = 0;
    };
    document.documentElement.addEventListener('pointerleave', settle);
    window.addEventListener('blur', settle);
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

  applyPress(name, p) {
    const obj = this.parts[name];
    if (!obj || name === 'screen') return;
    obj.position.z = obj.userData.baseZ - p.v * PRESS_DEPTH;
    if (name === 'switch_track' && this.parts.switch_knob) {
      this.parts.switch_knob.position.z = this.parts.switch_knob.userData.baseZ - p.v * PRESS_DEPTH;
    }
    const isContact = name === 'btn_contact';
    const shadow = this.shadows?.[name];
    if (shadow) shadow.opacity = 0.55 + 0.3 * p.v;
    obj.traverse((m) => {
      if (!m.isMesh || m.userData.label || !m.userData.baseColor) return;
      // Pressed: the top bevel catches less light and the part sits deeper in its shadow.
      m.material.color.copy(m.userData.baseColor).multiplyScalar(1 - 0.2 * p.v + (isContact ? 0.06 : 0.1) * p.hover);
      m.material.envMapIntensity = m.userData.baseEnv * (1 + 0.18 * p.hover - 0.35 * p.v);
      if (isContact) m.material.emissiveIntensity = m.userData.baseEmissiveIntensity * (1 + 0.45 * p.hover - 0.4 * p.v);
    });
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
      // Tilt: exponential smoothing on delta time (frame-rate independent), heavy feel.
      const k = 1 - Math.exp(-dt * 3.4);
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
        if (changed) {
          this.applyPress(name, p);
          this.needsRender = true;
        }
      }

      // Segmented control plate: near-critically damped spring, no visible bounce.
      const kn = this.knob;
      const prevKnob = kn.x;
      kn.v += ((kn.target - kn.x) * 300 - kn.v * 32) * dt;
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
