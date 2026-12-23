import {catalog} from './catalog.mjs';
import {reviewEntries,approvedThisReview} from '../atlas-review/review.mjs';

export const sections=['床・地面','壁・固定ブロック','装飾','門・扉','スイッチ','移動系ギミック','重力・地形系ギミック','箱・移動物','番人・協力キャラクター','ゴール','その他'];
const sectionIds=[
 [],[],['fixture.signalLamp'],['fixture.gate','fixture.door'],
 ['fixture.plate.hold','fixture.plate.weight','fixture.sequence','fixture.toggle','fixture.latch'],
 ['fixture.warp','fixture.burrow','fixture.oneway','terrain.tunnel','fixture.platform','fixture.rotor'],
 ['sign.gravity','fixture.spike','fixture.crumble','terrain.water','terrain.soil','terrain.ice'],
 ['object.crate','object.boulder','vehicle.cart','vehicle.boat'],[],['fixture.exit']
];
function group(e){
  if(e.physicsId==='terrain.floor')return 0;
  if(e.physicsId==='terrain.wall')return 1;
  if(e.category==='decoration')return 2;
  if(e.id.startsWith('npc.'))return 8;
  if(e.id.startsWith('field.')||e.id==='v5.terrain.seaWater')return 6;
  const found=sectionIds.findIndex(ids=>ids.includes(e.id));
  return found<0?10:found;
}
const live=new Set(['terrain.floor','terrain.wall','fixture.spike','fixture.exit','scenery.lamp','sign.gravity']);
const patterns=[['brick','レンガ'],['timber','木材'],['frost','氷の模様']];
const reviews=new Map(reviewEntries.map(e=>[e.id,e]));
export const materials=catalog.map(entry=>{
  const e=reviews.get(entry.id),section=sections[group(entry)];
  const approved=approvedThisReview.has(e.id)||e.decision==='正式採用';
  const looks=[{key:e.id,name:e.name,materialId:e.id,approved}];
  if(['terrain.floor','terrain.wall'].includes(e.physicsId)){
    looks.push({key:'production',name:e.physicsId==='terrain.floor'?'本番の石畳':'本番の岩壁',production:true,approved:true});
    for(const other of catalog.filter(o=>o.id!==e.id&&o.physicsId===e.physicsId)){
      looks.push({key:other.id,name:other.name,materialId:other.id,approved:reviews.get(other.id).decision==='正式採用'});
    }
    for(const [pattern,name] of patterns)looks.push({key:pattern,name,pattern,approved:false});
  }
  return {id:e.id,name:e.name,section,physicsId:e.physicsId,looks,approved,live:live.has(e.id),review:e};
});
