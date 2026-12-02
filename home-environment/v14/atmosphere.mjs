// Seasonal overlays in painting coordinates. Only the current painting owns a shadow field.
import {paintFalling, fallingCount, FALL_HEADROOM} from '../home-atmosphere-fx.mjs';
import {cloudDensity} from '../living/clouds.mjs';

const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const x = clamp(value); return x*x*(3-2*x); };
const TAU = Math.PI*2;

export function foliageResponse({region, season, weather}) {
  if (region === 'deepsea' || region === 'star_stop' || region === 'home') return 1;
  const winter = region === 'snow' ? .66 : .82;
  const stiffness = season === 'winter' && region !== 'jungle' ? winter : 1;
  return stiffness * (weather === 'rain' ? .92 : 1);
}

const landscapes = Object.freeze({
  mountain:.17, countryside:.14, desert:.13, snow:.12, sea:.095,
  river_lake:.09, memory_lake:.085, city:.075, forest:.055
});

export function shadowStrength(region, time, cover) {
  // A closed sheet has no direct sunlight to cast a distinct shadow. The v13
  // illumination still handles the exposure of the whole scene in that case.
  const sun = time === 'night' ? .15 : time === 'evening' ? .74 : 1;
  return (landscapes[region] || 0) * sun * smooth((cover-.05)/.3) * smooth((1-cover)/.3);
}

const SW = 32, SH = 20;
let shadowCache;
export function paintCloudRelief(ctx, scene, sky, seconds, look, quality, doc) {
  if (quality > 1 || !look || !scene.season || !sky?.ground) return;
  const strength = shadowStrength(scene.region,scene.time,look.cover);
  if (strength < .002) return;
  if (!shadowCache) {
    const tile = doc.createElement('canvas');
    tile.width = SW; tile.height = SH;
    const ink = tile.getContext('2d');
    shadowCache = {tile, ink, pixels:ink.createImageData(SW, SH)};
  }
  const cache = shadowCache;
  // Use the same spatial noise and accumulated wind travel as the visible cloud.
  // Projection across the ground flattens the shadow towards the far ridge.
  if (cache.sky !== sky || cache.at === undefined || Math.abs(seconds-cache.at) > .22 ||
      Math.abs(cache.cover-look.cover) > .015 || Math.abs(cache.travel-look.travel) > .5) {
    const rgba = cache.pixels.data;
    for (let y=0; y<SH; y++) {
      const depth = (y+.5)/SH;
      const near = Math.sqrt(depth);
      for (let x=0; x<SW; x++) {
        const u = ((x+.5)/SW-.5) * (1.04-.53*near) + .55;
        const opacity = cloudDensity(u,.75-.49*near,seconds,look.cover,1,look);
        const i = (y*SW+x)*4;
        rgba[i] = 38; rgba[i+1] = 53; rgba[i+2] = 86;
        rgba[i+3] = Math.round(255 * opacity * (.42+.58*near));
      }
    }
    cache.ink.putImageData(cache.pixels,0,0);
    Object.assign(cache,{sky,at:seconds,cover:look.cover,travel:look.travel});
  }
  ctx.save();
  ctx.clip(sky.ground,'evenodd');
  ctx.globalAlpha *= strength;
  ctx.globalCompositeOperation = 'multiply';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cache.tile,0,0,1000,1500);
  ctx.restore();
}

function hash(value) {
  let n = Math.imul(value ^ (value>>>16),0x21f0aaad);
  n = Math.imul(n ^ (n>>>15),0x735a2d97);
  return ((n ^ (n>>>15))>>>0)/4294967296;
}
const tracks = {rain:[],snow:[]};
function particle(kind, i) {
  const cache = tracks[kind];
  if (cache[i]) return cache[i];
  const seed = i*139 + (kind === 'snow' ? 4711 : 941);
  const depth = .15+.85*hash(seed);
  const bottom = .56+.48*depth;
  const speed = kind === 'rain' ? .67+.95*depth : .035+.082*depth;
  return cache[i] = {seed, depth, bottom, duration:(bottom+.05)/speed, phase:hash(seed+1),
    swirl:hash(seed+2)*TAU, period:.45+hash(seed+3)*.35};
}

