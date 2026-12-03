import assert from 'node:assert/strict';
import test from 'node:test';
import {createHomeWorld} from '../home-production-world.mjs';

test('the production forest shares its centered art cover with visible ground and retains the original family seats', () => {
  const host = {left: 0, top: 0, width: 393, height: 695};
  const stage = {left: 16, top: 145, width: 361, height: 380};
  const presentation = {x: 16, y: 145, scaleX: 1, scaleY: 1, landscape: false};
  const stageNode = {getBoundingClientRect: () => stage};
  const draws = [];
  class Image {
    naturalWidth = 1024;
    naturalHeight = 1536;
    set src(path) { this.url = '/' + path; this.onload(); }
    get src() { return this.url; }
  }
  const context = {
    setTransform() {}, fillRect() {},
    drawImage(image, ...rect) { if (image instanceof Image) draws.push([image.src, rect]); }
  };
  const document = {
    body: {dataset: {homeViewportVersion: '12', homeTinyOverview: 'true', homeDisplayVersion: '18'}, style: {setProperty() {}}},
    getElementById: () => stageNode,
    querySelector: () => ({getBoundingClientRect: () => ({bottom: stage.top + stage.height})}),
    createElement: () => ({style: {}, dataset: {}, getContext: () => context, remove() {}})
  };
  const window = {
    Image, innerWidth: host.width, innerHeight: host.height, NaotocchiEnvironmentSeed: 214,
    NaotocchiHomeViewport: {residentPresentation: () => presentation}
  };
  const container = {getBoundingClientRect: () => host, appendChild() {}};
  const world = createHomeWorld({window, document, container});
  try {
    world.setEnvironment({region: 'forest', season: 'summer', time: 'day', weather: 'sunny'});
    const nav = world.navigation(stage);
    assert.equal(world.navigation(stage), nav);
    assert.equal(nav.staticGeometry, true);
    const width = host.height / 1.5;
    const left = (host.width - width) / 2;
    world.draw(0, {reducedMotion: true, tier: 4});
    assert.deepEqual(draws, [['/assets/home-seasons/summer/forest-day.webp', [left, 0, width, host.height]]]);
    assert.deepEqual(nav.visibleGround.point({x: 100, y: 70}), {
      x: (stage.left + 100 - left) / width, z: (stage.top + 70) / host.height
    });
    for (const [index, count, x, z] of [[0, 28, .54, .76], [1, 4, .73, .43], [1, 28, .765, .394], [27, 28, .515, .666]]) {
      assert.deepEqual(nav.initialPoint(index, count), nav.project({x, z}));
    }
  } finally {
    world.destroy();
  }
});
