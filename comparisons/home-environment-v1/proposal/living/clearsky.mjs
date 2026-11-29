// A cloudless sky from a painting that has clouds painted into it. Inside the sky found by
// skyline.mjs, each row's own clear-sky colour is measured from its darkest sky pixels, and
// whatever is brighter than that (painted cloud) is eased back to it. Leaves, hills and roofs
// are darker or greener than the sky and are left alone. The painting itself is never changed:
// the result is a separate band drawn over it, only while no cloud is wanted.
import {SKY, SKY_W, SKY_H} from './skyline.mjs';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
// Only where the result has been checked to hold up: an open sky above a clear skyline. Hazy
// far ranges (river, lake, city) and snowy peaks are too close to cloud to separate by colour.
// Only by day: at dawn, dusk and night the painted clouds carry the light of the hour itself.
const CLEARABLE = new Set(['countryside','sea','desert','home']);
export const canClear = (region, time) => CLEARABLE.has(region) && time === 'day';
// data: RGBA of the top `rows` rows of the painting, `width` wide, changed in place.
// line: the skyline from findSky (SKY_W columns, in rows of SKY_H). Returns how many pixels changed.
export function clearPaintedClouds(data, width, rows, height, region, line) {
  const sky = SKY[region], [x0, x1] = sky.box || [0, 1], top = Math.round((sky.from || 0) * height);
  const end = x => line[Math.min(SKY_W - 1, Math.floor(x / width * SKY_W))] / SKY_H * height;
  const open = (r, g, b) => !(g > b + 12 && g > r);            // not foliage
  const blue = (r, g, b) => b > g * 1.22 && b > r * 1.5 && b > 120;   // open, saturated sky
  const depth = (r, b) => (b - r) / Math.max(1, b);                  // how blue: high for sky, low for cloud
  const tone = new Float32Array(rows * 4);                      // r, g, b and blueness of clear sky per row
  for (let y = top; y < rows; y++) {
    const seen = [];
    for (let x = Math.floor(x0 * width); x < x1 * width; x += 2) {
      if (y >= end(x) - 2) continue;
      const k = 4 * (y * width + x), r = data[k], g = data[k + 1], b = data[k + 2];
      if (blue(r, g, b)) seen.push([depth(r, b), r, g, b]);
    }
    if (seen.length < 24) continue;
    // The bluer half of the row's open sky is sky with no cloud or haze of cloud on it.
    seen.sort((a, b) => b[0] - a[0]);
    const to = Math.max(8, Math.floor(seen.length * .5));
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < to; i++) { r += seen[i][1]; g += seen[i][2]; b += seen[i][3]; n++; }
    tone.set([r / n, g / n, b / n, depth(r / n, b / n)], y * 4);
  }
  // Rows with nothing measured borrow from the nearest row that has; then all are evened out.
  let last = -1;
  for (let y = top; y < rows; y++) if (tone[y * 4 + 3]) { if (last < 0) for (let j = top; j < y; j++) tone.copyWithin(j * 4, y * 4, y * 4 + 4); last = y; } else if (last >= 0) tone.copyWithin(y * 4, last * 4, last * 4 + 4);
  if (last < 0) return 0;
  const even = Float32Array.from(tone), reach = 10;
  for (let y = top; y < rows; y++) for (let c = 0; c < 4; c++) { let s = 0, n = 0; for (let d = -reach; d <= reach; d++) { const j = y + d; if (j >= top && j < rows) { s += tone[j * 4 + c]; n++; } } even[y * 4 + c] = s / n; }
  let changed = 0;
  for (let y = top; y < rows; y++) {
    const sr = even[y * 4], sg = even[y * 4 + 1], sb = even[y * 4 + 2], sl = even[y * 4 + 3];
    for (let x = Math.floor(x0 * width); x < x1 * width; x++) {
      const edge = clamp((end(x) - y) / 12);
      if (edge <= 0) continue;
      const k = 4 * (y * width + x), r = data[k], g = data[k + 1], b = data[k + 2];
      if (!open(r, g, b)) continue;
      // Cloud, lit or shaded, is less blue than the sky behind it.
      const t = smooth((sl - depth(r, b) - .04) / Math.max(.08, sl * .35)) * edge;
      if (t <= 0) continue;
      data[k] = r + (sr - r) * t; data[k + 1] = g + (sg - g) * t; data[k + 2] = b + (sb - b) * t; changed++;
    }
  }
  return changed;
}
const bands = new WeakMap();
const canvasOf = (doc, w, h) => { const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : doc.createElement('canvas'); c.width = w; c.height = h; return c; };
// The cloudless band for a painting, made once: {canvas, height} in painting pixels, or null.
export function clearSkyBand(image, region, line, doc) {
  if (bands.has(image)) return bands.get(image);
  let band = null;
  try {
    const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height, rows = Math.ceil(SKY[region].to * height) + 14;
    const canvas = canvasOf(doc, width, rows), c = canvas.getContext('2d', {willReadFrequently:true});
    c.drawImage(image, 0, 0, width, rows, 0, 0, width, rows);
    const pixels = c.getImageData(0, 0, width, rows);
    if (clearPaintedClouds(pixels.data, width, rows, height, region, line)) { c.putImageData(pixels, 0, 0); band = {canvas, rows, width, height}; }
  } catch { /* unreadable painting: it stays as painted */ }
  bands.set(image, band);
  return band;
}
