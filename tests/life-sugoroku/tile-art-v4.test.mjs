import test from 'node:test';
import assert from 'node:assert/strict';
import {stages} from '../../prototypes/life-sugoroku/stage-registry.mjs';
import {TILE_SCHEMA} from '../../prototypes/life-sugoroku/tiles-v4.mjs';
import {tileIllustration} from '../../prototypes/life-sugoroku/tile-art-v4.mjs';
import {tileSvg} from '../../prototypes/life-sugoroku/presentation-v4.mjs';

test('board and preview share fifteen distinct font-independent illustrations',()=>{
 const pictures=new Set();
 for(const [type,def] of Object.entries(TILE_SCHEMA)){
  const svg=tileIllustration(type);
  assert.match(svg,/aria-hidden="true"/);
  assert.match(svg,/<path/);
  assert.doesNotMatch(svg,/<text|undefined|\p{Extended_Pictographic}/u);
  pictures.add(svg.slice(svg.indexOf('<g')));
  for(const stage of stages){
   const node=stage.board.find(n=>n.type===type);
   assert.ok(node);
   assert.ok(tileSvg(node).includes(tileIllustration(type,{board:true})));
   assert.ok(tileSvg(node).includes(def.description));
  }
 }
 assert.equal(pictures.size,15);
});
