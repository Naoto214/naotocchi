import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {displayCatch,stockTray} from '../../../art/coast/market-stock.mjs';
import {layFishTrays} from '../../../art/coast/fish-counter.mjs';
import {coverCoastalPitch} from '../../../art/coast/roof-tiles.mjs';

test('stock and chipped ice stay inside all four timber lips on a translated counter',()=>{
  const counter={x:2730,z:1811,width:65,depth:3.1*110*.52};
  const mesh=displayCatch(T,item=>item,{fixtures:[counter]},{value:new T.Vector2(1,0)});
  const {position,uv,normal,color}=mesh.geometry.attributes;
  assert.equal(mesh.geometry.groups.length,0);
  assert.equal(position.count,normal.count);
  assert.equal(color.count,uv.count);
  const species=new Set();
  for(let i=0;i<position.count;i++){
    const kind=Math.floor(uv.getX(i)*2)+2*Math.floor((1-uv.getY(i))*2);
    const tray=stockTray(counter,kind);
    species.add(kind);
    assert.ok(Math.abs(position.getX(i)-tray.x)<=tray.halfWidth-.395);
    assert.ok(Math.abs(position.getZ(i)-tray.z)<=tray.halfDepth-.395);
    assert.ok(position.getY(i)>=65.9);
    assert.ok(Number.isFinite(normal.getX(i))&&Number.isFinite(normal.getY(i))&&Number.isFinite(normal.getZ(i)));
  }
  assert.equal(species.size,4);
  assert.ok(Math.max(...mesh.geometry.index.array)<position.count);
  const trays=Array.from(species,kind=>stockTray(counter,kind));
  layFishTrays({tri(a,b,c){
    for(const [x,y,z] of [a,b,c]){
      const at=trays.find(tray=>Math.abs(x-tray.x)<=tray.halfWidth && Math.abs(z-tray.z)<=tray.halfDepth);
      assert.ok(at,'even the lowest small angular pieces belong inside a timber tray');
      assert.ok(y>63 && y<67);
    }
  }},counter);
});

test('rolled eaves retain their relief while the rest of the pitch shares one overlap per course',()=>{
  const finishes=new Set(),lips=[];
  let kind,quads=0;
  const roof={
    finishAs(id){kind=id;finishes.add(id);},
    quad(a,b,c,d){quads++;if(kind===2&&a[0]===0)lips.push(a[2],b[2]);}
  };
  coverCoastalPitch(roof,'ceramic',(t,z,h)=>[t,z,h],900,122,['ochre','clay','slate'],3,9,7);
  assert.ok(finishes.has(2) && finishes.has(0));
  assert.ok(Math.max(...lips)-Math.min(...lips)>2);
  assert.ok(quads<250,'beyond the eave the curved roll is carried by the two slope channels');
});
