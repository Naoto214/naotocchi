import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {addSlipway} from '../../../art/coast/slipway.mjs';

test('the distant yard preserves one opaque boat and uses the same material at both distances',()=>{
  const yard={x:-562,z:3822,length:368,halfBeam:t=>4+61*Math.sin(Math.PI*t*.765)**.72,solids:[]};
  const terrain={sample:x=>Math.max(-10,(x+630)*.04)};
  const scene=new T.Scene(),owned=[];
  scene.fog=new T.Fog(0xa5c8bc,1600,6500);
  const tick=addSlipway(T,scene,yard,terrain,v=>{owned.push(v);return v;});
  const near=scene.getObjectByName('coast:boatwright-slip'),far=scene.getObjectByName('coast:boatwright-silhouette');
  const observed=[];
  for(const d of [0,1950,2075,1930,1750,2650,7300,2200,1400]){
    tick({x:yard.x+d,z:yard.z});
    observed.push([near.visible,far.visible]);
  }
  assert.deepEqual(observed,[[true,false],[true,false],[false,true],[false,true],[true,false],
    [false,true],[false,false],[false,true],[true,false]]);
  assert.equal(near.material,far.material);
  assert.equal(far.material.transparent,false);
  assert.equal(far.material.depthWrite,true);
  assert.ok(far.geometry.attributes.position.count<near.geometry.attributes.position.count*.15);
  const bytes=Object.values(far.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0);
  assert.ok(bytes<=49*1024);
  assert.equal(far.geometry.attributes.normal.normalized,true);
  const vertex=new T.Vector3(),positions=far.geometry.attributes.position;
  for(let i=0;i<positions.count;i++)assert.ok(far.geometry.boundingSphere.containsPoint(vertex.fromBufferAttribute(positions,i)));
  assert.ok(owned.includes(far.geometry));
});
