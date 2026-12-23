import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../../prototypes/life-sugoroku/engine-v4.mjs';
import {stages} from '../../prototypes/life-sugoroku/stage-registry.mjs';
import {inspectTile} from '../../prototypes/life-sugoroku/tile-inspection.mjs';
import {PARTNERS,numeric} from '../../prototypes/life-sugoroku/rules-v4.mjs';

const game=()=>createGame({rounds:20,seed:19,players:['dog','cat'].map(id=>({character:{id},human:true}))});
const inspect=(state,type)=>inspectTile({type,label:'駅'},state);

test('inspecting every tile on every stage repeatedly preserves state and RNG',()=>{
 const s=game(),before=structuredClone(s);
 for(const stage of stages)for(const tile of stage.board){
  const first=inspectTile(tile,s);
  assert.equal(first.place,tile.label);
  assert.ok(first.description);
  assert.deepEqual(inspectTile(tile,s),first);
 }
 assert.deepEqual(s,before);
});
test('numeric inspection matches live landing rules for the active seat, caps, floors and protections',()=>{
 const s=game();s.active=1;const p=s.players[1];
 for(const guard of [{},{charm:true},{charm:true,partner:PARTNERS[0].id,partnerShield:1},{partner:PARTNERS[0].id,married:true,partnerShield:0}]){
  const active={...p,sodachi:98,money:2,...guard};s.players[1]=active;
  for(const level of [0,2,98,100]){
   active.sodachi=level;
   for(const type of ['growth-minus','growth-plus','money-minus','money-plus']){
    const preview=inspect(s,type),applied=numeric(structuredClone(active),type,s.round);
    assert.deepEqual(preview.delta,applied.delta);
    assert.equal(preview.protectedBy,applied.protectedBy);
    assert.match(preview.description,/→/);
   }
  }
 }
});
test('conditional effects use current capacity and relationship, while chance and choice outcomes remain open',()=>{
 const s=game(),p=s.players[0];
 for(const type of ['event','time','transform','shop','game','quick','item'])assert.equal(inspect(s,type).delta,null);
 p.items=['charm','seed','box'];assert.deepEqual(inspect(s,'item').delta,{money:5,sodachi:0});
 p.partner=PARTNERS[0].id;p.married=true;p.sodachi=3;p.charm=true;
 assert.deepEqual(inspect(s,'partner-farewell').delta,{sodachi:-3,money:0});
});
