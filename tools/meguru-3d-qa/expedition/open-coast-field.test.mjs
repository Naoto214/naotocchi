import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {openCoastField} from '../../../art/coast/coastal-uplands.mjs';
const require=createRequire(import.meta.url);
const {harness}=require('../../../tests/helpers/runtime-harness.cjs');
const game=harness({deterministic:true,fullDisplay:true}),M=game.api.meguruMod;
game.sandbox.URLSearchParams=URLSearchParams;
const flags='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastValley=1&coastRainshadow=1&coastLiving=1';
game.sandbox.location.search=flags;
const sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}),world=sim.world;

test('the former hidden coves retain their map keys and their actual place names',()=>{
  for(const id of ['cove','palmcove','cliffcave','wreckboat']){
    const spot=world.spots.find(s=>s.id===id);
    assert.ok(spot && !spot.secret && !/ひみつ|かくれ/.test(spot.label));
    assert.notEqual(M.discoveryNotice(spot)?.kind,'secret');
  }
  assert.ok(!world.paths.some(p=>p[2]==='secret'));
  for(const spot of world.spots)assert.ok(!sim.gatesAt(spot.id).some(g=>g.way==='walk'));
  assert.ok(sim.gatesAt(world.harbour.boardingSpot).some(g=>g.way==='sail'));
});

test('mainland movement beyond the old north/south/east survey limits retains the same world',()=>{
  for(const [x,z,axis,sign] of [[world.maxX-20,2350,'x',1],[3200,world.len-16,'z',1],[1800,5,'z',-1],[41300,23900,'x',1]]){
    const actor={x,z};
    for(let i=0;i<75;i++){
      const before={...actor},to={...actor,[axis]:actor[axis]+3*sign};
      M.moveWithCollision(actor,to.x,to.z,world,22);
      assert.ok(Math.hypot(actor.x-before.x,actor.z-before.z)<=3.01);
    }
    assert.ok((actor[axis]-({x,z})[axis])*sign>209,JSON.stringify(actor));
  }
});

test('generated triangles agree with the original survey along each edge and share the walking surface',()=>{
  const data={x0:-40,z0:80,cell:80,nx:12,nz:15};
  const value=(x,z)=>x*.01-z*.023+4;
  data.sample=(x,z)=>value(Math.max(-40,Math.min(920,x)),Math.max(80,Math.min(1280,z)));
  const f=openCoastField(world,M,data);
  for(let z=80;z<=1280;z+=10){
    assert.ok(Math.abs(f.height(f.east,z)-value(f.east,z))<1e-6);
    assert.ok(Math.abs(f.height(f.east+.001,z)-f.height(f.east,z))<.001);
  }
  for(let x=-40;x<=920;x+=10){
    assert.ok(Math.abs(f.height(x,f.north)-value(x,f.north))<1e-6);
    assert.ok(Math.abs(f.height(x,80-.001)-value(x,80))<.002);
  }
  for(const [x,z] of [[25000,15000],[2200,-5900],[1500,40000]]){
    assert.ok(f.outside(x,z) && Number.isFinite(f.height(x,z)));
    const a=f.height(x,z),b=f.height(x+.01,z);
    assert.ok(Math.abs(a-b)<.03);
  }
});

test('independent parasol canopies leave daylight between their hems',()=>{
  const posts=world.harbour.artStudy.parasolSites;
  assert.ok(posts.length>7);
  for(const [index,a] of posts.entries())for(const b of posts.slice(index+1)){
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>M.ACTOR_SIZE*1.83*.66*2);
  }
});
