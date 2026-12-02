// The source picture supplies the water texture, caustics and colour of every light.
// Geometry is expressed on a 320 × 480 copy of the same seasonal illustration.
import {seasonalPainting} from './painted-water.mjs';
export {seasonalPainting, traceHomeWindow} from './painted-water.mjs';
import {PAINTED_FEATURES} from './painted-features.mjs';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const HOURS = ['morning', 'day', 'evening', 'night'];
const byImage = new WeakMap();
const byOutline = new Map();
const clamp = value => Math.max(0, Math.min(1, value));
const fraction = value => value - Math.floor(value);
const noise = value => fraction(Math.sin(value * 78.233 + 13.7) * 43758.5453);

function features(region, season, time) {
  return PAINTED_FEATURES[region]?.[SEASONS.indexOf(season) * 4 + HOURS.indexOf(time)];
}

function outline(encoded) {
  if (!encoded) return null;
  if (byOutline.has(encoded)) return byOutline.get(encoded);
  const points = encoded.match(/\d+,\d+/g).map(pair => pair.split(',').map(Number));
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.max(0, Math.min(...xs) - 1), top = Math.max(0, Math.min(...ys) - 1);
  const width = Math.min(320, Math.max(...xs) + 1) - left, height = Math.min(480, Math.max(...ys) + 1) - top;
  const shape = {path:new Path2D(encoded), left, top, width, height};
  byOutline.set(encoded, shape);
  return shape;
}

function canvas(width, height, doc) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height);
  const out = doc.createElement('canvas');
  out.width = width;
  out.height = height;
  return out;
}

function surfaceBuffer(shape, scale, doc) {
  const width = Math.ceil(shape.width * scale), height = Math.ceil(shape.height * scale);
  const out = canvas(width,height,doc), mask = canvas(width,height,doc);
  const m = mask.getContext('2d');
  m.setTransform(scale,0,0,scale,-shape.left*scale,-shape.top*scale);
  m.fillStyle = '#fff';
  m.fill(shape.path);
  // Ease displacement into the banks. All alpha remains on the water side of the line.
  m.globalCompositeOperation = 'destination-out';
  for (const [line, alpha] of [[2.4,.25],[1.4,.46],[.65,.82]]) {
    m.lineWidth = line;
    m.globalAlpha = alpha;
    m.stroke(shape.path);
  }
  return {shape, scale, out, ctx:out.getContext('2d'), mask};
}

// Resample the small working crop once, including a two-unit guard around
// the shoreline. Read from this scale-matched texture in each animation band.
function movingSurface(image, shape, scale, doc) {
  const surface = surfaceBuffer(shape,scale,doc);
  const left = Math.max(0,shape.left-2), top = Math.max(0,shape.top-2);
  const width = Math.min(320,shape.left+shape.width+2)-left;
  const height = Math.min(480,shape.top+shape.height+2)-top;
  const crop = canvas(Math.ceil(width*scale),Math.ceil(height*scale),doc);
  const sample = crop.getContext('2d');
  sample.drawImage(image,left*image.naturalWidth/320,top*image.naturalHeight/480,
    width*image.naturalWidth/320,height*image.naturalHeight/480,0,0,width*scale,height*scale);
  return {...surface,crop,left,top,width};
}

function lightBuffer(image, shape, scale, doc, region, time) {
  const light = surfaceBuffer(shape,scale,doc), {ctx,out,mask} = light;
  ctx.drawImage(image, shape.left*image.naturalWidth/320, shape.top*image.naturalHeight/480,
    shape.width*image.naturalWidth/320, shape.height*image.naturalHeight/480, 0,0,out.width,out.height);
  const raster=ctx.getImageData(0,0,out.width,out.height), p=raster.data;
  for (let i=0; i<p.length; i+=4) {
    const r=p[i],g=p[i+1],b=p[i+2], y=shape.top+Math.floor(i/4/out.width)/scale;
    const luminance=.21*r+.72*g+.07*b;
    // Snow/urban emitters require an existing warm bright pixel. Daylight follows only
    // the bright bands painted on the floor; cool blue seabed light follows its caustics.
    let strength;
    if (region==='deepsea') strength=clamp((luminance-(time==='night'?17:37))/87) * clamp((b-r+12)/45);
    else if (region==='home' && y>164) strength=clamp((luminance-112)/65)**2;
    else strength=clamp((r-b-14)/60) * clamp((luminance-64)/98)**2;
    p[i+3]=255*strength;
  }
  // Cast sunlight and underwater caustics dissolve well inside their broad footprint.
  // The compact cores of actual lamps retain the edge painted by the illustrator.
  const m=mask.getContext('2d');
  m.save();
  if (region==='home' || region==='city') {
    m.beginPath();m.rect(0,region==='home'?164:247,320,480);m.clip();
  }
  if (region==='home'||region==='city'||region==='deepsea') {
    m.globalCompositeOperation='destination-out';
    for(const [width,alpha] of [[25,.23],[16,.34],[9,.48],[5,.58]]) {
      m.lineWidth=width;m.globalAlpha=alpha;m.stroke(shape.path);
    }
  }
  m.restore();
  ctx.putImageData(raster,0,0);
  ctx.globalCompositeOperation='destination-in'; ctx.drawImage(mask,0,0);
  return {shape,out};
}

