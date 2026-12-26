// Compare the same mobile trial geometry with its last single-frame constructor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {addGondolaValley} from '../../../art/coast/gondola-valley.mjs';
import {woodlandCrown,woodlandMaterial} from '../../../art/coast/woodland-crowns.mjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';

const previous='8d2f3b5b',path='art/coast/gondola-valley.mjs';
const snapshot=readFileSync(0,'utf8');
if(!snapshot.includes('export function addGondolaValley'))throw Error('Pipe the baseline gondola-valley.mjs source on stdin.');
// Isolate scheduling from subsequent art changes. Both constructors assemble
// today's cabin from the same recipe; the older scheduler itself stays intact.
const current=readFileSync(new URL('../../../'+path,import.meta.url),'utf8');
function cabinRange(source){
  const start=source.indexOf('function carriage(frame) {');
  const end=source.indexOf('function trellis(',start);
  assert.ok(start>=0 && end>start,'Cannot isolate the cabin artwork');
  return [start,end];
}
const [oldStart,oldEnd]=cabinRange(snapshot),[newStart,newEnd]=cabinRange(current);
const artMatched=snapshot.slice(0,oldStart)+current.slice(newStart,newEnd)+snapshot.slice(oldEnd);
const portable=artMatched.replace(/from '(\.\/[^']+)'/g,(_,relative)=>{
  const url=new URL(relative,new URL('../../../'+path,import.meta.url));
  return 'from '+JSON.stringify(url.href);
});
const {addGondolaValley:immediate}=await import('data:text/javascript;base64,'+Buffer.from(portable).toString('base64'));
const h=harnessModule.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastGondola=1';
const M=h.api.meguruMod, {world}=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
const line=world.hinterland.lift, ground=terrainGrid(world,M,[]);
const cedars={near:woodlandCrown(T,2,true),far:woodlandCrown(T,2,false),foliage:woodlandMaterial(T,item=>item)};

function checksum(mesh,includeInstances){
  const hash=createHash('sha256');
  function bytes(data){hash.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength));}
  for(const [key,attribute] of Object.entries(mesh.geometry.attributes).sort()){
    hash.update(key);bytes(attribute.array);
  }
  if(mesh.geometry.index)bytes(mesh.geometry.index.array);
  if(mesh.isInstancedMesh && includeInstances)bytes(mesh.instanceMatrix.array.subarray(0,16*mesh.count));
  hash.update(mesh.position.toArray().join(','));
  return hash.digest('hex');
}
function take(build,upper=false){
  const scene=new T.Scene(),resources=new Set();
  scene.userData.railwayCedars=cedars;
  const keep=o=>{resources.add(o);return o;};
  const update=build(T,scene,line,ground,keep,{mat:keep(new T.MeshLambertMaterial())});
  const point=upper?{x:3962,z:8140,deckHeight:4800}:{x:5030,z:4130,deckHeight:74};
  line.progress=upper?1:0;
  const times=[],cpu=[],firstFrame=[],buffers={};
  for(let i=0;i<18;i++){
    const t=performance.now(),usage=process.cpuUsage();
    update(point,{time:'evening',season:'summer'},{wind:.3,body:[.3,.9,.3]},7);
    const diff=process.cpuUsage(usage);
    times.push(performance.now()-t);cpu.push((diff.user+diff.system)/1000);
    if(i===0)scene.traverse(o=>{if(o.geometry)firstFrame.push(o.name);});
  }
  scene.traverse(o=>{if(o.geometry)buffers[o.name]=checksum(o,!upper);});
  for(const item of resources)item.dispose?.();
  return {buffers,firstFrame,wallMax:Math.max(...times),wallTotal:times.reduce((a,b)=>a+b),mainProcessCpuMax:Math.max(...cpu)};
}
const builds={immediate,split:addGondolaValley},runs=[];
for(let i=0;i<7;i++){
  const trials={};
  for(const k of (i%2?['split','immediate']:['immediate','split']))trials[k]=take(builds[k]);
  assert.deepEqual(trials.immediate.buffers,trials.split.buffers);
  const row={};
  for(const [k,{wallMax,wallTotal,mainProcessCpuMax}] of Object.entries(trials)){
    row[k]={wallMax,wallTotal,mainProcessCpuMax};
  }
  runs.push(row);
}
const oldUpper=take(immediate,true),upper=take(addGondolaValley,true);
assert.deepEqual(oldUpper.buffers,upper.buffers);
for(const mesh of ['lift:running-cabin','lift:upper-cloud-shelf','lift:star-platform','lift:temporary-wire']){
  assert.ok(upper.firstFrame.includes(mesh),'Missing on direct arrival '+mesh);
}
console.log(JSON.stringify({previous,artMatched:'Current carriage recipe in both constructors',runs,sha256ByMesh:upper.buffers,initialUpperMeshes:upper.firstFrame},null,2));
