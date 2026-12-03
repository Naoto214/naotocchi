import assert from 'node:assert/strict';
import test from 'node:test';
import {fallTrack, foliageResponse, shadowStrength} from '../home-environment/v14/atmosphere.mjs';

test('precipitation follows wind, maintains continuity, and changes lane between descents', () => {
  for (const kind of ['rain','snow']) {
    const still = fallTrack(kind, 17, 4, 0);
    const gale = fallTrack(kind, 17, 4, 1.5);
    assert.ok(gale.slope > still.slope);
    assert.notEqual(gale.x, still.x);
    assert.ok(Math.abs(gale.x - fallTrack(kind,17,4.001,1.5).x) < .005);
    const next = fallTrack(kind,17,4 + gale.duration,1.5);
    assert.ok(Math.abs(next.y - gale.y) < 1e-9);
    assert.ok(Math.abs(next.x - gale.x) > .01);
  }
});

test('cloud relief leaves clear sky, closed overcast, interiors and fantasy scenes alone', () => {
  for (const region of ['home','deepsea','star_stop']) assert.equal(shadowStrength(region,'day',.55),0);
  assert.equal(shadowStrength('mountain','day',0),0);
  assert.equal(shadowStrength('mountain','day',1),0);
  assert.ok(shadowStrength('mountain','day',.55) > shadowStrength('mountain','night',.55));
  assert.ok(shadowStrength('mountain','day',.55) < .2);
});

test('snow-laden winter tips respond less than summer foliage; forest summer B2 is preserved', () => {
  assert.equal(foliageResponse({region:'forest',season:'summer',weather:'sunny'}),1);
  assert.ok(foliageResponse({region:'snow',season:'winter',weather:'snow'}) < .75);
  assert.equal(foliageResponse({region:'deepsea',season:'winter',weather:'snow'}),1);
});

test('dry dune sand lifts in separated gusts above the wind threshold', async () => {
  const {sandActivity} = await import('../home-environment/v14/dune-sand.mjs');
  const scene = {region:'desert',season:'summer',time:'day'};
  const values = Array.from({length:210},(_,i)=>sandActivity(scene,'sunny',1.45,i/2,.3));
  assert.ok(values.some(x=>x===0) && Math.max(...values)>.7);
  for (const weather of ['rain','snow']) assert.equal(sandActivity(scene,weather,1.45,14,0),0);
  assert.equal(sandActivity(scene,'sunny',.6,14,0),0);
  assert.equal(sandActivity({...scene,region:'sea'},'sunny',1.45,14,0),0);
});
