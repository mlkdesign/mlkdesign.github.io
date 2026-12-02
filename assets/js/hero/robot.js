// MLK.STUDIO hero — MLK Companion, the desk robot.
// Model: white matte plastic body and head, a glossy black face display with two green
// digital eyes (a CanvasTexture), MLK on the chest, a hidden wheel base.
// Behaviour: one state controller with priorities (high to low):
//   click > wake-up > CONTACT US hover > game events > hover on the robot > wandering >
//   cursor tracking > sleep / idle.
// Only the eyes show emotion; the head and body add small, damped motion.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const EYE_GREEN = '#3cf0a0';
const EYE_RED = '#ff3045';
const TEAR = '#5ec8ff';
const LEG = 0.05;                     // hip height: the body stands on two short legs
const SLEEP_AFTER = 10;               // s without any input
const SLEEPY_FOR = 2.6;               // s from drowsy to asleep

const PRIORITY = { hurt: 8, annoyed: 8, wake: 7, happy: 6, game: 5, curious: 4 };

// Eye shapes per emotion: w, h in display pixels (canvas 160 x 100), shape name.
const EYES = {
  neutral: { shape: 'pill', w: 17, h: 34 },
  curious: { shape: 'pill', w: 21, h: 40 },
  happy: { shape: 'arc', w: 26, h: 16 },
  laughing: { shape: 'half', w: 28, h: 16 },
  excited: { shape: 'pill', w: 24, h: 44 },
  surprised: { shape: 'circle', w: 30, h: 30 },
  hurt: { shape: 'x', w: 22, h: 22 },
  annoyed: { shape: 'pill', w: 26, h: 8 },
  sleepy: { shape: 'pill', w: 19, h: 10 },
  sleeping: { shape: 'line', w: 22, h: 4 },
  sad: { shape: 'sad', w: 20, h: 26 },
};

const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));
const rand = (a, b) => a + Math.random() * (b - a);

// Critically damped-ish spring for a scalar (light inertia, no visible wobble).
class Spring {
  constructor(v = 0, k = 55, c = 13) {
    this.v = v;
    this.vel = 0;
    this.k = k;
    this.c = c;
    this.target = v;
  }

