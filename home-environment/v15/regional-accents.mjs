// Local details attached to features of each seasonal print (320 x 480 art coordinates).
import {REGIONAL_DETAILS} from './regional-details.mjs';
import {PAINTED_FEATURES} from '../living/painted-features.mjs';
import {sampleWaterOffset} from '../living/painted-water-v14.mjs';

const seasons = ['spring','summer','autumn','winter'];
const hours = ['morning','day','evening','night'];
const rowOf = scene => seasons.indexOf(scene.season)*4+hours.indexOf(scene.time);
export const detailAnchors = scene => REGIONAL_DETAILS[scene.region]?.[rowOf(scene)] || [];
const clamp = n => Math.max(0, Math.min(1,n));
const fraction = n => n-Math.floor(n);
const TAU = 2*Math.PI;

export function regionStrength(scene,weather,wind) {
  const {region,time,season}=scene;
  const day=time==='day', morning=time==='morning', night=time==='night';
  const dry=weather==='sunny' || weather==='cloudy';
  switch(region) {
    case 'memory_lake': return morning ? clamp(1.22-.65*wind) : 0;
    case 'mountain': return morning || weather==='rain' && !night ? clamp(.95-.42*wind) : 0;
    case 'river_lake': return night ? .42 : .86;
    case 'sea': return night ? .6 : 1;
    case 'deepsea': return night ? 1 : .68;
    case 'desert': return day && weather==='sunny' && season!=='winter' ? .8 : 0;
    case 'forest': return morning && dry && season!=='winter' ? .85 : 0;
    case 'countryside': return !night && dry && season!=='winter' ? clamp((wind-.35)*.95) : 0;
    case 'jungle': return weather==='rain' ? 1 : morning ? .58 : 0;
    case 'snow': return clamp((wind-.45)*1.15);
    case 'city': return (night || time==='evening') && weather==='rain' ? .82 : 0;
    case 'star_stop': return night ? .95 : .66;
    case 'home': return night ? 0 : dry ? .85 : .42;
    default: return 0;
  }
}

const waterClips = new Set(['sea','river_lake','deepsea','memory_lake','jungle']);
const cached = new WeakMap();
const mistBrushes = new Map();
function setup(image,scene) {
  let record=cached.get(image);
  if(record) return record;
  const region=scene.region, row=rowOf(scene);
  const lit=region==='home' || region==='city';
  const path=(lit || waterClips.has(region)) && PAINTED_FEATURES[region]?.[row]?.[lit?1:0];
  const points=detailAnchors(scene).map(([x,y,rgb])=>[x,y,pigment(rgb)]);
  record={points, clip:path && new Path2D(path), mirages:[], blades:null};
  cached.set(image,record);
  return record;
}
function pigment(rgb,lift=.24) {
  const mix = channel => Math.round(channel+(255-channel)*lift);
  return 'rgb('+mix(rgb>>>16)+','+mix(rgb>>8 & 255)+','+mix(rgb & 255)+')';
}
function dot(ctx,x,y,rx,ry) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill();
}
function arc(ctx,x,y,rx,ry,start,end) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,start,end);ctx.stroke();
}
function grain(ctx,x,y,length,tilt) {
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+tilt*.45,y-length*.7,x+tilt,y-length);ctx.stroke();
}

function mistBrush(doc,region,time) {
  const key=region+time;
  if(mistBrushes.has(key)) return mistBrushes.get(key);
  const tile=doc.createElement('canvas');tile.width=96;tile.height=22;
  const brush=tile.getContext('2d'), raster=brush.createImageData(96,22);
  const color=time==='morning'?[228,227,216]:[193,205,215];
  for(let py=0;py<22;py++) for(let px=0;px<96;px++) {
    const x=px/95, y=py/21, ridge=.53+.10*Math.sin(8*x)+.08*Math.sin(15*x+.8);
    const thickness=.1+.10*Math.sin(Math.PI*x);
    const profile=Math.exp(-(((y-ridge)/thickness)**2))*Math.sin(Math.PI*x)**1.7;
    const wisps=.66+.21*Math.sin(18*x+5*y)+.12*Math.sin(38*x-7*y);
    const i=(py*96+px)*4;
    raster.data.set([...color,Math.round(255*profile*wisps*Math.sin(Math.PI*y))],i);
  }
  brush.putImageData(raster,0,0);mistBrushes.set(key,tile);return tile;
}
function paintMist(ctx,state,scene,t,wind,alpha,doc) {
  const lake=scene.region==='memory_lake';
  if(lake && state.clip) ctx.clip(state.clip);
  const brush=mistBrush(doc,scene.region,scene.time);
  state.points.forEach(([x,y],i)=>{
    const phase=t*.16+i*2.37;
    ctx.globalAlpha=alpha*(lake?.44:.28)*(.68+.32*Math.sin(phase*.71));
    const width=(lake?40:31)+i*2.7;
    ctx.drawImage(brush,x-width*.5+(3.1+wind)*Math.sin(phase),y-3+1.02*Math.sin(phase*.63),width,5.2+i*.55);
  });
}

