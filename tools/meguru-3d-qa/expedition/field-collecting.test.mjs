import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {locateFieldSites,mountFieldCollecting} from '../../../art/coast/field-collecting.mjs';
import {specimens} from '../../../art/coast/shore-specimens.mjs';
import {tideInterval} from '../../../art/coast/beach-pantry.mjs';

const host=harness({deterministic:true,fullDisplay:true});
host.sandbox.URLSearchParams=URLSearchParams;
host.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=host.api.meguruMod,{world}=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
const terr=terrainGrid(world,M,M.worldObjects3d(world).objects);

test('the shore has reachable, repeatable terrestrial habitats and excavation sites',()=>{
  const sites=locateFieldSites(world,M,terr);
  assert.deepEqual(new Set(sites.map(s=>s.id)),new Set(Object.keys(specimens)));
  assert.equal(new Set(sites.map(s=>s.spot)).size,sites.length);
  assert.deepEqual(sites,locateFieldSites(world,M,terr));
  for(const s of sites){
    const step=s.landing||s;
    assert.ok(!M.collidesAt(world,step.x,step.z,M.RULES.bodyRadius),s.spot);
    assert.equal(M.coastWadeDepth(world,s.x,s.z),0,s.spot);
    if(s.landing)assert.ok(s.dy>30&&Math.hypot(step.x-s.x,step.z-s.z)<86);
  }
});

test('field tools contact once, can miss, reappear with the tide and stow while resting',async t=>{
  const messages=[],log=[],trial={},scene=new T.Scene(),stop=new AbortController();
  const pantry={current:{fieldTool:'net',picked:{}},async commit(op){
    assert.equal(op.kind,'collect-field');log.push(op);this.current.picked[op.spot]=Date.now();return {ok:true,message:op.id};
  }};
  let now=1000;
  t.mock.method(performance,'now',()=>now);
  const field=mountFieldCollecting(T,scene,terr,v=>v,world,trial,pantry,stop.signal,M,s=>messages.push(s));
  const clock=(step,p)=>{now+=step;field.update(now/1000,p,{time:'day',weather:'sunny'});};
  const rock=field.sites.find(s=>s.id==='hadrosaur-tooth'),bug=field.sites.find(s=>s.id==='aburazemi');
  const p={x:bug.landing.x,z:bug.landing.z,heading:Math.atan2(-bug.landing.dx,-bug.landing.dz)};
  clock(0,p);const start=field.near(p);
  assert.equal(start.site,bug);assert.equal(start.label,'あみを振る');
  p.heading+=Math.PI;
  await field.act(start,p);clock(360,p);assert.equal(log.length,0);assert.match(messages.at(-1),/すかっ/);
  clock(720,p);p.heading-=Math.PI;
  await field.act(start,p);await field.act(start,p);
  assert.equal(p.coastGesture.kind,'sweep');clock(380,p);await Promise.resolve();clock(700,p);
  assert.equal(log.length,1);assert.equal(log[0].spot,bug.spot);assert.ok(!bug.obj.visible);
  const holder=scene.getObjectByName('coast:held-field-tool');
  assert.ok(holder.visible);p.coastBedRest={kind:'bed'};clock(16,p);assert.ok(!holder.visible);delete p.coastBedRest;
  pantry.current.fieldTool='shovel';Object.assign(p,{x:rock.x,z:rock.z-38,heading:0});clock(16,p);
  await field.act(field.near(p),p);assert.equal(p.coastGesture.kind,'dig');
  pantry.current.fieldTool=null;clock(360,p);assert.equal(log.length,1);
  pantry.current.fieldTool='shovel';clock(1,p);await field.act(field.near(p),p);
  clock(380,p);await Promise.resolve();clock(700,p);
  assert.equal(log.length,2);assert.equal(log[1].spot,rock.spot);assert.ok(!rock.obj.visible);
  pantry.current.picked[rock.spot]-=tideInterval+1;clock(16,p);assert.ok(rock.obj.visible);
  stop.abort();assert.equal(trial.fieldGripContact,undefined);assert.ok(!holder.parent);
});
