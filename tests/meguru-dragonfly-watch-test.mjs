import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from '../vendor/three-0.170.0/three.module.min.js';
import {makeFlightWatch} from '../art/coast/reedbed-watch.mjs';

test('a sighting uses the visible insect in the translated wetland chart',()=>{
  const chart=new T.Group();
  chart.position.set(4100,0,-3350);
  const bodies=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2);
  chart.add(bodies);
  function fly(index,x,z){
    bodies.setMatrixAt(index,new T.Matrix4().makeTranslation(x,14,-z));
    bodies.instanceMatrix.needsUpdate=true;
  }
  chart.updateMatrixWorld(true);
  const player={x:4230,z:4980}, camera=new T.PerspectiveCamera(45,1,10,2000);
  camera.position.set(4350,90,-4980);
  function face(x,z){
    camera.lookAt(x,14,-z);
    camera.updateMatrixWorld();
  }
  face(4100,4980);
  const watch=makeFlightWatch(T,{bodies,camera});
  assert.equal(watch(player),false,'identity matrices before first flight');
  fly(0,100,860);fly(1,22,1630);
  assert.equal(watch(player),true,'near the actual cove insect');
  assert.equal(watch({x:4100,z:4750}),false,'the empty bank between the two patrols');
  assert.equal(watch({x:900,z:5290}),false,'mainland market');
  face(5600,4980);
  assert.equal(watch(player),false,'behind the camera');
  face(4100,4980);chart.visible=false;
  assert.equal(watch(player),false,'inland group culled');
  chart.visible=true;bodies.visible=false;
  assert.equal(watch(player),false,'night, rain or winter hides the flock');
  bodies.visible=true;fly(1,-90,1610);
  assert.equal(watch(player),false,'an insect that just flew out of reach');
});
