import {cloudTone, cloudVeil as legacyVeil, skyFound, SKY, paintClouds as paintLegacy, cloudsUnder as legacyUnder} from '../living/clouds.mjs';
import {SKY_W as W, SKY_H as H} from '../living/skyline.mjs';
import {shadowStrength} from '../v14/atmosphere.mjs';
import {cloudHeightTile} from './cloud-volume.mjs';
import {SKY_LIGHT} from './sky-light.mjs';

const clamp = n => Math.max(0,Math.min(1,n));
const mix = (a,b,w) => a+(b-a)*w;

function sampleVolume(tile,u,v) {
  const fx=(u-Math.floor(u))*128, fy=(v-Math.floor(v))*128;
  const x=Math.floor(fx), y=Math.floor(fy), x1=(x+1)&127, y1=(y+1)&127;
  return mix(mix(tile[y*128+x],tile[y*128+x1],fx-x),
    mix(tile[y1*128+x],tile[y1*128+x1],fx-x),fy-y)/255;
}
function smooth(x) {const t=clamp(x);return t*t*(3-2*t);}

// One frame description is reused by the sky raster, star occlusion, and the
// shadow mapped onto the ground. Saturation affects opacity, not surface height.
let previousField;
export function cloudField(seconds,cover,look={}) {
  if (previousField?.look===look && previousField.seconds===seconds && previousField.cover===cover) return previousField;
  const tile=cloudHeightTile(), travel=look?.travel??seconds, size=look?.size||1;
  const threshold=.78-.62*cover-.4*smooth((cover-.75)/.25), width=.2+.1*cover;
  const banks=[[1.9,.0022,.37],[1.05,.0052,.81]].map(([scale,speed,seed],l)=>({
    scale:scale/size, wind:travel*speed, seed, ox:look?.shift?.[2*l]||0, oy:look?.shift?.[2*l+1]||0
  }));
  function height(u,d,l) {
    const {scale,wind,seed,ox,oy}=banks[l], sy=d*scale*(1+1.3*d*d);
    const large=sampleVolume(tile,u*scale*2+wind+seed+ox,sy*.8+seed*3+oy);
    const fine=sampleVolume(tile,u*scale*3.1-wind*.6+seed*7+oy,sy*1.3+seconds*.0011+ox);
    return .82*large+.18*fine;
  }
  const opacity = height=>smooth((height-threshold)/width);
  return previousField={look,seconds,cover,height,opacity};
}
function materialOpacity(sky,cover,look) {
  return mix((.58+.42*(look?.thick??1))*(sky.soft||1),1,clamp((cover-.8)/.2));
}
function compositeOpacity(field,u,d,dense,time) {
  const lower=.94*dense*field.opacity(field.height(u,d,1));
  const upper=.64*dense*field.opacity(field.height(u,d,0));
  return (lower+(1-lower)*upper)*(time==='night'?.9:1);
}
export function cloudVeil(region,x,y,seconds,cover,look,time,quality=0,seasonal=true) {
  if (!seasonal || quality>=2) return legacyVeil(region,x,y,seconds,cover,look);
  const sky=SKY[region];
  if (!sky || cover<=.02) return 0;
  const [left,right]=sky.box||[0,1], top=sky.from||0;
  const displayed=raster?.region===region && raster.frameTime===seconds && raster.frameLook===look;
  const field=displayed ? raster.field : cloudField(seconds,cover,look);
  return compositeOpacity(field,(x/1000-left)/(right-left),
    clamp((y/1500-top)/(sky.to-top)),displayed ? raster.dense : materialOpacity(sky,cover,look),time);
}

