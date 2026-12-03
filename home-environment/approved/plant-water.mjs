// The E3 painters and final current/glitter are the versions used by Claude's #592.
// Only the water footprint and the breaking edge change with the seasonal print.
import {FINAL_EFFECTS} from '../living/final.mjs';
import {drawSeaE} from './sea-e.mjs?v=9cb75e9dd794';
import {drawRiverHomeCountry} from '../living/river-home-country.mjs';
import {drawSnowCityLake} from '../living/snow-city-lake.mjs';
import {riverFlow, waterGlints} from '../living/maximum.mjs';
import {PAINTED_FEATURES} from '../living/painted-features.mjs';
export {paintPlantTips} from './plant-water-tips.mjs?v=6d9611faef11';

const painters = {sea:drawSeaE, river_lake:drawRiverHomeCountry, memory_lake:drawSnowCityLake};
const seasons = ['spring', 'summer', 'autumn', 'winter'];
const hours = ['morning', 'day', 'evening', 'night'];
const noFall = Object.freeze({count:0, size:1, speed:1, wind:1});
const masks = new Map();

// The sea footprint includes a separate narrow foam band. Its upper edge runs
// left to right and its lower edge returns right to left at the same x values.
function registerCoast(encoded,path) {
  const foam=encoded.split('M').at(-1);
  const points=foam.match(/\d+,\d+/g).map(pair=>pair.split(',').map(Number));
  const edge=points.slice(0,points.length/2).map(([x,y],i)=>
    [x/320,(y+points[points.length-1-i][1])/(2*480)]);
  function shoreAt(x) {
    const next=edge.findIndex(point=>point[0]>=x);
    if(next<0)return edge.at(-1)[1];
    if(!next)return edge[0][1];
    const [leftX,leftY]=edge[next-1], [rightX,rightY]=edge[next];
    return leftY+(rightY-leftY)*(x-leftX)/(rightX-leftX);
  }
  const artPath=new Path2D();
  artPath.addPath(path,{a:1000/320,d:1500/480});
  return {path:artPath,shoreAt,textures:new WeakMap()};
}

function waterMask(scene) {
  if (!scene.season) return null;
  const row = seasons.indexOf(scene.season)*4 + hours.indexOf(scene.time);
  const encoded = PAINTED_FEATURES[scene.region]?.[row]?.[0];
  if (!encoded) return null;
  if (!masks.has(encoded)) {
    const path=new Path2D(encoded);
    masks.set(encoded,{path,coast:scene.region==='sea' ? registerCoast(encoded,path) : null});
  }
  return masks.get(encoded);
}

function artwork(ctx, rect) {
  ctx.translate(rect.left,rect.top);
  ctx.scale(rect.width/1000,rect.height/1500);
  ctx.beginPath();
  ctx.rect(0,0,1000,1500);
  ctx.clip();
}

function clipFeature(ctx, path) {
  ctx.scale(1000/320,1500/480);
  ctx.clip(path);
  ctx.scale(320/1000,480/1500);
}

function highlights(ctx, scene, seconds, env, opacity) {
  if (scene.region === 'river_lake') riverFlow(ctx,scene.time,env.weather,seconds,{gain:.5*opacity,every:2});
  waterGlints(ctx,scene.region,scene.time,env.weather,seconds,{gain:.55*opacity,size:.7});
}

export function paintWaterHighlights(ctx,rect,image,scene,seconds,env,opacity=1) {
  if (!image || !scene || opacity <= 0) return;
  const mask = waterMask(scene);
  if (scene.season && !mask) return;
  ctx.save();
  artwork(ctx,rect);
  if (mask) clipFeature(ctx,mask.path);
  highlights(ctx,scene,seconds,env,opacity);
  ctx.restore();
}

export function paintRegionalLayer(ctx,rect,image,scene,seconds,env,opacity=1,reduced=false) {
  const paint = painters[scene?.region];
  if (!paint || !image || opacity <= 0) return;
  const mask = waterMask(scene);
  const state = {...scene, variant:'E3', image, width:1000, height:1500, seconds, reduced,
    opacity, strength:1, season:scene.season || env.season, weather:env.weather,
    effects:FINAL_EFFECTS[scene.region], fallPlus:true, fall:noFall};
  ctx.save();
  artwork(ctx,rect);
  if (mask?.coast) {
    // E3 owns the moving water and the light above it. Its explicit coast
    // registration clips only the water pass. The falling layer owns rain.
    state.coast=mask.coast;
    state.effects={...state.effects,particles:false};
  } else if (mask) {
    clipFeature(ctx,mask.path);
  }
  if (!scene.season || mask) {
    paint(ctx,state);
    if (!reduced) {
      if (mask?.coast) clipFeature(ctx,mask.path);
      highlights(ctx,scene,seconds,env,opacity);
    }
  }
  ctx.restore();
}
