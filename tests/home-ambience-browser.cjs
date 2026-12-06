// Run against a served production package: node tests/home-ambience-browser.cjs http://127.0.0.1:8000/
const assert = require('node:assert/strict');
const playwright = require('playwright');
const base = new URL(process.argv[2]).href;
const regions = {
  home: 'room', forest: 'leaves', countryside: 'meadow', river_lake: 'brook', mountain: 'ridge',
  city: 'traffic', jungle: 'jungle', snow: 'snow', desert: 'sand', sea: 'surf',
  deepsea: 'abyss', memory_lake: 'lake', star_stop: 'stars',
};

function observePlayback() {
  const names = new WeakMap();
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (...args) {
    this.addEventListener('load', () => {
      if (this.responseType === 'arraybuffer' && this.response) names.set(this.response, this.responseURL);
    });
    return open.apply(this, args);
  };
  const decode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = function (bytes, ...args) {
    const result = decode.call(this, bytes, ...args);
    const url = names.get(bytes);
    if (url) result.then(buffer => names.set(buffer, url), () => {});
    return result;
  };
  const voices = [];
  const run = AudioBufferSourceNode.prototype.start;
  window.qaAudio = {voices, strips: [], taps: 0, active(name) { return voices.some(v => v.name === name && !v.ended); }};
  const oscillatorStart = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    // The regular button tap uses a square wave. Its pitch is scheduled on the audio clock.
    if (this.type === 'square') window.qaAudio.taps++;
    return oscillatorStart.apply(this, args);
  };
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = run.apply(this, args);
    const url = names.get(this.buffer);
    const name = url ? new URL(url).pathname.split('/').pop().replace(/\.mp3$/, '') : this.loopEnd > 0 ? 'BGM' : null;
    if (name) {
      const live = window.NaotocchiHomeSoundscape?.();
      const voice = { name, ended: false, region: live?.env.region, wind: live?.air.wind };
      voices.push(voice);
      this.addEventListener('ended', () => { voice.ended = true; });
      window.qaAudio.context = this.context;
    }
    return result;
  };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
    const result = draw.call(this, image, ...args);
    if (args[0] === 46 && image.src?.includes('/assets/ambience-motion/')) {
      const transform = this.getTransform();
      const strike = window.NaotocchiHomeChimeStrike;
      window.qaAudio.strips.push({angle: Math.atan2(transform.b, transform.a), at: window.NaotocchiHomeSoundscape?.()?.air.at, strike: strike?.at});
      if (window.qaAudio.strips.length > 250) window.qaAudio.strips.shift();
    }
    return result;
  };
}

// Hold one imported dependency across navigation, before the player can attach listeners.
async function checkAmbienceStartup(browser, engine) {
  for (const restore of ['cancelled navigation', 'pageshow']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [], recordings = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (request.url().includes('/assets/ambience/')) recordings.push(request.url());
    });
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route('**/home-environment/ambience/calls.mjs', async route => {
      await held;
      await route.continue();
    });
    await page.addInitScript(() => localStorage.setItem('naotocchi-save-v1', JSON.stringify({
      stage:'growing', speciesLine:'dog', ageTicks:12, lastSavedAt:Date.now(), regionId:'sea',
      lifetime:{seasonMode:'summer', timeMode:'day', weatherMode:'sunny'},
    })));
    await page.addInitScript(observePlayback);
    try {
      await page.goto(base);
      await page.waitForFunction(() => window.NaotocchiHomeSoundscape?.()?.env.region === 'sea');
      const requested = page.waitForRequest('**/home-environment/ambience/calls.mjs');
      await page.keyboard.press('a');
      await requested;
      if (restore === 'cancelled navigation') {
        const dialog = page.waitForEvent('dialog');
        await page.evaluate(() => {
          addEventListener('beforeunload', event => { event.preventDefault(); event.returnValue = ''; }, {once:true});
          setTimeout(() => location.assign('?leave'), 0);
        });
        await (await dialog).dismiss();
      } else {
        await page.evaluate(() => {
          dispatchEvent(new Event('beforeunload'));
          dispatchEvent(new Event('pagehide'));
        });
      }
      release();
      await page.evaluate(async () => {
        await import('./home-ambience.mjs');
        await new Promise(resolve => setTimeout(resolve, 300)); // Include a scheduler tick.
      });
      assert.deepEqual(recordings, [], 'finishing the delayed import during departure stays silent');
      await page.keyboard.press('a');
      if (restore === 'pageshow') {
        assert.deepEqual(recordings, [], 'input cannot resume a parked page');
        await page.evaluate(() => dispatchEvent(new Event('pageshow')));
      }
      await page.waitForFunction(() => qaAudio.active('surf'));
      assert.equal(recordings.filter(url => url.endsWith('/surf.mp3')).length, 1);
      assert.deepEqual(errors, []);
      console.log(engine, 'delayed import resumed one surf bed after', restore);
    } finally {
      release();
      await context.close();
    }
  }
}