let projected;
export function paintCloudRelief(ctx,scene,sky,seconds,look,quality,doc) {
  if (quality>1 || !look || !scene.season || !sky?.ground) return;
  const strength=shadowStrength(scene.region,scene.time,look.cover);
  if (strength<.002) return;
  const W=32,H=20;
  if (!projected) {
    const c=canvas(doc,W,H),ink=c.getContext('2d');
    projected={c,ink,image:ink.createImageData(W,H)};
  }
  const displayed=raster?.opening===sky && raster.frameTime===seconds && raster.frameLook===look;
  const field=displayed ? raster.field : cloudField(seconds,look.cover,look);
  if (projected.sky!==sky || projected.field!==field) {
    const dense=displayed ? raster.dense : materialOpacity(SKY[scene.region],look.cover,look);
    const rgba=projected.image.data;
    for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
      const near=Math.sqrt((y+.5)/H), u=((x+.5)/W-.5)*(1.04-.53*near)+.55, d=.75-.49*near;
      const a=compositeOpacity(field,u,d,dense,scene.time);
      const i=(y*W+x)*4;rgba[i]=38;rgba[i+1]=53;rgba[i+2]=86;
      rgba[i+3]=Math.round(255*a*(.42+.58*near));
    }
    projected.ink.putImageData(projected.image,0,0);
    Object.assign(projected,{sky,field});
  }
  ctx.save();ctx.clip(sky.ground,'evenodd');ctx.globalAlpha*=strength;
  ctx.globalCompositeOperation='multiply';ctx.imageSmoothingEnabled=true;
  ctx.drawImage(projected.c,0,0,1000,1500);ctx.restore();
}
export function cloudPalette(src, time, brightness) {
  const key = src?.match(/(?:^|\/)((?:spring|summer|autumn|winter)\/[a-z_]+-(?:morning|day|evening|night))\.webp(?:[?#].*)?$/)?.[1];
  const painting = SKY_LIGHT[key], [lit,shade] = cloudTone(time,brightness);
  if (!painting) return {lit,shade,incident:lit,source:.5};
  const low = time === 'morning' || time === 'evening';
  return {
    source:painting[0]/255,
    incident:painting.slice(1,4),
    lit:lit.map((v,c)=>mix(v,painting[c+1],low ? .53 : time === 'night' ? .23 : .15)),
    shade:shade.map((v,c)=>mix(v,painting[c+4],low ? .51 : .34))
  };
}

// Store the low and high banks separately. Neighbouring texels supply surface
// normals; the painted sky supplies both the direction and colour of illumination.
let raster, placed;
function canvas(doc,w,h) {
  const c = doc.createElement('canvas'); c.width = w; c.height = h; return c;
}
function workspace(doc,rows) {
  if (raster && raster.rows >= rows) return raster;
  const c = canvas(doc,W,rows), ink = c.getContext('2d');
  return raster = {c,ink,rows,image:ink.createImageData(W,rows),
    heights:new Float32Array(2*W*rows),alpha:new Float32Array(2*W*rows)};
}

const windows = new WeakMap();
function samplesFor(opening,x0,x1,y0,rows) {
  let samples=windows.get(opening);
  if (samples) return samples;
  const required=new Uint8Array(rows*W), exposed=[];
  for(let y=y0;y<rows;y++) for(let x=x0;x<x1;x++) {
    const idx=y*W+x;
    if (!opening.mask[idx]) continue;
    exposed.push(idx);
    required[idx]=1;
    required[Math.min(rows-1,y+3)*W+x]=1;
    for (const rise of [1,3]) {
      const up=Math.max(y0,y-rise)*W;
      required[up+Math.max(x0,x-3)]=1;
      required[up+Math.min(x1-1,x+3)]=1;
    }
  }
  const active=[];
  for(let i=0;i<required.length;i++) if(required[i]) active.push(i);
  samples={active:Uint16Array.from(active),exposed:Uint16Array.from(exposed)};
  windows.set(opening,samples);return samples;
}

export function paintClouds(ctx, painting, region, time, seconds, cover, doc, look, quality=0) {
  placed = null;
  if (!painting || cover <= .02 || !SKY[region]) return;
  const opening = skyFound(painting,region,doc);
  if (quality>=2 || !opening?.ground) {
    paintLegacy(ctx,painting,region,time,seconds,cover,doc,look);
    placed = legacyUnder; return;
  }
  const sky=SKY[region], top=sky.from||0, bottom=sky.to, rows=Math.min(H,Math.ceil(bottom*H)+1);
  const [left,right]=sky.box||[0,1], y0=Math.floor(top*H);
  const x0=Math.max(0,Math.floor(left*W)), x1=Math.min(W,Math.ceil(right*W));
  const buf=workspace(doc,rows), bright=look?.bright??1, thick=look?.thick??1;
  const draw = target => target.drawImage(buf.c,x0,y0,x1-x0,rows-y0,x0*1000/W,y0*1500/H,(x1-x0)*1000/W,(rows-y0)*1500/H);
  placed = (target,x,y,w,h) => {
    target.save(); target.beginPath(); target.rect(x,y,w,h); target.clip(); draw(target); target.restore();
  };
  const travel = look?.travel ?? seconds;
  Object.assign(buf,{opening,region,frameTime:seconds,frameLook:look});
  if (buf.painting===painting && Math.abs(seconds-buf.at)<.25 && Math.abs(buf.travel-travel)<.5 &&
      Math.abs(cover-buf.cover)<.015 && Math.abs(bright-buf.bright)<.02 && Math.abs(thick-buf.thick)<.03) {
    draw(ctx); return;
  }
  Object.assign(buf,{painting,at:seconds,cover,travel,bright,thick});
  const {source,lit,shade,incident:sourceColor} = cloudPalette(painting.currentSrc||painting.src,time,bright);
  const nights = time==='night', low = time==='morning' || time==='evening';
  const data=buf.image.data, pitch=buf.rows*W;
  data.fill(0,4*y0*W,4*rows*W);
  const ink = buf.heights, alpha = buf.alpha;
  const field=cloudField(seconds,cover,look);
  const samples=samplesFor(opening,x0,x1,y0,rows);
  for (const idx of samples.active) {
    const y=Math.floor(idx/W), x=idx-y*W;
    const d=clamp((y/H-top)/(bottom-top)), u=(x/W-left)/(right-left);
    for (let layer=0;layer<2;layer++) {
      const k=idx+layer*pitch, n=field.height(u,d,layer);
      alpha[k]=field.opacity(n);ink[k]=n;
    }
  }
  const dense=materialOpacity(sky,cover,look);
  Object.assign(buf,{field,dense});
  for (const idx of samples.exposed) {
      const y=Math.floor(idx/W), x=idx-y*W, mask=opening.mask[idx];
      const d=clamp((y/H-top)/(bottom-top));
      const ux=(x/W-left)/(right-left), side=clamp(.5+(source-ux)*2)*2-1;
      let opacity=0,illuminated=0;
      for (let layer=1;layer>=0;layer--) {
        const k=idx+layer*pitch, f=alpha[k];
        if (f<.007) continue;
        const h=ink[k], dx=side<0 ? Math.max(x0,x-3)-x : Math.min(x1-1,x+3)-x;
        const dy=(Math.max(y0,y-(low ? 1 : 3))-y)*W;
        const incident=ink[k+dx+dy], base=ink[k+(Math.min(rows-1,y+3)-y)*W];
        const flank=(h-incident)*Math.abs(side);
        const topLight=(base-h)*.66;
        const rim=(1-f)*f*2*(1-Math.min(1,Math.abs(ux-source)))*bright;
        const light=clamp(.49 + 2.25*flank + 3.3*topLight + rim*(low?.56:.30) + (1-d)*.08 + .44*(h-.52)*(bright-.4) + (layer===0?.04:0));
        const a=f*(layer===0?.64:.94)*dense*(1-opacity);
        illuminated+=a*light; opacity+=a;
      }
      if (opacity<=.004) continue;
      const illumination=illuminated/opacity, at=4*idx;
      // At low sun the horizon-facing billows catch the concentrated colour of
      // the painted opening. Banks overhead retain diffuse sky colour.
      const beam=low ? .53*bright*d*d*(1-.84*Math.min(1,Math.abs(ux-source)*1.8)) : 0;
      for (let ch=0;ch<3;ch++) {
        const pigment=mix(shade[ch],lit[ch],illumination);
        data[at+ch]=mix(pigment,sourceColor[ch],beam*(.35+.65*illumination));
      }
      data[at+3]=opacity*mask*(nights?.9:1);
  }
  buf.ink.putImageData(buf.image,0,0,0,y0,W,rows-y0);
  draw(ctx);
}

export function cloudsUnder(ctx,x,y,w,h) {
  placed?.(ctx,x,y,w,h);
}
