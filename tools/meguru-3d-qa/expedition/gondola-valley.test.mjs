import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import { woodlandCrown, woodlandMaterial } from '../../../art/coast/woodland-crowns.mjs';
import { addGondolaValley } from '../../../art/coast/gondola-valley.mjs';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';
import { terrainGrid } from '../../../meguru-3d.mjs';
import { shoreWalkingRoute } from '../../../art/coast/relief.mjs';

const coast='coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
const lift='coastGondola=1';
function game(query,regionId='sea') {
  const h=harnessModule.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?'+query;
  const M=h.api.meguruMod;
  return {M,sim:M.createSimulation({world3d:true,regionId,registry:M.buildRegistry()})};
}
test('the shared valley and redirected upper exit require a journey from the opt-in lower station',()=>{
  for(const query of [coast,lift,coast.replace('B','A')+'&'+lift,coast.replace('&coastHinterland=1','')+'&'+lift]){
    const {sim}=game(query);
    assert.ok(!sim.world.hinterland?.lift);
    assert.ok(!sim.gates.some(g=>g.trialLift));
    sim.enterRegion('star_stop',{at:'stop',gondolaReturn:true});
    assert.ok(!sim.world.gondolaUpper);
    assert.equal(sim.gates.find(g=>g.way==='down')?.to,'countryside');
  }
  for(const regionId of ['star_stop','countryside']){
    const {sim}=game(coast+'&'+lift,regionId);
    assert.ok(!sim.gates.some(g=>g.trialLift));
    assert.ok(sim.gates.some(g=>g.id==='countryside|star_stop'));
  }
});
test('the earthen apron and both boarding spots align with the suspended car and its supports',()=>{
  const {sim,M}=game(coast+'&'+lift);
  const area=sim.world,l=area.hinterland.lift,grid=terrainGrid(area,M,[]);
  for(const p of [l.platform,l.cable[0],{x:l.platform.x+102,z:l.platform.z-62}]) {
    assert.equal(grid.walkY(p.x,p.z),l.floor);
  }
  for(const [x,z] of [[4540,3910],[6000,3000],[5000,4700],[4370,3700]]){
    assert.equal(l.height(x,z,73),73);
  }
  const points=Array.from(l.cable);
  const spans=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.z-points[i].z,p.height-points[i].height));
  const length=spans.reduce((a,b)=>a+b,0);
  let covered=0;
  for(const [i,p] of points.entries()){
    const car=l.carAt(covered/length);
    assert.ok(Math.hypot(car.x-p.x,car.z-p.z,car.height-p.height)<1e-8);
    if(i>0 && i<points.length-1){
      const foot=l.solids.filter(s=>s.kind==='gondola:post' && s.r===12 && Math.abs(s.z-p.z)<75);
      assert.equal(foot.length,4);
      assert.ok(foot.every(s=>s.x>car.x+68));
    }
    covered+=spans[i]||0;
  }
  assert.equal(l.platform.x-l.carAt(0).x,98);
  assert.equal(l.summit.x-l.carAt(1).x,98);
  for(let i=1;i<=120;i++)assert.ok(l.carAt(i/120).height>l.carAt((i-1)/120).height);
  const lower=sim.gates.find(g=>g.trialLift);
  assert.ok(lower.manual);
  assert.equal(lower.to,'star_stop');
  sim.setPlayer(l.platform.x,l.platform.z);
  assert.equal(sim.gateHere(),lower);
  sim.setPlayer(l.platform.x-50,l.platform.z);
  assert.ok(!sim.gateHere());
  sim.enterRegion('star_stop',{at:'stop',gondolaReturn:true});
  assert.deepEqual([sim.player.x,sim.player.z],[0,250]);
  assert.equal(sim.gateHere().at,'inland-lift-platform');
  sim.enterRegion('sea',{at:sim.gateHere().at});
  assert.deepEqual([sim.player.x,sim.player.z],[l.platform.x,l.platform.z]);
});
test('both directions of the actual trail and its spur to the hill are walkable without entering a gate',()=>{
  const {sim}=game(coast+'&'+lift+'&coastCity=1&coastValley=1&coastRainshadow=1&coastOuterPort=1');
  const area=sim.world,l=area.hinterland.lift;
  const farm=area.spots.find(s=>s.id==='inland-farmyard');
  sim.setPlayer(farm.x,farm.z);
  sim.setCameraMotion(false);
  for(const dest of [l.platform.id,'inland-hill',l.platform.id,farm.id]){
    const route=shoreWalkingRoute(area,sim.player,dest);
    assert.equal(route.waypoints.at(-1).id,dest);
    for(const p of route.waypoints){
      for(let i=0;Math.hypot(sim.player.x-p.x,sim.player.z-p.z)>9;i++){
        assert.ok(i<550,'blocked walking to '+p.id+' at '+[sim.player.x,sim.player.z]);
        if(i%14===0)sim.step(.02,{x:0,y:0},true);
        sim.camera.yaw=Math.atan2(p.x-sim.player.x,p.z-sim.player.z);
        assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
        assert.equal(sim.world,area);
      }
    }
  }
});

test('cedar detail follows the gondola in three dimensions and the valley builds once on approach',()=>{
  const {sim,M}=game(coast+'&'+lift);
  const area=sim.world,line=area.hinterland.lift,soil=terrainGrid(area,M,[]);
  const sc=new T.Scene(),keep=o=>o,atlas={mat:new T.MeshLambertMaterial()};
  const shared={near:woodlandCrown(T,2,true),far:woodlandCrown(T,2,false),foliage:woodlandMaterial(T,keep)};
  sc.userData.railwayCedars=shared;
  const update=addGondolaValley(T,sc,line,soil,keep,atlas);
  const climate={wind:.4,body:[.2,.8,.3]},env={time:'evening',season:'summer',weather:'sunny'};
  function draw(x,z,altitude){update({x,z,deckHeight:altitude},env,climate,8);}
  draw(100,4000,0);
  assert.equal(sc.getObjectByName('lift:running-cabin'),undefined);
  draw(line.grove.x,line.grove.z,90);
  assert.ok(sc.getObjectByName('lift:running-cabin'));
  assert.ok(sc.getObjectByName('lift:temporary-wire'));
  assert.ok(!sc.getObjectByName('lift:cedar-near'));
  for(let frame=0;frame<19;frame++)draw(line.grove.x,line.grove.z,90);
  assert.ok(!sc.getObjectByName('lift:temporary-wire'));
  assert.ok(sc.getObjectByName('lift:cable-and-trestles'));
  const low=sc.getObjectByName('lift:cedar-ridge'),high=sc.getObjectByName('lift:cedar-near');
  assert.equal(high.geometry,shared.near);assert.equal(low.geometry,shared.far);
  assert.equal(high.material,shared.foliage.material);
  assert.ok(high.count>0 && low.count>0);
  assert.ok(high.count+low.count<=line.cedars.length);
  draw(line.grove.x,line.grove.z,900);
  assert.equal(high.count,0);
  draw(line.grove.x,line.grove.z,2800);
  assert.equal(low.count,0);
  const before=sc.children.slice(),car=sc.getObjectByName('lift:running-cabin');
  line.progress=1;draw(line.summit.x,line.summit.z,line.summit.height);
  assert.equal(car.position.x,line.summit.x-98);
  assert.equal(car.position.y,line.summit.height);
  line.progress=0;draw(line.platform.x,line.platform.z,line.floor);
  assert.deepEqual(sc.children,before);
  assert.equal(car.position.x,line.platform.x-98);
  assert.equal(car.position.z,-line.platform.z);
});