function mirageTile(image,x,y,doc) {
  const tile=doc.createElement('canvas');tile.width=72;tile.height=22;
  const brush=tile.getContext('2d'), w=36,h=11;
  brush.drawImage(image,(x-w/2)*image.naturalWidth/320,(y-h/2)*image.naturalHeight/480,
    w*image.naturalWidth/320,h*image.naturalHeight/480,0,0,72,22);
  brush.scale(36,11);
  const feather=brush.createRadialGradient(1,1,0,1,1,1);
  feather.addColorStop(0,'#fff');feather.addColorStop(.46,'#fffd');feather.addColorStop(1,'#fff0');
  brush.globalCompositeOperation='destination-in';brush.fillStyle=feather;brush.fillRect(0,0,2,2);
  return tile;
}
// Pick the warm green/silver blades inside each tiny crop of the standing rice.
// A passing wind front changes which angled leaves catch the light, without
// displacing the path, field walls or the crop boundary.
function bladeAtlas(image,points,doc) {
  const tile=doc.createElement('canvas');tile.width=28;tile.height=14*Math.ceil(points.length/3);
  const brush=tile.getContext('2d',{willReadFrequently:true});
  for(let i=0;i<points.length;i+=3){
    const [x,y]=points[i];
    brush.drawImage(image,(x-7)*image.naturalWidth/320,(y-3.5)*image.naturalHeight/480,
      14*image.naturalWidth/320,7*image.naturalHeight/480,0,i/3*14,28,14);
  }
  const pixels=brush.getImageData(0,0,tile.width,tile.height), data=pixels.data;
  for(let py=0;py<tile.height;py++) for(let px=0;px<28;px++){
    const idx=(py*28+px)*4, r=data[idx],g=data[idx+1],b=data[idx+2];
    const fringe=clamp(1-((px-13.5)/14)**2-(((py%14)-6.5)/7)**2);
    data[idx+3]=Math.round(195*fringe**2*clamp((g-b-8)/40)*clamp((r-b+6)/45));
    data[idx]=r+(255-r)*.32;data[idx+1]=g+(249-g)*.32;data[idx+2]=b+(192-b)*.26;
  }
  brush.putImageData(pixels,0,0);return tile;
}
function paintMirage(ctx,state,image,scene,t,wind,alpha,doc) {
  state.points.forEach(([x,y],i)=>{
    const tile=state.mirages[i] ||= mirageTile(image,x,y,doc);
    const breath=.5+.5*Math.sin(t*.41+i*1.9);
    ctx.globalAlpha=alpha*(.34+.42*breath);
    ctx.drawImage(tile,x-18+.22*Math.sin(t*1.07+i),y-5.5-.60*breath,36,11+.34*breath);
  });
}

