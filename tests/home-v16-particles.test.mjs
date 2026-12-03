import assert from 'node:assert/strict';
import test from 'node:test';
import {fallingParticle, particleCount, waterImpact} from '../home-environment/v16/particles.mjs';

test('near petal and leaf show a broad face, bank to the reverse, drift sideways, and finish at rest',()=>{
  for (const kind of ['petal','leaf']) {
    const sample=t=>fallingParticle(kind,2,t,1.3,.17,'forest');
    const start=sample(7).born;
    const flight=Array.from({length:120},(_,n)=>sample(start+(n+.5)/120*sample(7).duration)).filter(p=>p.alpha>.35);
    assert.ok(flight.some(p=>p.face>.6)&&flight.some(p=>p.face<-.6));
    assert.ok(Math.max(...flight.map(p=>p.x))-Math.min(...flight.map(p=>p.x))>.075);
    assert.ok(flight.some((p,n)=>n>0 && p.x<flight[n-1].x));
    assert.ok(flight.some((p,n)=>n>0 && p.y>flight[n-1].y));
    const settled=sample(start+sample(7).duration*.9);
    assert.ok(Math.abs(settled.y-sample(start+sample(7).duration*.91).y)<.00001);
    const quiet=sample(start+sample(7).duration*.999);
    assert.equal(quiet.alpha,0);
  }
});
test('three bands stay visibly distinct; slow devices shed tracks, not depth classes',()=>{
  for (const kind of ['rain','snow','petal','leaf']) {
    const t=(i)=>fallingParticle(kind,i,17,.8,.17,'forest');
    assert.ok(t(2).width>t(0).width*1.7);
    assert.ok(t(2).depth>t(1).depth && t(1).depth>t(0).depth);
    assert.ok(particleCount(kind,2,'forest')<particleCount(kind,0,'forest'));
  }
});
test('raindrop touches exactly the chosen root of the expanding ring',()=>{
  const site={x:.412,y:.398}, slope=.06;
  assert.deepEqual(waterImpact(site,0,slope),{x:site.x,y:site.y});
  const before=waterImpact(site,.06,slope);
  assert.ok(before.x<site.x && before.y<site.y);
});

test('a light autumn blade gains height in a passing gust without lifting its landing point',()=>{
  let highest=Infinity,lowest=-Infinity;
  for(let j=0;j<12;j++) {
    const p=fallingParticle('leaf',10,36+j/20,1.45,.53065495,'forest');
    if(j<2)lowest=Math.max(lowest,p.y);else highest=Math.min(highest,p.y);
  }
  assert.ok(lowest-highest>.004);
});
