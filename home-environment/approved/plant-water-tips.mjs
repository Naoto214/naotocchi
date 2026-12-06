// The B2 leaf-tip renderer from #592. Leaves are lifted off an inpainted
// plate, deformed on a 5 × 5 soft mesh, and returned in their original pigment.
import {FOLIAGE_B2, daylightOf, b2Air, boughWind, leafShift} from '../living/final.mjs';
import {SOFT_NODES, rimWindow, separateFoliageSoft} from '../living/foliage.mjs?v=1c61ce45816e';
import {foliageBoxes, foliageScenes} from '../living/foliage-placements.mjs';
import {prepareMattedSpot} from './plant-water-mattes.mjs?v=04fa28a380aa';

const seasonal = new WeakMap();
let scratch = null;

function location(region,box,index) {
  const [left,top,w,h,hanging] = box, unit=1000/1024;
  const x=(left+w/2)*unit,y=(top+h/2)*unit,rx=w/2*unit,ry=h/2*unit;
  const original=FOLIAGE_B2[region];
  const match=original?.findIndex(spot=>Math.abs(spot[0]-x)<2 && Math.abs(spot[1]-y)<2) ?? -1;
  if (match>=0) return {spot:original[match],phase:match};
  return {spot:[x,y,rx,ry,y>900 || y<300 ? .94 : .55,x,hanging ? y-ry : y+ry],phase:index};
}

function seasonalParts(image,scene,doc) {
  const key=scene.season+'/'+scene.region+'-'+scene.time;
  const indices=foliageScenes[key];
  if (!indices?.length) return null;
  let entry=seasonal.get(image);
  if (!entry || entry.retryAt && Date.now()>=entry.retryAt) {
    const Picture=doc.defaultView?.Image || globalThis.Image;
    const atlas=new Picture();
    entry={atlas,locations:indices.map((n,i)=>location(scene.region,foliageBoxes[n],i)),parts:[],ready:false};
    seasonal.set(image,entry);
    atlas.onload=()=>{entry.ready=true;};
    atlas.onerror=()=>{entry.retryAt=Date.now()+10000;};
    atlas.decoding='async';
    atlas.src=new URL('../../assets/environment-masks/foliage/'+key+'.png',import.meta.url).href;
  }
  if (!entry.ready) return null;
  const began=performance.now();
  while (entry.parts.length<indices.length) {
    const i=entry.parts.length;
    entry.parts.push(prepareMattedSpot(image,foliageBoxes[indices[i]],entry.atlas,i,doc));
    if (performance.now()-began>5) break;
  }
  return entry;
}

const originalLocations=new Map();
function originalParts(image,scene,doc,daySource) {
  const {region,time}=scene, spots=FOLIAGE_B2[region];
  if (!spots) return null;
  const reference=daylightOf(region,image,doc,daySource);
  if (!reference) return null;
  if (!originalLocations.has(region)) originalLocations.set(region,spots.map((spot,phase)=>({spot,phase})));
  return {locations:originalLocations.get(region),parts:separateFoliageSoft(image,spots,time,doc,5,false,reference,
    region==='desert' || region==='mountain' ? 'dry' : 'day')};
}

// B2 uses additive, premultiplied tiles. Nodes outside its elliptical rim
// always have exactly zero displacement. Compose those at their integer
// source positions once; the inner nodes still sample the original wave.
const compositions = new WeakMap();
function composition(part, spot, doc) {
  let saved = compositions.get(part);
  if (saved) return saved;
  const fixed = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(part.width, part.height) : doc.createElement('canvas');
  fixed.width = part.width;
  fixed.height = part.height;
  const ctx = fixed.getContext('2d');
  ctx.globalCompositeOperation = 'lighter';
  const moving = [];
  const [cx, cy, rx, ry] = spot;
  for (let b=0;b<SOFT_NODES;b++) for (let a=0;a<SOFT_NODES;a++) {
    const tile=part.tiles[b*SOFT_NODES+a];
    if (!tile) continue;
    const x=cx-rx+2*rx*a/(SOFT_NODES-1), y=cy-ry+2*ry*b/(SOFT_NODES-1);
    if (rimWindow((x-cx)/rx,(y-cy)/ry) === 0) ctx.drawImage(tile.canvas,tile.x,tile.y);
    else moving.push({tile,x,y});
  }
  saved = {fixed,moving};
  compositions.set(part,saved);
  return saved;
}

export function paintPlantTips(ctx,image,scene,seconds,doc,boost=0,daySource=null,level=1,under=null) {
  if (!image || !scene || level<=0 || scene.region==='snow') return;
  // The green summer paintings retain the original B2 placements and daylight
  // mask. Use the painting-specific mattes for blossom, autumn colour, shoreline
  // plants and winter's sparse surviving needles. Bare snow has no leaf matte.
  const original=!scene.season || scene.season==='summer' && !!FOLIAGE_B2[scene.region];
  const prepared=original ? originalParts(image,scene,doc,daySource) : seasonalParts(image,scene,doc);
  if (!prepared) return;
  const scale=(image.naturalWidth || image.width)/1000, scaleY=(image.naturalHeight || image.height)/1500;
  const strength={bend:0,quick:true,flutter:1.8*b2Air(scene.region,scene.time)*level};
  const margin=16;
  for (let i=0;i<prepared.parts.length;i++) {
    const part=prepared.parts[i];
    if (!part || (original && part.cover<.05)) continue;
    const {spot,phase}=prepared.locations[i], [cx,cy,rx,ry]=spot;
    const wind=boughWind(scene.region,phase,spot,seconds,boost);
    wind.stir=.35+(wind.stir-.35)*Math.min(1.5,level);
    if (i < 3) globalThis.homeSoundSignals?.plant(scene.region,seconds,wind.stir,cx/1000);
    if (i >= 3) globalThis.homeSoundSignals?.bough?.(scene.region,seconds,wind.stir);
    const w=part.width+2*margin,h=part.height+2*margin;
    if (!scratch) scratch=typeof OffscreenCanvas==='function' ? new OffscreenCanvas(w,h) : doc.createElement('canvas');
    if (scratch.width<w) scratch.width=w;
    if (scratch.height<h) scratch.height=h;
    const sc=scratch.getContext('2d');
    sc.globalCompositeOperation='source-over';
    // At fractional zoom the window can sample stale texels just beyond a leaf crop.
    const home = scene.region === 'home';
    sc.clearRect(0,0,home ? scratch.width : w,home ? scratch.height : h);
    sc.globalCompositeOperation='lighter';
    const {fixed,moving}=composition(part,spot,doc);
    sc.drawImage(fixed,margin,margin);
    for (const {tile,x,y} of moving) {
      const shift=leafShift(spot,wind,seconds,phase,x,y,strength);
      sc.drawImage(tile.canvas,margin+tile.x+shift.dx*scale,margin+tile.y+shift.dy*scaleY);
    }
    ctx.drawImage(part.plate,cx-rx,cy-ry,2*rx,2*ry);
    under?.(cx-rx,cy-ry,2*rx,2*ry);
    ctx.drawImage(scratch,0,0,w,h,cx-rx-margin/scale,cy-ry-margin/scaleY,w/scale,h/scaleY);
  }
}
