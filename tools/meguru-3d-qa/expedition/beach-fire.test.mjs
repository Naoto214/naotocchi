import assert from 'node:assert/strict';
import test from 'node:test';
import {startAmbience} from '../../../home-ambience.mjs';

test('a fire voice follows distance, ambience volume and page lifecycle',t=>{
  const win=new EventTarget(),doc=new EventTarget(),voices=[];
  let state={volume:.4,env:{region:'sea',time:'evening',weather:'sunny',season:'summer'},air:{at:2,wind:.2,layers:{},campfire:.5}};
  const originals={window:globalThis.window,document:globalThis.document,XMLHttpRequest:globalThis.XMLHttpRequest};
  Object.assign(globalThis,{window:win,document:doc,XMLHttpRequest:class {open(){}send(){}abort(){this.onabort?.();}}});
  const ctx={state:'running',currentTime:2,
    createBuffer(channels,frames,rate){assert.equal(channels,1);assert.equal(rate,16000);return {duration:frames/rate,getChannelData:()=>new Float32Array(frames)};},
    createBufferSource(){const node={connect(gain){this.gain=gain;},disconnect(){},start(){this.started=true;},stop(){this.stopped=true;this.onended?.();}};voices.push(node);return node;},
    createGain(){return {connect(){},disconnect(){},gain:{value:0,setTargetAtTime(v){this.value=v;},cancelScheduledValues(){}}};}};
  const api=startAmbience(ctx,{},()=>state);t.after(()=>{
    api.destroy();
    for(const [name,value] of Object.entries(originals))if(value===undefined)delete globalThis[name];else globalThis[name]=value;
  });
  assert.equal(voices.length,1);assert.equal(voices[0].loop,true);assert.equal(voices[0].gain.gain.value,.48*.5*.4);
  state.air.campfire=.08;api.tick();assert.equal(voices.length,1);assert.ok(voices[0].gain.gain.value<.02);
  state.env.weather='rain';state.air.campfire=0;api.tick();assert.equal(voices[0].stopped,true);
  state.env.weather='sunny';state.air.campfire=1;api.tick();assert.equal(voices.length,2);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.ok(voices[1].stopped);
  doc.hidden=false;state=null;api.tick();assert.equal(voices.length,2);
});
