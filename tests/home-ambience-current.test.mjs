import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {habitats,soundscape} from '../home-environment/ambience/mix.mjs';
import {seasonalSignals} from '../home-environment/ambience/signals.mjs';
import {speciesFor} from '../home-environment/ambience/calls.mjs';
import {ringing} from '../home-environment/ambience/chime.mjs';
import {startAmbience} from '../home-ambience.mjs';
import {layersFor} from '../home-environment/home-climate.mjs';

const assets=new URL('../assets/ambience/',import.meta.url);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const stems=JSON.parse(readFileSync(new URL('sources.json',assets))).recordings;
const home={region:'home',season:'summer',time:'day',weather:'sunny'};

test('Only the approved field recordings ship, with individual credits and unchanged encoded bytes',()=>{
  assert.equal(Object.keys(stems).length,37);
  assert.deepEqual(readdirSync(assets).filter(f=>f.endsWith('.mp3')).sort(),
    Object.keys(stems).map(name=>name+'.mp3').sort());
  for(const [name,{sha256,sources,edit}] of Object.entries(stems)){
    assert.equal(sha(readFileSync(new URL(name+'.mp3',assets))),sha256,name);
    assert.ok(edit && sources.length,name);
    assert.ok(sources.every(s=>s.author && s.url && s.license),name);
  }
});

function mixSignature(){
  const hash=createHash('sha256');
  const keys=['base','level','wind','windExposure','shore','rain','breeze','breezeLevel','surface',
    'rainLevel','cutoff','rustleCutoff','rainCutoff'];
  for(const region of Object.keys(habitats).sort())
  for(const season of ['spring','summer','autumn','winter'])
  for(const time of ['morning','day','evening','night'])
  for(const weather of ['sunny','cloudy','rain','snow'])
  for(const wind of [.22,.6,1,1.45])
  for(const observed of [false,true]){
    const env={region,season,time,weather};
    const air={at:12,wind,rain:.8,layers:layersFor(env)};
    const signals=seasonalSignals(()=>1000);
    signals.setRegion(region);
    if(observed){
      signals.plant(region,12,.92);
      signals.drift(region,12,.27);
      signals.grass(12,.54);
      signals.sand(12,.81);
      signals.current(12,.83);
      signals.swash(12,.005);
    }
    const mix=soundscape({env,air},signals);
    const row=keys.map(k=>typeof mix[k]==='number'?Number(mix[k].toFixed(7)):mix[k]);
    row.push(speciesFor(env,air.layers.precipitation==='snow'));
    hash.update(JSON.stringify(row)+'\n');
  }
  return hash.digest('hex');
}

test('6,656 climate/motion combinations match the approved v11 mix and species',()=>{
  assert.equal(mixSignature(),'07c7894961ff8b0a2585f2082443c58403f4cb261fcf3b8a6568206d4c4d39ad');
});

function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
}

function chimeSignature(){
  const rng=random(632), next=ringing(rng), result=[];
  for(let t=0;t<1200;t+=.25){
    const state={env:home,air:{at:t,layers:{}}};
    const mix={windExposure:.50+.47*Math.sin(t*.13),rain:0};
    const event=next(state,mix,t,t%7<1);
    if(event)result.push([t,event.name,event.hits,+event.level.toFixed(7),+event.cutoff.toFixed(5),event.pan,event.rate]);
  }
  assert.ok(result.length>30 && new Set(result.map(row=>row[1])).size===2);
  return sha(JSON.stringify(result));
}

test('Miyajidake phrases, gains, pan and exact strikes retain v10 wind timing',()=>{
  assert.equal(chimeSignature(),'7ba4d1b942e87a160e8b1c29f7dcee24ae3a79520b88a7137b5223297a20de1b');
  const next=ringing(random(3));
  for(let t=0;t<300;t+=.25){
    assert.equal(next({env:home,air:{at:t,layers:{}}},{windExposure:.1,rain:0},t,false),undefined);
  }
});

test('Pending transfers cancel on navigation and backgrounding, resume once, and tear down on destroy',async t=>{
  const requests=[],win=new EventTarget(),doc=new EventTarget();
  class Request{
    open(method,url){this.url=url;}
    send(){requests.push(this);}
    abort(){this.aborted=true;this.onabort();}
  }
  const descriptors=Object.getOwnPropertyDescriptors(globalThis);
  const globals={window:win,document:doc,XMLHttpRequest:Request};
  for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{configurable:true,value});
  const api=startAmbience({state:'running',currentTime:0},null,()=>({
    env:home,air:{at:0,wind:1.45,layers:layersFor(home),rain:0},volume:.32
  }));
  t.after(()=>{
    api.destroy();
    for(const key of Object.keys(globals)){
      if(descriptors[key])Object.defineProperty(globalThis,key,descriptors[key]);
      else delete globalThis[key];
    }
  });
  const pair=()=>requests.slice(-2).map(r=>r.url.pathname.split('/').pop()).sort();
  assert.deepEqual(pair(),['meadow.mp3','room.mp3']);
  win.dispatchEvent(new Event('beforeunload'));
  win.dispatchEvent(new Event('pagehide'));
  await new Promise(resolve=>setTimeout(resolve,5));
  api.tick();
  assert.equal(requests.length,2);
  assert.ok(requests.every(r=>r.aborted));
  win.dispatchEvent(new Event('pageshow'));
  api.tick();
  assert.equal(requests.length,4);
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  api.tick();
  assert.ok(requests.every(r=>r.aborted));
  doc.hidden=false;
  doc.dispatchEvent(new Event('visibilitychange'));
  api.tick();
  assert.equal(requests.length,6);
  assert.deepEqual(pair(),['meadow.mp3','room.mp3']);
  win.dispatchEvent(new Event('beforeunload'));
  api.tick();
  assert.equal(requests.length,6);
  const gesture=new Event('pointerdown');
  Object.defineProperty(gesture,'isTrusted',{value:true});
  win.dispatchEvent(gesture);
  assert.equal(requests.length,8);
});
