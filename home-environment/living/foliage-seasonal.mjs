// Pixel masks are authored against each approved painting. Sampling the composed
// backdrop keeps the exact cloud colour, time transition and weather light inside
// the gaps between leaves. Destinations outside the feathered mattes stay untouched.
import {foliageBoxes, foliageScenes} from './foliage-placements.mjs';

const CELL = 72;
const COLUMNS = 4;
const PAGE = 1024;
const UNIT = 1000 / PAGE;
const masks = new WeakMap();
const placements = new WeakMap();
let scratch = null;

function maskFor(image, key, doc) {
  let item = masks.get(image);
  if (!item || item.key !== key || (item.retryAt && Date.now() >= item.retryAt)) {
    const Picture = doc?.defaultView?.Image || globalThis.Image;
    if (!Picture) return null;
    item = {key, atlas:new Picture(), ready:false};
    masks.set(image, item);
    item.atlas.decoding = 'async';
    item.atlas.onload = () => { item.ready = true; };
    item.atlas.onerror = () => { item.retryAt = Date.now() + 10000; };
    item.atlas.src = new URL('../../assets/environment-masks/foliage/' + key + '.png', import.meta.url).href;
  }
  return item.ready ? item.atlas : null;
}

function surface(doc, w, h) {
  if (!scratch) {
    scratch = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w,h) : doc.createElement('canvas');
    scratch.width = w;
    scratch.height = h;
  }
  if (scratch.width < w) scratch.width = w;
  if (scratch.height < h) scratch.height = h;
  return scratch;
}

// The legacy forest uses its original 16 pivots and depth values. Other placements
// are rooted at the stem end of the actual leaf or grass tuft in this painting.
function placementFor(box, original, region, index) {
  let placement = placements.get(box);
  if (placement) return placement;
  const [left, top, w, h, hanging] = box;
  const x = (left + w / 2) * UNIT, y = (top + h / 2) * UNIT;
  const rx = w * UNIT / 2, ry = h * UNIT / 2;
  const near = y > 900 || y < 300 ? .94 : .55;
  placement = {spot:[x,y,rx,ry,near,x,hanging ? y - ry : y + ry], phase:index};
  if (region === 'forest' && original) {
    const phase = original.findIndex(spot => Math.abs(spot[0] - x) < 2 && Math.abs(spot[1] - y) < 2);
    if (phase >= 0) placement = {spot:original[phase], phase};
  }
  placements.set(box,placement);
  return placement;
}

export function paintSeasonFoliage(ctx, image, region, time, seconds, doc, boost, level, original, boughWind, leafShift, b2Air) {
  const match = image?.src?.match(/\/(spring|summer|autumn|winter)\/([a-z_]+)-(morning|day|evening|night)\.webp(?:[?#]|$)/);
  if (!match || match[2] !== region || match[3] !== time) return false;
  const key = match[1] + '/' + region + '-' + time;
  const indices = foliageScenes[key];
  if (!indices || level <= 0) return true;
  const atlas = maskFor(image,key,doc);
  if (!atlas) return true;

  const m = ctx.getTransform(), target = ctx.canvas;
  if (m.a <= 0 || m.d <= 0 || m.b || m.c) return true;
  const px = m.a * UNIT, py = m.d * UNIT;
  const strength = {quick:true,bend:0,flutter:1.8 * b2Air(region,time) * level};
  const active = [];
  let cellW = 0, cellH = 0;
  for (let i = 0; i < indices.length; i++) {
    const box = foliageBoxes[indices[i]], [left,top,w,h] = box;
    const x = left * px + m.e, y = top * py + m.f, dw = w * px, dh = h * py;
    const x0 = Math.max(0,Math.floor(x)), y0 = Math.max(0,Math.floor(y));
    const x1 = Math.min(target.width,Math.ceil(x + dw)), y1 = Math.min(target.height,Math.ceil(y + dh));
    if (x1 <= x0 || y1 <= y0) continue;
    const {spot,phase} = placementFor(box,original,region,indices[i]);
    const wind = boughWind(region,phase,spot,seconds,boost);
    wind.stir = .35 + (wind.stir - .35) * Math.min(1.5,level);
    const sample = (sx,sy) => leafShift(spot,wind,seconds,phase,sx,sy,strength);
    const [cx,cy,rx,ry] = spot;
    const centre = sample(cx,cy), right = sample(cx + rx * .36,cy), below = sample(cx,cy + ry * .36);
    // A local affine approximation to the continuous B2 wave. Plant roots are
    // faded out in the matte. There are no hard-edged mesh cells to meet.
    const a = 1 + (right.dx - centre.dx) / (rx * .36);
    const b = (right.dy - centre.dy) / (rx * .36) * m.d / m.a;
    const c = (below.dx - centre.dx) / (ry * .36) * m.a / m.d;
    const d = 1 + (below.dy - centre.dy) / (ry * .36);
    const pivotX = x + dw / 2 - x0, pivotY = y + dh / 2 - y0;
    const tx = centre.dx * m.a + (1-a) * pivotX - c * pivotY;
    const ty = centre.dy * m.d - b * pivotX + (1-d) * pivotY;
    active.push({i,x,y,dw,dh,x0,y0,w:x1-x0,h:y1-y0,a,b,c,d,tx,ty});
    cellW = Math.max(cellW,x1-x0);
    cellH = Math.max(cellH,y1-y0);
  }
  if (!active.length) return true;
  const columns = Math.min(COLUMNS,active.length);
  const width = cellW * columns, height = cellH * Math.ceil(active.length / columns);
  const canvas = surface(doc,width,height), sc = canvas.getContext('2d');
  sc.clearRect(0,0,width,height);

  // Capture every local source before compositing any leaf back, so touching
  // tufts never sample each other's movement. No image readback or inpainting
  // runs on the animation thread.
  for (let j = 0; j < active.length; j++) {
    const p = active[j];
    const ox = (j % columns) * cellW, oy = Math.floor(j / columns) * cellH;
    sc.save();
    sc.translate(ox,oy);
    sc.beginPath(); sc.rect(0,0,p.w,p.h); sc.clip();
    sc.save();
    sc.transform(p.a,p.b,p.c,p.d,p.tx,p.ty);
    const guard = Math.ceil(16 * Math.max(m.a,m.d)) + 2;
    sc.drawImage(target,p.x0-guard,p.y0-guard,p.w+2*guard,p.h+2*guard,-guard,-guard,p.w+2*guard,p.h+2*guard);
    sc.restore();
    sc.globalCompositeOperation = 'destination-in';
    sc.drawImage(atlas,(p.i % COLUMNS)*CELL,Math.floor(p.i/COLUMNS)*CELL,CELL,CELL,p.x-p.x0,p.y-p.y0,p.dw,p.dh);
    sc.restore();
  }
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  for (let j = 0; j < active.length; j++) {
    const p = active[j];
    ctx.drawImage(canvas,(j%columns)*cellW,Math.floor(j/columns)*cellH,p.w,p.h,p.x0,p.y0,p.w,p.h);
  }
  ctx.restore();
  return true;
}
