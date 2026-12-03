import {editionURL,viewportMode,dimension,shortName} from './trial-viewport.mjs';
import {versions, settings, trialURL} from './trial-settings.mjs';
let shell=null;
try { if(parent!==self && parent.NaotocchiTrialFit)shell=parent; } catch {}
const scene = window.NaotocchiEnvCompare;
const edition = Object.keys(versions).find(key => versions[key][0] === location.pathname.split('/').at(-2));
const params = new URLSearchParams(location.search);
const state = {...settings(params), region:scene.region, season:scene.season, time:scene.time, weather:scene.weather, count:String(scene.count)};
state.fit=viewportMode(params.get('fit'));
if(state.fit==='measured'){
  state.refw=dimension(params.get('refw'),393);
  state.refh=dimension(params.get('refh'),844);
}
const seed = window.NaotocchiEnvironmentSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
const menu = document.createElement('details');
menu.style.cssText = 'position:fixed;top:max(2px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483647;background:#fffdf2f5;color:#28392d;border:1px solid #8d998b;border-radius:8px;padding:4px 9px;font:14px/1.5 system-ui,sans-serif;max-width:min(90vw,25rem);max-height:60dvh;overflow:auto';
const summary = document.createElement('summary');
summary.textContent = shortName[edition]+'・比較';
summary.setAttribute('aria-label',versions[edition][1]+'・'+state.count+'体の比較メニュー');
const details = document.createElement('div');
const display = document.createElement('output');
const nav = document.createElement('nav');
nav.style.cssText = 'display:flex;flex-wrap:wrap;gap:.3rem .8rem';
const links = Object.keys(versions).filter(id=>id!==edition).map(id=>{
  const a = document.createElement('a'); a.textContent=versions[id][1];nav.append(a);
  return [id,a];
});
const back=document.createElement('a');back.textContent='条件を選び直す';nav.append(back);
const live=document.createElement('a');live.textContent='公開中の本番';live.href='https://naoto214.github.io/naotocchi/';nav.append(live);
const direct=document.createElement('a');direct.textContent='この画面寸法で直接試す';nav.append(direct);
const fitted=document.createElement('a');fitted.textContent='縦長の基準で試す';nav.append(fitted);
for(const a of nav.children){a.style.color='#215039';a.target=shell?'_parent':'_self';}
const fullscreen=document.createElement('button');fullscreen.type='button';fullscreen.textContent='全画面表示';
const ownerDoc=shell?shell.document:document;
fullscreen.hidden=!ownerDoc.fullscreenEnabled;
fullscreen.onclick=async()=>{try{
 if(ownerDoc.fullscreenElement)await ownerDoc.exitFullscreen();else await ownerDoc.documentElement.requestFullscreen();
 fullscreen.textContent=ownerDoc.fullscreenElement?'全画面を終了':'全画面表示';update();
}catch{feedback.textContent='このブラウザでは全画面表示を利用できません';}};
const reset=document.createElement('button');reset.type='button';reset.textContent='ゲームを1倍に戻す';
const copy=document.createElement('button');copy.type='button';copy.textContent='試遊 URL をコピー';
const feedback=document.createElement('span');feedback.setAttribute('role','status');
const input=document.createElement('input');input.readOnly=true;input.hidden=true;input.setAttribute('aria-label','この条件の試遊 URL');input.style.fontSize='16px';
details.append(display,nav,reset,copy,fullscreen,feedback,input);menu.append(summary,details);document.body.append(menu);
let releasePreviewZoom=()=>{};
let pendingCamera=null;
function conditionURL(which) {
  const url=trialURL(document.baseURI,which,state);
  const liveCamera=window.NaotocchiHomeZoom?.state();
  const camera=liveCamera?.zoom===1 && pendingCamera ? pendingCamera : liveCamera;
  url.searchParams.set('seed',seed);
  if(camera?.active){
    url.searchParams.set('zoom',camera.zoom);
    if(camera.zoom>1)url.searchParams.set('center',[camera.x/innerWidth,camera.y/innerHeight].join(','));
  }
  return url;
}
function update(){
  const camera=window.NaotocchiHomeZoom?.state();
  const v=window.visualViewport;
  display.textContent=versions[edition][1]+'・'+state.count+'体　表示 '+Math.round(v?.width??innerWidth)+' × '+Math.round(v?.height??innerHeight)+' CSS px　ゲーム '+(camera?.zoom??1).toFixed(2)+'倍　ブラウザ '+(v?.scale??1).toFixed(2)+'倍';
  const box=shell?.NaotocchiTrialFit;
  if(box)display.textContent+='　外枠 '+Math.round(box.outerWidth)+' × '+Math.round(box.outerHeight)+'　全体 '+Math.round(box.scale*100)+'%';
  const current=conditionURL(edition);
  const changeMode=mode=>{const q=new URLSearchParams(current.search);q.set('fit',mode);return editionURL(document.baseURI,edition,q,current.hash,true);};
  direct.href=changeMode('direct');fitted.href=changeMode('auto');
  for(const [id,link] of links)link.href=conditionURL(id);
  const gallery=new URL('./',document.baseURI);
  gallery.search=new URLSearchParams({...state,seed});back.href=gallery;
}
menu.addEventListener('toggle',update);
nav.addEventListener('pointerdown',update);
window.visualViewport?.addEventListener('resize',()=>{if(menu.open)update();});
reset.onclick=()=>{
  releasePreviewZoom();window.NaotocchiHomeZoom?.reset(false);state.zoom='1';
  const link=conditionURL(edition);
  if(shell)shell.history.replaceState(null,'',link);
  history.replaceState(null,'',editionURL(document.baseURI,edition,link.searchParams,link.hash,false));update();
};
copy.onclick=async()=>{
  const url=conditionURL(edition).href;
  try{await navigator.clipboard.writeText(url);feedback.textContent='コピーしました';}
  catch{input.hidden=false;input.value=url;input.select();feedback.textContent='URL を選択してコピーしてください';}
};
update();

