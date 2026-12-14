import {tile, loadArt} from '../../render.mjs';

const fixtures = [
  ['fixture.plate.hold','床スイッチ','木目を通した細長い踏板','浅いくぼみにはめた円い踏石'],
  ['fixture.plate.weight','重量スイッチ','厚い計量台と前面の針','鉄の秤皿と中央の支点'],
  ['fixture.door','連動扉','左右に引き込む板戸','上に引き上げる鉄格子']
];

function illustration(c,kind,design,on) {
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
  const drop=on?8:0;
  if(kind===0){
    if(wood){
      rect(9,49,82,24,6,dark);rect(13,38+drop,74,19,4,light);
      line(20,43+drop,48,43+drop,'#b69061');line(60,52+drop,77,52+drop,'#b69061');
    }else{
      oval(50,59,39,18,dark);oval(50,47+drop,31,14,light);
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
      const end=on?38:78;
      for(const x of [27,41,55,69])rect(x,24,5,end-24,1,light);
      rect(22,end-4,56,5,1,light);
    }
    rect(43,14,14,5,2,accent);
  }
}

const failures=await loadArt();
const views=[];
fixtures.forEach(([id,name,...notes],kind)=>{
  const section=document.createElement('section'), heading=document.createElement('h2'), row=document.createElement('div');
  heading.textContent=name;row.className='row';section.append(heading,row);document.querySelector('#studies').append(section);
  ['現行','候補A · 木工','候補B · 石と鉄'].forEach((title,design)=>{
    const card=document.createElement('article');card.innerHTML='<h3></h3><div class="samples"></div><p></p>';
    card.firstChild.textContent=title;card.lastChild.textContent=design?notes[design-1]:'現在の図鑑イラスト';row.append(card);
    for(const px of [96,36,48]){
      const fig=document.createElement('figure'),canvas=document.createElement('canvas'),cap=document.createElement('figcaption');
      cap.textContent=px+'px';canvas.width=canvas.height=px*2;canvas.style.width=canvas.style.height=px+'px';
      fig.append(canvas,cap);card.children[1].append(fig);
      views.push(on=>{
        const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.save();
        const scale=canvas.width/(design?100:1);c.scale(scale,scale);
        if(design)illustration(c,kind,design,on);
        else tile(c,id,kind===1?{active:on,exact:2}:{active:on});
        c.restore();
      });
    }
  });
});
const phase=document.querySelector('#phase');
function draw(){for(const view of views)view(phase.selectedIndex===1)}
phase.onchange=draw;draw();
document.querySelector('[role=status]').textContent=failures.length?'一部素材を読み込めませんでした。':'比較用の未採用候補です。';
