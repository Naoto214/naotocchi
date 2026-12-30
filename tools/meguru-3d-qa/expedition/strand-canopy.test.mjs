import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {canopySpray,coastalLaurelFrame,canopySampling} from '../../../art/coast/strand-canopy.mjs';
import {addGroves} from '../../../art/coast/groves.mjs';

test('a distant laurel keeps every terminal shoot on the surviving fork',()=>{
  function build(far){
    const tips=[],limbs=[];
    coastalLaurelFrame((points,sides)=>limbs.push({points,sides}),(...args)=>tips.push(args.slice(0,3)),y=>[.02*y,y,-.03*y],far);
    return {tips,limbs};
  }
  const near=build(false),far=build(true);
  assert.deepEqual(near.tips,far.tips);
  assert.equal(near.tips.length,18);
  for(const model of [near,far]){
    const vertices=model.limbs.flatMap(l=>l.points.map(p=>p.slice(0,3)));
    for(const tip of model.tips)assert.ok(vertices.some(p=>p.every((x,i)=>x===tip[i])));
    for(const [n,{points}] of model.limbs.entries()){
      if(n%3===0)continue;
      assert.ok(model.limbs[n-n%3].points.some(p=>p.slice(0,3).every((x,i)=>x===points[0][i])));
    }
  }
  const triangles=({limbs})=>limbs.reduce((n,{points,sides})=>n+2*sides*(points.length-1),0);
  assert.ok(triangles(far)<.52*triangles(near));
});

test('baked spray tiers retain the same branch origin, tip, outline and unit lighting normals',()=>{
  const surface=(t,v)=>[.42*t,.19*Math.sin(t*Math.PI)-.08*v*v,.15*v,.007*t,.0,.0,1];
  function mesh(steps){
    const points=new Set();canopySpray(T,(a,b,c)=>[a,b,c].forEach(p=>points.add(p)),surface,steps,2,'#759750',4);
    for(const v of points){assert.ok(Math.abs(v[7].length()-1)<1e-8);assert.ok(v[5]>=12 && v[5]<=13);}
    return [...points].filter(v=>v[4]===0 || v[4]===1).filter(v=>v[5]===12 || v[5]===12.5 || v[5]===13).map(v=>v.slice(0,3).join(',')).sort();
  }
  assert.deepEqual(mesh(4),mesh(1));
});

test('colour and sun passes cut exactly the same canopy atlas and dune laurels receive its shadows',()=>{
  const TLoader={...T,TextureLoader:class{load(){return new T.Texture();}}};
  const world={regionId:'sea',len:0,halfW:2200,terrain:{side:-1},harbour:{dock:{z:4000,ramp:200},facilities:[],artStudy:{harborLife:true,coastLiving:true,shadeTrees:[{x:600,z:5000,h:400},{x:900,z:4000,h:450}]}}};
  const sc=new T.Scene();addGroves(TLoader,sc,world,{shoreX:()=>-100,ACTOR_SIZE:110},{surfaceY:()=>0},a=>a,[]);
  for(const m of sc.children.filter(m=>m.name.startsWith('groves:laurel'))){
    assert.ok(m.receiveShadow && m.castShadow);
    const shader=()=>({vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <clipping_planes_fragment>',uniforms:{}});
    const color=shader(),shadow=shader();m.material.onBeforeCompile(color);m.customDepthMaterial.onBeforeCompile(shadow);
    assert.ok(color.fragmentShader.includes(canopySampling) && shadow.fragmentShader.includes(canopySampling));
    assert.equal(color.uniforms.strandCanopy.value,shadow.uniforms.strandCanopy.value);
    assert.ok(color.fragmentShader.includes('if(sprig.b<.36)discard'));
    assert.ok(shadow.fragmentShader.includes('readCanopy(depthLeaf).b<.36'));
  }
});
