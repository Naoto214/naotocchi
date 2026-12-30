// Count the railway's authored buffers apart from the existing terrain or GPU driver's memory.
import {performance} from 'node:perf_hooks';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {woodlandCrown,woodlandMaterial} from '../../../art/coast/woodland-crowns.mjs';
import {addGondolaValley} from '../../../art/coast/gondola-valley.mjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';

const h=harnessModule.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastGondola=1';
const M=h.api.meguruMod;
const {world}=M.createSimulation({regionId:'sea',world3d:true,registry:M.buildRegistry()});
const line=world.hinterland.lift, ground=terrainGrid(world,M,[]);
const scene=new T.Scene();
const cedar={near:woodlandCrown(T,2,true),far:woodlandCrown(T,2,false),foliage:woodlandMaterial(T,item=>item)};
scene.userData.railwayCedars=cedar;
const update=addGondolaValley(T,scene,line,ground,item=>item,{mat:new T.MeshLambertMaterial()});
const weather={wind:.4,body:[.2,.8,.3]};
const summer={season:'summer',time:'evening',weather:'sunny'};

function measure([tag,x,z,deckHeight,progress]) {
  line.progress=progress;
  const frames=tag==='farm'?19:1, frameCosts=[];
  for(let i=0;i<frames;i++){
    const start=performance.now();
    update({x,z,deckHeight},summer,weather,7);
    frameCosts.push(Math.round((performance.now()-start)*100)/100);
  }
  const maxUpdateWallMs=Math.max(...frameCosts);
  const shapes=new Set(),visible=[];
  scene.traverse(o=>{if(o.geometry)shapes.add(o.geometry);});
  scene.traverseVisible(o=>{if(o.geometry && (!o.isInstancedMesh || o.count))visible.push(o);});
  let geometryBytes=0,sharedForestBytes=0;
  for(const shape of shapes){
    let bytes=shape.index?.array.byteLength || 0;
    for(const attribute of Object.values(shape.attributes))bytes+=attribute.array.byteLength;
    geometryBytes+=bytes;
    if(shape===cedar.near || shape===cedar.far)sharedForestBytes+=bytes;
  }
  const trianglesBeforeFrustumCulling=visible.reduce((sum,mesh)=>{
    const g=mesh.geometry,n=(g.index?.count ?? g.attributes.position.count)/3;
    return sum+n*(mesh.isInstancedMesh?mesh.count:1);
  },0);
  return {tag,geometryCount:shapes.size,geometryBytes,sharedForestBytes,exclusiveGeometryBytes:geometryBytes-sharedForestBytes,visibleBatchesBeforeFrustumCulling:visible.length,
    trianglesBeforeFrustumCulling,near:visible.find(m=>m.name==='lift:cedar-near')?.count||0,
    far:visible.find(m=>m.name==='lift:cedar-ridge')?.count||0,frames,maxUpdateWallMs};
}
const snapshots=[
  ['outside',600,4700,19,0],['farm',4950,4810,0,0],['torii',5030,4130,74,0],
  ['platform',5480,3700,146,0],['first-pylon',5395,3965,285,.04],
  ['upper-valley',5190,4435,1710,.42],['upper',4060,8140,4800,1],['returned',5480,3700,146,0]
].map(measure);
function trailProfile(ids) {
  const points=ids.map(id=>world.spots.find(s=>s.id===id));
  let distance=0,maxGrade=0;
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const samples=Math.ceil(length/24);
    let previous=ground.walkY(a.x,a.z);
    for(let i=1;i<=samples;i++){
      const next=ground.walkY(a.x+dx*i/samples,a.z+dz*i/samples);
      maxGrade=Math.max(maxGrade,Math.abs(next-previous)/(length/samples));
      previous=next;
    }
    distance+=length;
  }
  return {distance:Math.round(distance),maxSampleSpacing:24,maxGrade:+maxGrade.toFixed(3),
    points:points.map(p=>({id:p.id,x:p.x,z:p.z,height:+ground.walkY(p.x,p.z).toFixed(1)}))};
}
const report={
  source:'Node geometry / no WebGL, already generated shared soil. CPU wall time on shared machine under load. Geometry storage excludes driver/textures; triangles include everything submitted before frustum culling.',
  approaches:[trailProfile(['inland-farmyard',line.grove.id,line.gate.id,line.pass.id,line.platform.id]),
    trailProfile(['inland-hill',line.gate.id,line.pass.id,line.platform.id])],
  trees:line.cedars.length,cloudTriangles:scene.getObjectByName('lift:cloud-sea').geometry.index.count/3,snapshots
};
console.log(JSON.stringify(report,null,2));
