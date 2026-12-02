// MLK.STUDIO footer — the MLK companion robot peeking out of a warm square above the
// contact bar. Its own small WebGL view (the hero's renderer is far away on the page); it only
// renders while the footer is on screen. Same robot class as the hero: it follows the cursor,
// blinks, gets curious when the cursor comes close, says "ouch" when clicked and falls
// asleep after 10 s without input.

import * as THREE from 'three';
import { Robot } from './robot.js?v=20261202q3';
import { buildEnvironment } from './scene.js?v=20261202q3';
import { sound } from './sound.js?v=20261202q3';

const host = document.querySelector('.footer-robot');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  const canvas = host.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    host.hidden = true;
    return;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.environment = buildEnvironment(renderer, null);
  const key = new THREE.DirectionalLight(0xfff6ee, 1.5);
  key.position.set(-1.2, 3.2, 3.6);
  const rim = new THREE.DirectionalLight(0xff7a2a, 1.8);
  rim.position.set(2.4, 1.6, -3);
  const rimL = new THREE.DirectionalLight(0xff5a1a, 1.2);
  rimL.position.set(-2.6, 1.2, -3);
  scene.add(key, rim, rimL, new THREE.HemisphereLight(0xffffff, 0x2a0d04, 0.35));

  const robot = new Robot({
    plastic: new THREE.MeshStandardMaterial({ color: 0xe9e6e0, metalness: 0, roughness: 0.52, envMapIntensity: 0.7 }),
    darkPlastic: new THREE.MeshStandardMaterial({ color: 0x2a2a2d, metalness: 0, roughness: 0.6, envMapIntensity: 0.5 }),
    reducedMotion,
    wander: false,
  });
  robot.setZone({ x0: 0, x1: 0, z0: 0, z1: 0 }, { x: 0, z: 0 });
  robot.onEmotion = (name) => sound.play(name);
  scene.add(robot.group);

  // Framing: the head and the top of the body; the body is cut by the bottom edge.
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
  const target = new THREE.Vector3(0, 0.245, 0);
  const layout = () => {
    // The canvas is wider than the visible box (transparent sides), so a knocked head never
    // gets cut at the edges; the camera keeps the same vertical framing.
    const r = canvas.getBoundingClientRect();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
    camera.aspect = r.width / Math.max(1, r.height);
    // About 0.43 units of height in view: the head fills most of the width, the body is cut
    // by the bottom edge, as in the mock-up.
    const dist = 0.215 / Math.tan(THREE.MathUtils.degToRad(12));
    camera.position.set(0, target.y + 0.03, dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  };
  layout();
  new ResizeObserver(layout).observe(host);

  // Input: the robot looks at the cursor anywhere on the page.
  const pointer = { x: 0, y: 0, has: false };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.has = e.pointerType === 'mouse';
    robot.activity();
  }, { passive: true });
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, () => robot.activity(), { passive: true }));
  document.documentElement.addEventListener('pointerleave', () => { pointer.has = false; });

  const hitsRobot = (x, y) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(robot.meshes, false)[0] || null;
  };
  let hover = false;
  // Hovering any "contact us" control on the page makes it happy (it nods).
  let contactHover = false;
  document.addEventListener('pointerover', (e) => {
    contactHover = Boolean(e.target instanceof Element && e.target.closest('[data-open-form]'));
  }, { passive: true });
  let strokeFrom = null;
  // The wide canvas lets pointer events through (the pixel logo under it stays interactive);
  // the robot is hit-tested from page-level events instead, only while the footer is visible.
  window.addEventListener('pointermove', (e) => {
    if (!visible) return;
    const was = hover;
    hover = Boolean(hitsRobot(e.clientX, e.clientY));
    if (hover && strokeFrom && e.pointerType === 'mouse') robot.stroke(Math.hypot(e.clientX - strokeFrom.x, e.clientY - strokeFrom.y));
    strokeFrom = { x: e.clientX, y: e.clientY };
    if (hover !== was) {
      document.documentElement.style.cursor = hover ? 'pointer' : '';
      document.body.classList.toggle('is-interactive', hover);
    }
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (!visible) return;
    const hit = hitsRobot(e.clientX, e.clientY);
    if (hit) robot.poke(hit.point);
  });

  const lookPoint = () => {
    if (!pointer.has) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((pointer.x - r.left) / r.width) * 2 - 1, -((pointer.y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const p = new THREE.Vector3();
    // A plane between the robot and the camera (the camera sits about 1 unit away).
    return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6), p) ? p : null;
  };

  let visible = false;
  let raf = 0;
  let last = performance.now();
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const r = host.getBoundingClientRect();
    const near = pointer.has && pointer.x > r.left - 60 && pointer.x < r.right + 60 && pointer.y > r.top - 60 && pointer.y < r.bottom + 60;
    robot.update(dt, { look: lookPoint(), pointerNear: near, hoverRobot: hover, hoverContact: contactHover, gameRunning: false });
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  const run = () => {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(host);
  document.addEventListener('visibilitychange', run);
}

// Built only when the footer comes near, so the robot costs nothing at the top of the page.
if (host) {
  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    start();
  }, { rootMargin: '600px 0px' });
  io.observe(host);
}
