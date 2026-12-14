const assert = require('node:assert/strict');
const { test } = require('node:test');
const { harness } = require('./helpers/runtime-harness.cjs');

for (const days of [365, 1000, 3650, 36500]) {
  test(`reopening a saved life after ${days} days preserves care and consumes the absence once`, () => {
    const data = new Map();
    const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
    const open = () => harness({ deterministic: true, storage, resume: true });
    const first = open();
    Object.assign(first.api.state(), {stage:'growing', speciesLine:'dog', ageTicks:600, hunger:78, happiness:61,
      energy:35, health:82, growth:6, isSleeping:true, isSick:true, poopCount:2, boostTicks:8, deathMeter:3});
    first.api.saveState();
    const key = 'naotocchi-save-v1';
    const saved = JSON.parse(data.get(key));
    const fields = ['ageTicks','stage','speciesLine','stageIndex','growth','hunger','happiness','energy','health',
      'isSleeping','isSick','poopCount','boostTicks','deathMeter'];
    saved.savedAt -= days * 86400000;
    data.set(key, JSON.stringify(saved));
    const resumed = open();
    for (const field of fields) assert.deepEqual(resumed.api.state()[field], saved[field], field);
    assert.equal(resumed.get('storyFlashText').textContent, days + '日も留守番してたよ！久しぶり！');
    const logs = open().api.state().lifeLog.filter(entry => entry.text.startsWith('るすばん'));
    assert.equal(logs.length, 1);
    assert.equal(logs[0].text, 'るすばん：' + days + '日');
  });
}
