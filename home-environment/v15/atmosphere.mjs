import {fallingCount,FALL_HEADROOM} from '../home-atmosphere-fx.mjs';
import {paintWindborne as paintWeather} from '../v14/atmosphere.mjs';
import {paintLowSnow} from './snow.mjs';

const tau = 2*Math.PI;
const clamp = n=>Math.max(0,Math.min(1,n));
const smooth = n=>{const x=clamp(n); return x*x*(3-2*x);};
const fract = x=>x-Math.floor(x);
function hash(value) {
  let n=Math.imul(value^(value>>>16),0x21f0aaad);
  n=Math.imul(n^(n>>>15),0x735a2d97);
  return ((n^(n>>>15))>>>0)/4294967296;
}
const particles = [];
function properties(i) {
  if (particles[i]) return particles[i];
  const k=i*131+19081, depth=hash(k);
  return particles[i]={k,depth,duration:18+12*(1-depth)+5*hash(k+1),phase:hash(k+2),
    radius:.012+.023*depth,rollSpeed:.73+hash(k+3)*1.02,swirl:.35+.4*hash(k+4)};
}

export function petalFlight(i,seconds,wind,visit=0) {
  const d=properties(i), age=seconds/d.duration+d.phase, p=fract(age);
  const seed=d.k+Math.floor(age)*447+Math.floor(visit*65536), origin=hash(seed+5);
  const descent=Math.min(1,p/.91), spin=seconds*d.rollSpeed+d.phase*tau;
  const current=clamp(wind/1.7);
  const turn=Math.sin(spin*.46 + .7*Math.sin(spin*.29)) + .38*Math.sin(spin*1.41-.4);
  const free=1-smooth((descent-.88)/.12);
  const y0=-.08+.22*hash(seed+8), y1=.53+.42*d.depth+.045*hash(seed+9);
  const travel=descent-.1*descent**5;
  // Slack air lets the cup tumble almost vertically. A passing wind carries it
  // sideways and exposes its underside long before it comes to rest.
  const x=-.16+1.15*origin + (.055+.24*current)*travel
    + d.radius*turn*(.63+.75*current)*free;
  const y=y0+(y1-y0)*travel/.9 + free*.009*Math.sin(spin*d.swirl);
  // Interpolate the visible face, not the ever-increasing clock angle. A
  // landing after hours of play settles exactly like one in the first minute.
  const face=free*Math.cos(spin+turn*(.36+current))+(1-free)*Math.cos(.22+origin);
  const roll=Math.acos(Math.max(-1,Math.min(1,face)));
  return {x,y,roll,bank:free*(turn*.49+.46*current)+(1-free)*(.08+origin*.20),
    alpha:smooth(p/.075)*smooth((1-p)/.08),depth:d.depth,born:seconds-p*d.duration,duration:d.duration};
}

// Pigments follow the ambient light. The raised lip catches light, while the
// turned back is slightly cooler. A notch and a central fold survive zoom.
const pigments = {
  morning:['#fff6e9','#eeb5b4','#c58e9e'],day:['#fff8f2','#eeb6c8','#c786a2'],
  evening:['#ffe6ce','#e5a9ae','#bd7f90'],night:['#e1dced','#aaa0c1','#897eaa']
};
const petalStamps = new Map();
function petalStamp(doc,time,shape,back) {
  const key=[time,shape,back].join('/');
  if (petalStamps.has(key)) return petalStamps.get(key);
  const c=doc.createElement('canvas'); c.width=72;c.height=56;
  const b=c.getContext('2d'), [light,mid,dark]=pigments[time]||pigments.day;
  const color=b.createLinearGradient(20,8,44,49);
  color.addColorStop(0,back ? mid : light);color.addColorStop(.58,back ? dark : mid);
  color.addColorStop(1,back ? mid : dark);
  b.fillStyle=color;
  b.beginPath(); b.moveTo(9,39);
  b.bezierCurveTo(13,22,23,5+shape*2,42,6+shape);
  b.quadraticCurveTo(48,5,49,12+shape);
  b.quadraticCurveTo(59,5+shape*2,64,13);
  b.bezierCurveTo(69,27,48,48-shape*2,9,39); b.fill();
  b.strokeStyle=light; b.globalAlpha=back?.27:.55; b.lineWidth=1.4;
  b.beginPath();b.moveTo(12,39);b.quadraticCurveTo(34,31,48,15);b.stroke();
  petalStamps.set(key,c);return c;
}
function paintPetals(ctx,rect,env,seconds,options) {
  const count=fallingCount(env,'petal',options.tier), max=Math.ceil(count*FALL_HEADROOM);
  const unit=Math.min(1.5,rect.height/720);
  ctx.save();ctx.beginPath();ctx.rect(rect.left,rect.top,rect.width,rect.height);ctx.clip();
  for (let i=0;i<max;i++) {
    const p=petalFlight(i,seconds,options.wind,options.seed);
    const share=options.layers.petals*(options.amount?.('petal',p.born)??1);
    if (i>=count*share) continue;
    const face=Math.cos(p.roll), size=(7+10*p.depth)*unit;
    const c=petalStamp(options.document,env.time,i%3,face<0);
    ctx.save();
    ctx.translate(rect.left+p.x*rect.width,rect.top+p.y*rect.height);
    ctx.rotate(p.bank);ctx.scale(1,(Math.abs(face)*.88+.12)*Math.sign(face||1));
    ctx.globalAlpha*=p.alpha*(.67+.26*p.depth);
    ctx.drawImage(c,-size/2,-size*.39,size,size*.78);ctx.restore();
  }
  ctx.restore();
}

export function paintWindborne(ctx,rect,env,mood,seconds,options={}) {
  let {layers}=options;
  if (!layers || env.region==='home' || !Number.isFinite(options.wind)) {
    return paintWeather(ctx,rect,env,mood,seconds,options);
  }
  if (layers.petals>0) {
    paintPetals(ctx,rect,env,seconds,options);
    layers={...layers,petals:0};options={...options,layers};
  }
  if (layers.precipitation==='snow' && options.tier>=1 && !layers.rings) {
    return paintLowSnow(ctx,rect,env,mood,seconds,options);
  }
  if (layers.precipitation) paintWeather(ctx,rect,env,mood,seconds,options);
}
