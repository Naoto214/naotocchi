// Exercise the production event listeners with independent input and delivery clocks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function camera({ reducedMotion = true, presentation = null } = {}) {
  const listeners = {};
  const windowEvents = {}, viewportEvents = {};
  let now = 1000;
  let nextFrame = 0;
  const frames = new Map();
  const box = () => ({ left: 0, top: 0, width: 320, height: 568 });
  const frame = { contains: () => true, getBoundingClientRect: box };
  const stage = {
    closest: () => frame, contains: () => true, hasAttribute: () => true,
    style: {}, querySelector: () => null, getBoundingClientRect: box, dispatchEvent() {},
  };
  const world = { children: [] };
  const document = {
    readyState: 'loading',
    body: { dataset: { homeProduction: 'true', homeTerrain: 'true' }, className: 'region-forest' },
    getElementById: id => id === 'castStage' ? stage : { dataset: { homeFixed: 'true' } },
    querySelector: () => world,
    addEventListener: (name, cb) => { listeners[name] = cb; },
  };
  const window = {
    innerWidth: 320, innerHeight: 568, document,
    performance: { now: () => now },
    requestAnimationFrame(cb) { frames.set(++nextFrame, cb); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    NaotocchiHomeViewport: {residentPresentation:()=>presentation},
    visualViewport: { addEventListener(name,cb){viewportEvents[name]=cb;} },
    matchMedia: () => ({ matches: reducedMotion }), addEventListener(name,cb){windowEvents[name]=cb;},
    PointerEvent: class {}, CustomEvent: class {},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../home-pinch-zoom-v16.js'), 'utf8'), window);
  const api = window.NaotocchiHomeZoom;
  api.zoomAt(150, 200, 5);
  function event(type, id, timeStamp, delivered, x = id === 1 ? 100 : 140) {
    now = delivered;
    listeners[type]({ type, pointerType: 'touch', pointerId: id, isPrimary: id === 1, target: {},
      clientX: x, clientY: 240, timeStamp, cancelable: true, preventDefault() {} });
  }
  function begin(time, delivered) {
    event('pointerdown', 1, time, delivered);
    event('pointerdown', 2, time, delivered);
  }
  function animationFrame(frameStart, delivered) {
    now = delivered;
    const entry = [...frames].find(([, fn]) => fn.name === 'tick');
    assert.ok(entry, 'camera reset animation scheduled');
    frames.delete(entry[0]);
    entry[1](frameStart);
  }
  function checkLayout(){
    const entry=[...frames].find(([,fn])=>fn.name==='watch');
    assert.ok(entry,'zoomed camera monitors the fitted layout');
    frames.delete(entry[0]);entry[1](now);
  }
  return { api, event, begin, animationFrame, checkLayout, windowEvents, viewportEvents, zoom: () => api.state().zoom };
}

test('an actual change of camera origin, scale, or world dimensions invalidates an active zoom',()=>{
  for(const [part,field] of [['fit','x'],['fit','y'],['fit','scaleX'],['fit','scaleY'],['world','left'],['world','top'],['world','width'],['world','height']]){
    const fit={x:16,y:144,scaleX:0.95,scaleY:1.14,world:{left:16,top:0,width:358,height:688}};
    const c=camera({presentation:fit});
    c.checkLayout();assert.equal(c.zoom(),5);
    c.api.withNativeLayout(()=>{(part==='fit'?fit:fit.world)[field]+=1;});
    c.checkLayout();assert.equal(c.zoom(),1,part+'.'+field+' changed');
  }
});

test('window and visual viewport resize still end a held zoom',()=>{
  for(const owner of ['windowEvents','viewportEvents']){
    const c=camera();c[owner].resize();assert.equal(c.zoom(),1,owner);
  }
});

test('duration follows event timestamps even when down and up are delivered far apart or together', () => {
  for (const [hold, deliveryGap, expected] of [[60, 800, 1], [349, 660, 1], [350, 2, 5], [500, 3, 5]]) {
    const c = camera();
    c.begin(100, 800);
    c.event('pointerup', 2, 100 + hold, 800 + deliveryGap);
    assert.equal(c.zoom(), expected, `input ${hold} ms, delivery ${deliveryGap} ms`);
  }
});

test('cancel, a third finger, and missing or reversed event times cannot create a short tap', () => {
  for (const kind of ['cancel', 'third', 'reversed']) {
    const c = camera();
    c.begin(400, 600);
    if (kind === 'third') c.event('pointerdown', 3, 410, 610);
    c.event(kind === 'cancel' ? 'pointercancel' : 'pointerup', 2, kind === 'reversed' ? 390 : 420, 630);
    assert.equal(c.zoom(), 5, kind);
  }
  const c = camera();
  c.begin(undefined, 600);
  c.event('pointerup', 2, undefined, 1000);
  assert.equal(c.zoom(), 5);
});

test('pinch, pan, and a missed last move on release preserve the zoom', () => {
  for (const kind of ['pinch', 'pan', 'release-only']) {
    const c = camera();
    c.begin(100, 600);
    if (kind === 'pinch') c.event('pointermove', 2, 110, 610, 170);
    if (kind === 'pan') {
      c.event('pointermove', 1, 110, 610, 116);
      c.event('pointermove', 2, 120, 620, 156);
    }
    c.event('pointerup', 2, 160, 680, kind === 'release-only' ? 154 : kind === 'pinch' ? 170 : 156);
    assert.ok(c.zoom() > 1, kind);
  }
});

test('remaining single finger and a later new primary can recover after a cancellation', () => {
  const c = camera();
  c.begin(100, 400);
  c.event('pointercancel', 1, 120, 420);
  c.event('pointerup', 2, 125, 421);
  assert.equal(c.api.state().fingers, 0);
  c.begin(200, 480);
  c.event('pointerup', 1, 255, 1200);
  c.event('pointerup', 2, 255, 1201);
  assert.equal(c.zoom(), 1);
  assert.equal(c.api.state().fingers, 0);
});

test('events from an earlier use of the same pointer ID cannot move or release its replacement', () => {
  const c = camera();
  c.begin(300, 1000);
  c.event('pointermove', 2, 220, 1010, 200);
  c.event('pointerup', 2, 230, 1020);
  assert.equal(c.zoom(), 5);
  assert.equal(c.api.state().fingers, 2);
  c.event('pointerup', 2, 340, 1300);
  assert.equal(c.zoom(), 1);
});

test('reset keeps its 220ms cubic curve and bounds even with stale or future frame timestamps', () => {
  const c = camera({ reducedMotion: false });
  c.api.zoomAt(150, 200, 10);
  c.api.reset(true);
  c.animationFrame(150, 990);
  assert.equal(c.zoom(), 10, 'clock before start keeps the existing view');
  c.animationFrame(180, 1055);
  assert.equal(c.zoom(), 1 + 9 * 0.75 ** 3, 'a stalled earlier callback cannot overshoot 10x');
  c.animationFrame(9000, 1110);
  assert.equal(c.zoom(), 1 + 9 * 0.5 ** 3, 'a future frame timestamp cannot finish early');
  c.animationFrame(255, 1220);
  assert.equal(c.zoom(), 1, 'exactly 220ms elapsed');
});
