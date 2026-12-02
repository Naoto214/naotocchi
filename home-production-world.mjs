import {ownsRainContacts,paintAutumnLeaves,paintWindborne} from './home-environment/v16/particles.mjs';
import {usesAutumnLeaves as hasLegacyLeaves, paintAutumnLeaves as paintLegacyLeaves} from './home-autumn-leaves.mjs?v=059657479bfe';
import {extendVisibleGroundNavigation} from './home-visible-ground-navigation.mjs?v=3a36d9ce7eab';
import {createDayparts,atmosphere,seasonalArtPath} from './home-dayparts.mjs?v=0ec3a0be16c6';
import {paintWeatherVeil} from './home-environment/home-atmosphere-fx.mjs';
import {paintLiving} from './home-environment/living/living-v15.mjs';
import {createWildlife} from './home-environment/v16/wildlife.mjs';
import {layersFor,createClimate} from './home-environment/home-climate.mjs';
import {ART_CANDIDATES,selectRecoveredScene} from './home-production-manifest.mjs';
import {artTransform,paintBackdrop,backdropComposition} from './home-production-transform.mjs';
import {createRecoveredNavigation} from './home-recovered-navigation.mjs?v=57267701d610';
// Use the ground line shared by each region's four daypart paintings. Keep
// the artwork uniform across the complete walking frame. Only the remaining
// source foreground under the controls can be resampled, by at most 1.4×.
export function forestGroundCrop(host,frameTop,frameBottom){
 const horizon=.56;
 if(!Number.isFinite(frameTop+frameBottom)||frameTop>=frameBottom)return null;
 const groundY=frameTop-host.top+24;
 const footer=Math.min(host.height,frameBottom-host.top+4);
 const coverHeight=Math.max(host.width*1.5,host.height);
 const height=Math.max(coverHeight,(footer-groundY+(host.height-footer)/1.4)/(1-horizon));
 const width=height/1.5;
 return {left:(host.width-width)/2,top:Math.min(0,groundY-horizon*height),width,height,footer};
}
function paintCover(context,image,rect,host){
 context.drawImage(image,rect.left,rect.top,rect.width,rect.height);
 if(rect.footer==null||rect.footer>=host.height||rect.top+rect.height>=host.height)return;
 const sourceTop=(rect.footer-rect.top)/rect.height*image.naturalHeight;
 context.drawImage(image,0,sourceTop,image.naturalWidth,image.naturalHeight-sourceTop,
  rect.left,rect.footer,rect.width,host.height-rect.footer);
}
export function createHomeWorld(options){
 const {container,document:doc,window:win=window,onStatus=()=>{}}=options;
 const painting=doc.createElement('canvas');let paintingKey='';
 // The finished backdrop — painting, weather veil and the living layer — is kept here and
 // refreshed at its own pace. Leaves, rain, snow and petals are drawn over a copy at 30 fps.
 const backdrop=doc.createElement('canvas'),ctx=backdrop.getContext('2d');let lastFrame='';
 const maximum=false, final=true;
 // How trees move in the final mode. A function lets the comparison switch it while running.
 const treeSway=()=>(typeof options.treeSway==='function'?options.treeSway():options.treeSway)||win.NaotocchiTreeSway||'tips2';
 // Wind and particle amounts drift over time, differently on every visit. `options.climate()`
 // lets the trial page pin a level, speed time up, or supply measured weather.
 // The private comparison can replay a visit. Ordinary visits keep independent seeds.
 const visitSeed=()=>Number.isInteger(win.NaotocchiEnvironmentSeed)
   ? win.NaotocchiEnvironmentSeed >>> 0
   : (win.crypto ?? globalThis.crypto).getRandomValues(new Uint32Array(1))[0];
 const climate=createClimate(visitSeed()),pinned=()=>(typeof options.climate==='function'?options.climate():options.climate)||win.NaotocchiClimate||{};
 let air={wind:1};
 const wildlife=createWildlife(visitSeed());
 const windBoost=()=>Number(typeof options.wind==='function'?options.wind():options.wind)||0;
 // Repaint interval of the living layer. It follows the frame pacing the whole home achieves:
 // slow frames step it down and finally off, sustained smooth frames step it back up.
 const PACES=[33,66,100,160];let level=1,pace=34,slowFor=0,fastFor=0,holdUp=8,clock=0,raised=-99;
 // The home steps at 30 fps (15 on the lightest tier); `nominal` is that interval in ms.
 let previousTick=0;
 function follow(now,nominal){
  const dt=(now-previousTick)/1000;previousTick=now;
  if(!(dt>0)||dt>1)return;
  clock+=dt;
  // Start-up frames and single long hitches say nothing about the steady pace.
  if(clock<1.5)return;
  pace=pace*.94+Math.min(dt,.18)*60;
  slowFor=pace>nominal*1.3?slowFor+dt:0;fastFor=pace<nominal*1.12?fastFor+dt:0;
  if(slowFor>1.6&&level<PACES.length){level++;slowFor=0;fastFor=0;if(clock-raised<20)holdUp=Math.min(120,holdUp*2);}
  else if(fastFor>holdUp&&level>0){level--;fastFor=0;slowFor=0;raised=clock;}
  win.NaotocchiEnvironmentStats={level,interval:PACES[level]||0,pace};}
 const dayparts=createDayparts(win);let fade=null,fxKey='',fxRect='',lastShadow='';
 const fx=doc.createElement('div');fx.className='home-dayparts-fx';container.appendChild(fx);
 const canvas=doc.createElement('canvas');canvas.className='home-art-canvas';container.appendChild(canvas);const screen=canvas.getContext('2d');
 let portraitCrop=null;
 let env={},spec=null,img=null,loaded=false,error=null,generation=0,time=0,dead=false,nav=null,navKey='',revision=0,lastPaint='';
 const displayRect=e=>win.NaotocchiHomeViewport?.presentationRect?.(e)||e.getBoundingClientRect();
 const geometry=()=>{const host=displayRect(container),r=displayRect(doc.getElementById('castStage'));return {host,stage:{left:r.left-host.left,top:r.top-host.top,width:r.width,height:r.height}};};
 // Unknown regions already resolve to the recovered Home painting.
 function setEnvironment(e){if(dead)return;env={...e};
  if(e.region==='home' && e.weatherSource==='observed' && !win.NaotocchiDaypartsQA?.weather){
   env.conditions=win.NaotocchiHomeObservedWeather?.() || null;
  }
  const selected=selectRecoveredScene(e.region);
  canvas.style.display='';fx.hidden=false;dayparts.select(e.region,e.time,e.season);
  if(spec===selected)return;
  spec=selected;portraitCrop=null;error=null;nav=null;navKey='';lastPaint='';revision++;const token=++generation;
  // Keep the previous successful painting visible while either new image loads.
  const next=new win.Image();next.decoding='async';next.onload=()=>{if(dead||token!==generation||dayparts.frame(0).image)return;img=next;loaded=true;lastPaint='';onStatus('art-25d');};
  next.onerror=()=>{if(dead||token!==generation)return;error='旧背景画像を読み込めませんでした';};
  next.src=ART_CANDIDATES.find(a=>a.id===spec.candidate).src;onStatus(loaded?'art-25d':'art-25d-loading');
 }

 function navigation(rect){
  if(!spec)return null;
  const viewport=win.visualViewport,stableGrid=doc.body?.dataset?.homeDisplayVersion==='18'&&(viewport?.width||win.innerWidth)<=(viewport?.height||win.innerHeight);
  const {host}=geometry(),stage={left:rect.left-host.left,top:rect.top-host.top,width:rect.width,height:rect.height};
  const p=win.NaotocchiHomeViewport?.residentPresentation?.(),real=container.getBoundingClientRect();
  const addVisible=stableGrid&&p&&!p.landscape&&doc.body.dataset.homeViewportVersion==='12'&&doc.body.dataset.homeTinyOverview==='true';
  const width=Math.max(real.width,real.height/1.5),height=width*1.5,cover={left:real.left+(real.width-width)/2,top:real.top+(real.height-height)/2,width,height};
  const selectedLayout=win.homeForestLayout;
  const crop=addVisible&&spec.region==='forest'&&(!selectedLayout||selectedLayout==='BEST')
   ?forestGroundCrop(real,p.y,doc.querySelector?.('.screen-frame')?.getBoundingClientRect().bottom):null;
  const floorCover=crop?{...crop,left:real.left+crop.left,top:real.top+crop.top}:cover;
  const key=JSON.stringify([env.region,host.width,host.height,stage,stableGrid,addVisible&&[p.x,p.y,p.scaleX,p.scaleY,floorCover]]);
  if(key!==navKey){
   navKey=key;portraitCrop=crop;const paintedProjection=addVisible ? q=>({
     x:(p.x+(rect.left+q.x-p.x)*p.scaleX-floorCover.left)/floorCover.width,
     z:(p.y+(rect.top+q.y-p.y)*p.scaleY-floorCover.top)/floorCover.height
   }) : null;
   const legacy=createRecoveredNavigation(spec,host,stage,{stableGrid,expandCity:stableGrid,staticGeometry:true,paintedProjection});
   nav=addVisible?extendVisibleGroundNavigation(legacy,{spec,stage:rect,presentation:p,cover:floorCover}):legacy;
   revision++;lastPaint='';
  }
  return nav;
 }
 function draw(dt,flags={}){if(dead||flags.paused)return;if(!spec)return;
  fade=dayparts.frame(dt,flags.reducedMotion);if(fade.image && img!==fade.image){img=fade.image;loaded=true;onStatus('art-25d');}error=fade.error;
  if(!flags.reducedMotion)time+=Math.max(0,Math.min(1,Number(dt)||0))*1000;
  const mood=atmosphere(env),night=env.time==='night';
  const held={measured:env.conditions,...pinned()},clock=time/1000;
  // A device that already had to stop the living layer gets the lightest falling layer too:
  // amounts stay at "small" and petals or leaves no longer join rain and snow.
  if (!flags.reducedMotion) follow((win.performance ?? globalThis.performance).now(),flags.tier>=2?66:33);
  const quality=Math.max(level,flags.tier||0),strained=quality>=PACES.length,layers=layersFor(env);
  if(strained&&layers.precipitation){layers.petals=0;layers.leaves=0;}
  const amount=(kind,at)=>{const share=climate.density(kind,at,env,held);return strained?Math.min(share,.6):share;};
  // The wind never steps, even when a new measurement arrives: it eases over a few seconds.
  const gale=climate.wind(clock,env,held),eased=air.at===undefined?gale:air.wind+(gale-air.wind)*Math.min(1,Math.max(0,clock-air.at)*.45);
  // Clouds travel with the wind of the moment, so their path is summed, never recomputed.
  const look=climate.sky(clock,env,held),travel=(air.travel??clock*.6)+Math.max(0,air.at===undefined?0:clock-air.at)*(.35+.65*eased)*(held.speed||1),cloud=look.cover;
  air={at:clock,cloud,sky:{...look,travel},travel,wind:eased,rain:amount('rain',clock),snow:amount('snow',clock),petal:amount('petal',clock),leaf:amount('leaf',clock),layers};options.onClimate?.(air);
  const leafScene=!flags.reducedMotion&&layers.leaves>0,falls=!flags.reducedMotion&&(leafScene||!!layers.precipitation||layers.petals>0);
  const living=!strained;
  const fullBackdrop=doc.body.dataset.homeViewportVersion==='12'&&doc.body.dataset.homeTinyOverview==='true';
  const native=geometry(),host=fullBackdrop?container.getBoundingClientRect():native.host,stage=native.stage;
  const v15=['15','16','17','18'].includes(doc.body.dataset.homeDisplayVersion),v14=v15||doc.body.dataset.homeDisplayVersion==='14';
  const contain=fullBackdrop&&['13','14','15','16','17','18'].includes(doc.body.dataset.homeDisplayVersion)&&win.NaotocchiHomeViewport?.residentPresentation?.()?.landscape;
  const cover=(fullBackdrop&&!contain&&portraitCrop)||backdropComposition(host,stage).cover,cw=v14?host.height/1.5:Math.min(host.width,host.height/1.5);
  const t=contain?{width:cw,height:cw*1.5,left:(host.width-cw)/2,top:(host.height-cw*1.5)/2}:fullBackdrop?cover:artTransform(host,stage),stamp=JSON.stringify([fullBackdrop,contain,host.width,host.height,t.top,t.footer,env.time,env.weather,env.season,loaded,img?.src,img?.tagName===undefined,fade.alpha,flags.reducedMotion,quality,living&&!flags.reducedMotion?Math.floor(time/PACES[quality]):0]),frame=falls?String(Math.floor(time/(strained?66:33))):'';if(stamp===lastPaint&&frame===lastFrame)return;
  const dpr=Math.min(2,win.devicePixelRatio||1),W=Math.round(host.width*dpr),H=Math.round(host.height*dpr);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;lastPaint='';}
  if(stamp!==lastPaint){lastPaint=stamp;if(backdrop.width!==W||backdrop.height!==H){backdrop.width=W;backdrop.height=H;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=contain&&v15?'#ffffff':contain&&v14?'#eee8dc':env.region==='city'?'#ac8c90':env.region==='forest'?'#173d35':'#b5d4d9';ctx.fillRect(0,0,host.width,host.height);
  if(loaded&&img){
  const key=JSON.stringify([fullBackdrop,contain,generation,W,H,t.left,t.top,t.width,t.height,t.footer,stage.top,stage.height,img?.src,env.season,img?.tagName===undefined]);
  if(key!==paintingKey){paintingKey=key;painting.width=W;painting.height=H;const pc=painting.getContext('2d');pc.setTransform(dpr,0,0,dpr,0,0);if(contain){
    // Same image supplies edge colours; the complete original remains sharp.
    if(!v14){pc.save();pc.filter='blur(18px)';pc.drawImage(img,cover.left-20,cover.top-20,cover.width+40,cover.height+40);pc.restore();}
    pc.drawImage(img,t.left,t.top,t.width,t.height);
   }else if(fullBackdrop)paintCover(pc,img,t,host);else paintBackdrop(pc,img,host,stage);}
  if(fade.previous&&fade.alpha<1){
   ctx.save();if(contain||fullBackdrop)paintCover(ctx,fade.previous,t,host);else paintBackdrop(ctx,fade.previous,host,stage);ctx.restore();
   ctx.save();ctx.globalAlpha=fade.alpha;ctx.drawImage(painting,0,0,host.width,host.height);ctx.restore();
  }else ctx.drawImage(painting,0,0,host.width,host.height);
  const shadow=mood.cloud?'.48':'.8';
  if(shadow!==lastShadow){lastShadow=shadow;doc.body.style.setProperty('--dayparts-shadow',shadow);}
  // A pale, graduated weather veil preserves luminous highlights at night.
  if(fade.image && !fade.image.src?.includes('/assets/home-seasons/'))paintWeatherVeil(ctx,t,env,mood);
  const fk=JSON.stringify([env.region,env.weather,env.season,env.time,flags.reducedMotion,flags.tier]);
  if(fk!==fxKey){fxKey=fk;const model=win.NaotocchiWorldScene?.resolveScene?.(env);fx.innerHTML=model?win.NaotocchiWorldScene.sceneMarkup({...model,water:null,particle:'none'},{tier:flags.tier,reducedMotion:flags.reducedMotion}).atmosphere:'';fx.dataset.region=env.region;fx.dataset.frost=String(mood.frost);}
  const rectKey=[t.left,t.top,t.width,t.height].join('/');
  if(rectKey!==fxRect){fxRect=rectKey;Object.assign(fx.style,{left:t.left+'px',top:t.top+'px',width:t.width+'px',height:t.height+'px'});}
  // A representative painting is retained. This restrained overlay is not a
  // claim that baked sunset/sunbeams have become a completed night artwork.
  if(!fade.image&&(env.time==='night'||env.weather==='rain')){ctx.fillStyle=env.time==='night'?'rgba(21,30,73,.24)':'rgba(38,57,78,.15)';if(contain&&v15)ctx.fillRect(t.left,t.top,t.width,t.height);else ctx.fillRect(0,0,host.width,host.height);}
  const contactRain=!flags.reducedMotion && (ownsRainContacts(env,fade.image) ||
    (fade.alpha<1 && ownsRainContacts(env,fade.previous)));
  if(living&&fade.image)paintLiving(ctx,t,fade,time/1000,env,flags.reducedMotion,{maximum,final,quality,rainAmount:contactRain ? 0 : air.rain,treeSway:treeSway(),wind:windBoost(),daySource:region=>seasonalArtPath(region,env.season,'day'),layers,level:air.wind,sky:air.sky,clouds:((typeof options.cloudStyle==='function'?options.cloudStyle():options.cloudStyle)||win.NaotocchiCloudStyle)!=='none',document:doc});
  if(living&&!flags.reducedMotion&&win.NaotocchiWildlifeEnabled!==false&&fade.image?.src?.endsWith('/'+env.season+'/'+env.region+'-'+env.time+'.webp'))
    wildlife(ctx,t,env,clock,quality,fade.alpha,air,host);
  }}
  lastFrame=frame;screen.setTransform(1,0,0,1,0,0);screen.drawImage(backdrop,0,0);
  if(!falls||!loaded||!img)return;
  screen.setTransform(dpr,0,0,dpr,0,0);
  const fallingOptions={
    wind:air.wind, seed:air.sky.shift?.[0], viewport:host, document:doc, weather:env.weather,
    tier:Math.min(2,Math.max(flags.tier||0,quality-1))
  };
  if(leafScene){
   const layer=(picture,opacity)=>{
    const scene=picture?.src?.match(/\/([a-z_]+)-(morning|day|evening|night)\.webp(?:\?|$)/);
    const share=scene?layersFor({...env,region:scene[1],time:scene[2]}).leaves:0;
    if(opacity<=0 || !share)return;
    if(picture.src.includes('/assets/home-seasons/')){
     paintAutumnLeaves(screen,t,scene[1],scene[2],time/1000,opacity,at=>share*amount('leaf',at),fallingOptions);
    }else if(hasLegacyLeaves(scene[1],scene[2],env)){
     paintLegacyLeaves(screen,t,scene[1],scene[2],time/1000,opacity);
    }
   };
   if(fade.previous)layer(fade.previous,1-fade.alpha);
   layer(fade.image,fade.alpha);
  }
  const seasonal=fade.image?.src?.includes('/assets/home-seasons/');
  paintWindborne(screen,t,env,mood,time/1000,{...fallingOptions,image:fade.image,fade,quality,rainAmount:air.rain,lively:maximum,layers:seasonal&&layers.rings ? {...layers,rings:false} : layers,amount});
 }
 return {pointIndependentOcclusion:true,setEnvironment,navigation,draw,observationPoints(n){return spec.points.map(([x,z,action,tag])=>({...n.project({x,z}),activity:action,id:'art-'+env.region+'-'+tag,tag,target:n.project({x:x+.02,z:z-.04})})).filter(p=>n.valid(p));},
  occlusion(p){if(!spec||!nav)return [];const {host,stage}=geometry();
   if(['17','18'].includes(doc.body.dataset.homeDisplayVersion)&&doc.body.dataset.homeTinyOverview==='true'){
    // Match the displayed painting, then invert only the resident presentation.
    // Native navigation, floor polygons and sprite foot coordinates are unchanged.
    const real=container.getBoundingClientRect(),vp=win.NaotocchiHomeViewport;
    const landscape=vp?.residentPresentation?.()?.landscape;
    const terrain=portraitCrop||backdropComposition(real,stage).cover;
    const width=landscape?real.height/1.5:terrain.width,height=width*1.5;
    const left=real.left+(real.width-width)/2,top=real.top+(landscape?(real.height-height)/2:terrain.top);
    return spec.foreground.map(poly=>poly.map(([x,z])=>{const p=vp.unscalePoint({x:left+x*width,y:top+z*height});return [p.x-host.left,p.y-host.top];}));
   }
   const t=artTransform(host,stage);return spec.foreground.map(poly=>poly.map(([x,y])=>[t.left+x*t.width,t.top+y*t.height]));},
  stats:()=>({mode:'art-25d',region:env.region,candidate:spec?.candidate,loaded,error,destroyed:dead,animationTime:time,projectionRevision:revision,renderer:{mode:'canvas-2d-art',objects:spec?.foreground.length||0,images:loaded?1:0,decodedBytes:loaded?1024*1536*4:0}}),
  destroy(){dead=true;generation++;dayparts.destroy();fx.remove();img=null;canvas.remove();}};
}
