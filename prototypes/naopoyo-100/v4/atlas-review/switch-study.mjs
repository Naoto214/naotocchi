import {tile, loadArt} from '../../render.mjs';

import {renderDraft} from '../v6/render.mjs';
import {drawActors} from '../../../naopoyo-chapter1/render.mjs';
import {crateScene,paintCrate} from './crate-art.mjs';

const fixtures = [
  ['fixture.plate.hold','床スイッチ','木目を通した細長い踏板','浅いくぼみにはめた円い踏石'],
  ['fixture.plate.weight','重量スイッチ','厚い計量台と前面の針','鉄の秤皿と中央の支点'],
  ['fixture.door','連動扉','左右に引き込む板戸','上に引き上げる鉄格子']
];

function illustration(c,kind,design,on,flags={}) {
  c.lineWidth=2.4;
  c.lineJoin='round';
  c.strokeStyle='#49473c';
  const wood=design===1;
  const dark=wood?'#826344':'#536568', light=wood?'#deb77e':'#aab8b3';
  const accent=on?'#a2cc84':'#c59156';
  function rect(x,y,w,h,r,color){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();c.stroke();
  }
  function oval(x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();c.stroke();
  }
  function line(x,y,endX,endY,color='#655844'){
    c.beginPath();c.moveTo(x,y);c.lineTo(endX,endY);c.strokeStyle=color;c.stroke();c.strokeStyle='#49473c';
  }
  const lit=flags.signal && on;
  const drop=on?(lit?15:8):0;
  if(kind===0){
    if(wood){
      rect(9,49,82,24,6,dark);rect(13,38+drop,74,19,4,light);
      line(20,43+drop,48,43+drop,'#b69061');line(60,52+drop,77,52+drop,'#b69061');
    }else{
      oval(50,59,39,18,lit?'#9ce5bd':dark);oval(50,47+drop,31,14,light);
    }
    rect(43,67,14,4,2,accent);
  }else if(kind===1){
    rect(17,60,66,20,5,dark);
    if(wood){
      rect(22,47,9,18,2,'#756e63');rect(69,47,9,18,2,'#756e63');
      rect(10,32+drop,80,18,3,light);
      oval(50,68,13,9,'#f3e4c8');line(50,70,on?58:43,63);
    }else{
      rect(45,43,10,23,2,'#7c8988');oval(50,37+drop,39,13,dark);oval(50,33+drop,38,11,light);
      rect(27,66,46,6,3,'#364a4b');oval(on?64:35,69,4,4,accent);
    }
  }else{
    rect(12,12,76,77,4,dark);rect(21,22,58,60,1,'#35433d');
    if(wood){
      for(const x of [22,on?69:51]){
        const w=on?9:27;rect(x,24,w,55,2,light);
        line(x+4,29,x+w-4,73);rect(x+2,46,w-4,5,1,dark);
      }
    }else{
      const end=lit?29:on?38:78;
      if(lit)c.clearRect(23,30,54,50);
      for(const x of [27,41,55,69])rect(x,24,5,end-24,1,light);
      rect(22,end-4,56,5,1,light);
    }
    rect(43,14,14,5,2,accent);
  }
  if(flags.signal && kind!==0){
    const x=kind===1?69:80, y=kind===1?70:81;
    oval(x,y,7,7,lit?'#adffc3':'#414f50');
    if(lit)oval(x-1,y-1,2.5,2.5,'#fff9be');
  }
  if(flags.mark){
    const x=kind===2?50:kind===1?37:50;
    const y=kind===2?17:kind===1?70:47+drop;
    rect(x-16,y-14,32,28,kind===1?3:8,lit?'#baf2bf':'#f2e7c9');
    c.fillStyle='#233635';c.font='bold 26px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(kind===1?weight.value:link.value,x,y+1);
  }
}

