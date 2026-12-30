import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import harness from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {installIslandFringe,islandDirections} from '../../../art/coast/island-fringe.mjs';

test('the tidal habitat shares the existing island berth and roofs, retires with the shore and leaves all movement fixtures intact',()=>{
  const T={...THREE,TextureLoader:class {load(){return new THREE.Texture();}}};
  const h=harness.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,registry:M.buildRegistry(),regionId:'jungle'}),world=sim.world;
  const {objects}=M.worldObjects3d(world),terrain=terrainGrid(world,M,objects);
  const room=world.harbour.facilities[0];
  const scene=new T.Scene(),roof=new T.Group(),cameraBoxes=[],owned=[];
  scene.add(roof);
  const before=JSON.stringify([world.harbour.landing,room.walls,room.fixtures,world.segments.map(s=>[s.a.id,s.b.id,s.half]),world.obstacles.length]);
  const visit=installIslandFringe(T,scene,world,terrain,objects,o=>{owned.push(o);return o;},[{f:room,roof,cameraBoxes}]);
  assert.equal(scene.getObjectByName('island-fringe:palm-thatch').parent,roof);
  assert.ok(cameraBoxes.length>=1);
  assert.equal(JSON.stringify([world.harbour.landing,room.walls,room.fixtures,world.segments.map(s=>[s.a.id,s.b.id,s.half]),world.obstacles.length]),before);
  const ramp=world.harbour.dock,run=ramp.land-ramp.ramp;
  const boards=scene.getObjectByName('island-fringe:tidal-rock-and-burrows').geometry.attributes.position;
  for(const side of [-1,1]){
    const covered=new Set();
    for(let i=0;i<boards.count;i++){
      const x=boards.getX(i),z=-boards.getZ(i),y=boards.getY(i);
      if(x<=ramp.ramp || x>=ramp.land || Math.abs(z-ramp.z-ramp.halfWidth*side)>1)continue;
      if(Math.abs(y-ramp.height*(ramp.land-x)/run-1.15)<.03)
        covered.add(Math.floor((x-ramp.ramp)/run*Math.ceil(run/18)));
    }
    assert.equal(covered.size,Math.ceil(run/18),'every board reaches both sides of the collision ramp');
  }
  const palm=objects.find(o=>o.type==='palm' && o.x===-512 && o.z===260);
  assert.ok(palm?.collision && palm.collision.hw>0 && palm.collision.hw<20);
  const root=world.obstacles.find(o=>o.pi===palm.pi);
  assert.equal(root.x,palm.x);assert.equal(root.z,palm.z);
  assert.equal(world.props.some(p=>p.emoji==='🌴' && Math.abs(p.x+225.75547)<.01 && Math.abs(p.z-463.95611)<.01),false);
  const posts=islandDirections(world);
  assert.deepEqual(posts.map(p=>p.id),['islandBeach','clearing']);
  assert.deepEqual(posts.flatMap(p=>p.signs.map(s=>s.target)),['quay','clearing','ruins','vines1']);
  assert.equal(new Set(posts.flatMap(p=>p.signs.map(s=>s.label))).size,4);
  for(const p of posts){
    const fork=world.spots.find(s=>s.id===p.id);
    assert.ok(world.obstacles.some(o=>o.kind==='post'&&o.x===p.x&&o.z===p.z&&o.hw===6));
    for(const {a,b} of world.segments){
      const dx=b.x-a.x,dz=b.z-a.z;
      const along=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(p.x-a.x-dx*along,p.z-a.z-dz*along)>80,'the pole stays out of all walking lines');
    }
    for(const direction of p.signs){
      const dest=world.spots.find(s=>s.id===direction.target);
      const dx=dest.x-fork.x,dz=dest.z-fork.z;
      assert.ok((dx*direction.ux+dz*direction.uz)/Math.hypot(dx,dz)>.999,'timber finger points down the real trail');
    }
  }
  for(const fixture of [root,...posts]){
    sim.setPlayer(fixture.x,fixture.z-72);sim.setCameraMotion(false);sim.camera.yaw=0;
    for(let i=0;i<75;i++)sim.step(.02,{x:0,y:-1},true);
    const separation=fixture.z-sim.player.z;
    assert.ok(separation>=28 && separation<39,'walking straight into the visible base stops on its approach side');
    assert.equal(sim.player.x,fixture.x);
  }
  const crabs=scene.getObjectByName('island-fringe:fiddler-crabs');
  const z=855,home={x:M.shoreX(world,z)+52+2*9,z},safe={x:home.x+175,z};
  const env={time:'day',season:'summer',weather:'sunny'};
  function spend(player,start,frames){
    for(let n=0;n<frames;n++)visit(player,env,{wind:.6},start+n*.05);
  }
  spend(safe,0,120);assert.equal(crabs.count,6);
  spend(home,6,80);assert.ok(crabs.count<6,'a near visitor sends its occupant into its opening');
  spend(safe,10,180);assert.equal(crabs.count,6);
  env.time='night';spend(safe,19,80);assert.equal(crabs.count,0);
  env.time='day';spend(safe,23,140);
  const camera=new T.PerspectiveCamera(50,1,20,5000);camera.position.set(-1230,134,-703);camera.lookAt(0,115,-820);camera.updateMatrixWorld();
  scene.onBeforeRender(null,scene,camera);
  const sprays=scene.children.filter(q=>/^island-fringe:(broad-leaves|ferns|flower-spikes|screw-pines)/.test(q.name));
  const visible=sprays.reduce((n,m)=>n+m.count,0),capacity=sprays.reduce((n,m)=>n+m.instanceMatrix.count,0)/2;
  assert.ok(visible>0 && visible<capacity,'only the visible nearby or distant variant of each plant reaches the GPU');
  for(const object of scene.children.filter(o=>o.isMesh&&o.name.startsWith('island-fringe:'))){
    assert.equal(object.material.transparent,false);assert.equal(object.material.depthWrite,true);
  }
  const disposed=new Set();
  for(const asset of owned)asset.addEventListener?.('dispose',()=>disposed.add(asset));
  for(const asset of owned)asset.dispose?.();
  assert.ok(owned.filter(o=>o.isBufferGeometry||o.isTexture||o.isMaterial).every(o=>disposed.has(o)));
});
