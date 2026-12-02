import {reference,editions,shortName,viewportMode,viewportFit,editionURL} from './trial-viewport.mjs';
const query=new URLSearchParams(location.search);
const id=Object.hasOwn(editions,query.get('edition'))?query.get('edition'):'v16';
const mode=viewportMode(query.get('fit'));
const area=document.querySelector('#fit'),frame=document.createElement('iframe');
const app=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
if(mode==='direct'||app){
  query.set('fit','direct');location.replace(editionURL(document.baseURI,id,query,location.hash,false));
}else{
  frame.title=shortName[id]+'のホーム';frame.allow='autoplay; fullscreen; geolocation';frame.allowFullscreen=true;
  function layout(){
    const r=area.getBoundingClientRect();
    // A web sheet can shorten the visual viewport without changing the layout
    // viewport. Intersect the visible area with the safe-area rectangle.
    // Browser magnification is a user action; never shrink the game to cancel it.
    const vv=window.visualViewport;
    const visual=vv&&Math.abs(vv.scale-1)<.001;
    const x=visual?Math.max(r.left,vv.offsetLeft):r.left;
    const y=visual?Math.max(r.top,vv.offsetTop):r.top;
    const width=visual?Math.min(r.right,vv.offsetLeft+vv.width)-x:r.width;
    const height=visual?Math.min(r.bottom,vv.offsetTop+vv.height)-y:r.height;
    const v=viewportFit(width,height,mode,query.get('refw'),query.get('refh'),!!document.fullscreenElement);
    Object.assign(frame.style,{width:v.width+'px',height:v.height+'px',left:(v.left+x-r.left)+'px',top:(v.top+y-r.top)+'px',transform:'scale('+v.scale+')'});
    window.NaotocchiTrialFit={...v,outerWidth:width,outerHeight:height,mode,reference};
  }
  layout();frame.src=editionURL(document.baseURI,id,query,location.hash,false);area.append(frame);
  new ResizeObserver(layout).observe(area);
  window.addEventListener('orientationchange',layout);
  document.addEventListener('fullscreenchange',layout);
  window.visualViewport?.addEventListener('resize',layout);
  window.visualViewport?.addEventListener('scroll',layout);
}
