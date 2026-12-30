import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {coastalRoomEye,coastalRoomSight} from '../../../meguru-3d.mjs';
import {addVillage} from '../../../art/coast/village.mjs';
import harness from '../../../tests/helpers/runtime-harness.cjs';

function coastalWorld(){
  const h=harness.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod;
  return M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
}

test('all six occupied ground floors have a continuously backed ceiling, clear door and physically usable indoor orbit',()=>{
  const world=coastalWorld(),scene=new T.Scene(),up=new T.Vector3(0,1,0);
  class TextureLoader {load(){return new T.Texture();}}
  const terrain=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshLambertMaterial());
  terrain.name='terrain';scene.add(terrain);
  const update=addVillage({...T,TextureLoader},scene,world,{}, {surfaceY:()=>0},value=>value);
  scene.updateMatrixWorld();
  const fns=world.harbour.facilities;
  assert.equal(fns.length,6);
  const ray=new T.Raycaster();
  for(const f of fns){
    const bounds=coastalRoomSight(f),interior={...f,sight:bounds};
    const lining=scene.getObjectByName('coast:inside-'+f.spot);
    const roof=scene.getObjectByName('coast:roof-'+f.spot);
    assert.equal(lining.material.transparent,false);
    const front=f.z-f.depth/2;
    for(const [px,pz] of [[0,0],[-.3,.24],[.3,-.22],[-.36,-.32],[.36,.34]]){
      const player={x:f.x+f.width*px,z:f.z+f.depth*pz};
      for(const pitch of [-1.1,-.06,.42,1.28]){
        for(let n=0;n<16;n++){
          for(const shoulder of [false,true]){
            const pose=coastalRoomEye(interior,player,n*Math.PI/8,pitch,{},shoulder);
            const localEye=new T.Vector3(pose.x-f.x,pose.y,pose.z+f.z);
            const pivot=new T.Vector3(player.x-f.x,137,f.z-player.z);
            if(!bounds.some(box=>box.containsPoint(pivot)))
              assert.ok(!bounds.some(box=>box.containsPoint(localEye)),'camera entered furniture '+f.spot);
            assert.equal(pose.blend,1);
            assert.ok(pose.y+pose.near < f.eaveHeight-12);
            assert.ok(Math.abs(pose.x-f.x)<=f.width/2-8);
            const eyeZ=-pose.z;
            assert.ok(eyeZ<f.z+f.depth/2);
            if(eyeZ<front){
              const t=(player.z-front)/(player.z-eyeZ);
              const across=player.x+(pose.x-player.x)*t;
              assert.ok(Math.abs(across-f.doorX)<f.opening/2-12);
              assert.ok(pose.y+pose.near<161);
            }else{
              ray.set(new T.Vector3(pose.x,pose.y,pose.z),up);
              assert.ok(ray.intersectObject(lining).some(hit=> hit.point.y<=f.eaveHeight+2),
                'ceiling closure '+f.spot+' yaw '+n+' pitch '+pitch);
            }
          }
        }
      }
      update({},0,{time:'evening'},player);
      assert.equal(roof.visible,true);assert.equal(lining.visible,true);
    }
    assert.equal(coastalRoomEye(f,{x:f.doorX,z:front-100},0,0),null);
    const approach=coastalRoomEye(f,{x:f.doorX,z:front-47},0,0);
    assert.ok(approach.blend>.44 && approach.blend<.53);
    // Doorway has no wall or fitting at animal eye height.
    ray.set(new T.Vector3(f.doorX,111,-front+22),new T.Vector3(0,0,-1));
    assert.ok(ray.intersectObject(lining).every(hit=>hit.distance>65));
  }
});

test('rotated open-sided auction shed retains the roof, eye below beams and a navigable central aisle',()=>{
  const rotation=-.83,cs=Math.cos(rotation),sn=Math.sin(rotation);
  const room={x:712,z:5482,floorY:16,width:300,depth:171,eaveHeight:179,cos:cs,sin:sn};
  for(const lx of [-62,0,72])for(const lz of [-44,0,40]){
    const player={x:room.x+cs*lx+sn*lz,z:room.z+sn*lx-cs*lz};
    for(let a=0;a<24;a++)for(const shoulders of [false,true]){
      const eye=coastalRoomEye(room,player,a*Math.PI/12,a*Math.PI/24-1.1,{},shoulders);
      assert.ok(eye.y+eye.near < room.floorY+room.eaveHeight-10);
      const dx=eye.x-room.x,dz=eye.z+room.z;
      assert.ok(Math.abs(dx*cs-dz*sn)<=room.width/2-12);
      assert.ok(Math.abs(dx*sn+dz*cs)<=room.depth/2-12);
    }
  }
});

test('a wall immediately behind the animal leaves a view past its shoulder',()=>{
  const room={x:0,z:0,width:330,depth:295,eaveHeight:208,doorX:67,opening:102};
  const actor={x:0,z:room.depth/2-45};
  const original=coastalRoomEye(room,actor,Math.PI,0);
  const eye=coastalRoomEye(room,actor,Math.PI,0,{},true);
  assert.ok(Math.abs(eye.x-actor.x)>30);
  assert.ok(eye.focal<original.focal);
  assert.ok(-eye.z<room.depth/2);
  assert.equal(eye.y,original.y);
});

test('the tall portrait market camera intersects the pitched slate above the old flat eave',()=>{
  class Loader {load(){return new T.Texture();}}
  const world=coastalWorld(),scene=new T.Scene();
  world.harbour.artStudy.coastLiving=true;
  addVillage({...T,TextureLoader:Loader},scene,world,{}, {surfaceY:()=>0},value=>value);
  scene.updateMatrixWorld();
  const pavilion=scene.getObjectByName('coast:fish-auction-shed');
  const hull=pavilion.userData.roofSight;
  assert.ok(hull?.length);
  // The gated lane was reached using a single continuous touchscreen walk.
  // Portrait gives the outdoor camera a higher boom than a square viewport.
  const actor=new T.Vector3(1202.15,75,-4827.03),eye=new T.Vector3(890,306,-5095);
  const ray=new T.Ray(actor,eye.clone().sub(actor).normalize()).applyMatrix4(
    pavilion.matrixWorld.clone().invert());
  const hit=new T.Vector3(),depths=[];
  for(const triangle of hull){
    if(ray.intersectTriangle(...triangle,false,hit))depths.push(hit.clone().applyMatrix4(pavilion.matrixWorld).distanceTo(eye));
  }
  assert.ok(depths.some(depth=>depth>185&&depth<260));
  // The shelter stays open at animal height and is not a solid box.
  const aisle=new T.Ray(new T.Vector3(35,86,220),new T.Vector3(0,0,-1));
  assert.ok(!hull.some(triangle=>aisle.intersectTriangle(...triangle,false,hit)));
});
