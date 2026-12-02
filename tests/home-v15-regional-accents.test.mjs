import assert from 'node:assert/strict';
import test from 'node:test';
import {REGIONAL_DETAILS} from '../home-environment/v15/regional-details.mjs';
import {regionStrength, detailAnchors} from '../home-environment/v15/regional-accents.mjs';

const scene=(region,time='day',season='summer')=>({region,time,season});
test('mist settles in a quiet morning lake and disperses in a stiff wind',()=>{
 const lake=scene('memory_lake','morning');
 assert.ok(regionStrength(lake,'sunny',.2)>regionStrength(lake,'sunny',1.5));
 assert.equal(regionStrength(scene('memory_lake','night'),'sunny',.2),0);
});
test('cold deserts and rain do not produce the sun-heated mirage',()=>{
 for(const [time,season,weather] of [['day','winter','sunny'],['night','summer','sunny'],['day','summer','rain']]){
  assert.equal(regionStrength(scene('desert',time,season),weather,1),0);
 }
 assert.ok(regionStrength(scene('desert'),'sunny',.6)>0);
});
test('all seasonal habitat tables stay in painting coordinates',()=>{
 const regions=['forest','countryside','river_lake','mountain','home','city','jungle','snow','desert','sea','deepsea','memory_lake','star_stop'];
 assert.deepEqual(Object.keys(REGIONAL_DETAILS).sort(),[...regions].sort());
 for (const rows of Object.values(REGIONAL_DETAILS)) assert.equal(rows.length,16);
 for(const region of regions) for(const season of ['spring','summer','autumn','winter'])for(const time of ['morning','day','evening','night']){
  const points=detailAnchors(scene(region,time,season));
  assert.ok(Array.isArray(points));
  for(const [x,y] of points) assert.ok(x>=0 && x<320 && y>=0 && y<480);
 }
});
