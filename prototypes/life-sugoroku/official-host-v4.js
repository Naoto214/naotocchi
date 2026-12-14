const files=['official/quick.js','official/games.js','official-cpu-v4.mjs','official-runtime-v4.mjs','official/host.css','official-catalog-v6.mjs','official-observer-v6.mjs','official-normal-cpu-v6.mjs','official/controls.js','official/controls.css','official/art-v6.js','official/canvas-illustrations.js','official/hud-art.js'];

async function readFile(path,format){
 const response=await fetch(new URL(path,import.meta.url));
 if(!response.ok)throw Error('正式ゲームの読み込みに失敗しました: '+path);
 return response[format]();
}

async function embeddedImage(path){
 const blob=await readFile('../../'+path,'blob');
 const data=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
 return [path,data];
}

// Every seat uses these immutable files. A failed load must allow another try.
let sourceBundle;
function loadSourceBundle(){
 if(!sourceBundle){
  sourceBundle=Promise.all([
   Promise.all(files.map(path=>readFile(path,'text'))),
   readFile('official/art-assets-v6.json','json')
    .then(paths=>Promise.all(paths.map(embeddedImage))).then(Object.fromEntries)
  ]).catch(error=>{sourceBundle=undefined;throw error;});
 }
 return sourceBundle;
}

