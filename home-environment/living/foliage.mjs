// Separates foliage from the painting so that leaves can move while everything behind them
// stays exactly where it was painted. For each leafy spot it builds, once per painting:
//   plate  — the spot with its leaves painted out (filled from the surrounding sky, hills,
//            trunk and boughs), and
//   leaves — the leaves alone, on a transparent ground.
// Moving the leaf layer over the plate bends no sky, no trunk and no ground.

// How leaf-like a pixel is, 0..1. Leaves are the greens of each daypart; sky, cloud, bark,
// rock and the blue distance are not.
export function leafness(r, g, b, time) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), light = (r + g + b) / 3;
  if (max < 18) return 0;
  const step = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  const vivid = step(.10, .24, (max - min) / max);
  if (time === 'dry') {
    // Daylight on alpine meadow and dune grass: olive rather than green. Sand and gravel are
    // paler and greyer, so they stay out.
    const olive = step(.26, .36, (max - min) / max) * step(.86, .93, g / (r + 1)) * step(1.3, 1.5, g / (b + 1)) * step(60, 90, light);
    return Math.max(olive, leafness(r, g, b, 'day'));
  }
  if (time === 'night') {
    // Moonlit leaves are teal: green leads red clearly and nearly matches blue; the sky is far bluer.
    return vivid * step(1.10, 1.32, g / (r + 1)) * step(.74, .90, g / (b + 1)) * step(34, 62, light);
  }
  if (time === 'evening') {
    // Sunset leaves run from olive to gold. Bark is darker and redder, sky pinker and bluer.
    return vivid * step(.80, .96, g / (r + 1)) * step(1.16, 1.42, g / (b + 1)) * step(46, 84, light);
  }
  return vivid * step(.98, 1.12, g / (r + 1)) * step(1.06, 1.26, g / (b + 1));
}

const prepared = new WeakMap();
function makeCanvas(doc, width, height) {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : doc.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}
// A summed-area table gives each clipped 5 × 5 box exactly the same integer RGB
// totals as scanning its neighbours. The table is rebuilt before any pixel of a
// pass is changed. Each mean is rounded to Float32 before the canvas byte conversion.
function finishBlur(pixels, lifted, width, height, passes) {
  const stride = 3 * (width + 1);
  const sums = new Uint32Array(stride * (height + 1));
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) {
      let r = 0, g = 0, b = 0, p = 4 * y * width, k = (y + 1) * stride + 3;
      for (let x = 0; x < width; x++, p += 4, k += 3) {
        r += pixels[p]; g += pixels[p + 1]; b += pixels[p + 2];
        sums[k] = sums[k - stride] + r;
        sums[k + 1] = sums[k - stride + 1] + g;
        sums[k + 2] = sums[k - stride + 2] + b;
      }
    }
    for (const i of lifted) {
      const x = i % width, y = (i - x) / width;
      const left = Math.max(0, x - 2), right = Math.min(width, x + 3);
      const top = Math.max(0, y - 2), bottom = Math.min(height, y + 3);
      const n = (right - left) * (bottom - top);
      const tl = top * stride + left * 3, tr = top * stride + right * 3;
      const bl = bottom * stride + left * 3, br = bottom * stride + right * 3;
      for (let c = 0; c < 3; c++) {
        const total = (sums[br + c] - sums[tr + c] - sums[bl + c] + sums[tl + c]) >>> 0;
        pixels[4 * i + c] = Math.fround(total / n);
      }
    }
  }
}
// Fills the leaf pixels of `pixels` from their surroundings, ring by ring, then softens the fill.
function paintOut(pixels, alpha, width, height, overBudget) {
  const known = new Uint8Array(width * height);
  for (let i = 0; i < known.length; i++) known[i] = alpha[i] < .12 ? 1 : 0;
  let frontier = [];
  for (let i = 0; i < known.length; i++) if (!known[i]) frontier.push(i);
  for (let pass = 0; pass < 200 && frontier.length; pass++) {
    const next = [], filled = [];
    for (const i of frontier) {
      const x = i % width, y = (i - x) / width;
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const j = yy * width + xx;
        if (!known[j]) continue;
        r += pixels[4 * j]; g += pixels[4 * j + 1]; b += pixels[4 * j + 2]; n++;
      }
      if (n) filled.push(i, r / n, g / n, b / n); else next.push(i);
    }
    if (!filled.length) break; // an island with no known neighbour keeps its paint
    for (let k = 0; k < filled.length; k += 4) {
      const i = filled[k];
      pixels[4 * i] = filled[k + 1]; pixels[4 * i + 1] = filled[k + 2]; pixels[4 * i + 2] = filled[k + 3]; known[i] = 1;
    }
    frontier = next;
  }
  // The ring-by-ring fill leaves streaks. Blur only the painted-out pixels until they read as
  // soft, out-of-focus depth behind the leaves; the untouched painting around them stays sharp.
  const lifted = [];
  for (let i = 0; i < alpha.length; i++) if (alpha[i] >= .12) lifted.push(i);
  const buffer = new Float32Array(lifted.length * 3);
  for (let pass = 0; pass < 10; pass++) {
    // Once this spot already exceeds the frame budget, the caller must yield
    // after it. Shorten the remaining blur without advancing another spot.
    if (overBudget?.() && lifted.length > 0) {
      finishBlur(pixels, lifted, width, height, 10 - pass);
      break;
    }
    lifted.forEach((i, k) => {
      const x = i % width, y = (i - x) / width;
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
        const j = 4 * (yy * width + xx);
        r += pixels[j]; g += pixels[j + 1]; b += pixels[j + 2]; n++;
      }
      buffer[3 * k] = r / n; buffer[3 * k + 1] = g / n; buffer[3 * k + 2] = b / n;
    });
    lifted.forEach((i, k) => { pixels[4 * i] = buffer[3 * k]; pixels[4 * i + 1] = buffer[3 * k + 1]; pixels[4 * i + 2] = buffer[3 * k + 2]; });
  }
}

