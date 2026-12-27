import {soundscape} from './home-environment/ambience/mix.mjs';
import {seasonalSignals} from './home-environment/ambience/signals.mjs';
import {seasonalScheduler} from './home-environment/ambience/calls.mjs';
import {ringing} from './home-environment/ambience/chime.mjs';

export {soundscape, habitats} from './home-environment/ambience/mix.mjs';

function sceneKey({region, season, time, weather}) {
  return [region, season, time, weather].join('/');
}

export function startAmbience(ctx, output, read, departure = null) {
  const slots = new Map(), fading = new Set(), shortClips = new Map();
  const signals = seasonalSignals();
  let tail, scene, nextCall, nextChime;
  let leaving = !!departure, pageHidden = departure === 'pagehide';

  function retire(voice, fade) {
    if (!voice) return;
    voice.request?.abort();
    if (!voice.source) return;
    if (!fading.has(voice) && fading.size >= 3) {
      const oldest = fading.values().next().value;
      fading.delete(oldest);
      oldest.source.stop();
    }
    fading.add(voice);
    const now = ctx.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(.00001, now, Math.max(.008, fade / 5));
    voice.source.stop(now + fade);
  }
  function remove(key, fade) {
    const voice = slots.get(key);
    slots.delete(key);
    retire(voice, fade);
  }
  function retireTail(fade) {
    retire(tail, fade);
    tail = null;
  }
  function bytesFor(voice) {
    return new Promise((resolve, reject) => {
      // Cancel the transfer before WebKit tears down the document.
      const request = new XMLHttpRequest();
      voice.request = request;
      request.open('GET', new URL('./assets/ambience/' + voice.name + '.mp3', import.meta.url));
      request.responseType = 'arraybuffer';
      request.onload = () => request.status === 200 ? resolve(request.response) : reject(Error(request.status));
      request.onerror = request.onabort = () => reject(Error('Sound transfer interrupted'));
      request.send();
    });
  }
  async function load(key, name, level, cutoff, cue) {
    const voice = {name, level, cutoff, cue};
    const requestedScene = scene;
    slots.set(key, voice);
    try {
      let buffer = shortClips.get(name);
      if (!buffer) {
        const bytes = await bytesFor(voice);
        voice.request = null;
        if (slots.get(key) !== voice || leaving) return;
        buffer = await ctx.decodeAudioData(bytes);
      }
      if (slots.get(key) !== voice || leaving || document.hidden || ctx.state !== 'running') return;
      const state = read();
      if (!state || (cue && (sceneKey(state.env) !== requestedScene || ctx.currentTime > cue.expires))) return;
      if (cue && buffer.duration < 14 && !shortClips.has(name)) {
        if (shortClips.size >= 3) shortClips.delete(shortClips.keys().next().value);
        shortClips.set(name, buffer);
      }
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      const pan = cue && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      Object.assign(voice, {source, filter, gain});
      source.buffer = buffer;
      source.loop = !cue;
      source.playbackRate.value = cue?.rate ?? 1;
      filter.frequency.value = voice.cutoff;
      gain.gain.value = 0;
      source.connect(filter);
      if (pan) {
        pan.pan.value = cue.pan;
        filter.connect(pan);
        pan.connect(gain);
      } else filter.connect(gain);
      gain.connect(output);
      gain.gain.setTargetAtTime(voice.level, ctx.currentTime, cue ? .025 : .5);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        pan?.disconnect();
        gain.disconnect();
        voice.source = null;
        fading.delete(voice);
        if (slots.get(key) === voice) slots.delete(key);
        if (tail === voice) tail = null;
      };
      source.start(0, cue ? 0 : Math.random() * buffer.duration);
      if (cue?.hits) window.NaotocchiHomeChimeStrike = {at:state.air.at, hits:cue.hits};
      if (key === 'base') retireTail(2.5);
    } catch {
      if (!cue) voice.retry = ctx.currentTime + 30;
      if (key === 'base' && slots.get(key) === voice) retireTail(1.5);
    } finally {
      voice.request = null;
      if (!voice.source && !voice.retry && slots.get(key) === voice) slots.delete(key);
    }
  }

  function adjustLevel(voice, level, smoothing) {
    if (voice.level === level) return;
    voice.level = level;
    voice.gain?.gain.setTargetAtTime(level, ctx.currentTime, smoothing);
  }
  function layer(key, name, level, cutoff, movingWind = false) {
    const voice = slots.get(key);
    if (voice && voice.name === name && !(voice.retry <= ctx.currentTime)) {
      adjustLevel(voice, level, movingWind && level > (voice.gain?.gain.value ?? 0) ? .28 : .65);
      if (voice.cutoff !== cutoff) {
        voice.cutoff = cutoff;
        voice.filter?.frequency.setTargetAtTime(cutoff, ctx.currentTime, .8);
      }
      return;
    }
    if (voice) {
      if (key === 'base' && name && voice.source) {
        retireTail(.04);
        slots.delete(key);
        // Keep the old bed until the new recording starts.
        tail = voice;
      } else remove(key, 1.8);
    }
    if (name) load(key, name, level, cutoff);
  }
  // Feed the ferry motor through the existing ambience bus and lifecycle.
  function motor(throttle, volume) {
    if (!throttle) {
      if (slots.has('motor')) remove('motor', .45);
      return;
    }
    let voice = slots.get('motor');
    if (!voice) {
      const source = ctx.createOscillator(), gain = ctx.createGain();
      source.type = 'triangle';
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(output);
      voice = {source, gain};
      slots.set('motor', voice);
      source.onended = () => { source.disconnect(); gain.disconnect(); fading.delete(voice); };
      source.start();
    }
    voice.source.frequency.setTargetAtTime(58 + 19 * throttle, ctx.currentTime, .55);
    adjustLevel(voice, volume * (.032 + .045 * throttle), .38);
  }
  // Only a nearby, lit fire in the private walking scene supplies this signal.
  function campfire(strength, volume) {
    if (!(strength > .004)) {
      if (slots.has('campfire')) remove('campfire', .3);
      return;
    }
    let voice = slots.get('campfire');
    if (!voice) {
      const rate = 16000, buffer = ctx.createBuffer(1, 4 * rate, rate), data = buffer.getChannelData(0);
      let ember = 0, low = 0;
      for (let i = 0; i < data.length; i++) {
        const noise = 2 * Math.random() - 1;
        if (Math.random() < .00046) ember = .24 + .58 * Math.random();
        ember *= .967;
        low += .07 * (noise - low);
        data[i] = .065 * low + ember * noise;
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer; source.loop = true; gain.gain.value = 0;
      source.connect(gain); gain.connect(output);
      voice = {source, gain, level:0}; slots.set('campfire', voice);
      source.onended = () => { source.disconnect(); gain.disconnect(); fading.delete(voice); };
      source.start(0, Math.random() * buffer.duration);
    }
    adjustLevel(voice, .48 * strength * volume, .24);
  }
  function clear() {
    if (window.homeSoundSignals === signals) {
      delete window.homeSoundSignals;
      delete window.NaotocchiHomeChimeStrike;
    }
    signals.setRegion(null);
    for (const key of slots.keys()) remove(key, .06);
    retireTail(.06);
    // Include voices already fading from earlier scene changes when leaving the home.
    for (const voice of fading) retire(voice, .06);
    scene = null;
  }
  function tick() {
    const state = leaving || document.hidden || ctx.state !== 'running' ? null : read();
    if (!state) {
      if (scene != null || slots.size) clear();
      return;
    }
    const key = sceneKey(state.env);
    if (scene !== key) {
      scene = key;
      remove('detail', .45);
      delete window.NaotocchiHomeChimeStrike;
      nextCall = seasonalScheduler();
      nextChime = ringing();
      signals.setRegion(state.env.region);
      window.homeSoundSignals = signals;
    }
    const mix = soundscape(state, signals), volume = state.volume, now = ctx.currentTime;
    motor(state.air.engine, volume);
    if (state.air.campfire || slots.has('campfire')) campfire(state.air.campfire, volume);
    layer('base', mix.base, volume * mix.level, mix.cutoff, mix.windBed);
    layer('breeze', mix.breezeLevel > .008 ? mix.breeze : null, volume * mix.breezeLevel, mix.rustleCutoff, true);
    layer('rain', mix.rain ? 'rain-' + mix.surface : null, volume * mix.rainLevel, mix.rainCutoff);
    const active = slots.get('detail');
    if (active) adjustLevel(active, volume * active.cue.level, .045);
    const cue = nextChime(state, mix, now, !!active) || nextCall(state, mix, signals, now, !!active);
    if (cue) load('detail', cue.name, volume * cue.level, cue.cutoff, cue);
  }

  const timer = setInterval(tick, 250);
  const visibility = () => document.hidden ? clear() : tick();
  const beforeUnload = () => { leaving = true; clear(); };
  const hide = () => { pageHidden = leaving = true; clear(); };
  const show = () => { pageHidden = leaving = false; tick(); };
  // WebKit can continue timers between beforeunload and pagehide. A trusted gesture
  // on this document also recovers playback when the user cancels navigation.
  const resumeInteraction = event => {
    if (leaving && !pageHidden && event.isTrusted) show();
  };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pointerdown', resumeInteraction, true);
  window.addEventListener('keydown', resumeInteraction, true);
  window.addEventListener('beforeunload', beforeUnload, true);
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', show);
  tick();
  return {tick, destroy() {
    leaving = true;
    clearInterval(timer);
    clear();
    shortClips.clear();
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pointerdown', resumeInteraction, true);
    window.removeEventListener('keydown', resumeInteraction, true);
    window.removeEventListener('beforeunload', beforeUnload, true);
    window.removeEventListener('pagehide', hide);
    window.removeEventListener('pageshow', show);
  }};
}
