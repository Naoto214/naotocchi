import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {fish} from '../../../art/coast/beach-pantry.mjs';
import {makeSwimmers,swimmerDepth} from '../../../art/coast/shoal-optics.mjs';

test('every swimmer stays between the surface and the bottom through a full tide of its motion',()=>{
  for(const id of Object.keys(fish)){
    for(const depth of [6.01,7.5,13,27,52,94]){
      for(let phase=0;phase<Math.PI*2;phase+=.12){
        const below=swimmerDepth(id,depth,phase);
        assert.ok(below>=3.4 && below<=depth-2,id+' in '+depth);
      }
    }
  }
  assert.ok(swimmerDepth('hirame',75,2)>swimmerDepth('iwashi',75,2)+22);
  assert.ok(swimmerDepth('tachiuo',75,Math.PI/2)>swimmerDepth('tachiuo',75,-Math.PI/2)+7);
});

test('the five folded bodies fit a single double-sided pass with a bounded school buffer',()=>{
  const kept=[],schools=makeSwimmers(T,obj=>{kept.push(obj);return obj;},56);
  const {geometry,material}=schools.mesh,profiles=['position','shape1','shape2','shape3','shape4'];
  assert.equal(schools.forms.count,56);assert.equal(schools.forms.itemSize,2);
  const body=geometry.getAttribute('position');
  for(const name of profiles){
    const other=geometry.getAttribute(name);
    assert.equal(other.count,body.count);
    assert.ok(Array.from({length:other.count},(_,i)=>other.getY(i)).some(y=>y>1));
  }
  assert.equal(material.forceSinglePass,true);
  for(const obj of kept)obj.dispose();
});
