import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import { getTemplate, instantiate } from '../../../character-3d/runtime.mjs';
import { animate } from '../../../character-3d/animate.mjs';
import { markCoastGestureDrawn, presentedCoastGestureAge, startCoastGesture, sampleCoastGesture, applyCoastGesture, applyCoastSpriteGesture, coastGestureExpression } from '../../../art/coast/action-pose.mjs';

const actor=(kind)=>({coastGesture:{kind,began:100,heading:.9}});
const sample=(kind,ms)=>sampleCoastGesture(actor(kind),100+ms);
const idle={dt:0,animLv:0,moving:false};
const minY=bone=>new THREE.Box3().setFromObject(bone,true).min.y;

test('picking up reaches the object first, eating opens and closes the existing mouth, and cast and hook have opposite beats',()=>{
  const player={x:3,z:4,heading:0};
  startCoastGesture(player,'pickup',1);
  assert.deepEqual([player.x,player.z,player.heading],[3,4,0]);
  assert.equal(player.coastGesture.heading,1);
  assert.equal(sample('pickup',380).bow,1);
  assert.equal(sample('pickup',940),null);
  assert.equal(sample('aim',20000).reach,.75);
  assert.ok(sample('cast',155).pull>.9);
  assert.ok(sample('cast',345).bow>.7);
  assert.ok(sample('hook',115).pull>.9);
  assert.ok(sample('reel',145).pull>sample('give',180).pull);
  assert.ok(sample('land',225).pull>.9);
  const face=(ms)=>{const info={};coastGestureExpression(info,sample('eat',ms));return info;};
  assert.equal(face(390).emotion,'positive');
  assert.equal(face(530).emotion,'normal');
  assert.equal(face(675).emotion,'positive');
  assert.equal(face(390).reactOnChange,false);
});

test('a real four-legged rig lowers its face to the find and returns to its own resting gait',()=>{
  const dog=instantiate(getTemplate('dog',3));
  animate(dog,idle);
  dog.holder.updateMatrixWorld(true);
  const headY=minY(dog.bones.head);
  applyCoastGesture(dog,sample('pickup',380));
  dog.holder.updateMatrixWorld(true);
  assert.ok(headY-minY(dog.bones.head)>dog.tpl.size.y*.18);
  assert.ok(minY(dog.root)>-.025*dog.tpl.size.y);
  const other=instantiate(dog.tpl);
  animate(other,idle);
  other.holder.updateMatrixWorld(true);
  assert.equal(minY(other.bones.head),headY);
  animate(dog,idle);
  dog.holder.rotation.set(0,0,0); // The normal presenter copies its smoothed yaw every frame.
  dog.holder.updateMatrixWorld(true);
  assert.equal(minY(dog.bones.head),headY);
});

test('movement reduction, a seated bite, single-piece bodies and the original-art fallback share the action lifetime',()=>{
  const reduced=sampleCoastGesture(actor('reel'),245,true);
  assert.equal(reduced.twist,0);
  assert.equal(reduced.pull,0);
  const bench={...actor('eat'),coastBedRest:{kind:'bench'}};
  assert.ok(sampleCoastGesture(bench,490));
  assert.equal(sampleCoastGesture({...bench,coastBedRest:{kind:'bed'}},490),null);
  const star=instantiate(getTemplate('star',3));
  animate(star,idle);
  const y=star.bones.body.scale.y;
  applyCoastGesture(star,sample('eat',390),true);
  assert.ok(star.bones.body.scale.y<y);
  assert.equal(star.holder.rotation.y,0);
  const sprite=new THREE.Object3D();
  applyCoastSpriteGesture(sprite,sample('pickup',380),'left');
  assert.ok(sprite.rotation.z<0 && sprite.scale.y<1);
});

