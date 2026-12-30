import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {existsSync,readdirSync} from 'node:fs';
import expressions from '../../../pet-expression.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {settleOnBed,coastBedPortrait,coastBedTile,coastRestSurface,applyCoastActivityPose} from '../../../art/coast/bed-rest.mjs';

import {buildRig} from '../../../character-3d/archetypes.mjs';
import {fitScale} from '../../../character-3d/runtime.mjs';
import {coastalRoomEye,coastalRoomSight} from '../../../meguru-3d.mjs';

function floorPlan(trial){
  const game=harness({deterministic:true,fullDisplay:true});
  game.sandbox.URLSearchParams=URLSearchParams;
  game.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1'+(trial?'&coastLiving=1':'');
  const M=game.api.meguruMod;
  const sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  return sim.world.harbour;
}

test('the fish hall, kitchen, counter and door move together beyond the auction eave',()=>{
  const old=floorPlan(false),living=floorPlan(true),hall=h=>h.facilities.find(f=>f.use==='fish');
  const a=hall(old),b=hall(living),s=living.artStudy.marketStall;
  const offset=b.x-a.x;
  for(const [before,after] of [...a.fixtures.map((v,i)=>[v,b.fixtures[i]]),...a.walls.map((v,i)=>[v,b.walls[i]])]){
    assert.equal(after.x-before.x,offset);assert.equal(after.z,before.z);
  }
  assert.equal(b.doorX-a.doorX,offset);
  const roofEast=s.x+Math.abs(Math.cos(s.yaw))*174+Math.abs(Math.sin(s.yaw))*203;
  assert.ok(roofEast>a.x-a.width/2);
  assert.ok(b.x-b.width/2-roofEast>45);
  assert.ok(living.artStudy.rack.x+living.artStudy.rack.width/2<b.x-b.width/2);
  assert.deepEqual({...living.landing},{...old.landing});
});

test('the posed body rests on top of the quilt, and waking returns the rig to the aisle',()=>{
  const holder=new T.Group(),root=new T.Group(),body=new T.Mesh(new T.SphereGeometry(12,12,8));
  root.add(body);holder.add(root);body.position.y=16;
  const actor={x:30,z:100};
  const inst={holder,root,bones:{body},locomotion:'swimHover',accent:{visible:true}};
  const rest={fixture:{x:70,z:114},began:0};
  settleOnBed(T,inst,rest,actor,1000,false);
  holder.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(root,true),center=box.getCenter(new T.Vector3());
  assert.ok(Math.abs(box.min.y-49.5)<.001);
  assert.ok(Math.abs(center.x-70)<.001);assert.ok(Math.abs(center.z+114)<.001);
  assert.equal(inst.accent.visible,false);
  settleOnBed(T,inst,rest,actor,1400,false,1000);
  assert.deepEqual(holder.position.toArray(),[30,0,-100]);
  assert.deepEqual(actor,{x:30,z:100});
});


test('the coastal trial prepares the current player’s bed portrait and mealtime reaction locally',()=>{
  assert.equal(coastBedPortrait('cat:5',expressions),'assets/characters/expressions/cat/06-sleeping-v3.png');
  for(const id of readdirSync(new URL('../../../assets/characters/expressions/',import.meta.url))){
    for(let i=0;i<8;i++){
      const portrait=coastBedPortrait(id+':'+i,expressions);
      assert.ok(portrait && existsSync(new URL('../../../'+portrait,import.meta.url)),id+':'+i);
      const tile=coastBedTile(portrait);
      assert.equal(tile.asset,'art/coast/rest-portraits/'+id+'.webp');
      assert.ok(existsSync(new URL('../../../'+tile.asset,import.meta.url)));
      assert.ok(tile.u>=0 && tile.v>=0 && tile.u+tile.width<1 && tile.v+tile.height<1);
      assert.ok(tile.pad>=0 && tile.pad<.5);
    }
  }
  for(const invalid of [null,'shiba:0','frog','frog:8','../cat:2'])assert.equal(coastBedPortrait(invalid,expressions),null);
  const initial={moving:true,cue:'walk',emotion:'neutral',accent:true,dt:1};
  const pose={...initial};
  const actor=Object.freeze({coastBedRest:Object.freeze({began:100}),coastMealUntil:2500});
  applyCoastActivityPose(pose,actor,1100);
  assert.deepEqual(pose,{moving:false,cue:null,emotion:'sleeping',accent:false,dt:.13});
  const meal={...initial};
  applyCoastActivityPose(meal,{coastMealUntil:1700},1500);
  assert.deepEqual(meal,{...initial,cue:null,emotion:'positive'});
  const free={...initial};
  applyCoastActivityPose(free,{coastMealUntil:1700},1700);
  assert.deepEqual(free,initial);
});


