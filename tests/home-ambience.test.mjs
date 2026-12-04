import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {soundscape,habitats} from '../home-ambience.mjs';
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
