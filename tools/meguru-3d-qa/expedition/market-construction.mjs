import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';

const repo=fileURLToPath(new URL('../../../',import.meta.url));
const art=new URL('../../../art/coast/',import.meta.url);
const old=process.argv[2]||'83ab63d0';
const dataURL=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');

async function village(revision){
  const source=name=>revision?
    execFileSync('git',['show',revision+':art/coast/'+name],{cwd:repo,encoding:'utf8'}):
    readFileSync(new URL(name,art),'utf8');
  const shared=String(new URL('groves.mjs',art));
  const pavilion=dataURL(source('market-pavilion.mjs').replace('./groves.mjs',shared));
  return (await import(dataURL(source('village.mjs').replace('./groves.mjs',shared).replace('./market-pavilion.mjs',pavilion)))).addVillage;
}

const h=harnessModule.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
const M=h.api.meguruMod,world=M.createSimulation({regionId:'sea',world3d:true,registry:M.buildRegistry()}).world;
const api={...T,TextureLoader:class{load(){return new T.Texture();}}};
// Retain the real material, canvas atlas and sign geometry paths while omitting
// image decoding, font rasterization, GPU upload and runtime shader compilation.
const ctx=new Proxy({}, {get:(target,k)=>k in target?target[k]:(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
function measure(add){
  const resources=new Set(),scene=new T.Scene();
  const solar=new T.DirectionalLight();solar.position.set(.4,.5,-.7);scene.add(solar);
  const start=process.cpuUsage();
  add(api,scene,world,M,{surfaceY:()=>0},value=>{resources.add(value);return value;},new T.Group());
  const cpu=process.cpuUsage(start);
  let bytes=0,indices=0,meshCount=0;
  const seen=new Set();
  scene.traverse(node=>{
    if(!node.isMesh)return;
    meshCount++;
    const g=node.geometry;
    for(const a of [...Object.values(g.attributes),g.index,...Object.values(g.morphAttributes).flat()]){
      if(!a || seen.has(a.array))continue;
      seen.add(a.array);bytes+=a.array.byteLength;
      if(a===g.index)indices+=a.count;
    }
  });
  for(const item of resources)item.dispose?.();
  return {cpuMs:(cpu.user+cpu.system)/1000,geometryBytes:bytes,indices,meshes:meshCount};
}
const prior=await village(old),current=await village(null);
measure(prior);measure(current);
const rows={prior:[],current:[]};
for(let i=0;i<7;i++){
  for(const [key,method] of i%2?[['current',current],['prior',prior]]:[['prior',prior],['current',current]]){
    if(globalThis.gc)globalThis.gc();
    rows[key].push(measure(method));
  }
}
const result={reference:old,method:'Node process.cpuUsage, seven interleaved village assemblies per version, one warmup, no GPU or font rasterization',versions:{}};
for(const [k,r] of Object.entries(rows)){
  const timings=r.map(v=>v.cpuMs).sort((a,b)=>a-b);
  result.versions[k]={geometryBytes:r[0].geometryBytes,indices:r[0].indices,meshes:r[0].meshes,medianCPUMs:timings[3],cpuMs:timings};
}
const output=JSON.stringify(result,null,2)+'\n';
if(process.argv[3])writeFileSync(process.argv[3],output);
else process.stdout.write(output);
