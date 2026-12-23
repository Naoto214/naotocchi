import {showSymbols,hasSymbolStudy} from './symbol-study.mjs';
import {loadMasterArt,paintMaster} from './master-paint.mjs';
import {additionsById,layers,layerNames} from './master-library.mjs';
import {usage,savedUses} from './master-index.mjs';
import {drawSprite} from '../../../naopoyo-rescue/sprites.mjs';
import {studies} from './world-studies.mjs';
import {worldNames} from './catalog.mjs';
import {materials,sections,masterById} from './handbook-data.mjs';
import {drawPreview} from './previews.mjs';
import {defaults} from './catalog.mjs';
import {tile,loadArt} from '../../render.mjs';
import {movementMaterials} from '../atlas-review/approved-movement.mjs';
import {sceneFor,targets} from '../atlas-review/scenes.mjs';
import {renderDraft} from '../v6/render.mjs';
import {createGameState,gameMove,describeTiles} from '../../engine.mjs';
import {drawActors} from '../../../naopoyo-chapter1/render.mjs';
import {loadCharacterArt} from '../v6/character-art.mjs';

const $=id=>document.getElementById(id);
const switchIds=['fixture.plate.hold','fixture.plate.weight','fixture.door'];
const movement=new Map(movementMaterials.map(([key,id])=>[id,key]));
const states=new Set([...switchIds,'fixture.gate','fixture.latch','fixture.toggle','fixture.phase','fixture.crumble','fixture.signalLamp','fixture.sequence','field.wave']);
const labels={'object.crate':'木箱A案を採用。木目・四隅の補強・中央の数字を維持。B・C案は不採用。','field.updraft':'本人確認で現行の気流を採用。葉付き案は不採用。','fixture.door':'中央の対応印と格子が残る本体色案を採用。','fixture.plate.hold':'本体色＋沈み込み強調案を採用。踏石が台座に沈みます。','fixture.plate.weight':'本体色＋沈み込み強調案を採用。支柱が縮みます。'};
const previewCache=new Map();
const originals=new Image();
originals.src='../atlas-review/production-boards/10-start.webp';
let current,look,value,scene,state,turn,actorId,scrollTop,opener;
function el(tag,parent,text){const node=document.createElement(tag);if(text)node.textContent=text;if(parent)parent.append(node);return node}
function texture(c,pattern,solid){
  const tones={brick:['#995f4d','#bf8069','#d99b80'],timber:['#715440','#b28a60','#d1a779'],frost:['#80a5b7','#c2dfe4','#f1faf4']}[pattern];
  c.fillStyle=tones[0];c.fillRect(0,0,1,1);c.lineWidth=.019;c.strokeStyle=tones[2];
  for(let y=0;y<3;y++){
    const cols=pattern==='brick'?2:1;
    for(let x=-1;x<cols;x++){
      const left=x/cols+(pattern==='brick'&&y%2?.25:0);
      c.fillStyle=tones[1];c.fillRect(left+.018,y/3+.018,1/cols-.032,.29);
      c.beginPath();c.moveTo(left+.04,y/3+.055);c.lineTo(left+1/cols-.04,y/3+.055);c.stroke();
      if(pattern!=='brick'){c.beginPath();c.moveTo(.08,y/3+.19);c.quadraticCurveTo(.36,y/3+(pattern==='timber'?.08:.26),.67,y/3+.17);c.stroke()}
    }
  }
  if(solid){c.fillStyle='#25373251';c.fillRect(0,.83,1,.17);c.strokeStyle='#576258';c.lineWidth=.055;c.strokeRect(.025,.025,.95,.95)}
}
function paint(c,m,l,on=false,v=2,params={}){
  if(l.production){
    const u=originals.width/8,cell=m.physicsId==='terrain.wall'?2:0;
    c.drawImage(originals,cell*u,cell*u,u,u,0,0,1,1);return
  }
  const ref=masterById.get(l.materialId);
  if(ref?.species){drawSprite(c,ref.species,ref.level,{x:.08,y:.05,w:.84,h:.90});return}
  if(additionsById.has(l.materialId)){
    paintMaster(c,l.materialId,{...params,weight:v,exact:v,active:on,role:params.role||(on?'exit':'entrance')},tile);return
  }
  if(l.pattern){texture(c,l.pattern,m.physicsId==='terrain.wall');return}
  const id=l.materialId;
  if(switchIds.includes(id)||id==='object.crate'||movement.has(id)||id==='field.updraft'){
    paintMaster(c,id,{...params,weight:v,...(id==='terrain.tunnel'?(Object.keys(params).length?params:{max:2}):{exact:v}),active:on,role:params.role||(on?'exit':'entrance'),orientation:params.orientation||'E',pairId:params.pairId||(v==='B'?'B':'A'),connection:'A'},tile);return
  }

  if(states.has(id)){tile(c,id,{...defaults[id],exact:id==='fixture.gate'?2:undefined,opening:on?1:0,active:id==='fixture.crumble'?!on:on,current:on?1:0});return}
  if(!previewCache.has(id)){const off=document.createElement('canvas');drawPreview(off,id,96);previewCache.set(id,off)}
  c.drawImage(previewCache.get(id),0,0,1,1);
}
function swatch(parent,m,l,size,on=false,v=2){
  const canvas=el('canvas',parent);canvas.width=canvas.height=size*2;canvas.style.width=canvas.style.height=size+'px';
  const c=canvas.getContext('2d');c.scale(canvas.width,canvas.width);paint(c,m,l,on,v);
}
function button(parent,name,fn){const b=el('button',parent,name);b.type='button';b.onclick=fn;return b}
function link(parent,name,href){const a=el('a',parent,name);a.href=href;return a}
function list(){
  $('shelves').replaceChildren();let count=0;
  for(const group of sections){
    const entries=materials.filter(m=>m.section===group&&(!$('symbolOnly').checked||hasSymbolStudy(m))&&(!$('section').value||group===$('section').value)
      &&(!$('region').value||m.worlds.includes($('region').value)||'study-'+m.study===$('region').value)
      &&(!$('function').value||feature(m)===$('function').value)
      &&(!$('approval').value||($('approval').value==='live'?m.live:$('approval').value==='adopted'?m.approved:!m.approved))
      &&(m.name+(m.speciesName||'')+m.id).includes($('search').value.trim()));
    if(!entries.length)continue;
    count+=entries.length;const shelf=el('section',$('shelves'));shelf.className='shelf';el('h2',shelf,group);
    const grid=el('div',shelf);grid.className='grid';
    for(const m of entries){const b=button(grid,'',()=>open(m,b));b.className='pic';b.setAttribute('aria-label',m.name);b.title=m.name;swatch(b,m,m.looks[0],64)}
  }
  $('status').textContent=count?count+' 件':'該当する素材はありません。';
}
function open(m,origin){
  current=m;look=m.looks[0];value=2;if(!$('detail').open){scrollTop=window.scrollY;opener=origin}
  $('group').textContent=m.section;$('title').textContent=m.name;
  $('rule').textContent=m.id==='object.crate'?'条件に合う仲間が縦横に1マス押せます。中央の数字は箱の重さです。試作ルールでは押せる段階を別に判定し、重量スイッチには箱の重さが伝わります。':m.review.meaning;
  showSymbols(m,c=>paint(c,m,m.looks[0]));
  $('flags').textContent=[m.live?'本番使用中':'',m.approved?'採用済み':'未確定',m.review.placeable?'':'展示のみ'].filter(Boolean).join(' · ');
  $('past').open=$('test').open=false;$('history').replaceChildren();
  if(labels[m.id]||movement.has(m.id))el('p',$('history'),labels[m.id]||'本人確認済み。現行を基本に採用し、比較した候補は選定履歴に保存。');
  for(const h of m.review.history)el('p',$('history'),h.name+'（当時の判断：'+h.decision+'） '+h.currentDesign+'　'+h.design);
  if(!$('history').children.length)el('p',$('history'),m.review.approvalNote);
  const old=m.id==='object.crate'?'box-study.html':switchIds.includes(m.id)?'switch-study.html':movement.has(m.id)||m.id==='field.updraft'?'movement-study.html':'production-audit.html';
  if(m.live&&!m.species){
    const liveStage={'terrain.floor':'01','terrain.wall':'02','fixture.exit':'01','fixture.spike':'02','sign.gravity':'06','scenery.lamp':'10'}[m.id];
    el('p',$('history'),'本番「地下牢」面'+liveStage+'の記録');
    const strip=el('div',$('history'));strip.className='archive-strip';
    for(const [key,label] of [['start','開始'],['step','1手後'],['end','救出完了']]){
      const f=el('figure',strip),img=el('img',f);img.loading='lazy';img.alt=label;
      img.src='../atlas-review/production-boards/'+liveStage+'-'+key+'.webp';el('figcaption',f,label);
    }
  }
  if(old!=='production-audit.html'){
    const expand=el('details',$('history'));el('summary',expand,'保存した候補の絵を比較');
    expand.ontoggle=()=>{if(expand.open&&!expand.querySelector('iframe')){
      const frame=el('iframe',expand);frame.title=m.name+'の比較履歴';frame.src='../atlas-review/'+old;
    }};
  }
  link($('history'),'比較資料を開く','../atlas-review/'+old);
  const base=additionsById.has(m.id)?m.physicsId||'terrain.floor':m.id;
  $('play').href=m.species?'../v6/editor.html':'../atlas-review/?material='+encodeURIComponent(base);
  $('play').textContent=m.species?'キャラクター配置エディターへ':'元の機能を吟味室で確認';
  $('boardText').textContent='';$('step').disabled=true;
  $('looks').replaceChildren();$('stack').open=false;
  $('contract').textContent=(m.species?m.speciesName+' · 進化段階'+m.level+' / 8　':'')+layerNames[layers.indexOf(m.layer)]+'　'+m.condition+'　'+m.animation;
  $('studyComparison').hidden=!m.study;
  if(m.study){
    const ref=masterById.get(m.reference);
    $('studyPair').replaceChildren();
    for(const [entry,label] of [[ref,'既存'],[m,'候補']]){
      const f=el('figure',$('studyPair'));swatch(f,entry,entry.looks[0],72);el('figcaption',f,label+' · '+entry.name);
    }
    $('worldLink').href='worlds.html?world='+m.study;
  }
  const uses=usage.get(m.id)||[];
  $('where').textContent='初期配置での使用先　'+uses.filter(x=>x.kind==='stage').length+'面・絵本'+uses.filter(x=>x.kind==='book').length+'ページ';
  $('uses').replaceChildren();for(const u of uses){const href=u.kind==='stage'?'../../?stage='+encodeURIComponent(u.number):'../../?book='+u.id;link($('uses'),(u.kind==='stage'?'面':'絵本')+u.number+' '+u.title,href);$('uses').append(' ')}
  if(!uses.length)$('uses').textContent='100面・絵本8ページの初期配置には未使用です。';
  try{const drafts=savedUses(m.id,localStorage);if(drafts.length)$('uses').append(' この端末の保存作品：'+drafts.join('、')+'。 ')}catch{$('uses').append(' この端末の保存作品は読み取れません。 ')}
  if(additionsById.has(m.id)){link($('uses'),'エディターで配置','../v6/editor.html?material='+encodeURIComponent(m.id))}
  if(m.species){const peers=materials.filter(x=>x.species===m.species);
    for(const peer of peers){button($('looks'),String(peer.level),()=>{open(peer,opener)}).dataset.key=peer.id}
  }
  const options=m.id==='object.crate'?[1,2,3,4,5,6,7,8]:['fixture.burrow','fixture.warp'].includes(m.id)?['A','B']:m.id==='fixture.plate.weight'?[2,3,4]:[];
  for(const l of m.looks)if(m.looks.length>1)button($('looks'),l.name,()=>{look=l;refresh()}).dataset.key=l.key;
  for(const option of options)button($('looks'),String(option),()=>{value=option;refresh()}).dataset.option=String(option);
  if(typeof options[0]==='string')value=options[0];
  $('appearances').hidden=!$('looks').children.length;scene=null;
  if(!$('detail').open)$('detail').showModal();$('detail').scrollTop=0;refresh();
}
function refresh(){
  $('hero').replaceChildren();const two=states.has(current.physicsId)||current.physicsId==='fixture.burrow';
  for(const on of two?[false,true]:[false]){
    const f=el('figure',$('hero'));swatch(f,current,look,104,on,value);
    if(two)el('figcaption',f,current.physicsId==='fixture.burrow'?(on?'出口':'入口'):(on?'作動後':'作動前'));
  }
  $('lookName').textContent=look.name+' · '+(look.production?'本番使用中':look.approved?'採用済み':'未確定')+(look.pattern==='frost'?'（外観のみ）':'');
  for(const b of $('looks').children)b.setAttribute('aria-pressed',String(b.dataset.key===look.key||b.dataset.option===String(value)));
  if($('test').open)drawBoard();if($('stack').open)drawStack();
}
function reset(){
  const base=additionsById.has(current.id)||current.species?current.physicsId:'';
  scene=sceneFor(current.species||base===null?'terrain.floor':base||current.id);
  if(current.species||additionsById.has(current.id)&&!current.physicsId){
    scene.witness=null;scene.playable=true;scene.source='図鑑の配置見本';
    if(current.species){scene.d.board.actors=[{id:'preview',species:current.species,level:current.level,x:2,y:2}];scene.d.board.walls=[]}
  }
  state=createGameState(scene.d.board);turn=0;actorId=state.actors[0]?.id;drawBoard();
}
function drawBoard(){
  if(!scene){reset();return}
  const board=$('board');renderDraft(board,scene.d,state,{reduced:true,now:1,master:true},{actors:false});
  const c=board.getContext('2d'),u=board.width/8;
  const special=switchIds.includes(current.id)||movement.has(current.id)||current.id==='object.crate'||look.key!==current.id||additionsById.has(current.id);
  if(special){
    const bg=document.createElement('canvas');bg.getBoundingClientRect=()=>board.getBoundingClientRect();
    renderDraft(bg,scene.d,state,{reduced:true,now:1},{actors:false,gimmicks:false});
    const tiles=describeTiles(state);
    const base=current.physicsId||current.id;
    const cells=additionsById.has(current.id)&&!current.physicsId?[{x:3,y:3,params:{}}]:targets(additionsById.has(current.id)?base:current.id,scene,state);
    for(const t of cells){
      if(look.key!==current.id && tiles.some(q=>q.x===t.x&&q.y===t.y&&!q.catalogId.startsWith('terrain.')))continue;
      c.save();c.setTransform(u,0,0,u,t.x*u,t.y*u);if(current.physicsId)c.drawImage(bg,t.x*u,t.y*u,u,u,0,0,1,1);
      paint(c,current,look,!!t.params?.active,t.params?.weight??t.params?.exact??value,t.params);c.restore();
    }
  }
  c.save();c.setTransform(1,0,0,1,0,0);drawActors(c,state,scene.playable&&!scene.witness?.length?{id:actorId}:null,u,board.width,[],1,true);c.restore();
  $('boardText').textContent=scene.source+(scene.witness?.length?' · '+turn+' / '+scene.witness.length+'手':scene.playable?' · 仲間をタップし、隣のマスをタップして移動。':'');
  $('step').disabled=!scene.witness||turn>=scene.witness.length;
}
$('board').onclick=event=>{
  if(!scene?.playable||scene.witness?.length)return;
  const bounds=$('board').getBoundingClientRect();
  const x=Math.floor(8*(event.clientX-bounds.left)/bounds.width),y=Math.floor(8*(event.clientY-bounds.top)/bounds.height);
  const hit=state.actors.find(a=>a.x===x&&a.y===y);
  if(hit){actorId=hit.id;drawBoard();return}
  const actor=state.actors.find(a=>a.id===actorId);if(!actor)return;
  const result=gameMove(state,actor.id,x-actor.x,y-actor.y);drawBoard();
  if(!result.ok)$('boardText').textContent='そのマスへは進めません。仲間に隣接する通れるマスを選んでください。';
};
$('step').onclick=()=>{const a=scene.witness[turn],actor=state.actors.find(v=>v.x===a.x&&v.y===a.y);
  if(actor&&gameMove(state,actor.id,a.dx,a.dy).ok){turn++;drawBoard()}else{$('boardText').textContent='この見本の再生はここまでです。';$('step').disabled=true}};
