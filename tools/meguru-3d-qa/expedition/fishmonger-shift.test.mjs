import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {fishmongerShift} from '../../../art/coast/market-pavilion.mjs';

test('one bream travels above the counter, rests on ice for visitors, and is stowed in the evening',()=>{
  const shift=fishmongerShift(T,{across:31,depth:51}),day={time:'day',weather:'sunny'};
  const begin=shift(0,day,230,145),basket=begin.fish.clone();
  const path=[],actions=[];
  for(let i=1;i<=88;i++){
    const t=i*.05,state=shift(t,day,230,145);
    path.push(state.fish.clone());actions.push(state.action);
    if(state.lift>.01)assert.ok(Math.abs(state.hand.y-state.fish.y-3.65)<.001);
  }
  assert.ok(actions.includes('タイを氷台に並べる'));assert.equal(actions.at(-1),'氷台の魚を整える');
  assert.ok(Math.max(...path.map(p=>p.y))>basket.y+5);
  assert.ok(path.every((p,i)=>!i||p.distanceTo(path[i-1])<1.4));
  const display=path.at(-1);
  for(let i=0;i<64;i++){
    const t=4.45+i*.05,state=shift(t,day,31,109);
    assert.equal(state.action,'お客に応じる');assert.ok(state.fish.distanceTo(display)<.00001);
    assert.equal(state.lookX,31);assert.equal(state.lookZ,109);
  }
  const evening={time:'evening',weather:'sunny'};
  assert.equal(shift(7.7,evening,31,109).action,'お客に応じる');
  const retreat=shift(7.75,evening,240,180);assert.equal(retreat.action,'タイをかごに戻す');
  for(let i=0;i<76;i++)shift(7.8+i*.05,evening,240,180);
  const closed=shift(11.6,evening,240,180);
  assert.equal(closed.action,'入荷かごを整える');assert.ok(closed.fish.distanceTo(basket)<.001);
  assert.equal(shift(11.7,evening,-63,104).action,'お客に応じる');
});

test('a customer arriving during a transfer sees the fish set down before the empty-hand greeting',()=>{
  const shift=fishmongerShift(T,{across:31,depth:51}),morning={time:'morning'};
  shift(0,morning,280,180);shift(1.7,morning,280,180);
  assert.equal(shift(1.8,morning,31,92).action,'タイを氷台に並べる');
  shift(3.6,morning,31,92);
  const greet=shift(3.7,morning,31,92);
  assert.equal(greet.action,'お客に応じる');assert.equal(greet.serving,true);
  assert.equal(shift(3.8,{time:'day',weather:'rain'},250,155).action,'タイをかごに戻す');
});