export function paintRegionalAccent(ctx,image,scene,seconds,weather,wind,quality,light,doc) {
  if(quality>=2 || !image?.naturalWidth || !scene.season) return;
  const strength=regionStrength(scene,weather,wind);
  if(strength<=.01) return;
  const state=setup(image,scene);
  if(!state.points.length) return;
  const region=scene.region, alpha=ctx.globalAlpha*strength;
  ctx.save();
  try {
    if(region==='memory_lake' || region==='mountain') {
      paintMist(ctx,state,scene,seconds,wind,alpha,doc);
      return;
    }
    if(region==='desert') {
      paintMirage(ctx,state,image,scene,seconds,wind,alpha,doc);
      return;
    }
    if(state.clip && ['river_lake','sea','deepsea','city','home'].includes(region)) ctx.clip(state.clip);
    ctx.lineCap='round';
    const stride=quality===1?2:1;
    for(let i=0;i<state.points.length;i+=stride) {
      const [x,y,tint]=state.points[i];
      const seed=x*.781+y*.317, t=seconds;
      const wave=.5+.5*Math.sin(t*.58+seed);
      ctx.fillStyle=tint;ctx.strokeStyle=tint;
      switch(region) {
        case 'forest': {
          // A stationary dew core and a fleeting highlight on the bright grass blade.
          const glint=clamp((wave-.70)/.30)**2;
          if(!glint) break;
          ctx.globalAlpha=alpha*.66*glint;dot(ctx,x,y,.31+.20*glint,.29);
          if(glint>.82) {ctx.lineWidth=.21;grain(ctx,x,y+.70,1.36,.24);}
          break;
        }
        case 'countryside': {
          const gust=clamp((Math.sin(t*.64-x*.105)+.37*Math.sin(t*.38-x*.055)-.12)*1.2);
          if(!gust) break;
          if(i%3===0){
            if (i < 9) globalThis.homeSoundSignals?.grass?.(seconds,alpha*gust);
            const tile=state.blades ||= bladeAtlas(image,state.points,doc);
            ctx.globalAlpha=alpha*gust*.79;
            ctx.drawImage(tile,0,i/3*14,28,14,x-7+.3*gust,y-3.5,14,7);
          }
          ctx.globalAlpha=alpha*gust*.48;ctx.lineWidth=.40;
          grain(ctx,x,y+1.1,1.9+.5*wave,.25+1.05*gust);
          break;
        }
        case 'city': {
          const ripple=fraction(t*(.29+.04*(i%4))+seed);
          if(ripple>.47) break;
          const age=ripple/.47;
          ctx.globalAlpha=alpha*Math.sin(age*Math.PI)*.61;ctx.lineWidth=.32;
          arc(ctx,x,y,.5+2.2*age,.22+.43*age,.15,Math.PI*1.83);
          break;
        }
        case 'home': {
          const drift=t*(.19+.025*(i%4))+seed;
          ctx.globalAlpha=alpha*(.12+.37*wave)*clamp(.35+.65*(light??.8));
          dot(ctx,x+1.7*Math.sin(drift),y-2.1*Math.cos(drift*.67),.25+.15*wave,.29);
          break;
        }
        case 'deepsea': {
          const glow=clamp((wave-.52)/.48)**2;
          if(glow<.025) break;
          const current=sampleWaterOffset('deepsea',y/170,t,wind,weather,scene.time,scene.season);
          const dx=x+2.1*current.x+.54*Math.sin(t*.19+seed);
          const dy=y+2.8*current.y+1.2*Math.cos(t*.22+seed);
          ctx.fillStyle='rgb(125,222,230)';ctx.globalAlpha=alpha*.16*glow;dot(ctx,dx,dy,1.05,.84);
          ctx.globalAlpha=alpha*.64*glow;dot(ctx,dx,dy,.35,.29);
          break;
        }
        case 'star_stop': {
          // Light visits the existing spiral stars in order; the spiral stays still.
          const pulse=clamp((Math.sin(t*.28-x*.047-y*.018)-.73)/.27)**2;
          if(!pulse) break;
          ctx.globalAlpha=alpha*.62*pulse;ctx.lineWidth=.24;
          grain(ctx,x,y+.72*pulse,1.44*pulse,.10);
          ctx.beginPath();ctx.moveTo(x-.69*pulse,y);ctx.lineTo(x+.69*pulse,y);ctx.stroke();
          break;
        }
        case 'jungle': {
          // Hanging bead, accelerated fall, then a ring inside the pond matte.
          const age=fraction(t*(.075+.012*(i%3))+seed)*6;
          if(age>1.7) break;
          const fall=clamp((age-.32)/.52), land=age>.84;
          if(!land) {
            ctx.globalAlpha=alpha*.67*clamp(age/.18);
            dot(ctx,x,y-7+7*fall*fall,.30,.38+.63*fall);
          } else if(state.clip) {
            if (age < 1.02) globalThis.homeSoundSignals?.leafDrop(i,Math.floor(t*(.075+.012*(i%3))+seed),x/320);
            const p=(age-.84)/.86;
            ctx.save();ctx.clip(state.clip);ctx.lineWidth=.28;
            ctx.globalAlpha=alpha*(1-p)*.64;arc(ctx,x,y,.35+2.5*p,.18+.55*p,.16,TAU-.32);ctx.restore();
          }
          break;
        }
        case 'snow': {
          const age=fraction(t*(.037+.006*(i%4))+seed)*9;
          if(age>=1) break;
          for(let k=0;k<4;k++) {
            const fall=clamp(age*1.16-k*.035);
            ctx.globalAlpha=alpha*(1-age)*clamp(age*13)*(.72-.09*k);
            dot(ctx,x+wind*4*age+Math.sin(seed+k)*age*2.6,y+8.6*fall*fall+k*.14,.43+.19*k,.32+.15*k);
          }
          break;
        }
        case 'sea': {
          const crest=.5+.5*Math.sin(t*.86-(y-110)*.048);
          const lace=clamp((crest+.23*Math.sin(t*.51+x*.067)-.47)*1.6);
          if(lace<.04) break;
          ctx.globalAlpha=alpha*.61*lace;ctx.lineWidth=.40;
          arc(ctx,x,y+.48*crest,1.25+1.05*lace,.31+.23*lace,.1,2.88);
          break;
        }
        case 'river_lake': {
          const spin=fraction(t*(.18+.024*(i%4))+seed);
          ctx.globalAlpha=alpha*.53*Math.sin(Math.PI*spin)**2;ctx.lineWidth=.34;
          arc(ctx,x+.81*spin,y+.29*spin,.9+1.42*spin,.35+.31*spin,spin*TAU,spin*TAU+2.65);
          break;
        }
      }
    }
  } finally {ctx.restore();}
}
