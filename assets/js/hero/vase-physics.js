// A small, isolated rigid-body world. Only the personal portfolio opts into it.
// Metres, kilograms, seconds; 120 Hz substeps prevent fast throws crossing thin objects.
import * as THREE from 'three';
import * as C from '../vendor/cannon-es.js';

const FIXED = 1 / 120;
const BREAK_SPEED = 1.35;
const MASS = 0.18;
const V = (p) => new C.Vec3(p.x, p.y, p.z);

export class VasePhysics {
  constructor(hero) {
    this.hero = hero;
    this.vase = hero.diffuser.group;
    this.scale = this.vase.scale.x;
    this.broken = false;
    this.fragments = [];
    this.elapsed = 0;
    this.mobile = hero.isMobile();
    this.world = new C.World({ gravity: new C.Vec3(0, -9.81, 0), allowSleep: true });
    this.world.solver.iterations = 12;
    this.world.defaultContactMaterial.friction = 0.55;
    this.world.defaultContactMaterial.restitution = 0.12;
    this.colliders = [];
    const desk = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(7, 0.45, 0.85)) });
    desk.position.set(0, -0.45, -0.15);
    this.world.addBody(desk);
    this.desk = desk;
    this.monitor = this.addCollider(new C.Box(new C.Vec3(0.94, 0.68, 0.045)));
    this.stand = this.addCollider(new C.Box(new C.Vec3(0.28, 0.035, 0.2)));
    this.robot = this.addCollider(new C.Box(new C.Vec3(0.16, 0.27, 0.14)));
    this.body = new C.Body({ mass: MASS, linearDamping: 0.12, angularDamping: 0.3,
      sleepSpeedLimit: 0.06, sleepTimeLimit: 0.7 });
    this.body.addShape(new C.Cylinder(0.04 * this.scale, 0.056 * this.scale, 0.156 * this.scale, 16));
    this.body.position.copy(V(this.vase.position));
    this.body.position.y += 0.078 * this.scale;
    this.body.addEventListener('collide', (event) => {
      const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
      if (!this.broken && speed > BREAK_SPEED) this.impact = { speed, other: event.body };
    });
    this.world.addBody(this.body);
    this.body.sleep();
    this.initial = this.vase.position.clone();
    this.syncColliders();
  }

  addCollider(shape) {
    const body = new C.Body({ type: C.Body.KINEMATIC, shape });
    this.world.addBody(body);
    this.colliders.push(body);
    return body;
  }

  syncColliders() {
    const h = this.hero;
    h.scene.updateMatrixWorld(true);
    const housing = h.monitor.getObjectByName('MonitorBody');
    const center = housing ? housing.getWorldPosition(new THREE.Vector3()) : h.monitor.localToWorld(new THREE.Vector3(0, 0.8, 0));
    this.monitor.position.copy(V(center));
    this.monitor.quaternion.copy(h.monitor.getWorldQuaternion(new THREE.Quaternion()));
    if (housing) {
      housing.geometry.computeBoundingBox();
      const half = housing.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      this.monitor.shapes[0].halfExtents.set(half.x, half.y, half.z + 0.02);
      this.monitor.shapes[0].updateConvexPolyhedronRepresentation();
      this.monitor.updateBoundingRadius();
    }
    this.monitor.collisionFilterMask = h.monitorRoot.visible ? -1 : 0;
    this.monitor.aabbNeedsUpdate = true;
    this.stand.position.set(0, 0.035, -0.06);
    this.stand.collisionFilterMask = h.monitorRoot.visible ? -1 : 0;
    const box = new THREE.Box3().setFromObject(h.robot.group);
    const p = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    this.robot.position.copy(V(p));
    const shape = this.robot.shapes[0];
    shape.halfExtents.set(Math.max(size.x * 0.8, 0.08), Math.max(size.y, 0.08), Math.max(size.z * 0.8, 0.08));
    shape.updateConvexPolyhedronRepresentation();
    this.robot.updateBoundingRadius();
    this.robot.aabbNeedsUpdate = true;
  }

  reframe(mobile) {
    if (mobile === this.mobile || this.broken || this.drag) return;
    const old = this.scale;
    this.scale = mobile ? 1.55 : 2.24;
    const ratio = this.scale / old;
    const next = new THREE.Vector3(mobile ? 0.24 : 1.24, 0, mobile ? -0.3 : 0.08);
    this.body.position.x = next.x + (this.body.position.x - this.initial.x) * ratio;
    this.body.position.y *= ratio;
    this.body.position.z = next.z + (this.body.position.z - this.initial.z) * ratio;
    this.body.removeShape(this.body.shapes[0]);
    this.body.addShape(new C.Cylinder(0.04 * this.scale, 0.056 * this.scale, 0.156 * this.scale, 16));
    this.vase.scale.setScalar(this.scale);
    this.initial.copy(next);
    this.mobile = mobile;
  }

  cursorPoint(event) {
    const h = this.hero;
    h.setNdc(event);
    h.raycaster.setFromCamera(h.ndc, h.camera);
    return h.raycaster.ray.intersectPlane(this.plane, new THREE.Vector3());
  }

  grab(event, point) {
    if (this.broken) return;
    const normal = this.hero.camera.getWorldDirection(new THREE.Vector3());
    this.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
    this.offset = new THREE.Vector3().copy(this.body.position).sub(point);
    this.target = new THREE.Vector3().copy(this.body.position);
    this.drag = true;
    this.body.wakeUp();
    this.oldTouchAction = this.hero.canvas.style.touchAction;
    this.hero.canvas.style.touchAction = 'none';
    this.hero.canvas.style.cursor = 'grabbing';
  }

  move(event) {
    if (!this.drag || this.broken) return;
    const p = this.cursorPoint(event);
    if (!p) return;
    this.target.copy(p).add(this.offset);
    // Keep the grab in the scene, while allowing a real impact below the desktop.
    this.target.x = THREE.MathUtils.clamp(this.target.x, -2.5, 2.5);
    this.target.y = THREE.MathUtils.clamp(this.target.y, -0.2, 2.6);
    this.target.z = THREE.MathUtils.clamp(this.target.z, -0.6, 0.45);
  }

  release(throwIt = true) {
    this.drag = false;
    if (!throwIt && !this.broken) this.body.velocity.setZero();
    this.hero.canvas.style.touchAction = this.oldTouchAction || '';
    this.hero.canvas.style.cursor = '';
    document.body.classList.remove('is-interactive');
  }

  update(dt) {
    this.syncColliders();
    this.elapsed += Math.min(dt, 0.05);
    while (this.elapsed >= FIXED) {
      if (this.drag && !this.broken) {
        // A damped grab pulls the dynamic body: contact impulses still stop it at surfaces.
        const v = V(this.target).vsub(this.body.position).scale(30);
        if (v.length() > 7) v.scale(7 / v.length(), v);
        this.body.velocity.copy(v);
        this.body.angularVelocity.scale(0.9, this.body.angularVelocity);
        this.body.force.y += MASS * 9.81;
      }
      this.world.step(FIXED);
      if (this.impact && !this.broken) this.fracture(this.impact);
      this.elapsed -= FIXED;
    }
    if (!this.broken) {
      this.vase.quaternion.copy(this.body.quaternion);
      this.vase.position.copy(this.body.position).add(new THREE.Vector3(0, -0.078 * this.scale, 0).applyQuaternion(this.vase.quaternion));
    }
    for (const { mesh, body } of this.fragments) {
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }
  }

  // Build watertight ceramic shell cells. The inside has real thickness and fracture faces;
  // the same convex vertices drive contact, rotation and the visible fragment.
  shellPiece(points, material, velocity) {
    const center = points.reduce((v, p) => v.add(p), new THREE.Vector3()).multiplyScalar(1 / points.length);
    const local = points.map((p) => p.clone().sub(center));
    const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    for (const face of faces) {
      const a = local[face[0]], b = local[face[1]], c = local[face[2]];
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      const middle = face.reduce((v, i) => v.add(local[i]), new THREE.Vector3());
      if (n.dot(middle) < 0) face.reverse();
    }
    const verts = [];
    for (const f of faces) for (const i of [f[0], f[1], f[2], f[0], f[2], f[3]]) verts.push(...local[i].toArray());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    const body = new C.Body({ mass: MASS / 40, shape: new C.ConvexPolyhedron({ vertices: local.map(V), faces }),
      linearDamping: 0.18, angularDamping: 0.25, sleepSpeedLimit: 0.055, sleepTimeLimit: 0.8 });
    this.vase.localToWorld(center.divideScalar(this.scale));
    body.position.copy(V(center));
    body.quaternion.copy(this.vase.getWorldQuaternion(new THREE.Quaternion()));
    body.velocity.copy(velocity);
    // Small fracture separation, bounded so shards land near the point of impact.
    const away = center.clone().sub(new THREE.Vector3().copy(this.body.position));
    body.velocity.x += away.x * 2;
    body.velocity.z += away.z * 2;
    body.velocity.y += 0.15;
    body.angularVelocity.set(away.z * 12, away.x * 9, -away.x * 12);
    this.addFragment(mesh, body);
  }

  addFragment(mesh, body) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.hero.scene.add(mesh);
    this.world.addBody(body);
    this.fragments.push({ mesh, body });
  }

  fracture(impact) {
    this.broken = true;
    this.release();
    const h = this.hero;
    if (h.down?.name === 'vase') {
      const id = h.down.id;
      h.down = null;
      try { h.canvas.releasePointerCapture(id); } catch { /* capture already lost */ }
    }
    h._pickables = null;
    this.vase.updateMatrixWorld(true);
    const velocity = this.body.velocity.clone();
    // Contact resolution already removed the incoming speed; conserve a restrained fraction
    // of the pre-impact energy rather than making an explosive particle effect.
    velocity.scale(0.45, velocity);
    if (impact.other === this.robot) h.robot.poke(this.vase.getWorldPosition(new THREE.Vector3()));
    const rows = [[0, 0.05], [0.025, 0.061], [0.065, 0.062], [0.105, 0.058], [0.14, 0.042], [0.156, 0.02]];
    const material = this.vase.children[0].material;
    for (let row = 0; row < rows.length - 1; row++) {
      for (let col = 0; col < 8; col++) {
        const a = col / 8 * Math.PI * 2;
        const b = (col + 1) / 8 * Math.PI * 2;
        const [y0, r0] = rows[row], [y1, r1] = rows[row + 1];
        const vertex = (r, y, angle) => new THREE.Vector3(r * Math.cos(angle), y, r * Math.sin(angle));
        const points = [vertex(r0, y0, a), vertex(r0, y0, b), vertex(r1, y1, b), vertex(r1, y1, a),
          vertex(r0 - 0.005, y0, a), vertex(r0 - 0.005, y0, b), vertex(r1 - 0.005, y1, b), vertex(r1 - 0.005, y1, a)];
        // Mesh and collision hull are both in world units after removing the parent's scale.
        this.shellPiece(points.map((p) => p.multiplyScalar(this.scale)), material, velocity);
      }
    }
    // Neck, rim and reeds become independent bodies, keeping their exact rendered shapes.
    for (const child of [...this.vase.children].slice(1)) {
      if (child.geometry?.type === 'CircleGeometry') continue;
      const mesh = child.clone(true);
      const box = new THREE.Box3().setFromObject(child);
      const center = box.getCenter(new THREE.Vector3());
      const q = child.getWorldQuaternion(new THREE.Quaternion());
      const reed = child.name.startsWith('DiffuserStick');
      const shape = reed ? new C.Cylinder(0.0034 * this.scale, 0.0034 * this.scale, 0.42 * this.scale, 6)
        : new C.Cylinder(0.021 * this.scale, 0.021 * this.scale, 0.015 * this.scale, 12);
      const body = new C.Body({ mass: reed ? 0.002 : 0.008, shape, linearDamping: 0.25, angularDamping: 0.3,
        sleepSpeedLimit: 0.06, sleepTimeLimit: 1 });
      body.position.copy(V(center));
      body.quaternion.copy(q);
      if (child.geometry?.type === 'TorusGeometry') body.quaternion.mult(new C.Quaternion().setFromEuler(Math.PI / 2, 0, 0), body.quaternion);
      if (reed) {
        // The child's group has the reed's tilt; offset its translated geometry to the COM.
        mesh.children[0].geometry = mesh.children[0].geometry.clone();
        mesh.children[0].geometry.translate(0, -(0.42 / 2 - 0.13), 0);
      }
      mesh.scale.copy(child.getWorldScale(new THREE.Vector3()));
      body.velocity.copy(velocity);
      body.angularVelocity.set(1.4, 0.7, reed ? 2.1 : 1);
      this.addFragment(mesh, body);
    }
    this.vase.visible = false;
    this.world.removeBody(this.body);
    // No timeout/removal: sleeping bodies and visible fragments survive until page reload.
  }

  dispose() {
    this.release(false);
    for (const { mesh } of this.fragments) {
      this.hero.scene.remove(mesh);
      mesh.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
    }
    this.fragments.length = 0;
    this.world.bodies.slice().forEach((body) => this.world.removeBody(body));
  }
}
