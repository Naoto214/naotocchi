import test from 'node:test';
import assert from 'node:assert/strict';
import * as Three from '../../../vendor/three-0.170.0/three.module.min.js';
import { harness } from '../../../tests/helpers/runtime-harness.cjs';
import { addHeadland } from '../../../art/coast/headland.mjs';
import { capeProbeIds } from '../../../art/coast/cape-light.mjs';

test('the baked slot follows the same rock point after culling and returning, and rejects another layout',()=>{
  const run=harness({deterministic:true,fullDisplay:true});
  run.sandbox.URLSearchParams=URLSearchParams;
  run.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastLiving=1&coastOuterPort=1';
  const M=run.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
  const T={...Three,TextureLoader:class{load(){return new Three.Texture();}}}, cache={};
  const first=new T.Scene(),returned=new T.Scene();
  for(const scene of [first,returned])addHeadland(T,scene,world,M,{},x=>x,cache);
  const rock=first.getObjectByName('far-beach:arch-and-stacks').geometry;
  const next=returned.getObjectByName('far-beach:arch-and-stacks').geometry;
  const probes=rock.getAttribute('capeProbe').array,xyz=rock.getAttribute('position').array;
  assert.equal(next.getAttribute('capeProbe').array,probes);
  assert.equal(new Set(probes).size,10128);
  const slots=new Map();
  for(let i=0;i<probes.length;i++){
    const pos=xyz.subarray(i*3,i*3+3),key=pos.join(',');
    if(slots.has(key))assert.equal(slots.get(key),probes[i]);
    else slots.set(key,probes[i]);
  }
  const shifted=xyz.slice();shifted[11]+=.5;
  assert.equal(capeProbeIds(shifted),null);
});
