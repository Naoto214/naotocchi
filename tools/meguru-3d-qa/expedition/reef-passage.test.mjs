import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {sectionRadius,columnMix,REEF_DROP,createReefPassage} from '../../../art/coast/reef-passage.mjs';

test('a closed local survey shares the same ledges on ascent and descent',()=>{
  for(let y=-REEF_DROP;y<=0;y+=100){
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;
      assert.ok(Math.abs(sectionRadius(a,y)-sectionRadius(a+2*Math.PI,y))<1e-9);
      assert.ok(sectionRadius(a,y)>400);
    }
  }
  for(const t of [0,1])assert.equal(columnMix(t),0);
  assert.equal(columnMix(.5),1);
});

test('solid depth-tested scenery and the character are resolved together behind the waterline',()=>{
  const shaft=createReefPassage(T),camera=new T.PerspectiveCamera();
  const native=new T.Scene(),holder=new T.Group(),actor=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
  native.add(holder);holder.add(actor);
  let target=null,disposed=0;
  const renders=[];
  const renderer={
    autoClear:true,getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    getDrawingBufferSize:v=>v.set(390,340),
    render:(scene,cam)=>{
      const wall=scene.getObjectByName('reef:basalt-wall');
      if(wall){
        assert.equal(actor.parent,scene);
        assert.ok(scene.getObjectByName('reef:kelp'));
        assert.ok(scene.getObjectByName('reef:basalt-spurs'));
        assert.ok(scene.getObjectByName('reef:sea-fans'));
        scene.traverse(o=>{if(o.isMesh){
          assert.equal(o.material.transparent,false);
          assert.equal(o.material.opacity,1);
          assert.equal(o.material.depthTest,true);
          if(o.material.side!==T.BackSide)assert.equal(o.material.depthWrite,true);
        }});
      }
      renders.push({scene,cam,target});
    }
  };
  function submit(progress){
    renders.length=0;
    shaft.draw(renderer,camera,native,[actor],{progress,depth:REEF_DROP*progress,span:REEF_DROP},
      {x:150,y:4,z:732},{time:'day',weather:'clear'},1000);
    assert.equal(actor.parent,holder);
    assert.equal(actor.material.opacity,1);
    assert.equal(actor.material.transparent,false);
    assert.equal(renderer.autoClear,true);
    assert.equal(target,null);
  }
  submit(.08);
  assert.equal(renders.length,3);
  assert.equal(renders[0].scene,native);
  assert.equal(renders[1].target.depthBuffer,true);
  assert.equal(renders[2].target,null);
  const buffer=renders[1].target;
  assert.ok(renders[2].scene.children[0].material.fragmentShader.includes('discard'));
  buffer.addEventListener('dispose',()=>{disposed++;});
  submit(.5);
  assert.equal(renders.length,1);assert.equal(renders[0].target,null);
  submit(.95);
  assert.equal(renders[1].target,buffer);
  submit(1);
  assert.equal(renders.length,1);assert.equal(renders[0].scene,native);
  shaft.dispose();assert.equal(disposed,1);
  actor.geometry.dispose();actor.material.dispose();
});