export async function mountOfficialFrame(parent,{onSnapshot=()=>{},onError=()=>{},onSound,onVoice}={}) {
 const [texts,assetSources]=await loadSourceBundle();
 const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.title='公式ミニゲーム';frame.style.cssText='width:100%;max-width:360px;height:540px;border:0';
 const code=texts.slice(10).join('\n')+'\n'+texts.slice(5,9).join('\n').replace(/export /g,'')+'\n'+texts[0]+'\n'+texts[1]+'\n'+texts[2].replace(/export /g,'')+'\n'+texts[3].replace(/^import .*;\n/gm,'').replace(/export /g,'');
 const driver=`const artData=NAOKORO_ART_V6,atlases={};
 const assetSources=${JSON.stringify(assetSources)};
 for(const [key,path]of Object.entries(artData.atlases)){const image=document.createElement('img');atlases[key]=image;image.src=assetSources[path];}
 const descriptors=Object.fromEntries(Object.entries(artData.descriptors).map(([key,d])=>[key,{...d,...(d.asset?{asset:assetSources[d.asset]}:{}),...(d.atlas?{image:atlases[d.atlas]}:{})}]));
 const art=NaotocchiCanvasIllustrations.create({document,resolve:s=>descriptors[s]});art.sceneryAtlas=atlases.scenery;
 const artFailed=[];document.getElementById('game').textContent='正式画像を準備しています';await Promise.all(Object.keys(descriptors).map(async key=>{if((await art.prepare([key],{decode:true})).some(ok=>!ok))artFailed.push(key);}));if(artFailed.length)throw Error('正式イラストの読み込みに失敗しました: '+artFailed.join(' '));
 let runtime,live=false,speed=1;const nativeRaf=requestAnimationFrame.bind(window),nativeNow=performance.now.bind(performance);let dirty=false;const timing={last:null,acc:0};const box=document.getElementById('game');const scratch=document.createElement('canvas').getContext('2d');let gameContext;
 function activeContext(){
  if(gameContext?.canvas.isConnected)return gameContext;
  gameContext=box.querySelector('canvas.mg-canvas')?.getContext('2d');
  return gameContext||scratch;
 }
 const overrides={};
 const context=new Proxy(overrides,{
  get(o,k){if(k in o)return o[k];const c=activeContext();return typeof c[k]==='function'?(...args)=>activeContext()[k](...args):c[k];},
  set(o,k,v){if(typeof v==='function')o[k]=v;else activeContext()[k]=v;return true;}
 });
 installOfficialHudArt(box,art,descriptors);
 function send(){parent.postMessage({type:'official-snapshot',snapshot:runtime.snapshot()},'*');}
 addEventListener('message',e=>{if(e.source!==parent)return;try{const m=e.data;if(m.type==='start'){if(runtime){location.reload();return;}runtime=createOfficialRuntime({realm:window,container:box,context,art,onSound:${typeof onSound==='function'}?name=>parent.postMessage({type:'official-sound',name},'*'):undefined,onVoice:${typeof onVoice==='function'}?(text,options)=>{parent.postMessage({type:'official-voice',text,options},'*');return true;}:undefined});runtime.start(m.options);if(m.options.gameId==='flee'){const legend=document.createElement('div');legend.className='actor-legend';for(const [symbol,label] of [['🐣','あなた'],['👻','おばけ']]){const icon=document.createElement('canvas');icon.width=icon.height=40;art.drawSymbol(icon.getContext('2d'),symbol,0,0,40);legend.append(icon,document.createTextNode(label));}box.prepend(legend);}live=true;send();}else if(m.type==='snapshot'){runtime.flushInputs();send();}else if(m.type==='pause'){runtime.flushInputs();live=false;timing.last=null;timing.acc=0;send();}else if(m.type==='resume')live=true;else if(m.type==='speed'){if(!runtime?.snapshot().cpu)throw Error('fast-forward requires a CPU seat');if(!Number.isInteger(m.value)||m.value<1||m.value>60)throw Error('invalid playback speed');speed=m.value;}}catch(error){parent.postMessage({type:'official-error',error:String(error)},'*');}});
 // Native pointer events are queued into virtual frames; only synthetic events reach official handlers.
 window.addEventListener('click',capture,true);
 window.addEventListener('pointerdown',capture,true);window.addEventListener('pointermove',capture,true);window.addEventListener('pointerup',capture,true);window.addEventListener('pointercancel',capture,true);
 function capture(e){if(!e.isTrusted||!runtime)return;e.preventDefault();e.stopImmediatePropagation();if(runtime.snapshot().cpu)return;const key=e.target?.closest?.('.mg-pad-key')?.dataset?.key,d={left:[-24,0],right:[24,0],up:[0,-24],down:[0,24]}[key];if(d){if(e.type==='pointerdown'||e.type==='click'&&e.detail===0){dirty=true;runtime.input({type:'pointerdown',x:160,y:46,target:'pad'});runtime.input({type:'pointermove',x:160+d[0],y:46+d[1],target:'pad'});runtime.input({type:'pointerup',x:160+d[0],y:46+d[1],target:'pad'});}return;}if(e.type==='click')return;const c=e.target?.closest?.('.mg-pad, .mg-canvas');if(!c)return;const r=c.getBoundingClientRect(),pad=c.classList?.contains('mg-pad');dirty=true;runtime.input({type:e.type,x:(e.clientX-r.left)*320/r.width,y:(e.clientY-r.top)*(pad?92:c.height)/r.height,...(pad?{target:'pad'}:{})});try{if(e.type==='pointerdown')c.setPointerCapture(e.pointerId);}catch{}}
 let ticks=0;function tick(){const count=advanceOfficialClock(timing,nativeNow(),!!runtime&&live&&!document.hidden);for(let i=0;i<count*speed;i++){runtime.step();if(dirty||++ticks%30===0||runtime.snapshot().done){send();dirty=false;if(runtime.snapshot().done){live=false;break;}}}nativeRaf(tick);}nativeRaf(tick);parent.postMessage({type:'official-ready'},'*');`;
 frame.srcdoc='<!doctype html><meta charset="utf-8"><style>'+texts[4]+'\n'+texts[9]+'</style><div id="game"></div><script type="module">'+ ('try{'+code+'\n'+driver+"}catch(error){parent.postMessage({type:'official-error',error:String(error)},'*');}").replace(/<\/script/gi,'<\\/script')+'<\/script>';
 const listener=e=>{if(e.source!==frame.contentWindow)return;if(e.data?.type==='official-snapshot')onSnapshot(e.data.snapshot);if(e.data?.type==='official-error'){readyReject(Error(e.data.error));onError(e.data.error);}if(e.data?.type==='official-sound')onSound?.(e.data.name);if(e.data?.type==='official-voice')onVoice?.(e.data.text,e.data.options);if(e.data?.type==='official-ready')readyResolve();};let readyResolve,readyReject;const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});window.addEventListener('message',listener);parent.append(frame);
 return {frame,ready,start:async options=>{await ready;frame.contentWindow.postMessage({type:'start',options},'*');},snapshot:()=>frame.contentWindow.postMessage({type:'snapshot'},'*'),pause:()=>frame.contentWindow.postMessage({type:'pause'},'*'),resume:()=>frame.contentWindow.postMessage({type:'resume'},'*'),speed:value=>frame.contentWindow.postMessage({type:'speed',value},'*'),destroy:()=>{window.removeEventListener('message',listener);frame.remove();}};
}
