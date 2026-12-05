// Base texture and the animals that can be heard in each painting.
export const habitats = {
  forest: ['leaves','bird','insect','cicada'], countryside: ['meadow','bird','frog','insect','cicada'],
  river_lake: ['brook','bird','frog'], mountain: ['ridge','bird'], home: ['room','bird'],
  city: ['traffic','bird'], jungle: ['jungle','tropic','insect','frog'], snow: ['snow','bird'],
  desert: ['sand','bird'], sea: ['surf','gull'], deepsea: ['abyss'],
  memory_lake: ['lake','bird','insect'], star_stop: ['stars']
};

export function soundscape({env, air}) {
  const {region, season, time, weather} = env;
  const [base, ...animals] = habitats[region] || habitats.home;
  const sealed = ['deepsea','star_stop','memory_lake'].includes(region);
  const rain = air.layers?.precipitation === 'rain' ? air.rain : 0;
  const snow = air.layers?.precipitation === 'snow';
  const quiet = sealed ? 1 : snow ? .58 : weather === 'cloudy' ? .83 : 1;
  const wind = ['deepsea','star_stop'].includes(region) ? .5 : air.wind;
  const dark = time === 'night' || time === 'evening';
  const calls = animals.filter(animal => {
    if (animal === 'insect') return dark && ['summer','autumn'].includes(season);
    if (animal === 'cicada') return time === 'day' && season === 'summer';
    if (animal === 'frog') return dark && season === 'summer';
    return time !== 'night';
  });
  const interval = (time === 'morning' ? 9 : 16) * (rain || snow ? 3 : 1)
    * (season === 'winter' || ['desert','home','snow'].includes(region) ? 2 : 1);
  const breeze = {brook:'leaves',lake:'leaves',surf:'ridge',traffic:'leaves',room:'meadow'}[base];
  const hush = season === 'winter' && !sealed ? .83 : 1;
  return {base, calls, interval, rain, breeze, breezeLevel:Math.max(0,wind-.18)*.2,
    level:quiet*(.46+.25*wind)*(dark ? .83 : 1)*hush,
    cutoff:region === 'home' ? 790 : season === 'autumn' ? 6400 : 4900};
}

// One buffer per live voice. Replacements retain only the last fading base.
export function startAmbience(ctx, output, read) {
  const slots = new Map();
  let tail, nextCall = 0, lastBase;
  let leaving = false, pageHidden = false;
  function retire(v, fade) {
    if (!v) return;
    v.request?.abort();
    if (!v.source) return;
    const now = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(.00001,now,Math.max(.008,fade/5));
    v.source.stop(now+fade);
  }
  function remove(key,fade) {
    const voice = slots.get(key);
    slots.delete(key);
    retire(voice,fade);
    return voice;
  }
  async function load(key,name,level,cutoff,loop) {
    const v = {name,level,cutoff};
    slots.set(key,v);
    try {
      // XHR can cancel its own transfer before WebKit tears down the document.
      const bytes = await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        v.request = request;
        request.open('GET',new URL('./assets/ambience/'+name+'.mp3',import.meta.url));
        request.responseType = 'arraybuffer';
        request.onload = () => request.status === 200 ? resolve(request.response) : reject(Error(request.status));
        request.onerror = request.onabort = () => reject(Error('Sound transfer interrupted'));
        request.send();
      });
      v.request = null;
      if (slots.get(key)!==v || leaving) return;
      const buffer = await ctx.decodeAudioData(bytes);
      if (slots.get(key)!==v || !read() || ctx.state!=='running') return;
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      v.source=source; v.filter=filter; v.gain=gain;
      source.buffer=buffer; source.loop=loop;
      filter.frequency.value=v.cutoff; gain.gain.value=0;
      source.connect(filter); filter.connect(gain); gain.connect(output);
      gain.gain.setTargetAtTime(v.level,ctx.currentTime,loop ? .5 : .025);
      source.onended=()=>{
        source.disconnect(); filter.disconnect(); gain.disconnect(); v.source=null;
        if(slots.get(key)===v) slots.delete(key);
        if(tail===v) tail=null;
      };
      source.playbackRate.value=loop?1:.88+Math.random()*.22;
      source.start(0,loop?Math.random()*buffer.duration:0);
      if(key==='base' && tail) retire(tail,2.5);
    } catch {
      // Missing audio never blocks game input. Retry on the next scene or after a delay.
      v.retry=ctx.currentTime+30;
      if (key==='base' && slots.get(key)===v) retire(tail,1.5);
    } finally {
      v.request = null;
      if(!v.source && !v.retry && slots.get(key)===v) slots.delete(key);
    }
  }
  function layer(key,name,level,cutoff) {
    const v=slots.get(key);
    if(v && v.name===name && !(v.retry<=ctx.currentTime)) {
      v.level=level; v.cutoff=cutoff;
      v.gain?.gain.setTargetAtTime(level,ctx.currentTime,.65);
      v.filter?.frequency.setTargetAtTime(cutoff,ctx.currentTime,.8);
      return;
    }
    if(v) {
      if(key==='base' && name && v.source) {
        retire(tail,.04);
        slots.delete(key);
        // Keep the old bed audible during a slow fetch. Fade it once the new bed starts.
        tail=v;
      }
      else remove(key,1.8);
    }
    if(name) load(key,name,level,cutoff,true);
  }
  function clear() {
    for(const key of slots.keys()) remove(key,.06);
    retire(tail,.06); tail=null; lastBase=null;
  }
  function tick() {
    const state=leaving || document.hidden ? null : read();
    if(!state || ctx.state!=='running') { clear(); return; }
    const s=soundscape(state), now=ctx.currentTime;
    const gain=state.volume;
    layer('base',s.base,gain*s.level,s.cutoff);
    layer('breeze',s.breeze || null,gain*s.breezeLevel,s.cutoff);
    layer('rain',s.rain?'rain':null,gain*.38*s.rain,s.cutoff);
    if(lastBase!==s.base) { nextCall=now+2+Math.random()*7; remove('animal',.35); lastBase=s.base; }
    if(now>=nextCall) {
      nextCall=now+s.interval*(.55+Math.random()*1.5);
      const animal=s.calls[Math.floor(Math.random()*s.calls.length)];
      if(animal) { remove('animal',.1); load('animal',animal+Math.floor(Math.random()*2),gain*(s.base==='room' ? .13 : .32),s.cutoff,false); }
    }
  }
  const timer=setInterval(tick,500);
  const visibility=()=>{if(document.hidden) clear(); else tick();};
  document.addEventListener('visibilitychange',visibility);
  const beforeUnload = () => {
    leaving = true;
    clear();
  };
  const hide = () => { pageHidden = leaving = true; clear(); };
  const show = () => { pageHidden = leaving = false; tick(); };
  // WebKit continues running timers between beforeunload and pagehide.
  // Interaction with the same document also recovers a cancelled navigation.
  const resumeInteraction = event => {
    if (leaving && !pageHidden && event.isTrusted) show();
  };
  window.addEventListener('pointerdown',resumeInteraction,true);
  window.addEventListener('keydown',resumeInteraction,true);
  window.addEventListener('beforeunload',beforeUnload,true);
  window.addEventListener('pagehide',hide);
  window.addEventListener('pageshow',show);
  tick();
  return {tick, destroy(){
    clearInterval(timer); clear();
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pointerdown',resumeInteraction,true);
    window.removeEventListener('keydown',resumeInteraction,true);
    window.removeEventListener('beforeunload',beforeUnload,true);
    window.removeEventListener('pagehide',hide);
    window.removeEventListener('pageshow',show);
  }};
}
