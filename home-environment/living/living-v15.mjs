// Living-world layer for the painted home: swaying boughs and grass, water, light and lamps.
// The region painters are the E3 set from #567/#568 (2935622e), reused unchanged. Their own
// falling particles are switched off here; rain, snow, petals and leaf B come from the newer layers.
import {seasonalPainting, traceHomeWindow} from './painted-water.mjs';
import {paintSeasonalWaterLight} from './painted-water-v14.mjs';
import {paintDuneSand} from '../v14/dune-sand.mjs';
import {foliageResponse} from '../v14/atmosphere.mjs';
import {drawSeaE} from './sea-e.mjs';
import {drawForestE} from './forest-e.mjs';
import {drawSnowCityLake} from './snow-city-lake.mjs';
import {drawRiverHomeCountry} from './river-home-country.mjs';
import {drawMountainJungleDesert} from './mountain-jungle-desert.mjs';
import {drawDeepseaStars} from './deepsea-stars.mjs';
import {paintMaximum, MAXIMUM_STRENGTH} from './maximum.mjs';
import {paintFinal, paintSway, paintFoliage, FINAL_EFFECTS} from './final.mjs';
import {paintClouds, cloudsUnder, cloudVeil, paintCloudRelief} from '../v15/clouds.mjs';
import {skyFound, SKY} from './clouds.mjs';
import {paintRegionalTips} from '../v15/foliage.mjs';
import {paintRegionalAccent} from '../v15/regional-accents.mjs';

const painters = {
  sea:drawSeaE, forest:drawForestE,
  snow:drawSnowCityLake, city:drawSnowCityLake, memory_lake:drawSnowCityLake,
  river_lake:drawRiverHomeCountry, home:drawRiverHomeCountry, countryside:drawRiverHomeCountry,
  mountain:drawMountainJungleDesert, jungle:drawMountainJungleDesert, desert:drawMountainJungleDesert,
  deepsea:drawDeepseaStars, star_stop:drawDeepseaStars
};
const noFall = Object.freeze({count:0, size:1, speed:1, wind:1});
function picture(image) {
  const match = image?.src?.split('/').pop().match(/^([a-z_]+)-(morning|day|evening|night)\.webp(?:\?.*)?$/);
  return seasonalPainting(image) || match && {region:match[1], time:match[2]};
}
export const livingRegions = Object.freeze(Object.keys(painters));

