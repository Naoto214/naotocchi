import test from 'node:test';
import assert from 'node:assert/strict';
import {perchSites, perchFor, approachPerch} from '../home-environment/v15/wildlife-perches.mjs';

test('perches are registered to an exact painting, animal and dry daylight', () => {
  for (const site of perchSites) {
    const env={...site,weather:'sunny'};
    assert.equal(perchFor(env,site.kind),site);
    assert.equal(perchFor({...env,weather:'rain'},site.kind),null);
    assert.equal(perchFor({...env,time:'night'},site.kind),null);
  }
  assert.equal(perchFor({region:'forest',season:'winter',time:'morning',weather:'sunny'},'butterfly'),null);
});

test('visitors approach, hold contact with positive foot clearance and lift out of the same habitat', () => {
  for (const site of perchSites) {
    const resting=approachPerch(site,.5,2,0),gust=approachPerch(site,.59,6,1.5);
    assert.equal(resting.x,site.contact[0]);
    assert.equal(resting.y,site.contact[1]);
    assert.equal(resting.rest,1);
    assert.deepEqual(gust,resting);
    assert.ok(approachPerch(site,.9,1,1).y<resting.y-5);
    let last=null;
    for(let n=0;n<=300;n++) {
      const f=approachPerch(site,n/300,3,1);
      if(last) assert.ok(Math.hypot(f.x-last.x,f.y-last.y)<7);
      assert.ok(f.x>=site.bounds[0] && f.x<=site.bounds[2]);
      assert.ok(f.y>=site.bounds[1] && f.y<=site.bounds[3]);
      last=f;
    }
  }
});

test('a fish school banks into deeper water and each member turns as its horizontal velocity reverses',async()=>{
  const {schoolTurn}=await import('../home-environment/v15/wildlife.mjs');
  for(let i=0;i<6;i++){
    for(let n=5;n<90;n++){
      const a=schoolTurn(n/100,i),b=schoolTurn(n/100+.0001,i);
      if(Math.abs(b.u-a.u)>1e-6) assert.equal(Math.sign(b.u-a.u),Math.sign(a.heading));
      assert.ok(b.depth>=a.depth && a.u>=.17 && a.u<.72);
    }
  }
  assert.ok(schoolTurn(.51,0).heading<0 && schoolTurn(.51,4).heading>0);
});

test('regional silhouettes distinguish coastal, mountain, desert, snowy and lowland birds',async()=>{
  const {regionalBird}=await import('../home-environment/v15/wildlife-art.mjs');
  const forms=['sea','mountain','desert','snow','countryside','forest'].map(r=>regionalBird(r,'summer'));
  assert.equal(new Set(forms).size,6);
  assert.equal(regionalBird('city','winter'),'songbird');
});

test('the live renderer holds each individual on the painted contact, then relaunches; rain suppresses landing',async()=>{
  const {createWildlife}=await import('../home-environment/v15/wildlife.mjs');
  const Path=globalThis.Path2D;
  globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}};
  try{
    for(const [index,site] of perchSites.entries()){
      const visit=createWildlife([1,1,1,4,4][index]),rect={left:0,top:0,width:1024,height:1536};
      const noop=()=>{},positions=[],alpha=[];
      const ctx=new Proxy({globalAlpha:1,save(){alpha.push(this.globalAlpha)},restore(){this.globalAlpha=alpha.pop()},
        translate(x,y){if(x>90) positions.push([x,y]);}}, {get(o,k){return o[k]??noop}});
      const draw=(sec,weather,tier=0)=>{
        positions.length=0;visit(ctx,rect,{...site,weather},sec,tier,1,{wind:1});
        assert.equal(alpha.length,0);
        return positions.map(p=>[...p]);
      };
      let held=0,relaunched=false;
      for(let sec=0;sec<16;sec+=.1){
        const seen=draw(sec,'sunny');
        const contact=seen.find(([x,y])=>Math.abs(x-site.contact[0])<.01 &&
          y<site.contact[1] && y>site.contact[1]-5);
        if(contact)held++;
        if(held>=10 && seen.some(([x,y])=>x>site.contact[0]+10 && y<site.contact[1]-7))relaunched=true;
      }
      assert.ok(held>=10 && relaunched,site.region+'/'+site.time);
      assert.deepEqual(draw(17,'sunny',3),[]);
      for(let t=18;t<33;t+=.5)assert.ok(draw(t,'rain').every(([x])=>x!==site.contact[0]));
    }
  }finally{if(Path)globalThis.Path2D=Path;else delete globalThis.Path2D;}
});
