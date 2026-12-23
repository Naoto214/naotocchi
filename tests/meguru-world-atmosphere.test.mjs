import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClimate } from '../home-environment/home-climate.mjs';
import { localAir, roofSnowDepth } from '../world-atmosphere.mjs';

test('海風は地域境界で補間され、手動の無風と夜間の星空を再現できる', () => {
  const regions = { sea: { climate: 'mild-coast' }, jungle: { climate: 'tropical' } };
  const geo = { regions }, clock = createClimate(214);
  const env = { time: 'night', weather: 'sunny', season: 'summer' };
  const sample = progress => localAir(env, { corridor: true, chartFrom: 'sea', corridorTo: 'jungle', progress }, geo, clock, 6, { wind: 1 });
  assert.equal(sample(0).wind, 1.25);
  assert.equal(sample(1).wind, .72);
  assert.equal(sample(.5).wind, (.72 + 1.25) / 2);
  assert.equal(sample(0).layers.twinkle, 1);
  assert.equal(sample(1).layers.twinkle, 0);
  assert.equal(localAir(env, { regionId:'sea' }, geo, clock, 6, { wind:0 }).wind, 0);
});

test('降雪のある山と積雪しないジャングルはホームの降水判定を共有する', () => {
  const env = { time: 'day', weather: 'snow', season: 'winter' };
  const sample = regionId => localAir(env, {regionId}, {}, createClimate(1), 10);
  assert.equal(sample('mountain').layers.precipitation, 'snow');
  assert.equal(sample('jungle').layers.precipitation, null);
  assert.equal(sample('deepsea').layers.precipitation, null);
});

test('積雪の厚みは亜寒帯・高山・温帯を区別し、海岸と熱帯の屋根には積もらない', () => {
  assert.equal(roofSnowDepth('alpine', 'winter', null), 4.5);
  assert.equal(roofSnowDepth('subarctic', 'autumn', null), 4.5);
  assert.equal(roofSnowDepth('temperate', 'winter', 'snow'), 2.8);
  assert.equal(roofSnowDepth('temperate', 'winter', 'rain'), 0);
  for (const climate of ['tropical', 'arid', 'mild-coast']) {
    assert.equal(roofSnowDepth(climate, 'winter', 'snow'), 0);
  }
});

test('海岸では波と距離が波音だけに作用し、雨密度は描画と雨音で共通', async () => {
  const { shorelinePulse, waterPresence } = await import('../world-atmosphere.mjs');
  const { soundscape } = await import('../home-environment/ambience/mix.mjs');
  const env = { region: 'sea', season: 'summer', time: 'evening', weather: 'rain' };
  const air = localAir(env, { regionId: 'sea' }, {}, createClimate(214), 12);
  assert.equal(air.rain, air.density);
  const sample = (distance, time) => soundscape({env, air: {
    ...air, water: waterPresence(distance), shore: .5 + .5 * shorelinePulse(time)
  }});
  assert.ok(sample(10, 1).level > 3 * sample(1200, 1).level);
  assert.equal(sample(10, 1).rainLevel, sample(1200, 1).rainLevel);
  assert.notEqual(sample(10, 1).level, sample(10, 3).level);
  assert.equal(localAir({...env, weather:'sunny'}, {regionId:'sea'}, {}, createClimate(214), 12).rain, 0);
});
