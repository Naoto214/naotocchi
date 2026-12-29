import test from 'node:test';
import assert from 'node:assert/strict';
import harness from '../../../tests/helpers/runtime-harness.cjs';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {fish,trade} from '../../../art/coast/beach-pantry.mjs';
import {shoalSpecies,fishingWater,startFight,mountShoreAngling,makeShoals} from '../../../art/coast/shore-angling.mjs';
import {presentWaters,habitatLabels} from '../../../art/coast/fish-journal.mjs';
import {fishBody} from '../../../art/coast/pier-visitor.mjs';

import {advanceContest,advanceDrawnContest,setReel} from '../../../art/coast/line-contest.mjs';

const host=harness.harness({deterministic:true,fullDisplay:true});
host.sandbox.URLSearchParams=URLSearchParams;
host.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=host.api.meguruMod;
const world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const terr={surfaceY:(x,z)=>2.2-M.coastWadeDepth(world,x,z)};
const sun={season:'summer',time:'day',weather:'sunny'};

test('a rod on loan stays packed throughout an ordinary walk and remains usable at every shore',()=>{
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
    assert.equal(rod.visible,false);
    assert.equal(scene.getObjectByName('coast:running-line').visible,false);
    assert.equal(scene.getObjectByName('coast:fishing-float').visible,false);
    assert.ok(shadow.count>=2&&shadow.count<=56);
    const initial=Array.from(shadow.instanceMatrix.array.slice(0,16));
    angler.update(183,p,sun);
    assert.notDeepEqual(Array.from(shadow.instanceMatrix.array.slice(0,16)),initial);
  }
  pantry.current.rod=false;angler.update(185,clerk,sun);assert.equal(rod.visible,false);
  signal.abort();
});

