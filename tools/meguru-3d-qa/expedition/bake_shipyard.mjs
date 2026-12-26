// Build the private boatyard's distant silhouette. Hand-authored boards,
// winch and frame profiles retain the changing height of six shore footings.
import fs from 'node:fs/promises';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {createWorldBatch} from '../../../art/coast/city-quarter.mjs';
const target=new URL('../../../art/coast/shipyard-silhouette.mjs',import.meta.url);
const anchors=[[-104,-90],[-104,90],[77,-90],[77,90],[152,136],[221,7]];
function author(heightAt){
  const b=createWorldBatch(T),x=0,z=0,length=368;
  const terrain={sample:heightAt},halfBeam=t=>4+61*Math.sin(Math.PI*t*.765)**.72;
  const rootY=(vx,vz)=>Math.max(-12,terrain.sample(x+vx,z+vz));
  const P=(u,y,v)=>[x+u,y,z+v];
  const box=(u,y,v,w,h,d,c)=>b.box(x+u,y,z+v,w,h,d,c);
  const beam=(a,c,r,t,col,n=7)=>b.bar(P(...a),P(...c),r,t,col,n);
  const quad=(a,c,d,e,col,shade=1)=>b.quad(P(...a),P(...c),P(...d),P(...e),col,shade);
  const keel=u=>38+.053*u+Math.max(0,-u-131)*.28;
  function shell(t,v,side,inset=0){
    const u=(t-.5)*length,h=79+21*(1-t)**2+7*t**3;
    const breadth=(halfBeam(t)-inset)*(.055+.945*Math.sin(v*Math.PI*.47)**.83);
    return [u,keel(u)+v*h,side*breadth];
  }
  const stem=[[-186,keel(-184)+13,0],[-189,66,0],[-187,101,0],[-180,141,0]];
  const wy=rootY(152,136),table=wy+56,cy=rootY(221,7);
  const cv=(u,v)=>[152+u*58,wy+107+v*6+8*u*u+5*v*v,136+v*32];
  // Across the channel, keep the open repair cut, colour bands, sloping bows,
  // lifting frame and canvas in silhouette. No change in opacity at either LOD.

  const sections=[0,2/23,7/23,11/23,16/23,20/23,1];
  const layers=[0,4/13,8/13,11/13,12/13,1];
  const bands=['#9e6a57','#a78664','#537c79','#d9ceb2','#bc8f61'];
  for(const side of [-1,1])for(let i=0;i<sections.length-1;i++)for(let j=0;j<5;j++){
    if(side<0 && i>=2 && i<=3 && j===2)continue;
    const a=sections[i],c=sections[i+1],v=layers[j],w=layers[j+1];
    quad(shell(a,v,side),shell(c,v,side),shell(c,w,side),shell(a,w,side),bands[j]);
  }
  for(let j=0;j<5;j++){
    const v=layers[j],w=layers[j+1];quad(shell(1,v,-1),shell(1,v,1),shell(1,w,1),shell(1,w,-1),bands[j]);
  }
  for(const t of [.18,.32,.40,.49,.58,.67,.79,.9])for(const side of [-1,1]){
    const a=shell(t,.37,side,5),c=shell(t,.98,side,5);
    beam(a,c,3.8,3.5,'#bc9d76',4);
  }
  for(const a of [-104,77])for(const side of [-1,1]){
    const v=side*90;beam([a,rootY(a,v),v],[a,214,side*11],6,5,'#91816a',4);
    box(a,rootY(a,v)-3,v,27,10,24,'#8d8576');
  }
  beam([-122,206,0],[98,206,0],7.3,7.3,'#8e7257',4);
  for(const u of [-121,-44,37,111]){
    const yy=keel(u),w=halfBeam(u/length+.5);
    box(u,yy-12,0,15,10,2*w+31,'#7c6048');
    for(const side of [-1,1]){
      beam([u,yy-13,side*(w+12)],[u,yy+31,side*w*.79],4.8,4.5,'#866b53',4);
      box(u,yy-21,side*36,15,11,20,'#77634e');
    }
  }
  for(let i=1;i<stem.length;i++)beam(stem[i-1],stem[i],4.3,3.5,'#957455',5);
  for(const u of [101,204])for(const v of [111,162])beam([u,wy,v],[u,wy+112,v],2.7,2.7,'#8d795e',4);
  for(const u of [-1,0])for(const v of [-1,0])quad(cv(u,v),cv(u+1,v),cv(u+1,v+1),cv(u,v+1),'#bead91');
  // At player eye height the sleepers, rigging and bench are an important
  // part of the outline, even when their individual timber faces are subpixel.
  for(let i=0;i<=20;i++){
    const u=-219+i*23,y=-4+.054*u;
    quad([u-4.5,y+7,-70],[u+4.5,y+7,-70],[u+4.5,y+7,70],[u-4.5,y+7,70],'#8d765e');
    quad([u,y,-70],[u,y,70],[u,y+7,70],[u,y+7,-70],'#806e57');
  }
  for(const side of [-1,1]){
    beam([-223,-6,side*42],[242,19,side*42],3.5,3.5,'#5e6965',4);
    for(const a of [-104,77])beam([a,116,side*43],[a,164,-side*27],3.1,3.1,'#a48c6f',4);
    for(const a of [-75,45]){
      beam([a,205,0],[a,169,side*3],1.9,1.9,'#b7a784',4);
      beam([a,169,side*3],shell(a/length+.5,.80,side,-3),1.7,1.7,'#c7b58c',3);
    }
  }
  for(const a of [109,195])for(const v of [121,151])box(a,wy,v,6,56,7,'#8b7358');
  box(152,table,136,102,5,37,'#c2a580');
  box(221,cy,7,39,9,51,'#8f8070');
  box(221,cy+9,7,19,36,38,'#796b59');
  beam([221,cy+32,-19],[221,cy+32,34],15,15,'#a08e6f',6);

  return b.finish();
}
const base=author(()=>0),positions=base.attributes.position.array,colors=base.attributes.color.array;
const raised=anchors.map(([a,b])=>author((x,z)=>x===a&&z===b?12:0).attributes.position.array);
const corners=[],faces=[],palette=[],cornerMap=new Map(),colorMap=new Map();
function take(array,map,key,value){
  if(map.has(key))return map.get(key);
  const ix=array.length;array.push(value);map.set(key,ix);return ix;
}
for(let i=0;i<positions.length;i+=9){
  const color=Array.from(colors.slice(i,i+3)),shade=take(palette,colorMap,color.join(','),color);
  const ids=[];
  for(let j=i;j<i+9;j+=3){
    let pick=-1,weight=0;
    for(let n=0;n<raised.length;n++){
      const factor=(raised[n][j+1]-positions[j+1])/12;
      if(factor>weight+.004){pick=n;weight=factor;}
    }
    const anchor=pick<0?0:(pick+1)*32+Math.round(Math.min(1,weight)*31);
    const corner=[0,1,2].map(k=>Math.round(positions[j+k]*8)).concat(anchor);
    ids.push(take(corners,cornerMap,corner.join(','),corner));
  }
  faces.push([...ids,shade]);
}
if(palette.length>255||corners.length>65535)throw Error('Unrepresentable boatyard buffer');
const buffer=Buffer.alloc(5+corners.length*7+faces.length*7+palette.length*3);
let p=0;const u16=x=>{buffer.writeUInt16LE(x,p);p+=2;};
u16(corners.length);u16(faces.length);buffer[p++]=palette.length;
for(const [x,y,z,a] of corners){for(const v of [x,y,z]){buffer.writeInt16LE(v,p);p+=2;}buffer[p++]=a;}
for(const color of palette)for(const c of color)buffer[p++]=c;
for(const [a,b,c,s] of faces){u16(a);u16(b);u16(c);buffer[p++]=s;}
const packed=buffer.toString('base64');
const src=await fs.readFile(target,'utf8');
const out=src.replace(/const hullData='[^']*';/,`const hullData='${packed}';`);
if(process.argv.includes('--check')){if(out!==src)throw Error('Stale boatyard silhouette');}
else await fs.writeFile(target,out);
console.log(JSON.stringify({points:corners.length,palette:palette.length,triangles:faces.length,packedBytes:buffer.length}));
