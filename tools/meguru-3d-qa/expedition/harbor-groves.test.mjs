import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import { addGroves, coastGrain } from '../../../art/coast/groves.mjs';

test('港の幹・建具で粒子テクスチャを共有し、小葉の揺れと季節を圧縮後も描画できる', () => {
  const images = [];
  class TestLoader {
    load(url) {
      images.push(url);
      return new THREE.Texture();
    }
  }
  const api = { ...THREE, TextureLoader: TestLoader };
  const scene = new THREE.Scene();
  const resources = new Set();
  const keep = value => { resources.add(value); return value; };
  const world = {
    regionId: 'sea', len: 0, halfW: 1900, terrain: { side: -1 },
    harbour: {
      dock: { z: 4700, ramp: 200 }, facilities: [],
      artStudy: { harborLife: true, shadeTrees: [{ x: 800, z: 5000, h: 400 }] }
    }
  };
  const shore = { shoreX: () => 0 };
  const terrain = { surfaceY: () => 0 };
  const update = addGroves(api, scene, world, shore, terrain, keep, []);
  const wood = coastGrain(api, scene, keep);
  assert.ok(resources.has(wood));
  assert.equal(images.length, 1);
  const canopy = scene.getObjectByName('groves:laurel');
  const attrs = canopy.geometry.attributes;
  assert.equal(attrs.leafCoordinates.count, attrs.position.count);
  assert.ok(attrs.bladeFlex.normalized && attrs.color.normalized);
  assert.ok(attrs.normal.normalized && attrs.normal.array instanceof Int16Array);
  assert.ok(attrs.color.array instanceof Uint8Array);
  assert.ok(attrs.bladeFlex.array instanceof Uint16Array);
  assert.ok(attrs.isBlossom.array instanceof Uint8Array);
  let hasBark = false, hasLeaf = false;
  for (let i = 0; i < attrs.position.count; i++) {
    const u = attrs.leafCoordinates.getX(i);
    if (u <= -2) hasBark = true;
    if (u >= 0) hasLeaf = true;
    const length=Math.hypot(attrs.normal.getX(i),attrs.normal.getY(i),attrs.normal.getZ(i));
    assert.ok(length===0 || Math.abs(length-1)<.00004);
  }
  assert.ok(hasBark && hasLeaf);

  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  canopy.material.onBeforeCompile(shader);
  const sun = new THREE.Vector3(.2,.15,.65).normalize();
  update({ cover: .1 }, 0, { time:'evening', season:'summer' }, { x:800, z:5000 }, null, sun);
  assert.ok(shader.uniforms.groveLeafSun.value.equals(sun));
  assert.equal(shader.uniforms.groveBark.value, wood);
  assert.equal(shader.uniforms.groveBloom.value, 1);
  update({ body:[0,1,0] }, 2, { time:'night', season:'winter' }, { x:800, z:5000 });
  assert.equal(shader.uniforms.groveLeafLight.value, 0);
  assert.equal(shader.uniforms.groveBloom.value, 0);
});

test('通りのカメラが軒より高くても、戸口から品物を見通せる角度なら屋根が残る', async () => {
  const { belowEaves } = await import('../../../art/coast/market-pavilion.mjs');
  assert.equal(belowEaves(0,250,-600,0,-85,170,130,195), true);
  assert.equal(belowEaves(0,980,-60,0,-85,170,130,195), false);
  assert.equal(belowEaves(600,250,-600,-20,-160,190,240,190), true);
});

test('室内では通常の目線に屋根が残り、屋根より高い俯瞰では店内を見渡せる', async () => {
  const { addVillage } = await import('../../../art/coast/village.mjs');
  class Loader { load() { return new THREE.Texture(); } }
  const api = { ...THREE, TextureLoader: Loader };
  const scene = new THREE.Scene();
  const house = {
    x: 800, z: 600, width: 320, depth: 275, eaveHeight: 195, roofWidth: 355,
    roofDepth: 300, spot: 'capeHome', use: 'home', doorX: 760, opening: 95, walls: []
  };
  const stall = { x: 120, z: 100, yaw: -.32 };
  const world = { regionId:'sea', harbour: {
    facilities: [house], artStudy: { harborLife: true, marketStall: stall },
    dock: { z:500, ramp:220, end:-130, height:42, halfWidth:48 }
  } };
  const draw = addVillage(api, scene, world, {}, { surfaceY: () => 0 }, item => item);
  const camera = new THREE.PerspectiveCamera();
  camera.near = 1;
  const houseRoof = scene.getObjectByName('coast:roof-capeHome');
  const stallRoof = scene.getObjectByName('coast:market-slate');
  for (const [player, roof] of [[house, houseRoof], [stall, stallRoof]]) {
    camera.position.set(player.x,136,-player.z);
    draw({}, 0, {}, player, camera);
    assert.equal(roof.visible, true);
    camera.position.y = 360;
    draw({}, 0, {}, player, camera);
    assert.equal(roof.visible, false);
    draw({}, 0, {}, { x: -600, z: -600 }, camera);
    assert.equal(roof.visible, true);
  }
});

test('乾いた浜の飾りは同じ座標の浜ユリに替わり、水ぎわには植えない', () => {
  class Loader { load() { return new THREE.Texture(); } }
  const scene = new THREE.Scene();
  const api = { ...THREE, TextureLoader: Loader };
  const world = {regionId:'sea', len:0, halfW:2100, terrain:{side:-1}, harbour:{
    facilities:[], dock:{z:4700,ramp:710}, artStudy:{harborLife:true}
  }};
  const objects = [{type:'coral',x:813,z:5677}, {type:'coral',x:730,z:5677}];
  const draw = addGroves(api,scene,world,{shoreX:()=>700},{surfaceY:()=>0},v=>v,objects);
  draw({},0,{time:'evening',season:'summer'},{x:813,z:5677});
  const matrix = new THREE.Matrix4(), positions = [];
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh || mesh.name!=='groves:grass')return;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      positions.push([matrix.elements[12],-matrix.elements[14]]);
    }
  });
  assert.ok(positions.some(([x,z])=>x===813&&z===5677));
  assert.equal(positions.some(([x,z])=>x===730&&z===5677),false);
});
