import {paintedSkies} from './painted-skies.mjs';
// Where the sky ends. Far mountains are painted in nearly the colour of the sky, so colour
// alone cannot tell them apart; what differs is that the sky is smooth and the land has
// brushwork. Each column is walked down from the top until the picture stops being smooth
// blue (or bright painted cloud), and the resulting line is tidied across columns.
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const SKY_W = 200, SKY_H = 300;
// to: lowest the sky can reach (0–1). box: the window at home. open:false where sky only shows
// through gaps in a canopy, so there is no skyline to follow (soft: clouds there are fainter). peaks:true where white may be snow.
export const SKY = Object.freeze({
  forest:{to:.32, open:false, soft:.6}, river_lake:{to:.16}, countryside:{to:.2}, mountain:{to:.3, peaks:true},
  city:{to:.3}, snow:{to:.22, peaks:true}, sea:{to:.244, level:true}, desert:{to:.238, level:true},
  memory_lake:{to:.225}, home:{to:.20, from:.118, box:[.275, .565]}
});
// Where the far hills are painted in the sky's own blue, the ridge is traced by hand (painting
// units, 1000 × 1500): above it is sky, and nothing is drawn or changed below it.
export const RIDGE = Object.freeze({
  countryside:[[0,180],[100,170],[165,160],[200,152],[230,150],[250,152],[280,158],[300,160],[320,153],[350,148],[375,150],[400,150],[420,140],[445,130],
    [470,120],[490,115],[503,112],[520,118],[545,128],[570,133],[600,138],[620,142],[650,150],[680,157],[692,160],
    // The forested ridge on the right, read from the painting at five times its size.
    [700,151],[715,139],[730,129],[740,121],[755,114],[765,110],[778,108],[790,112],[800,116],[812,108],[822,100],[832,94],[842,88],[852,82],
    [862,77],[872,75],[885,77],[900,81],[912,84],[922,76],[932,72],[945,73],[955,72],[965,62],[980,55],[990,62],[1000,68]]
});
// The traced ridge at a column of the working grid, in rows; null where none is traced.
export function ridgeRow(region, x) {
  const ridge = RIDGE[region];
  if (!ridge) return null;
  const u = x / SKY_W * 1000; let k = 1; while (k < ridge.length - 1 && ridge[k][0] < u) k++;
  const [ax, ay] = ridge[k - 1], [bx, by] = ridge[k];
  return (ay + (by - ay) * clamp((u - ax) / (bx - ax))) / 1500 * SKY_H;
}
const blueSky = (r, g, b) => b > g * 1.22 && b > r * 1.5 && b > 120;
// Painted cloud: bright, and white to pale blue-grey (never warmer than neutral).
const pale = (r, g, b) => (r + g + b) / 3 > 186 && b >= g - 6 && b >= r - 6 && Math.max(r, g, b) - Math.min(r, g, b) < 110;
// data: RGBA of the daylight painting at SKY_W × SKY_H. Returns {line, mask}: line[x] is the
// row where the sky ends, mask is 0..255 per pixel.
export function findSky(data, region) {
  const sky = SKY[region], W = SKY_W, H = SKY_H, mask = new Uint8ClampedArray(W * H), line = new Float32Array(W);
  if (!sky) return {line, mask, wide:null};
  const [x0, x1] = sky.box || [0, 1], top = Math.round((sky.from || 0) * H), cap = Math.round(sky.to * H);
  const px = (x, y) => { const k = 4 * (y * W + x); return [data[k], data[k + 1], data[k + 2]]; };
  const rough = (x, y) => { // brushwork: how much this pixel differs from its neighbours
    const [r, g, b] = px(x, y); let d = 0;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [1, 1]]) { const xx = clamp(x + dx, 0, W - 1), yy = clamp(y + dy, 0, H - 1), q = px(xx, yy); d += Math.abs(q[0] - r) + Math.abs(q[1] - g) + Math.abs(q[2] - b); }
    return d / 4;
  };
  if (sky.open === false) {
    for (let y = 0; y < cap; y++) for (let x = 0; x < W; x++) { const [r, g, b] = px(x, y); if (blueSky(r, g, b)) mask[y * W + x] = 255; }
    line.fill(cap);
  } else {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      if (u < x0 || u > x1) { line[x] = top; continue; }
      let end = top, strikes = 0, begun = false;
      for (let y = top; y < cap; y++) {
        const [r, g, b] = px(x, y), cloud = !sky.peaks && pale(r, g, b);
        // Sky is blue and smooth; painted cloud is pale. Anything else, three rows running, is land.
        const air = cloud || blueSky(r, g, b) && rough(x, y) < 22;
        // A window frame or a branch may cross the very top before the sky begins.
        if (air) { strikes = 0; end = y + 1; begun = true; } else if (!begun) { if (y - top > 14) break; } else if (++strikes >= 6) break;
      }
      line[x] = end;
    }

    const raw = Float32Array.from(line);
    const inside = xx => xx >= 0 && xx < W && xx / W >= x0 && xx / W <= x1;
    const pass = (src, pick) => Float32Array.from(src, (v, x) => { let best = v; for (let d = -6; d <= 6; d++) if (inside(x + d)) best = pick(best, src[x + d]); return inside(x) ? best : v; });
    // Close narrow dips (a painted cloud's dark edge), keep wide ones (a real hill or roof).
    const span = (src, pick, reach) => Float32Array.from(src, (v, x) => { let best = v; for (let d = -reach; d <= reach; d++) if (inside(x + d)) best = pick(best, src[x + d]); return inside(x) ? best : v; });
    // First drop narrow spikes, where a column slid down a smooth, sky-coloured mountain face.
    const opened = span(span(raw, Math.min, 4), Math.max, 4);
    const closed = pass(pass(opened, Math.max), Math.min);
    // Then hold every column near the typical skyline around it, so no block reaches into the hills.
    for (let x = 0; x < W; x++) {
      const near = []; for (let d = -24; d <= 24; d += 2) if (inside(x + d)) near.push(closed[x + d]);
      near.sort((a, b) => a - b);
      line[x] = inside(x) ? Math.min(closed[x], near[near.length >> 1] + 9) : raw[x];
    }
    // A traced ridge is exact: clouds never reach past it onto the far hills.
    if (RIDGE[region]) for (let x = 0; x < W; x++) line[x] = ridgeRow(region, x) - 1;
    // Over open water the sky ends at the level horizon, all the way across.
    if (sky.level) line.fill(cap);
    // Round off the steps the passes leave.
    const stepped = Float32Array.from(line);
    for (let x = 0; x < W; x++) if (inside(x)) { let sum = 0, n = 0; for (let d = -3; d <= 3; d++) if (inside(x + d)) { sum += stepped[x + d]; n++; } line[x] = Math.min(stepped[x] + 1, sum / n); }
    for (let x = 0; x < W; x++) for (let y = top; y < line[x]; y++) {
      const [r, g, b] = px(x, y);
      // Leaves and boughs that reach up into the sky stay in front of the clouds.
      // Above a level horizon there is nothing but sky, whatever the painted weather.
      if (sky.level || blueSky(r, g, b) || !sky.peaks && pale(r, g, b)) mask[y * W + x] = Math.round(255 * clamp((line[x] - y) / 5));
    }
  }
  // Soften the mask by a pixel so no edge of it shows as a step.
  const hard = Uint8ClampedArray.from(mask);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    let sum = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += hard[(y + dy) * W + x + dx];
    mask[y * W + x] = Math.min(hard[y * W + x] + 96, sum / 9);
  }
  // Under a canopy only a wide opening counts as sky for clouds. The small gaps between leaves
  // keep their painted blue: cloud seen through them in scraps looks wrong.
  if (sky.open === false) {
    const blue = Uint8Array.from(mask, v => v > 0 ? 1 : 0), R = 6, area = (2 * R + 1) ** 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!blue[y * W + x]) continue;
      let n = 0;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const xx = x + dx, yy = y + dy; if (yy < 0 || (xx >= 0 && xx < W && yy < H && blue[yy * W + xx])) n++; }
      const open = clamp((n / area - .72) / .2);
      mask[y * W + x] = Math.round(255 * open * open * (3 - 2 * open));
    }
  }
  const wide = null;
  return {line, mask, wide};
}

