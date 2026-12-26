import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
// Run from any working directory, supplying the result file as the argument.
const repo=fileURLToPath(new URL('../../../',import.meta.url));
const output=process.argv[2];
if(!output)throw Error('Supply an output JSON path for the terrain comparison');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'meguru-trail-grid-'));
process.on('exit',()=>fs.rmSync(scratch,{recursive:true,force:true}));
const baseline=execFileSync('git',['show','346f89c795f2ff74487c5b44517e31caf6182788:meguru-3d.mjs'],{cwd:repo});
fs.writeFileSync(path.join(scratch,'before-index-3d.mjs'),baseline);
const req=createRequire(path.join(repo,'meguru.js'));
const {harness}=req('./tests/helpers/runtime-harness.cjs');
async function snapshot(filename,key) {
  let src=fs.readFileSync(filename,'utf8').replaceAll("from './","from '"+pathToFileURL(repo+'/').href)
    .replaceAll("import('./","import('"+pathToFileURL(repo+'/').href);
  const target=path.join(scratch,key+'-grid.mjs');fs.writeFileSync(target,src);
  return import(pathToFileURL(target).href);
}
const before=await snapshot(path.join(scratch,'before-index-3d.mjs'),'old'),after=await snapshot(path.join(repo,'meguru-3d.mjs'),'new');
const rows=[];
for(const [region,flags,repetitions] of [['sea','&coastHinterland=1&coastCity=1',4],['sea','',1],['jungle','',1]]){
 const h=harness({deterministic:true,fullDisplay:true});
 h.sandbox.URLSearchParams=URLSearchParams;h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1'+flags;
 const M=h.api.meguruMod,w=M.createSimulation({world3d:true,regionId:region,registry:M.buildRegistry()}).world;
 const objects=M.worldObjects3d(w).objects;let old;
 for(let n=0;n<repetitions;n++){
  for(const alg of n%2?['after','before']:['before','after']){
   const mod=alg==='before'?before:after;
   const at=performance.now();const g=mod.terrainGrid(w,M,objects),ms=performance.now()-at;
   if(!old)old=g;else for(const k of ['H','S','wet','AR'])assert.ok(Buffer.from(g[k].buffer).equals(Buffer.from(old[k].buffer)),region+' '+k);
   let total=0;const start=performance.now();
   for(let i=0;i<60000;i++){const x=g.x0+((i*1597)%(g.nx*g.cell)),z=g.z0+((i*113)%(g.nz*g.cell));total+=g.segD(x,z);}
   const queryMs=performance.now()-start;
   if(n===0&&alg==='after'){
    for(let i=0;i<60000;i++){const x=g.x0+(i*1597)%(g.nx*g.cell),z=g.z0+(i*113)%(g.nz*g.cell);assert.equal(g.segD(x,z),old.segD(x,z));}
   }
   rows.push({region,extended:!!flags,alg,n,buildMs:Math.round(ms),queryMs:Math.round(queryMs),vertices:g.H.length,paths:w.segments.length});
   console.log(rows.at(-1));
  }
 }
}
fs.writeFileSync(output,JSON.stringify({scope:'Node CPU, complete original objects, matched inputs, every four float buffers byte-identical, exact 60000 path-distance queries per configuration',rows},null,2));