test('a larva at its sand pit and a beetle with long mandibles gather above the original resting surface',()=>{
  for (const [id,stage] of [['antlion',3],['stagbeetle',8],['dog',4]]) {
    const inst=instantiate(getTemplate(id,stage));
    inst.holder.scale.setScalar(92);
    inst.holder.position.y=34;
    animate(inst,idle);
    inst.holder.updateMatrixWorld(true);
    const before=Math.min(34,minY(inst.root));
    applyCoastGesture(inst,sample('pickup',380));
    inst.holder.updateMatrixWorld(true);
    assert.ok(minY(inst.root)>=before-.0001,id);
    assert.ok(inst.holder.position.y-34<inst.tpl.size.y*92*.12,id);
  }
});

test('holding the line preserves grip and heading after every stroke, without surveying feet again',()=>{
  for (const kind of ['cast','hook','reel','give']) {
    const waiting=sample(kind,12000), stroke=sample(kind,0);
    assert.equal(waiting.kind,'aim');
    assert.equal(stroke.weight,1);
    assert.equal(waiting.heading,stroke.heading);
    assert.equal(waiting.weight,1);
    assert.equal(waiting.reach,sample('aim',12000).reach);
  }
  const inst=instantiate(getTemplate('dog',3)), player=actor('cast');
  animate(inst,idle);
  applyCoastGesture(inst,sampleCoastGesture(player,12000));
  const expected=inst.holder.position.y;
  // A soup, bed or canceled cast cannot reuse a stale held pose.
  inst.root.updateWorldMatrix=()=>{throw Error('unnecessary geometry survey while waiting');};
  inst.holder.position.y=0;
  applyCoastGesture(inst,sampleCoastGesture(player,13000));
  assert.equal(inst.holder.position.y,expected);
  delete player.coastGesture;
  assert.equal(sampleCoastGesture(player,14000),null);
});

test('a 1.6 second first frame must show contact before returning; state is never acknowledged without a submitted frame',()=>{
  for(const [kind,contact,back] of [['pickup',380,720],['eat',390,810]]) {
    const player={};
    startCoastGesture(player,kind);
    const g=player.coastGesture, t=g.began;
    assert.equal(presentedCoastGestureAge(g,t+1611),-1);
    assert.equal(sampleCoastGesture(player,t+1611).age,contact);
    const delayed=sampleCoastGesture(player,t+2100);
    assert.equal(delayed.age,contact);
    markCoastGestureDrawn(delayed);
    assert.equal(presentedCoastGestureAge(g,t+2100),contact);
    const returning=sampleCoastGesture(player,t+3010);
    assert.equal(returning.age,back);
    markCoastGestureDrawn(returning);
    assert.equal(sampleCoastGesture(player,t+3350),null);
    startCoastGesture(player,kind);
    const old=player.coastGesture;
    assert.equal(sampleCoastGesture(player,old.began+10000),null);
    assert.equal(presentedCoastGestureAge(old,old.began+10000),Infinity);
    startCoastGesture(player,'aim');
    assert.equal(sampleCoastGesture(player,player.coastGesture.began+1000).kind,'aim');
  }
});

test('a freely rendering player follows the original input clock',()=>{
  for(const [kind,length] of [['pickup',940],['eat',1540]]) {
    const player={};
    startCoastGesture(player,kind);
    const g=player.coastGesture;
    for(let age=0;age<length;age+=16) {
      const pose=sampleCoastGesture(player,g.began+age);
      assert.ok(Math.abs(pose.age-age)<1e-7);
      markCoastGestureDrawn(pose);
    }
    assert.equal(sampleCoastGesture(player,g.began+length+1),null);
  }
});

test('returning from a hidden view abandons the old bite and a new tap is still visible',()=>{
  const oldDocument=globalThis.document, doc=new EventTarget(), player={};
  try {
    globalThis.document=doc;
    startCoastGesture(player,'eat');
    const first=player.coastGesture;
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(sampleCoastGesture(player,first.began+1200),null);
    assert.equal(presentedCoastGestureAge(first,first.began+1200),Infinity);
    startCoastGesture(player,'eat');
    assert.equal(sampleCoastGesture(player,player.coastGesture.began+390).age,390);
  } finally {
    if(oldDocument)globalThis.document=oldDocument;
    else delete globalThis.document;
  }
});
