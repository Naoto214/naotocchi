import {FOLIAGE_B2,b2Air,boughWind,leafShift} from '../living/final.mjs';
import {paintSeasonFoliage} from '../living/foliage-seasonal.mjs';

// The approved tip-only mattes remain the edge and root constraints. Within
// them a meadow feels the same passing front, with heavier blades lagging behind.
const plants = {
  countryside:{frequency:.89,wave:1.3}, jungle:{frequency:.56,wave:.82},
  memory_lake:{frequency:.72,wave:1.02},deepsea:{frequency:.39,wave:1.05},
  river_lake:{frequency:.86,wave:1.1}
};
export function regionalTip(region,spot,wind,seconds,index,x,y,strength) {
  const plant=plants[region];
  const base=leafShift(spot,wind,seconds*plant.frequency,index,x,y,strength);
  const [cx,cy,rx,ry,near,rootX,rootY]=spot;
  const distance=Math.min(1,Math.hypot(x-rootX,y-rootY)/(Math.hypot(rx,ry)*1.4));
  const rim=Math.max(0,1-((x-cx)/rx)**2)*Math.max(0,1-((y-cy)/ry)**2);
  const phase=seconds*(region==='deepsea'?.55:.98) - x/160 - y/480;
  const front=.67*Math.sin(phase)+.33*Math.sin(.57*phase-.6);
  const load=plant.wave*strength.flutter*distance*rim*(.38+.62*near)*(.55+.45*wind.stir);
  return {dx:base.dx+.95*load*front,dy:base.dy+.20*load*Math.abs(front)};
}
export function paintRegionalTips(ctx,image,scene,seconds,mode,doc,boost,level) {
  if (!scene.season || mode!=='tips2' || !plants[scene.region]) return false;
  const shift=(...args)=>regionalTip(scene.region,...args);
  return paintSeasonFoliage(ctx,image,scene.region,scene.time,seconds,doc,boost,level,
    FOLIAGE_B2[scene.region],boughWind,shift,b2Air);
}