  step(dt) {
    this.vel += ((this.target - this.v) * this.k - this.vel * this.c) * dt;
    this.v += this.vel * dt;
    return this.v;
  }
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export class Robot {
  constructor({ plastic, darkPlastic, metalMaps, reducedMotion = false }) {
    this.reducedMotion = reducedMotion;
    this.group = new THREE.Group();
    this.group.name = 'MLKCompanion';
    this.meshes = [];
    this.build(plastic, darkPlastic, metalMaps);

    this.pos = new THREE.Vector2(0, 0);       // x, z on the desk
    this.vel = new THREE.Vector2(0, 0);
    this.zone = { x0: -1, x1: -0.6, z0: -0.1, z1: 0.2 };
    this.yaw = new Spring(0, 40, 11);
    this.pitch = new Spring(0, 40, 11);
    this.roll = new Spring(0, 40, 11);
    this.recoil = new Spring(0, 90, 14);
    this.bodyYaw = new Spring(0, 18, 8);
    this.lean = new Spring(0, 30, 6);         // body lean from acceleration (inertia)
    this.eye = { w: 17, h: 34, gx: 0, gy: 0, open: 1 };
    this.shape = 'pill';
    this.mode = 'awake';                       // awake | sleepy | sleeping
    this.sleepT = 0;
    this.lastInput = performance.now();
    this.overlay = null;                       // { name, prio, until, eyes }
    this.pokes = [];
    this.blinkAt = performance.now() + rand(1500, 4000);
    this.blinkT = -1;
    this.wander = null;
    this.nextWander = performance.now() + rand(6000, 11000);
    this.laughCooldown = 0;
    this.time = 0;
    this.zzz = 0;
    this.drawEyes(true);
  }

  // -------------------------------------------------------------------------
  // Model
  // -------------------------------------------------------------------------
  build(plastic, darkPlastic) {
    const g = this.group;
    const reg = (m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.part = 'robot';
      this.meshes.push(m);
      return m;
    };

    // Two short legs with rounded feet: the robot stands on the desk, it does not hover.
    this.legs = [-1, 1].map((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.042, LEG, 0);
      const shin = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, LEG - 0.012, 16), darkPlastic));
      shin.position.y = -(LEG - 0.012) / 2;
      leg.add(shin);
      const foot = reg(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.02, 0.07, 3, 0.009), plastic));
      foot.position.set(0, -LEG + 0.01, 0.008);
      leg.add(foot);
      g.add(leg);
      return leg;
    });
    this.legPhase = 0;

    this.body = new THREE.Group();
    this.body.name = 'RobotBody';
    this.body.position.y = LEG - 0.02;
    g.add(this.body);
    const torso = reg(new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.15, 0.13, 5, 0.045), plastic));
    torso.position.y = 0.095;
    this.body.add(torso);
    // Arms: soft rounded paddles at the sides.
    [-1, 1].forEach((side) => {
      const arm = reg(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.085, 0.06, 4, 0.014), plastic));
      arm.position.set(side * 0.094, 0.095, 0.004);
      arm.rotation.z = side * 0.08;
      this.body.add(arm);
    });
    // MLK on the chest, a small slot under it.
    const lc = document.createElement('canvas');
    lc.width = 256;
    lc.height = 128;
    const lg = lc.getContext('2d');
    lg.fillStyle = '#4b4946';
    lg.font = '600 84px "Noto Sans", Arial, sans-serif';
    lg.textAlign = 'center';
    lg.textBaseline = 'middle';
    lg.fillText('MLK', 128, 66);
    const ltex = new THREE.CanvasTexture(lc);
    ltex.colorSpace = THREE.SRGBColorSpace;
    ltex.anisotropy = 4;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), new THREE.MeshStandardMaterial({ map: ltex, transparent: true, roughness: 0.6 }));
    label.position.set(0, 0.11, 0.0652);
    this.body.add(label);
    const slot = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.006, 0.004, 2, 0.002), darkPlastic);
    slot.position.set(0, 0.083, 0.065);
    this.body.add(slot);

    const neck = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.026, 24), darkPlastic));
    neck.position.y = 0.18;
    this.body.add(neck);

    // Head: pivots at the neck.
    this.headPivot = new THREE.Group();
    this.headPivot.name = 'RobotHead';
    this.headPivot.position.y = 0.185;
    this.body.add(this.headPivot);
    const head = reg(new THREE.Mesh(new RoundedBoxGeometry(0.235, 0.165, 0.18, 6, 0.055), plastic));
    head.position.y = 0.085;
    this.headPivot.add(head);
    [-1, 1].forEach((side) => {
      const ear = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 28), plastic));
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.12, 0.085, 0);
      this.headPivot.add(ear);
    });

    // Face display: glossy black glass, slightly inset, with the eye texture above it.
    const faceShape = roundedRectShape(0.185, 0.118, 0.04);
    const face = new THREE.Mesh(
      new THREE.ExtrudeGeometry(faceShape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 10 }),
      new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }),
    );
    face.position.set(0, 0.087, 0.086);
    face.userData.part = 'robot';
    this.meshes.push(face);
    this.headPivot.add(face);
    this.eyeCanvas = document.createElement('canvas');
    this.eyeCanvas.width = 160;
    this.eyeCanvas.height = 100;
    this.eyeCtx = this.eyeCanvas.getContext('2d');
    this.eyeTex = new THREE.CanvasTexture(this.eyeCanvas);
    this.eyeTex.colorSpace = THREE.SRGBColorSpace;
    const eyeGeo = new THREE.ShapeGeometry(roundedRectShape(0.178, 0.111, 0.036), 8);
    const pos = eyeGeo.attributes.position;
    const uv = eyeGeo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) uv.setXY(i, pos.getX(i) / 0.178 + 0.5, pos.getY(i) / 0.111 + 0.5);
    const eyes = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ map: this.eyeTex, transparent: true, toneMapped: false, depthWrite: false }));
    eyes.position.set(0, 0.087, 0.0925);
    eyes.renderOrder = 3;
    this.headPivot.add(eyes);
    this.eyeMesh = eyes;
    this.height = LEG + 0.165 + 0.168;
  }

  // -------------------------------------------------------------------------
  // Inputs from the scene
  // -------------------------------------------------------------------------
  setZone(zone, start) {
    this.zone = zone;
    if (start) this.pos.set(start.x, start.z);
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, zone.x0, zone.x1);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, zone.z0, zone.z1);
    this.group.position.set(this.pos.x, 0, this.pos.y);
  }

  // Any pointer move, click, key or touch on the page.
  activity() {
    this.lastInput = performance.now();
    if (this.mode !== 'awake') {
      const wasAsleep = this.mode === 'sleeping';
      this.mode = 'awake';
      this.sleepT = 0;
      this.emote(wasAsleep ? 'surprised' : 'curious', PRIORITY.wake, wasAsleep ? 750 : 400);
      if (wasAsleep) this.recoil.vel -= 1.6;
    }
  }

  emote(name, prio, ms) {
    const now = performance.now();
    if (this.overlay && this.overlay.until > now && this.overlay.prio > prio) return false;
    this.overlay = { name, prio, until: now + ms, start: now, next: null };
    if (this.wander && prio >= PRIORITY.curious) this.cancelWander();
    return true;
  }

  poke() {
    const now = performance.now();
    this.activity();
    this.pokes = this.pokes.filter((t) => now - t < 1600);
    this.pokes.push(now);
    if (this.pokes.length >= 3) {
      this.emote('annoyed', PRIORITY.annoyed, 1700);
      this.annoyedSide = Math.random() < 0.5 ? -1 : 1;
    } else {
      this.emote('hurt', PRIORITY.hurt, rand(700, 1150));
      this.recoil.vel -= 2.4;
    }
  }

  gameEvent(name) {
    this.lastInput = performance.now();
    const now = performance.now();
    if (name === 'start') this.emote('excited', PRIORITY.game, 900);
    else if (name === 'crash') {
      // A short start, then a sad face with tears.
      if (this.emote('surprised', PRIORITY.game, 380)) this.overlay.next = { name: 'sad', ms: 2600 };
    }
    else if (name === 'record') this.emote('excited', PRIORITY.game, 1300);
    else if ((name === 'coin' || name === 'clear') && now > this.laughCooldown) {
      const chance = name === 'coin' ? 0.55 : 0.22;
      if (Math.random() < chance) {
        this.emote('laughing', PRIORITY.game, 900);
        this.laughCooldown = now + 2200;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Wandering: look down, turn the head to where it goes, roll there, stop, look back up.
  // -------------------------------------------------------------------------
  startWander() {
    const z = this.zone;
    let tx;
    let tz;
    for (let i = 0; i < 8; i += 1) {
      tx = rand(z.x0, z.x1);
      tz = rand(z.z0, z.z1);
      if (Math.hypot(tx - this.pos.x, tz - this.pos.y) > 0.07) break;
    }
    this.wander = { phase: 'down', t: 0, target: new THREE.Vector2(tx, tz) };
  }

  cancelWander() {
    if (!this.wander) return;
    // Rolling stops with inertia where it is; it never jumps.
    this.wander.target.copy(this.pos).addScaledVector(this.vel, 0.35);
    this.wander.target.x = THREE.MathUtils.clamp(this.wander.target.x, this.zone.x0, this.zone.x1);
    this.wander.target.y = THREE.MathUtils.clamp(this.wander.target.y, this.zone.z0, this.zone.z1);
    this.wander.phase = 'stop';
    this.wander.t = 0;
  }

  // -------------------------------------------------------------------------
  // Frame update. ctx: { look: Vector3 | null (point the robot should look at),
  //   pointerNear, hoverRobot, hoverContact, gameRunning, watch: Vector3 (the display) }
  // -------------------------------------------------------------------------
  update(dt, ctx) {
    const now = performance.now();
    this.time += dt;
    dt = Math.min(dt, 0.05);

    // Sleep: 10 s without input, never during a run.
    if (ctx.gameRunning) this.lastInput = now;
    const idle = (now - this.lastInput) / 1000;
    if (this.mode === 'awake' && idle > SLEEP_AFTER && !this.wander) {
      this.mode = 'sleepy';
      this.sleepT = 0;
    }
    if (this.mode === 'sleepy') {
      this.sleepT += dt;
      if (this.sleepT > SLEEPY_FOR) this.mode = 'sleeping';
    }

    // Overlay emotion (timed) vs sustained ones.
    if (this.overlay && this.overlay.until <= now) {
      const next = this.overlay.next;
      const prio0 = this.overlay.prio;
      this.overlay = null;
      if (next) {
        this.overlay = { name: next.name, prio: prio0, until: now + next.ms, start: now, next: null };
        if (next.name === 'sad') this.tears = [];
      }
    }
    let emotion = 'neutral';
    let prio = 0;
    if (this.overlay) {
      emotion = this.overlay.name;
      prio = this.overlay.prio;
    }
    if (this.mode === 'awake') {
      if (ctx.hoverContact && prio < PRIORITY.happy) {
        emotion = 'happy';
        prio = PRIORITY.happy;
      } else if ((ctx.hoverRobot || ctx.pointerNear) && prio < PRIORITY.curious) {
        emotion = 'curious';
        prio = PRIORITY.curious;
      }
    } else if (!this.overlay) {
      emotion = this.mode;
    }
    if (prio >= PRIORITY.curious && this.wander && this.wander.phase !== 'stop') this.cancelWander();

    // Wandering (only awake, not playing, nothing more important going on).
    const canWander = !this.reducedMotion && this.mode === 'awake' && !ctx.gameRunning && prio < PRIORITY.curious;
    if (!this.wander && canWander && now > this.nextWander) this.startWander();
    if (this.wander && !canWander && this.wander.phase !== 'stop') this.cancelWander();

    // ---- head targets ---------------------------------------------------
    let yaw = 0;
    let pitch = 0;
    let roll = 0;
    const headWorld = this.headPivot.getWorldPosition(new THREE.Vector3());
    const lookAt = (p) => {
      const dx = p.x - headWorld.x;
      const dy = p.y - (headWorld.y + 0.08);
      const dz = p.z - headWorld.z;
      yaw = Math.atan2(dx, dz) - this.group.rotation.y - this.body.rotation.y;
      pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    };
    if (ctx.gameRunning && ctx.watch) lookAt(ctx.watch);
    else if (ctx.look && this.mode === 'awake') lookAt(ctx.look);

    let moveTarget = null;
    if (this.wander) {
      const w = this.wander;
      w.t += dt;
      const dir = w.target.x - this.pos.x;
      if (w.phase === 'down') {
        pitch = 0.42;
        yaw *= 0.2;
        if (w.t > 0.65) { w.phase = 'turn'; w.t = 0; }
      } else if (w.phase === 'turn') {
        pitch = 0.22;
        yaw = THREE.MathUtils.clamp(Math.atan2(dir, w.target.y - this.pos.y + 0.0001), -0.75, 0.75);
        if (w.t > 0.5) { w.phase = 'move'; w.t = 0; }
      } else if (w.phase === 'move' || w.phase === 'stop') {
        moveTarget = w.target;
        if (w.phase === 'move') {
          pitch = 0.16;
          yaw = THREE.MathUtils.clamp(Math.atan2(dir, w.target.y - this.pos.y + 0.0001) * 0.8, -0.7, 0.7);
        }
        const dist = this.pos.distanceTo(w.target);
        if (dist < 0.003 && this.vel.length() < 0.01) { w.phase = 'settle'; w.t = 0; }
      } else if (w.phase === 'settle') {
        if (w.t > 0.45) {
          this.wander = null;
          this.nextWander = now + rand(7000, 15000);
        }
      }
    }

    // Emotion head poses on top of the gaze.
    const since = this.overlay ? (now - this.overlay.start) / 1000 : this.time;
    if (emotion === 'curious') roll = 0.2;
    if (emotion === 'happy') {
      // Joyful nodding while the cursor is on CONTACT US.
      pitch += -0.06 + Math.sin(this.time * 10) * 0.13;
      roll = Math.sin(this.time * 3) * 0.06;
    }
    if (emotion === 'sad') {
      pitch = 0.22 + Math.sin(since * 9) * 0.015;
      yaw *= 0.3;
      roll = -0.08;
    }
    if (emotion === 'laughing') {
      roll = Math.sin(since * 22) * 0.07;
      pitch += Math.sin(since * 22 + 1) * 0.05 - 0.05;
    }
    if (emotion === 'excited') pitch -= 0.12 * Math.max(0, Math.sin(since * 14)) + 0.04;
    if (emotion === 'surprised') pitch -= 0.12;
    if (emotion === 'annoyed') {
      yaw = (this.annoyedSide || 1) * 0.62;
      pitch = 0.05;
      roll = -(this.annoyedSide || 1) * 0.06;
    }
    if (this.mode === 'sleepy') {
      const k = Math.min(1, this.sleepT / SLEEPY_FOR);
      pitch = 0.1 + 0.3 * k;
      yaw *= 1 - k;
    }
    if (this.mode === 'sleeping' && !this.overlay) {
      pitch = 0.42 + Math.sin(this.time * 1.3) * 0.025;
      yaw = 0;
      roll = 0.05 + Math.sin(this.time * 0.65) * 0.02;
    }

    this.yaw.target = THREE.MathUtils.clamp(yaw, -0.75, 0.75);
    this.pitch.target = THREE.MathUtils.clamp(pitch, -0.32, 0.48);
    this.roll.target = THREE.MathUtils.clamp(roll, -0.25, 0.25);
    this.recoil.target = 0;
    this.yaw.step(dt);
    this.pitch.step(dt);
    this.roll.step(dt);
    this.recoil.step(dt);
    this.headPivot.rotation.set(this.pitch.v + this.recoil.v * 0.12, this.yaw.v, this.roll.v, 'YXZ');
    this.headPivot.position.z = this.recoil.v * 0.012;

    // ---- rolling on the desk (arrive steering = soft start, inertia stop) ----
    const prevVel = this.vel.clone();
    if (moveTarget) {
      const to = moveTarget.clone().sub(this.pos);
      const dist = to.length();
      const speed = Math.min(0.11, dist * 1.6);
      const desired = dist > 1e-4 ? to.multiplyScalar(speed / dist) : to.set(0, 0);
      this.vel.lerp(desired, 1 - Math.exp(-dt * 2.6));
    } else {
      this.vel.multiplyScalar(Math.exp(-dt * 6));
    }
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, this.zone.x0, this.zone.x1);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, this.zone.z0, this.zone.z1);
    this.group.position.set(this.pos.x, 0, this.pos.y);
    const accel = (this.vel.x - prevVel.x) / Math.max(dt, 1e-3);
    this.lean.target = THREE.MathUtils.clamp(-accel * 0.9, -0.08, 0.08);
    this.lean.step(dt);
    this.bodyYaw.target = moveTarget ? THREE.MathUtils.clamp(this.vel.x * 3, -0.35, 0.35) : 0;
    this.bodyYaw.step(dt);

    // Body: lean from inertia, laughing shake, slow breathing.
    let shake = 0;
    if (emotion === 'laughing') shake = Math.sin(since * 22) * 0.025;
    const breathe = this.reducedMotion ? 0 : Math.sin(this.time * 1.6) * 0.004;
    this.body.rotation.set(0, this.bodyYaw.v, this.lean.v + shake);
    // Walking: feet lift in turn while it moves; the body bobs with the steps.
    const speed = this.vel.length();
    const walk = Math.min(1, speed / 0.06);
    this.legPhase += dt * (4 + speed * 60) * (walk > 0.05 ? 1 : 0);
    let bob = 0;
    this.legs.forEach((leg, i) => {
      const lift = Math.max(0, Math.sin(this.legPhase + i * Math.PI)) * 0.014 * walk;
      leg.position.y = LEG + lift;
      leg.rotation.x = Math.sin(this.legPhase + i * Math.PI) * 0.35 * walk;
      bob = Math.max(bob, lift);
    });
    this.body.position.y = LEG - 0.02 + breathe + bob * 0.4 + (emotion === 'excited' ? Math.max(0, Math.sin(since * 14)) * 0.008 : 0);

    this.updateEyes(dt, emotion, now);
  }

  // -------------------------------------------------------------------------
  // Eyes
  // -------------------------------------------------------------------------
  updateEyes(dt, emotion, now) {
    const spec = EYES[emotion] || EYES.neutral;
    const e = this.eye;
    if (spec.shape !== this.shape) {
      // Shape changes behind a quick squash, so it never pops.
      e.open = Math.min(e.open, 0.25);
      this.shape = spec.shape;
    }
    // Blinks: regular when awake, slow and heavy when drowsy.
    let blink = 1;
    const canBlink = spec.shape === 'pill' && this.mode !== 'sleeping';
    if (canBlink && now > this.blinkAt) {
      this.blinkT = 0;
      const slow = this.mode === 'sleepy';
      this.blinkDur = slow ? 0.5 : 0.16;
      this.blinkAt = now + (slow ? rand(1200, 2000) : rand(2200, 5200));
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const p = this.blinkT / this.blinkDur;
      if (p >= 1) this.blinkT = -1;
      else blink = 1 - Math.sin(p * Math.PI) * 0.92;
    }
    const lam = 16;
    e.w = damp(e.w, spec.w, lam, dt);
    e.h = damp(e.h, spec.h, lam, dt);
    e.open = damp(e.open, 1, 14, dt);
    // Gaze: the pupils drift toward where the head is turning.
    e.gx = damp(e.gx, THREE.MathUtils.clamp(this.yaw.target * 26, -18, 18), 10, dt);
    e.gy = damp(e.gy, THREE.MathUtils.clamp(this.pitch.target * 22, -10, 12), 10, dt);
    this.blink = blink;
    this.eyeColor = emotion === 'hurt' ? EYE_RED : EYE_GREEN;
    this.zzz += dt;
    if (emotion === 'sad') {
      this.tears = this.tears || [];
      this.tearClock = (this.tearClock || 0) - dt;
      if (this.tearClock <= 0) {
        this.tearClock = rand(0.22, 0.45);
        this.tears.push({ side: Math.random() < 0.5 ? -1 : 1, y: 0, v: 8 });
      }
    }
    if (this.tears) {
      this.tears.forEach((t) => { t.v += 40 * dt; t.y += t.v * dt; });
      this.tears = this.tears.filter((t) => t.y < 40);
    }
    this.drawEyes();
  }

  drawEyes(force) {
    const g = this.eyeCtx;
    const W = 160;
    const H = 100;
    g.clearRect(0, 0, W, H);
    const e = this.eye;
    const h = Math.max(2, e.h * e.open * (this.blink ?? 1));
    const w = e.w;
    g.save();
    const col = this.eyeColor || EYE_GREEN;
    g.fillStyle = col;
    g.strokeStyle = col;
    g.shadowColor = col === EYE_RED ? 'rgba(255, 48, 69, 0.8)' : 'rgba(60, 240, 160, 0.75)';
    g.shadowBlur = 10;
    g.lineCap = 'round';
    [-1, 1].forEach((side) => {
      const cx = W / 2 + side * 30 + e.gx;
      const cy = H / 2 + e.gy;
      switch (this.shape) {
        case 'arc':
          g.lineWidth = 7;
          g.beginPath();
          g.arc(cx, cy + 6, w / 2, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
          break;
        case 'half':
          g.beginPath();
          g.moveTo(cx - w / 2, cy + 6);
          g.arc(cx, cy + 6, w / 2, Math.PI, 0);
          g.closePath();
          g.fill();
          break;
        case 'circle':
          g.beginPath();
          g.arc(cx, cy, (w / 2) * Math.min(1, e.open + 0.2), 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#050507';
          g.beginPath();
          g.arc(cx, cy, w / 5, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = col;
          break;
        case 'x':
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(cx - w / 2, cy - w / 2);
          g.lineTo(cx + w / 2, cy + w / 2);
          g.moveTo(cx + w / 2, cy - w / 2);
          g.lineTo(cx - w / 2, cy + w / 2);
          g.stroke();
          break;
        case 'sad': {
          const r0 = w / 2;
          const x = cx - w / 2;
          const y = cy - h / 2;
          g.beginPath();
          // Inner corners up, outer corners down: a sad, not an angry, look.
          g.moveTo(x, y + (side < 0 ? h * 0.45 : 0));
          g.lineTo(x + w, y + (side < 0 ? 0 : h * 0.45));
          g.lineTo(x + w, y + h - r0);
          g.arc(cx, y + h - r0, r0, 0, Math.PI);
          g.closePath();
          g.fill();
          break;
        }
        case 'line':
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(cx - w / 2, cy + 8);
          g.lineTo(cx + w / 2, cy + 8);
          g.stroke();
          break;
        default: {
          const r = Math.min(w, h) / 2;
          const x = cx - w / 2;
          const y = cy - h / 2;
          g.beginPath();
          g.moveTo(x + r, y);
          g.arcTo(x + w, y, x + w, y + h, r);
          g.arcTo(x + w, y + h, x, y + h, r);
          g.arcTo(x, y + h, x, y, r);
          g.arcTo(x, y, x + w, y, r);
          g.fill();
        }
      }
    });
    // Tears roll down from under the eyes while it is sad.
    if (this.tears?.length) {
      g.fillStyle = TEAR;
      g.shadowColor = 'rgba(94, 200, 255, 0.8)';
      g.shadowBlur = 6;
      this.tears.forEach((t) => {
        const x = W / 2 + t.side * 38 + e.gx;
        const y = H / 2 + 8 + e.gy + t.y;
        g.beginPath();
        g.moveTo(x, y - 7);
        g.quadraticCurveTo(x + 6, y + 3, x, y + 6);
        g.quadraticCurveTo(x - 6, y + 3, x, y - 7);
        g.fill();
      });
    }
    // Sleeping: small pixel Zzz drifting up in the corner of the display.
    if (this.mode === 'sleeping' && !this.overlay) {
      g.shadowBlur = 4;
      const t = this.zzz % 3;
      [0, 1, 2].forEach((i) => {
        const p = ((t + i) % 3) / 3;
        const s = 3 + i;
        const x = 118 + i * 9 + p * 4;
        const y = 40 - p * 26 - i * 6;
        g.globalAlpha = Math.sin(p * Math.PI) * 0.9;
        for (let k = 0; k < 3; k += 1) g.fillRect(x + k * s / 2, y, s / 2, s / 2.5);
        for (let k = 0; k < 3; k += 1) g.fillRect(x + (2 - k) * s / 2, y + k * s / 2.5, s / 2, s / 2.5);
        for (let k = 0; k < 3; k += 1) g.fillRect(x + k * s / 2, y + 2 * s / 2.5 + s / 2.5, s / 2, s / 2.5);
      });
      g.globalAlpha = 1;
    }
    g.restore();
    this.eyeTex.needsUpdate = true;
    if (force) this.eyeTex.needsUpdate = true;
  }
}
