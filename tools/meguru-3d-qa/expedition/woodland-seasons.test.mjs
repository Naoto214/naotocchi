import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {woodlandCrown,woodlandForks,woodlandMaterial,summerGeometryRange,forestFloorLight} from '../../../art/coast/woodland-crowns.mjs';
import {addWoodlandBirds} from '../../../art/coast/woodland-birds.mjs';

test('deciduous limbs survive leaf fall, share their landing points, and distant crowns remain bounded',()=>{
  for(let species=0;species<3;species++){
    const up=woodlandCrown(T,species,true),lod=woodlandCrown(T,species,false);
    const wood=summerGeometryRange(up),b=summerGeometryRange(lod);
    assert.ok(wood>0 && up.attributes.position.count>wood);
    assert.ok(b>0 && lod.attributes.position.count>b);
    assert.ok(lod.attributes.position.count/3<235);
    assert.ok(up.attributes.position.count/3<1250);
    assert.ok(woodlandForks[species].length>=3);
    for(const g of [up,lod]){
      for(const n of g.attributes.position.array)assert.ok(Number.isFinite(n));
      g.computeBoundingSphere();assert.ok(g.boundingSphere.radius<1);
    }
    const uv=up.attributes.sprayUv,foliar=Array.from({length:uv.count-wood},(_,i)=>uv.getX(i+wood));
    if(species===2)assert.ok(foliar.every(x=>x<-.35 && x>-.5));
    else assert.ok(foliar.some(x=>x>0));
    up.dispose();lod.dispose();
  }
});

test('a tit takes off from its feeding patch when approached and returns to the actual fork in evening or rain',()=>{
  const s=new T.Scene(),terrain={surfaceY:()=>4},grove={x:0,z:0};
  const trees=[{x:150,z:70,distance:166,forks:[new T.Vector3(115,83,-69)]},
    {x:-131,z:-34,distance:135,forks:[new T.Vector3(-98,91,29)]}];
  const run=addWoodlandBirds(T,s,x=>x,trees,grove,terrain,()=>false);
  const birds=s.getObjectByName('grove:tits'),member=birds.children[0],day={time:'day',weather:'sunny',season:'summer'};
  const far={x:435,z:50};
  for(let t=0;t<=3;t+=.05)run(far,day,{rain:0},t);
  assert.ok(member.position.y<13);
  const close={x:member.position.x,z:-member.position.z},position=member.position.clone();
  run(close,day,{},3.01);assert.ok(member.position.distanceTo(position)<.01);
  let y=position.y;
  for(let t=3.06;t<8;t+=.05){run(close,day,{},t);y=Math.max(y,member.position.y);}
  assert.ok(y>75);assert.equal(member.userData.mode,'枝で休む');
  assert.ok(trees.some(t=>member.position.distanceTo(t.forks[0])<.001));
  for(let t=8;t<26;t+=.05)run(far,day,{},t);
  assert.ok(member.position.y<13);
  for(const [mode,condition] of [['evening','sunny'],['day','rain']]){
    for(let t=26;t<35;t+=.05)run(far,{time:mode,weather:condition},{rain:condition==='rain'?.7:0},t);
    assert.ok(birds.children.every(b=>b.userData.mode==='枝で休む'));
  }
  run({x:2000,z:2000},day,{},36);assert.equal(birds.visible,false);
});

test('the terrain shade and foliage use the same environment and preserve attached material hooks',()=>{
  const material=new T.MeshLambertMaterial();let previousCompile=0;
  material.onBeforeCompile=()=>previousCompile++;material.customProgramCacheKey=()=>'terrain';
  const ground=forestFloorLight(T,{material},x=>x,[{x:3300,z:4770,r:120,phase:1.5,conifer:false}]);
  const shader=()=>({vertexShader:'#include <begin_vertex>',fragmentShader:'#include <lights_fragment_end>',uniforms:{}});
  const pass=shader();material.onBeforeCompile(pass);assert.equal(previousCompile,1);
  const tex=pass.uniforms.floorCrownMap.value;
  assert.ok(tex.image.data.some(n=>n>0));assert.equal(material.customProgramCacheKey(),'terrain-wooded-floor');
  ground({season:'summer',time:'day'},{body:[.7,.6,.1],cover:0});assert.equal(pass.uniforms.floorLeaf.value,1);assert.equal(pass.uniforms.floorSun.value,1);
  ground({season:'winter',time:'night'},{cover:.2});assert.equal(pass.uniforms.floorSun.value,0);assert.ok(pass.uniforms.floorLeaf.value<.2);
  const display=woodlandMaterial(T,x=>x);const leaf=shader();display.material.onBeforeCompile(leaf);
  display.update({season:'autumn',time:'evening'},{x:1,z:0,wind:.6,cover:.3},23);
  assert.equal(leaf.uniforms.groveSeason.value,1);assert.equal(leaf.uniforms.groveClock.value,23);assert.equal(leaf.uniforms.groveSunlight.value,.7);
  tex.dispose();material.dispose();display.material.dispose();
});
