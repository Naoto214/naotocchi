const assert = require('node:assert/strict');
const { test } = require('node:test');
const { harness } = require('./helpers/runtime-harness.cjs');

function home() {
  const h = harness({ deterministic: true });
  const s = h.api.state();
  Object.assign(s, { stage: 'growing', speciesLine: 'dog', stageIndex: 2, hunger: 80, happiness: 80, health: 100 });
  s.lifetime.money = 5000;
  return { h, s };
}

test('pillow protects sleeping meters during absence and keeps the full-poop penalty on the home screen', () => {
  for (const [sleeping, item, expected] of [[true, 'sleepboost1', 80], [true, null, 50], [false, 'sleepboost1', 50]]) {
    const { h, s } = home();
    s.isSleeping = sleeping;
    s.lifetime.equippedItemId = item;
    s.poopCount = 4;
    h.api.applyOfflineProgress(1 + 30 * 60000, 1);
    assert.deepEqual([s.hunger, s.happiness, s.poopCount], [expected, expected, 4]);
    if (sleeping && item) {
      h.api.tick();
      assert.deepEqual([s.hunger, s.happiness], [80, 79.75]);
    }
  }
});

test('letter applies on successful purchase and re-equip only, respecting mismatches and existing danger recovery', () => {
  const { h, s } = home();
  s.partner = { id: 'grove_deer', label: 'こだちのシカ', affection: 42, bondCount: 0 };
  const toggle = () => h.api.buyOrEquipShopItem('partner1');
  s.lifetime.money = 4999;
  toggle();
  assert.equal(s.partner.affection, 42);
  s.lifetime.money = 5000;
  toggle();
  assert.equal(s.partner.affection, 60);
  assert.equal(s.lifetime.money, 0);
  for (const [before, mismatch, equipped, next] of [
    [25.01, false, 25.01, 25.01], [26, false, 60, 60], [59.99, false, 60, 60], [60, false, 60, 60],
    [92, false, 92], [25, false, 25, 100], [42, true, 42], [25, true, 25, 100],
  ]) {
    Object.assign(s.partner, { affection: before, mismatched: mismatch });
    toggle();
    assert.equal(s.partner.affection, before, 'removing the letter');
    toggle();
    assert.equal(s.partner.affection, equipped, 're-equipping the letter');
    h.api.decayRelationship();
    if (next === undefined) assert.ok(s.partner.affection < equipped);
    else assert.equal(s.partner.affection, next);
    assert.equal(s.partner.bondCount, 0);
    assert.equal(s.partner.mismatched, mismatch);
  }
});

test('badge covers all 26 current companions, including rare companions, independently on each equip', () => {
  const { h, s } = home();
  const roster = [...h.api.normalCompanions, ...h.api.rareCompanions];
  assert.equal(roster.length, 26);
  const levels = [25, 25.01, 26, 42, 59.99, 60, 84];
  s.companions = roster.map(({ id }, i) => ({ id, bond: levels[i % levels.length] }));
  const expected = [25, 25.01, 60, 60, 60, 60, 84];
  h.api.buyOrEquipShopItem('bond1');
  assert.deepEqual(s.companions.map(c => c.bond), roster.map((_, i) => expected[i % expected.length]));
  h.api.decayCompanionBonds();
  assert.equal(s.companions[0].bond, 100);
  s.companions.forEach(c => { c.bond = 42; });
  h.api.buyOrEquipShopItem('bond1');
  assert.ok(s.companions.every(c => c.bond === 42));
  h.api.buyOrEquipShopItem('bond1');
  assert.ok(s.companions.every(c => c.bond === 60));
  h.api.buyOrEquipShopItem('bond1');
  h.api.buyOrEquipShopItem('bond1');
  assert.ok(s.companions.every(c => c.bond === 60));
  assert.equal(s.lifetime.money, 0);
});

test('loading an earlier save with a badge already equipped does not trigger an equip bonus', () => {
  const old = require('./fixtures/saves/real/v5-pre-items-v2.json');
  const raw = { ...old, companions: [{ id: 'cat_friend', bond: 42 }],
    lifetime: { ...old.lifetime, equippedItemId: 'bond1', ownedShopItems: ['bond1'] } };
  const storage = { getItem: key => key === 'naotocchi-save-v1' ? JSON.stringify(raw) : null, setItem() {}, removeItem() {} };
  const h = harness({ deterministic: true, resume: true, storage });
  const s = h.api.state();
  assert.equal(s.lifetime.equippedItemId, 'bond1');
  assert.equal(s.companions[0].bond, 42);
  h.api.decayCompanionBonds();
  assert.equal(s.companions[0].bond, 42);
  h.api.buyOrEquipShopItem('bond1');
  h.api.buyOrEquipShopItem('bond1');
  assert.equal(s.companions[0].bond, 60);
});