// Locate glints in the original reflection, including warm sun and cool moon paths.
// Sampling the small working mask happens once when an illustration first appears.
function coverage(shape,doc) {
  if (!shape.coverage) {
    const matte=canvas(320,480,doc).getContext('2d',{willReadFrequently:true});
    matte.fill(shape.path);
    const pixels=matte.getImageData(0,0,320,480).data;
    // Keep only the tightly bounded footprint in a one-byte map for point lookups.
    const values=new Uint8Array(shape.width*shape.height);
    for(let y=0;y<shape.height;y++) for(let x=0;x<shape.width;x++) {
      values[y*shape.width+x]=pixels[((shape.top+y)*320+shape.left+x)*4+3];
    }
    shape.coverage=values;
  }
  return shape.coverage;
}
function covered(shape,values,x,y) {
  return values[(Math.floor(y)-shape.top)*shape.width+Math.floor(x)-shape.left]>200;
}

function reflectionPoints(image, shape, doc) {
  const sampling=canvas(320,480,doc), sample=sampling.getContext('2d',{willReadFrequently:true});
  sample.drawImage(image,0,0,320,480);
  const pixels=sample.getImageData(0,0,320,480).data;
  const lum=i=>.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2];
  const sites=[], mapped=coverage(shape,doc);
  for(let i=0;i<2200;i++) {
    const x=Math.floor(shape.left+noise(i+29)*shape.width), y=Math.floor(shape.top+noise(i+819)*shape.height);
    if (x<2 || x>317 || y<4 || y>475 || !covered(shape,mapped,x,y)) continue;
    const offset=(y*320+x)*4, value=lum(offset);
    const local=(lum(offset-2560)+lum(offset+2560)+lum(offset-8)+lum(offset+8))/4;
    if(value-local<6 || value<28) continue;
    sites.push({x,y,score:(value-local)*.65+value*.35,phase:noise(i+168)*Math.PI*2,
      color:'rgb('+Math.min(255,pixels[offset]+55)+','+Math.min(255,pixels[offset+1]+58)+','+Math.min(255,pixels[offset+2]+58)+')'});
  }
  sites.sort((a,b)=>b.score-a.score);
  const scattered=[];
  for(const site of sites) {
    if(scattered.every(p=>Math.abs(p.x-site.x)>9 || Math.abs(p.y-site.y)>4)) scattered.push(site);
    if(scattered.length>=26) break;
  }
  return scattered;
}

function entry(image, size, doc) {
  const scene=seasonalPainting(image);
  if (!scene || !image.naturalWidth) return null;
  // Cache the current crop/scale in one weakly held entry per decoded background.
  // Quantization avoids rebuilding during repeated pinches or a one-pixel resize.
  const scale=Math.max(1,Math.min(3.2,Math.ceil(size/160)*.5));
  const old=byImage.get(image);
  if (old?.scale===scale) return old;
  const row=features(scene.region,scene.season,scene.time);
  if (!row) return null;
  const shape=outline(row[0]), lit=outline(row[1]);
  const record={...scene,scale, surface:shape && movingSurface(image,shape,scale,doc),
    light:lit && lightBuffer(image,lit,scale,doc,scene.region,scene.time),
    glints:shape && !['deepsea','mountain','desert'].includes(scene.region) ? reflectionPoints(image,shape,doc) : []};
  byImage.set(image,record);
  return record;
}

