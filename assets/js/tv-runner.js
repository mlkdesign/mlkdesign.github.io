// MLK.STUDIO TV — Endless Runner.
// A small third-person 3D runner rendered into a low-resolution render target. The TV screen
// shader turns every texel into an amber dot, so the game reads as dot-matrix graphics.
// All meshes, geometries and materials are created once (object pools); nothing is allocated
// per frame. Timing uses delta time, so speed does not depend on the frame rate.

import * as THREE from 'three';

const GRAVITY = 30;
const JUMP_VELOCITY = 9.6;
const AIR_TIME = (2 * JUMP_VELOCITY) / GRAVITY;          // 0.64 s
const START_SPEED = 8;
const MAX_SPEED = 19;
const SPEED_STEP = 0.45;                                  // every SPEED_INTERVAL seconds
const SPEED_INTERVAL = 4.5;
const SPAWN_Z = -46;
const DESPAWN_Z = 7;
const COYOTE = 0.08;
const JUMP_BUFFER = 0.12;

const OBSTACLE_TYPES = {
  hurdle: { w: 1.7, h: 0.62, d: 0.22 },
  crate: { w: 0.78, h: 0.74, d: 0.78 },
  block: { w: 1.25, h: 0.42, d: 0.62 },
  cones: { w: 1.5, h: 0.5, d: 0.36 },
};
const TYPE_KEYS = Object.keys(OBSTACLE_TYPES);

const grey = (v) => new THREE.Color(v, v, v);