const weight=document.querySelector('#weight'), link=document.querySelector('#link');
const phase=document.querySelector('#phase');
const views=[];
function sample(parent,px,label,paint){
  const fig=document.createElement('figure'),canvas=document.createElement('canvas'),cap=document.createElement('figcaption');
  canvas.width=canvas.height=px*2;
  canvas.style.width=canvas.style.height=px+'px';
  cap.textContent=label;fig.append(canvas,cap);parent.append(fig);
  views.push(on=>{
    const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
    c.save();c.scale(canvas.width,canvas.height);paint(c,on);c.restore();
  });
}
const failures=await loadArt();
const lineup=document.querySelector('#lineup');
sample(lineup,48,'木箱',c=>paintCrate(c,Number(weight.value)));
function simple(c,kind,on,style){
  const y=(kind===0?51:42)+(on?3:0);
  function shape(path,fill){
    c.beginPath();path();c.fillStyle=fill;c.fill();c.lineWidth=2.5;c.strokeStyle='#475754';c.stroke();
  }
  const oval=(x,y,rx,ry,fill)=>shape(()=>c.ellipse(x,y,rx,ry,0,0,Math.PI*2),fill);
  const rect=(x,y,w,h,r,fill)=>shape(()=>c.roundRect(x,y,w,h,r),fill);
  const pressedStudy=style==='press';
  const body=style==='body' || pressedStudy;
  const activeBody=body && on;
  let markY=y;
  if(pressedStudy && kind<2){
    const floor=kind===0;
    const face=on?'#a7e7ac':'#bac7bf';
    const edge=on?'#74ae83':'#657574';
    if(floor){
      oval(50,67,47,21,'#63716e');
      markY=on?65:40;
      // The stone's lower rim stays in the socket as its exposed side shortens.
      shape(()=>{
        c.moveTo(7,markY);c.lineTo(7,65);
        c.ellipse(50,65,43,18,0,Math.PI,0,true);
        c.lineTo(93,markY);c.closePath();
      },edge);
      oval(50,markY,43,18,face);
    }else{
      rect(14,73,72,12,4,'#677677');
      markY=on?53:28;
      const stemTop=markY+10;
      rect(43,stemTop,14,74-stemTop,2,'#84928e');
      oval(50,markY+4,47,17,edge);
      oval(50,markY,47,17,face);
    }
  }else if(kind<2){
    if(kind===1){
      rect(22,68,56,11,3,'#677677');rect(45,48,10,22,2,'#84928e');
    }
    // Leave the plate shoulders visible beside an opaque crate or character.
    const radius=body?47:39;
    oval(50,y+5,radius,20,activeBody?'#74ae83':'#657574');
    oval(50,y,radius,20,activeBody?'#a7e7ac':'#bac7bf');
  }else{
    c.fillStyle='#c7c9b8';c.fillRect(20,19,60,66);
    const frame=activeBody?'#96d7a0':'#586867';
    rect(12,10,9,79,2,frame);rect(79,10,9,79,2,frame);
    rect(12,10,76,9,2,activeBody?'#b3e8b6':'#788783');
    const bottom=on?30:79;
    for(const x of [25,39,55,69])rect(x,18,6,bottom-18,1,'#a7b5ae');
    rect(21,bottom-4,58,5,1,'#9baaa3');
    // The inscription sits on the fixed stone sill, visible through the open gate.
    markY=51;
  }
  const glyph=kind===1?weight.value:link.value;
  c.font='800 37px sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.lineWidth=on && style==='halo'?8:3;
  c.strokeStyle=on && style==='halo'?'#bcf5bb':on && style==='ink'?'#28483a':'#d5ded1';
  c.fillStyle=on && style==='ink'?'#99f394':'#324840';
  c.strokeText(glyph,50,markY+2);c.fillText(glyph,50,markY+2);
}

function fixture(c,kind,on,design){
  c.scale(.01,.01);
  if(design==='previous')illustration(c,kind,2,on,{mark:true,signal:true});
  else simple(c,kind,on,design);
}
const variants=[
  ['前回のB改善案','previous'],['中央に直描き · 文字色','ink'],['中央に直描き · 文字の周囲','halo'],['中央に直描き · 本体色','body']
];
fixtures.forEach(([id,name,woodNote],kind)=>{
  const section=document.createElement('section'), heading=document.createElement('h2'), row=document.createElement('div');
  heading.textContent=name;row.className='row';section.append(heading,row);document.querySelector('#studies').append(section);
  sample(lineup,48,name,(c,on)=>fixture(c,kind,on,'body'));
  function card(parent,title,paint){
    const article=document.createElement('article'),h=document.createElement('h3'),samples=document.createElement('div');
    samples.className='samples';h.textContent=title;article.append(h,samples);parent.append(article);
    for(const px of [96,36,48])sample(samples,px,px+'px',paint);
  }
  for(const [title,design] of variants)card(row,title,(c,on)=>fixture(c,kind,on,design));
  if(kind<2)card(row,'本体色＋沈み込み強調',(c,on)=>fixture(c,kind,on,'press'));
  const history=document.querySelector('#history');
  card(history,name+' · 現行',(c,on)=>tile(c,id,kind===1?{active:on,exact:Number(weight.value)}:{active:on}));
  for(const [title,design,flags] of [[woodNote,1,{}],['B原案',2,{}],['数字・対応印',2,{mark:true}],['作動表示',2,{signal:true}]]){
    card(history,name+' · '+title,(c,on)=>{c.scale(.01,.01);illustration(c,kind,design,on,flags)});
  }
});
const scene=crateScene(),board=document.querySelector('#scene');
const cover=document.querySelector('#cover'),design=document.querySelector('#design'),cell=document.querySelector('#cell');
function drawBoard(on){
  const px=Number(cell.value);board.style.width=board.style.height=8*px+'px';
  renderDraft(board,scene.d,scene.state,{now:1,reduced:true},{gimmicks:false,actors:false});
  const c=board.getContext('2d'),unit=board.width/8;
  const sprite=document.createElement('canvas');sprite.width=sprite.height=unit;
  const layer=sprite.getContext('2d');
  for(const [kind,x] of [2,4,6].entries()){
    layer.setTransform(1,0,0,1,0,0);layer.clearRect(0,0,unit,unit);
    layer.setTransform(unit,0,0,unit,0,0);fixture(layer,kind,on,design.value);
    c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(sprite,x*unit,3*unit);c.restore();
    if(kind===2 || cover.value==='empty')continue;
    c.save();
    if(cover.value==='crate'){
      c.setTransform(unit,0,0,unit,x*unit,3*unit);paintCrate(c,Number(weight.value));
    }else{
      c.setTransform(1,0,0,1,0,0);
      drawActors(c,{actors:[{...scene.state.actors[0],x,y:3}]},null,unit,board.width,[],1,true);
    }
    c.restore();
  }
}
function draw(){const on=phase.selectedIndex===1;for(const view of views)view(on);drawBoard(on)}
for(const control of [phase,weight,link,cover,design,cell])control.onchange=draw;
draw();
document.querySelector('[role=status]').textContent=failures.length?'一部素材を読み込めませんでした。':'イラスト選定用の静止画です。';
