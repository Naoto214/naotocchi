import {stages} from '../../stages.mjs';
import {tutorialPages} from '../../tutorial.mjs';
import {createGameState,describeTiles} from '../../engine.mjs';

// Labels belong to the connections in one board. Never infer a visible mark from the
// mere existence of an engine instance ID (all placed fixtures have one).
function circuits(tiles){
  const keys=new Set();
  for(const {params:p} of tiles)for(const key of [...(p.needs||[]),...(p.any||[])])keys.add(key);
  for(const {catalogId:id,params:p} of tiles)if(id==='fixture.sequence')keys.add(p.groupId);
  const names=[...keys].filter(Boolean).sort(),labels=new Map(names.filter(k=>/^[A-Z]$/.test(k)).map(k=>[k,k]));
  const used=new Set(labels.values());let i=0;
  for(const key of names)if(!labels.has(key)){
    let next;do{next=i<26?String.fromCharCode(65+i):'A'+(i+1);i++}while(used.has(next));
    labels.set(key,next);used.add(next);
  }
  return labels;
}
export const examples=new Map();
const signatures=new Map();
function add(id,p,source){
  const signature=JSON.stringify([p.exact,p.min,p.max,p.species,p.partner,p.step,p.period,p.phase,p.orientation,p.role,p.linkLabel,p.power,p.weight,p.pairId]);
  if(!signatures.has(id)){signatures.set(id,new Set());examples.set(id,[])}
  if(signatures.get(id).has(signature))return;
  signatures.get(id).add(signature);examples.get(id).push({p,source});
}
function index(board,source){
  const state=createGameState(board),tiles=describeTiles(state),links=circuits(tiles);
  for(const {catalogId:id,params} of tiles){
    const p={...params};
    const all=(p.needs||[]).map(k=>links.get(k)).join('＋'),any=(p.any||[]).map(k=>links.get(k)).join('／');
    p.linkLabel=all&&any?all+'＋('+any+')':all||any||links.get(id==='fixture.sequence'?p.groupId:p.id)||'';
    add(id,p,source);
  }
}
for(const s of stages)index(s.board,'試遊版 '+s.number+'面');
for(const [i,p] of tutorialPages.entries())index(p.board,'絵本 '+(i+1)+'ページ');