// Offsets in illustration coordinates. A crest travelling through a reflection has
// two timescales: sustained regional motion, modulated locally by a passing breeze.
export function sampleWaterOffset(region, depth, seconds, wind, weather, time, season) {
  const z = clamp(depth);
  const gust = Math.max(0, Math.min(1.6, wind));
  const envelope = .5 + .5 * Math.sin(seconds * .23 - z * 4);
  const breeze = (.36 + .64 * gust) * (.72 + .28 * envelope);
  if (region === 'deepsea') {
    const drift = seconds * .27 - z * 3.1;
    return {x:(.42 + .48*z)*Math.sin(drift), y:.24*Math.sin(drift*.72 + z)};
  }
  if (region === 'sea') {
    if (z === 0) return {x:0, y:0};
    const crest = seconds * .86 - z * 9.5;
    const swell = Math.sin(crest) + .23 * Math.sin(2*crest - .8);
    return {x:z*breeze*(.69*swell + .41*Math.sin(crest*.68+z*2.3)),
      y:z*(.52+breeze*.54)*swell};
  }
  if (region === 'river_lake') {
    const run = seconds*1.09 - 7.6*z;
    return {x:(.46+.77*z)*(Math.sin(run)+.28*breeze*Math.sin(1.52*run+1.1)),
      y:(.18+.33*z)*Math.sin(run-.44)};
  }
  const distant = region === 'desert' || region === 'mountain';
  const sheltered = region === 'countryside' || region === 'jungle';
  const quiet = (time === 'morning' ? .68 : 1) * (season === 'winter' ? .78 : 1);
  const reach = (distant ? .19 : sheltered ? .49 : .86) * (.22+.78*z)
    * quiet * breeze * (weather === 'rain' ? 1.16 : 1);
  const phase = seconds*(distant ? .35 : .58) - z*8.5;
  return {x:reach*(Math.sin(phase)+.27*Math.sin(.63*phase+z*2)),
    y:reach*.27*Math.sin(phase-.8)};
}

function refract(ctx, data, seconds, quality, weather, wind) {
  const {surface,region,time,season} = data;
  if (!surface) return;
  const {shape,out,mask,scale} = surface, stage = surface.ctx;
  const rows = Math.max(3, Math.min(quality >= 2 ? 16 : 36, Math.ceil(shape.height / 3.5)));
  const sample = depth => sampleWaterOffset(region,depth,seconds,wind,weather,time,season);
  let upper = sample(0);
  stage.globalCompositeOperation = 'source-over';
  // At maximum pinch the screen often contains only a small part of the
  // footprint. Refresh and composite just that part (plus its filter margin).
  const transform = ctx.getTransform();
  let x0=0, y0=0, x1=out.width, y1=out.height;
  if (transform.a>0 && transform.d>0 && transform.b===0 && transform.c===0) {
    x0=Math.max(0,Math.floor((-transform.e/transform.a-shape.left)*scale)-2);
    y0=Math.max(0,Math.floor((-transform.f/transform.d-shape.top)*scale)-2);
    x1=Math.min(x1,Math.ceil(((ctx.canvas.width-transform.e)/transform.a-shape.left)*scale)+2);
    y1=Math.min(y1,Math.ceil(((ctx.canvas.height-transform.f)/transform.d-shape.top)*scale)+2);
  }
  if (x0>=x1 || y0>=y1) return;
  const w=x1-x0, h=y1-y0;
  stage.save();stage.beginPath();stage.rect(x0,y0,w,h);stage.clip();
  stage.clearRect(x0,y0,w,h);
  // Interpolate each band to the next band's EXACT source boundary. A painted reed
  // reflection bends continuously instead of stepping at the boundary at high zoom.
  for (let i = 0; i < rows; i++) {
    const a = Math.round(i*out.height/rows), b = Math.round((i+1)*out.height/rows);
    const lower = sample((i+1)/rows);
    const sourceStart=shape.top+a/scale+upper.y, sourceEnd=shape.top+b/scale+lower.y;
    if (b > a && sourceEnd > sourceStart && b > y0 && a < y1) {
      const shear = (upper.x-lower.x)*scale/(b-a);
      stage.setTransform(1,0,shear,1,-upper.x*scale-shear*a,0);
      // A two-unit guard lets edge pixels sample across the crop. Canvas clips
      // out-of-image source coordinates proportionally at the illustration edge.
      stage.drawImage(surface.crop,0,(sourceStart-surface.top)*scale,surface.width*scale,
        (sourceEnd-sourceStart)*scale,(surface.left-shape.left)*scale,a,surface.width*scale,b-a);
    }
    upper = lower;
  }
  stage.setTransform(1,0,0,1,0,0);
  stage.globalCompositeOperation = 'destination-in';
  stage.drawImage(mask,x0,y0,w,h,x0,y0,w,h);
  stage.restore();
  ctx.drawImage(out,x0,y0,w,h,shape.left+x0/scale,shape.top+y0/scale,w/scale,h/scale);
}

