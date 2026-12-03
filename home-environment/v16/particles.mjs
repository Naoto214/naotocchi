import {paintWindborne as legacyWeather} from '../v15/atmosphere.mjs';
import {paintAutumnLeaves as legacyLeaves} from '../home-autumn-leaves.mjs';
import {traceHomeWindow,seasonalPainting} from '../living/painted-water.mjs';
import {PAINTED_FEATURES} from '../living/painted-features.mjs';
import {bladeStamp,snowStamp} from './particle-brushes.mjs';

const TAU=2*Math.PI, clamp=x=>Math.min(1,Math.max(0,x)), fract=x=>x-Math.floor(x);
const smooth=x=>{const a=clamp(x);return a*a*(3-2*a);};
function hash(x) {
  let n=Math.imul(x^(x>>>16),0x21f0aaad);
  n=Math.imul(n^(n>>>15),0x735a2d97);
  return ((n^(n>>>15))>>>0)/4294967296;
}
const counts={petal:[23,15,9],leaf:[21,15,9],snow:[74,31,17],rain:[90,48,24]};
const regionScale={mountain:.58,memory_lake:.68,city:.80};
export function particleCount(kind,tier=0,region) {
  const botanical=kind==='petal'||kind==='leaf';
  const fraction=region==='home'?.30 : botanical?regionScale[region]||1:1;
  return Math.max(3,Math.round(counts[kind][Math.min(2,Math.max(0,tier|0))]*fraction));
}

const cached={petal:[],leaf:[],snow:[],rain:[]};
const series={petal:9181,leaf:13793,snow:23881,rain:34721};
function track(kind,i) {
  const saved=cached[kind];
  if(saved[i]) return saved[i];
  const k=series[kind]+i*113, z=(i%3+.12+.74*hash(k))/3;
  const botanical=kind==='petal'||kind==='leaf';
  const light=kind==='petal'||kind==='snow';
  const duration=(botanical?(light?20.6:18.7)-6.7*z:light?19.2-9*z:1.02-.47*z)*(.90+.26*hash(k+1));
  return saved[i]={k,depth:z,duration,offset:hash(k+2),phase:hash(k+3)*TAU,
    mass:.72+.62*hash(k+4),period:light?3.0+3.1*hash(k+5):3.7+3.7*hash(k+5),
    width:botanical?(light?7.3+18*z*z:8.5+21*z*z):light?3.6+9*z*z:.49+1.44*z,
    shape:Math.floor(hash(k+6)*3)};
}
const plantRegions={
  forest:[.17,.34,.76,.83],city:[.10,.33,.67,.88],countryside:[.18,.38,.66,.82],
  river_lake:[.17,.35,.75,.85],memory_lake:[.10,.20,.31,.78],mountain:[.10,.29,.69,.90]
};
export function fallingParticle(kind,i,seconds,wind,seed=0,region='forest') {
  const d=track(kind,i), z=d.depth, age=seconds/d.duration+d.offset;
  const cycle=Math.floor(age), p=fract(age), born=(cycle-d.offset)*d.duration;
  const k=d.k+Math.floor(seed*131071)+cycle*673;
  const current=Math.min(1.8,Math.max(0,wind)),local=p*d.duration;
  if(kind==='rain'||kind==='snow') {
    const snow=kind==='snow';
    const y0=-.07, y1=.60+.44*z+.035*hash(k+43);
    const slope=.014+.067*current*(.7+.27*z);
    const turn=local*TAU/d.period+d.phase;
    const y=y0+(y1-y0)*p+(snow?.017*z*Math.sin(turn*1.15)*Math.sin(Math.PI*p):0);
    const curl=snow?(.011+.030*z)*(Math.sin(turn)+.45*Math.sin(turn*.57+1.1)):0;
    const x=-.16+1.32*hash(k+33)+(y-.48)*1.5*(snow?slope*2.15:slope)+curl*(.67+.52*current);
    return {...d,x,y,slope,face:Math.cos(turn),roll:.25*Math.sin(turn),born,
      alpha:smooth(p/(snow?.10:.035))*smooth((1-p)/(snow?.14:.06))};
  }

  const sources=plantRegions[region]||plantRegions.forest;
  const origin=sources[Math.floor(hash(k+2)*sources.length)]+(hash(k+6)-.5)*.135;
  const launchY=.06+.28*hash(k+5), landY=.57+.36*z+.048*hash(k+7);
  // Each release has a short pause at the end. The next gust can release
  // another blade from a different crown; there is no visible position reset.
  const descent=clamp(p/.86), free=1-smooth((descent-.83)/.17);
  const side=hash(k+8)>.54?-1:1, phase=TAU*local/d.period+d.phase;
  const swing=Math.sin(phase+.47*Math.sin(.52*phase+1.4));
  const gust=smooth((Math.sin(seconds*.29-origin*2.4+seed*7)-.08)/.80);
  const breadth=(.026+.047*z)*(kind==='petal'?1.08:.88)/d.mass;
  const slip=(.05+.060*current)*(1+.45*gust)*descent;
  const x=origin+slip+side*breadth*(swing+.32*Math.sin(phase*.63))*(.78+.4*current)*free;
  const lift=(.006+.021*z)*gust*(.45+.55*current);
  // Light blades can briefly climb with a passing eddy. Heavy blades only
  // slow their descent. This is bounded to mid-flight so no leaf lifts again
  // after reaching its landing position.
  const caught=kind==='leaf' && d.mass<1.10 ? .062*z*gust*current*Math.max(0,Math.sin(phase*1.31))**2 : 0;
  const y=launchY+(landY-launchY)*descent + free*Math.sin(Math.PI*descent)*(
    (.009+.020*z)*Math.cos(phase+.4)-lift*Math.max(0,Math.sin(phase*.71))-caught);
  const tilt=Math.cos(phase*.79+.37*Math.sin(phase)+d.phase);
  // A blade presents both faces, spending only a short moment edge-on.
  const face=free*Math.sign(tilt)*Math.sqrt(Math.abs(tilt))+(1-free)*.88;
  const roll=free*(side*swing*(.68+.39*z)+.31*Math.sin(.51*phase)+.28*gust)+(1-free)*(-.31+.6*hash(k));
  return {...d,x,y,face,roll,born,alpha:smooth(p/.075)*smooth((.967-p)/.085)};
}