test('outdoor rest follows the actual seat or cloth height and leaves both eyes awake',()=>{
  const terrain={surfaceY:(x,z)=>x+z},fixture={x:12,z:23};
  for(const [kind,top] of [['bed',49.5],['bench',66.9],['chair',58.6],['mat',37.3]]){
    assert.equal(coastRestSurface({kind,fixture},terrain),top);
    const pose={dt:1};
    applyCoastActivityPose(pose,{coastBedRest:{kind,began:0}},1200);
    assert.equal(pose.emotion,kind==='bed'?'sleeping':'normal');
  }
});


test('broad growth stages settle on the mattress with their outermost branches or fins clear of the wall',()=>{
  const fixture={x:1895,z:3704,width:65,depth:152};
  const rest={kind:'bed',fixture,began:0};
  for(const [id,stage] of [['cat',1],['cat',8],['dog',6],['man',1],['woman',8],
    ['turtle',7],['jellyfish',5],['dragon',8],['dandelion',7],['butterfly',6],['plush',7]]){
    const rig=buildRig(id,stage),holder=new T.Group();
    holder.add(rig.root);
    const size=new T.Box3().setFromObject(rig.root,true).getSize(new T.Vector3());
    const tpl={id,stage,size};
    holder.scale.setScalar(fitScale(tpl,null,110));
    settleOnBed(T,{...rig,holder,tpl,accent:{visible:true}},rest,{x:1820,z:3704},1000,true);
    holder.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(rig.root,true);
    assert.ok(Math.abs(bounds.min.y-49.5)<.001,id+' mattress contact');
    assert.ok(bounds.max.x<=fixture.x+fixture.width/2+5.01,id+' wall clearance');
    if(id==='cat' && (stage===1 || stage===8)){
      const nose=rig.bones.head.getWorldDirection(new T.Vector3());
      assert.ok(nose.x<-.65 && nose.y>-.32,'curled cheek clear of pillow at stage '+stage);
    }
    rig.root.traverse(part=>part.geometry?.dispose());
  }
});


test('a resting human faces up toward the aisle and a petal presents its open side',()=>{
  const fixture={x:1895,z:3704,width:65,depth:152};
  for(const [id,stage] of [['man',5],['woman',7],['ren',3],['dandelion',6],['butterfly',7]]){
    const rig=buildRig(id,stage),holder=new T.Group();
    holder.add(rig.root);
    settleOnBed(T,{...rig,holder,tpl:{id,stage},accent:{visible:false}},
      {kind:'bed',fixture,began:0},{x:1820,z:3704},1000,true);
    holder.updateMatrixWorld(true);
    if(rig.locomotion==='humanWalk'){
      const forward=rig.bones.head.getWorldDirection(new T.Vector3());
      assert.ok(forward.y>.55 && forward.x<-.35,id+' face must clear the pillow');
    }else{
      assert.ok(holder.getWorldDirection(new T.Vector3()).x<-.75,id+' visible from aisle');
    }
    rig.root.traverse(part=>part.geometry?.dispose());
  }
});

test('the reclining body and the woven mat follow the same sloping dune',()=>{
  const holder=new T.Group(),root=new T.Group(),body=new T.Mesh(new T.SphereGeometry(12,20,12));
  holder.add(root);root.add(body);body.position.y=15;
  const rest={kind:'mat',fixture:{x:70,z:100,yaw:-1.4},began:0};
  const terrain={surfaceY:(x,z)=>.21*x-.16*z+60};
  const inst={holder,root,bones:{body},locomotion:'blobFloat',accent:{visible:false}};
  settleOnBed(T,inst,rest,{x:49,z:102},1000,true,null,coastRestSurface(rest,terrain),70,terrain);
  holder.updateMatrixWorld(true);
  const vertices=body.geometry.getAttribute('position'),p=new T.Vector3();
  let clearance=Infinity;
  for(let i=0;i<vertices.count;i++){
    body.localToWorld(p.fromBufferAttribute(vertices,i));
    clearance=Math.min(clearance,p.y-terrain.surfaceY(p.x,-p.z)-2.3);
  }
  assert.ok(Math.abs(clearance)<.001);
});


test('the resting camera sees the whole bed from the aisle below its hanging lamp',()=>{
  for(const home of floorPlan(true).facilities.filter(f=>f.use==='home')){
    const bed=home.fixtures[0],room={...home,sight:coastalRoomSight(home)};
    const eye=coastalRoomEye(room,{x:bed.x,z:bed.z,restEyeY:90},1.69,.17,{},true);
    assert.ok(Math.hypot(eye.x-bed.x,eye.z+bed.z)>150,home.label);
    assert.ok(eye.y<home.eaveHeight,home.label);
  }
});
