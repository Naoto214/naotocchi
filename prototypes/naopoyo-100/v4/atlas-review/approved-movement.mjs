import {tile} from '../../render.mjs';

export const movementMaterials=[
  ['warp','fixture.warp','ワープ'],['tunnel','terrain.tunnel','条件付きの細道'],
  ['burrow','fixture.burrow','地下入口・出口'],['oneway','fixture.oneway','一方通行']
];

export function approvedMovement(c,key,{role='entrance',direction='E',pair='A',conditions,marksOnly=false}={}){
  const id=movementMaterials.find(([kind])=>key===kind)[1];
  if(key==='tunnel'||key==='oneway'){tile(c,id,key==='tunnel'?(conditions||{max:2}):{direction});return}
  c.save();
  if(key==='warp'){
    // Omitting the connection draws the original portal without the separate marker.
    if(!marksOnly)tile(c,id,{});
    if(pair==='B'){
      c.scale(.01,.01);
      for(const [radius,width,color] of [[31,8,'#c9985e'],[23,2,'#f2dab4']]){
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(50,49,radius,37,0,0,2*Math.PI);c.stroke();
      }
      const light=c.createLinearGradient(20,12,70,88);
      light.addColorStop(0,'#b98b58');light.addColorStop(1,'#564035');
      c.fillStyle=light;c.beginPath();c.ellipse(50,49,17,28,0,0,2*Math.PI);c.fill();
      c.strokeStyle='#f8eedc';c.lineWidth=2;c.lineCap='round';
      c.stroke(new Path2D('M24 17 L32 25 M28 14 L36 22'));
    }
  }else{
    if(!marksOnly)tile(c,id,{});
    c.scale(.01,.01);
    const ellipse=(y,rx,ry,color)=>{
      c.fillStyle=color;c.beginPath();c.ellipse(50,y,rx,ry,0,0,Math.PI*2);c.fill();
    };
    ellipse(61,34,24,pair==='A'?'#75adb7':'#c49860');
    ellipse(58,26,17,'#243c3c');
    c.strokeStyle=pair==='A'?'#b4dce0':'#efd1a0';c.lineWidth=3;c.lineCap='round';
    c.beginPath();c.moveTo(26,52);c.quadraticCurveTo(50,38,74,52);c.stroke();
    c.fillStyle='#fff9eb';c.font=role==='exit'?'800 21px sans-serif':'bold 24px sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText(role==='exit'?'EXIT':{E:'→',S:'↓',W:'←',N:'↑'}[direction],50,60,49);
  }
  c.restore();
}