// spots: [centre x, centre y, radius x, radius y, nearness, pivot x, pivot y] in the 1000 × 1500 painting.
export function separateFoliage(image, spots, time, doc) {
  let cache = prepared.get(image);
  if (!cache) prepared.set(image, cache = new Map());
  if (cache.has(spots)) return cache.get(spots);
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  const sx = width / 1000, sy = height / 1500, parts = [];
  for (const [cx, cy, rx, ry] of spots) {
    const w = Math.max(8, Math.round(2 * rx * sx)), h = Math.max(8, Math.round(2 * ry * sy));
    const source = makeCanvas(doc, w, h), sc = source.getContext('2d', {willReadFrequently:true});
    sc.drawImage(image, (cx - rx) * sx, (cy - ry) * sy, 2 * rx * sx, 2 * ry * sy, 0, 0, w, h);
    let data;
    try { data = sc.getImageData(0, 0, w, h); } catch { parts.push(null); continue; }
    const pixels = data.data, alpha = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, u = (x + .5) / w * 2 - 1, v = (y + .5) / h * 2 - 1;
      // The spot ends softly: leaves near its rim stay with the painting.
      const d = Math.hypot(u, v), rim = d >= 1 ? 0 : d <= .62 ? 1 : .5 + .5 * Math.cos(Math.PI * (d - .62) / .38);
      alpha[i] = rim * leafness(pixels[4 * i], pixels[4 * i + 1], pixels[4 * i + 2], time);
    }
    const leaves = makeCanvas(doc, w, h), lc = leaves.getContext('2d'), leafData = lc.createImageData(w, h);
    for (let i = 0; i < alpha.length; i++) {
      leafData.data[4 * i] = pixels[4 * i]; leafData.data[4 * i + 1] = pixels[4 * i + 1]; leafData.data[4 * i + 2] = pixels[4 * i + 2];
      leafData.data[4 * i + 3] = Math.round(255 * alpha[i]);
    }
    lc.putImageData(leafData, 0, 0);
    paintOut(pixels, alpha, w, h);
    // Only where leaves were lifted does the plate replace the painting.
    for (let i = 0; i < alpha.length; i++) pixels[4 * i + 3] = Math.round(255 * Math.min(1, alpha[i] * 3));
    const plate = makeCanvas(doc, w, h);
    plate.getContext('2d').putImageData(data, 0, 0);
    let cover = 0;
    for (let i = 0; i < alpha.length; i++) cover += alpha[i];
    parts.push({plate, leaves, cover:cover / alpha.length});
  }
  cache.set(spots, parts);
  return parts;
}