test('a manually equipped rod stays in the grip on dry ground, after cancel, and until explicitly stowed',()=>{
  const scene=new T.Scene(),controller=new AbortController();
  const pantry={current:{rod:true,rodEquipped:true},refresh(){return this.current;},
    async commit(op){this.current.rodEquipped=op.equipped;return {ok:true};}};
  const trial={camera:new T.PerspectiveCamera()},signal=controller.signal;
  const tool=mountShoreAngling(T,scene,world,M,terr,v=>v,trial,pantry,signal,()=>{},()=>{});
  class Control extends EventTarget {
    style={};setAttribute(){} append(){} prepend(){} remove(){} insertBefore(){}
  }
  const wrap=new Control(),savedDoc=globalThis.document,savedWindow=globalThis.window;
  globalThis.document={querySelector:()=>wrap,createElement:()=>new Control()};
  globalThis.window=new EventTarget();
  try{
    const player={x:M.shoreX(world,5410)+9,z:5410,heading:-Math.PI/2};
    const visible=name=>scene.getObjectByName('coast:'+name).visible;
    const held=()=>assert.deepEqual(
      ['borrowed-rod','running-line','fishing-float','float-ripple'].map(visible),[true,false,false,false]);
    tool.update(1,player,sun);held();
    tool.act('line-aim');tool.update(1.1,player,sun);
    assert.equal(player.coastGesture.kind,'aim');held();
    tool.act('line-cancel');tool.update(1.2,player,sun);held();assert.equal(player.coastGesture,undefined);
    tool.act('line-aim');tool.update(1.23,player,sun);
    player.x+=700;tool.update(1.3,player,sun);held();assert.equal(player.coastGesture,undefined);
    trial.setRodSceneActive(false);assert.equal(visible('borrowed-rod'),false);
    trial.setRodSceneActive(true);tool.update(1.35,player,sun);held();
    pantry.current.rodEquipped=false;tool.update(1.4,player,sun);
    assert.equal(visible('borrowed-rod'),false);assert.equal(pantry.current.rod,true);
    controller.abort();assert.equal(trial.fitRodGrip,undefined);
  }finally{globalThis.document=savedDoc;globalThis.window=savedWindow;controller.abort();}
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

test('twelve discoverable animals have a renderable body and persistent sizes across habitats and weather',()=>{
  const encountered=new Set();
  for(const zone of ['sand','reef','pier','port','outer']){
    for(const time of ['day','night','evening'])for(let seed=0;seed<4;seed++){
      encountered.add(shoalSpecies(zone,{...sun,time},seed));
    }
  }
  assert.equal(encountered.size,12);assert.deepEqual([...encountered].sort(),Object.keys(fish).sort());
  const bag={items:{},rod:true,dex:{}};
  for(const id of encountered){
    const s=fish[id],g=fishBody(T,s.name);g.computeBoundingSphere();assert.ok(Number.isFinite(g.boundingSphere.radius));g.dispose();
    trade(bag,{kind:'catch',species:id,cm:s.cm[0],time:'day',season:'summer',place:'浜の浅瀬'},1000000);
    assert.equal(bag.dex[id].place,'浜の浅瀬');assert.equal(bag.items['caught|'+id],1);
  }
});

test('reel input spends time against a moving fish and does not pay out for button mashing',()=>{
  for(const [id,s] of Object.entries(fish)){
    for(const cm of [s.cm[0],Math.round((s.cm[0]+s.cm[1])/2),s.cm[1]])for(const move of ['wind','ease']){
      const line=startFight(cm,id);
      for(let i=0;i<600;i++)setReel(line,move);
      assert.equal(line.progress,0);assert.equal(line.elapsed,0);
      while(line.elapsed<50&&line.outcome==='playing')advanceContest(line,.05);
      assert.equal(line.outcome,move==='wind'?'snapped':'slipped',id);
    }
    for(const assisted of [true,false]){
      const line=startFight(s.cm[1],id,assisted);
      while(line.elapsed<65&&line.outcome==='playing'){
        const key=line.running?'ease':'wind';
        if(line.control!==key){setReel(line,line.control,'up');setReel(line,key,assisted?'tap':'down');}
        advanceContest(line,.05);
      }
      assert.equal(line.outcome,'landed',id);
    }
  }
});

test('a held manual crank stops on finger-up, and a short tap turns it only briefly',()=>{
  const fight=startFight(20,'kisu',false);
  setReel(fight,'wind','down');advanceContest(fight,.38);setReel(fight,'wind','up');
  assert.equal(fight.control,'rest');const reached=fight.progress;
  advanceContest(fight,.40);assert.equal(fight.progress,reached);
  setReel(fight,'wind','down');setReel(fight,'wind','up');advanceContest(fight,.68);
  assert.ok(fight.progress>reached);assert.equal(fight.control,'rest');
});

test('assisted drag gives a child time to change grip on each of a large bass’s cues',()=>{
  const fight=startFight(63,'suzuki',true);
  let seen=false,respondAt=0;
  while(fight.outcome==='playing' && fight.elapsed<60){
    if(fight.running!==seen){seen=fight.running;respondAt=fight.elapsed+.80;}
    if(fight.elapsed>=respondAt)setReel(fight,seen?'ease':'wind');
    advanceContest(fight,.04);
  }
  assert.equal(fight.outcome,'landed');
  assert.ok(fight.turn>3);
});

test('a delayed frame lands on the next visible pace cue before paying damage for the next run',()=>{
  const line=startFight(fish.suzuki.cm[1],'suzuki');
  setReel(line,'wind');
  advanceDrawnContest(line,8);assert.equal(line.running,false);assert.ok(line.elapsed<=1.12);
  const remainingRest=line.phaseLength-line.phaseTime;
  for(let i=0;i<Math.ceil(remainingRest/1.12);i++)advanceDrawnContest(line,8);
  assert.equal(line.running,true);assert.ok(line.phaseTime<.002);
  assert.equal(line.outcome,'playing');assert.ok(line.tension<.65);
  const elapsed=line.elapsed;advanceDrawnContest(line,0);assert.equal(line.elapsed,elapsed);
  setReel(line,'ease');advanceDrawnContest(line,8);assert.equal(line.outcome,'playing');
});

test('journal hints match the shadows in each water in every observed light and weather',()=>{
  for(const time of ['morning','day','evening','night']){
    for(const season of ['spring','summer','autumn','winter'])for(const weather of ['sunny','cloudy','rain','snow']){
      const environment={time,season,weather};
      for(const id of Object.keys(fish)){
        const available=Object.keys(habitatLabels).filter(zone=>[0,1,2,3].some(slot=>shoalSpecies(zone,environment,slot)===id));
        assert.deepEqual(presentWaters(id,environment),available.map(zone=>habitatLabels[zone]));
      }
    }
  }
});

test('a carried rod finds a bounded batch of moving fish past both chart ends and back at port',()=>{
  const scene=new T.Scene(),signal=new AbortController(),pantry={current:{rod:true}};
  const shore={...world,harbour:{...world.harbour,walkBeyond:{}}};
  const angler=mountShoreAngling(T,scene,shore,M,terr,x=>x,{},pantry,signal.signal,()=>{},()=>{});
  const shadows=scene.getObjectByName('coast:swimming-shadows');
  assert.equal(scene.children.filter(n=>n.name===shadows.name).length,1);
  for(const z of [-60000,60000,world.harbour.fishingPier.z,-60000]){
    const x=M.shoreX(shore,z),p={x:x+10,z,heading:0};
    angler.update(10,p,sun);
    assert.equal(angler.near(p).beach,'line-aim');
    assert.ok(shadows.count>1 && shadows.count<=shadows.instanceMatrix.count);
    assert.ok(new Set(shadows.geometry.getAttribute('fishForm').array.slice(0,shadows.count)).size>1);
    const matrix=new T.Matrix4(),point=new T.Vector3();
    let reachable=false;
    for(let i=0;i<shadows.count;i++){
      shadows.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);
      const water=fishingWater(shore,M,p,point.x,-point.z);
      if(water.depth>6){reachable=true;break;}
    }
    assert.ok(reachable,'Visible water within casting distance at '+z);
  }
  signal.abort();
});

test('a wading splash scatters a passing fish; standing still lets it rejoin its original path',()=>{
  function observer(){
    const scene=new T.Scene(),controller=new AbortController();
    const rig=mountShoreAngling(T,scene,world,M,terr,x=>x,{}, {current:{rod:false}},controller.signal,()=>{},()=>{});
    return {rig,mesh:scene.getObjectByName('coast:swimming-shadows'),controller};
  }
  const normal=observer(),splash=observer(),z=5410,start={x:M.shoreX(world,z)+12,z};
  const matrix=new T.Matrix4();
  for(const o of [normal,splash])o.rig.update(500,start,sun);
  const scores=[];
  for(let i=0;i<normal.mesh.count;i++){
    normal.mesh.getMatrixAt(i,matrix);
    scores.push({i,x:matrix.elements[12],z:-matrix.elements[14]});
  }
  scores.sort((a,b)=>Math.hypot(a.x-start.x,a.z-start.z)-Math.hypot(b.x-start.x,b.z-start.z));
  const swimmer=scores[0],p={...start,coastFoot:{x:swimmer.x+4,z:swimmer.z,wet:true}};
  const dry={...start,coastFoot:{...p.coastFoot,wet:false}};
  const sample=(m,i)=>[m.instanceMatrix.array[i*16+12],m.instanceMatrix.array[i*16+14]];
  for(const [t,dashes] of [[500.01,false],[500.36,true],[502,false],[505,false]]){
    normal.rig.update(t,dry,sun);splash.rig.update(t,p,sun);
    const [x,z]=sample(normal.mesh,swimmer.i),[dx,dz]=sample(splash.mesh,swimmer.i);
    if(dashes){assert.ok(dx<x-12);assert.ok(M.coastWadeDepth(world,dx,-dz)>=6);}
    else assert.ok(Math.hypot(dx-x,dz-z)<.001,'no teleport, and one footfall is never replayed');
  }
  normal.controller.abort();splash.controller.abort();
});

test('the measured school retains each visible catch size, and replaces a landed individual after a quiet tide',()=>{
  const scene=new T.Scene(),shoals=makeShoals(T,scene,x=>x,world,M);
  const shadows=scene.getObjectByName('coast:swimming-shadows');
  const z=5450,player={x:M.shoreX(world,z)+8,z},matrix=new T.Matrix4();
  function visible(t){
    shoals.update(t,player,sun);
    return Array.from({length:shadows.count},(_,i)=>{
      shadows.getMatrixAt(i,matrix);
      const hit=shoals.nearest({x:matrix.elements[12],z:-matrix.elements[14]});
      return {spot:hit.spot,id:hit.id,cm:hit.cm};
    });
  }
  const first=visible(2);
  assert.ok(first.length>=2);
  const fish=first.find(f=>!f.spot.follower);
  for(const t of [2.1,2.5,3.1])assert.equal(visible(t).find(f=>f.spot===fish.spot)?.cm,fish.cm);
  shoals.taken(fish.spot,4);
  const during=visible(4.5);
  assert.ok(!during.some(f=>f.spot===fish.spot));
  assert.ok(during.some(f=>first.some(other=>other.spot===f.spot)),'other shadows remain fishable');
  assert.ok(!visible(68.9).some(f=>f.spot===fish.spot));
  assert.ok(visible(70).some(f=>f.spot===fish.spot));
});

test('fish that fit the same water can have different visible lengths before the player casts',()=>{
  const scene=new T.Scene(),shoals=makeShoals(T,scene,x=>x,world,M);
  const shadows=scene.getObjectByName('coast:swimming-shadows'),matrix=new T.Matrix4();
  const bySpecies=new Map(),seen=new Set();
  for(let z=102;z<7100;z+=90){
    shoals.update(5,{x:M.shoreX(world,z)+15,z},sun);
    for(let i=0;i<shadows.count;i++){
      shadows.getMatrixAt(i,matrix);
      const f=shoals.nearest({x:matrix.elements[12],z:-matrix.elements[14]});
      if(!f||seen.has(f.spot)||f.spot.follower)continue;
      seen.add(f.spot);
      const fishLength=Math.hypot(matrix.elements[0],matrix.elements[1],matrix.elements[2]);
      if(!bySpecies.has(f.id))bySpecies.set(f.id,[]);
      bySpecies.get(f.id).push({cm:f.cm,fishLength});
    }
  }
  let pairs=0;
  for(const entries of bySpecies.values())for(const a of entries)for(const b of entries){
    if(a.cm>=b.cm)continue;pairs++;
    assert.ok(a.fishLength<b.fishLength,'the longer visible silhouette is the larger catch');
  }
  assert.ok(pairs>30);
});

test('a fish beside the float cannot take a shortcut across a dry strip',()=>{
  let dryX=null;
  const coast={...M,coastWadeDepth:(w,x,z)=>dryX!==null && Math.abs(x-dryX)<5?0:M.coastWadeDepth(w,x,z)};
  const scene=new T.Scene(),shoals=makeShoals(T,scene,x=>x,world,coast);
  const shadows=scene.getObjectByName('coast:swimming-shadows'),matrix=new T.Matrix4(),z=5450;
  shoals.update(5,{x:M.shoreX(world,z)+15,z},sun);
  let crossed=false;
  for(let i=0;i<shadows.count;i++){
    shadows.getMatrixAt(i,matrix);
    const x=matrix.elements[12],z=-matrix.elements[14],f=shoals.nearest({x,z});
    const target={x:x-32,z};
    if(shoals.nearest(target)?.spot!==f.spot)continue;
    dryX=x-14;assert.notEqual(shoals.nearest(target)?.spot,f.spot);
    dryX=null;assert.equal(shoals.nearest(target)?.spot,f.spot);
    crossed=true;break;
  }
  assert.ok(crossed);
});
