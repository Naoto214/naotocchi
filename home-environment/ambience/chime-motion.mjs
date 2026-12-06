import {windAt, stripSway} from './chime.mjs';

const layouts = new Map([
  ['morning', {anchor:628.4, angle:Math.atan(3 / 88.9)}],
  ['day',     {anchor:629.6, angle:Math.atan(3 / 89.0)}],
  ['evening', {anchor:629.7, angle:Math.atan(3 / 88.4)}],
  ['night',   {anchor:629.4, angle:Math.atan(3 / 88.5)}]
]);
const sprites = new Map();

export function prepareChime(daypart) {
  if (!layouts.has(daypart)) return false;
  let record = sprites.get(daypart);
  if (!record) {
    const image = new Image();
    image.decoding = 'async';
    record = {image, ready:false};
    sprites.set(daypart, record);
    // Decode off the paint path. Until ready the unaltered painted strip is visible.
    image.onload = () => {
      if (typeof image.decode === 'function') {
        image.decode().then(() => {record.ready = true;}).catch(() => {});
      } else {
        record.ready = true;
      }
    };
    image.src = new URL('../../assets/ambience-motion/' + daypart + '.webp', import.meta.url).href;
  }
  return record.ready;
}

export function paintChime(ctx, rect, artImage, daypart, sway) {
  const layout = layouts.get(daypart);
  const src = artImage?.currentSrc || artImage?.src || '';
  if (!layout || !src.split(/[?#]/,1)[0].endsWith('/summer/home-' + daypart + '.webp')) return false;
  if (!prepareChime(daypart) || !Number.isFinite(sway) || Math.abs(sway) < .004) return false;
  const image = sprites.get(daypart).image;
  ctx.save();
  ctx.translate(rect.left, rect.top);
  ctx.scale(rect.width / 1024, rect.height / 1536);
  // Only the area beneath the authored cord and paper gets new backdrop pixels.
  ctx.drawImage(image, 1, 1, 43, 99, 608, 252, 43, 99);
  ctx.translate(layout.anchor, 255);
  ctx.rotate(-Math.max(-1, Math.min(1, sway)) * layout.angle);
  ctx.drawImage(image, 46, 1, 43, 99, 608-layout.anchor, -3, 43, 99);
  ctx.restore();
  return true;
}

// Measure time from the decoded recording's start. Let its actual strikes move
// the strip, including overlapping decays when several bells sound together.
export function phraseSway(age,hits){
  if(!hits || age<0 || !Number.isFinite(age))return 0;
  let swing=0;
  for(let i=0;i<hits.length;i++){
    const t=age-hits[i];
    if(t<0)break;
    if(t<2.4)swing+=(i===0?.23:.19)*Math.sin(t*7.4)*Math.exp(-t*1.9);
  }
  return Math.max(-.5,Math.min(.5,swing));
}

export function paintSummerChime(ctx, rect, image, time, air, win) {
  const wind = windAt(air, win.homeSoundSignals);
  const strike = win.NaotocchiHomeChimeStrike;
  const age = air.at - (strike?.at ?? -Infinity);
  const sway = stripSway(air.at, wind) + phraseSway(age, strike?.hits);
  paintChime(ctx, rect, image, time, Math.max(-1, Math.min(1, sway)));
}
