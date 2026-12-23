import {loadArt,tile} from '../../render.mjs';
import {createGameState} from '../../engine.mjs';
import {renderDraft} from '../v6/render.mjs';
import {changeWorld} from '../v6/model.mjs';
import {worldNames} from '../v5/catalog.mjs';
import {crateScene,paintCrate} from './crate-art.mjs';

const designs=['現行｜条件と重量','採用済み A｜木の箱','不採用 B｜立体ブロック','不採用 C｜まるい小箱'];
const notes=['上の押す条件と下の重量を個別に表示。','木目と四隅の補強を残した、これまでの単数字案。','明るい天面と濃い側面で厚みを見せる積み木。','丸いふたと短い留め具を持つ、はちみつ色の小箱。'];
const $=id=>document.getElementById(id);
for(let n=1;n<=8;n++) $('digit').add(new Option(n,n));
$('digit').value='2';
for(const id of ['forest','sea','sky','snow','earth','cave']) $('world').add(new Option(worldNames[id],id));
function box(c,design,n){
 if(design===0)return tile(c,'object.crate',{weight:n,min:n});
 if(design===1)return paintCrate(c,n);
 const rect=(x,y,w,h,r,fill)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();c.stroke()};
 const face=(points,fill)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();c.stroke()};
 c.lineJoin='round';c.lineWidth=.025;c.strokeStyle=design===2?'#375862':'#775035';
 if(design===2){
  face([[.13,.31],[.31,.14],[.87,.18],[.72,.34]],'#c2e4da');
  face([[.72,.34],[.87,.18],[.87,.69],[.72,.86]],'#57868a');
  face([[.13,.31],[.72,.34],[.72,.86],[.13,.82]],'#9dcac0');
 }else{
  rect(.13,.29,.74,.56,.14,'#eeb069');
  rect(.10,.19,.80,.19,.09,'#ffda98');
  rect(.22,.32,.075,.11,.026,'#bf8151');rect(.70,.32,.075,.11,.026,'#bf8151');
 }
 c.fillStyle=design===2?'#233f47':'#58391f';
 c.save();c.translate(design===2?.425:.50,design===2?.59:.62);c.scale(.01,.01);
 c.font='bold 42px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(n,0,0);c.restore();
}
function canvas(parent,px,label){
 const f=document.createElement('figure'),el=document.createElement('canvas'),caption=document.createElement('figcaption');
 caption.textContent=label;el.setAttribute('aria-label',label);el.style.width=el.style.height=px+'px';
 el.width=el.height=Math.round(px*Math.min(devicePixelRatio,2));f.append(el,caption);parent.append(f);return el;
}
const cards=designs.map((title,i)=>{
 const card=document.createElement('article');card.innerHTML='<h2></h2><p></p><div class="samples"></div><div class="digits"></div><div class="scroll"></div>';
 card.querySelector('h2').textContent=title;card.querySelector('p').textContent=notes[i];document.querySelector('.gallery').append(card);
 return {swatches:[112,36,48].map(px=>canvas(card.children[2],px,px+'px')),digits:Array.from({length:8},(_,i)=>canvas(card.children[3],36,String(i+1))),board:canvas(card.children[4],288,'8×8 比較面')};
});
function overlay(c,x,y,unit,paint){c.save();c.setTransform(unit,0,0,unit,x*unit,y*unit);paint(c);c.restore()}
function draw(){
 const n=Number($('digit').value),px=Number($('size').value),d=changeWorld(crateScene().d,$('world').value);
 for(const t of d.board.tiles.filter(t=>t.catalogId==='object.crate'))Object.assign(t.params,{weight:n,min:n});
 d.board.gates.push({x:3,y:3,min:2});
 const state=createGameState(d.board);
 cards.forEach(({swatches,digits,board},design)=>{
  [...swatches,...digits].forEach((el,i)=>{const c=el.getContext('2d');c.clearRect(0,0,el.width,el.height);overlay(c,0,0,el.width,c=>box(c,design,i<3?n:i-2))});
  board.style.width=board.style.height=(8*px)+'px';
  renderDraft(board,d,state,{reduced:true,now:1});
  if(!design)return;
  const bg=document.createElement('canvas');bg.getBoundingClientRect=()=>board.getBoundingClientRect();
  renderDraft(bg,d,state,{reduced:true,now:1},{gimmicks:false,actors:false});
  const u=board.width/8,c=board.getContext('2d');
  for(const t of d.board.tiles.filter(t=>t.catalogId==='object.crate'))overlay(c,t.x,t.y,u,c=>{c.drawImage(bg,t.x*u,t.y*u,u,u,0,0,1,1);box(c,design,n)});
 });
}
const failed=await loadArt();
if(failed.length)document.querySelector('[role=status]').textContent='素材を読み込めませんでした。';
else{draw();document.querySelector('.controls').onchange=draw;document.querySelector('[role=status]').textContent='箱の選定履歴。盤面は静止画です。';document.documentElement.dataset.ready='true'}
