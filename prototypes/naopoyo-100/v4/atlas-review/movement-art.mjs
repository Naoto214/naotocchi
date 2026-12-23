import {approvedMovement} from './approved-movement.mjs';
import {tile} from '../../render.mjs';

export const subjects={
  warp:['ワープ','fixture.warp','月石の門','結晶の門'],
  tunnel:['条件付きの細道','terrain.tunnel','切石の狭門','割れ岩の隙間'],
  burrow:['地下入口・出口','fixture.burrow','石段と坑口','木枠とはしご'],
  oneway:['一方通行','fixture.oneway','片開きの木戸','逆止めの鉄柵']
};
const angles={E:0,S:Math.PI/2,W:Math.PI,N:-Math.PI/2};

export function drawMovement(c,key,design,{role='entrance',direction='E',pair='A'}={}){
  if(design==='approved'){approvedMovement(c,key,{role,direction,pair});return}
  c.save();
  if(design==='old'){
    const params={direction,role,connection:pair};
    if(key==='tunnel')params.max=2;
    tile(c,subjects[key][1],params);c.restore();return;
  }
  c.scale(.01,.01);c.lineJoin='round';c.lineCap='round';
  const first=design==='a',cold=pair==='A',ink='#394549';
  const trim=cold?'#438c99':'#ad7648',shine=cold?'#aef2ed':'#ffe3a3';
  function fill(colors,y1=10,y2=91){
    if(!Array.isArray(colors))return colors;
    const g=c.createLinearGradient(18,y1,38,y2);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function paint(color,edge=ink,width=2){c.fillStyle=fill(color);c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}}
  function path(points,color,edge){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();paint(color,edge)}
  function rect(x,y,w,h,r,color,edge){c.beginPath();c.roundRect(x,y,w,h,r);paint(color,edge)}
  function oval(x,y,rx,ry,color,edge){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);paint(color,edge)}
  function line(points,color,w){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function arch(x,y,w,h,color){
    c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+w/2);c.arc(x+w/2,y+w/2,w/2,Math.PI,2*Math.PI);c.lineTo(x+w,y+h);c.closePath();paint(color);
  }
  function stripe(x,y,w){line([[x,y],[x+w,y]],trim,5);if(!cold)line([[x,y+5],[x+w,y+5]],shine,2)}
  oval(50,88,43,6,'#26333333',null);
  if(key==='warp'){
    if(first){
      arch(13,8,74,78,['#ebe0bc','#8c9990','#677577']);
      for(const [x,y,ex,ey] of [[15,51,25,51],[19,29,28,35],[34,13,39,23],[64,13,60,23],[80,28,72,35],[76,52,85,52]])line([[x,y],[ex,ey]],'#606d68',2);
    }else{
      for(const [x,h] of [[7,46],[18,66],[73,70],[84,43]]){
        path([[x,84],[x-4,91-h],[x+4,80-h],[x+12,92-h],[x+10,85]],['#e6ffff',trim,'#454970']);
        line([[x+4,83-h],[x+5,78]],shine,2);
      }
    }
    const vortex=c.createRadialGradient(52,50,1,49,48,37);
    ['#171e3d','#33285f',trim,shine].forEach((v,i)=>vortex.addColorStop([0,.41,.78,1][i],v));
    c.beginPath();c.ellipse(50,48,first?25:24,35,0,0,2*Math.PI);c.fillStyle=vortex;c.fill();c.strokeStyle=shine;c.lineWidth=3;c.stroke();
    for(let i=0;i<3;i++){c.beginPath();c.ellipse(50,48,10+i*5,15+i*7,.13,2.9+i*.5,5.3+i*.45);c.strokeStyle=i===2?shine:'#aac2e1';c.lineWidth=1.6;c.stroke()}
    rect(12,83,76,6,2,['#b9c6bb','#718380']);stripe(24,86,52);
  }else if(key==='tunnel'){
    if(first){
      arch(5,12,90,75,['#d3c7af','#847d71']);
      arch(34,37,32,49,['#263137','#575348']);
      for(const [y,x] of [[46,7],[62,7],[77,7]]){line([[x,y],[32,y]],'#655f55',2);line([[68,y],[92,y]],'#655f55',2)}
      line([[17,46],[17,62]],'#70685c',2);line([[79,62],[79,77]],'#70685c',2);
      for(const x of [22,37,63,78])line([[x,21],[x*.64+18,36]],'#726d61',2);
    }else{
      rect(11,33,78,52,3,['#605e58','#242c30']);
      path([[4,85],[8,40],[22,17],[43,10],[53,27],[41,45],[46,61],[37,86]],['#dac6a9','#938672','#615d58']);
      path([[57,84],[65,61],[54,44],[67,26],[65,13],[84,22],[96,55],[95,86]],['#d1baa0','#928278','#675e5c']);
      line([[12,51],[23,41],[34,24]],'#e3d4bc',3);line([[70,33],[77,48],[87,56]],'#ac9a84',3);
    }
    path([[44,72],[55,72],[69,89],[32,89]],['#645f57','#d1c3a3'],null);
    c.fillStyle='#fff2d7';c.strokeStyle='#42433b';c.lineWidth=4;c.font='bold 20px sans-serif';c.textAlign='center';c.strokeText('≤2',50,32);c.fillText('≤2',50,32);
  }else if(key==='burrow'){
    const entry=role==='entrance';
    if(entry){
      path([[6,67],[29,29],[94,36],[75,83],[12,82]],['#b89f75','#806a51']);
      path([[16,67],[33,37],[84,42],[69,74]],['#263037','#49423b']);
    }else if(first){
      arch(11,14,78,66,['#c2ab8b','#756955']);
      arch(23,27,54,52,['#292c2b','#51473a']);
      for(const [x,y,ex,ey] of [[16,40,25,44],[30,20,36,30],[67,18,60,29],[85,40,75,44]])line([[x,y],[ex,ey]],'#716756',2);
    }else{
      rect(17,24,66,55,2,['#20282b','#564737']);
      for(const x of [13,75]){
        rect(x,23,12,57,2,['#d0aa77','#7b573c']);
        line([[x+4,30],[x+7,46],[x+4,69]],'#976d4a',1.8);
      }
      rect(9,16,82,13,3,['#daba89','#97704f']);
      line([[17,21],[38,23],[62,20],[81,21]],'#a17c53',2);
    }
    if(first){
      for(let i=0;i<5;i++){
        const w=entry?39-i*5:18+i*9,x=entry?36+i*4:50,y=entry?66-i*5:51+i*7;
        rect(x-w/2,y,w,6,1,['#ccb898','#837563']);line([[x-w/2,y],[x+w/2,y]],'#e6d4b0',2);
      }
      stripe(entry?30:19,entry?33:31,entry?48:10);
    }else{
      const x=entry?40:50,top=entry?28:17;
      for(const dx of [-11,11])line([[x+dx+9,top],[x+dx-6,76]],'#b39165',5);
      for(let i=0;i<5;i++){const y=top+8+i*8,left=x-4-i*2;line([[left,y],[left+19,y]],'#edc991',3.5)}
      stripe(entry?60:20,entry?39:29,16);
    }
    if(entry){
      c.save();c.translate(74,79);c.rotate(angles[direction]);
      path([[-10,-3],[1,-3],[1,-8],[12,0],[1,8],[1,3],[-10,3]],'#fff0cc');c.restore();
    }
  }else{
    c.translate(50,50);c.rotate(angles[direction]);c.translate(-50,-50);
    // A fixed stop catches the leaf when pushed from the reverse side.
    rect(27,12,15,73,3,['#adb2a1','#707a71']);
    if(first){
      path([[37,24],[70,38],[70,80],[37,66]],['#e0bb81','#ad8459','#836242']);
      for(const x of [47,59])line([[x,29+(x-47)*.4],[x,68+(x-47)*.4]],'#94714d',2);
      line([[39,61],[66,42]],'#dfc08c',5);
      rect(31,28,14,6,1,'#657471');rect(31,58,14,6,1,'#657471');
    }else{
      for(const y of [28,47,66]){
        path([[37,y],[76,y+11],[76,y+17],[37,y+7]],['#c5d4cc','#6f8580']);
      }
      line([[68,38],[68,81]],'#596e69',4);
    }
    rect(23,66,13,11,2,'#58635e');
    path([[45,81],[65,81],[65,76],[78,85],[65,93],[65,88],[45,88]],'#e7cc91');
  }
  c.restore();
}
