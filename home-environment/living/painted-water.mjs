// The source picture supplies the water texture, caustics and colour of every light.
// Geometry is expressed on a 320 × 480 copy of the same seasonal illustration.
import {PAINTED_FEATURES} from './painted-features.mjs';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const HOURS = ['morning', 'day', 'evening', 'night'];
const byImage = new WeakMap();
const byOutline = new Map();
const homePanes = new Map();
const clamp = value => Math.max(0, Math.min(1, value));
const fraction = value => value - Math.floor(value);
const noise = value => fraction(Math.sin(value * 78.233 + 13.7) * 43758.5453);

export function seasonalPainting(image) {
  const url = image?.currentSrc || image?.src || '';
  const match = url.match(/\/(?:home-seasons|seasons-v1)\/(spring|summer|autumn|winter)\/([a-z_]+)-(morning|day|evening|night)\.webp(?:[?#].*)?$/);
  return match && {season:match[1], region:match[2], time:match[3]};
}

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

// Opening inside the woodwork. The small notch above the table protects the vase.
// Tracing the path on the caller's context also works in low-cost precipitation mode.
export function traceHomeWindow(ctx, rect, season, time) {
  const encoded = features('home', season, time)?.[2] || features('home','summer','day')[2];
  if (!homePanes.has(encoded)) homePanes.set(encoded,encoded.slice(1,-1).split(' ').map(point=>point.split(',').map(Number)));
  const vertices = homePanes.get(encoded);
  for (let i = 0; i < vertices.length; i++) {
    const [x,y] = vertices[i];
    ctx[i ? 'lineTo' : 'moveTo'](rect.left + rect.width * x / 320, rect.top + rect.height * y / 480);
  }
  ctx.closePath();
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
  const record={...scene,scale, surface:shape && surfaceBuffer(shape,scale,doc),
    light:lit && lightBuffer(image,lit,scale,doc,scene.region,scene.time),
    glints:shape && !['deepsea','mountain','desert'].includes(scene.region) ? reflectionPoints(image,shape,doc) : []};
  byImage.set(image,record);
  return record;
}

function refract(ctx, image, data, seconds, quality, weather) {
  const {surface,region}=data;
  if (!surface) return;
  const {shape,out,mask,scale}=surface, stage=surface.ctx;
  const river=region==='river_lake', sea=region==='sea', shafts=region==='deepsea';
  const rough=weather==='rain'?1.17:1;
  const distance=region==='mountain'||region==='desert';
  const reach=distance?.32:river?1.6:sea?1.35:shafts?1.25:.80;
  const speed=river?1.2:sea?.86:shafts?.30:.53;
  const rows=Math.max(3,Math.min(quality>=2?16:36,Math.ceil(shape.height/3.5)));
  const srcX=image.naturalWidth/320, srcY=image.naturalHeight/480;
  stage.globalCompositeOperation='source-over';
  stage.clearRect(0,0,out.width,out.height);
  // Adjacent strips meet at exactly the same destination pixel. We look along the
  // stream in a river and shoreward in the surf; alpine lakes hardly ripple.
  for (let i=0;i<rows;i++) {
    const a=Math.round(i*out.height/rows), b=Math.round((i+1)*out.height/rows), z=(i+.5)/rows;
    const y=shape.top+a/scale;
    const phase=seconds*speed-(sea?z*11:river?z*5:z*7);
    const near=sea?.33+.67*z:river?.54+.46*z:1;
    const dx=rough*reach*near*(Math.sin(phase)+.30*Math.sin(seconds*speed*.69+z*12));
    const shore=sea && y>273;
    const dy=shore?1.15*Math.sin(seconds*.83-z):river?.25*dx:sea?.39*dx:.14*dx;
    const x=Math.max(0,shape.left+dx), sy=Math.max(0,y+dy);
    const sw=Math.min(image.naturalWidth-x*srcX,shape.width*srcX);
    stage.drawImage(image,x*srcX,sy*srcY,sw,(b-a)*srcY/scale,0,a,out.width,b-a);
  }
  stage.globalCompositeOperation='destination-in';
  stage.drawImage(mask,0,0);
  ctx.drawImage(out,shape.left,shape.top,shape.width,shape.height);
}

function glints(ctx,data,seconds,weather,quality) {
  if (!data.glints.length) return;
  const {shape}=data.surface;
  ctx.save();ctx.clip(shape.path);
  const opacity=ctx.globalAlpha*(weather==='rain'?.37:.88);
  for(let i=0;i<data.glints.length;i+=quality>=2?2:1) {
    const p=data.glints[i], phase=seconds*(.61+.16*(i%4))+p.phase;
    const flash=Math.max(0,Math.sin(phase))**3;
    if(flash<.04) continue;
    const z=(p.y-shape.top)/shape.height;
    ctx.globalAlpha=opacity*flash*(.22+.12*z);
    ctx.fillStyle=p.color;
    ctx.beginPath();
    ctx.ellipse(p.x+.56*Math.sin(phase*.8),p.y,(.38+.86*z)*(.65+.6*flash),.17+.19*z,0,0,Math.PI*2);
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

export function paintSeasonalRainRings(ctx,rect,image,seconds,opacity=1,quality=3,amount=1) {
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
    const life=fraction(seconds*(.48+.28*noise(2*i+67))+noise(i+337));
    const density=clamp((amount-noise(i+945)*1.45)*5);
    if(life>.46 || !density) continue;
    const t=life/.46, [x,y]=points[i], z=(y-shape.top)/shape.height;
    const radius=(.5+2.35*t)*(.53+1.05*z);
    ctx.globalAlpha=opacity*density*(1-t)*Math.min(1,t*9)*(.32+.17*z);
    ctx.lineWidth=.34+.16*z;
    ctx.beginPath();ctx.ellipse(x,y,radius,.21+radius*.26,0,.21,Math.PI*2-.40);ctx.stroke();
  }
  ctx.restore();
}

export function paintSeasonalWaterLight(ctx,rect,image,seconds,env,opacity,quality,doc,daylight,rainAmount=1) {
  if(opacity<=0 || quality>=4) return;
  if(quality<3) {
    const size=rect.width*Math.abs(ctx.getTransform?.().a || 1);
    const data=entry(image,size,doc || globalThis.document);
    if(!data) return;
    ctx.save();ctx.translate(rect.left,rect.top);ctx.scale(rect.width/320,rect.height/480);
    ctx.globalAlpha=opacity*(data.region==='deepsea'?.72:.87);
    refract(ctx,image,data,seconds,quality,env.weather);
    glints(ctx,data,seconds,env.weather,quality);
    ctx.globalAlpha=opacity;
    paintLight(ctx,data,seconds,env.weather,daylight);ctx.restore();
  }
  if(env.weather==='rain') paintSeasonalRainRings(ctx,rect,image,seconds,opacity,quality,rainAmount);
}
