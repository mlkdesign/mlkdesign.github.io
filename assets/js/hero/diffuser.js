// MLK.STUDIO hero — aroma diffuser: matte beige ceramic vase, metal neck, six thin black
// reed sticks. Each stick is its own object pivoting inside the neck. A light spring model
// (no physics engine) makes them behave like stiff wooden rods: the cursor pushes a stick in
// the direction it moves, neighbours knock each other a little, the neck limits the angle,
// and they sway and settle.

import * as THREE from 'three';

const STICKS = 6;
const LENGTH = 0.42;                 // whole stick
const INSIDE = 0.13;                 // part below the neck, inside the vase
const RADIUS = 0.0034;
const MAX_TILT = 0.2;                // rad from rest, the neck stops it there
const K = 70;                        // spring stiffness (rad/s^2 per rad)
const C = 3.2;                       // damping
const TOUCH = 0.022;                 // world radius of the cursor's "finger"

export class Diffuser {
  constructor({ ceramic, metal, wood }) {
    this.group = new THREE.Group();
    this.group.name = 'Diffuser';
    this.sticks = [];

    // Vase: a lathe profile (base, belly, shoulder, short neck).
    const pts = [
      [0.0, 0.0], [0.05, 0.0], [0.056, 0.004], [0.06, 0.02], [0.062, 0.06], [0.06, 0.1],
      [0.054, 0.124], [0.04, 0.142], [0.026, 0.152], [0.02, 0.156], [0.0, 0.156],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), ceramic);
    vase.name = 'DiffuserVase';
    vase.castShadow = true;
    vase.receiveShadow = true;
    this.group.add(vase);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.021, 0.026, 40, 1, true), metal);
    neck.position.y = 0.167;
    neck.castShadow = true;
    this.group.add(neck);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.0175, 0.0028, 10, 40), metal);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.18;
    this.group.add(lip);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.016, 32), new THREE.MeshBasicMaterial({ color: 0x050403 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.178;
    this.group.add(hole);

    this.pivotY = 0.172;
    const geo = new THREE.CylinderGeometry(RADIUS * 0.85, RADIUS, LENGTH, 8);
    geo.translate(0, LENGTH / 2 - INSIDE, 0);     // origin at the pivot in the neck
    for (let i = 0; i < STICKS; i += 1) {
      const az = (i / STICKS) * Math.PI * 2 + 0.4;
      const lean = 0.09 + ((i * 37) % 5) * 0.022;   // 5..14 degrees outward, all different
      const pivot = new THREE.Group();
      pivot.name = `DiffuserStick_${String(i + 1).padStart(2, '0')}`;
      // Pivots sit on a small circle inside the neck.
      pivot.position.set(Math.cos(az) * 0.007, this.pivotY, Math.sin(az) * 0.007);
      const mesh = new THREE.Mesh(geo, wood);
      mesh.castShadow = true;
      pivot.add(mesh);
      this.group.add(pivot);
      this.sticks.push({
        pivot,
        rest: new THREE.Vector2(Math.cos(az) * lean, Math.sin(az) * lean),   // tilt about z (x lean) / x (z lean)
        u: new THREE.Vector2(0, 0),            // offset from rest, rad
        v: new THREE.Vector2(0, 0),
        side: i % 2 ? 1 : -1,
      });
    }
    this.apply();
    this.active = false;
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
  }

  tipLocal(s, out) {
    const ax = s.rest.x + s.u.x;
    const az = s.rest.y + s.u.y;
    // Small rotation of the up vector by the two tilt angles.
    out.set(Math.sin(ax), 1, Math.sin(az)).normalize().multiplyScalar(LENGTH - INSIDE);
    return out.add(s.pivot.position);
  }

  apply() {
    for (const s of this.sticks) {
      s.pivot.rotation.set(s.rest.y + s.u.y, 0, -(s.rest.x + s.u.x), 'XYZ');
    }
  }

  // ray: world-space THREE.Ray from the cursor; vel: cursor velocity in world units/s on the
  // diffuser's plane (x, y).
  push(ray, vel) {
    if (!ray) return;
    const inv = this.group.matrixWorld.clone().invert();
    const local = ray.clone().applyMatrix4(inv);
    const lv = vel.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(inv));
    const speed = Math.hypot(lv.x, lv.y);
    if (speed < 0.02) return;
    for (const s of this.sticks) {
      const a = this.tmpA.copy(s.pivot.position);
      const b = this.tipLocal(s, this.tmpB);
      const onRay = new THREE.Vector3();
      const onSeg = new THREE.Vector3();
      const d2 = local.distanceSqToSegment(a, b, onRay, onSeg);
      if (d2 > TOUCH * TOUCH) continue;
      // Lever: a push near the tip turns the stick more than one near the neck.
      const lever = THREE.MathUtils.clamp(onSeg.distanceTo(a) / (LENGTH - INSIDE), 0.15, 1);
      const gain = 5.5 * lever * (1 - Math.sqrt(d2) / TOUCH);
      s.v.x += lv.x * gain;
      // Sideways motion also tips it a little forward or back, so sticks part in depth.
      s.v.y += lv.x * gain * 0.35 * s.side + lv.y * gain * 0.2;
      this.active = true;
    }
  }

  update(dt) {
    if (!this.active) return false;
    dt = Math.min(dt, 1 / 30);
    let energy = 0;
    for (const s of this.sticks) {
      s.v.x += (-K * s.u.x - C * s.v.x) * dt;
      s.v.y += (-K * s.u.y - C * s.v.y) * dt;
      s.u.addScaledVector(s.v, dt);
      // The neck: total tilt from rest is limited; the rod knocks the rim and loses speed.
      const len = s.u.length();
      if (len > MAX_TILT) {
        s.u.multiplyScalar(MAX_TILT / len);
        const n = s.u.clone().normalize();
        const out = s.v.dot(n);
        if (out > 0) s.v.addScaledVector(n, -out * 1.4);
      }
    }
    // Neighbours: tips that come too close push each other apart.
    const tips = this.sticks.map((s) => this.tipLocal(s, new THREE.Vector3()));
    for (let i = 0; i < tips.length; i += 1) {
      for (let j = i + 1; j < tips.length; j += 1) {
        const dx = tips[j].x - tips[i].x;
        const dz = tips[j].z - tips[i].z;
        const d = Math.hypot(dx, dz);
        if (d < 0.014 && d > 1e-5) {
          const f = (0.014 - d) * 40;
          this.sticks[i].v.x -= (dx / d) * f;
          this.sticks[i].v.y -= (dz / d) * f;
          this.sticks[j].v.x += (dx / d) * f;
          this.sticks[j].v.y += (dz / d) * f;
        }
      }
    }
    for (const s of this.sticks) energy += s.u.lengthSq() + s.v.lengthSq() * 0.02;
    this.apply();
    if (energy < 1e-7) {
      this.sticks.forEach((s) => { s.u.set(0, 0); s.v.set(0, 0); });
      this.apply();
      this.active = false;
    }
    return true;
  }
}
