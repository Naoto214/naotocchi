// Run with node --test <this file>.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {createSurfaceCuller} from '../../../art/coast/visible-surface.mjs';

for (const indexed of [false, true]) {
  test('coast triangles survive every visible camera angle (' + (indexed ? 'indexed' : 'triangle soup') + ')', () => {
    const grid = new T.PlaneGeometry(800, 1600, 24, 24).rotateX(-Math.PI / 2);
    const geometry = indexed ? grid : grid.toNonIndexed();
    const mesh = new T.Mesh(geometry);
    mesh.position.set(312, 28, -87);
    mesh.rotation.y = .23;
    mesh.updateMatrixWorld();
    const position = geometry.getAttribute('position');
    const original = geometry.index ? Array.from(geometry.index.array) : Array.from({length: position.count}, (_, i) => i);
    const update = createSurfaceCuller(T, mesh, 100);
    const camera = new T.PerspectiveCamera(56, .82, 1, 2200);
    const frustum = new T.Frustum(), vp = new T.Matrix4(), center = new T.Vector3();
    let reduced = false;
    for (let i = 0; i <= 32; i++) {
      const a = i * Math.PI / 16;
      camera.position.set(250 * Math.cos(a), 190, -110 + 170 * Math.sin(a));
      camera.lookAt(312 + 700 * Math.sin(a), 0, -87 + 900 * Math.cos(a));
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld));
      update(camera);
      const count = geometry.drawRange.count, seen = new Set();
      assert.ok(count <= original.length && count % 3 === 0);
      if (count < original.length) reduced = true;
      for (let j = 0; j < count; j += 3) seen.add(Array.from(geometry.index.array.subarray(j, j + 3)).join(','));
      for (let j = 0; j < original.length; j += 3) {
        const ids = original.slice(j, j + 3);
        const vertices = ids.map(n => new T.Vector3().fromBufferAttribute(position, n));
        center.copy(vertices[0]).add(vertices[1]).add(vertices[2]).multiplyScalar(1 / 3);
        if (vertices.some(v => frustum.containsPoint(v)) || frustum.containsPoint(center)) {
          assert.ok(seen.has(ids.join(',')), 'visible triangle missing at view ' + i);
        }
      }
      const version = geometry.index.version;
      update(camera);
      assert.equal(geometry.index.version, version, 'stationary camera must not reupload indices');
    }
    assert.ok(reduced);
    geometry.dispose();
    if (!indexed) grid.dispose();
  });
}

test('pending coast index writes survive skipped uploads while orbiting and returning', () => {
  const grid = new T.PlaneGeometry(900, 1400, 36, 30).rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(grid);
  const update = createSurfaceCuller(T, mesh, 90);
  const index = grid.getIndex();
  const uploaded = index.array.slice();
  const camera = new T.PerspectiveCamera(52, 1, 1, 2200);
  let bytes = 0, wholeBytes = 0;
  for (let i = 0; i < 150; i++) {
    const angle = Math.sin(i / 40) * 1.8;
    camera.position.set(40, 100, 0);
    camera.lookAt(550 * Math.sin(angle), 0, -600 * Math.cos(angle));
    camera.updateMatrixWorld();
    update(camera);
    if (i % 4 !== 0 && i !== 149) continue;
    const visible = grid.drawRange.count;
    if (index.updateRanges.length) wholeBytes += visible * index.array.BYTES_PER_ELEMENT;
    for (const {start, count} of index.updateRanges) {
      uploaded.set(index.array.subarray(start, start + count), start);
      bytes += count * index.array.BYTES_PER_ELEMENT;
    }
    index.clearUpdateRanges();
    assert.deepEqual(uploaded.subarray(0, visible), index.array.subarray(0, visible));
  }
  assert.ok(bytes > 0 && bytes < wholeBytes, 'the walk should transfer fewer bytes');
  grid.dispose();
});

test('foreground culling preserves the authored order of overlapping and blended surfaces', () => {
  const grid = new T.PlaneGeometry(1400, 2300, 40, 40).rotateX(-Math.PI / 2);
  const geometry = grid.toNonIndexed();
  const mesh = new T.Mesh(geometry);
  mesh.updateMatrixWorld();
  const camera = new T.PerspectiveCamera(47, .83, 1, 1700);
  const update = createSurfaceCuller(T, mesh, 480, 48);
  for (const lookX of [-800, 380, 800, -800]) {
    camera.position.set(70, 140, 86);
    camera.lookAt(lookX, 0, -640);
    camera.updateMatrixWorld();
    update(camera);
    const count = geometry.drawRange.count;
    assert.ok(count > 0 && count < geometry.attributes.position.count);
    const visible = geometry.index.array;
    for (let i = 1; i < count; i++) assert.ok(visible[i] > visible[i - 1]);
  }
  geometry.dispose(); grid.dispose();
});
