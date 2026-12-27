import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {lifeLayout,addBeachProps} from '../../../art/coast/beach-props.mjs';
import {sitAtFire} from '../../../art/coast/beach-hearth.mjs';

const h=harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
const world=sim.world,layout=lifeLayout(world,M);
const terr=terrainGrid(world,M,M.worldObjects3d(world).objects),scene=new T.Scene();
const props=addBeachProps(T,scene,terr,v=>v,layout);

test('every new shell lies at its visible position on an accessible strand; one pickup only hides its own instance',()=>{
  const shells=props.shells;
  assert.ok(shells.length>=35);assert.equal(new Set(shells.map(p=>p.spot)).size,shells.length);
  const matrix=new T.Matrix4();
  for(const id of ['sakura','takara','hotate']){
    const batch=scene.getObjectByName('beach:strand-'+id),set=shells.filter(p=>p.id===id);
    assert.equal(batch.count,set.length);
    assert.ok(set.some(p=>p.spot==='strand-shell-'+['sakura','takara','hotate'].indexOf(id)));
    set.forEach((p,i)=>{
      batch.getMatrixAt(i,matrix);
      assert.ok(Math.abs(matrix.elements[12]-p.x)<.01 && Math.abs(matrix.elements[14]+p.z)<.01);
      assert.ok(Math.abs(matrix.elements[13]-terr.surfaceY(p.x,p.z))<1);
      assert.ok(M.coastWadeDepth(world,p.x,p.z)<M.COAST_WADING_DEPTH);
      if(i>0)assert.equal(M.collidesAt(world,p.x,p.z,10),false);
    });
    const restore=batch.instanceMatrix.array.slice(0,16);
    set[0].mesh.visible=false;batch.getMatrixAt(0,matrix);assert.equal(matrix.elements[0],0);
    batch.getMatrixAt(1,matrix);assert.notEqual(matrix.elements[0],0);
    set[0].mesh.visible=true;assert.deepEqual(batch.instanceMatrix.array.slice(0,16),restore);
  }
});

test('people sit on actual supports around the fire and the trail remains open',()=>{
  const camp=layout.camp,ring=scene.getObjectByName('beach:fire-ring');
  assert.equal(ring.position.y,terr.surfaceY(camp.x,camp.z));
  assert.equal(M.collidesAt(world,camp.x,camp.z,1),true);
  assert.equal(M.collidesAt(world,camp.x-146,camp.z,22),false);
  assert.equal(props.seats.filter(s=>s.occupied).length,2);
  for(const [i,s] of props.seats.entries()){
    const stool=scene.getObjectByName('beach:split-log-seat-'+i);
    assert.equal(stool.position.y+18,s.y);assert.ok(M.collidesAt(world,s.x,s.z,5));
  }
  const actor={x:camp.x+105,z:camp.z+65},from={...actor};
  sitAtFire(T,actor,camp,props.seats);
  const seat=actor.coastFireSeat.seat;assert.equal(seat.occupied,false);
  const holder=new T.Group(),root=new T.Group(),body=new T.Mesh(new T.SphereGeometry(8,10,8));root.add(body);holder.add(root);
  actor.coastFireSeat.pose({holder,root,bones:{body},locomotion:'waddle'},0,true);
  holder.updateMatrixWorld(true);
  assert.ok(Math.abs(new T.Box3().setFromObject(root,true).min.y-seat.y)<.01);
  assert.equal(holder.position.x,seat.x);assert.equal(-holder.position.z,seat.z);
  delete actor.coastFireSeat;assert.deepEqual(actor,from);
  const neighbour=scene.getObjectByName('beach:hearth-neighbour-1');
  props.update(4,actor,{weather:'rain',time:'day'},{wind:1});
  assert.equal(scene.getObjectByName('beach:flame').visible,false);assert.equal(neighbour.visible,false);
  props.update(9,actor,{weather:'sunny',time:'evening'},{wind:1});
  assert.equal(scene.getObjectByName('beach:flame').visible,true);assert.equal(neighbour.visible,true);
});
