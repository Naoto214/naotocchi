import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {capeSightDistance} from '../../../art/coast/rock-sight.mjs';

test('the camera respects both sides of the nearest rock face and the opening between the walls',()=>{
  const faces=[];
  function wall(depth,left,right){
    faces.push(left,0,depth, right,0,depth, right,30,depth, left,0,depth, right,30,depth, left,30,depth);
  }
  // Put the farther wall first, in a different batch from the near face.
  for(let i=0;i<16;i++)wall(30+i,-20,-5);
  wall(14,-20,-5);
  wall(14,5,20);
  const distance=capeSightDistance(THREE,new THREE.Float32BufferAttribute(faces,3));
  const ray=new THREE.Ray(new THREE.Vector3(-9,12,0),new THREE.Vector3(0,0,1));
  assert.equal(distance(ray,80),14);
  assert.equal(distance(ray,12),12);
  assert.equal(distance(ray,80),14);
  ray.origin.x=0;
  assert.equal(distance(ray,80),80);
  ray.origin.set(8,12,22);ray.direction.z=-1;
  assert.equal(distance(ray,80),8);
  ray.origin.y=31;
  assert.equal(distance(ray,80),80);
});