function glints(ctx,data,seconds,weather,quality,wind,daylight) {
  if (!data.glints.length) return;
  const {shape}=data.surface;
  ctx.save();ctx.clip(shape.path);
  // A reflected shaft is broad in the distance. Nearby facets catch it briefly
  // as a wave passes, with the painted sun/moon path supplying its colour.
  const illumination=data.time==='night'?.62:.42+.58*clamp(daylight ?? 1);
  const opacity=ctx.globalAlpha*illumination*(weather==='rain'?.37:.88);
  for(let i=0;i<data.glints.length;i+=quality>=2?2:1) {
    const p=data.glints[i], z=(p.y-shape.top)/shape.height;
    const crest=data.region==='river_lake'?seconds*1.09-z*7.6:seconds*.86-z*9.5;
    const facet=seconds*(.39+.12*(i%4))+p.phase;
    const flash=Math.max(0,.56*Math.sin(facet)+.44*Math.sin(crest+p.x*.021))**2;
    if(flash<.04) continue;
    ctx.globalAlpha=opacity*flash*(.22+.12*z);
    ctx.fillStyle=p.color;
    ctx.beginPath();
    ctx.ellipse(p.x+(.18+.34*wind)*Math.sin(crest),p.y,(.38+.86*z)*(.65+.6*flash),.17+.19*z,0,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

function paintLight(ctx, data, seconds, weather, daylight) {
  const {light,region,time}=data;
  if (!light) return;
  const {shape,out}=light;
  const pulse=.55+.28*Math.sin(seconds*(region==='deepsea'?.36:.81))+.13*Math.sin(seconds*.47+2);
  const sun=daylight==null?(weather==='sunny'?1:.54):clamp(daylight);
  const day=time==='day'||time==='morning';
  const gain=region==='home'&&day?.08+.20*sun:region==='deepsea'?.23:.22;
  ctx.save(); ctx.globalAlpha*=gain*pulse; ctx.globalCompositeOperation='screen';
  ctx.drawImage(out,shape.left,shape.top,shape.width,shape.height);ctx.restore();
}

const dropPoints=new Map();
function paintedDrops(shape) {
  if(dropPoints.has(shape)) return dropPoints.get(shape);
  const mapped=coverage(shape,globalThis.document);
  const points=[];
  for (let i=0;i<720 && points.length<75;i++) {
    const x=shape.left+noise(i+2)*shape.width, y=shape.top+noise(i+762)*shape.height;
    if(covered(shape,mapped,x,y)) points.push([x,y]);
  }
  dropPoints.set(shape,points);
  return points;
}

export function paintSeasonalRainRings(ctx,rect,image,seconds,opacity=1,quality=3,amount=1,wind=1) {
  if(quality>=4 || opacity<=0 || amount<=0) return;
  const scene=seasonalPainting(image);
  // Preserve the game's sheltered climates and keep distant seas/lakes at landscape scale.
  if(!scene || !['sea','river_lake','jungle','countryside'].includes(scene.region)) return;
  const shape=outline(features(scene.region,scene.season,scene.time)?.[0]);
  if(!shape) return;
  const points=paintedDrops(shape), budget=[53,39,27,14][Math.min(3,quality)];
  ctx.save();
  ctx.translate(rect.left,rect.top);ctx.scale(rect.width/320,rect.height/480);
  ctx.clip(shape.path);
  ctx.strokeStyle=scene.time==='evening'?'#ffe4c0':scene.time==='night'?'#b0cbec':'#e6f7ff';
  for(let i=0;i<Math.min(budget,points.length);i++) {
    const clock=seconds*(.48+.28*noise(2*i+67))+noise(i+337);
    const life=fraction(clock);
    const density=clamp((amount-noise(i+945)*1.45)*5);
    if(life>.46 || !density) continue;
    // Each impact chooses another prevalidated water pixel between lifetimes.
    const site=Math.floor(noise(i*19 + Math.floor(clock)*31 + 413)*points.length);
    const t=life/.46, [x,y]=points[site], z=(y-shape.top)/shape.height;
    const downstream=scene.region==='river_lake'?.86:.22*wind;
    const radius=(.5+2.35*t)*(.53+1.05*z);
    ctx.globalAlpha=opacity*density*(1-t)*Math.min(1,t*9)*(.32+.17*z);
    ctx.lineWidth=.34+.16*z;
    ctx.beginPath();ctx.ellipse(x+t*downstream,y+(scene.region==='river_lake'?.20*t:0),radius,.21+radius*.26,0,.21,Math.PI*2-.40);ctx.stroke();
  }
  ctx.restore();
}

export function paintSeasonalWaterLight(ctx,rect,image,seconds,env,opacity,quality,doc,daylight,rainAmount=1,wind=1) {
  if(opacity<=0 || quality>=4) return;
  if(quality<3) {
    const size=rect.width*Math.abs(ctx.getTransform?.().a || 1);
    const data=entry(image,size,doc || globalThis.document);
    if(!data) return;
    ctx.save();ctx.translate(rect.left,rect.top);ctx.scale(rect.width/320,rect.height/480);
    ctx.globalAlpha=opacity*(data.region==='deepsea'?.72:.87);
    refract(ctx,data,seconds,quality,env.weather,wind);
    glints(ctx,data,seconds,env.weather,quality,wind,daylight);
    ctx.globalAlpha=opacity;
    paintLight(ctx,data,seconds,env.weather,daylight);ctx.restore();
  }
  if(env.weather==='rain') paintSeasonalRainRings(ctx,rect,image,seconds,opacity,quality,rainAmount,wind);
}
