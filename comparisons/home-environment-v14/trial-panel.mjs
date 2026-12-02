import {versions, settings, trialURL} from './trial-settings.mjs';
const fixture=window.NaotocchiEnvCompare;
const edition=Object.keys(versions).find(key=>versions[key][0]===location.pathname.split('/').at(-2));
const params=new URLSearchParams(location.search);
const state={...settings(params),region:fixture.region,season:fixture.season,time:fixture.time,weather:fixture.weather,count:String(fixture.count)};
const seed=window.NaotocchiEnvironmentSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
const root=document.createElement('details');
root.style.cssText='position:fixed;top:2px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fffdf2f5;color:#28392d;border:1px solid #8d998b;border-radius:8px;padding:4px 9px;font:14px/1.5 system-ui,sans-serif;max-width:96vw';
const summary=document.createElement('summary');
summary.textContent=versions[edition][1]+'・'+state.count+'体';
root.append(summary);
const nav=document.createElement('nav');
nav.style.cssText='display:flex;flex-wrap:wrap;gap:4px 10px;min-width:min(260px,75vw)';
const links=Object.keys(versions).filter(id=>id!==edition).map(id=>{
  const a=document.createElement('a');a.textContent=versions[id][1];a.style.color='#215039';nav.append(a);
  return [id,a];
});
const back=document.createElement('a');back.textContent='条件を選び直す';nav.append(back);
function updateLinks(){
  const camera=window.NaotocchiHomeZoom?.state();
  for(const [id,link] of links){
    const url=trialURL(document.baseURI,id,state); url.searchParams.set('seed',seed);
    if(camera?.active) {
      url.searchParams.set('view', [camera.zoom,camera.x,camera.y].join(','));
    }
    link.href=url;
  }
  const gallery=new URL('./',document.baseURI);
  gallery.search=new URLSearchParams({...state,seed});back.href=gallery;
}
updateLinks();
root.addEventListener('toggle',updateLinks);nav.addEventListener('pointerdown',updateLinks);
root.append(nav);document.body.append(root);

const view=params.get('view')?.split(',').map(Number);
const restore=view?.length===3 && view.every(Number.isFinite) && view[0]>=1 && view[0]<=10;
const zoom=restore ? view[0] : Number(state.zoom);
if(zoom>1) {
  const start=performance.now();
  function apply(){
    const camera=window.NaotocchiHomeZoom;
    if(camera?.state().active) {
      if(restore)camera.set(...view);
      else {
        const r=document.querySelector('#castStage').getBoundingClientRect();
        camera.zoomAt(r.x+r.width/2,r.y+r.height/2,zoom);
      }
    } else if(performance.now()-start<20000)requestAnimationFrame(apply);
  }
  requestAnimationFrame(apply);
}
