// Rebuild the offshore relief LOD from the two actual walkable port surveys.
// Run with node tools/meguru-3d-qa/expedition/bake-voyage-relief.mjs > art/coast/voyage-relief.mjs
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {shippingRanges,seaRangePoint} from '../../../art/coast/headland.mjs';
import {terrainGrid} from '../../../meguru-3d.mjs';

const h=harness({fullDisplay:true,deterministic:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
const M=h.api.meguruMod, registry=M.buildRegistry();
const lengths=[0,55,190,420,770,1250,1810,2500,3100,3750,4400,5050,5700,6250];
const out={};
for(const id of ['sea','jungle']){
  const world=M.createSimulation({world3d:true,regionId:id,registry}).world;
  const {objects}=M.worldObjects3d(world);
  const terrain=terrainGrid(world,M,objects),rows=[];
  const probes=new Set([0,world.len]);
  for(let z=0;z<=world.len;z+=270)probes.add(z);
  // These bends define the two harbour mouths; preserve them at distant LOD.
  for(const [,z] of world.terrain.pts)if(Math.abs(z-world.harbour.dock.z)<1080 && z>=0)probes.add(Math.round(z));
  for(const z of [...probes].sort((a,b)=>a-b)){
    const x=Math.round(M.shoreX(world,z)), heights=lengths.map(d=>Math.round(Math.max(0,terrain.sample(Math.min(world.maxX,x+d),z))));
    rows.push([z,x,...heights]);
  }
  // Retain one representative crown per patch, at the source tree's actual
  // centre, base and height. Selection is deterministic for a reproducible LOD.
  const cells=new Map(),foliage=[];
  for(const tree of objects){
    if(!['conifer','broadleaf','palm','bigtree','buttress'].includes(tree.type))continue;
    const key=Math.floor(tree.x/390)+','+Math.floor(tree.z/390);
    const crown=tree.parts.find(p=>p.shape==='crown' || p.shape==='frond');
    if(!crown)continue;
    const radius=crown.r || crown.len*.68, top=crown.y+radius*(crown.sy||.25);
    if(id==='jungle'){
      for(const part of tree.parts.filter(p=>p.shape==='crown')){
        foliage.push([tree.x+(part.dx||0),tree.z+(part.dz||0),part.r,part.y+part.r*(part.sy||.6)]);
      }
    }
    if(top < (cells.get(key)?.[3] || 0))continue;
    cells.set(key,[tree.x,tree.z,terrain.surfaceY(tree.x,tree.z),top,radius,tree.type==='palm'?1:0].map(Math.round));
  }
  // A distant tropical forest reads as several canopy layers. Reuse every
  // actual sub-crown when sampling the lower canopy instead of inventing a
  // ridge behind the harbour. Open beaches and clearings keep clear samples.
  const undergrowth=id!=='jungle'?null:rows.map(([z,coast])=>lengths.map(offset=>{
    const x=Math.min(world.maxX,coast+offset);
    if(offset<140)return 0;
    let top=0;
    for(const [tx,tz,r,h] of foliage){
      const span=r+145,d=((x-tx)**2+(z-tz)**2)/(span*span);
      if(d<1)top=Math.max(top,h*.58*(1-d));
    }
    return Math.round(top);
  }));
  const islets=id==='sea'?shippingRanges.map(range=>Array.from({length:19},(_,i)=>
    [0,.16,.46,.72,1].map(v=>{
      const [d,y,z]=seaRangePoint(range,i/18,v);
      return [M.shoreX(world,z)-d,y,z].map(Math.round);
    })
  )):null;
  out[id]={islets,undergrowth,berth:world.harbour.berth,maxX:Math.round(world.maxX),rows,crowns:[...cells.values()]};
}
h.sandbox.location.search+='&coastOuterPort=1';
out.sea.outerBerth=M.createSimulation({world3d:true,regionId:'sea',registry}).world.harbour.berth;
console.log('// Generated from both walking surveys by bake-voyage-relief.mjs. Coordinates are in game units.');
console.log('export const offsets='+JSON.stringify(lengths)+';');
console.log('export const relief='+JSON.stringify(out)+';');