// ---- Seamless version -----------------------------------------------------------------------
// The leaf layer is cut into overlapping soft tiles whose weights add up to exactly one, so
// tiles placed at slightly different offsets blend into a continuous stretch instead of
// showing square edges or gaps. The offsets themselves fall to zero at the rim of each spot
// (see `rimWindow`), so a spot always meets the still painting without a seam, and the plate
// is only laid where leaves can actually move away.
export const SOFT_NODES = 5;
// 1 in the middle of a spot, easing to 0 at its elliptical rim. u, v run -1..1 across the spot.
export function rimWindow(u, v) {
  const d = Math.hypot(u, v);
  return d <= .7 ? 1 : d >= 1 ? 0 : Math.cos(Math.PI / 2 * (d - .7) / .3) ** 2;
}
// Dark, unsaturated, not sky-blue: bark, whether trunk, bough or twig.
export function barklike(r, g, b, time) {
  const light = (r + g + b) / 3;
  // Blue clearly leading red and green is sky or distance, however dark.
  if (leafness(r, g, b, time) > .2 || b > Math.max(r, g) * 1.15 + 6) return false;
  return light < (time === 'night' ? 46 : 96);
}
// Marks the bark pixels that belong to something thin. A twig a few pixels wide disappears when
// the bark mask is shrunk by `reach` and grown back; trunks and thick boughs survive and are
// left out, so only twigs can travel with their leaves.
export function thinBark(bark, width, height, reach = 3) {
  const pass = (source, grow) => {
    const out = new Uint8Array(source.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let hit = grow ? 0 : 1;
      for (let dy = -reach; dy <= reach && hit !== (grow ? 1 : 0); dy++) for (let dx = -reach; dx <= reach; dx++) {
        if (dx * dx + dy * dy > reach * reach) continue;
        const xx = x + dx, yy = y + dy, inside = xx >= 0 && yy >= 0 && xx < width && yy < height;
        // Outside the spot counts as bark, so a trunk running off the edge is not mistaken for a twig.
        const value = inside ? source[yy * width + xx] : 1;
        if (grow ? value : !value) { hit = grow ? 1 : 0; break; }
      }
      out[y * width + x] = hit;
    }
    return out;
  };
  const thick = pass(pass(bark, false), true), thin = new Uint8Array(bark.length);
  for (let i = 0; i < bark.length; i++) thin[i] = bark[i] && !thick[i] ? 1 : 0;
  return thin;
}
const softPrepared = new WeakMap();
// `reference` is the same scene in daylight. Plants stand in the same place at every hour, and
// daylight is where leaves are easiest to tell from everything else, so when it is given the
// leaf shapes are read from it and the colours from the painting on screen.
function separateSpot(image, spot, time, doc, twigs, reference, palette, overBudget) {
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  const sx = width / 1000, sy = height / 1500, [cx, cy, rx, ry] = spot;
  const w = Math.max(8, Math.round(2 * rx * sx)), h = Math.max(8, Math.round(2 * ry * sy));
  const source = makeCanvas(doc, w, h), sc = source.getContext('2d', {willReadFrequently:true});
  sc.drawImage(image, (cx - rx) * sx, (cy - ry) * sy, 2 * rx * sx, 2 * ry * sy, 0, 0, w, h);
  let data;
  try { data = sc.getImageData(0, 0, w, h); } catch { return null; }
  const pixels = data.data, alpha = new Float32Array(w * h), original = new Uint8ClampedArray(pixels);
  let guide = pixels, guideTime = time;
  if (reference && reference !== image) {
    const rw = reference.naturalWidth || reference.width, rh = reference.naturalHeight || reference.height;
    const rc = makeCanvas(doc, w, h).getContext('2d', {willReadFrequently:true});
    rc.drawImage(reference, (cx - rx) * rw / 1000, (cy - ry) * rh / 1500, 2 * rx * rw / 1000, 2 * ry * rh / 1500, 0, 0, w, h);
    try { guide = rc.getImageData(0, 0, w, h).data; guideTime = palette; } catch { return null; }
  } else if (reference) guideTime = palette === 'dry' && time === 'day' ? 'dry' : time;
  let cover = 0;
  for (let i = 0; i < alpha.length; i++) {
    // A crisp matte: a leaf is in the layer or it is not, with only a thin soft edge.
    const t = Math.min(1, Math.max(0, (leafness(guide[4 * i], guide[4 * i + 1], guide[4 * i + 2], guideTime) - .2) / .4));
    alpha[i] = t * t * (3 - 2 * t); cover += alpha[i];
  }
  if (twigs) {
    // Twigs join the leaf layer so a bough can turn as one piece, leaves and wood together.
    const bark = new Uint8Array(w * h);
    for (let i = 0; i < bark.length; i++) bark[i] = barklike(pixels[4 * i], pixels[4 * i + 1], pixels[4 * i + 2], time) ? 1 : 0;
    const thin = thinBark(bark, w, h);
    for (let i = 0; i < thin.length; i++) if (thin[i]) alpha[i] = 1;
  }
  paintOut(pixels, alpha, w, h, overBudget);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, win = rimWindow((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1);
    pixels[4 * i + 3] = Math.round(255 * alpha[i] * Math.min(1, win * 4));
  }
  const plate = makeCanvas(doc, w, h);
  plate.getContext('2d').putImageData(data, 0, 0);
  const cw = w / (SOFT_NODES - 1), ch = h / (SOFT_NODES - 1), tiles = [];
  for (let b = 0; b < SOFT_NODES; b++) for (let a = 0; a < SOFT_NODES; a++) {
    const x0 = Math.max(0, Math.floor((a - 1) * cw)), x1 = Math.min(w, Math.ceil((a + 1) * cw));
    const y0 = Math.max(0, Math.floor((b - 1) * ch)), y1 = Math.min(h, Math.ceil((b + 1) * ch));
    const tw = x1 - x0, th = y1 - y0, canvas = makeCanvas(doc, tw, th), tc = canvas.getContext('2d'), out = tc.createImageData(tw, th);
    let any = false;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const weight = Math.max(0, 1 - Math.abs((x + .5) / cw - a)) * Math.max(0, 1 - Math.abs((y + .5) / ch - b));
      const i = y * w + x, o = 4 * ((y - y0) * tw + (x - x0)), value = Math.round(255 * alpha[i] * weight);
      if (!value) continue;
      out.data[o] = original[4 * i]; out.data[o + 1] = original[4 * i + 1]; out.data[o + 2] = original[4 * i + 2]; out.data[o + 3] = value; any = true;
    }
    if (any) tc.putImageData(out, 0, 0);
    tiles.push(any ? {canvas, x:x0, y:y0} : null);
  }
  return {plate, tiles, width:w, height:h, cover:cover / alpha.length};
}
// Prepares a few spots per call and returns what is ready so far (unfinished spots are
// undefined). Spreading the work over frames avoids a visible pause when a painting changes.
export function separateFoliageSoft(image, spots, time, doc, budget = 5, twigs = false, reference = null, palette = 'day') {
  let byKind = softPrepared.get(image);
  if (!byKind) softPrepared.set(image, byKind = [new Map(), new Map()]);
  const cache = byKind[twigs ? 1 : 0];
  let parts = cache.get(spots);
  if (!parts) cache.set(spots, parts = {list:new Array(spots.length), next:0});
  const now = () => globalThis.performance?.now?.() ?? 0, began = now();
  const overBudget = () => now() - began > budget;
  while (parts.next < spots.length) {
    parts.list[parts.next] = separateSpot(image, spots[parts.next], time, doc, twigs, reference, palette, overBudget);
    parts.next++;
    if (overBudget()) break;
  }
  return parts.list;
}
