import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import { partitionTidalSurface, bakeIslandCrests } from '../../../art/coast/breakwater.mjs';

function grid(depths) {
  const surface = new T.PlaneGeometry(10, 8, 3, 2);
  surface.setAttribute('shoreDistance', new T.Float32BufferAttribute(depths, 1));
  return surface;
}
function faces(array) {
  const faces = [];
  for (let i = 0; i < array.length; i += 3) {
    faces.push(Array.from(array.slice(i, i + 3)).join(','));
  }
  return faces.sort();
}
test('offshore depth pass preserves shared edges and original winding on an irregular bank', () => {
  const g = grid([-40, 151, 521, 1400, -40, 140, 515, 1410, -41, 150, 507, 1401]);
  const input = faces(g.index.array);
  const vertices = g.getAttribute('position');
  const depth = g.getAttribute('shoreDistance');
  assert.ok(partitionTidalSurface(g, 149.5));
  assert.equal(vertices, g.getAttribute('position'));
  assert.deepEqual(faces(g.index.array), input);
  const [clear, solid] = g.groups;
  assert.equal(clear.start, 0);
  assert.equal(clear.count, solid.start);
  assert.equal(clear.count + solid.count, g.index.count);
  for (const group of g.groups) {
    assert.ok(group.count > 0);
    for (let i=group.start; i<group.start+group.count; i+=3) {
      const minimum = Math.min(...Array.from(g.index.array.slice(i,i+3), id => depth.getX(id)));
      assert.equal(minimum >= 149.5, group.materialIndex === 1);
    }
  }
  g.dispose();
});
test('a fully shallow or fully opaque surface retains its original single draw', () => {
  for (const value of [0, 2000]) {
    const g = grid(Array(12).fill(value));
    const original = g.index.array.slice();
    assert.equal(partitionTidalSurface(g,149.5),false);
    assert.deepEqual(g.index.array,original);
    assert.deepEqual(g.groups,[]);
    g.dispose();
  }
});


test('ridge reflection samples the actual raised mesh and leaves the intervening strait open', () => {
  const coast = new T.BufferGeometry();
  coast.setAttribute('position',new T.Float32BufferAttribute([
    -62,0,-10, -15,40,-7, -62,0,-4,
    -26,0,3,   -22,26,5,   -26,0,9
  ],3));
  const crest=bakeIslandCrests(coast,64);
  const [minX,width,minZ,length]=crest.bounds;
  const row=z=>Math.floor((z-minZ)/length*64)*4;
  const west=row(-7),east=row(5);
  assert.ok(crest.data[west+1]>240);
  assert.ok(crest.data[east+1]>140);
  const top=minX+crest.data[west]/255*width;
  assert.ok(Math.abs(top+15)<4);
  assert.equal(crest.data[row(0)+3],0);
  coast.dispose();
});