async function check(browser, engine) {
  // Represents a returning player from before environmental audio shipped.
  const save = {
    schemaVersion: 3, stage: 'growing', speciesLine: 'dog', regionId: 'home', sodachi: 85, maxSodachi: 85,
    ageTicks: 12, energy: 100, hunger: 100, happiness: 100, lastSavedAt: Date.now(),
    lifetime: {seasonMode: 'summer', timeMode: 'day', weatherMode: 'sunny'},
  };
  const context = await browser.newContext({
    viewport: {width: 390, height: 844}, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    storageState: {cookies: [], origins: [{origin: new URL(base).origin, localStorage: [{name: 'naotocchi-save-v1', value: JSON.stringify(save)}]}]},
  });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/\/assets\/ambience\/|\/home-ambience\.mjs/.test(request.url())) requests.push(request.url());
  });
  await page.addInitScript(observePlayback);
  const tap = selector => page.locator(selector).tap();
  const world = async () => { await tap('#menuBtn'); await tap('#worldBtn'); };
  const option = (grid, id) => tap('#' + grid + ' [data-id="' + id + '"]');
  const play = name => page.waitForFunction(name => qaAudio.active(name), name);
  const quiet = () => page.waitForFunction(() => !qaAudio.voices.some(v => !v.ended && v.name !== 'BGM'));
  const ready = () => page.waitForFunction(() => document.body.dataset.livingHome === 'art-25d' && window.NaotocchiHomeSoundscape?.());
  const report = message => console.log(engine, message);
  try {
    await page.goto(base);
    await ready();
    assert.equal(requests.length, 0, 'no audio module or environmental recording before input');
    assert.equal(await page.locator('#listen-start,#mix-fields,#listen-edition').count(), 0);
    await page.keyboard.press('Shift');
    await play('room');
    await play('BGM');
    report('legacy save starts approved room ambience and BGM after the first gesture');
    await world();
    await quiet();
    assert.ok(await page.evaluate(() => qaAudio.taps > 0), 'button taps sound with SE enabled');
    assert.equal(await page.locator('#ambienceVolume').inputValue(), '32');
    const levels = {sfxVolume: .22, bgmVolume: .42, ambienceVolume: .62}, chosen = {};
    for (const [id, fraction] of Object.entries(levels)) {
      const slider = page.locator('#' + id);
      await slider.scrollIntoViewIfNeeded();
      const box = await slider.boundingBox();
      await slider.tap({position: {x: Math.round(box.width * fraction), y: Math.floor(box.height / 2)}});
      chosen[id] = Number(await slider.inputValue());
      assert.ok(Math.abs(chosen[id] / 100 - fraction) < .09, id + ' responds to touch');
    }
    for (const id of ['ambienceModeGrid','bgmModeGrid','sfxModeGrid']) await option(id, 'off');
    await tap('#worldCloseBtn');
    await quiet();
    await page.waitForFunction(() => !qaAudio.active('BGM'));
    requests.length = 0;
    await page.reload();
    await ready();
    await page.keyboard.press('Shift');
    await page.waitForTimeout(1200);
    assert.equal(requests.length, 0, 'the saved OFF switch prevents environmental audio fetches');
    assert.equal(await page.evaluate(() => qaAudio.voices.length), 0);
    await world();
    for (const id of ['ambienceModeGrid','bgmModeGrid','sfxModeGrid'])
      assert.equal(await page.locator('#' + id + ' .selected').getAttribute('data-id'), 'off');
    const lifetime = await page.evaluate(() => JSON.parse(localStorage.getItem('naotocchi-save-v1')).lifetime);
    for (const [id, value] of Object.entries(chosen)) {
      assert.equal(Number(await page.locator('#' + id).inputValue()), value);
      assert.equal(lifetime[id], value / 100);
    }
    for (const key of ['soundSfx','soundBgm','soundAmbience']) assert.equal(lifetime[key], false);
    assert.equal(await page.evaluate(() => qaAudio.taps), 0, 'SE stays silent while navigating with BGM and SE off');
    await option('ambienceModeGrid', 'on');
    await tap('#worldCloseBtn');
    await play('room');
    assert.equal(await page.evaluate(() => qaAudio.active('BGM')), false);
    report('independent audio switches and three touch volume settings survived reload ' + JSON.stringify(chosen));

    // Headless engines leave background pages visible. Send the standard visibility event
    // and verify context suspension and resumption using the running audio device.
    const beforeResume = await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
      return qaAudio.voices.length;
    });
    await page.waitForFunction(() => qaAudio.context.state === 'suspended');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => qaAudio.voices.length), beforeResume);
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(n => qaAudio.voices.length > n && qaAudio.context.state === 'running' && qaAudio.active('room'), beforeResume);
    report('visibility events suspend the audio context and restore room playback');

    for (const [region, name] of Object.entries(regions).slice(1)) {
      await tap('#travelBtn');
      await quiet();
      await tap('#travelOverlay [data-id="' + region + '"]');
      await play(name);
      report(region + ' ' + name);
      const actual = await page.evaluate(() => window.NaotocchiHomeSoundscape().env.region);
      assert.equal(actual, region);
      if (region === 'forest') {
        await page.waitForFunction(() => qaAudio.voices.some(v => /^cicada[01]$/.test(v.name) && v.region === 'forest'));
        report('forest summer-day cicada recording started');
      }
    }
    report('all 13 regional beds decoded after real travel selections');
    await tap('#menuBtn');
    await quiet();
    await tap('#menuOverlay a[href="prototypes/card-game/"]');
    await page.waitForURL('**/prototypes/card-game/');
    const n = requests.length;
    await page.waitForTimeout(500);
    assert.equal(requests.length, n);
    await page.goBack();
    if (await page.locator('#menuCloseBtn').isVisible()) await tap('#menuCloseBtn');
    await ready();
    await page.keyboard.press('Shift');
    await play('stars');
    report('independent card game navigation and home return passed');
    await world();
    await option('ambienceModeGrid', 'off');
    await option('sfxModeGrid', 'on');
    await option('bgmModeGrid', 'on');
    await tap('#worldCloseBtn');
    await play('BGM');
    await quiet();
    assert.ok(await page.evaluate(() => qaAudio.taps > 0), 'SE responds again independently of the environmental audio');
    report('BGM and SE restored with ambience muted');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function checkSummerChime(browser, engine) {
  const context = await browser.newContext({viewport:{width:320,height:640},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(observePlayback);
  await page.addInitScript(() => {
    // Playwright's 16 ms frame skips the game's 33 ms draw threshold twice.
    // A 17 ms refresh models a display near 60 Hz, including under CI load.
    window.requestAnimationFrame = cb => window.setTimeout(() => cb(performance.now()), 17);
    window.cancelAnimationFrame = id => window.clearTimeout(id);
    const key = 'naotocchi-save-v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      stage:'growing',speciesLine:'dog',ageTicks:12,lastSavedAt:Date.now(),regionId:'home',
      lifetime:{seasonMode:'summer',timeMode:'day',weatherMode:'sunny'},
    }));
    // Replay the same naturally gusty climate on both engines.
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = array => {
      const output = random(array);
      if (array instanceof Uint32Array && array.length === 1) output[0] = 21;
      return output;
    };
  });
  try {
    await page.goto(base);
    await page.waitForFunction(() => window.NaotocchiHomeSoundscape?.()?.env.region === 'home');
    await page.locator('#menuBtn').tap();
    await page.locator('#menuCloseBtn').tap();
    await page.waitForFunction(() => qaAudio.active('room'));
    // Regular frame spacing keeps this visual test on a rendering tier that draws
    // the strip even when CI is CPU-bound. Audio decoding and its clock stay native.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 5000));
    let synchronized = false;
    const deadline = Date.now() + 120000;
    while (!synchronized && Date.now() < deadline) {
      await page.clock.runFor(200);
      synchronized = await page.evaluate(() => {
        const strike = window.NaotocchiHomeChimeStrike;
        const voice = qaAudio.voices.findLast(v => v.name === 'miyajidake' || v.name === 'miyajidake-gust');
        if (!strike || !voice || voice.wind <= 1) return false;
        const frames = qaAudio.strips.filter(s => s.strike === strike.at && s.at - strike.at < 2.4);
        return new Set(frames.map(s => s.angle.toFixed(4))).size >= 4;
      });
      if (!synchronized) await new Promise(resolve => setTimeout(resolve, 120));
    }
    assert.ok(synchronized, 'recorded summer gust and moving paper strip');
    const detail = await page.evaluate(() => ({
      phrase: qaAudio.voices.findLast(v => v.name === 'miyajidake' || v.name === 'miyajidake-gust'),
      hits: window.NaotocchiHomeChimeStrike.hits,
      frames: qaAudio.strips.filter(s => s.strike === window.NaotocchiHomeChimeStrike.at).length,
    }));
    const hits = detail.phrase.name === 'miyajidake-gust' ? [.078,.22,.358,.632,.788,1.032] : [.078,.37,.848];
    assert.deepEqual(detail.hits, hits);
    assert.ok(detail.phrase.wind > 1);
    assert.deepEqual(errors, []);
    console.log(engine, 'gust phrase and synchronized painted paper strip', JSON.stringify(detail));
  } catch (error) {
    console.error(engine, 'summer room', await page.evaluate(() => ({
      voices: qaAudio.voices.map(v => v.name), frames: qaAudio.strips.length,
      wind: window.NaotocchiHomeSoundscape?.()?.air.wind, strike: window.NaotocchiHomeChimeStrike,
      performance: window.NaotocchiEnvironmentStats,
    })));
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  for (const engine of (process.env.HOME_RELEASE_ENGINES || 'chromium,webkit').split(',')) {
    const browser = await playwright[engine].launch();
    try {
      await checkAmbienceStartup(browser, engine);
      await checkSummerChime(browser, engine);
      await check(browser, engine);
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
