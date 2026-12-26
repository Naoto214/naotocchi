import test from 'node:test';
import assert from 'node:assert/strict';
import {shores} from '../../../art/coast/basin-survey-data.mjs';
import {basinPoint,basinSurvey,surveyedHeight,surveyedPoint} from '../../../art/coast/basin-survey.mjs';
import {toSeaChart,voyageNavigation} from '../../../art/coast/offshore-passage.mjs';

test('recorded dry ground and measured coastline have one elevation and scale',()=>{
  for(const [id,s] of Object.entries(shores)){
    for(const [z,shore,,heights] of s.rows){
      assert.equal(surveyedHeight(id,shore-2,z),null);
      assert.ok(Math.abs(surveyedHeight(id,shore,z)-heights[0])<.001);
      for(let i=1;i<=s.columns;i+=4){
        const x=shore+(s.maxX-shore)*i/s.columns;
        assert.ok(Math.abs(surveyedHeight(id,x,z)-heights[i])<.001);
      }
    }
  }
});

test('landings and ferry timetable share the same chart in both directions',()=>{
  const s=shores.sea,j=shores.jungle,last=j.pins.find(p=>p[0]==='jungle-landing');
  for(const outer of [false,true]){
    const nav=voyageNavigation(outer),home=outer?s.pins.find(p=>p[0]==='sea-landing').slice(2):s.near.landing;
    const a=basinSurvey({regionId:'sea'}, {x:home[0],z:home[1]},outer);
    const b=basinSurvey({regionId:'jungle'}, {x:last[2],z:last[3]},outer);
    assert.deepEqual(a.routes[0].points,b.routes[0].points);
    assert.deepEqual(a.routes[0].points[32].slice(0,2),Object.values(basinPoint(nav.position(true,.5))));
    for(const [map,region,landing] of [[a,'sea',home],[b,'jungle',last.slice(2)]]){
      const here=map.markers.find(p=>p.here),port=map.markers.find(p=>p.id===region+'-landing');
      assert.equal(here.x,port.x);assert.equal(here.z,port.z);
      assert.deepEqual({x:here.x,z:here.z},basinPoint(toSeaChart(region,...landing)));
    }
    assert.equal(a.channel.length,s.rows.length+j.rows.length);
    assert.equal(a.layers.length,0);
    assert.ok(!a.markers.some(p=>p.id==='memory_lake'));
  }
});

test('gondola car and native upper station keep their separate measured positions',()=>{
  const s=shores.sea,[x,z,h]=s.summit;
  const upper={regionId:'star_stop',gondolaUpper:true,spots:[{id:'stop',x:0,z:250}]};
  const a=basinSurvey(upper,{x:0,z:250});
  const [u,here]=[a.markers.find(p=>p.id==='upper-platform'),a.markers.find(p=>p.here)];
  assert.deepEqual([u.x,u.z,u.h],[here.x,here.z,here.h]);assert.equal(here.h,h/560);
  assert.notEqual(here.x,a.cables[0].at(-1)[0]);
  const away=basinSurvey(upper,{x:-40,z:390}).markers.find(p=>p.here);
  const moved=surveyedPoint('sea',x-40,z+140,h);
  assert.deepEqual([away.x,away.z],[moved.x,moved.z]);
});

test('the approved deep-sea mouth starts directly beneath the physical cave and preserves local steps',()=>{
  const rock=shores.sea.pins.find(p=>p[0]==='seacave');
  const world={regionId:'deepsea',spots:[{id:'reef',x:0,z:250}]};
  const a=basinSurvey(world,{x:0,z:250}), b=basinSurvey(world,{x:-210,z:460});
  assert.deepEqual(a.layers.map(l=>l.marker.id),['deep-reef']);
  const home=a.markers.find(p=>p.here), walked=b.markers.find(p=>p.here);
  assert.deepEqual([home.x,home.z,home.h],Object.values(surveyedPoint('sea',rock[2],rock[3],-1600)));
  assert.deepEqual([walked.x,walked.z,walked.h],Object.values(surveyedPoint('sea',rock[2]-210,rock[3]+210,-1600)));
  assert.ok(!a.markers.some(p=>p.id==='upper-platform'||p.id==='memory_lake'));
});

test('only a pedestrian on the real pier or ramp pins both maps to its walking height',async()=>{
  const [{atlasLocal},{default:harnessModule}]=await Promise.all([
    import('../../../art/coast/relief.mjs'),import('../../../tests/helpers/runtime-harness.cjs')
  ]);
  const h=harnessModule.harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod,registry=M.buildRegistry();
  for(const region of ['sea','jungle']){
    const {world}=M.createSimulation({regionId:region,registry,world3d:true});
    const d=world.harbour.dock;
    const scenarios=[
      [d.end,d.z+d.halfWidth,d.height],
      [d.end-.01,d.z,null],
      [(d.end+d.ramp)/2,d.z+d.halfWidth+.01,null],
      [(d.ramp+d.land)/2,d.z,d.height/2],
      [d.land,d.z,0],
      [d.land+.01,d.z,null]
    ];
    for(const [x,z,expected] of scenarios){
      const player={x,z},height=M.harbourDeckY(M.pierAtZ(world.harbour,z),x,z);
      assert.equal(height,expected);
      const local=atlasLocal({world,player,shore:M.shoreX,ground:()=>0,walkingPierHeight:height});
      const shared=basinSurvey(world,player,true,{},height);
      for(const model of [local,shared]){
        const here=model.markers.find(m=>m.here);
        assert.equal(here.h,expected===null?undefined:expected/560);
      }
    }
    // Voyage uses its own timeline pin, never the on-foot elevation override.
    const player=world.harbour.landing;
    assert.equal(basinSurvey(world,player,true).markers.find(m=>m.here).h,undefined);
  }
});
