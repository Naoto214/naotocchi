// なおとっち: おと(効果音 と BGM)。script.js から installNaotocchiAudio(S) で
// よびだされる。S には セーブ(getState)・画面(el)・場面を きめる ための
// じょうたい(isGameActive など)が 入る。ビルドは なく、index.html で
// script.js より さきに よみこむ
(() => {
  'use strict';
  globalThis.installNaotocchiAudio = function (S) {
    const { nativeSetTimeout, getState, STAGE, el, isGameActive, getActiveMinigame, minigameGenreId, isDateOpen } = S;
    // BGM VERSION 7（採用32曲の 音源ファイル）。bgm-v2.js・assets/bgm/catalog.js・placement.js が 読みこまれて いれば 使う。
    // 読みこみに 失敗したら fileFailed に して、下の 合成BGM（以前の 音）に もどす。
    const BGM2 = globalThis.NAOTOCCHI_BGM2, PLACE = globalThis.NAOTOCCHI_BGM_PLACEMENT;
    let fileBgm = null, fileBus = null, fileFailed = !BGM2 || !globalThis.NAOTOCCHI_BGM_CATALOG, moment = null, momentUntil = 0;
    const FILE_LEVEL = (BGM2 ? BGM2.COMMON_GAIN : 0.36) / 0.9; // master0.9を含む最終実効ゲイン0.36。SFX/声のbusは変更しない。
    const rawSetTimeout = typeof nativeSetTimeout === 'function' ? nativeSetTimeout : (typeof window.setTimeout === 'function' ? window.setTimeout.bind(window) : (fn, ms) => setTimeout(fn, ms));
    let ctx = null, master = null, sfxBus = null, bgmBus = null, unlocked = false, noiseBuf = null;
    let scene = null, track = null, nextNoteTime = 0, step = 0, schedTimer = null, sceneGain = null;
    const sfxOn = () => { const state = getState(); return !state || !state.lifetime || state.lifetime.soundSfx !== false; };
    const bgmOn = () => { const state = getState(); return !state || !state.lifetime || state.lifetime.soundBgm !== false; };
    let sfxLevel, bgmLevel, ambience, loadingAmbience;
    function volume(key, fallback) {
      const value = getState()?.lifetime?.[key];
      return Number.isFinite(value) ? Math.max(0, Math.min(1,value)) : fallback;
    }
    function syncLevels() {
      sfxLevel.gain.value = volume('sfxVolume',1);
      bgmLevel.gain.value = volume('bgmVolume',1);
    }
    function readAmbience() {
      if (document.hidden || getState()?.lifetime?.soundAmbience === false) return null;
      const scene = currentScene();
      if (scene !== 'home' && scene !== 'night') return null;
      const volumeValue = volume('ambienceVolume',.32);
      const state = volumeValue && (S.walkSoundscape?.() ?? window.NaotocchiHomeSoundscape?.());
      return state && {...state,volume:volumeValue};
    }
    async function loadAmbience() {
      // WebKit can finish a lazy import after beforeunload, while the old page is
      // still visible. Remember navigation until the player installs its listeners.
      const startup = new AbortController();
      let departure = null;
      function observe(event) {
        if (event.type === 'pagehide' || event.type === 'beforeunload') departure = event.type;
        else if (event.type === 'pageshow' || departure === 'beforeunload' && event.isTrusted) departure = null;
      }
      for (const name of ['beforeunload','pagehide','pageshow','pointerdown','keydown']) {
        window.addEventListener(name, observe, {capture:true, signal:startup.signal});
      }
      try {
        const module = await import('./home-ambience.mjs');
        ambience = module.startAmbience(ctx, master, readAmbience, departure);
      } finally {
        startup.abort();
      }
    }
    function syncAmbience() {
      if (!S.homeAmbience || !unlocked) return;
      if (ambience) { ambience.tick(); return; }
      if (!loadingAmbience && getState()?.lifetime?.soundAmbience !== false) {
        loadingAmbience = loadAmbience().catch(()=>{}).finally(()=>{loadingAmbience=null;});
      }
    }
    function ensure() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (err) { return null; }
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      sfxLevel=ctx.createGain(); bgmLevel=ctx.createGain();
      sfxLevel.connect(master); bgmLevel.connect(master); syncLevels();
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(sfxLevel);
      bgmBus = ctx.createGain(); bgmBus.gain.value = 0.28; bgmBus.connect(bgmLevel);
      if (!fileFailed) {
        // bgmBus の 下に つなぐ（よみあげ中の ダッキングが そのまま 効く）。0.28 で 割って 実際の 音量を FILE_LEVEL に する
        fileBus = ctx.createGain(); fileBus.gain.value = FILE_LEVEL / 0.28; fileBus.connect(bgmBus);
        try { fileBgm = BGM2.create({ context: ctx, output: fileBus, base: S.bgmBase || 'assets/bgm/', enabled: bgmOn, onError: () => { fileFailed = true; try { fileBgm.stop(); } catch (err) {} } }); } catch (err) { fileFailed = true; }
      }
      const len = Math.floor(ctx.sampleRate * 0.5); noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return ctx;
    }
    function unlock() {
      const c = ensure(); if (!c) return;
      if (c.state === 'suspended') { try { c.resume(); } catch (err) {} }
      unlocked = true;
      syncAmbience();
      if (fileBgm) fileBgm.unlock();
      startScheduler();
      voiceUnlock();
    }
    // --- こうかおん の 部品 ---
    function tone(freq, dur, o = {}) {
      const c = ensure(); if (!c || !unlocked || !sfxOn()) return;
      const t0 = c.currentTime + (o.delay || 0);
      const osc = c.createOscillator(); osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + o.slide), t0 + dur);
      const g = c.createGain(); const v = o.vol == null ? 0.18 : o.vol;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + (o.attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(sfxBus); osc.start(t0); osc.stop(t0 + dur + 0.02);
    }
    function noise(dur, o = {}) {
      const c = ensure(); if (!c || !unlocked || !sfxOn()) return;
      const t0 = c.currentTime + (o.delay || 0);
      const src = c.createBufferSource(); src.buffer = noiseBuf;
      const f = c.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.setValueAtTime(o.freq || 1200, t0); if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t0 + dur);
      const g = c.createGain(); const v = o.vol == null ? 0.2 : o.vol;
      g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t0); src.stop(t0 + dur + 0.02);
    }
    const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const SFX = {
      tap: () => tone(N(84), 0.05, { type: 'square', vol: 0.05 }),
      open: () => { tone(N(76), 0.07, { type: 'triangle', vol: 0.12 }); tone(N(83), 0.1, { type: 'triangle', vol: 0.12, delay: 0.06 }); },
      close: () => { tone(N(83), 0.07, { type: 'triangle', vol: 0.1 }); tone(N(76), 0.1, { type: 'triangle', vol: 0.1, delay: 0.06 }); },
      good: () => { tone(N(79), 0.08, { type: 'triangle', vol: 0.16 }); tone(N(86), 0.14, { type: 'triangle', vol: 0.16, delay: 0.07 }); },
      coin: () => { tone(N(88), 0.06, { type: 'square', vol: 0.1 }); tone(N(95), 0.16, { type: 'square', vol: 0.1, delay: 0.06 }); },
      pop: () => tone(N(90), 0.07, { type: 'sine', vol: 0.16, slide: 300 }),
      bad: () => { tone(N(45), 0.28, { type: 'sawtooth', vol: 0.14, slide: -40 }); noise(0.16, { vol: 0.12, freq: 900, freqEnd: 200 }); },
      hit: () => noise(0.12, { vol: 0.2, freq: 1800, freqEnd: 300 }),
      jump: () => tone(N(60), 0.16, { type: 'square', vol: 0.09, slide: 500 }),
      whoosh: () => noise(0.22, { vol: 0.12, filter: 'bandpass', freq: 600, freqEnd: 2400 }),
      start: () => { tone(N(72), 0.09, { type: 'square', vol: 0.1 }); tone(N(72), 0.09, { type: 'square', vol: 0.1, delay: 0.14 }); tone(N(79), 0.22, { type: 'square', vol: 0.12, delay: 0.28 }); },
      clear: () => { [72, 76, 79, 84].forEach((n, i) => tone(N(n), 0.16, { type: 'triangle', vol: 0.16, delay: i * 0.09 })); },
      fanfare: () => { [72, 76, 79, 84, 79, 84].forEach((n, i) => tone(N(n), i >= 4 ? 0.3 : 0.14, { type: 'square', vol: 0.11, delay: i * 0.1 })); [60, 64, 67, 72].forEach((n, i) => tone(N(n), 0.5, { type: 'triangle', vol: 0.08, delay: 0.4 + i * 0.02 })); },
      fail: () => { [67, 64, 60].forEach((n, i) => tone(N(n), 0.22, { type: 'triangle', vol: 0.14, delay: i * 0.16 })); },
      notify: () => { tone(N(88), 0.08, { type: 'sine', vol: 0.14 }); tone(N(93), 0.2, { type: 'sine', vol: 0.14, delay: 0.09 }); },
      levelup: () => { [60, 64, 67, 72, 76, 79].forEach((n, i) => tone(N(n), 0.12, { type: 'triangle', vol: 0.14, delay: i * 0.06 })); tone(N(84), 0.5, { type: 'triangle', vol: 0.16, delay: 0.38 }); },
      hatch: () => { noise(0.1, { vol: 0.15, freq: 2500 }); [72, 79, 84].forEach((n, i) => tone(N(n), 0.18, { type: 'sine', vol: 0.15, delay: 0.1 + i * 0.1 })); },
      chirp: () => { tone(N(91), 0.06, { type: 'sine', vol: 0.1, slide: 200 }); tone(N(95), 0.08, { type: 'sine', vol: 0.1, delay: 0.08, slide: 150 }); },
      sad: () => { tone(N(67), 0.2, { type: 'sine', vol: 0.12, slide: -60 }); tone(N(62), 0.3, { type: 'sine', vol: 0.12, delay: 0.18, slide: -80 }); },
      sleep: () => { [72, 67, 64].forEach((n, i) => tone(N(n), 0.32, { type: 'sine', vol: 0.1, delay: i * 0.22 })); },
      wake: () => { [64, 67, 72].forEach((n, i) => tone(N(n), 0.14, { type: 'sine', vol: 0.1, delay: i * 0.1 })); },
      die: () => { [64, 63, 62, 55].forEach((n, i) => tone(N(n), 0.5, { type: 'triangle', vol: 0.12, delay: i * 0.4 })); },
      love: () => { [76, 79, 83, 88].forEach((n, i) => tone(N(n), 0.22, { type: 'sine', vol: 0.12, delay: i * 0.12 })); },
      // Nonmusical tackle foley. The ratchet, wet line and flexing cane use the
      // same effects bus and volume control as the recorded shoreline contacts.
      'coast-fish-cast': () => noise(.19,{filter:'bandpass',freq:1800,freqEnd:5100,vol:.14}),
      'coast-fish-wind': () => {
        for(const delay of [0,.045,.089,.131])noise(.025,{delay,filter:'bandpass',freq:2300,freqEnd:900,vol:.18});
      },
      'coast-fish-ease': () => noise(.16,{filter:'bandpass',freq:3900,freqEnd:1450,vol:.11}),
      'coast-fish-strain': () => {
        noise(.13,{filter:'bandpass',freq:910,freqEnd:1420,vol:.17});
        tone(153,.11,{type:'sawtooth',slide:49,vol:.023});
      },
      'coast-fish-hook': () => {noise(.06,{filter:'highpass',freq:4900,vol:.14});void coastalStep('splash').catch(()=>{});},
      'coast-fish-splash': () => {void coastalStep('splash').catch(()=>{});},
      'coast-fish-lost': () => noise(.09,{filter:'bandpass',freq:3300,freqEnd:720,vol:.22}),
      'coast-fish-win': () => {noise(.18,{filter:'bandpass',freq:950,freqEnd:3400,vol:.09});},
      tick: () => tone(N(96), 0.03, { type: 'square', vol: 0.04 }),
    };
    // Six pairs of real surface contacts are loaded only while walking the private coast.
    const stepRecordings=new Map(), stepTake=new Map();
    const stepLevels={sand:.35,earth:.32,grass:.31,timber:.28,stone:.28,splash:.52};
    async function coastalStep(surface){
      const c=ctx;
      if(!c || document.hidden || !unlocked || !sfxOn() || !Object.hasOwn(stepLevels,surface))return;
      const began=performance.now();
      let entry=stepRecordings.get(surface);
      if(!entry || entry.failedUntil && began>=entry.failedUntil){
        entry={};
        entry.ready=fetch('art/coast/steps/'+surface+'.mp3').then(response=>{
          if(!response.ok)throw Error('Footstep unavailable');
          return response.arrayBuffer();
        }).then(data=>c.decodeAudioData(data)).catch(()=>{entry.failedUntil=performance.now()+10000;return null;});
        stepRecordings.set(surface,entry);
      }
      const buffer=await entry.ready;
      if(!buffer || performance.now()-began>165 || document.hidden || c.state!=='running' || !sfxOn())return;
      const take=1-(stepTake.get(surface)??1);
      stepTake.set(surface,take);
      const source=c.createBufferSource(),gain=c.createGain();
      source.buffer=buffer;gain.gain.value=stepLevels[surface];source.connect(gain);gain.connect(sfxBus);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(0,take*.8,.78);
    }
    let lastSfxAt = {};
    function play(name) {
      if(typeof name==='string' && name.startsWith('coast-step-')){
        void coastalStep(name.slice(11)).catch(()=>{});return;
      }
      const fn = SFX[name]; if (!fn || !unlocked || !sfxOn()) return;
      const now = performance.now();
      // おなじ おとの れんだは 40ms に 1かいまで
      if (lastSfxAt[name] && now - lastSfxAt[name] < 40) return;
      lastSfxAt[name] = now;
      try { fn(); } catch (err) { /* おとが ならなくても ゲームは とめない */ }
    }
    // BGM: 場面ごとの きょく。8しょうせつ ループ。数字は MIDI ノート、null は やすみ。
    // chords: しょうせつごとの コード(パッド)、roots: ベースの ね(MIDI)、bass: ね からの
    // はんおん オフセット(16分 × 16)、lead: しょうせつごとの メロディ(16分 × 16)、
    // drums: 16文字の パターン('x' で ならす)、arp: true なら 2しゅうめ ごと、'always' なら つねに
    const _ = null;
    const TRACKS = {
      home: { bpm: 96, swing: 0.08, leadType: 'triangle', leadVol: 0.12, detune: 6, bassVol: 0.1, hat: 0.05, kick: 0.14, snare: 0.05, arp: true, arpVol: 0.035,
        chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [60, 64, 67], [64, 67, 71], [65, 69, 72], [67, 71, 74, 77]],
        roots: [48, 45, 41, 43, 48, 40, 41, 43],
        bass: [0, _, _, _, 7, _, _, _, 0, _, _, _, 12, _, 7, _],
        drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' },
        lead: [
          [72, _, 76, _, 79, _, 76, _, 72, _, _, _, 74, _, 76, _],
          [69, _, 72, _, 76, _, 72, _, 69, _, _, _, 67, _, 69, _],
          [65, _, 69, _, 72, _, 69, _, 77, _, _, _, 76, _, 74, _],
          [74, _, 71, _, 67, _, 71, _, 74, _, _, _, 72, _, _, _],
          [79, _, _, 76, _, _, 72, _, 76, _, 74, _, 79, _, _, _],
          [79, _, _, 83, _, _, 79, _, 76, _, 74, _, 76, _, _, _],
          [77, _, 76, _, 77, _, 81, _, 84, _, _, _, 81, _, 77, _],
          [79, _, _, _, 77, _, 74, _, 71, _, _, _, 74, _, 72, _]] },
      night: { bpm: 66, swing: 0, leadType: 'sine', leadVol: 0.1, bassVol: 0.08, hat: 0, kick: 0, arp: 'always', arpVol: 0.03, padVol: 0.03,
        chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62], [57, 60, 64], [50, 53, 57], [52, 56, 59], [57, 60, 64]],
        roots: [45, 41, 48, 43, 45, 50, 52, 45],
        bass: [0, _, _, _, _, _, _, _, 7, _, _, _, _, _, _, _],
        drums: {},
        lead: [
          [76, _, _, _, 72, _, _, _, 69, _, _, _, _, _, _, _],
          [77, _, _, _, 72, _, _, _, 69, _, _, _, 72, _, _, _],
          [79, _, _, _, 76, _, _, _, 72, _, _, _, _, _, _, _],
          [74, _, _, _, 71, _, _, _, 67, _, _, _, 71, _, _, _],
          [81, _, _, _, 76, _, _, _, 72, _, _, _, 76, _, _, _],
          [77, _, _, _, 74, _, _, _, 69, _, _, _, 74, _, _, _],
          [80, _, _, _, 76, _, _, _, 71, _, _, _, 68, _, _, _],
          [69, _, _, _, _, _, _, _, 72, _, _, _, 69, _, _, _]] },
      game: { bpm: 138, swing: 0, leadType: 'square', leadVol: 0.07, bassVol: 0.1, hat: 0.06, kick: 0.2, snare: 0.09, arp: true, arpVol: 0.03,
        chords: [[60, 64, 67], [60, 64, 67], [65, 69, 72], [67, 71, 74], [57, 60, 64], [65, 69, 72], [67, 71, 74], [67, 71, 74]],
        roots: [48, 48, 41, 43, 45, 41, 43, 43],
        bass: [0, _, 12, _, 0, _, 12, _, 0, _, 12, _, 0, _, 7, _],
        drums: { kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
        lead: [
          [79, _, 79, 76, _, 79, _, 81, _, 79, _, 76, _, 72, _, _],
          [76, _, 76, 72, _, 76, _, 79, _, 76, _, 72, _, 67, _, _],
          [77, _, 77, 74, _, 77, _, 81, _, 84, _, 81, _, 77, _, _],
          [79, _, 83, _, 86, _, 83, _, 79, _, 74, _, 71, _, 67, _],
          [81, _, 81, _, 79, _, 76, _, 72, _, _, 76, _, 81, _, _],
          [81, _, 81, _, 79, _, 77, _, 72, _, _, 77, _, 81, _, _],
          [83, _, 83, _, 86, _, 83, _, 79, _, 74, _, 79, _, _, _],
          [74, _, 76, _, 79, _, 83, _, 86, _, _, _, 84, _, 83, _]] },
      movie: { bpm: 112, swing: 0, leadType: 'sine', leadVol: 0.11, detune: 5, bassVol: 0.09, hat: 0.03, kick: 0.07, waltz: true, arp: true, arpVol: 0.03,
        chords: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [67, 71, 74, 77], [64, 67, 71, 74], [57, 60, 64, 67], [62, 65, 69, 72], [67, 71, 74, 77]],
        roots: [48, 45, 50, 43, 52, 45, 50, 43],
        bass: [0, _, _, _, _, _, 7, _, _, _, _, 7, _, _, _, _],
        drums: { kick: 'x...............', hat: '......x....x....' },
        lead: [
          [79, _, _, _, 76, _, 74, _, _, _, 72, _, 76, _, _, _],
          [76, _, _, _, 72, _, 69, _, _, _, 67, _, 72, _, _, _],
          [77, _, _, _, 74, _, 72, _, _, _, 69, _, 74, _, _, _],
          [74, _, _, _, 71, _, 67, _, _, _, 71, _, 74, _, _, _],
          [79, _, _, _, 83, _, 79, _, _, _, 76, _, 74, _, _, _],
          [76, _, _, _, 79, _, 76, _, _, _, 72, _, 69, _, _, _],
          [77, _, _, _, 81, _, 77, _, _, _, 74, _, 72, _, _, _],
          [71, _, _, _, 74, _, 77, _, _, _, 79, _, _, _, _, _]] },
      puzzle: { bpm: 100, swing: 0.1, leadType: 'sine', leadVol: 0.1, detune: 4, bassVol: 0.08, hat: 0.03, kick: 0, arp: true, arpVol: 0.03,
        chords: [[57, 60, 64, 67], [65, 69, 72, 76], [60, 64, 67, 71], [67, 71, 74], [62, 65, 69, 72], [64, 67, 71, 74], [65, 69, 72, 76], [67, 71, 74]],
        roots: [45, 41, 48, 43, 50, 52, 41, 43],
        bass: [0, _, _, _, _, _, 7, _, 0, _, _, _, _, _, 12, _],
        drums: { hat: '..x...x...x...x.' },
        lead: [
          [76, _, _, 79, _, _, 81, _, _, _, 79, _, 76, _, _, _],
          [77, _, _, 81, _, _, 84, _, _, _, 81, _, 77, _, _, _],
          [79, _, _, 76, _, _, 72, _, _, _, 76, _, 79, _, _, _],
          [74, _, _, 77, _, _, 79, _, _, _, 83, _, 79, _, _, _],
          [81, _, _, 77, _, _, 74, _, _, _, 77, _, 81, _, _, _],
          [79, _, _, 83, _, _, 79, _, _, _, 76, _, 74, _, _, _],
          [76, _, _, 77, _, _, 81, _, _, _, 84, _, 81, _, _, _],
          [79, _, _, _, 83, _, _, _, 86, _, _, _, 83, _, 79, _]] },
      race: { bpm: 152, swing: 0, leadType: 'square', leadVol: 0.07, bassVol: 0.11, hat: 0.07, kick: 0.22, snare: 0.1, arp: true, arpVol: 0.03,
        chords: [[57, 60, 64], [57, 60, 64], [65, 69, 72], [67, 71, 74], [57, 60, 64], [60, 64, 67], [65, 69, 72], [64, 68, 71]],
        roots: [45, 45, 41, 43, 45, 48, 41, 52],
        bass: [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 7, 7, 12, 12],
        drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.' },
        lead: [
          [76, _, 76, _, 79, 76, _, 74, _, 76, _, _, 79, _, 81, _],
          [76, _, 76, _, 79, 76, _, 74, _, 72, _, _, 71, _, 72, _],
          [77, _, 77, _, 81, 77, _, 76, _, 77, _, _, 81, _, 84, _],
          [79, _, 79, _, 83, 79, _, 77, _, 79, _, _, 83, _, 86, _],
          [81, _, 84, _, 81, _, 79, _, 76, _, 79, _, 81, _, _, _],
          [79, _, 84, _, 79, _, 76, _, 72, _, 76, _, 79, _, _, _],
          [81, _, 84, _, 81, _, 77, _, 77, _, 76, _, 81, _, _, _],
          [80, _, 83, _, 80, _, 76, _, 71, _, 76, _, 80, _, 83, _]] },
      sports: { bpm: 124, swing: 0.05, leadType: 'triangle', leadVol: 0.11, detune: 5, bassVol: 0.1, hat: 0.06, kick: 0.18, snare: 0.08, arp: true, arpVol: 0.03,
        chords: [[65, 69, 72], [67, 71, 74], [69, 72, 76], [67, 71, 74], [65, 69, 72], [69, 72, 76], [70, 74, 77], [72, 76, 79]],
        roots: [41, 43, 45, 43, 41, 45, 46, 48],
        bass: [0, _, 0, _, 7, _, 0, _, 0, _, 0, _, 12, _, 7, _],
        drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
        lead: [
          [81, _, 84, _, 81, _, 77, _, 81, _, _, _, 84, _, _, _],
          [83, _, 86, _, 83, _, 79, _, 83, _, _, _, 86, _, _, _],
          [84, _, 88, _, 84, _, 81, _, 81, _, _, _, 84, _, _, _],
          [83, _, 79, _, 76, _, 79, _, 83, _, _, _, 86, _, _, _],
          [84, _, _, 81, _, _, 77, _, 81, _, 84, _, 89, _, _, _],
          [88, _, _, 84, _, _, 81, _, 84, _, 88, _, 91, _, _, _],
          [86, _, _, 82, _, _, 77, _, 82, _, 86, _, 89, _, _, _],
          [88, _, _, 84, _, 79, _, 76, _, 79, _, 84, _, 88, _, _]] },
      farewell: { bpm: 60, swing: 0, leadType: 'sine', leadVol: 0.12, detune: 4, bassVol: 0.08, hat: 0, kick: 0, padVol: 0.045,
        chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60], [52, 56, 59], [57, 60, 64]],
        roots: [45, 41, 48, 43, 45, 41, 52, 45],
        bass: [0, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _],
        drums: {},
        lead: [
          [72, _, _, _, _, _, 71, _, 69, _, _, _, _, _, _, _],
          [69, _, _, _, _, _, 67, _, 65, _, _, _, _, _, _, _],
          [67, _, _, _, _, _, 69, _, 72, _, _, _, _, _, _, _],
          [74, _, _, _, _, _, 71, _, 67, _, _, _, _, _, _, _],
          [76, _, _, _, _, _, 74, _, 72, _, _, _, _, _, _, _],
          [72, _, _, _, _, _, 69, _, 65, _, _, _, _, _, _, _],
          [68, _, _, _, _, _, 71, _, 76, _, _, _, _, _, _, _],
          [69, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _]] },
    };
    function synthNote(midi, t, dur, type, vol, bus, detune = 0) {
      const c = ctx; const osc = c.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(N(midi), t);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + Math.max(0.03, dur * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(bus); osc.start(t); osc.stop(t + dur + 0.05);
      // detune > 0 なら すこし ずらした 2本目を かさねて ふくらみを 出す(コーラス)
      if (detune) { const o2 = c.createOscillator(); o2.type = type; o2.frequency.setValueAtTime(N(midi), t); o2.detune.setValueAtTime(detune, t); const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(vol * 0.5, t + 0.03); g2.gain.setValueAtTime(vol * 0.5, t + Math.max(0.03, dur * 0.6)); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur); o2.connect(g2); g2.connect(bus); o2.start(t); o2.stop(t + dur + 0.05); }
    }
    function drum(kind, t, vol, bus) {
      const c = ctx;
      if (kind === 'kick') { const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.2); }
      else if (kind === 'snare') { const src = c.createBufferSource(); src.buffer = noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); src.connect(f); f.connect(g); g.connect(bus); src.start(t); src.stop(t + 0.13); const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.06); const g2 = c.createGain(); g2.gain.setValueAtTime(vol * 0.6, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g2); g2.connect(bus); o.start(t); o.stop(t + 0.09); }
      else { const src = c.createBufferSource(); src.buffer = noiseBuf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); src.connect(f); f.connect(g); g.connect(bus); src.start(t); src.stop(t + 0.06); }
    }
    // 1ステップ(16分おんぷ)ぶんを ならす。i は きょくの はじめからの ステップ番号
    function scheduleStep(tr, i, t, stepDur) {
      const bars = tr.chords.length, bar = Math.floor(i / 16) % bars, s = i % 16, loop = Math.floor(i / (16 * bars));
      const chord = tr.chords[bar], root = tr.roots[bar];
      // コード(パッド): しょうせつの あたま と 3はく目(ワルツは 2・3はく目)
      if (s === 0 || (tr.waltz ? (s === 6 || s === 11) : s === 8)) { for (const n of chord) synthNote(n, t, stepDur * (tr.waltz ? 5 : 7), 'triangle', tr.padVol || 0.035, sceneGain); }
      const b = tr.bass[s]; if (b != null) synthNote(root + b, t, stepDur * 1.8, 'triangle', tr.bassVol, sceneGain);
      const l = tr.lead[bar][s]; if (l != null) synthNote(l, t, stepDur * 2.2, tr.leadType, tr.leadVol, sceneGain, tr.detune || 0);
      // アルペジオ: うらの 8分に コードの おとを 1こずつ。2しゅうめ ごとに 入って へんかを つける
      if ((tr.arp === 'always' || (tr.arp && loop % 2 === 1)) && s % 4 === 2) synthNote(chord[(s >> 2) % chord.length] + 12, t, stepDur * 1.6, 'sine', tr.arpVol || 0.03, sceneGain);
      const d = tr.drums || {}; const on = (p) => p && p[s] === 'x';
      if (tr.kick && on(d.kick)) drum('kick', t, tr.kick, sceneGain);
      if (tr.snare && on(d.snare)) drum('snare', t, tr.snare, sceneGain);
      if (tr.hat && on(d.hat)) drum('hat', t, s % 4 === 0 ? tr.hat : tr.hat * 0.6, sceneGain);
      // はやい きょくは 2しゅうめ ごとに ハイハットの 16分を たして もりあげる
      if (tr.hat && d.hat && tr.bpm >= 120 && loop % 2 === 1 && s % 2 === 1) drum('hat', t, tr.hat * 0.3, sceneGain);
    }
    function scheduler() {
      schedTimer = null;
      if (!ctx || !unlocked) return;
      if (fileBgm && !fileFailed) {
        // 音源BGM: 配置表の 曲を 鳴らす（合成BGMは 止めて おく）
        if (scene) switchScene(null);
        watchJingles();
        if (bgmOn()) fileBgm.setSong(currentSong()); else fileBgm.stop();
        schedTimer = rawSetTimeout(scheduler, 250);
        return;
      }
      const wanted = bgmOn() ? currentScene() : null;
      if (wanted !== scene) switchScene(wanted);
      if (track && sceneGain) {
        const tr = TRACKS[track]; const stepDur = 60 / tr.bpm / 4;
        while (nextNoteTime < ctx.currentTime + 0.3) {
          const swing = (step % 2 === 1) ? stepDur * tr.swing : 0;
          scheduleStep(tr, step, nextNoteTime + swing, stepDur);
          nextNoteTime += stepDur; step++;
        }
      }
      schedTimer = rawSetTimeout(scheduler, 100);
    }
    function startScheduler() { if (!schedTimer && ctx) scheduler(); }
    function switchScene(next) {
      const c = ctx; if (!c) return;
      if (sceneGain) { const old = sceneGain; old.gain.cancelScheduledValues(c.currentTime); old.gain.setValueAtTime(old.gain.value, c.currentTime); old.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.6); rawSetTimeout(() => { try { old.disconnect(); } catch (err) {} }, 800); }
      sceneGain = null; scene = next; track = next && TRACKS[next] ? next : null;
      if (!track) return;
      sceneGain = c.createGain(); sceneGain.gain.setValueAtTime(0.0001, c.currentTime); sceneGain.gain.linearRampToValueAtTime(1, c.currentTime + 0.8); sceneGain.connect(bgmBus);
      nextNoteTime = c.currentTime + 0.05; step = 0;
    }
    // いま の 場面。render() の じょうたいから きめる
    function currentScene() {
      try {
        const state = getState(), gameActive = isGameActive(), activeMinigame = getActiveMinigame(), dateOpen = isDateOpen();
        if (!state) return 'home';
        if (state.stage === STAGE.DEAD || state.stage === STAGE.FAREWELL || (el.lifeCardOverlay && !el.lifeCardOverlay.classList.contains('hidden'))) return 'farewell';
        if (gameActive) {
          // ジャンルごとに きょくを かえる(3D・のりもの→race、パズル/ボード→puzzle、スポーツ→sports、ほかは game)
          const genre = activeMinigame && typeof minigameGenreId === 'function' ? minigameGenreId(activeMinigame) : 'action';
          return genre === 'drive3d' ? 'race' : (genre === 'puzzle' || genre === 'board') ? 'puzzle' : genre === 'sports' ? 'sports' : 'game';
        }
        const movie = document.getElementById('dateMovie');
        if ((movie && !movie.classList.contains('hidden')) || dateOpen) return 'movie';
        if (state.isSleeping) return 'night';
        return 'home';
      } catch (err) { return 'home'; }
    }
    // 配置表（PR #534 の 50行）に したがって、いまの 場面の 曲を 決める（音源BGM 用）
    const QUICK_IDS = new Set(['quick-run', 'quick-solo']);
    const D3 = { explore: ['perspective3d', 'firstPersonDungeon', 'hauntedHouse', 'voxelMine', 'tiltMaze'], flight: ['ringFlight', 'hangGlider', 'planeLanding', 'lunarLander', 'submarine'] };
    function homeSong(state) {
      // 時間帯は ホームの 背景と 同じ 判定（world-environment.js の timeOfDay。設定の 時間モードも 反映）
      let t = null;
      try { t = globalThis.NaotocchiEnvironment && globalThis.NaotocchiEnvironment.timeOfDay(state && state.lifetime && state.lifetime.timeMode || 'auto'); } catch (err) { t = null; }
      return { morning: 'home-morning', day: 'home-day', evening: 'home-evening', night: 'home-night' }[t] || (BGM2 ? BGM2.homeSong() : 'home-day');
    }
    function currentSong() {
      try {
        const state = getState(); if (!state) return homeSong(state);
        if (moment && Date.now() < momentUntil) return moment;  // 結婚の お知らせ など、少しの 間だけ 鳴らす 曲
        moment = null;
        if (state.stage === STAGE.DEAD || state.stage === STAGE.FAREWELL || (el.lifeCardOverlay && !el.lifeCardOverlay.classList.contains('hidden'))) return 'bgm-farewell'; // scene-12
        if (el.gameClearOverlay && !el.gameClearOverlay.classList.contains('hidden')) return 'event-1'; // scene-16（入った ときに やったね の ジングル）
        if (isGameActive()) {
          const g = getActiveMinigame(), id = g && g.id;
          if (QUICK_IDS.has(id)) return 'bgm-game'; // scene-47
          if (id && PLACE && PLACE.GAME_SONG[id]) return PLACE.GAME_SONG[id]; // scene-38〜46（配置表の ゲームID）
          const cat = g && typeof S.getMinigameCategory === 'function' ? S.getMinigameCategory(g) : null;
          if (D3.explore.includes(cat)) return 'explore-1';
          if (D3.flight.includes(cat)) return 'var-flight';
          const genre = g && typeof minigameGenreId === 'function' ? minigameGenreId(g) : 'action';
          return genre === 'drive3d' ? 'bgm-race' : genre === 'puzzle' ? 'poyo-2' : genre === 'board' ? 'board-b' : genre === 'sports' ? 'game-2' : 'game-1';
        }
        const movie = document.getElementById('dateMovie'), movieOn = movie && !movie.classList.contains('hidden');
        const kind = movieOn && document.getElementById('dateMovieScene') ? document.getElementById('dateMovieScene').dataset.kind : null;
        if (movieOn && kind === 'legend') return 'kisetsu'; // scene-11
        if (movieOn || isDateOpen()) return 'event-2'; // scene-08・09
        if (state.isSleeping) return 'lullaby-a'; // scene-07
        return homeSong(state); // scene-01〜06・17・48（ミニゲームの 結果も ホーム曲）
      } catch (err) { return homeSong(null); }
    }
    let clearShown = false;
    function watchJingles() {
      // GAME CLEAR 画面に 入った しゅんかんに「やったね」→ そのあと おめでとうのひ（scene-16）
      const on = !!(el.gameClearOverlay && !el.gameClearOverlay.classList.contains('hidden'));
      if (on && !clearShown && fileBgm && !fileFailed && bgmOn()) fileBgm.jingle('jingle-achieve', { then: 'event-1' });
      clearShown = on;
    }
    // 一度だけの 曲（たまごが かえる・達成・結婚）。音源BGM が ない ときは 何も しない
    function bgmJingle(id, o = {}) { if (!fileBgm || fileFailed || !unlocked || !bgmOn()) return false; fileBgm.jingle(id, o); return true; }
    function bgmMoment(id, ms) { if (!fileBgm || fileFailed) return; moment = id; momentUntil = Date.now() + ms; startScheduler(); }
    function settingsChanged() {
      if (!ctx) return;
      syncLevels(); syncAmbience();
      if (!bgmOn() && scene) switchScene(null);
      if (fileBgm && !bgmOn()) fileBgm.stop();
      startScheduler();
    }
    // さいしょの そうさで かいじょう。タブが かくれたら いったん とめる
    const unlockHandler = () => { unlock(); if (unlocked) { document.removeEventListener('pointerdown', unlockHandler, true); document.removeEventListener('keydown', unlockHandler, true); } };
    document.addEventListener('pointerdown', unlockHandler, true);
    document.addEventListener('keydown', unlockHandler, true);
    // Touch Safari may grant activation only when the finger lifts.
    const resumeOnGesture = () => {
      if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume()?.catch(()=>{});
    };
    document.addEventListener('pointerup', resumeOnGesture, true);

    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { try { ctx.suspend(); } catch (err) {} } else if (unlocked) { try { ctx.resume(); } catch (err) {} } });
    // --- こえ(クイックモードの 指示「よけろ!」など) ---
    // モード(state.lifetime.quickVoice): 'pico' = キャラボイス(音の つぶで しゃべる)、
    // 'tts' = ブラウザの よみあげ(初期値)、'off' = こえなし。こうかおん OFF なら どれも 鳴らない。
    const voiceMode = () => { const state = getState(); const m = state && state.lifetime && state.lifetime.quickVoice; return m === 'pico' || m === 'off' ? m : 'tts'; };
    // よみあげの あいだ BGM と こうかおんを さげて、ことばが うもれない ように する
    let duckTimer = null;
    function duck(ms) {
      const c = ensure(); if (!c || !bgmBus || !sfxBus) return;
      const t = c.currentTime;
      try { bgmBus.gain.cancelScheduledValues(t); bgmBus.gain.setValueAtTime(bgmBus.gain.value, t); bgmBus.gain.linearRampToValueAtTime(0.04, t + 0.05); sfxBus.gain.cancelScheduledValues(t); sfxBus.gain.setValueAtTime(sfxBus.gain.value, t); sfxBus.gain.linearRampToValueAtTime(0.45, t + 0.05); } catch (err) {}
      clearTimeout(duckTimer);
      duckTimer = setTimeout(() => { const c2 = ensure(); if (!c2) return; const t2 = c2.currentTime; try { bgmBus.gain.cancelScheduledValues(t2); bgmBus.gain.setValueAtTime(bgmBus.gain.value, t2); bgmBus.gain.linearRampToValueAtTime(0.28, t2 + 0.25); sfxBus.gain.cancelScheduledValues(t2); sfxBus.gain.setValueAtTime(sfxBus.gain.value, t2); sfxBus.gain.linearRampToValueAtTime(0.9, t2 + 0.2); } catch (err) {} }, ms);
    }
    // [キャラボイス] かなを 1文字ずつ「ぴこ」と ならす。ぼいんで たかさ、しいんで 出だしの
    // 音色を かえ、「！」で さいごを あげる。ロボットの よみあげより ゲームらしく、みじかい
    const KANA_VOWEL = { a: 0, i: 1, u: 2, e: 3, o: 4 };
    const KANA = {};
    (() => {
      const rows = [['あいうえお', ''], ['かきくけこ', 'k'], ['さしすせそ', 's'], ['たちつてと', 't'], ['なにぬねの', 'n'], ['はひふへほ', 'h'], ['まみむめも', 'm'], ['やゆよ', 'y'], ['らりるれろ', 'r'], ['わを', 'w'], ['がぎぐげご', 'g'], ['ざじずぜぞ', 'z'], ['だぢづでど', 'd'], ['ばびぶべぼ', 'b'], ['ぱぴぷぺぽ', 'p']];
      for (const [row, c] of rows) { const vs = row.length === 3 ? ['a', 'u', 'o'] : row.length === 2 ? ['a', 'o'] : ['a', 'i', 'u', 'e', 'o']; [...row].forEach((ch, k) => { KANA[ch] = { c, v: vs[k] }; }); }
      for (const [s, t] of [['ゃ', 'や'], ['ゅ', 'ゆ'], ['ょ', 'よ'], ['ぁ', 'あ'], ['ぃ', 'い'], ['ぅ', 'う'], ['ぇ', 'え'], ['ぉ', 'お']]) KANA[s] = KANA[t];
      KANA['ん'] = { c: 'n', v: 'u' }; KANA['っ'] = null; KANA['ー'] = 'long';
    })();
    function pico(text) {
      const c = ensure(); if (!c || !unlocked || !sfxOn()) return false;
      let t0 = c.currentTime + 0.02;
      const chars = [...String(text).replace(/[！!?？。、 　]/g, (m) => (m === '！' || m === '!' ? '!' : ''))];
      const base = 520 + Math.random() * 60;
      let n = 0;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i]; const k = KANA[ch];
        if (ch === '!') { continue; }
        if (k === undefined || k === null) { if (k === null) t0 += 0.04; continue; }
        const isLast = !chars.slice(i + 1).some((x) => KANA[x] && KANA[x] !== 'long');
        const rising = chars.includes('!') && isLast;
        const vowel = k === 'long' ? 2 : KANA_VOWEL[k.v];
        const freq = base * Math.pow(2, ([0, 5, 2, 3, -1][vowel] + (rising ? 5 : 0) - (i % 2) * 0.5) / 12);
        const dur = k === 'long' ? 0.14 : 0.09;
        const cons = k === 'long' ? '' : k.c;
        // しいん: k/t/p は はじける 出だし、s/h は いき、n/m/r/y/w は やわらかい
        if (cons === 'k' || cons === 't' || cons === 'p' || cons === 'g' || cons === 'd' || cons === 'b') noise(0.03, { vol: 0.05, freq: 2200, freqEnd: 900, delay: t0 - c.currentTime });
        else if (cons === 's' || cons === 'z' || cons === 'h') noise(0.05, { vol: 0.03, filter: 'highpass', freq: 3000, delay: t0 - c.currentTime });
        tone(freq, dur, { type: 'triangle', vol: 0.11, attack: 0.012, slide: rising ? 80 : -25, delay: t0 - c.currentTime });
        tone(freq * 2.01, dur * 0.7, { type: 'sine', vol: 0.035, attack: 0.01, delay: t0 - c.currentTime + 0.01 });
        t0 += dur + 0.025; n++;
      }
      return n > 0;
    }
    // [よみあげ] iPhone/Safari の くせ: さいしょの タップの なかで 1かい しゃべらせて 解錠、
    // utterance は 変数に もっておく(もっていないと とちゅうで 切れる)、pause 状態なら resume
    let voiceReady = false, jaVoice = null, currentUtter = null;
    function synth() { try { return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null; } catch (err) { return null; } }
    function pickVoice(ss) {
      if (jaVoice) return jaVoice;
      let list = []; try { list = ss.getVoices() || []; } catch (err) { list = []; }
      const ja = list.filter((v) => /^ja/i.test(v.lang || ''));
      // 「(Enhanced)/プレミアム/Google」など しつの たかい こえを ゆうせん
      jaVoice = ja.find((v) => /enhanced|premium|siri|拡張|プレミアム/i.test(v.name || '')) || ja.find((v) => /google|kyoko|o-ren|otoya/i.test(v.name || '')) || ja[0] || null;
      return jaVoice;
    }
    function voiceUnlock() {
      const ss = synth(); if (!ss || voiceReady) return;
      try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ja-JP'; ss.speak(u); voiceReady = true; } catch (err) {}
    }
    // クイックの かけごえ用に ことばを ととのえる: みじかく・パッと・まを つくらない。
    //  ・めいれい(たべろ)は「たべろっ!」— つまる おと + ! で 語尾を のばさず きる
    //  ・しつもん(こいびとは)は「こいびとは?」— 語尾を あげる
    //  ・話速は もじ数で かえる(みじかい ことばは 1.22、ながい ことばほど はやく、上限 1.4)。
    //    ぜんたいを はやまわしする のではなく、合成時の rate/pitch で いきおいを つける
    function shapeCue(text, o = {}) {
      let t = String(text).replace(/[！!？?。 　]/g, '').replace(/…/g, '、');
      const morae = t.replace(/[ゃゅょぁぃぅぇぉャュョァィゥェォ、]/g, '').length;
      const rate = o.rate || Math.min(1.4, morae <= 3 ? 1.22 : morae <= 6 ? 1.28 : 1.36);
      if (o.question) t += '?';
      else if (!/[っッんンー]$/.test(t)) t += 'っ!'; else t += '!';
      return { text: t, rate, pitch: o.pitch || (o.question ? 1.15 : 1.12), morae };
    }
    function tts(text, o = {}) {
      const ss = synth(); if (!ss) return false;
      try {
        if (ss.paused) ss.resume();
        ss.cancel();
        const c = shapeCue(text, o);
        const u = new SpeechSynthesisUtterance(c.text);
        u.lang = 'ja-JP'; u.rate = c.rate; u.pitch = c.pitch; u.volume = 1;
        const v = pickVoice(ss); if (v) u.voice = v;
        currentUtter = u;
        u.onend = () => { if (currentUtter === u) currentUtter = null; };
        duck(Math.max(450, 150 * c.morae));
        ss.speak(u);
        return true;
      } catch (err) { return false; }
    }
    function voice(text, o = {}) {
      if (!text || !sfxOn()) return false;
      const mode = o.mode || voiceMode();
      if (mode === 'off') return false;
      if (mode === 'tts') return tts(text, o);
      return pico(text);
    }
    return { play, voice, voiceMode, _shapeCue: shapeCue, settingsChanged, currentScene, currentSong, bgmJingle, bgmMoment, get unlocked() { return unlocked; }, _debug: () => ({ ctx, master, scene, track, step, fileSong: fileBgm && fileBgm.song, fileFailed }), _tracks: TRACKS };
  };
})();
