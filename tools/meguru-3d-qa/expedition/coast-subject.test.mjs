import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {subjectLightField, walkingPawContacts} from '../../../art/coast/subject-light.mjs';

test('the same opening transitions the subject from open sky to the physical pendant',()=>{
  const field=subjectLightField(T),shader={vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <lights_fragment_end>',uniforms:{}};
  field.material.onBeforeCompile(shader);
  const room={x:0,z:0,width:180,depth:220,doorX:0,eaveHeight:180,fixtures:[{x:20,z:55}],use:'home'};
  const sun=new T.DirectionalLight();sun.position.set(1,2,3);
  const sample=(z,time)=>{field.update([room],{x:0,z},{time},{cover:0},sun);return shader.uniforms.coastExposure.value.clone()};
  assert.equal(sample(-130,'day').x,0);
  const threshold=sample(-110,'day');assert.ok(threshold.x>0 && threshold.x<1);
  const interior=sample(28,'day');assert.equal(interior.x,1);assert.ok(threshold.y>interior.y);
  const night=sample(28,'night');assert.ok(night.z>interior.z && night.y<interior.y);
  assert.deepEqual(shader.uniforms.coastLamp.value.toArray(),[16,119,-73]);field.material.dispose();
});

test('paw contacts track the animated feet on a slope, on a deck, and when lifted',()=>{
  const inst={holder:new T.Group(),bones:{},scale:1}, contact=walkingPawContacts(T);
  for(const [id,x,z] of [['legFL',-7,9],['legFR',7,9],['legBL',-7,-9],['legBR',7,-9]]){
    const bone=new T.Group();bone.position.set(x,4,z);const mesh=new T.Mesh(new T.BoxGeometry(6,8,8));bone.add(mesh);inst.holder.add(bone);inst.bones[id]=bone;
  }
  const sh=new T.InstancedMesh(new T.CircleGeometry(1,8),new T.MeshBasicMaterial(),16);sh.count=0;
  const actor={x:0,z:0},terr={walkY:(x,z)=>x*.18-z*.13};contact(inst,actor,terr,0,sh);assert.equal(sh.count,4);
  const matrix=new T.Matrix4();sh.getMatrixAt(0,matrix);const [x,y,z]=new T.Vector3().setFromMatrixPosition(matrix).toArray();
  assert.ok(Math.abs(y-.12-terr.walkY(x,-z))<.001);
  inst.bones.legFL.position.y+=80;sh.count=0;contact(inst,actor,terr,0,sh);assert.equal(sh.count,3);
  actor.deckHeight=17;inst.holder.position.y=17;sh.count=0;contact(inst,actor,terr,17,sh);sh.getMatrixAt(0,matrix);assert.ok(Math.abs(matrix.elements[13]-17.12)<.001);
  actor.coastFoot={wet:true};sh.count=0;contact(inst,actor,terr,17,sh);assert.equal(sh.count,0);
});
