import {reviewEntries,approvedThisReview} from './review.mjs';
import {drawPreview} from '../v5/previews.mjs';
import {loadArt,tile} from '../../render.mjs';
import {paintSwitch} from './switch-art.mjs';
import {paintCrate} from './crate-art.mjs';
import {approvedMovement,movementMaterials} from './approved-movement.mjs';
import {stages as castleStages} from '../../../../atlas/ref/prototypes/naopoyo-castle-forest/stages.mjs';
import {drawBoard as castleBoard} from '../../../../atlas/ref/prototypes/naopoyo-castle-forest/draw.mjs';
import {createCastleState} from '../../../../atlas/ref/prototypes/naopoyo-castle-forest/runtime.mjs';
import {loadMechanismArt} from '../../../../atlas/ref/prototypes/naopoyo-castle-forest/mechanism-art.mjs';
import {loadSprites} from '../../../../atlas/ref/prototypes/naopoyo-rescue/sprites.mjs';

const $=id=>document.getElementById(id);
const stages=await (await fetch('production-boards/stages.json')).json();
await Promise.all([loadArt(),loadMechanismArt(),loadSprites()]);
castleBoard($('castle'),createCastleState(castleStages[5].board),{stage:castleStages[5],reduced:true});
const photo=(s,m)=>'production-boards/'+s.id+'-'+m+'.webp';
function node(tag,text,parent){const el=document.createElement(tag);if(text)el.textContent=text;parent.append(el);return el}
function figure(parent,label){const f=node('figure','',parent);node('figcaption',label,f);return f}
for(const s of stages)$('stage').add(new Option(s.id+' '+s.title,s.id));
function showStage(){
  const s=stages.find(s=>s.id===$('stage').value);
  $('boards').replaceChildren();$('goal').textContent=s.goal;
  for(const [mode,label] of [['start','開始'],['step','1手後'],['end','完了']]){
    const img=new Image();img.src=photo(s,mode);img.alt=s.title+' '+label;
    figure($('boards'),label+' · '+s[mode]).prepend(img);
  }
}
$('stage').onchange=showStage;showStage();
const originals=await Promise.all(stages.map(async s=>{const i=new Image();i.src=photo(s,'start');await i.decode();return i}));
const switches=['fixture.plate.hold','fixture.plate.weight','fixture.door'];
const moves=new Map(movementMaterials.map(([key,id])=>[id,key]));
const archive=castleStages[5].board;
const older={
 'fixture.gate':archive.gates[0],
 'fixture.plate.hold':archive.mechanisms.plates[0],
 'fixture.door':archive.mechanisms.doors[0],
 'npc.owl':archive.mechanisms.guardian
};
const changes={
 'terrain.floor':'床面は固定。仲間が移動します。','terrain.wall':'岩壁は固定。進入を止め、重力下では足場になります。',
 'fixture.spike':'トゲへ入ると針が進入方向の後ろへ伸び、仲間が生まれます。面02の1手後で確認できます。',
 'fixture.exit':'条件に合う仲間が救出され、盤面から退出。全員の退出で完了。星と条件表示を維持します。',
 'sign.gravity':'看板は固定。足場を離れると落下。','scenery.lamp':'点灯した装飾。通行条件はありません。',
 'fixture.gate':'適合時にアーチが開閉。上面は足場で、真上からの出入りを遮ります。',
 'fixture.plate.hold':'踏石が沈み、面が淡い緑になります。','fixture.plate.weight':'条件が成立すると支柱が縮み、秤皿が淡い緑になります。',
 'fixture.door':'入力成立で格子が上がり、枠が淡い緑になります。中央の印は残ります。',
 'object.crate':'押すと隣のマスへ移動。数字統一はイラストの採用で、物理は従来どおり。',
 'fixture.warp':'同じ本体色の空いた対へ転送。','fixture.burrow':'指定方向から入り、同じ枠色のEXIT側へ移動。',
 'terrain.tunnel':'通過条件を満たした仲間だけ入れます。開閉はありません。','fixture.oneway':'表示方向からだけ進入。絵は固定。',
 'field.updraft':'条件に合う仲間が上に運ばれます。葉を加えない現行絵を全地域で共用。',
 'npc.owl':'訪問条件と相棒の隣接で連動先が開きます。旧試作の番人は下の保存盤面に掲載。'
};
function cellFor(id,b){
  switch(id){
    case 'terrain.floor':return [0,0];
    case 'terrain.wall':return b.walls.find(([x,y])=>(x+y)%3!==0&&(x+y)%4!==2);
    case 'scenery.lamp':return b.walls.find(([x,y])=>(x+y)%3!==0&&(x+y)%4===2);
    case 'sign.gravity':return b.gravity?[0,7]:null;
    case 'fixture.exit':case 'fixture.spike':{
      const t=(id==='fixture.exit'?b.exits:b.spikes)[0];return t?[t.x,t.y]:null;
    }
  }
}
function swatch(parent,label,paint){
  const f=figure(parent,label),canvas=document.createElement('canvas');f.prepend(canvas);
  canvas.width=canvas.height=128;canvas.style.width=canvas.style.height='64px';
  const c=canvas.getContext('2d');c.scale(128,128);paint(c,canvas);
}
function chosen(e,on,c,canvas){
  const id=e.id,k=switches.indexOf(id);
  if(k>=0){c.scale(.01,.01);paintSwitch(c,k,on,k===2?'body':'press',k===1?'2':'A');return}
  if(moves.has(id)){approvedMovement(c,moves.get(id),{role:on?'exit':'entrance'});return}
  if(id==='object.crate'){paintCrate(c,2);return}
  if(id==='field.updraft'){tile(c,id,{});return}
  if(id==='fixture.gate'){tile(c,id,{exact:2,opening:on?1:0});return}
  drawPreview(canvas,id,64);
}
const cards=[];
for(const e of reviewEntries){
  const hits=stages.flatMap((s,i)=>{const cell=cellFor(e.id,s.board);return cell?[{s,i,cell}]:[]});
  const state=approvedThisReview.has(e.id)?'new':e.decision==='正式採用'?'prior':'lab';
  const status=({new:'今回採用',prior:'過去正式採用',lab:e.placeable?'試作・今回未採用':'未採用候補・'+e.decision})[state];
  const article=node('article','',$('cards'));node('h3',e.name,article);node('small',e.id,article);
  const visuals=node('div','',article);visuals.className='pair';
  if(hits.length){
    const {i,cell,s}=hits[0],img=originals[i],u=img.width/8;
    swatch(visuals,'本番実物 · 面'+s.id,c=>c.drawImage(img,cell[0]*u,cell[1]*u,u,u,0,0,1,1));
  }else node('p','本番10面 · 配置なし',visuals);
  if(older[e.id]){
    const original=$('castle'),unit=original.width/8,{x,y}=older[e.id];
    swatch(visuals,e.id==='npc.owl'?'旧試作16 · 番人':'旧試作16',c=>c.drawImage(original,x*unit,y*unit,unit,unit,0,0,1,1));
  }
  const two=switches.includes(e.id)||e.id==='fixture.gate'||e.id==='fixture.burrow';
  swatch(visuals,status+(two?(e.id==='fixture.burrow'?' · 入口':' · 作動前'):''),(c,v)=>chosen(e,false,c,v));
  if(two)swatch(visuals,e.id==='fixture.burrow'?'出口':'作動後',(c,v)=>chosen(e,true,c,v));
  if(hits.length)node('p','本番使用面　'+hits.map(h=>h.s.id).join('・'),article);
  node('p',e.meaning,article);node('p',changes[e.id]||e.details,article);
  const a=node('a','試作の盤面・条件を開く',article);a.href='./?material='+encodeURIComponent(e.id);
  const study=switches.includes(e.id)?'switch-study.html':moves.has(e.id)?'movement-study.html':e.id==='object.crate'?'box-study.html':e.id==='field.updraft'?'movement-study.html#air':null;
  if(study){article.append(' · ');node('a','採用絵と比較履歴',article).href=study}
  cards.push({article,state,live:hits.length>0,text:e.name+e.id+(e.id==='npc.owl'?'番人':'')});
}
function filter(){
  let n=0;for(const card of cards){const type=$('filter').value;
    card.article.hidden=!((type==='all'||(type==='live'?card.live:type===card.state))&&card.text.includes($('query').value.trim()));if(!card.article.hidden)n++;
  }$('count').textContent=n+' / '+cards.length+' 素材';
}
$('query').oninput=$('filter').onchange=filter;filter();
