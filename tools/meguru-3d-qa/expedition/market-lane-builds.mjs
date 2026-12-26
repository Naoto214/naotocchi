import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {terrainGrid} from '../../../meguru-3d.mjs';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';

const repo=fileURLToPath(new URL('../../../',import.meta.url));
const art=new URL('../../../art/coast/',import.meta.url);
const initial='bfda1922',scenery='61c6ba9a',packed='b4991cf6';
const dataURL=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');

async function village(revision){
  const source=name=>execFileSync('git',['show',revision+':art/coast/'+name],{cwd:repo,encoding:'utf8'});
  const shared=String(new URL('groves.mjs',art));
  const pavilion=dataURL(source('market-pavilion.mjs').replace('./groves.mjs',shared));
  return (await import(dataURL(source('village.mjs').replace('./groves.mjs',shared).replace('./market-pavilion.mjs',pavilion)))).addVillage;
}

const h=harnessModule.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
const M=h.api.meguruMod,world=M.createSimulation({regionId:'sea',world3d:true,registry:M.buildRegistry()}).world;
const terrain=terrainGrid(world,M,M.worldObjects3d(world).objects);
const api={...T,TextureLoader:class{load(){return new T.Texture();}}};
// Retain the real material, canvas atlas and sign geometry paths while omitting
// image decoding, font rasterization, GPU upload and runtime shader compilation.
const ctx=new Proxy({}, {get:(target,k)=>k in target?target[k]:(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
function measure(add){
  const resources=new Set(),scene=new T.Scene();
  const solar=new T.DirectionalLight();solar.position.set(.4,.5,-.7);scene.add(solar);
  const start=process.cpuUsage();
  add(api,scene,world,M,terrain,value=>{resources.add(value);return value;},new T.Group());
  const cpu=process.cpuUsage(start);
  let bytes=0,indices=0,meshCount=0;
  const batches={};
  const seen=new Set();
  scene.traverse(node=>{
    if(!node.isMesh)return;
    meshCount++;
    const g=node.geometry,previous=bytes;
    for(const a of [...Object.values(g.attributes),g.index,...Object.values(g.morphAttributes).flat()]){
      if(!a || seen.has(a.array))continue;
      seen.add(a.array);bytes+=a.array.byteLength;
      if(a===g.index)indices+=a.count;
    }
    batches[node.name]=bytes-previous;
  });
  for(const item of resources)item.dispose?.();
  return {cpuMs:(cpu.user+cpu.system)/1000,geometryBytes:bytes,indices,meshes:meshCount,batches};
}
const result={method:'Node CPU, seven alternating full port assemblies per revision after one warmup. Actual coastal terrain sampled before timing. GPU upload, font rasterization and image decoding excluded.',pairs:[]};
for(const end of [scenery,packed]){
  const startBuild=await village(initial),endBuild=await village(end);
  measure(startBuild);measure(endBuild);
  const samples={[initial]:[],[end]:[]};
  for(let i=0;i<7;i++){
    const builds=[[initial,startBuild],[end,endBuild]];
    if(i%2)builds.reverse();
    for(const [rev,build] of builds){
      globalThis.gc?.();samples[rev].push(measure(build));
    }
  }
  const pair={};
  for(const [rev,values] of Object.entries(samples)){
    const times=values.map(v=>v.cpuMs).sort((a,b)=>a-b),first=values[0];
    pair[rev]={cpuMs:times,medianCPUMs:times[3],geometryBytes:first.geometryBytes,
      indices:first.indices,meshes:first.meshes,batches:first.batches};
  }
  result.pairs.push(pair);
}
const output=JSON.stringify(result,null,2)+'\n';
if(process.argv[2])writeFileSync(process.argv[2],output);
else process.stdout.write(output);