$('reset').onclick=reset;$('test').ontoggle=()=>{if($('test').open&&current)drawBoard()};
$('close').onclick=()=>$('detail').close();
$('detail').onclose=()=>{opener?.focus({preventScroll:true});window.scrollTo(0,scrollTop)};
function feature(m){return m.species?'操作キャラクター':m.physicsId?(masterById.get(m.physicsId)?.name||m.name):'表示・装飾'}
function drawStack(){
  const c=$('stack-art').getContext('2d');c.setTransform(192,0,0,192,0,0);c.clearRect(0,0,1,1);
  const base=masterById.get('terrain.floor'),plate=masterById.get('fixture.plate.hold');
  const refs=[{m:base,l:base.looks[0]},{m:current,l:look}];
  if(!['fixture','object'].includes(current.layer))refs.push({m:plate,l:plate.looks[0]});
  const occupant=$('occupant').value;
  if(occupant!=='none'&&current.layer!=='actor'){
    const m=masterById.get(occupant==='actor'?'actor.dog.1':'object.crate');refs.push({m,l:m.looks[0]});
  }
  refs.sort((a,b)=>layers.indexOf(a.m.layer)-layers.indexOf(b.m.layer));
  for(const r of refs){c.save();paint(c,r.m,r.l,r.m===plate||r.m===current&&occupant!=='none',value);c.restore()}
  $('stack-label').textContent=refs.map(r=>r.m.name).join(' → ');
}
$('stack').ontoggle=()=>{if($('stack').open)drawStack()};$('occupant').onchange=drawStack;
$('region').add(new Option('すべて',''));for(const [id,name] of Object.entries(worldNames))$('region').add(new Option(name,id));
const biomes=document.createElement('optgroup');biomes.label='今回の見本盤面';for(const s of studies)biomes.append(new Option(s.name,'study-'+s.key));$('region').append(biomes);
$('function').add(new Option('すべて',''));for(const name of new Set(materials.map(feature)))$('function').add(new Option(name,name));
for(const id of ['region','approval','function'])$(id).onchange=list;
for(const name of sections)$('section').add(new Option(name,name));
$('symbolOnly').onchange=$('section').onchange=$('search').oninput=list;
if(new URLSearchParams(location.search).has('symbols'))$('symbolOnly').checked=true;
await Promise.all([loadArt(),loadCharacterArt(),loadMasterArt(),originals.decode()]);list();
const anchors={'#approved-crates':'object.crate','#approved-air':'field.updraft','#approved-movement':'fixture.warp','#approved-fixtures':'fixture.plate.hold'};
const initial=masterById.get(new URLSearchParams(location.search).get('material')||anchors[location.hash]);if(initial)open(initial,null);
