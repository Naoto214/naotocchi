import {auditSymbol} from './symbol-audit.mjs';
import {additions} from './master-library.mjs';
import {paintNew,loadMasterArt} from './master-paint.mjs';
import {tile,loadArt} from '../../render.mjs';
import {defaults} from './catalog.mjs';
import {assess} from './selection-notes.mjs';

const legacyKinds=new Set(['surface','prop','visitor','skin']);
const records=additions.filter(e=>legacyKinds.has(e.art.kind)).map(entry=>({entry,review:assess(entry)}));
const $=id=>document.getElementById(id);
function element(tag,parent,text){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  parent.append(node);
  return node;
}
function paint(parent,entry,size){
  const cv=element('canvas',parent),unit=size*2;cv.width=cv.height=unit;
  cv.style.width=cv.style.height=size+'px';cv.setAttribute('role','img');cv.setAttribute('aria-label',entry.name);
  const ctx=cv.getContext('2d');ctx.scale(unit,unit);
  paintNew(ctx,entry,false,tile,defaults[entry.physicsId]||{});
}
function card(parent,entry,review){
  const details=element('details',parent),summary=element('summary',details);
  paint(summary,entry,48);
  const title=element('span',summary,entry.name);element('small',title,review.group);
  details.addEventListener('toggle',()=>{
    if(!details.open||details.children.length>1)return;
    const sizes=element('div',details);sizes.className='sizes';
    for(const size of [96,36,48]){
      const fig=element('figure',sizes);paint(fig,entry,size);element('figcaption',fig,size+'px');
    }
    const list=element('dl',details);
    for(const [key,value] of [['必要性',review.need],['独自性',review.unique],['描画品質',review.quality],['整理先',review.target],['選定履歴','初版の未確定候補 → 本人の方針により保留']]){
      element('dt',list,key);element('dd',list,value);
    }
    const audit=auditSymbol(entry);
    for(const [title,key] of [['付加記号','meaning'],['仕様との関係','need'],['読み取りやすさ','clarity'],['表示案','proposal']]){element('dt',list,title);element('dd',list,audit[key])}
    element('small',details,entry.id).className='id';
  });
}
function update(){
  const word=$('query').value.trim().toLowerCase(),group=$('disposition').value;
  const found=records.filter(({entry,review})=>(!group||group===review.group)&&[entry.name,entry.id,review.target].some(t=>t.toLowerCase().includes(word)));
  $('entries').replaceChildren();
  for(const {entry,review} of found)card($('entries'),entry,review);
  $('count').textContent=found.length+'件 / 保留 '+records.length+'件';
}
for(const group of new Set(records.map(r=>r.review.group)))element('option',$('disposition'),group);
await Promise.all([loadArt(),loadMasterArt()]);
$('disposition').addEventListener('change',update);$('query').addEventListener('input',update);update();