const seasons=['spring','summer','autumn','winter'],hours=['morning','day','evening','night'];
function feature(region,season,time,index) {
  return PAINTED_FEATURES[region]?.[4*seasons.indexOf(season)+hours.indexOf(time)]?.[index];
}
const footprints=new Map();
function footprint(path) {
  if(!footprints.has(path)) {
    const pts=path.match(/\d+,\d+/g).map(s=>s.split(',').map(Number));
    const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);
    footprints.set(path,{left:Math.min(...x),top:Math.min(...y),width:Math.max(...x)-Math.min(...x),height:Math.max(...y)-Math.min(...y)});
  }
  return footprints.get(path);
}
function airspace(ctx,rect,env) {
  ctx.beginPath();
  if(env.region!=='home') {
    ctx.rect(rect.left,rect.top,rect.width,rect.height);ctx.clip();return rect;
  }
  traceHomeWindow(ctx,rect,env.season,env.time);ctx.clip();
  const box=footprint(feature('home',env.season,env.time,2)||feature('home','summer','day',2));
  return {left:rect.left+rect.width*box.left/320,top:rect.top+rect.height*box.top/480,
    width:rect.width*box.width/320,height:rect.height*box.height/480};
}

const generations=new WeakMap();
function membership(ctx,key,kind) {
  let kinds=generations.get(ctx);
  if(!kinds){kinds=new Map();generations.set(ctx,kinds);}
  let cache=kinds.get(kind);
  if(cache?.key!==key) {cache={key,birth:[],present:[]};kinds.set(kind,cache);}
  return cache;
}
function render(ctx,rect,env,kind,seconds,options,opacity=1) {
  const {tier=0,wind=1,seed=0,document:doc,amount,share=1,viewport}=options;
  if(share<=0||opacity<=0) return;
  const indoor=env.region==='home', botanical=kind==='leaf'||kind==='petal';
  const count=particleCount(kind,tier,env.region), limit=Math.ceil(count*1.75);
  const cache=membership(ctx,[env.region,env.season,env.weather,share,seed,count].join('/'),kind);
  ctx.save();
  const area=airspace(ctx,rect,env);
  // Brush geometry follows the painting through the approved camera. Outdoor
  // sizes refer to a 720 CSS-pixel-wide art plane; panes use reduced depth.
  const scale=Math.min(1.65,Math.max(.38,rect.width/720))*(indoor?.44:1);
  if(kind==='rain') {
    ctx.strokeStyle=env.time==='night'?'#bfcee9':env.time==='evening'?'#ffe2cd':'#dceaf1';
    ctx.lineCap='round';
  }
  for(let i=0;i<limit;i++) {
    const d=track(kind,i), cycle=Math.floor(seconds/d.duration+d.offset);
    if(cache.birth[i]!==cycle) {
      const born=(cycle-d.offset)*d.duration;
      cache.birth[i]=cycle;
      cache.present[i]=i<count*share*(amount?amount(kind,born):1);
    }
    if(!cache.present[i]) continue;
    const f=fallingParticle(kind,i,seconds,wind,seed,env.region);
    if(f.alpha<.008) continue;
    const x=area.left+f.x*area.width,y=area.top+f.y*area.height;
    const margin=30*scale;
    if(viewport && (x < -margin || x>viewport.width+margin || y < -margin || y>viewport.height+margin)) continue;
    const w=f.width*scale;
    if(botanical) {
      const stamp=bladeStamp(doc,kind,env.time,f.shape,f.face<0);
      const face=.19+.81*Math.abs(f.face);
      ctx.globalAlpha=opacity*f.alpha*(.80+.18*f.depth);
      ctx.save();ctx.translate(x,y);ctx.rotate(f.roll);
      ctx.scale(1,(f.face<0?-1:1)*face);
      ctx.drawImage(stamp,-w*.5,-w*.345,w,w*.69);ctx.restore();
    } else if(kind==='snow') {
      const stamp=snowStamp(doc,env.time,f.depth<.33?0:f.depth<.67?1:2);
      const aspect=.73+.25*Math.abs(f.face);
      ctx.globalAlpha=opacity*f.alpha*(.47+.48*f.depth);
      ctx.drawImage(stamp,x-w/2,y-w*aspect/2,w,w*aspect);
    } else {
      const len=(6.2+16*f.depth)*scale;
      ctx.lineWidth=w;ctx.globalAlpha=opacity*f.alpha*(.27+.37*f.depth);
      ctx.beginPath();ctx.moveTo(x-f.slope*len,y-len);ctx.lineTo(x,y);ctx.stroke();
    }
  }
  ctx.restore();
}

