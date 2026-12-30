import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import runtime from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {marketTransect,reefBeds,reefGrid,addReefStone} from '../../../art/coast/intertidal.mjs';
import {voyageNavigation} from '../../../art/coast/offshore-passage.mjs';
import {sedgeBanks,addStrandSedge} from '../../../art/coast/strand-sedge.mjs';
import {addForeshore} from '../../../art/coast/foreshore.mjs';

function setup(outer){
  const h=runtime.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort='+Number(outer);
  const M=h.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea'}).world;
  return {M,world};
}

test('the visible market reef sits entirely in the water clear of the hull at either port',()=>{
  for(const outer of [false,true]){
    const {world,M}=setup(outer),datum=M.shoreX(world,marketTransect);
    const nav=voyageNavigation(outer),reefs=reefBeds(datum,world.terrain.side);
    const meshWaterline=new Set(),key=(x,z)=>x.toFixed(5)+','+z.toFixed(5);
    addReefStone(reefs,(a,b,c)=>{
      for(const [x,y,z] of [a,b,c])if(y===2.2)meshWaterline.add(key(x,z));
    });
    let shoreGap=Infinity,shipGap=Infinity;
    for(const bed of reefs)for(const [x,z] of bed.outline){
      assert.ok(meshWaterline.has(key(x,z)),'foam must meet the physical stone');
      assert.ok(x-datum>reefGrid[0]+40 && x-datum<reefGrid[0]+reefGrid[2]-40);
      assert.ok(z>reefGrid[1]+40 && z<reefGrid[1]+reefGrid[3]-40);
      shoreGap=Math.min(shoreGap,M.shoreX(world,-z)-x);
      for(let i=0;i<=200;i++){
        const p=nav.local('sea',nav.position(false,i/400));
        shipGap=Math.min(shipGap,Math.hypot(x-p.x,z+p.z));
      }
    }
    assert.ok(shoreGap>32);
    // Circumscribe the 8 × 2.7 actor-height ferry at all sampled headings.
    assert.ok(shipGap>Math.hypot(4,1.35)*M.ACTOR_SIZE+15);
    console.log(JSON.stringify({outer,shoreClearance:shoreGap,hullCentreClearance:shipGap}));
  }
});

test('sedge follows the triangulated ground, leaves paths open and only submits local roots',()=>{
  const {world,M}=setup(true),terrain=terrainGrid(world,M,M.worldObjects3d(world).objects);
  const banks=sedgeBanks(world,M,terrain);
  assert.ok(banks.length>=50,'stands should extend along the cove');
  for(const p of banks){
    assert.equal(p.y,terrain.surfaceY(p.x,p.z));
    const traces=[...world.segments,...world.harbour.artStudy.quayRoad];
    for(const {a,b,half=55} of traces){
      const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)>=half+24);
    }
  }
  const scene=new T.Scene(),keep=v=>v,update=addStrandSedge(T,scene,world,M,terrain,keep);
  const tuft=scene.getObjectByName('foreshore:salt-grass'),summer={season:'summer'};
  update({wind:.56,x:.8,z:.6},19,summer,banks[0]);
  const visible=tuft.count,first=tuft.instanceMatrix.array.slice(0,visible*16);
  assert.ok(visible>0 && visible<banks.length);
  update({wind:2,x:0,z:1},40,{season:'winter'},{x:30000,z:30000});
  assert.equal(tuft.visible,false);assert.equal(tuft.count,0);
  update({wind:0,x:0,z:0},20,summer,banks[0]);
  assert.equal(tuft.count,visible);
  assert.deepEqual(tuft.instanceMatrix.array.slice(0,visible*16),first);
  console.log(JSON.stringify({totalSedge:banks.length,visibleAtSouthernStand:visible}));
});

test('trial granite retains a single opaque material and quantizes colours and lighting normals',()=>{
  const {world,M}=setup(true),terrain=terrainGrid(world,M,M.worldObjects3d(world).objects);
  const scene=new T.Scene(),resources=[],keep=v=>(resources.push(v),v);
  addForeshore(T,scene,world,M,terrain,keep);
  const mesh=scene.getObjectByName('foreshore:granite'),{normal,color,position}=mesh.geometry.attributes;
  assert.equal(mesh.material.transparent,false);assert.equal(mesh.material.depthWrite,true);
  assert.ok(normal.normalized && normal.array instanceof Int16Array);
  assert.ok(color.normalized && color.array instanceof Uint8Array);
  assert.equal(position.count,color.count);assert.equal(position.count,normal.count);
  assert.equal(scene.children.filter(m=>m.name==='foreshore:granite').length,1);
  const total=[normal,color,position].reduce((n,a)=>n+a.array.byteLength,0);
  console.log(JSON.stringify({coastRockVertices:position.count,vertexAttributeBytes:total}));
  resources.forEach(v=>v.dispose());
});
