import test from 'node:test';
import assert from 'node:assert/strict';
import {createWildlife} from '../home-environment/living/wildlife.mjs';
import {habitats} from '../home-environment/living/wildlife-habitats.mjs';

const rect = {left:0, top:0, width:1024, height:1536};

// Only path identity and animal placements are relevant to encounter scheduling.
globalThis.Path2D = class {
  moveTo(x,y) { this.firstPoint = [x,y]; }
  lineTo() {}
  closePath() {}
};

class EncounterRecorder {
  constructor(region) {
    this.habitats = habitats[region];
    this.stack = [];
    this.globalAlpha = 1;
  }
  save() { this.stack.push([this.zone,this.globalAlpha]); }
  restore() { [this.zone,this.globalAlpha] = this.stack.pop(); }
  clip(path) {
    const [x,y] = path.firstPoint;
    this.zone = this.habitats.find(h => h.zone[0][0]*rect.width === x && h.zone[0][1]*rect.height === y);
    assert.ok(this.zone);
  }
  translate() { if (this.zone) this.frame.push(this.zone); }
  scale() {} rotate() {} beginPath() {} moveTo() {} lineTo() {} ellipse() {}
  bezierCurveTo() {} quadraticCurveTo() {} closePath() {} fill() {} stroke() {}
}

function observe(region, tier = 0, changes = {}) {
  const env = {region, season:'summer', time:'day', weather:'sunny', ...changes};
  const paint = createWildlife(7493);
  const ctx = new EncounterRecorder(region);
  const encounters = new Set();
  let peak = 0;
  for (let sec=0; sec<1000; sec++) {
    ctx.frame = [];
    paint(ctx,rect,env,sec,tier);
    assert.equal(ctx.stack.length,0);
    peak = Math.max(peak,ctx.frame.length);
    const tracks = [...new Set(ctx.frame)].map(h => {
      if (region === 'deepsea' && h.kind === 'fish') return h.zone[0][1] < .3 ? 'far fish' : 'near fish';
      return h.kind;
    });
    encounters.add(tracks.sort().join('+'));
  }
  return {encounters,peak};
}

test('both coastal habitats can be occupied together', () => {
  assert.ok(observe('sea').encounters.has('bird+fish'));
});

test('a near-water school may pass below jellyfish or a separate distant school', () => {
  const {encounters} = observe('deepsea');
  assert.ok(encounters.has('jelly+near fish'));
  assert.ok(encounters.has('far fish+near fish'));
  assert.ok(encounters.has(''));
});

test('crowd limits fall with the rendering budget and reduced motion suppresses visitors', () => {
  const limits = [6,3,2,0];
  for (let tier=0; tier<limits.length; tier++) {
    const {peak} = observe('deepsea',tier);
    assert.ok(peak <= limits[tier]);
    assert.equal(peak > 0,tier < 3);
  }
  assert.equal(observe('deepsea',0,{reducedMotion:true}).peak,0);
  assert.equal(observe('home',0,{weather:'rain'}).peak,0);
});
