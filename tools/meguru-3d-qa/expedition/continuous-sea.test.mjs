import assert from 'node:assert/strict';
import test from 'node:test';
import {BufferGeometry,Float32BufferAttribute,Uint8BufferAttribute} from '../../../vendor/three-0.170.0/three.module.min.js';
import {continuousSeaRows,soundShallows} from '../../../art/coast/continuous-sea.mjs';

test('one reflective survey hugs the continuing beach in either direction without growing',()=>{
  const M={shoreX:(_,z)=>236*Math.sin(z/910)+128*Math.sin(z/430)};
  const world={terrain:{pts:[100,195,290,385,480,575,670,765,840].map(z=>[M.shoreX(null,z),z])}};
  const far=12000,sea=continuousSeaRows(world,M,far),geometry=new BufferGeometry();
  // Nearest swash row has the 46-unit run-up applied by the material installer.
  const offsets=[46,-150,-520,-1400,-9000,-24000],positions=[];
  for(const [x,z] of sea.rows)for(const off of offsets)positions.push(x+off,2.2,-z);
  const coords=new Float32BufferAttribute(positions,3);
  geometry.setAttribute('position',coords);
  const count=sea.rows.length;
  for(const z of [410,60500,-88319,170005,570,410]){
    sea.follow(geometry,z);
    assert.equal(sea.rows.length,count);
    assert.ok(sea.rows[0][1]<z-far && sea.rows.at(-1)[1]>z+far);
    for(let j=0;j<sea.rows.length;j++){
      const [x,rowZ]=sea.rows[j];
      if(j>0)assert.ok(rowZ>sea.rows[j-1][1]);
      if(Math.abs(z-rowZ)>far)continue;
      for(let lane=0;lane<offsets.length;lane++){
        const k=j*offsets.length+lane;
        assert.ok(Math.abs(coords.getX(k)-(M.shoreX(null,rowZ)+offsets[lane]))<.008);
        assert.equal(coords.getZ(k),-rowZ);
      }
      if(j && sea.rows[j-1][1]>=z-far){
        assert.ok(rowZ-sea.rows[j-1][1]<=350);
        const prev=sea.rows[j-1],mid=(rowZ+prev[1])/2;
        assert.ok(Math.abs((prev[0]+x)/2-M.shoreX(null,mid))<12);
      }
    }
  }
  const version=coords.version;
  sea.follow(geometry,500);
  assert.equal(coords.version,version,'ordinary walks must not upload sea vertices');
});

test('optical depth follows the rendered sand shelf when the continuing coast changes station',()=>{
  const M={shoreX:(_,z)=>210+.09*z+50*Math.sin(z/312)};
  const world={terrain:{pts:[200,360,520,680].map(z=>[M.shoreX(null,z),z])},
    harbour:{wadeGround:(x,z)=>2.2-(3+Math.max(0,M.shoreX(null,z)-x)*(.27+.09*Math.sin(z/332)))}};
  const sea=continuousSeaRows(world,M,1200),g=new BufferGeometry(),pos=[];
  for(const [x,z] of sea.rows)for(const dx of [46,-150,-520])pos.push(x+dx,2.2,-z);
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  soundShallows({Uint8BufferAttribute},world,M,g);
  const soundings=g.attributes.shoreSoundings;
  for(const z of [0,63000,-72000,400]){
    sea.follow(g,z);
    for(let row=0;row<sea.rows.length;row++){
      const [shore,at]=sea.rows[row];
      const expected=[0,48,144,336].map(off=>Math.round(2.2-world.harbour.wadeGround(shore-off,at)));
      for(let lane=0;lane<3;lane++){
        const offset=(row*3+lane)*4;
        assert.deepEqual(Array.from(soundings.array.slice(offset,offset+4)),expected);
      }
    }
  }
  const version=soundings.version;sea.follow(g,450);
  assert.equal(soundings.version,version,'ordinary steps reuse the packed soundings');
});
