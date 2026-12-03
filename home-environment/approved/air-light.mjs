// The approved light, star and firefly passes run in the painting's 1000 × 1500 space.
import {SKY, SKY_W, SKY_H} from '../living/skyline.mjs';
import {skyFound} from '../living/clouds.mjs';
import {fireflies, NIGHT_STARS, meteorsAt} from '../living/maximum.mjs';
import {paintClouds, cloudVeil} from './clouds.mjs?v=dd8d68c9c8a4';

const canopyMasks = new WeakMap();
function cloudMask(opening, region) {
  if (SKY[region].open !== false || !opening.ground) return opening.mask;
  if (canopyMasks.has(opening)) return canopyMasks.get(opening);
  // V16 of #592 left the tiny blue holes between leaves unclouded. Apply its
  // 13 × 13 neighbourhood to the current forest painting's traced opening.
  const mask = opening.mask.slice(), reach = 6, area = 169;
  for (let y = 0; y < SKY_H; y++) for (let x = 0; x < SKY_W; x++) {
    const index = y * SKY_W + x;
    if (!mask[index]) continue;
    let open = 0;
    for (let dy = -reach; dy <= reach; dy++) {
      const row = y + dy;
      if (row < 0) { open += 13; continue; }
      for (let dx = -reach; dx <= reach; dx++) {
        const col = x + dx;
        if (col >= 0 && col < SKY_W && opening.mask[row * SKY_W + col]) open++;
      }
    }
    const gain = Math.max(0, Math.min(1, (open / area - .72) / .2));
    mask[index] *= gain * gain * (3 - 2 * gain);
  }
  canopyMasks.set(opening, mask);
  return mask;
}

function shade(ctx, region, time, look) {
  if (!look || !SKY[region] || region === 'home') return;
  const dim = (1 - look.light) * (time === 'night' ? .5 : 1);
  if (dim <= .01) return;
  const to = SKY[region].to * 1500;
  const gradient = ctx.createLinearGradient(0, to * .5, 0, to + 90);
  const tone = k => `rgb(${Math.round(255 - 62 * k)},${Math.round(255 - 54 * k)},${Math.round(255 - 38 * k)})`;
  gradient.addColorStop(0, tone(dim * .25));
  gradient.addColorStop(1, tone(dim));
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1000, 1500);
  ctx.restore();
}

export function paintApprovedSky(ctx, shown, other, scene, seconds, look, clouds, doc) {
  const {region, time} = scene;
  shade(ctx, region, time, look);
  if (!SKY[region]) return null;
  const opening = skyFound(shown, region, doc);
  const otherRegion = other?.src?.split('/').pop()?.split('-')[0];
  const transition = other && skyFound(other, otherRegion, doc);
  if (!opening || (other && !transition?.clip)) return null;
  const cover = clouds ? look?.cover || 0 : 0;
  let veil = null;
  if (cover > .02) {
    const mask = cloudMask(opening, region);
    ctx.save();
    if (transition?.clip) ctx.clip(transition.clip);
    paintClouds(ctx, shown, region, time, seconds, cover, doc, look, mask);
    ctx.restore();
    veil = (x, y) => {
      const index = Math.floor(y / 1500 * SKY_H) * SKY_W + Math.floor(x / 1000 * SKY_W);
      return cloudVeil(region, x, y, seconds, cover, look) * (mask[index] || 0) / 255;
    };
  }
  return {opening, transition, veil};
}

function hash(value) {
  let bits = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  bits = Math.imul(bits ^ (bits >>> 15), 0x735a2d97);
  return ((bits ^ (bits >>> 15)) >>> 0) / 4294967296;
}
const unit = value => value - Math.floor(value);

function sparkle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius); ctx.quadraticCurveTo(x + radius * .14, y - radius * .14, x + radius * .8, y);
  ctx.quadraticCurveTo(x + radius * .14, y + radius * .14, x, y + radius);
  ctx.quadraticCurveTo(x - radius * .14, y + radius * .14, x - radius * .8, y);
  ctx.quadraticCurveTo(x - radius * .14, y - radius * .14, x, y - radius);
  ctx.fill();
}
function nightSky(ctx, region, seconds, gain, meteors, {opening, veil}) {
  const size = .6;
  const stars = opening.stars || NIGHT_STARS[region];
  if (stars && gain > 0) {
    ctx.fillStyle = '#f4f7ff';
    stars.forEach(([u, v], i) => {
      const period = 1.6 + 4.2 * hash(i + 3001), cycle = seconds / period + hash(i + 3011);
      if (hash(i * 41 + Math.floor(cycle)) < .45) return;
      const beat = Math.sin(Math.PI * unit(cycle)) ** 2;
      ctx.globalAlpha = .85 * beat * gain * (veil ? Math.max(0, 1 - 1.6 * veil(u * 1000, v * 1500)) : 1);
      sparkle(ctx, u * 1000, v * 1500, size * (5 + 9 * hash(i + 3023) * beat) * (region === 'home' ? .55 : 1));
    });
  }
  for (const m of meteorsAt(region, seconds, meteors, opening.lanePoints ? opening : null)) {
    const hx = m.from[0] + (m.to[0] - m.from[0]) * m.p, hy = m.from[1] + (m.to[1] - m.from[1]) * m.p;
    // The tail is the stretch already travelled, at most 45% of the path.
    const tail = Math.min(m.p, .45) * Math.sin(Math.PI * m.p) / .45 * .45;
    const tx = hx - (m.to[0] - m.from[0]) * tail, ty = hy - (m.to[1] - m.from[1]) * tail;
    const g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(200,220,255,0)');
    // Under thin cloud they are rarer and fainter.
    ctx.globalAlpha = Math.sin(Math.PI * m.p) * m.bright * Math.min(1, .5 + .5 * meteors) * (veil ? Math.max(0, 1 - 1.6 * veil(hx, hy)) : 1);
    ctx.strokeStyle = g; ctx.lineWidth = region === 'forest' ? m.width * 2 : m.width; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
  }
}

export function paintApprovedLights(ctx, scene, seconds, layers, sky, doc) {
  const {region, time} = scene;
  if (time === 'night' && sky && (layers.twinkle > 0 || layers.meteors > 0)) {
    // #592 shows the brighter, more frequent stars through actual gaps in clouds.
    const gain = sky.veil ? Math.max(layers.twinkle, .8) : layers.twinkle;
    const meteors = sky.veil ? Math.max(layers.meteors, .8) : layers.meteors;
    ctx.save();
    if (sky.opening.clip) ctx.clip(sky.opening.clip);
    if (sky.transition?.clip) ctx.clip(sky.transition.clip);
    nightSky(ctx, region, seconds, .6 * gain, meteors, sky);
    ctx.restore();
  }
  if (layers.fireflies) {
    const dusk = time === 'night' || time === 'evening';
    ctx.save();
    fireflies(ctx, region, time, seconds, doc, {gain:region === 'memory_lake' && !dusk ? .55 : 1, size:.8});
    ctx.restore();
  }
}
