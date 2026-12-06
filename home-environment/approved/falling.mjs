// #592 falling tracks, depth, brushes, density-at-birth and the separate water-ring pass.
import {paintFalling, RAIN_WATER, FALL_HEADROOM} from '../home-atmosphere-fx.mjs';
import {seasonalPainting} from '../living/painted-water.mjs';
import {PAINTED_FEATURES} from '../living/painted-features.mjs';

const seasons = ['spring','summer','autumn','winter'];
const times = ['morning','day','evening','night'];
const tones = {
  morning:['251,253,255',.75], day:['240,250,255',.8],
  evening:['255,240,220',.7], night:['201,217,245',.5]
};
const contacts = new Map();
function hash(value) {
  let bits = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97);
  return ((bits ^ (bits >>> 15)) >>> 0) / 4294967296;
}

// Keep Claude's original impact points wherever the new illustration still has
// water. Replace dry points deterministically, sampling over its entire surface.
function waterFor(scene, doc) {
  const row = seasons.indexOf(scene.season) * 4 + times.indexOf(scene.time);
  const encoded = PAINTED_FEATURES[scene.region]?.[row]?.[0];
  if (!encoded) return null;
  if (contacts.has(encoded)) return contacts.get(encoded);
  const path = new Path2D(encoded), buffer = doc.createElement('canvas');
  buffer.width = 320; buffer.height = 480;
  const mask = buffer.getContext('2d', {willReadFrequently:true});
  mask.fill(path);
  const pixels = mask.getImageData(0,0,320,480).data;
  const wet = (x, y) => mask.isPointInPath(path, x * 320, y * 480);
  const wetPixels = [];
  for (let i = 0; i < 320 * 480; i++) if (pixels[4*i+3] === 255) wetPixels.push(i);
  if (!wetPixels.length) { contacts.set(encoded,null); return null; }
  // The paddy is an additional rainy surface on the seasonal illustrations.
  const originals = RAIN_WATER[scene.region] || RAIN_WATER.river_lake;
  const spots = originals.map(([u,v], i) => {
    if (wet(u, v)) return [u, v];
    const p = wetPixels[Math.floor(hash(829 + i) * wetPixels.length)];
    return [(p % 320 + .5) / 320, (Math.floor(p / 320) + .5) / 480];
  });
  const ys = spots.map(spot => spot[1]), top = Math.min(...ys), span = Math.max(...ys) - top || 1;
  // A new impact tests the exact vector outline once. Release its temporary raster.
  buffer.width = buffer.height = 1;
  const result = {path, spots, top, span, wet, impacts:[]};
  contacts.set(encoded, result);
  return result;
}

function rings(ctx, rect, scene, seconds, opacity, {tier = 0, document:doc, amount}) {
  const water = waterFor(scene, doc);
  if (!water) return;
  const {spots, path, top, span, wet, impacts} = water;
  const count = Math.min(spots.length, [spots.length,40,22][Math.min(2,Math.max(0,tier | 0))]);
  const [color, gain] = tones[scene.time], W = rect.width, H = rect.height;
  ctx.save();
  ctx.translate(rect.left, rect.top);
  ctx.scale(W / 320, H / 480);
  ctx.clip(path);
  ctx.scale(320 / W, 480 / H);
  ctx.strokeStyle = `rgb(${color})`;
  for (let i = 0; i < count; i++) {
    const rest = 2.2, period = 1.5 + 1.2 * hash(i + 4099);
    const cycle = seconds / (period * rest) + hash(i + 4211), turn = Math.floor(cycle);
    const p = (cycle - turn) * rest;
    if (p >= 1 || (amount && (i + .5) / count > amount('rain',seconds - p * period) / FALL_HEADROOM * 1.2)) continue;
    const [x, y] = spots[i], depth = (y - top) / span;
    if (impacts[i]?.turn !== turn) {
      const u = x + (hash(i * 31 + turn) - .5) * .03, v = y + (hash(i * 37 + turn) - .5) * .012;
      impacts[i] = wet(u, v) ? {turn, u, v} : {turn, u:x, v:y};
    }
    const {u, v} = impacts[i];
    if (i < 3 && p < .16 && opacity > .55) globalThis.homeSoundSignals?.impact(scene.region,i,turn,u,depth);
    const radius = H * (.011 + .034 * depth * (.8 + .4 * hash(i + 4153))) * (.12 + 1.08 * p) * .5;
    ctx.globalAlpha = opacity * (.42 + .5 * depth) * gain * Math.min(1, p / .12) * (1 - p) ** 1.3;
    ctx.lineWidth = 1 + .6 * depth;
    ctx.beginPath(); ctx.ellipse(u * W, v * H, radius, radius * .3, 0, 0, 2 * Math.PI); ctx.stroke();
  }
  ctx.restore();
}

export function paintApprovedFalling(ctx, rect, env, mood, seconds, options) {
  const {fade, layers} = options;
  if (layers.precipitation !== 'rain' || !fade?.image || !seasonalPainting(fade.image)) {
    paintFalling(ctx, rect, env, mood, seconds, options);
    return;
  }
  function surface(image, opacity) {
    const scene = seasonalPainting(image);
    if (!scene || opacity <= 0) return;
    if (scene.region === 'countryside' || RAIN_WATER[scene.region]) {
      rings(ctx,rect,scene,seconds,opacity,options);
    }
  }
  if (fade.previous && fade.alpha < 1) surface(fade.previous, 1 - fade.alpha);
  surface(fade.image, fade.alpha);
  paintFalling(ctx, rect, env, mood, seconds, {...options,layers:{...layers,rings:false}});
}
