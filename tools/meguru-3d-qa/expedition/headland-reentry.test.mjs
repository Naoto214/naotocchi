import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import runtime from '../../../tests/helpers/runtime-harness.cjs';
import { addHeadland } from '../../../art/coast/headland.mjs';
import { createSurfaceCuller } from '../../../art/coast/visible-surface.mjs';

const T = { ...THREE, TextureLoader: class { load() { return new THREE.Texture(); } } };

function vertexSignature(scene) {
  const hash = createHash('sha256');
  for (const { name, geometry } of scene.children) {
    const sphere = geometry.boundingSphere;
    hash.update(name + JSON.stringify([sphere.center.toArray(), sphere.radius]));
    for (const [channel, attr] of Object.entries(geometry.attributes)) {
      hash.update([channel, attr.itemSize, attr.normalized].join(' '));
      hash.update(Buffer.from(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength));
    }
  }
  hash.update(JSON.stringify(scene.userData.caveSections));
  return hash.digest('hex');
}

test('returning through the same strait reuses only immutable vertices and lets each coast own its culling and GPU resources', () => {
  const h = runtime.harness({ deterministic: true, fullDisplay: true });
  h.sandbox.URLSearchParams = URLSearchParams;
  h.sandbox.location.search = '?coastArt=B&seaScenery=1&harborLife=1';
  const M = h.api.meguruMod;
  const { world } = M.createSimulation({ world3d: true, regionId: 'sea', registry: M.buildRegistry() });
  function visit(cache) {
    const scene = new T.Scene(), resources = [];
    addHeadland(T, scene, world, M, {}, value => { resources.push(value); return value; }, cache);
    return { scene, release() { for (const resource of resources) resource.dispose(); } };
  }
  const cache = {}, control = visit(), first = visit(cache);
  const expected = vertexSignature(control.scene);
  assert.equal(vertexSignature(first.scene), expected);
  assert.ok(cache.bytes > 0 && cache.bytes <= 4 * 1024 * 1024);
  control.release();
  const cam = new T.PerspectiveCamera(55, 1, 10, 6000);
  cam.position.set(250, 120, -7160);
  cam.lookAt(140, 130, -7570);
  cam.updateMatrixWorld();
  const firstArch = first.scene.children[0];
  createSurfaceCuller(T, firstArch)(cam);
  assert.ok(firstArch.geometry.index);
  first.release();
  const returned = visit(cache);
  assert.equal(vertexSignature(returned.scene), expected);
  assert.equal(returned.scene.children[0].geometry.index, null);
  assert.notEqual(first.scene.userData.caveSections[0], returned.scene.userData.caveSections[0]);
  for (const part of first.scene.children) {
    const back = returned.scene.getObjectByName(part.name);
    assert.notEqual(part.material, back.material);
    assert.notEqual(part.geometry, back.geometry);
    for (const [channel, attribute] of Object.entries(part.geometry.attributes)) {
      assert.notEqual(attribute, back.geometry.attributes[channel]);
      assert.equal(attribute.array, back.geometry.attributes[channel].array);
    }
  }
  returned.release();
  const priorKey = cache.key;
  world.terrain.pts[25][0] += 37;
  const shifted = visit(cache), shiftedControl = visit();
  assert.notEqual(cache.key, priorKey);
  assert.notEqual(vertexSignature(shifted.scene), expected);
  assert.equal(vertexSignature(shifted.scene), vertexSignature(shiftedControl.scene));
  shifted.release();
  shiftedControl.release();
});

test('the vegetated market arch fits the same return cache with its harbour terrain active', () => {
  const h = runtime.harness({deterministic:true, fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod;
  const {world}=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  assert.ok(world.hinterland);
  const cache={}, first=new T.Scene(), returnVisit=new T.Scene(), resources=[];
  const keep=value=>{resources.push(value);return value;};
  for(const scene of [first,returnVisit])addHeadland(T,scene,world,M,{},keep,cache);
  const crown=first.getObjectByName('far-beach:wind-pines').geometry;
  assert.ok(crown.getAttribute('normal').array instanceof Int16Array);
  assert.ok(crown.getAttribute('color').array instanceof Uint16Array);
  assert.equal(crown.getAttribute('normal').normalized,true);
  assert.equal(crown.getAttribute('color').normalized,true);
  assert.deepEqual(vertexSignature(first),vertexSignature(returnVisit));
  assert.ok(cache.key && cache.bytes<4*1024*1024);
  // The fish-market spur was a narrow curtain when seen from the rock pool.
  // Sample both abutments and the clear passage at the actor's eye level,
  // then check that the basal talus stays off the dry strand.
  const arch=first.getObjectByName('far-beach:arch-and-stacks');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1),0,900);
  function depths(x,y){
    ray.ray.origin.set(x,y,-4650);
    return ray.intersectObject(arch).map(hit=>-hit.point.z);
  }
  for(const x of [-510,-90]){
    const ends=depths(x,90);
    assert.ok(Math.max(...ends)-Math.min(...ends)>148,'substantial depth on both rock piers');
  }
  assert.deepEqual(depths(-270,90),[],'clear opening from the working harbour');
  for(const x of [-130,-50,30]){
    const toes=depths(x,15);
    assert.ok(toes.length>1 && toes.every(z=>(x-M.shoreX(world,z))*world.terrain.side>=0),
      'the visible rock foot meets the waterline without entering dry sand');
  }
  for(const resource of resources)resource.dispose();
});
