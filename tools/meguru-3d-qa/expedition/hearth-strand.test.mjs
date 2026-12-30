import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {lifeLayout,addBeachProps} from '../../../art/coast/beach-props.mjs';
import {sitAtFire,campCompany} from '../../../art/coast/beach-hearth.mjs';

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
      // Turned valves rest on their lip. Measure the mesh against the ground
      // under its own vertices rather than comparing its pivot to the sand.
      const vertex=new T.Vector3(),positions=batch.geometry.getAttribute('position');
      let lowest=Infinity;
      for(let j=0;j<positions.count;j++){
        vertex.fromBufferAttribute(positions,j).applyMatrix4(matrix);
        lowest=Math.min(lowest,vertex.y-terr.surfaceY(vertex.x,-vertex.z));
      }
      assert.ok(lowest>=-1.1 && lowest<=.45,p.spot+' ground clearance '+lowest);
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

test('receiving the fish is separated from turning it; the centre remains pierced by the spit on either face',async()=>{
  const {worktopCatch}=await import('../../../art/coast/fish-counter.mjs');
  const elements=new Map();
  const fakeBatch=name=>({
    quad(){},rod(){},tri(){},finish(){
      const m=new T.Mesh(new T.BoxGeometry(33,6,9));
      elements.set(name,m);return m;
    }
  });
  const k=worktopCatch(T,new T.Scene(),v=>v,fakeBatch);
  k.place('grill','kisu',12,51,20);
  const m=elements.get('worktop-kisu'),centre=6*.55*.65;
  const before=new T.Vector3(0,centre,0);
  assert.ok(m.localToWorld(before).distanceTo(new T.Vector3(12,51,-20))<1e-5);
  k.turn();await new Promise(resolve=>setTimeout(resolve,650));k.update();
  assert.ok(m.rotation.x>Math.PI);
  const after=new T.Vector3(0,centre,0);assert.ok(m.localToWorld(after).distanceTo(new T.Vector3(12,51,-20))<1e-5);
  k.serve();k.clear();assert.equal(m.visible,false);
});


test('two existing companions share the circle on separate mats; absent or distant visitors keep walking',()=>{
  const camp=layout.camp,player={x:camp.x+22,z:camp.z+118};
  sitAtFire(T,player,camp,props.seats);
  const group=campCompany(T,camp,props.mats);
  const near={x:camp.x-69,z:camp.z+98},second={x:camp.x-146,z:camp.z-6},far={x:camp.x+600,z:camp.z+20};
  group.update(player,[near,far]);assert.ok(near.coastFireSeat);assert.equal(far.coastFireSeat,undefined);
  group.update(player,[near,second]);assert.notEqual(near.coastFireSeat.seat,second.coastFireSeat.seat);
  assert.ok(props.mats.includes(near.coastFireSeat.seat));assert.ok(props.mats.includes(second.coastFireSeat.seat));
  group.update(player,[second]);assert.equal(near.coastFireSeat,undefined);
  delete player.coastFireSeat;group.update(player,[second]);assert.equal(second.coastFireSeat,undefined);
});

test('the window meal appears on the physical table and clears without moving the table or stool',()=>{
  assert.equal(scene.getObjectByName('beach:window-table').position.x,layout.supper.table.x);
  assert.equal(props.supper.seat.x,layout.supper.seat.x);
  assert.ok(M.collidesAt(world,layout.supper.table.x,layout.supper.table.z,3));
  assert.ok(M.collidesAt(world,layout.supper.seat.x,layout.supper.seat.z,3));
  for(const dish of ['broth','rice','grill']){
    props.supper.serve(dish);
    const visible=scene.children.filter(node=>node.name.startsWith('beach:window-meal-') && node.visible);
    assert.deepEqual(visible.map(node=>node.name),['beach:window-meal-'+dish]);
    assert.equal(visible[0].position.z,-layout.supper.table.z);
    props.supper.finish();assert.equal(props.supper.served,false);
    assert.ok(scene.getObjectByName('beach:window-cleared-tray').visible);
    props.supper.clear();assert.equal(scene.getObjectByName('beach:window-cleared-tray').visible,false);
  }
});
test('eight beach finds share three instanced batches and the removed item leaves its neighbours intact',()=>{
  assert.equal(props.debris.length,8);
  assert.equal(layout.cleanup.x-M.shoreX(world,layout.cleanup.z),110);
  const crates=scene.getObjectByName('beach:cleanup-crates'),site=layout.cleanup;
  assert.equal(crates.position.x,site.x);assert.equal(crates.rotation.y,site.yaw);
  assert.ok(M.collidesAt(world,site.x,site.z,2));
  const batches=scene.children.filter(o=>o.name.startsWith('beach:strand-debris-'));
  assert.equal(batches.length,3);
  for(const find of layout.beach){
    const accessible=[0,1,2,3,4,5,6,7].some(i=>{
      const a=i*Math.PI/4;
      sim.setPlayer(find.x+25*Math.sin(a),find.z+25*Math.cos(a));
      const distance=Math.hypot(sim.player.x-find.x,sim.player.z-find.z);
      return distance<69 && !layout.shells.some(s=>Math.hypot(sim.player.x-s.x,sim.player.z-s.z)<=distance);
    });
    assert.ok(accessible,find.spot+' must be within reach from a walkable side');
  }
  const footprint=new T.Matrix4(),vertex=new T.Vector3();
  for(const group of batches){
    const points=group.geometry.getAttribute('position');
    for(let i=0;i<group.count;i++){
      group.getMatrixAt(i,footprint);
      let lowest=Infinity;
      for(let k=0;k<points.count;k++){
        vertex.fromBufferAttribute(points,k).applyMatrix4(footprint);
        lowest=Math.min(lowest,vertex.y-terr.surfaceY(vertex.x,-vertex.z));
      }
      assert.ok(lowest>=-1 && lowest<=0,group.name+' clearance '+lowest);
    }
  }
  const p=props.debris.find(p=>p.spot==='strand-can'),batch=scene.getObjectByName('beach:strand-debris-can');
  const matrix=new T.Matrix4(),read=i=>{batch.getMatrixAt(i,matrix);return matrix.elements.slice();};
  const old=read(0),untouched=read(1);
  p.mesh.visible=false;assert.equal(read(0)[0],0);assert.deepEqual(read(1),untouched);
  p.mesh.visible=true;assert.deepEqual(read(0),old);
});


test('the open bowls expose the radish, carrot and nori to a diner looking down at the actual serving',()=>{
  const ray=new T.Raycaster(),up=new T.Vector3(),down=new T.Vector3(0,-1,0),sample=new T.Color();
  for(const [recipe,x,z,ingredient] of [['broth',1,3.6,'e4cf9e'],['broth',1.2,-3.1,'cf8a56'],['rice',-4,-.8,'50675b']]){
    props.supper.serve(recipe,recipe==='broth'?'mebaru':'saba');
    const meal=scene.getObjectByName('beach:window-meal-'+recipe);
    meal.updateMatrixWorld();up.set(x,86,z).applyMatrix4(meal.matrixWorld);ray.set(up,down);
    const [face]=ray.intersectObject(meal,false);
    assert.ok(face,recipe+' is on the table');
    sample.fromBufferAttribute(meal.geometry.attributes.color,face.face.a);
    assert.equal(sample.getHexString(),ingredient,recipe+' ingredients are visible above the liquid and rim');
  }
  props.supper.clear();
});