// `maximum` drives the reused painters at full strength and adds the maximum layer on top.
// `final` keeps them at their calm strength, without cut-out deformation, and adds the final layer.
export function paintLiving(ctx, rect, fade, seconds, env, reduced, {maximum = false, final = false, treeSway = 'tips2', wind = 0, daySource = null, layers = null, level = 1, quality = 0, rainAmount = 1, sky:look = null, clouds = true, document:doc} = {}) {
  function layer(image, opacity) {
    const scene = picture(image), paint = painters[scene?.region];
    if (!paint || opacity <= 0) return;
    ctx.save();
    try {
      ctx.translate(rect.left, rect.top);
      ctx.beginPath();
      ctx.rect(0, 0, rect.width, rect.height);
      ctx.clip();
      const seasonal = final && scene.season;
      // The older painters still supply atmospheric details. Their painted-water and
      // lamp coordinates describe the earlier print and are replaced together.
      const replaced = seasonal && ['sea','river_lake','memory_lake','home','city'].includes(scene.region);
      if (!replaced) {
        let effects = final ? FINAL_EFFECTS[scene.region] : null;
        // Replace the fixed, continuous dune plumes from the older illustration.
        // Wet-weather headland haze and desert starlight still use the E3 painter.
        if (seasonal && scene.region === 'desert' && ['sunny','cloudy'].includes(env.weather)) {
          effects = {...effects, motion:false, particles:false};
        }
        if (seasonal && ['deepsea','snow'].includes(scene.region)) effects = {...effects, light:false};
        paint(ctx, {...scene, variant:'E3', image, width:rect.width, height:rect.height, seconds, reduced, opacity,
          effects, strength:maximum ? MAXIMUM_STRENGTH : 1, season:scene.season || env.season,
          weather:env.weather, fallPlus:true, fall:noFall});
      }
      if (seasonal && !reduced) {
        paintSeasonalWaterLight(ctx,{left:0,top:0,width:rect.width,height:rect.height},image,seconds,
          env,opacity,quality,doc,look?.light,rainAmount,level);
        ctx.save();
        ctx.scale(rect.width/320,rect.height/480);
        ctx.globalAlpha *= opacity;
        paintRegionalAccent(ctx,image,scene,seconds,env.weather,level,quality,look?.light,doc);
        ctx.restore();
      }
    } finally { ctx.restore(); }
  }
  if (fade.previous) layer(fade.previous, 1 - fade.alpha);
  layer(fade.image, fade.alpha);
  if (!maximum && !final || reduced) return;
  const shown = fade.previous && fade.alpha < .5 ? fade.previous : fade.image, scene = picture(shown);
  if (!scene) return;
  ctx.save();
  ctx.translate(rect.left, rect.top);
  ctx.beginPath(); ctx.rect(0, 0, rect.width, rect.height); ctx.clip();
  ctx.scale(rect.width / 1000, rect.height / 1500);
  if (maximum) paintMaximum(ctx, scene, env, seconds, doc);
  else {
    const cover = clouds && SKY[scene.region] ? look?.cover || 0 : 0, canopy = SKY[scene.region]?.open === false;
    const sky = SKY[scene.region] ? skyFound(shown, scene.region, doc) : null;
    let under = null;
    if (look && (SKY[scene.region] || scene.region === 'jungle')) {
      // Less light reaches the ground under heavy cloud. The painting is multiplied by a cool
      // tone, so its shading and texture stay; the sky itself is left to the clouds.
      const dim = (1 - look.light) * (scene.time === 'night' ? .5 : 1);
      if (dim > .01) {
        const to = (SKY[scene.region]?.to || .12) * 1500, g = ctx.createLinearGradient(0, to * .5, 0, to + 90), tone = k => `rgb(${Math.round(255 - 62 * k)},${Math.round(255 - 54 * k)},${Math.round(255 - 38 * k)})`;
        g.addColorStop(0, tone(dim * .25)); g.addColorStop(1, tone(dim));
        ctx.save();
        if (scene.region === 'home') {
          ctx.beginPath();
          traceHomeWindow(ctx, {left:0,top:0,width:1000,height:1500}, scene.season || env.season, scene.time);
          ctx.clip();
        }
        if (sky?.ground) ctx.clip(sky.ground, 'evenodd');
        ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, 1500); ctx.restore();
      }
    }
    const other = fade.previous && fade.alpha < 1 ? (fade.previous === shown ? fade.image : fade.previous) : null;
    const otherScene = picture(other);
    const otherSky = otherScene && skyFound(other, otherScene.region, doc);
    if (sky && (!other || otherSky)) {
      if (layers) layers = {...layers, sky, transitionSky:otherSky, hidden:(x, y) => cloudVeil(scene.region,x,y,seconds,cover,look,scene.time,quality,!!sky.ground)};
      if (cover > .02) {
        ctx.save();
        if (otherSky?.clip) ctx.clip(otherSky.clip);
        paintClouds(ctx, shown, scene.region, scene.time, seconds, cover, doc, look, quality);
        ctx.restore();
        if (canopy) under = (x, y, w, h) => {
          if (y >= SKY[scene.region].to * 1500) return;
          ctx.save();
          if (otherSky?.clip) ctx.clip(otherSky.clip);
          cloudsUnder(ctx, x, y, w, h);
          ctx.restore();
        };
      }
    }
    if (other && !otherSky && layers) layers = {...layers, twinkle:0, meteors:0};
    // Crossfades use the same intersection of painted ground as the two sky mattes.
    if (clouds && (!other || otherSky?.ground)) {
      ctx.save();
      if (otherSky?.ground) ctx.clip(otherSky.ground,'evenodd');
      paintCloudRelief(ctx,scene,sky,seconds,look,quality,doc);
      ctx.restore();
    }
    if (scene.region === 'desert' && !other) paintDuneSand(ctx,scene,env.weather,level,seconds,look?.shift?.[0] || 0,quality);
    const leafLevel = level * foliageResponse({...env,...scene});
    if (treeSway === 'bump') paintSway(ctx, shown, scene.region, seconds);
    else if (!paintRegionalTips(ctx,shown,scene,seconds,treeSway,doc,wind,leafLevel)) paintFoliage(ctx, shown, scene.region, scene.time, seconds, treeSway, doc, wind, typeof daySource === 'function' ? daySource(scene.region) : daySource, leafLevel, under);
    paintFinal(ctx, scene, env, seconds, doc, layers);
  }
  ctx.restore();
}
