import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import { addHinterland } from '../../../art/coast/hinterland.mjs';

test('the return ferry can reuse nine immutable prototype arrays with independently disposable GPU attributes', () => {
  const world={hinterland:{farm:{x:4000,z:5000}},props:[]};
  const ground={x0:0,z0:0,nx:12,nz:12,cell:30,sample:()=>0,surfaceY:()=>0,segD:()=>100};
  function visit(){
    const owned=[];
    addHinterland(T,new T.Scene(),world,ground,v=>{owned.push(v);return v;},[]);
    return owned;
  }
  const first=visit();
  for(const resource of first)resource.dispose?.();
  const back=visit();
  let shared=0;
  first.forEach((resource,i)=>{
    if(!resource.isBufferGeometry)return;
    const a=resource.attributes,b=back[i].attributes;
    if(a.position.array!==b.position.array)return;
    shared++;
    assert.ok(a.color.array instanceof Uint8Array && b.color.normalized);
    assert.ok(a.normal.array instanceof Int16Array && b.normal.normalized);
    for(const name of ['position','normal','color']){
      assert.notEqual(a[name],b[name]);
      assert.equal(a[name].array,b[name].array);
    }
  });
  assert.equal(shared,9);
  for(const resource of back)resource.dispose?.();
});