// Accept only an explicit zoom. An old view tuple must never override a 1× link.
// Store pan as fractions of the viewport, so opening a shared link in a differently
// sized browser cannot replay the previous window's absolute pixel offsets.
const requested=Number(params.get('zoom'));
if(Number.isFinite(requested)&&requested>1&&requested<=10){
  const center=params.get('center')?.split(',').map(Number);
  const valid=center?.length===2&&center.every(n=>Number.isFinite(n)&&n<=0&&n>=1-requested-.01);
  let timer=0, stableSince=0, lastGeometry='', stopped=false;
  // The game can reset its camera while fonts, safe-area and header geometry settle.
  // Reapply the *explicit* comparison choice after that reset. A gesture on the
  // game, a home UI action, or the trial's 1× button releases this choice.
  const observer=new MutationObserver(()=>{
    if(!stopped && !timer && !document.body.dataset.homeZoom){stableSince=performance.now();schedule(200);}
  });
  function stop(){
    stopped=true;clearTimeout(timer);pendingCamera=null;observer.disconnect();
    window.removeEventListener('pointerdown',gameInput,true);
    window.removeEventListener('wheel',gameInput,true);
    window.removeEventListener('keydown',gameInput,true);
    window.removeEventListener('pagehide',stop);
  }
  function gameInput(e){if(!menu.contains(e.target))stop();}
  function schedule(ms){timer=setTimeout(apply,ms);}
  function apply(){
    timer=0;
    if(stopped)return;
    const camera=window.NaotocchiHomeZoom,stage=document.querySelector('#castStage');
    if(camera?.state().active && stage && document.fonts.status==='loaded' && document.querySelector('.home-art-canvas')){
      if(camera.state().zoom===requested)return;
      const r=stage.getBoundingClientRect();
      const geometry=[r.x,r.y,r.width,r.height,innerWidth,innerHeight].join(',');
      if(geometry!==lastGeometry){lastGeometry=geometry;stableSince=performance.now();}
      else if(performance.now()-stableSince>=450){
        if(valid)camera.set(requested,center[0]*innerWidth,center[1]*innerHeight);
        else camera.zoomAt(r.x+r.width/2,r.y+r.height/2,requested);
        pendingCamera=camera.state();update();return;
      }
    }
    schedule(100);
  }
  releasePreviewZoom=stop;
  observer.observe(document.body,{attributes:true,attributeFilter:['data-home-zoom']});
  window.addEventListener('pointerdown',gameInput,true);
  window.addEventListener('wheel',gameInput,true);
  window.addEventListener('keydown',gameInput,true);
  window.addEventListener('pagehide',stop,{once:true});
  schedule(0);
}
