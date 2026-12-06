// Claude's final E3 passes use the full painting as their coordinate system.
// The seasonal pictures replace the old sky clearing and plant recolouring.
import {drawForestE} from '../living/forest-e.mjs';
import {drawRiverHomeCountry} from '../living/river-home-country.mjs';
import {drawSnowCityLake} from '../living/snow-city-lake.mjs';
import {drawMountainJungleDesert} from '../living/mountain-jungle-desert.mjs';
import {drawDeepseaStars} from '../living/deepsea-stars.mjs';
import {FINAL_EFFECTS, paintSway, paintFoliage} from '../living/final.mjs';
import {seasonalPainting} from '../living/painted-water.mjs';
import {paintDuneSand} from '../v14/dune-sand.mjs';
import {paintRegionalAccent} from '../v15/regional-accents.mjs';
import {paintApprovedSky, paintApprovedLights} from './air-light.mjs?v=bbe7353a9f7c';
import {paintRegionalLayer, paintPlantTips, paintWaterHighlights} from './plant-water.mjs?v=b2cef0df2152';

const painters = {
  forest:drawForestE, home:drawRiverHomeCountry, countryside:drawRiverHomeCountry,
  city:drawSnowCityLake, snow:drawSnowCityLake, mountain:drawMountainJungleDesert,
  jungle:drawMountainJungleDesert, desert:drawMountainJungleDesert,
  deepsea:drawDeepseaStars, star_stop:drawDeepseaStars
};
const waterRegions = new Set(['sea','river_lake','memory_lake']);
const noFall = Object.freeze({count:0, size:1, speed:1, wind:1});

function picture(image) {
  const seasonal = seasonalPainting(image);
  if (seasonal) return seasonal;
  const match = image?.src?.match(/\/([a-z_]+)-(morning|day|evening|night)\.webp(?:[?#].*)?$/);
  return match && {region:match[1], time:match[2]};
}

function paintPicture(ctx, rect, image, scene, opacity, seconds, env, reduced, options) {
  if (!scene || opacity <= 0) return;
  if (waterRegions.has(scene.region)) {
    paintRegionalLayer(ctx,rect,image,scene,seconds,env,opacity,reduced);
  } else {
    const paint = painters[scene.region];
    if (!paint) return;
    ctx.save();
    ctx.translate(rect.left,rect.top);
    paint(ctx,{...scene,image,variant:'E3',width:rect.width,height:rect.height,seconds,reduced,opacity,
      effects:FINAL_EFFECTS[scene.region],strength:1,season:scene.season || env.season,
      weather:env.weather,fallPlus:true,fall:noFall});
    ctx.restore();
    if (!reduced && scene.region === 'jungle') paintWaterHighlights(ctx,rect,image,scene,seconds,env,opacity);
  }
  if (reduced || !scene.season) return;
  // The sea lace and river arcs in #611 painted a second surface in exactly
  // the same place as E3's swash and current. Their single owner is now E3.
  if (scene.region === 'sea' || scene.region === 'river_lake') return;
  // E3 already supplies these dust motes in the sunlit room.
  if (scene.region === 'home' && env.weather === 'sunny' && scene.time !== 'night') return;
  ctx.save();
  ctx.translate(rect.left,rect.top);
  ctx.scale(rect.width/320,rect.height/480);
  ctx.globalAlpha *= opacity;
  paintRegionalAccent(ctx,image,scene,seconds,env.weather,options.level,options.quality,options.sky?.light,options.document);
  ctx.restore();
}

export function paintLiving(ctx,rect,fade,seconds,env,reduced,options) {
  const current = picture(fade.image);
  const previous = picture(fade.previous);
  if (!current && !previous) return;
  ctx.save();
  try {
    ctx.beginPath();
    ctx.rect(rect.left,rect.top,rect.width,rect.height);
    ctx.clip();
    if (fade.previous) paintPicture(ctx,rect,fade.previous,previous,1-fade.alpha,seconds,env,reduced,options);
    paintPicture(ctx,rect,fade.image,current,fade.alpha,seconds,env,reduced,options);
    if (reduced) return;
    const shown = fade.previous && fade.alpha < .5 ? fade.previous : fade.image;
    const scene = shown === fade.previous ? previous : current;
    if (!scene) return;
    const other = fade.previous && fade.alpha < 1 ? (fade.previous === shown ? fade.image : fade.previous) : null;
    const {document:doc, treeSway, level, wind, sky:look, layers} = options;
    ctx.translate(rect.left,rect.top);
    ctx.scale(rect.width/1000,rect.height/1500);
    const sky = paintApprovedSky(ctx,shown,other,scene,seconds,look,options.clouds,doc);
    if (scene.region === 'desert' && !other) {
      // The additional gust lifts grains from the lower, near slopes.
      paintDuneSand(ctx,scene,env.weather,level,seconds,look?.shift?.[0] || 0,options.quality);
    }
    const daylight = options.daySource?.(scene.region);
    if (treeSway === 'tips2') paintPlantTips(ctx,shown,scene,seconds,doc,wind,daylight,level);
    else if (treeSway === 'bump') paintSway(ctx,shown,scene.region,seconds);
    else paintFoliage(ctx,shown,scene.region,scene.time,seconds,treeSway,doc,wind,daylight,level);
    paintApprovedLights(ctx,scene,seconds,layers,sky,doc);
  } finally {
    ctx.restore();
  }
}
