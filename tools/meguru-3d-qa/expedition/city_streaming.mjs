// Run with node --expose-gc. This checks geometry construction on the CPU.
// The browser captures and inked atlas are measured separately.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {addCityQuarter} from '../../../art/coast/city-quarter.mjs';

const root=new URL('../../../',import.meta.url);
const require=createRequire(new URL('meguru.js',root));
const {harness}=require('./tests/helpers/runtime-harness.cjs');
const h=harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastMarsh=1&coastValley=1&coastRainshadow=1';
const M=h.api.meguruMod;
const world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const city=world.hinterland.city;
const terrain=terrainGrid(world,M,M.worldObjects3d(world).objects);
const baseline='bc8f7ce2';
const original=execFileSync('git',['show',baseline+':art/coast/city-quarter.mjs'],{
  cwd:fileURLToPath(root),encoding:'utf8'
}).replace("'./quad-indices.mjs'","'"+new URL('art/coast/quad-indices.mjs',root).href+"'");
const eager=(await import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'))).addCityQuarter;
const noop=()=>{};
const context=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>context})};
const environment={time:'evening'},air={wind:.6,body:[.8,.3,.44]};

function draws(scene,visibleOnly=false){
  const items=scene.children.filter(m=>m.isMesh && m.geometry.attributes.position.count && (!visibleOnly || m.visible));
  const bytes=items.reduce((sum,m)=>{
    const attributes=Object.values(m.geometry.attributes);
    return sum+attributes.reduce((n,a)=>n+a.array.byteLength,0)+(m.geometry.index?.array.byteLength||0);
  },0);
  return {meshCount:items.length,vertices:items.reduce((n,m)=>n+m.geometry.attributes.position.count,0),
    bytes,names:items.map(m=>m.name).sort()};
}
function build(create){
  global.gc?.();
  const scene=new T.Scene(),start=performance.now();
  const update=create(T,scene,city,terrain,o=>o);
  const step=position=>update(position,environment,air,42);
  step({x:1220,z:4580});
  const marketMs=performance.now()-start,{names,...market}=draws(scene);
  return {scene,step,sample:{marketMs,market}};
}
const before=build(eager),after=build(addCityQuarter);
assert.equal(after.sample.market.bytes,0);
assert.deepEqual(before.scene.userData.cityCamera,after.scene.userData.cityCamera);
let visibleChecks=0;
function visit(x,z){
  before.step({x,z});after.step({x,z});
  assert.deepEqual(draws(before.scene,true),draws(after.scene,true));
  visibleChecks++;
}
for(let x=1000;x<13200;x+=130)visit(x,5400);
for(const mesh of before.scene.children.filter(m=>m.name.startsWith('shonai:quarter:'))){
  const [x,z]=mesh.name.split(':').slice(-2).map(Number);
  visit(x,z);visit(x-2500,z);
}
const originalMeshes=new Map(before.scene.children.map(m=>[m.name,m]));
for(const mesh of after.scene.children){
  const old=originalMeshes.get(mesh.name).geometry;
  for(const [name,attribute] of Object.entries(mesh.geometry.attributes)){
    const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
    assert.ok(bytes(attribute.array).equals(bytes(old.attributes[name].array)),mesh.name+' '+name);
  }
  if(mesh.geometry.index)assert.deepEqual(mesh.geometry.index.array,old.index.array,mesh.name+' index');
}
console.log(JSON.stringify({baseline,control:before.sample,trial:after.sample,visibleChecks,
  matchedGeometry:after.scene.children.length,cameraParcels:after.scene.userData.cityCamera.length},null,2));
