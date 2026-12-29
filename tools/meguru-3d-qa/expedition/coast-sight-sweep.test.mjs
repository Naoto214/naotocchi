import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {buildRayGrid,RAY_CELL} from '../../../meguru-3d.mjs';
import {coastalCameraSweep} from '../../../art/coast/camera-sweep.mjs';
import {beachDoorBearing} from '../../../art/coast/beach-activities.mjs';

test('a shoulder can see into the adjacent cell even when the centre ray stays in its own cell',()=>{
  const it={x:179,y:90,z:210,sx:6,sy:60,sz:7,ry:.2};
  const grid=buildRayGrid({post:[it]});
  const sweep=coastalCameraSweep(T,grid,RAY_CELL);
  const start=new T.Vector3(149,90,0),end=new T.Vector3(149,90,400);
  assert.deepEqual(sweep.along(start,end,36),[['post',0]]);
  const ray=new T.Ray(start,new T.Vector3(0,0,1)),box=new T.BoxGeometry();
  assert.equal(sweep.intersects(it,box,ray,400,0),false);
  assert.equal(sweep.intersects(it,box,ray,400,36),true);
  assert.equal(sweep.intersects(it,box,ray,50,36),false);
  it.x=149;
  assert.equal(sweep.intersects(it,box,ray,400,0),true);
});

test('broad-phase preserves every exact transformed hit from the three original rays',()=>{
  const grid=new Map(),sweep=coastalCameraSweep(T,grid,RAY_CELL);
  const geo=new T.IcosahedronGeometry(1,1);
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
  let hits=0,misses=0;
  for(let k=0;k<48;k++){
    const it={x:k%8*32-110,y:83,z:120+k%9*31,sx:24,sy:57,sz:12,rx:k*.11,ry:k*.31,rz:k*.08};
    m.position.set(it.x,it.y,it.z);m.scale.set(it.sx,it.sy,it.sz);m.rotation.set(it.rx,it.ry,it.rz);m.updateMatrixWorld();
    for(let n=0;n<17;n++){
      const origin=new T.Vector3(0,82,0),direction=new T.Vector3(Math.sin(n*.06-.5),0,Math.cos(n*.06-.5));
      const ray=new T.Ray(origin,direction),length=360;
      const possible=sweep.intersects(it,geo,ray,length,34);
      const across=new T.Vector3(direction.z,0,-direction.x);
      const hit=[-34,0,34].some(offset=>new T.Raycaster(origin.clone().addScaledVector(across,offset),direction,0,length).intersectObject(m).length);
      if(hit){hits++;assert.equal(possible,true);}else if(!possible)misses++;
    }
  }
  assert.ok(hits>200 && misses>100);
});

test('dining directions keep the rear and side wall outside the path and preserve an exit from another house',()=>{
  const hall={label:'海の家',x:0,z:0,depth:290,width:320,doorX:54,opening:96};
  const cottage={...hall,label:'浜辺の家',x:620,doorX:674};
  const rooms=[hall,cottage],point=(x,z,goal=hall)=>beachDoorBearing(rooms,goal,{x,z},22);
  assert.equal(point(-2,200).label,'海の家の横へ');
  assert.equal(point(-210,10).label,'海の家の表へ');
  assert.equal(point(54,-195).label,'海の家の戸口');
  assert.equal(point(54,-195).z,-93);
  assert.equal(point(54,-115),null);
  assert.equal(point(620,15).label,'浜辺の家の出口');
  assert.equal(point(620,-240,undefined)?.label,'海の家の戸口');
  assert.equal(beachDoorBearing(rooms,null,{x:0,z:-280},22),null);
});
