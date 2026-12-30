import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';

const h=harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=h.api.meguruMod;
const sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
const world=sim.world,rad=M.RULES.bodyRadius;
const terrain=terrainGrid(world,M,M.worldObjects3d(world).objects);

test('the walk limit follows the rendered seabed along the full shore; decks and reefs remain dry',()=>{
  let count=0;
  for(let z=100;z<8050;z+=41){
    const bank=M.shoreX(world,z),p=M.clampToWorld({x:bank-2400,z},world);
    if(M.reefShelfY(world,p.x,z)!=null || M.harbourDeckY(M.pierAtZ(world.harbour,z),p.x,z)!=null)continue;
    assert.ok(p.x<bank-20,JSON.stringify({z,bank,q:p.x,y:terrain.walkY(p.x,z),nativeY:world.harbour.wadeGround(bank,z),depth:M.coastWadeDepth(world,p.x,z),h:world.hinterland?.mask(p.x,z)}));
    assert.ok(Math.abs((2.2-terrain.walkY(p.x,z))-M.COAST_WADING_DEPTH)<.02,JSON.stringify({z,bank,q:p.x,y:terrain.walkY(p.x,z),bed:world.harbour.wadeGround(p.x,z),depth:M.coastWadeDepth(world,p.x,z),min:world.minX,margin:M.RULES.zMargin}));
    assert.ok(Math.abs(M.coastWadeDepth(world,p.x,z)-M.COAST_WADING_DEPTH)<.02);
    const dry=M.clampToWorld({x:bank+20,z},world);
    assert.equal(dry.x,bank+20);
    assert.equal(M.coastWadeDepth(world,dry.x,z),0);
    count++;
  }
  assert.ok(count>150);
  for(const d of world.harbour.piers){
    assert.equal(M.coastWadeDepth(world,d.end+30,d.z),0);
    assert.equal(terrain.walkY(d.end+30,d.z),d.height);
  }
  const shelf=world.harbour.artStudy.reefWalk;
  assert.equal(M.coastWadeDepth(world,M.shoreX(world,shelf.z)-220,shelf.z),0);
});

test('footfalls use travelled distance, stop at the deep edge, and resume on dry sand',()=>{
  const z=5450,bank=M.shoreX(world,z);
  sim.setPlayer(bank+102,z);sim.setCameraMotion(false);sim.camera.yaw=-Math.PI/2;
  const sounds=[];
  let drySpeed,waterSpeed,depthHints=0;
  for(let i=0;i<350;i++){
    const before=sim.player.x,events=sim.step(.02,{x:0,y:-1},true);
    depthHints+=events.filter(e=>e.type==='wade-limit').length;
    sounds.push(...events.filter(e=>e.type==='strand-step').map(e=>e.wet));
    if(i>2 && before>bank+8)drySpeed=sim.player.speed/(1+.85*(sim.player.runBlend||0));
    if(before<bank-1 && Math.abs(sim.player.x-before)>.1)waterSpeed=sim.player.speed/(1+.85*(sim.player.runBlend||0));
  }
  assert.ok(sounds.includes(true) && sounds.includes(false));
  assert.ok(waterSpeed<drySpeed*.81,JSON.stringify({drySpeed,waterSpeed,p:sim.player.x,bank,z:sim.player.z,depth:M.coastWadeDepth(world,sim.player.x,sim.player.z)}));
  const wet=sim.player.x,washed=sim.player.coastFoot;
  for(let i=0;i<30;i++)sim.step(.02,{x:0,y:-1},true);
  assert.ok(Math.abs(sim.player.x-wet)<.012);
  assert.equal(sim.player.coastFoot,washed);
  assert.equal(sim.player.moving,false);
  assert.equal(depthHints,1);
  sim.step(.02,{x:0,y:0},true);sim.camera.yaw=Math.PI/2;
  for(let i=0;i<200;i++)sim.step(.02,{x:0,y:-1},true);
  assert.ok(sim.player.x>bank+50);
});

test('the true body radius fits past the outside corner of a coastal fixture',()=>{
  const f=world.harbour.facilities.find(f=>f.spot==='portHome'),r=f.fixtures[0];
  const box=world.obstacles.find(o=>o.x===r.x && o.z===r.z && o.roundBody);
  assert.ok(box);
  assert.equal(box.hd,r.width/2);
  assert.equal(box.hw,r.depth/2);
  assert.equal(M.colliderPenetration(box,box.x+box.hd+rad*.72,box.z+box.hw+rad*.72,rad),0);
  assert.ok(M.colliderPenetration(box,box.x+box.hd+rad*.65,box.z+box.hw+rad*.65,rad)>0);
});

test('sideways wading stays under the depth limit and cannot climb the raised side of a pier',()=>{
  for(let z=200;z<7900;z+=181){
    const bank=M.shoreX(world,z),origin=M.clampToWorld({x:bank-240,z},world);
    if(M.coastWadeDepth(world,origin.x,origin.z)<26 || M.collidesAt(world,origin.x,origin.z))continue;
    for(const sign of [-1,1]){
      const p={...origin};
      M.moveWithCollision(p,p.x,p.z+sign*7,world);
      assert.ok(Math.hypot(p.x-origin.x,p.z-origin.z)<=7.011);
      assert.ok(M.coastWadeDepth(world,p.x,p.z)<27.012);
    }
  }
  const dock=world.harbour.dock,z=dock.z+dock.halfWidth+.6;
  const x=M.shoreX(world,z)-12;
  const p=M.moveWithCollision({x,z},x,z-2,world);
  assert.ok(Math.abs(p.z-dock.z)>dock.halfWidth);
  assert.ok(M.coastWadeDepth(world,p.x,p.z)>0);
});

test('the character can walk the gap between two native trunks, while every rendered bole is solid at its root',()=>{
  const forms=world.harbour.artStudy.strandTrees;
  const trunks=world.obstacles.filter(o=>forms.has(o.pi));
  assert.equal(trunks.length,forms.size);
  assert.ok(trunks.every(o=>o.shape==='circle' && M.collidesAt(world,o.x,o.z)));
  for(const a of trunks)for(const b of trunks){
    if(b.pi<=a.pi)continue;
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const clearance=length-a.hw-b.hw,legacyA=M.colliderOf(world.props[a.pi]),legacyB=M.colliderOf(world.props[b.pi]);
    if(!legacyA || !legacyB || length-legacyA.hw-legacyB.hw>=2*rad || clearance<2*rad+2)continue;
    const u=dx/length,v=dz/length,mid=a.hw+clearance/2;
    const x=a.x+mid*u,z=a.z+mid*v;
    if([-76,-30,0,30,76].some(t=>M.collidesAt(world,x+t*v,z-t*u)))continue;
    sim.setPlayer(x-76*v,z+76*u);sim.setCameraMotion(false);sim.camera.yaw=Math.atan2(v,-u);
    for(let step=0;step<120;step++){
      sim.step(.02,{x:0,y:-1},false);
      assert.ok(Math.abs((sim.player.x-x)*u+(sim.player.z-z)*v)<1,'no invisible edge pushes the character into a detour');
      if((sim.player.x-x)*v-(sim.player.z-z)*u>75)return;
    }
  }
  assert.fail('expected a traversable gap formerly narrower than the body diameter');
});
