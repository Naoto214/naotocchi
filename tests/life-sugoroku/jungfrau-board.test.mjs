import assert from 'node:assert/strict';
import test from 'node:test';
import {board,width,height,route,landscape,forkNames,transport,transfers} from '../../prototypes/life-sugoroku/jungfrau/board.mjs';
import {TYPES,branchChoices} from '../../prototypes/life-sugoroku/tiles-v4.mjs';

test('Jungfrau circuit reaches all 48 stops and preserves the shared tile budget',()=>{
 assert.equal(board.length,48);
 assert.deepEqual(board.map(p=>p.type),TYPES);
 assert.equal(new Set(board.map(p=>p.label)).size,48);
 assert.equal(new Set(board.map(p=>p.region)).size,6);
 assert.deepEqual(board.filter(p=>p.next.length>1).map(p=>p.id),[4,10,21,22,29,38]);
 for(const p of board){
  assert.equal(p.next[0],(p.id+1)%48);
  for(const q of board.slice(p.id+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=78,`markers ${p.id} and ${q.id}`);
  for(const {to,label} of branchChoices(p.id,board)){
   assert.ok(label.includes(board[to].label));
   if(p.next.length>1)assert.ok(forkNames[p.id][to]);
   const path=route(p.id,to);
   assert.equal(path[0],p);
   assert.equal(path.at(-1),board[to]);
   for(const {x,y} of path)assert.ok(x>=0&&x<=width&&y>=0&&y<=height);
   assert.ok(['rail','cable','walk','mixed'].includes(transport(p.id,to).mode));
  }
 }
});

test('summit excursions return by the line they climbed',()=>{
 const tunnel=route(29,30);
 assert.deepEqual(route(30,31).slice(0,tunnel.length),tunnel.slice().reverse());
 const ascent=[...route(4,5),...route(5,6).slice(1)];
 assert.deepEqual(route(6,7).slice(0,ascent.length),ascent.reverse());
 for(const [from,to] of [[6,7],[30,31],[46,47]]){
  assert.equal(transport(from,to).mode,'mixed');assert.ok(transfers[from+'-'+to]);
 }
 assert.equal(transport(21,22).mode,'cable');
 assert.equal(transport(21,27).mode,'rail');
 assert.equal(transport(29,31).mode,'walk');
 assert.match(landscape(),/jungfrau\/valleys\.webp/);
 assert.match(landscape(),/class="swiss-overview"/);
});
