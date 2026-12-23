import {stages} from '../../stages.mjs';
import {tutorialPages} from '../../tutorial.mjs';
import {createGameState,describeTiles} from '../../engine.mjs';
import {spriteSpec} from '../../../naopoyo-rescue/sprites.mjs';
import {speciesRegistry} from '../v6/characters.mjs';
export const actorId=(species,level)=>'actor.'+species+'.'+level;
export const actors=speciesRegistry.filter(s=>s.formal).flatMap(s=>s.stages.map(row=>{
  const spec=spriteSpec(s.id,row.level);
  const water=['fish','penguin'].includes(s.id);
  return {id:actorId(s.id,row.level),name:row.name,section:'主人公・操作キャラクター',species:s.id,level:row.level,
    speciesName:s.label,worlds:['forest','sea','sky','snow','earth','cave'],approved:true,
    live:(s.id==='dog'&&row.level<=4)||(s.id==='frog'&&row.level===1),physicsId:'actor.'+s.id,layer:'actor',art:{kind:'actor',path:spec.path,crop:spec.crop},
    condition:'段階・種族・足場・進入方向を既存の移動判定に渡します。',
    animation:'正式原画のまま、選択時の持ち上げ・移動・着地を表示。表情は段階ごとの原画を使用。',
    rule:(water?'水域へ進入でき、水流・泡の対象になります。':'陸上を移動。水域への進入はできません。')+
      ' 重力下では足場で支えられます。門・細道・重量スイッチは現在の段階と種族条件、箱は押す条件で判定します。針・合体・救出は共通ルールです。'};
}));
export const usage=new Map();
function boardIds(board){
  const ids=new Set(describeTiles(createGameState(board)).map(t=>t.catalogId));
  for(const a of board.actors)ids.add(actorId(a.species,a.level));
  return ids;
}
function indexBoard(board,source){
  for(const id of boardIds(board)){if(!usage.has(id))usage.set(id,[]);usage.get(id).push(source)}
}
for(const s of stages)indexBoard(s.board,{kind:'stage',id:s.id,title:s.title,number:s.number});
for(const [i,p] of tutorialPages.entries())indexBoard(p.board,{kind:'book',id:i,title:p.title,number:i+1});

import {listSaved,loadNamed} from '../v6/storage.mjs';
import {effectiveMaterial} from './model.mjs';
import {appearanceKey} from './master-library.mjs';
const savedIndex=new Map();
export function savedUses(id,storage){
  const matches=[];
  for(const entry of listSaved(storage)){
    let cached=savedIndex.get(entry.id);
    if(!cached||cached.savedAt!==entry.savedAt){
      const d=loadNamed(storage,entry.id),ids=boardIds(d.board);
      for(let n=0;n<64;n++)ids.add(effectiveMaterial(d,n%8,Math.floor(n/8)));
      for(const item of d.appearance.decorations)ids.add(item.id);
      for(const tile of describeTiles(d.board))ids.add(d.appearance.skins?.[appearanceKey(tile)]);
      cached={ids,savedAt:entry.savedAt};savedIndex.set(entry.id,cached);
    }
    if(cached.ids.has(id))matches.push(entry.name);
  }
  return matches;
}
