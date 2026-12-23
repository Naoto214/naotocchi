import {drawMovement,subjects} from './movement-art.mjs';
import {setupDemo} from './movement-demo.mjs';
import {loadArt,tile} from '../../render.mjs';
const direction=document.querySelector('#direction'),views=[];
function mouth(c,entrance){
  // An earth bank surrounds the opening. Steps at the exit reach the surface.
  function oval(x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=color;c.fill();
  }
  oval(.5,.64,.43,.23,'#826647');oval(.5,.57,.40,.24,'#c9a06b');
  oval(.5,.53,.31,.17,'#403e35');
  // Preserve the existing connection-A colour in both endpoint examples.
  oval(.84,.20,.078,.078,'#203f46');oval(.84,.20,.065,.065,'#96cbe9');
  if(entrance){
    c.save();c.translate(.5,.54);c.rotate({E:0,W:Math.PI,S:Math.PI/2,N:-Math.PI/2}[direction.value]);
    c.fillStyle='#ffebbb';c.beginPath();c.moveTo(-.14,-.04);c.lineTo(.03,-.04);
    c.lineTo(.03,-.12);c.lineTo(.17,0);c.lineTo(.03,.12);c.lineTo(.03,.04);c.lineTo(-.14,.04);c.fill();c.restore();
  }else{
    for(let i=0;i<3;i++){
      const width=.17+i*.085,y=.51+i*.085;
      c.fillStyle='#806d53';c.fillRect(.5-width/2,y,width,.08);
      c.fillStyle='#e2c49a';c.fillRect(.5-width/2,y,width,.045);
    }
  }
}
const failed=await loadArt();
function section(title,description){
  const s=document.createElement('section'),h=document.createElement('h2'),p=document.createElement('p'),row=document.createElement('div');
  h.textContent=title;p.textContent=description;row.className='row';s.append(h,p,row);document.querySelector('#studies').append(s);return row;
}
function sample(row,name,paint){
  const article=document.createElement('article'),h=document.createElement('h3'),sizes=document.createElement('div');
  h.textContent=name;sizes.className='sizes';article.append(h,sizes);row.append(article);
  for(const px of [96,36,48]){
    const f=document.createElement('figure'),canvas=document.createElement('canvas'),cap=document.createElement('figcaption');
    cap.textContent=px+'px';canvas.width=canvas.height=2*px;canvas.style.width=canvas.style.height=px+'px';f.append(canvas,cap);sizes.append(f);
    views.push(()=>{const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.save();c.scale(canvas.width,canvas.height);paint(c);c.restore()});
  }
}
const pair=document.querySelector('#pair');
const descriptions={
  warp:'対になる門の内側と敷居に同じ光を通しています。',
  tunnel:'石組みの開口と岩の割れ目。見本は段階2以下で通れる細道です。',
  burrow:'入口は地面に開いた穴、出口は正面から見える坑口。石や梁の帯で対を合わせます。',
  oneway:'蝶番と逆開きを止める支えを持つ扉・柵。根元の矢印が進入方向です。'
};
for(const [key,[name,,a,b]] of Object.entries(subjects)){
  const row=section(name,descriptions[key]);
  for(const role of key==='burrow'?['entrance','exit']:['entrance']){
    const prefix=key==='burrow'?(role==='entrance'?'入口 · ':'出口 · '):'';
    for(const [design,title] of [['old','現行'],['a',a],['b',b]]){
      sample(row,prefix+title,c=>drawMovement(c,key,design,{role,direction:direction.value,pair:pair.value}));
    }
    if(key==='burrow')sample(row,prefix+'前回の開口部案（履歴・対A）',c=>mouth(c,role==='entrance'));
  }
}
sample(document.querySelector('#exit-samples'),'採用済み · 地下出口',c=>drawMovement(c,'burrow','approved',{role:'exit',pair:pair.value}));
const air=document.querySelector('#air-samples');
sample(air,'採用済み · 現行',c=>tile(c,'field.updraft',{}));
sample(air,'不採用履歴 · 巻き上がる葉',c=>{
  c.strokeStyle='#4e929c';c.lineWidth=.044;c.lineCap='round';
  for(const [x,y] of [[.30,.33],[.53,.15],[.72,.37]]){
    c.beginPath();c.moveTo(x-.12,.83);c.bezierCurveTo(x+.18,.74,x-.16,.54,x,y);c.stroke();
  }
  for(const [x,y,angle] of [[.36,.54,-.6],[.57,.24,-1.05]]){
    c.save();c.translate(x,y);c.rotate(angle);c.fillStyle='#a9c982';c.strokeStyle='#57764b';c.lineWidth=.018;
    c.beginPath();c.moveTo(-.12,0);c.quadraticCurveTo(0,-.13,.14,0);c.quadraticCurveTo(0,.10,-.12,0);c.fill();c.stroke();c.restore();
  }
});
function draw(){for(const view of views)view()}
draw();direction.addEventListener('change',draw);pair.addEventListener('change',draw);
setupDemo();
document.querySelector('[role=status]').textContent=failed.length?'一部の素材を読み込めませんでした。':'移動系は採用済み。上昇気流は現行絵を採用しました。';