// The same decoded mask clips both cloud fields and locates the stars in this exact painting.
// A canvas derived from an older painting can still use the daylight detector above.
export function seasonalSky(source) {
  const key = source?.match(/(?:^|\/)((?:spring|summer|autumn|winter)\/[a-z_]+-(?:morning|day|evening|night))\.webp(?:[?#].*)?$/)?.[1];
  const entry = paintedSkies[key];
  if (!entry) return null;
  const rows = atob(entry[0]), mask = new Uint8ClampedArray(SKY_W * SKY_H), line = new Float32Array(SKY_W);
  const clip = typeof Path2D === 'function' ? new Path2D() : null;
  for (let y = 0, i = 0; i < rows.length; y++) {
    const count = rows.charCodeAt(i++);
    for (let run = 0; run < count; run++) {
      const start = rows.charCodeAt(i++), end = rows.charCodeAt(i++);
      mask.fill(255, y * SKY_W + start, y * SKY_W + end);
      line.fill(y + 1, start, end);
      clip?.rect(start * 1000 / SKY_W, y * 1500 / SKY_H, (end - start) * 1000 / SKY_W, 1500 / SKY_H);
    }
  }
  // Feather inward at foliage and ridge boundaries. Full overcast keeps its weight
  // in the open sky while the soft edge disappears into the painted brushwork.
  const coverage = mask.slice();
  for (let y = 0; y < SKY_H - 1; y++) {
    for (let x = 0; x < SKY_W; x++) {
      const i = y * SKY_W + x;
      if (!coverage[i]) continue;
      if ((x && !coverage[i-1]) || (x < SKY_W-1 && !coverage[i+1]) ||
          (y && !coverage[i-SKY_W]) || !coverage[i+SKY_W]) mask[i] = 145;
    }
  }
  const ground = clip && new Path2D();
  if (ground) { ground.rect(0,0,1000,1500); ground.addPath(clip); }
  const stars = entry[1].map(([x,y]) => [(x + .5) / 1024, (y + .5) / 1536]);
  const contains = (x, y) => x >= 0 && x < 1000 && y >= 0 && y < 1500 &&
    mask[Math.floor(y * SKY_H / 1500) * SKY_W + Math.floor(x * SKY_W / 1000)] > 0;
  const lanePoints = [], small = /\/(?:forest|home)-/.test(key);
  const spacing = small ? 6 : 24;
  for (let y = 6; y < 380; y += spacing) for (let x = 4 + y % spacing; x < 998; x += 2 * spacing) {
    if (contains(x,y)) lanePoints.push([x/1000,y/1500]);
  }
  return {mask, line, stars, lanePoints, contains, clip, ground};
}
