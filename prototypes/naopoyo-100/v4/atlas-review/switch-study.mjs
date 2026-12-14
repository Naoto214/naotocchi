import {tile, loadArt} from '../../render.mjs';

import {paintCrate} from './crate-art.mjs';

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
const variants=[
  ['現行',0,{}],['B原案 · 石と鉄',2,{}],['B＋数字・対応印',2,{mark:true}],
  ['B＋作動表示',2,{signal:true}],['B＋数字・対応印＋作動表示',2,{mark:true,signal:true}]
];
fixtures.forEach(([id,name,woodNote],kind)=>{
  const section=document.createElement('section'), heading=document.createElement('h2'), row=document.createElement('div');
  heading.textContent=name;row.className='row';section.append(heading,row);document.querySelector('#studies').append(section);
  function paint(c,on,design,flags){
    if(!design){tile(c,id,kind===1?{active:on,exact:Number(weight.value)}:{active:on});return}
    c.scale(.01,.01);illustration(c,kind,design,on,flags);
  }
  sample(lineup,48,name,(c,on)=>paint(c,on,2,{mark:true,signal:true}));
  for(const [title,design,flags] of [...variants,[name+' · '+woodNote,1,{}]]){
    const card=document.createElement('article'),h=document.createElement('h3'),samples=document.createElement('div');
    samples.className='samples';h.textContent=title;card.append(h,samples);
    (design===1?document.querySelector('#history'):row).append(card);
    for(const px of [96,36,48])sample(samples,px,px+'px',(c,on)=>paint(c,on,design,flags));
  }
});
function draw(){for(const view of views)view(phase.selectedIndex===1)}
for(const control of [phase,weight,link])control.onchange=draw;
draw();
document.querySelector('[role=status]').textContent=failures.length?'一部素材を読み込めませんでした。':'イラスト選定用の静止画です。';
