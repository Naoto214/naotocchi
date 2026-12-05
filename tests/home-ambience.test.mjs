import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {soundscape,habitats,startAmbience} from '../home-ambience.mjs';
import {layersFor} from '../home-environment/home-climate.mjs';

test('Every seasonal painting resolves to shipped audio and approved precipitation',()=>{
  assert.equal(Object.keys(habitats).length,13);
  const shipped=new Set();
  for(const region of Object.keys(habitats))
    for(const season of ['spring','summer','autumn','winter'])
      for(const time of ['morning','day','evening','night'])
        for(const weather of ['sunny','cloudy','rain','snow']){
          const env={region,season,time,weather}, layers=layersFor(env);
          const mix=soundscape({env,air:{layers,wind:.22,rain:.7}});
          assert.equal(mix.rain,layers.precipitation==='rain'?.7:0);
          shipped.add(mix.base);
          if(mix.rain) shipped.add('rain');
          for(const call of mix.calls) {
            shipped.add(call+'0'); shipped.add(call+'1');
            if(call==='cicada')assert.equal(season+' '+time,'summer day');
            if(region==='deepsea'||region==='star_stop')assert.fail('sealed world has fauna');
          }
        }
  assert.equal(shipped.size,26);
  for(const name of shipped)assert.ok(statSync(new URL('../assets/ambience/'+name+'.mp3',import.meta.url)).size>0);
});

test('Pending sound requests stop during navigation and restart once on return', async t => {
  const requests = [];
  const window = new EventTarget();
  const document = new EventTarget();
  class Request {
    open(method,url) { this.url = url; }
    send() { requests.push(this); }
    abort() { this.aborted = true; this.onabort(); }
  }
  const descriptors = Object.getOwnPropertyDescriptors(globalThis);
  const globals = {window,document,XMLHttpRequest:Request};
  for (const [name,value] of Object.entries(globals)) {
    Object.defineProperty(globalThis,name,{configurable:true,value});
  }
  const env = {region:'home',season:'spring',time:'morning',weather:'sunny'};
  const instance = startAmbience({currentTime:0,state:'running'},null,() => ({
    env, air:{wind:.22}, volume:.32
  }));
  t.after(() => {
    instance.destroy();
    for (const name of Object.keys(globals)) {
      if (descriptors[name]) Object.defineProperty(globalThis,name,descriptors[name]);
      else delete globalThis[name];
    }
  });
  assert.deepEqual(requests.map(r=>r.url.pathname.split('/').pop()),['room.mp3','meadow.mp3']);
  window.dispatchEvent(new Event('beforeunload'));
  instance.tick();
  assert.ok(requests.every(r=>r.aborted));
  assert.equal(requests.length,2);
  window.dispatchEvent(new Event('pagehide'));
  await new Promise(resolve=>setTimeout(resolve,5));
  instance.tick();
  assert.equal(requests.length,2);
  window.dispatchEvent(new Event('pageshow'));
  instance.tick();
  assert.equal(requests.length,4);
  window.dispatchEvent(new Event('beforeunload'));
  await new Promise(resolve=>setTimeout(resolve,5));
  instance.tick();
  assert.equal(requests.length,4,'a slow destination leaves the old document alive between events');
  const gesture = new Event('pointerdown');
  Object.defineProperty(gesture,'isTrusted',{value:true});
  window.dispatchEvent(gesture);
  assert.equal(requests.length,6,'cancelled navigation resumes on interaction with the original page');
});
