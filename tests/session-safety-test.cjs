const assert = require('node:assert/strict');
const { test } = require('node:test');
const { harness } = require('./helpers/runtime-harness.cjs');

// RH-9 Session Safety(Roadmap §8.1 の 共通の 芯・§8.2・待ち時間の 上限)。
// かくれた タブは すすまない → もどったら とじて いた ときと 同じ るすの 処理を 1 回だけ、
// 離れていた 時間は 打ち切らずに あらわす、複数タブは あとから ひらいた ほうが 引きつぐ。
const SAVE = 'naotocchi-save-v1';
const MIN = 60 * 1000;
function storageWith(entries = []) {
  const data = new Map(entries);
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}
function growing(h) {
  Object.assign(h.api.state(), { stage: 'growing', speciesLine: 'dog', ageTicks: 600, hunger: 90, happiness: 90, energy: 60, health: 100, isSleeping: false, isSick: false });
  h.api.saveState();
  return h.api.state();
}
const hide = (h) => { h.document.visibilityState = 'hidden'; h.dispatch(h.document, 'visibilitychange', { bubbles: false }); };
const show = (h) => { h.document.visibilityState = 'visible'; h.dispatch(h.document, 'visibilitychange', { bubbles: false }); };
const lastLog = (s) => Array.from(s.lifeLog || [], (e) => e.text).filter((t) => t.startsWith('るすばん'));

test('a hidden tab does not tick, age, or run encounters / moments / idle talk', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  const before = { ageTicks: s.ageTicks, hunger: s.hunger, envMoments: s.lifetime.envMoments || 0, log: s.lifeLog.length };
  hide(h);
  // harness は 起動時の タイマーを 消し、setInterval(loop) も うごかない ので、ここで 始めて loop を 直接 よぶ(3 秒ごと × 3 時間)
  h.api.scheduleCompanionEncounter(); h.api.scheduleEnvironmentMoment(); h.api.scheduleIdleGreeting();
  for (let i = 0; i < 3600; i++) { h.api.loop(); h.advance(3000); }
  assert.equal(s.ageTicks, before.ageTicks, 'no aging while hidden');
  assert.equal(s.hunger, before.hunger, 'no meter change while hidden');
  assert.equal(s.lifetime.envMoments || 0, before.envMoments, 'no environment moment while hidden');
  assert.equal(h.api.isAnyMenuOverlayOpen(), false, 'no companion invite (or any overlay) while hidden');
  assert.equal(s.lifeLog.length, before.log);
  // 見える ように なれば いつもどおり おこる(テストが タイマーを ほんとうに うごかして いる ことの 確認)
  show(h);
  for (let i = 0; i < 3600 && !h.api.isAnyMenuOverlayOpen() && !(s.lifetime.envMoments > before.envMoments); i++) { s.hunger = 90; s.happiness = 90; h.advance(3000); }
  assert.ok(h.api.isAnyMenuOverlayOpen() || s.lifetime.envMoments > before.envMoments, 'visible: an encounter or a moment happens');
});

test('coming back records one absence and preserves care meters', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  const age = s.ageTicks;
  hide(h);
  h.advance(3 * 60 * MIN);
  show(h);
  assert.equal(s.ageTicks, age, 'absence never ages');
  assert.equal(s.hunger, 90);
  assert.deepEqual(lastLog(s), ['るすばん：3時間']);
  // もう一度 見えても 2 回目は ない
  show(h);
  assert.deepEqual(lastLog(s), ['るすばん：3時間']);
});

test('a minute away records a reunion without hunger changes', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  hide(h); h.advance(MIN); show(h);
  assert.equal(s.hunger, 90);
  assert.deepEqual(lastLog(s), ['るすばん：1分']);
});

test('absence time is recorded without a cap (days and hours), and care stays paused', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  hide(h);
  h.advance((7 * 24 + 3) * 60 * MIN);
  show(h);
  assert.deepEqual(lastLog(s), ['るすばん：7日3時間']);
  assert.equal(s.hunger, 90);
  assert.equal(s.stage, 'growing');
  const h2 = harness({ deterministic: true }), s2 = growing(h2);
  hide(h2); h2.advance(2 * 24 * 60 * MIN); show(h2);
  assert.deepEqual(lastLog(s2), ['るすばん：2日']);
});

test('closing and reopening still uses savedAt (the closed path is unchanged)', () => {
  const storage = storageWith();
  const a = harness({ deterministic: true, storage }); growing(a);
  const raw = JSON.parse(storage.getItem(SAVE));
  raw.savedAt -= 45 * MIN;
  storage.setItem(SAVE, JSON.stringify(raw));
  const b = harness({ deterministic: true, storage, resume: true });
  assert.deepEqual(lastLog(b.api.state()), ['るすばん：45分']);
});

test('two tabs: the tab opened later takes over; the older tab stops writing and shows the notice', () => {
  const storage = storageWith();
  const a = harness({ deterministic: true, storage }); growing(a);
  a.api.state().lifetime.money = 111; a.api.saveState();
  const b = harness({ deterministic: true, storage, resume: true });
  const fromB = storage.getItem(SAVE);
  assert.equal(JSON.parse(fromB).lifetime.money, 111);
  a.api.state().lifetime.money = 999; a.api.saveState();
  assert.equal(storage.getItem(SAVE), fromB, 'the older tab does not overwrite');
  assert.match(a.api.getMessage(), /別のタブで開いています/);
  a.advance(3000);
  assert.equal(storage.getItem(SAVE), fromB, 'nor on the next tick');
  b.api.state().lifetime.money = 222; b.api.saveState();
  assert.equal(JSON.parse(storage.getItem(SAVE)).lifetime.money, 222, 'the newer tab keeps saving');
  assert.ok(JSON.parse(storage.getItem(SAVE)).lifetime.saveRevision > JSON.parse(fromB).lifetime.saveRevision);
});