export function fallTrack(kind, i, seconds, wind, visit = 0) {
  const d = particle(kind,i), age = seconds/d.duration + d.phase;
  const cycle = Math.floor(age), p = age-cycle, y = -.05+(d.bottom+.05)*p;
  const seed = hash(d.seed+cycle*719+Math.floor(visit*65536));
  const phase = seconds*d.period + d.swirl;
  const gust = 1 + .17*Math.sin(seconds*.37 - y*2.1 + seed*2);
  const slope = (.012 + Math.min(1.8,Math.max(0,wind))*(kind === 'rain' ? .073 : .15)) * gust;
  const flutter = kind === 'snow' ? (.003+.009*d.depth)*Math.sin(phase) : 0;
  // Centre the sideways travel about mid-descent. The padded launch band
  // supplies the windward edge without teleporting flakes across the canvas.
  const x = -.19 + 1.38*seed + (p-.5)*(d.bottom+.05)*slope*1.5 + flutter;
  return {x,y,slope,depth:d.depth,alpha:smooth(p/.08)*smooth((1-p)/.15),
    born:seconds-p*d.duration,duration:d.duration};
}

// One soft brush stamp per hour. Drawing the same flake at different scales and
// opacity keeps nearer snow readable without hard outlines at high zoom.
const flakeStamps = new Map();
function snowStamp(doc, color) {
  if (flakeStamps.has(color)) return flakeStamps.get(color);
  const stamp = doc.createElement('canvas');
  stamp.width = stamp.height = 32;
  const brush = stamp.getContext('2d');
  const light = brush.createRadialGradient(14,13,1,16,16,15);
  light.addColorStop(0,'rgba('+color+',1)');
  light.addColorStop(.43,'rgba('+color+',.88)');
  light.addColorStop(.75,'rgba('+color+',.52)');
  light.addColorStop(1,'rgba('+color+',0)');
  brush.fillStyle = light; brush.fillRect(0,0,32,32);
  flakeStamps.set(color,stamp);
  return stamp;
}

const tones = {
  morning:['224,234,240','250,250,246'],day:['204,224,237','249,252,255'],
  evening:['238,213,195','255,237,221'],night:['162,185,214','209,222,244']
};
export function paintWindborne(ctx, rect, env, mood, seconds, options = {}) {
  const {layers, wind, tier=0, amount} = options;
  const kind = layers?.precipitation;
  // Legacy scenes retain the old shoreline rings; indoor tracks already have
  // the correct window-relative scale and are clipped to the painted panes.
  if (!Number.isFinite(wind) || env.region === 'home' || layers?.rings ||
      (kind !== 'rain' && kind !== 'snow')) {
    return paintFalling(ctx,rect,env,mood,seconds,options);
  }
  if (layers.petals > 0) paintFalling(ctx,rect,env,mood,seconds,
    {...options, layers:{...layers, precipitation:null}});
  const count = fallingCount(env,kind,tier), snow = kind === 'snow';
  const limit = Math.ceil(count*(amount ? FALL_HEADROOM : 1));
  const color = (tones[env.time] || tones.day)[snow ? 1 : 0];
  const px = Math.min(1.5,rect.height/720);
  const stamp = snow ? snowStamp(options.document,color) : null;
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.left,rect.top,rect.width,rect.height); ctx.clip();
  ctx.strokeStyle = ctx.fillStyle = 'rgb('+color+')';
  ctx.lineCap = 'round';
  for (let i=0; i<limit; i++) {
    const drop = fallTrack(kind,i,seconds,wind,options.seed);
    if (amount && i >= count*amount(kind,drop.born)) continue;
    const x = rect.left+drop.x*rect.width, y = rect.top+drop.y*rect.height;
    if (snow) {
      const size = (1.2+drop.depth*3.8)*px;
      ctx.globalAlpha = drop.alpha*(.20+.5*drop.depth);
      ctx.drawImage(stamp,x-size,y-size*.85,2*size,1.7*size);
    } else {
      const length = (.008+.023*drop.depth)*rect.height;
      ctx.globalAlpha = drop.alpha*(.2+.42*drop.depth);
      ctx.lineWidth = (.65+drop.depth)*px;
      ctx.beginPath(); ctx.moveTo(x-drop.slope*length,y-length); ctx.lineTo(x,y); ctx.stroke();
    }
  }
  ctx.restore();
}
