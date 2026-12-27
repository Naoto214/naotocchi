import test from 'node:test';
import assert from 'node:assert/strict';
import harness from '../../../tests/helpers/runtime-harness.cjs';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {fish,trade} from '../../../art/coast/beach-pantry.mjs';
import {shoalSpecies,fishingWater,startFight,workLine,mountShoreAngling} from '../../../art/coast/shore-angling.mjs';
import {fishBody} from '../../../art/coast/pier-visitor.mjs';

const host=harness.harness({deterministic:true,fullDisplay:true});
host.sandbox.URLSearchParams=URLSearchParams;
host.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=host.api.meguruMod;
const world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const terr={surfaceY:(x,z)=>2.2-M.coastWadeDepth(world,x,z)};
const sun={season:'summer',time:'day',weather:'sunny'};

test('the surveyed store lends and accepts rods and the same rod follows the player to any shore',()=>{
  const scene=new T.Scene(),signal=new AbortController(),pantry={current:{rod:false}};
  const angler=mountShoreAngling(T,scene,world,M,terr,x=>x,{},pantry,signal.signal,()=>{},()=>{});
  const kiosk=world.harbour.artStudy.tackleShop,clerk={x:kiosk.x,z:kiosk.z+65};
  const deck=world.harbour.artStudy.fishing;
  assert.equal(angler.near(clerk).beach,'rod');
  assert.equal(angler.near(deck).beach,'line-guide');
  assert.ok(M.collidesAt(world,kiosk.x,kiosk.z));
  assert.equal(M.collidesAt(world,clerk.x,clerk.z),false);
  pantry.current.rod=true;
  const shadow=scene.getObjectByName('coast:swimming-shadows'),rod=scene.getObjectByName('coast:borrowed-rod');
  for(const z of [1210,2400,3620,5410,6990]){
    const p={x:M.shoreX(world,z)+15,z,heading:-Math.PI/2};
    angler.update(181,p,sun);
    assert.equal(angler.near(p).beach,'line-aim');
    assert.ok(rod.visible&&Math.hypot(rod.position.x-p.x,rod.position.z+p.z)<35);
    assert.ok(shadow.count>=2&&shadow.count<=56);
    const initial=Array.from(shadow.instanceMatrix.array.slice(0,16));
    angler.update(183,p,sun);
    assert.notDeepEqual(Array.from(shadow.instanceMatrix.array.slice(0,16)),initial);
  }
  pantry.current.rod=false;angler.update(185,clerk,sun);assert.equal(rod.visible,false);
  signal.abort();
});

test('casts use real shoal depth and reject sand, decks, rock shelves and unreachable water',()=>{
  const z=5410,x=M.shoreX(world,z),p={x:x+5,z};
  assert.ok(fishingWater(world,M,p,x+2,z).error);
  assert.ok(fishingWater(world,M,p,x-680,z).error);
  const shallow=fishingWater(world,M,p,x-85,z);assert.ok(shallow.depth>6);
  const pier=world.harbour.artStudy.fishing;
  assert.ok(fishingWater(world,M,pier,pier.x,pier.z).error);
  const underPier=fishingWater(world,M,pier,pier.x,pier.z-135);assert.equal(underPier.place,'魚市場の釣り桟橋');
  const adjacent=fishingWater(world,M,{x:663,z:4592},513,4541);
  assert.equal(adjacent.zone,'pier');assert.equal(adjacent.place,'釣り桟橋わきの浜');
  const shelf=world.harbour.artStudy.reefWalk;
  const rock={x:M.shoreX(world,shelf.z)-170,z:shelf.z};
  assert.ok(fishingWater(world,M,rock,rock.x,rock.z).error);
});

test('ten discoverable animals have a renderable body and persistent sizes across habitats and weather',()=>{
  const encountered=new Set();
  for(const zone of ['sand','reef','pier','port','outer']){
    for(const time of ['day','night','evening'])for(let seed=0;seed<4;seed++){
      encountered.add(shoalSpecies(zone,{...sun,time},seed));
    }
  }
  assert.equal(encountered.size,10);assert.deepEqual([...encountered].sort(),Object.keys(fish).sort());
  const bag={items:{},rod:true,dex:{}};
  for(const id of encountered){
    const s=fish[id],g=fishBody(T,s.name);g.computeBoundingSphere();assert.ok(Number.isFinite(g.boundingSphere.radius));g.dispose();
    trade(bag,{kind:'catch',species:id,cm:s.cm[0],time:'day',season:'summer',place:'浜の浅瀬'},1000000);
    assert.equal(bag.dex[id].place,'浜の浅瀬');assert.equal(bag.items['caught|'+id],1);
  }
});

test('line tension allows a large fish to escape or be landed by responding to each run',()=>{
  const lost=startFight(fish.suzuki.cm[1],'suzuki');
  let state='playing';
  for(let i=0;i<15&&state==='playing';i++)state=workLine(lost,'wind');
  assert.equal(state,'lost');
  for(const [id,s] of Object.entries(fish)){
    const line=startFight(s.cm[1],id);let result='playing',eased=false;
    for(let i=0;i<24&&result==='playing';i++){
      const move=line.running?'ease':'wind';if(move==='ease')eased=true;
      result=workLine(line,move);
    }
    assert.ok(eased);assert.equal(result,'landed',id);
  }
});
