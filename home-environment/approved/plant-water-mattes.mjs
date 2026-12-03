// The #592 inpainting and overlapping bilinear tiles from living/foliage.mjs,
// supplied with the seasonal illustrator's alpha matte instead of a green-leaf test.
import {rimWindow, SOFT_NODES} from '../living/foliage.mjs?v=1c61ce45816e';

function makeCanvas(doc, width, height) {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : doc.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}
// Fills the leaf pixels of `pixels` from their surroundings, ring by ring, then softens the fill.
function paintOut(pixels, alpha, width, height) {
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


export function prepareMattedSpot(image,box,atlas,index,doc) {
  const [left,top,w,h] = box;
  const source = makeCanvas(doc,w,h), sc = source.getContext('2d',{willReadFrequently:true});
  sc.drawImage(image,left,top,w,h,0,0,w,h);
  const data = sc.getImageData(0,0,w,h), pixels = data.data;
  const original = new Uint8ClampedArray(pixels);
  sc.clearRect(0,0,w,h);
  sc.drawImage(atlas,(index%4)*72,Math.floor(index/4)*72,72,72,0,0,w,h);
  const matte = sc.getImageData(0,0,w,h).data;
  const alpha = new Float32Array(w*h);
  let cover = 0;
  for (let i=0;i<alpha.length;i++) {
    alpha[i]=matte[4*i+3]/255;
    cover+=alpha[i];
  }
  paintOut(pixels, alpha, w, h);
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
