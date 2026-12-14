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
const warp=section('ワープ','同じ対の間を移動する仕掛け。現行のワープの絵と対の色印を維持します。');
sample(warp,'現行 · 同じ対の見本',c=>tile(c,'fixture.warp',{connection:'A'}));
const tunnel=section('地下通路と地中への入口','細道はその場を通る地形。地下入口は指定方向から入り、対の出口へ移る仕掛けです。入口と出口の違いを小さなマスで比べてください。');
sample(tunnel,'条件付きの細道 · 現行',c=>tile(c,'terrain.tunnel',{max:2}));
for(const entrance of [true,false]){
  const role=entrance?'入口':'出口';
  sample(tunnel,role+' · 現行',c=>tile(c,'fixture.burrow',{role:entrance?'entrance':'exit',direction:direction.value,connection:'A'}));
  sample(tunnel,role+' · 土の開口部案（未採用）',c=>{mouth(c,entrance)});
}
const one=section('一方通行','矢印は進入できる方向を示します。現行の矢印を維持し、上下左右を切り替えて確認できます。');
sample(one,'現行 · 進入方向',c=>tile(c,'fixture.oneway',{direction:direction.value}));
function draw(){for(const view of views)view()}
draw();direction.onchange=draw;
document.querySelector('[role=status]').textContent=failed.length?'一部の素材を読み込めませんでした。':'';