test('two tabs: another tab\'s write (storage event) makes this tab read-only immediately, even with a lower revision', () => {
  const storage = storageWith();
  const a = harness({ deterministic: true, storage }); growing(a);
  a.dispatch(a.window, 'storage', { key: SAVE, newValue: '{"lifetime":{"saveRevision":1}}', bubbles: false });
  const before = storage.getItem(SAVE);
  a.api.saveState();
  assert.equal(storage.getItem(SAVE), before);
  assert.match(a.api.getMessage(), /別のタブで開いています/);
  // ほかの キー・消去(newValue null)では 止まらない
  const c = harness({ deterministic: true, storage: storageWith() }); growing(c);
  c.dispatch(c.window, 'storage', { key: 'other', newValue: 'x', bubbles: false });
  c.dispatch(c.window, 'storage', { key: SAVE, newValue: null, bubbles: false });
  c.api.state().lifetime.money = 5; c.api.saveState();
  assert.doesNotMatch(c.api.getMessage(), /別のタブ/);
});

test('waits written by a clock in the future are clamped to their real length', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  const now = Date.parse('2026-09-16T12:00:00Z');
  s.gamePassReadyAt = now + 365 * 24 * 60 * MIN;
  h.api.render();
  assert.ok(s.gamePassReadyAt <= now + 5000 + 10, `gamePassReadyAt ${s.gamePassReadyAt - now}`);
  s.itemLife.temporaryForm = { line: 'cat', index: 2, expiresAt: now + 365 * 24 * 60 * MIN, originLine: 'dog', originIndex: h.api.currentFormStageIndex() };
  assert.equal(h.api.currentVisualForm().line, 'cat');
  assert.ok(s.itemLife.temporaryForm.expiresAt <= now + 5 * MIN + 10, 'temporary form clamped to 5 minutes');
  // ふつうの 値は そのまま
  s.gamePassReadyAt = now + 2000; h.api.render();
  assert.equal(s.gamePassReadyAt, now + 2000);
});

test('boot marks itself finished for the index.html rescue guard', () => {
  const h = harness({ deterministic: true });
  assert.equal(require('node:vm').runInContext('globalThis.__naotocchiBooted', h.sandbox), true);
});

test('reunion text follows elapsed wall time across a suspended page', () => {
  for (const [minutes, expected] of [
    [1, '1分'], [30, '30分'], [180, '3時間'], [200, '3時間20分'],
    [1380, '23時間'], [1440, '1日'], [3180, '2日と5時間'],
    [4320, '3日'], [10080, '7日'], [43200, '30日も'],
    [144000, '100日も'], [525600, '365日も'],
    [1000 * 1440, '1000日も'], [3650 * 1440, '3650日も'], [36500 * 1440, '36500日も'],
  ]) {
    const h = harness({ deterministic: true }), s = growing(h);
    hide(h);
    const departure = s.savedAt;
    h.advance(minutes * MIN);
    h.dispatch(h.window, 'pagehide', { bubbles: false });
    assert.equal(s.savedAt, departure);
    h.document.visibilityState = 'visible';
    h.dispatch(h.window, 'pageshow', { bubbles: false });
    const suffix = minutes >= 144000 ? '久しぶり！' : minutes >= 10080 ? '会えてうれしい！' : '';
    assert.equal(h.get('storyFlashText').textContent, expected + '留守番してたよ！' + suffix);
    show(h);
    assert.equal(lastLog(s).length, 1);
  }
});

test('screen lock pauses sleep recovery and care ticks until the home is visible', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  Object.assign(s, {isSleeping:true, energy:35, isSick:true});
  hide(h);
  h.api.recoverSleepStep();
  h.api.tick();
  assert.equal(s.energy, 35);
  assert.equal(s.ageTicks, 600);
  show(h);
  assert.equal(s.energy, 35);
  h.api.recoverSleepStep();
  assert.ok(s.energy > 35);
});

test('a minigame ending during screen lock cannot reward or penalize the pet', () => {
  const h = harness({ deterministic: true }), s = growing(h);
  h.api.startMinigame({id:'background-result',start(){}},{intro:false});
  const meters = () => [s.hunger, s.happiness, s.energy, s.growth, s.lifetime.money, s.lifetime.minigamesPlayed];
  const before = meters();
  hide(h);
  h.api.finishMinigame(20);
  show(h);
  assert.deepEqual(meters(), before);
});

test('a departing page saves newly earned achievements without starting their notifications', () => {
  const storage = storageWith();
  const h = harness({ deterministic: true, storage });
  const s = h.api.state();
  s.ageTicks = 10 * 20;
  assert.ok(!s.achievementsUnlocked.includes('age-10'));
  const previousNotice = h.get('storyFlashText').textContent;
  h.dispatch(h.window, 'pagehide', { bubbles: false });
  assert.ok(JSON.parse(storage.getItem(SAVE)).achievementsUnlocked.includes('age-10'));
  assert.equal(h.get('storyFlashText').textContent, previousNotice);
});