export class TVRunner {
  constructor(renderer, { resolution = 128, lowQuality = false, onCoin, onCrash, onScore } = {}) {
    this.renderer = renderer;
    this.lowQuality = lowQuality;
    this.onCoin = onCoin || (() => {});
    this.onCrash = onCrash || (() => {});
    this.onScore = onScore || (() => {});

    this.rt = new THREE.WebGLRenderTarget(resolution, resolution, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples: lowQuality ? 0 : 2,
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.scene.fog = new THREE.Fog(0x000000, 10, 40);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
    this.camera.position.set(0, 2.1, 3.6);
    this.camera.lookAt(0, 0.85, -6);
    this.cameraBase = this.camera.position.clone();

    this.disposables = [];
    this.mats = {
      road: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.16) })),
      line: this.mat(new THREE.MeshBasicMaterial({ color: grey(0.85), fog: true })),
      dash: this.mat(new THREE.MeshBasicMaterial({ color: grey(0.55), fog: true })),
      grid: this.mat(new THREE.MeshBasicMaterial({ color: grey(0.32), fog: true })),
      post: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.42) })),
      postTop: this.mat(new THREE.MeshBasicMaterial({ color: grey(1), fog: true })),
      sun: this.mat(new THREE.MeshBasicMaterial({ color: grey(0.5), fog: false })),
      skyline: this.mat(new THREE.MeshBasicMaterial({ color: grey(0.1), fog: false })),
      robot: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.82) })),
      robotDark: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.32) })),
      glow: this.mat(new THREE.MeshBasicMaterial({ color: grey(1.6) })),
      obstacle: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.62) })),
      obstacleDark: this.mat(new THREE.MeshLambertMaterial({ color: grey(0.28) })),
      coin: this.mat(new THREE.MeshBasicMaterial({ color: grey(1.35) })),
      spark: this.mat(new THREE.MeshBasicMaterial({ color: grey(1.5), transparent: true })),
    };
    this.geo = {
      box: this.geom(new THREE.BoxGeometry(1, 1, 1)),
      coin: this.geom(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 14).rotateX(Math.PI / 2)),
      cone: this.geom(new THREE.ConeGeometry(0.2, 0.5, 8).translate(0, 0.25, 0)),
      disc: this.geom(new THREE.CircleGeometry(6, 40)),
    };

    const hemi = new THREE.HemisphereLight(0xffffff, 0x202020, 1.1);
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.6);
    sunLight.position.set(2.5, 6, 4);
    this.scene.add(hemi, sunLight);

    this.buildWorld();
    this.robot = this.buildRobot();
    this.scene.add(this.robot.root);
    this.buildPools();
    this.reset();
  }

  mat(m) { this.disposables.push(m); return m; }
  geom(g) { this.disposables.push(g); return g; }

  box(w, h, d, material, x = 0, y = 0, z = 0, parent = null) {
    const mesh = new THREE.Mesh(this.geo.box, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    if (parent) parent.add(mesh);
    return mesh;
  }

  // -------------------------------------------------------------------------
  // World: road with scrolling dashes, a retro ground grid, side posts, skyline and sun.
  // -------------------------------------------------------------------------
  buildWorld() {
    const world = new THREE.Group();
    this.scene.add(world);
    const road = this.box(3.4, 0.02, 90, this.mats.road, 0, -0.01, -36, world);
    road.receiveShadow = false;
    this.box(0.07, 0.03, 90, this.mats.line, -1.72, 0.0, -36, world);
    this.box(0.07, 0.03, 90, this.mats.line, 1.72, 0.0, -36, world);

    this.scrollers = [];
    const dashCount = this.lowQuality ? 10 : 14;
    for (let i = 0; i < dashCount; i += 1) {
      const dash = this.box(0.09, 0.025, 1.1, this.mats.dash, 0, 0.005, -i * 4, world);
      this.scrollers.push({ mesh: dash, span: dashCount * 4 });
    }
    const gridCount = this.lowQuality ? 12 : 18;
    for (let i = 0; i < gridCount; i += 1) {
      for (const side of [-1, 1]) {
        const line = this.box(14, 0.02, 0.06, this.mats.grid, side * 8.8, -0.02, -i * 3, world);
        this.scrollers.push({ mesh: line, span: gridCount * 3 });
      }
    }
    for (let i = 0; i < 7; i += 1) {
      for (const side of [-1, 1]) {
        const x = side * (2.9 + i * 1.7);
        const line = this.box(0.04, 0.02, 90, this.mats.grid, x, -0.02, -36, world);
        line.userData.static = true;
      }
    }
    const postCount = this.lowQuality ? 6 : 9;
    for (let i = 0; i < postCount; i += 1) {
      for (const side of [-1, 1]) {
        const g = new THREE.Group();
        this.box(0.16, 1.5, 0.16, this.mats.post, 0, 0.75, 0, g);
        this.box(0.26, 0.12, 0.26, this.mats.postTop, 0, 1.56, 0, g);
        g.position.set(side * 2.55, 0, -i * 6);
        world.add(g);
        this.scrollers.push({ mesh: g, span: postCount * 6 });
      }
    }
    // Horizon: striped sun and a skyline silhouette.
    const sun = new THREE.Mesh(this.geo.disc, this.mats.sun);
    sun.position.set(0, 3.4, -60);
    world.add(sun);
    for (let i = 0; i < 5; i += 1) {
      this.box(13, 0.18 + i * 0.12, 0.1, this.mats.skyline, 0, 1.2 + i * 0.95, -59.5, world);
    }
    let x = -30;
    while (x < 30) {
      const w = 1.5 + Math.random() * 3;
      const h = 1 + Math.random() * 4.5;
      this.box(w, h, 1, this.mats.skyline, x + w / 2, h / 2 - 0.2, -58, world);
      x += w + 0.2;
    }
  }

  // -------------------------------------------------------------------------
  // Low-poly robot: square head, glowing eyes, short torso, arms and legs on pivots.
  // -------------------------------------------------------------------------
  buildRobot() {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const m = this.mats;

    const torso = new THREE.Group();
    torso.position.y = 0.6;
    body.add(torso);
    this.box(0.46, 0.44, 0.32, m.robot, 0, 0.24, 0, torso);
    this.box(0.3, 0.26, 0.1, m.robotDark, 0, 0.26, 0.2, torso);          // backpack
    this.box(0.2, 0.05, 0.02, m.glow, 0, 0.32, 0.26, torso);              // backpack light
    this.box(0.26, 0.1, 0.02, m.robotDark, 0, 0.3, -0.17, torso);         // chest panel

    const head = new THREE.Group();
    head.position.y = 0.52;
    torso.add(head);
    this.box(0.1, 0.06, 0.1, m.robotDark, 0, 0.03, 0, head);               // neck
    this.box(0.5, 0.4, 0.4, m.robot, 0, 0.26, 0, head);
    this.box(0.4, 0.15, 0.02, m.robotDark, 0, 0.28, -0.205, head);        // visor
    const eyes = [
      this.box(0.09, 0.07, 0.02, m.glow, -0.1, 0.28, -0.215, head),
      this.box(0.09, 0.07, 0.02, m.glow, 0.1, 0.28, -0.215, head),
    ];
    this.box(0.03, 0.18, 0.03, m.robotDark, 0.14, 0.54, 0, head);          // antenna
    this.box(0.07, 0.07, 0.07, m.glow, 0.14, 0.65, 0, head);
    this.box(0.04, 0.12, 0.12, m.robotDark, -0.27, 0.26, 0, head);         // ear bolts
    this.box(0.04, 0.12, 0.12, m.robotDark, 0.27, 0.26, 0, head);

    const limb = (x, y, upperH, endW, endH, isLeg) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      this.box(isLeg ? 0.15 : 0.12, upperH, isLeg ? 0.15 : 0.12, m.robotDark, 0, -upperH / 2, 0, pivot);
      const end = this.box(endW, endH, isLeg ? 0.26 : endW, m.robot, 0, -upperH - endH / 2 + 0.02, isLeg ? -0.05 : 0, pivot);
      end.userData.end = true;
      return pivot;
    };
    const armL = limb(-0.31, 0.42, 0.32, 0.14, 0.13, false);
    const armR = limb(0.31, 0.42, 0.32, 0.14, 0.13, false);
    torso.add(armL, armR);
    const legL = limb(-0.12, 0.6, 0.42, 0.18, 0.09, true);
    const legR = limb(0.12, 0.6, 0.42, 0.18, 0.09, true);
    body.add(legL, legR);

    return { root, body, torso, head, eyes, armL, armR, legL, legR, phase: 0 };
  }

  // -------------------------------------------------------------------------
  // Pools: obstacles (each slot owns every obstacle shape), coins and collect sparks.
  // -------------------------------------------------------------------------
  buildPools() {
    const m = this.mats;
    this.obstacles = [];
    for (let i = 0; i < 7; i += 1) {
      const group = new THREE.Group();
      const shapes = {};
      // hurdle: two posts and a striped bar
      const hurdle = new THREE.Group();
      this.box(0.1, 0.62, 0.12, m.obstacleDark, -0.8, 0.31, 0, hurdle);
      this.box(0.1, 0.62, 0.12, m.obstacleDark, 0.8, 0.31, 0, hurdle);
      for (let s = 0; s < 5; s += 1) {
        this.box(0.32, 0.2, 0.16, s % 2 ? m.obstacleDark : m.obstacle, -0.64 + s * 0.32, 0.5, 0, hurdle);
      }
      shapes.hurdle = hurdle;
      // crate: box with darker frame bands
      const crate = new THREE.Group();
      this.box(0.74, 0.74, 0.74, m.obstacle, 0, 0.37, 0, crate);
      this.box(0.78, 0.08, 0.78, m.obstacleDark, 0, 0.06, 0, crate);
      this.box(0.78, 0.08, 0.78, m.obstacleDark, 0, 0.7, 0, crate);
      this.box(0.08, 0.74, 0.78, m.obstacleDark, -0.35, 0.37, 0, crate);
      this.box(0.08, 0.74, 0.78, m.obstacleDark, 0.35, 0.37, 0, crate);
      shapes.crate = crate;
      // block: low wide barrier with warning light
      const block = new THREE.Group();
      this.box(1.25, 0.36, 0.62, m.obstacle, 0, 0.18, 0, block);
      this.box(1.1, 0.06, 0.64, m.obstacleDark, 0, 0.3, 0, block);
      this.box(0.18, 0.06, 0.18, m.glow, 0, 0.39, 0, block);
      shapes.block = block;
      // cones: three traffic cones
      const cones = new THREE.Group();
      for (let c = -1; c <= 1; c += 1) {
        const cone = new THREE.Mesh(this.geo.cone, m.obstacle);
        cone.position.set(c * 0.55, 0, 0);
        cones.add(cone);
        this.box(0.36, 0.05, 0.36, m.obstacleDark, c * 0.55, 0.025, 0, cones);
      }
      shapes.cones = cones;
      Object.values(shapes).forEach((s) => { s.visible = false; group.add(s); });
      group.visible = false;
      this.scene.add(group);
      this.obstacles.push({ group, shapes, active: false, type: null, z: 0 });
    }

    this.coins = [];
    for (let i = 0; i < 26; i += 1) {
      const mesh = new THREE.Mesh(this.geo.coin, m.coin);
      mesh.visible = false;
      this.scene.add(mesh);
      this.coins.push({ mesh, active: false, z: 0, y: 0, taken: false, t: 0 });
    }

    this.sparks = [];
    for (let i = 0; i < 36; i += 1) {
      const mesh = this.box(0.08, 0.08, 0.08, m.spark);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({ mesh, life: 0, v: new THREE.Vector3() });
    }
  }

  // -------------------------------------------------------------------------
  // Game state
  // -------------------------------------------------------------------------
  reset() {
    this.state = 'idle';          // idle | running | crashed | over
    this.speed = START_SPEED;
    this.elapsed = 0;
    this.nextSpeedUp = SPEED_INTERVAL;
    this.distance = 0;
    this.score = 0;
    this.coinsTaken = 0;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.sinceGround = 0;
    this.jumpBuffer = 0;
    this.spawnGap = 18;
    this.crash = null;
    this.shake = 0;
    this.obstacles.forEach((o) => { o.active = false; o.group.visible = false; });
    this.coins.forEach((c) => { c.active = false; c.mesh.visible = false; });
    this.sparks.forEach((s) => { s.life = 0; s.mesh.visible = false; });
    const r = this.robot;
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, Math.PI, 0);      // faces the camera on the start screen
    r.body.rotation.set(0, 0, 0);
    r.eyes.forEach((e) => { e.visible = true; });
    this.turn = 0;
  }

  start() {
    this.reset();
    this.state = 'running';
    this.turn = 1;
  }

  jump() {
    if (this.state !== 'running') return;
    this.jumpBuffer = JUMP_BUFFER;
  }

  // -------------------------------------------------------------------------
  // Frame update
  // -------------------------------------------------------------------------
  update(dt) {
    dt = Math.min(dt, 1 / 20);
    const r = this.robot;
    const running = this.state === 'running';

    // Turn from facing the camera to running away from it.
    const targetYaw = this.turn ? 0 : Math.PI;
    r.root.rotation.y += (targetYaw - r.root.rotation.y) * Math.min(1, dt * 7);

    if (running) {
      this.elapsed += dt;
      if (this.elapsed >= this.nextSpeedUp) {
        this.speed = Math.min(MAX_SPEED, this.speed + SPEED_STEP);
        this.nextSpeedUp += SPEED_INTERVAL;
      }
      const move = this.speed * dt;
      this.distance += move;
      this.score += move * 2;

      // Jump physics with a short coyote time and input buffer.
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
      this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;
      if (this.jumpBuffer > 0 && (this.grounded || this.sinceGround < COYOTE) && this.vy <= 0) {
        this.vy = JUMP_VELOCITY;
        this.grounded = false;
        this.jumpBuffer = 0;
        this.sinceGround = COYOTE;
      }
      if (!this.grounded) {
        this.vy -= GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) {
          this.y = 0;
          this.vy = 0;
          this.grounded = true;
          this.shake = 0.05;
        }
      }

      this.scroll(move);
      this.spawn(move);
      this.collide();
      this.onScore(this.scoreValue());
    } else if (this.state === 'idle') {
      this.scroll(dt * 1.2);
    }

    this.animateRobot(dt);
    this.updateSparks(dt);
    this.coins.forEach((c) => {
      if (!c.active) return;
      c.mesh.rotation.y += dt * 4;
      if (c.taken) {
        c.t += dt;
        c.mesh.scale.setScalar(1 + c.t * 4);
        c.mesh.position.y = c.y + c.t * 2;
        if (c.t > 0.18) { c.active = false; c.mesh.visible = false; }
      }
    });

    // Camera follows the robot height softly; small landing shake.
    this.shake = Math.max(0, this.shake - dt);
    const cam = this.camera;
    cam.position.y = this.cameraBase.y + this.y * 0.35 + (this.shake ? (Math.random() - 0.5) * this.shake : 0);
    cam.position.x = this.crash ? Math.sin(this.crash.t * 40) * 0.08 * Math.max(0, 1 - this.crash.t * 2) : 0;
    cam.lookAt(0, 0.85 + this.y * 0.3, -6);
  }

  scoreValue() {
    return Math.floor(this.score) + this.coinsTaken * 25;
  }

  scroll(move) {
    for (const s of this.scrollers) {
      s.mesh.position.z += move;
      if (s.mesh.position.z > DESPAWN_Z) s.mesh.position.z -= s.span;
    }
    for (const o of this.obstacles) {
      if (!o.active) continue;
      o.z += move;
      o.group.position.z = o.z;
      if (o.z > DESPAWN_Z) { o.active = false; o.group.visible = false; }
    }
    for (const c of this.coins) {
      if (!c.active || c.taken) continue;
      c.z += move;
      c.mesh.position.z = c.z;
      if (c.z > DESPAWN_Z) { c.active = false; c.mesh.visible = false; }
    }
  }

  // Controlled randomness: one obstacle per spawn, with a gap that always allows the robot to
  // land and jump again at the current speed.
  spawn(move) {
    this.spawnGap -= move;
    if (this.spawnGap > 0) return;
    const jumpLength = AIR_TIME * this.speed;
    const minGap = jumpLength + 1.6 + this.speed * 0.32;
    const type = TYPE_KEYS[Math.floor(Math.random() * Math.min(TYPE_KEYS.length, 2 + Math.floor(this.elapsed / 12)))];
    const ob = this.obstacles.find((o) => !o.active);
    if (ob) {
      ob.active = true;
      ob.type = type;
      ob.z = SPAWN_Z;
      Object.entries(ob.shapes).forEach(([k, s]) => { s.visible = k === type; });
      ob.group.position.set(0, 0, SPAWN_Z);
      ob.group.visible = true;
      // Coins: an arc over the obstacle that follows the jump curve, or a ground line after it.
      if (Math.random() < 0.55) {
        const n = 5;
        for (let i = 0; i < n; i += 1) {
          const t = (i + 0.5) / n;
          const dz = (t - 0.5) * jumpLength * 0.85;
          const air = (t * AIR_TIME);
          const y = Math.max(0.5, JUMP_VELOCITY * air - 0.5 * GRAVITY * air * air) + 0.45;
          this.placeCoin(SPAWN_Z + dz, Math.min(y, 2.3));
        }
      } else if (Math.random() < 0.7) {
        const start = SPAWN_Z - jumpLength * 0.6 - 1.2;
        for (let i = 0; i < 4; i += 1) this.placeCoin(start - i * 1.1, 0.5);
      }
    }
    this.spawnGap = minGap + Math.random() * this.speed * 0.9;
  }

  placeCoin(z, y) {
    const c = this.coins.find((k) => !k.active);
    if (!c) return;
    c.active = true;
    c.taken = false;
    c.t = 0;
    c.z = z;
    c.y = y;
    c.mesh.position.set(0, y, z);
    c.mesh.scale.setScalar(1);
    c.mesh.visible = true;
  }

  collide() {
    const rx = 0.24;
    const rz = 0.16;
    const bottom = this.y + 0.03;
    const top = this.y + 1.32;
    for (const o of this.obstacles) {
      if (!o.active) continue;
      const t = OBSTACLE_TYPES[o.type];
      const shrink = 0.06;
      if (Math.abs(o.z) < t.d / 2 + rz - shrink && rx < t.w / 2 && bottom < t.h - shrink && top > 0) {
        this.hit(o);
        return;
      }
    }
    for (const c of this.coins) {
      if (!c.active || c.taken) continue;
      if (Math.abs(c.z) < 0.42 && c.y > bottom - 0.1 && c.y < top + 0.15) {
        c.taken = true;
        this.coinsTaken += 1;
        this.burst(c.y, c.z);
        this.onCoin(this.coinsTaken);
      }
    }
  }

  hit() {
    this.state = 'crashed';
    this.crash = { t: 0, vy: 4.5, vz: 5, spin: 0 };
    this.vy = 0;
    this.onCrash(this.scoreValue());
  }

  burst(y, z) {
    let spawned = 0;
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      s.life = 0.35 + Math.random() * 0.15;
      s.mesh.position.set(0, y, z);
      s.v.set((Math.random() - 0.5) * 5, Math.random() * 4 + 1, (Math.random() - 0.5) * 3);
      s.mesh.visible = true;
      spawned += 1;
      if (spawned >= 8) break;
    }
  }

  updateSparks(dt) {
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.v.y -= 12 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      if (s.life <= 0) s.mesh.visible = false;
    }
  }

  animateRobot(dt) {
    const r = this.robot;
    if (this.state === 'running') {
      r.phase += dt * (6 + this.speed * 0.55);
      const s = Math.sin(r.phase);
      if (this.grounded) {
        r.legL.rotation.x = s * 0.95;
        r.legR.rotation.x = -s * 0.95;
        r.armL.rotation.x = -s * 0.85;
        r.armR.rotation.x = s * 0.85;
        r.armL.rotation.z = 0;
        r.armR.rotation.z = 0;
        r.body.position.y = Math.abs(Math.cos(r.phase)) * 0.07;
        r.torso.rotation.x = -0.14;
        r.head.rotation.x = 0.06;
      } else {
        // Jump pose: knees tucked, arms up while rising and spread on the way down.
        const rising = this.vy > 0;
        const ease = (a, b) => a + (b - a) * Math.min(1, dt * 14);
        r.legL.rotation.x = ease(r.legL.rotation.x, -0.9);
        r.legR.rotation.x = ease(r.legR.rotation.x, 0.5);
        r.armL.rotation.x = ease(r.armL.rotation.x, rising ? -2.6 : -1.4);
        r.armR.rotation.x = ease(r.armR.rotation.x, rising ? -2.6 : -1.4);
        r.armL.rotation.z = ease(r.armL.rotation.z, rising ? 0 : -0.5);
        r.armR.rotation.z = ease(r.armR.rotation.z, rising ? 0 : 0.5);
        r.body.position.y = 0;
        r.torso.rotation.x = ease(r.torso.rotation.x, rising ? -0.25 : 0.05);
      }
      r.root.position.y = this.y;
      r.root.position.z = 0;
    } else if (this.state === 'crashed' || this.state === 'over') {
      const c = this.crash;
      if (c) {
        c.t += dt;
        c.vy -= GRAVITY * 0.6 * dt;
        r.root.position.y = Math.max(0, r.root.position.y + c.vy * dt);
        r.root.position.z = Math.min(2.2, r.root.position.z + c.vz * dt);
        c.vz *= 0.9;
        r.body.rotation.x = Math.min(1.45, r.body.rotation.x + dt * 5);
        r.body.rotation.z = Math.sin(c.t * 14) * 0.2 * Math.max(0, 1 - c.t);
        r.armL.rotation.x = -2.2;
        r.armR.rotation.x = -1.6;
        r.armL.rotation.z = -0.8;
        r.armR.rotation.z = 0.8;
        r.legL.rotation.x = 0.4;
        r.legR.rotation.x = -0.3;
        const flicker = c.t < 0.7 ? Math.sin(c.t * 60) > 0 : false;
        r.eyes.forEach((e) => { e.visible = flicker; });
        if (c.t > 0.85 && this.state === 'crashed') this.state = 'over';
      }
    } else {
      // Idle on the start screen: breathing and a small wave.
      r.phase += dt * 2.2;
      r.body.position.y = Math.sin(r.phase) * 0.02;
      r.legL.rotation.x = 0;
      r.legR.rotation.x = 0;
      r.armL.rotation.x = 0;
      r.armL.rotation.z = -0.1;
      r.armR.rotation.x = -2.5 + Math.sin(r.phase * 2.4) * 0.35;
      r.armR.rotation.z = 0.25;
      r.torso.rotation.x = 0;
      r.head.rotation.z = Math.sin(r.phase * 0.7) * 0.08;
    }
  }

  render() {
    const renderer = this.renderer;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearAlpha();
    renderer.setRenderTarget(this.rt);
    renderer.setClearAlpha(1);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearAlpha(prevClear);
  }

  get texture() {
    return this.rt.texture;
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.rt.dispose();
    this.scene.clear();
  }
}
