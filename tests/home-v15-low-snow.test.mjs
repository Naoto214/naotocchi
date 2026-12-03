import assert from 'node:assert/strict';
import test from 'node:test';
import {paintLowSnow} from '../home-environment/v15/snow.mjs';

function canvasTest(){
  let stamps = 0;
  const positions=[];
  const document={createElement(){stamps++; return {getContext:()=>({
    createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
  })};}};
  const ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},
    drawImage(_stamp,x,y,w,h){positions.push([x,y,w,h,this.globalAlpha]);}};
  return {document,ctx,positions,get stamps(){return stamps;}};
}
const area={left:0,top:0,width:320,height:520};
const env={region:'forest',season:'winter',time:'day',weather:'snow'};

test('low-tier snow keeps soft, wind-driven flakes and reuses the brush and birth decision',()=>{
  const sample=canvasTest(); let decisions=0;
  const options={document:sample.document,tier:2,wind:.7,seed:.2,amount(){decisions++;return 1;}};
  const draw=t=>paintLowSnow(sample.ctx,area,env,{},t,options);
  draw(3);
  assert.ok(sample.positions.length>=2 && sample.positions.length<=16);
  assert.ok(sample.positions.every(([x,y,w,h,alpha])=>Number.isFinite(x+y)&&w>0&&h>0&&alpha>0&&alpha<=1));
  assert.equal(sample.stamps,1);
  const ready=decisions,first=sample.positions.map(point=>point.slice(0,2));
  sample.positions.length=0;draw(3.001);
  assert.ok(decisions-ready<=1);
  assert.notDeepEqual(first,sample.positions.map(point=>point.slice(0,2)));
  assert.equal(sample.stamps,1);
});

test('seeded low snow independently respects zero birth density and separate home worlds',()=>{
  const first=canvasTest(),second=canvasTest();
  const params={tier:1,wind:1.2,seed:.52,amount:()=>0};
  paintLowSnow(first.ctx,area,env,{},18,{...params,document:first.document});
  assert.equal(first.positions.length,0);
  paintLowSnow(second.ctx,area,env,{},18,{...params,document:second.document,amount:()=>1.2});
  assert.ok(second.positions.length>0);
});
