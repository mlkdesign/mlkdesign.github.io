// Run: node tools/hero-vase/test.mjs (fetches the same pinned Three.js as the site).
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = new URL('../../', import.meta.url);
const dir = await mkdtemp(join(tmpdir(), 'mlk-vase-'));
try {
  const response = await fetch('https://unpkg.com/three@0.160.0/build/three.module.js');
  assert(response.ok);
  await writeFile(join(dir, 'three.mjs'), await response.text());
  await writeFile(join(dir, 'cannon.mjs'), await readFile(new URL('assets/js/vendor/cannon-es.js', root)));
  for (const [source, target] of [['diffuser', 'diffuser'], ['vase-physics', 'physics']]) {
    const code = await readFile(new URL(`assets/js/hero/${source}.js`, root), 'utf8');
    await writeFile(join(dir, `${target}.mjs`), code.replace("'three'", "'./three.mjs'").replace("'../vendor/cannon-es.js'", "'./cannon.mjs'"));
  }
  const T = await import(`file://${dir}/three.mjs`);
  const { Diffuser } = await import(`file://${dir}/diffuser.mjs`);
  const { VasePhysics } = await import(`file://${dir}/physics.mjs`);
  globalThis.document = { body: { classList: { remove() {} } } };
  const mat = new T.MeshStandardMaterial();
  function fixture() {
    const d = new Diffuser({ ceramic: mat, metal: mat, wood: mat });
    d.group.scale.setScalar(2.24); d.group.position.set(1.24, 0, 0.08);
    const scene = new T.Scene(); scene.add(d.group);
    const robot = new T.Group(); robot.add(new T.Mesh(new T.BoxGeometry(0.3, 0.5, 0.3), mat));
    robot.position.set(-1.13, 0.25, 0.16); scene.add(robot);
    const monitor = new T.Group(); scene.add(monitor);
    const h = { scene, diffuser: d, monitor, monitorRoot: { visible: true }, isMobile: () => false,
      robot: { group: robot, poke() {} }, canvas: { style: {}, releasePointerCapture() {} } };
    return new VasePhysics(h);
  }
  const step = (p, seconds) => { for (let i = 0; i < seconds * 120; i++) p.update(1 / 120); };
  const still = fixture(); step(still, 2);
  assert(!still.broken, 'An untouched vase must not break');
  const height = still.body.position.y;
  still.reframe(true); assert.equal(still.scale, 1.55);
  still.reframe(false); assert(Math.abs(still.body.position.y - height) < 1e-8);
  still.body.wakeUp(); still.body.position.y += 0.015; step(still, 2);
  assert(!still.broken, 'A gentle placement must not break the vase');
  for (const obstacle of ['desk', 'monitor', 'robot']) {
    const p = fixture(); let hit = null;
    p.body.addEventListener('collide', (event) => { if (!p.broken) hit = event.body; });
    p.body.wakeUp();
    if (obstacle === 'desk') p.body.position.y = 1.2;
    else if (obstacle === 'monitor') { p.body.position.set(1.3, 0.8, 0); p.body.velocity.set(-4, 0, 0); }
    else { p.body.position.set(-0.65, 0.3, 0.16); p.body.velocity.set(-4, 0, 0); }
    step(p, 0.7);
    assert(p.broken, `${obstacle} must break the vase on impact`);
    assert.equal(hit, p[obstacle], `Expected contact with ${obstacle}`);
    assert.equal(p.fragments.length, 48);
    assert(!p.vase.visible);
    step(p, 10);
    assert(p.fragments.every(({ body }) => [body.position.x, body.position.y, body.position.z].every(Number.isFinite)));
    assert(p.fragments.filter(({ body }) => body.position.y > -0.1).length >= 40, 'Most fragments land on the table');
    const objects = p.fragments.map(f => f.mesh);
    p.reframe(true); step(p, 5);
    assert.deepEqual(p.fragments.map(f => f.mesh), objects, 'Resize and elapsed time must not clear shards');
    p.dispose(); assert.equal(p.world.bodies.length, 0);
    console.log(`PASS ${obstacle}: impact, 48 fragments, settling and persistence`);
  }
  assert.equal(fixture().fragments.length, 0, 'A fresh page starts intact');
  const sceneCode = await readFile(new URL('assets/js/hero/scene.js', root), 'utf8');
  const personal = await readFile(new URL('tv-hero.js', root), 'utf8');
  const upwork = await readFile(new URL('upwork/tv-hero.js', root), 'utf8');
  assert(sceneCode.includes('vasePhysics = false'));
  assert(personal.includes('vasePhysics: true'));
  assert(!upwork.includes('vasePhysics: true'), 'Upwork keeps its existing behavior');
  console.log('PASS gentle handling, responsive layout, fresh scene and edition isolation');
} finally { await rm(dir, { recursive: true, force: true }); }
