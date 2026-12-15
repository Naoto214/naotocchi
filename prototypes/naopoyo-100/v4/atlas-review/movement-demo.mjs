import {createGameState,gameMove} from '../../engine.mjs';
import {drawActors} from '../../../naopoyo-chapter1/render.mjs';
import {ground} from '../worlds.mjs';
import {drawMovement,subjects} from './movement-art.mjs';

const vectors={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]};
function sequence(key,direction,pair,blocked){
  const [dx,dy]=vectors[direction], origin=[3,3], far=[5,5];
  const step=blocked && key==='oneway'?-1:1;
  const actor={id:'visitor',species:'dog',level:blocked && key==='tunnel'?3:1,
    x:origin[0]-2*dx*step,y:origin[1]-2*dy*step};
  const paired=key==='warp'||key==='burrow';
  const tiles=[{catalogId:subjects[key][1],x:3,y:3,params:{orientation:direction}}];
  if(key==='tunnel')tiles[0].params.max=2;
  if(paired){
    tiles[0].params={orientation:direction,pairId:pair,role:'entrance'};
    tiles.push({catalogId:subjects[key][1],x:far[0],y:far[1],params:{pairId:pair,role:'exit'}});
  }
  const walls=[];
  for(let i=0;i<8;i++)walls.push([i,0],[i,7]);
  for(let j=1;j<7;j++)walls.push([0,j],[7,j]);
  const actors=[actor];
  if(blocked && paired)actors.push({id:'occupant',species:'frog',level:1,x:5,y:5});
  const state=createGameState({w:8,h:8,walls,actors,tiles});
  const frames=[];
  function frame(message,cast=state.actors){frames.push({message,actors:structuredClone(cast)})}
  frame('開始 · 犬が仕掛けに近づきます。');
  for(let i=0;i<3;i++){
    const result=gameMove(state,'visitor',dx*step,dy*step);
    if(!result.ok){
      frame(key==='tunnel'?'段階3は細道に入れず、手前で止まります。':'逆側からは柵に入れず、手前で止まります。');break;
    }
    const warp=result.events.find(e=>e.type==='warp');
    if(warp){
      frame(key==='warp'?'門の光に入ります。':'指定方向から地下入口に入ります。',
        state.actors.map(a=>a.id==='visitor'?{...a,...warp.from}:a));
      frame(key==='warp'?'同じ仕上げの門から現れます。':'対になる坑口から地表に出ます。');
    }else if(i===1 && paired && blocked){
      frame('相棒が転送先にいるため、入口にとどまります。');break;
    }else frame(i===0?'仕掛けの手前まで移動しました。':i===1?'条件に合い、仕掛けのマスに入ります。':'次のマスへ進みました。');
  }
  return {frames,walls,tiles};
}

export function setupDemo(){
  const el=id=>document.getElementById(id);
  const subject=el('subject'),design=el('design'),scenario=el('scenario'),canvas=el('demo');
  let scene,index=0,timer=null;
  for(const [id,[name]] of Object.entries(subjects))subject.add(new Option(name,id));
  function paint(){
    const px=Number(el('size').value),width=8*px;
    canvas.style.width=canvas.style.height=width+'px';canvas.width=canvas.height=width*2;
    const c=canvas.getContext('2d');c.scale(px*2,px*2);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)ground(c,'forest',scene.walls.some(([a,b])=>a===x && b===y),x,y);
    for(const t of scene.tiles){
      c.save();c.translate(t.x,t.y);drawMovement(c,subject.value,design.value,{role:t.params.role,direction:el('direction').value,pair:el('pair').value});c.restore();
    }
    c.setTransform(2,0,0,2,0,0);
    drawActors(c,scene.frames[index],null,px,width,[],1,true);
    el('caption').textContent=(index+1)+' / '+scene.frames.length+'　'+scene.frames[index].message;
    el('next').disabled=index===scene.frames.length-1;
  }
  function stop(){clearInterval(timer);timer=null;el('play').textContent='再生'}
  function reset(){stop();index=0;scene=sequence(subject.value,el('direction').value,el('pair').value,scenario.value==='blocked');paint()}
  function changeSubject(){
    const [,,a,b]=subjects[subject.value];design.replaceChildren(new Option('採用済み','approved'),new Option(a,'a'),new Option(b,'b'),new Option('現行','old'));
    const blocked={warp:'転送先に相棒',burrow:'出口に相棒',tunnel:'段階3 · 条件外',oneway:'逆向きに進入'};
    scenario.replaceChildren(new Option('通れる例','pass'),new Option(blocked[subject.value],'blocked'));reset();
  }
  function advance(){if(index<scene.frames.length-1)index++;paint();if(index===scene.frames.length-1)stop()}
  el('play').onclick=()=>{if(timer){stop();return}if(index===scene.frames.length-1)reset();el('play').textContent='一時停止';advance();if(index<scene.frames.length-1)timer=setInterval(advance,850)};
  el('next').onclick=()=>{stop();advance()};el('reset').onclick=reset;
  subject.onchange=changeSubject;scenario.onchange=reset;design.onchange=paint;el('size').onchange=paint;
  for(const id of ['direction','pair'])el(id).addEventListener('change',reset);
  changeSubject();
}
