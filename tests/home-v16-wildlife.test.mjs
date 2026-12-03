import test from 'node:test';
import assert from 'node:assert/strict';
import {createWildlife} from '../home-environment/v16/wildlife.mjs';

test('an off-canvas visit submits no animal but preserves its clock when revealed',()=>{
  const Original=globalThis.Path2D;
  globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}};
  try{
    const noop=()=>{},positions=[],state=[];
    const ctx=new Proxy({globalAlpha:1,save(){state.push(this.globalAlpha)},restore(){this.globalAlpha=state.pop()},
      translate(x,y){if(x>100&&y>100)positions.push([x,y]);}},{get(obj,key){return obj[key]??noop}});
    const env={region:'forest',season:'spring',time:'day',weather:'sunny'};
    const host={width:390,height:844};
    const inside={left:0,top:0,width:390,height:585},outside={...inside,left:-900};
    const visit=createWildlife(1);
    visit(ctx,outside,env,0,0,1,{},host);visit(ctx,outside,env,5,0,1,{},host);
    assert.equal(positions.length,0);
    visit(ctx,inside,env,6,0,1,{},host);
    assert.equal(positions.length,1);
    assert.equal(positions[0][0],243);
    assert.equal(state.length,0);
  }finally{if(Original)globalThis.Path2D=Original;else delete globalThis.Path2D;}
});

test('all habitats submit the saved v15 brushwork and still clip near a habitat boundary',async()=>{
  const {createWildlife:baseline}=await import('../home-environment/v15/wildlife.mjs');
  const {habitats}=await import('../home-environment/living/wildlife-habitats.mjs');
  const Original=globalThis.Path2D;
  globalThis.Path2D=class{
    constructor(d){this.d=d}
    moveTo(){}lineTo(){}closePath(){}
  };
  function recorder(){
    const strokes=[],state=[];
    const painter={globalAlpha:1,clips:0,createLinearGradient:()=>null,
      save(){state.push([this.globalAlpha,this.fillStyle,this.strokeStyle])},
      restore(){[this.globalAlpha,this.fillStyle,this.strokeStyle]=state.pop()},
      clip(){this.clips++},
      fill(path){strokes.push(['fill',path?.d,this.globalAlpha,this.fillStyle])},
      stroke(){strokes.push(['stroke',this.globalAlpha,this.strokeStyle])}
    };
    const ctx=new Proxy(painter,{get(obj,key){return key in obj?obj[key]:()=>{}}});
    return {ctx,strokes};
  }
  try{
    let clipped=0,unclipped=0;
    for(const region of Object.keys(habitats)){
      const views=[recorder(),recorder()],render=[baseline(4),createWildlife(4)];
      const env={region,season:'summer',time:region==='deepsea'?'night':'day',weather:'sunny'};
      for(const w of [1,800]){
        const rect={left:0,top:0,width:w,height:w*1.5};
        const previous=views.map(v=>v.ctx.clips);
        for(let second=0;second<=80;second+=2){
          render.forEach((paint,i)=>paint(views[i].ctx,rect,env,second,1,1,{wind:.75}));
        }
        if(w===1)clipped+=views[1].ctx.clips-previous[1];
        else unclipped+=views[0].ctx.clips-previous[0]-(views[1].ctx.clips-previous[1]);
      }
      assert.deepEqual(views[1].strokes,views[0].strokes,region);
    }
    assert.ok(clipped>0,'narrow habitat edges retain the original Path2D clip');
    assert.ok(unclipped>0,'fully interior poses avoid submitting redundant clips');
  }finally{if(Original)globalThis.Path2D=Original;else delete globalThis.Path2D;}
});
