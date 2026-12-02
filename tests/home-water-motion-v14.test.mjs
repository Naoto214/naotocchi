import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWaterOffset} from '../home-environment/living/painted-water-v14.mjs';

const offset = (region, depth, wind = 1, time = 8) => sampleWaterOffset(region, depth, time, wind, 'sunny', 'day', 'summer');
const distance = ({x,y}) => Math.hypot(x,y);

test('sheltered deep water follows its current independently of surface gusts', () => {
  assert.deepEqual(offset('deepsea', .7, .2), offset('deepsea', .7, 1.6));
  assert.notDeepEqual(offset('deepsea', .7), offset('deepsea', .7, 1, 14));
});

test('a gust changes the nearshore displacement without moving the horizon', () => {
  assert.ok(distance(offset('sea', .8, 1.5)) > distance(offset('sea', .8, .2)));
  assert.deepEqual(offset('sea', 0, 1.5), {x:0,y:0});
});

test('distant water and the quiet morning lake keep their scale', () => {
  assert.ok(distance(offset('mountain', .8)) < .5);
  assert.ok(distance(sampleWaterOffset('memory_lake', .8, 8, 1, 'sunny', 'morning', 'summer')) < distance(offset('memory_lake', .8)));
});