const waters=new Set(['sea','river_lake','jungle','countryside']);
export function ownsRainContacts(env,image) {
  const scene=seasonalPainting(image);
  return env.weather==='rain' && !!scene && waters.has(scene.region) && !!feature(scene.region,scene.season,scene.time,0);
}
export function waterImpact(site,remaining,slope) {
  return {x:site.x-1.5*slope*remaining,y:site.y-remaining};
}
const waterSites=new Map();
function sitesFor(encoded,doc) {
  let entry=waterSites.get(encoded);
  if(entry) return entry;
  const shape=new Path2D(encoded), mask=doc.createElement('canvas');
  mask.width=1;mask.height=1;
  const ink=mask.getContext('2d'), bounds=footprint(encoded), sites=[];
  // Keep a margin around the impact, even in a narrow irrigation channel.
  // isPointInPath uses the identity transform and requires no pixel readback.
  for(let j=0;j<1200 && sites.length<72;j++) {
    const x=bounds.left+bounds.width*hash(j+3899),y=bounds.top+bounds.height*hash(j+9791);
    if(ink.isPointInPath(shape,x,y)&&ink.isPointInPath(shape,x-.85,y)&&ink.isPointInPath(shape,x+.85,y)&&
       ink.isPointInPath(shape,x,y-.55)&&ink.isPointInPath(shape,x,y+.55)) {
      sites.push({x:x/320,y:y/480,depth:clamp((y-bounds.top)/bounds.height)});
    }
  }
  entry={shape,sites};waterSites.set(encoded,entry);return entry;
}
function rainContacts(ctx,rect,env,image,seconds,options,opacity) {
  const quality=options.quality??0;
  if(quality>=4 || opacity<=0 || !ownsRainContacts(env,image)) return;
  const scene=seasonalPainting(image);
  const {shape,sites}=sitesFor(feature(scene.region,scene.season,scene.time,0),options.document);
  if(!sites.length) return;
  const budget=[40,30,20,10][Math.max(0,quality|0)], wind=options.wind||0;
  const rain=options.rainAmount??1, seed=Math.floor((options.seed||0)*8192);
  ctx.save();ctx.translate(rect.left,rect.top);ctx.scale(rect.width/320,rect.height/480);
  ctx.strokeStyle=scene.time==='evening'?'#ffe3c5':scene.time==='night'?'#becfe4':'#edf6f4';
  ctx.lineCap='round';
  for(let i=0;i<budget;i++) {
    const id=331*i+seed,rate=.36+.29*hash(id+31), clock=seconds*rate+hash(id+79);
    const cycle=Math.floor(clock),p=fract(clock);
    if(hash(id+cycle*139+277)*1.45>rain) continue;
    const target=sites[Math.floor(hash(id+cycle*557+849)*sites.length)];
    const elapsed=p/rate,flight=.18+.13*target.depth;
    const x=target.x*320,y=target.y*480;
    if(elapsed<flight) {
      const remaining=(flight-elapsed)*(.32+.16*target.depth);
      const slope=.02+.07*wind,drop=waterImpact(target,remaining,slope);
      const length=1.5+3*target.depth;
      ctx.globalAlpha=opacity*smooth(elapsed/.045)*(.24+.30*target.depth);
      ctx.lineWidth=.34+.26*target.depth;
      ctx.beginPath();ctx.moveTo(drop.x*320-slope*length,drop.y*480-length);ctx.lineTo(drop.x*320,drop.y*480);ctx.stroke();
    } else {
      const t=(elapsed-flight)/(.68+.21*target.depth);
      if(t>=1) continue;
      const radius=(.33+2.88*t)*(.56+1.03*target.depth);
      ctx.save();ctx.clip(shape);
      ctx.globalAlpha=opacity*(1-t)*Math.min(1,t*13)*(.41+.16*target.depth);
      ctx.lineWidth=.29+.16*target.depth;
      ctx.beginPath();ctx.ellipse(x+t*(scene.region==='river_lake'?.74:.15*wind),y,radius,.18+.26*radius,0,.13,TAU-.31);ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function paintAutumnLeaves(ctx,rect,region,time,seconds,opacity,amount,options) {
  if(!options) return legacyLeaves(ctx,rect,region,time,seconds,opacity,amount);
  render(ctx,rect,{region,time,season:'autumn',weather:options.weather},'leaf',seconds,
    {...options,amount:amount?(_,born)=>amount(born):null},opacity);
}
export function paintWindborne(ctx,rect,env,mood,seconds,options={}) {
  if(!options.layers || !Number.isFinite(options.wind)) return legacyWeather(ctx,rect,env,mood,seconds,options);
  const {layers,fade,image}=options;
  if(layers.precipitation==='rain'&&image) {
    if(fade?.previous && fade.alpha<1) rainContacts(ctx,rect,env,fade.previous,seconds,options,1-fade.alpha);
    rainContacts(ctx,rect,env,image,seconds,options,fade?.alpha??1);
  }
  if(layers.petals>0) render(ctx,rect,env,'petal',seconds,{...options,share:layers.petals});
  if(layers.precipitation) {
    if(layers.rings && !ownsRainContacts(env,image)) {
      legacyWeather(ctx,rect,env,mood,seconds,{...options,layers:{...layers,petals:0}});
    } else render(ctx,rect,env,layers.precipitation,seconds,options);
  }
}
