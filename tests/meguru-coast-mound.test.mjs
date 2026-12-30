import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute } from '../vendor/three-0.170.0/three.module.min.js';
import { exposedMoundGeometry } from '../meguru-3d.mjs';

test('岩の地中面を間引いても地表を横切る面のUVは元の頂点に対応する', () => {
  const source = new BufferGeometry();
  source.setAttribute('position', new Float32BufferAttribute([
    0, .2, 0, 1, .2, 0, 0, .3, 1,
    0, -.3, 0, 1, -.3, 0, 0, -.16, 1,
    0, -.3, 0, 1, -.3, 0, 0, -.14, 1,
  ], 3));
  source.setAttribute('uv', new Float32BufferAttribute([
    .1, 0, .2, 0, .3, 1,
    .4, 0, .5, 0, .6, 1,
    .9, 0, 1.02, 0, .93, 1,
  ], 2));
  const textured = exposedMoundGeometry(source, true);
  const plain = exposedMoundGeometry(source, false);
  for (const [key, stride] of [['position', 3], ['uv', 2]]) {
    const input = source.attributes[key].array;
    const expected = [...input.slice(0, 3 * stride), ...input.slice(6 * stride)];
    assert.deepEqual([...textured.attributes[key].array], expected);
  }
  assert.equal(textured.attributes.normal.count, 6);
  assert.deepEqual(plain.attributes.position.array, textured.attributes.position.array);
  assert.equal(plain.attributes.uv, undefined);
});
