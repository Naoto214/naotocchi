import assert from 'node:assert/strict';
import test from 'node:test';
import {editionURL,viewportFit} from './trial-viewport.mjs';

test('short portrait sheets display all four corners at the same scale',()=>{
  const f=viewportFit(393,653,'auto');
  assert.deepEqual([f.width,f.height],[393,844]);
  assert.equal(f.scale,653/844);assert.equal(f.top,0);
  assert.equal(f.left*2+f.width*f.scale,393);
});
test('wide, tall and standalone windows use their natural viewport',()=>{
  for(const [w,h,standalone] of [[844,393,false],[393,900,false],[393,653,true]]){
    const f=viewportFit(w,h,'auto',null,null,standalone);
    assert.deepEqual([f.width,f.height,f.left,f.top,f.scale],[w,h,0,0,1]);
  }
});
test('measured Safari dimensions may be played in a different host',()=>{
  const f=viewportFit(375,640,'measured','390','730');
  assert.deepEqual([f.width,f.height],[390,730]); assert.equal(f.scale,640/730);
});
test('direct and fitted links retain identical game conditions',()=>{
  const base='https://trial.invalid/',params={seed:'214',fit:'measured',refw:'393',refh:'844'};
  const hash='#gE-4-1-0-0-1-6';
  const outer=editionURL(base,'v16',params,hash,true);
  const inner=editionURL(base,'v16',outer.searchParams,hash,false);
  assert.equal(outer.pathname,'/play.html');assert.equal(inner.pathname,'/polished16/index.html');
  assert.equal(inner.searchParams.get('seed'),'214');assert.equal(inner.hash,hash);
  assert.equal(inner.searchParams.has('edition'),false);
  assert.equal(editionURL(base,'v16',{fit:'direct'},hash,true).pathname,inner.pathname);
});
