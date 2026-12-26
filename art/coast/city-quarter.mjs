import {indexCityQuads} from './quad-indices.mjs';
// A surveyed street lives in the coastal scene. Walls, counters and open
// storefronts use the same parcel dimensions as movement and the atlas.
function atlas(T) {
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d');
  // White cells multiply the linear vertex tint. The sign cells are printed
  // once for the whole town, including the footboard on the river crossing.
  const signs=['庄内川駅','こむぎのパン','川辺の喫茶','花 と 魚','時計の丘','庄内川','商 店 街'];
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  // Hand-sized texture samples repeat per architectural face. Brick joints,
  // roof laps, timber grain and quarried stone read across the street.
  const surface=(slot,base,draw)=>{
    const x=slot%4*256,y=Math.floor(slot/4)*128;
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,256,128);g.clip();
    g.fillStyle=base;g.fillRect(0,0,256,128);draw(g);
    for(let i=0;i<3500;i++){
      g.fillStyle=i%2?'rgba(255,255,244,.09)':'rgba(49,41,36,.09)';
      g.fillRect(seed(i,slot)*256,seed(slot+1,i+5)*128,1+2*seed(i+25,1),1);
    }g.restore();
  };
  surface(0,'#a99786',ctx=>{for(let row=-1;row<13;row++)for(let i=-1;i<9;i++){
    const x=i*34+(row%2)*17,y=row*11,k=seed(i,row)*29;
    ctx.fillStyle='rgb('+[188+k,162+k*.83,144+k*.65].map(Math.floor)+')';ctx.fillRect(x+1,y+1.5,32,9);
    ctx.fillStyle='rgba(255,244,209,.24)';ctx.fillRect(x+2,y+2,30,1);
  }});
  surface(1,'#aa9d8c',ctx=>{for(let j=0;j<7;j++)for(let i=-1;i<13;i++){
    const x=i*23+(j%2)*11,y=j*21,k=seed(i,j+8)*41;
    ctx.fillStyle='rgb('+[175+k,170+k,164+k].map(Math.floor)+')';ctx.fillRect(x+1,y+1,22,18);
    ctx.fillStyle='rgba(65,62,58,.22)';ctx.fillRect(x+1,y+17,22,3);
  }});
  surface(2,'#e2d6bc',ctx=>{for(let i=0;i<135;i++){ctx.strokeStyle=i%3?'rgba(102,76,50,.14)':'rgba(255,255,234,.24)';
    const y=seed(i,3)*128;ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(88,y+seed(i,8)*11-5,164,y-4,256,y+2);ctx.stroke();}
    ctx.fillStyle='rgba(54,49,39,.38)';for(let i=0;i<128;i+=20)ctx.fillRect(0,i,256,1.6);
  });
  surface(3,'#98978d',ctx=>{for(let j=0;j<8;j++)for(let i=-1;i<9;i++){
    const x=i*34+(j%2)*17,y=j*17,k=seed(i+28,j)*49;
    ctx.fillStyle='rgb('+[166+k,162+k,151+k].map(Math.floor)+')';ctx.beginPath();
    ctx.roundRect(x+1.4,y+1,32,15,2.6);ctx.fill();
  }});
  surface(4,'#f5ecd9',ctx=>{for(let i=0;i<32;i++){ctx.fillStyle='rgba(151,137,112,.045)';
    ctx.beginPath();ctx.arc(256*seed(i,7),128*seed(i,2),18+seed(i,10)*35,0,6.29);ctx.fill();}});
  surface(5,'#dedfbb',ctx=>{for(let i=0;i<140;i++){
    const x=seed(i+3,4)*256,y=seed(5,i)*128;
    ctx.fillStyle=i%3?'rgba(128,138,97,.24)':'rgba(255,246,199,.26)';
    ctx.beginPath();ctx.ellipse(x,y,2+4*seed(i,6),2.6,seed(i,8)*3,0,6.29);ctx.fill();
  }});
  // Both cells occupy the unused half of the second atlas row. The crowns
  // receive one set of painted leaf clusters whatever direction they are seen from.
  surface(6,'#e5e6c9',ctx=>{
    for(let n=0;n<260;n++){
      const x=seed(n,17)*262-3,y=seed(n,22)*135-4,r=2+5*seed(n,32),turn=seed(n,81)*6.28;
      ctx.fillStyle=n%3?'rgba(51,67,34,.26)':'rgba(255,251,210,.74)';
      ctx.beginPath();ctx.ellipse(x,y,r,r*.45,turn,0,6.29);ctx.fill();
    }
  });
  surface(7,'#c8b795',ctx=>{
    const sky=ctx.createLinearGradient(0,0,0,128);
    sky.addColorStop(0,'#c7d8cf');sky.addColorStop(.48,'#8bafb0');
    sky.addColorStop(.56,'#8a9390');sky.addColorStop(1,'#665c51');
    ctx.fillStyle=sky;ctx.fillRect(0,0,256,128);
    for(let side=0;side<2;side++){
      ctx.save();if(side){ctx.translate(256,0);ctx.scale(-1,1);}
      ctx.fillStyle='#e5d8b7';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(62,0);
      ctx.quadraticCurveTo(49,34,23,74);ctx.lineTo(44,128);ctx.lineTo(0,128);ctx.fill();
      ctx.strokeStyle='#aa9a7d';ctx.beginPath();ctx.moveTo(35,2);ctx.lineTo(15,73);ctx.lineTo(22,128);ctx.stroke();ctx.restore();
    }
    ctx.fillStyle='rgba(253,244,207,.19)';ctx.beginPath();ctx.moveTo(99,0);ctx.lineTo(122,0);ctx.lineTo(166,128);ctx.lineTo(145,128);ctx.fill();
  });
  g.fillStyle='#fff';g.fillRect(1014,0,10,10);
  signs.forEach((s,i)=>{
    const x=(i%4)*256,y=256+Math.floor(i/4)*128;
    g.fillStyle=i===1?'#8b4b38':i===3?'#824e43':'#285454';g.fillRect(x,y,256,128);
    g.strokeStyle='#d8b773';g.lineWidth=3;g.strokeRect(x+7,y+8,242,112);
    g.fillStyle='#fff0cc';g.font='bold 38px serif';g.textAlign='center';g.textBaseline='middle';g.fillText(s,x+128,y+65,230);
  });
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const palette=['#c8ad89','#b69b86','#d2c2a2','#b1b9a5','#b9aca5','#c9b198'];
const roofs=['#595e60','#765244','#67604e','#637270'];
const seed=(x,z)=>{const t=Math.sin(x*1.37+z*.453)*24828.5;return t-Math.floor(t);};

export function createWorldBatch(T){
  const positions=[],colors=[],uv=[],glow=[],col=new T.Color();
  let level=0,stretch=1;
  function quad(a,b,c,d,tint,shade=1,tag=-1){
    col.set(tint).multiplyScalar(shade);
    const flat=tag===-1,k=tag<0?-tag-2:tag;
    const xx=flat?.995:k%4/4+.006,yy=flat?.992:(tag<0?.75:.25)-Math.floor(k/4)*.25+.007;
    const w=flat?0:.238,h=flat?0:.236;
    const light=tint==='#ffe5a3'?1:tag===-9?.46:tag>=0?.13:0;
    for(const [p,u,v] of [[a,0,0],[b,1,0],[d,0,1],[b,1,0],[c,1,1],[d,0,1]]){
      positions.push(p[0],level+(p[1]-level)*stretch,-p[2]);colors.push(col.r*255,col.g*255,col.b*255);uv.push(xx+u*w,yy+v*h);glow.push(light);
    }
  }
  function box(x,y,z,w,h,d,c,tag=-1){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h;
    quad([r,y,b],[l,y,b],[l,t,b],[r,t,b],c,1,tag);
    quad([l,y,a],[r,y,a],[r,t,a],[l,t,a],c,.94,tag);
    quad([l,y,b],[l,y,a],[l,t,a],[l,t,b],c,.85,tag);
    quad([r,y,a],[r,y,b],[r,t,b],[r,t,a],c,.9,tag);
    quad([l,t,a],[r,t,a],[r,t,b],[l,t,b],c,1.03,tag);
    quad([l,y,b],[r,y,b],[r,y,a],[l,y,a],c,.72);
  }
  function bar(a,b,r0,r1,c,sides=6){
    const ta=new T.Vector3(...a),base=new T.Vector3(...b).sub(ta).normalize();
    const lateral=new T.Vector3().crossVectors(base,Math.abs(base.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const perp=new T.Vector3().crossVectors(lateral,base);
    const around=(p,r,i)=>new T.Vector3(...p).addScaledVector(lateral,Math.cos(i*2*Math.PI/sides)*r).addScaledVector(perp,Math.sin(i*2*Math.PI/sides)*r).toArray();
    for(let i=0;i<sides;i++)quad(around(a,r0,i),around(a,r0,i+1),around(b,r1,i+1),around(b,r1,i),c,.91+.09*Math.cos(i));
  }
  function roof(x,y,z,w,d,rise,c){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2;
    quad([l,y,a],[r,y,a],[r,y+rise,z],[l,y+rise,z],c,1,-3);
    quad([l,y+rise,z],[r,y+rise,z],[r,y,b],[l,y,b],c,.89,-3);
    quad([l,y,b],[l,y,a],[l,y+rise,z],[l,y+rise,z],'#afa084');
    quad([r,y,a],[r,y,b],[r,y+rise,z],[r,y+rise,z],'#b6a98e');
    for(const side of [-1,1])box(x,y-3,z+side*d/2,w,6,6,'#584b42');
    bar([l,y+rise,z],[r,y+rise,z],3.2,3.2,'#918574',6);
    // A few standing seams follow the roof pitch to both eaves.
    for(let q=l+16;q<r-7;q+=32)for(const e of [a,b])bar([q,y+1,e],[q,y+rise+1,z],1.3,1.3,c,3);
  }
  function leaf(x,y,z,rx,ry,rz,c,n=9,foliage=false){
    const ring=(k,i)=>{const a=i*2*Math.PI/n+(k%2)*.15,p=-Math.PI/2+k*Math.PI/4;
      const lobe=foliage?.095*Math.cos(a*3+x*.022)+.07*Math.sin(a*2+z*.013+k*.63):0;
      const w=(.91+.15*seed(x+i%n,z+k)+lobe)*Math.cos(p);
      return [x+rx*Math.cos(a)*w,y+ry*Math.sin(p),z+rz*Math.sin(a)*w];};
    for(let k=0;k<4;k++)for(let i=0;i<n;i++)quad(ring(k,i),ring(k,i+1),ring(k+1,i+1),ring(k+1,i),c,(foliage?.83:.87)+.052*k+.07*Math.cos(i*.66),foliage?-8:-1);
  }
  function sign(x,y,z,w,h,f,tag){
    box(x,y,z,w+4,h+3,4,'#604736');
    const a=x-f*w/2,b=x+f*w/2,t=z+f*2.3;
    quad([b,y+1,t],[a,y+1,t],[a,y+h,t],[b,y+h,t],'#ffffff',1,tag);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('lamp',new T.Float32BufferAttribute(glow,1));g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return {quad,box,bar,roof,leaf,sign,finish,height(y,factor){level=y;stretch=factor;},get count(){return positions.length/3;}};
}

function building(b,p,y){
  const {x,z,w,d,kind:k,front:f,seed:i}=p;
  const station=k==='station',store=['bakery','cafe','arcade','stall'].includes(k);
  const brick=station?'#d29a7a':palette[i%palette.length],wood='#73563f',trim='#d8c9aa';
  const h=station?136:store?(k==='stall'?79:118):k==='office'?190+30*(i%3):110+(i%3)*37;
  const front=z+f*d/2,back=z-f*d/2;
  b.box(x,y-10,z,w+7,11,d+7,'#90877b');
  if(k==='clock'){
    b.box(x,y,z,w,34,d,'#9b8871');b.box(x,y+31,z,w*.78,189,d*.78,'#9a674f');
    for(const s of [-1,1])for(const t of [-1,1])b.box(x+s*w*.35,y+36,z+t*d*.35,8,183,8,trim);
    b.box(x,y+191,z,w*.94,12,d*.92,trim);b.box(x,y+201,z,w*.82,67,d*.8,'#c7b795');
    for(const side of [-1,1]){
      const zz=z+side*d*.414;
      b.bar([x,y+235,zz],[x,y+235,zz+side*3],25,25,'#594e3e',20);
      b.bar([x,y+235,zz+side*3.5],[x,y+235,zz+side*4],20,20,'#eee5cc',20);
      // Flat clock face and hands, visible from either approach.
      const corners=[];for(let n=0;n<18;n++){const a=n*2*Math.PI/18;corners.push([x+20*Math.cos(a),y+235+20*Math.sin(a),zz+side*4.2]);}
      for(let n=0;n<18;n++)b.quad([x,y+235,zz+side*4.2],corners[n],corners[(n+1)%18],corners[(n+1)%18],'#ece3c7');
      b.bar([x,y+235,zz+side*6],[x,y+249,zz+side*6],1.5,1,'#3b413c',4);
      b.bar([x,y+235,zz+side*6],[x-10,y+231,zz+side*6],1.8,1,'#3b413c',4);
    }
    b.roof(x,y+269,z,w*1.12,d*1.12,68,'#518077');return;
  }
  if(k==='shrine'){
    b.box(x,y,z,w,90,d,'#995c43');b.roof(x,y+89,z,w*1.40,d*1.36,57,'#546a62');
    for(const side of [-1,1])b.box(x+side*46,y,z+f*73,8,65,8,'#aa593c');
    b.box(x,y+63,z+f*73,122,8,12,'#97523f');return;
  }
  if(station||store){
    b.box(x,y,back,w,h,8,brick,station?-2:-6);
    for(const s of [-1,1])b.box(x+s*(w-8)/2,y,z,8,h,d,brick,station?-2:-6);
    for(const s of [-1,1])b.box(x+s*(w*.5-5),y,front,10,h,11,wood);
    b.box(x,y+h-15,front,w,15,9,brick);
    if(!station){
      const cx=x-w*.14,cz=z-f*d*.24;
      b.box(cx,y,cz,w*.53,33,18,'#795741');b.box(cx,y+32,cz,w*.56,4,22,'#b78b56');
      for(let j=0;j<7;j++){
        const q=cx+(j%4-1.5)*w*.104,zz=cz+(j<4?-4:3);
        b.leaf(q,y+39,zz,4.6,3.7,4,j%3===0?'#b87945':'#d4a663',6);
      }
      b.box(x+w*.24,y+46,back+f*9,w*.32,3.5,14,wood);
      for(let j=0;j<5;j++)b.box(x+w*.09+j*w*.053,y+50,back+f*8,4,11+j%2,6,j%2?'#718b80':'#bdb191');
    }else{
      for(const s of [-1,1]){
        b.box(x+s*125,y+16,z-f*33,67,5,14,wood);
        for(const foot of [-1,1])b.box(x+s*125+foot*26,y,z-f*33,5,16,9,'#5a5550');
      }
      for(let j=-2;j<=2;j++)b.box(x+j*81,y+h-27,front,9,28,13,trim);
    }
    if(station){
      const backFace=back+f*5;
      for(const side of [-1,1]){
        const xx=x+side*118;
        b.box(xx,y+43,backFace,69,40,6,trim);b.box(xx,y+46,backFace+f*4,60,32,2,'#6e8581');
        for(const j of [-1,0,1])b.box(xx+j*17,y+47,backFace+f*6,2,31,2,'#9b7759');
        b.box(xx,y+44,backFace+f*8,73,4,13,wood);
        b.box(x+side*(w/2-31),y,front-7*f,30,100,19,'#c89276',-2);
        b.box(x+side*(w/2-31),y+94,front-7*f,37,8,25,trim);
      }
      b.sign(x,y+44,backFace+f*7,68,35,f,0);
      // A raised central gable, dormer and pale arch make the station
      // recognisable from rail and street sides, even behind the ridge.
      b.box(x,y+h-1,z,106,34,d*.83,'#d3ac8d',-2);
      b.roof(x,y+h+32,z,122,d*.96,49,'#687872');
      for(const sd of [-1,1])b.box(x+sd*21,y+h+14,z+f*d*.424,21,15,3,'#78938e');
      b.box(x,y+h+14,z+f*d*.45,4,20,4,trim);
    }else{
      const face=back+f*9;
      for(let j=-1;j<=1;j++){b.box(x+j*w*.18,y+52,face,w*.15,22,3,'#729291');b.box(x+j*w*.18,y+52,face+f*2,2,22,2,trim);}
      for(const side of [-1,1])b.box(x+side*(w/2-9),y+27,front,13,39,7,wood,-4);
    }
    for(const side of [-1,1]){
      const xx=x+side*(station?83:w*.36);
      b.bar([xx,y+h*.73,front+f*22],[xx,y+h*.62,front+f*22],1.3,1.3,wood,4);
      b.box(xx,y+h*.54,front+f*22,9,12,8,'#ffe5a3');
      b.box(xx,y+h*.54+12,front+f*22,13,3,10,'#7d6346');
    }
    const width=Math.min(w*.69,140);
    b.sign(x,y+h*.79,front+f*10,width,22,f,station?0:k==='bakery'?1:k==='cafe'?2:k==='arcade'?6:3);
  }else b.box(x,y,z,w,h,d,brick,k==='office'?-6:i%3===0?-2:i%3===1?-4:-6);
  const floors=k==='office'?3:h>135 && !station && !store?2:1;
  for(const s of [-1,1]){
    for(const j of [-1,0,1])for(let floor=0;floor<floors;floor++){
      const zz=z+j*d*.29,yy=y+27+floor*(h-34)/floors,xx=x+s*(w/2+1);
      b.box(xx,yy,zz,3,29,18,wood);const face=xx+s*3.1;
      b.quad([face,yy+3,zz-7],[face,yy+3,zz+7],[face,yy+26,zz+7],[face,yy+26,zz-7],
        (floor+Math.abs(j)+i)%3?'#eae9da':'#f2dbc1',1,-9);
      b.box(xx+s*2,yy-2,zz,5,3,22,trim);
    }
    const zz=z+s*(d/2+2);
    if((!store&&!station)||Math.sign(s)!==f)for(let win=0;win<(station?6:3);win++)
      for(let floor=0;floor<floors;floor++){
        const xx=x+(win/(station?5:2)-.5)*w*.72,yy=y+32+floor*(h-34)/floors;
        b.box(xx,yy,zz,21,31,3,wood);const face=zz+s*3.2;
        b.quad([xx-8,yy+3,face],[xx+8,yy+3,face],[xx+8,yy+28,face],[xx-8,yy+28,face],
          (floor+win+i)%3?'#ecebdb':'#ecd4ac',1,-9);
        b.box(xx,yy-1,zz+s*2,27,3,6,trim);b.box(xx,yy+4,zz+s*3.5,2,22,2,wood);
      }
  }
  b.box(x,y+h-4,z,w+7,7,d+7,wood);
  if(k==='home'&&i%4===1){
    // Ridge ends face the street on the narrow timber houses.
    const l=x-w*.57,r=x+w*.57,a=z-d*.58,e=z+d*.58,peak=y+h+48;
    b.quad([l,y+h,a],[x,peak,a],[x,peak,e],[l,y+h,e],roofs[(i+1)%4],1,-3);
    b.quad([x,peak,a],[r,y+h,a],[r,y+h,e],[x,peak,e],roofs[(i+1)%4],.89,-3);
    for(const zz of [a,e])b.quad([l,y+h,zz],[r,y+h,zz],[x,peak,zz],[x,peak,zz],brick,.94,-4);
    b.bar([x,peak,a],[x,peak,e],3,3,'#8e8275');
  }else{
    b.roof(x,y+h+3,z,w+22,d+22,station?55:k==='office'?13:31,roofs[i%4]);
    if(k==='home'&&i%4===2){b.box(x+w*.18,y+h+5,z+f*d*.21,42,23,24,brick,-4);
      b.roof(x+w*.18,y+h+28,z+f*d*.21,51,33,15,roofs[i%4]);}
  }
  if(k==='home' && i%3===0){
    const zz=z+f*(d*.5+3);
    for(const s of [-1,1]){
      const xx=x+s*w*.31;
      for(let j=0;j<5;j++)b.box(xx+j*3-6,y+34,zz,1.5,27,2,'#8c7358');
      b.box(xx,y+62,zz+f*3,28,3,9,wood);
    }
    b.box(x,y+89,zz+f*5,w+9,5,15,wood,-4);
  }
  if(station||store){
    const aw=station?w-16:w+15,az=front+f*25,shade=station?'#657f77':k==='bakery'?'#ad6954':'#83947a';
    for(let j=0;j<8;j++){
      const xx=x-aw/2+j*aw/8,e=xx+aw/8;
      b.quad([xx,y+h*.76,front],[e,y+h*.76,front],[e,y+h*.65,front+f*52],[xx,y+h*.65,front+f*52],station||j%2===0?shade:'#dfcfaa');
    }
    for(const side of [-1,1])b.bar([x+side*(aw/2-5),y,az+f*23],[x+side*(aw/2-5),y+h*.68,az+f*23],2.4,2.4,wood);
  }else{
    b.box(x,y+3,front,34,77,4,'#776449',-4);
    b.box(x,y+57,front+f*2.5,24,20,2,'#93aaa2');b.box(x+10,y+32,front+f*4,2,2,3,'#dac18e');
    if(i%3===0)b.box(x-w*.24,y+h+14,z+3,15,28,13,'#9e7961');
  }
}

function tree(b,x,y,z,size,style){
  const phase=seed(x,z)*6.28,wood='#76644f',lean=7*Math.cos(phase),h=size*.68;
  b.bar([x,y-4,z],[x+lean,y+h,z+3],size*.059,size*.029,wood,7);
  for(let n=0;n<3;n++){
    const a=phase+n*2.09,ex=x+size*.105*Math.cos(a),ez=z+size*.105*Math.sin(a);
    b.bar([x+lean*.07,y+size*.15,z],[ex,y-.8,ez],size*.035,size*.014,'#80725b',5);
  }
  for(let n=0;n<5;n++){
    const angle=phase+n*2.39,r=size*(.17+.05*Math.sin(n)),xx=x+lean+Math.cos(angle)*r,zz=z+Math.sin(angle)*r;
    const yy=y+h+size*.16*Math.sin(n+phase);
    b.bar([x+lean*.7,y+h*.64,z],[xx,yy,zz],size*.027,size*.012,wood,5);
    const c=(style==='willow'?['#668253','#7e995b','#526e51']:style==='plum'?['#788652','#596e47','#829760']:['#576d4f','#6e865f','#4e6a54'])[n%3];
    b.leaf(xx,yy+size*.09,zz,size*.23,size*(style==='willow'?.29:.21),size*.21,c,7,true);
    for(let j=0;j<7;j++){
      const a=angle+j*2.4,v=.33*Math.sin(j*1.91+phase),co=Math.cos(a),si=Math.sin(a);
      const tx=xx+co*size*.192,tz=zz+si*size*.179,ay=yy+size*(.12+v*.38);
      const reach=size*(style==='willow'?.09:.07),down=size*(style==='willow'?.13:.045);
      const tail=[tx+co*reach,ay-down,tz+si*reach];
      b.quad([tx-si*reach*.47,ay,tz+co*reach*.47],[tx+co*reach*.48,ay+size*.013,tz+si*reach*.48],
        tail,[tx+si*reach*.46,ay-size*.018,tz-co*reach*.46],c,j%3===0?1.2:1,-8);
    }
    if(style==='willow')for(let j=0;j<3;j++){
      const tx=xx+Math.cos(angle+j*2)*size*.17,tz=zz+Math.sin(angle+j*2)*size*.15;
      b.bar([tx,yy+size*.03,tz],[tx+size*.02,yy-size*.26,tz],size*.019,.6,'#718856',4);
    }
  }
}

export function addCityQuarter(T,scene,city,terr,keep){
  const lamp={value:.25};
  let material=null;
  function cityMaterial(){
    if(material)return material;
    material=keep(new T.MeshLambertMaterial({vertexColors:true,map:keep(atlas(T)),side:T.DoubleSide}));
    material.onBeforeCompile=shader=>{
      shader.uniforms.cityLamp=lamp;
      shader.vertexShader='attribute float lamp; varying float vCityLight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCityLight=lamp;');
      shader.fragmentShader='uniform float cityLamp; varying float vCityLight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.65,.25)*cityLamp*vCityLight;');
    };
    return material;
  }
  // Register work by the same 850-unit cells used for visibility. Roads, walls
  // and trees keep their original insertion order within each draw.
  const chunks=new Map();
  function sector(x,z){
    const cx=Math.floor(x/850),cz=Math.floor(z/850),key=cx+':'+cz;
    if(!chunks.has(key))chunks.set(key,{cx:(cx+.5)*850,cz:(cz+.5)*850,detail:[],distant:[],proxyVisible:true});
    return chunks.get(key);
  }
  for(const p of city.parcels){
    // Sample the same ground surface as paws. The plinth spans local grade.
    const cell=sector(p.x,p.z);
    cell.detail.push(b=>{
      const y=terr.sample(p.x,p.z);
      b.height(y,1.55);building(b,p,y);b.height(0,1);
    });
    cell.distant.push(far=>{
      const y=terr.sample(p.x,p.z),h=p.kind==='clock'?406:p.kind==='office'?325:p.kind==='station'?218:p.kind==='home'?175+(p.seed%3)*55:175;
      far.box(p.x,y-9,p.z,p.w,h+9,p.d,p.kind==='station'||p.kind==='clock'?'#ad8164':palette[p.seed%palette.length],-6);
      far.roof(p.x,y+h,p.z,p.w+16,p.d+16,p.kind==='clock'?82:39,roofs[p.seed%4]);
      for(const f of [-1,1])far.box(p.x,y+h*.46,p.z+f*(p.d*.5+1),p.w*.69,19,3,'#91a5a0');
    });
  }
  // Each face samples ground at its own corners. Setts in the shop street,
  // gravel below the station and brick at the clock hill are one walking mesh.
  const ground=(x,z,lift=1.8)=>[x,terr.sample(x,z)+lift,z];
  for(const seg of city.segments){
    if(!seg.a.id.startsWith('inland-city-')||!seg.b.id.startsWith('inland-city-')||
       !city.spots.includes(seg.a)||!city.spots.includes(seg.b))continue;
    const a=seg.a,b=seg.b,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    const nx=-dz/len,nz=dx/len,width=Math.min(57,seg.half*.61),n=Math.ceil(len/58);
    const riverside=a.zone.endsWith('-river'),park=a.zone.endsWith('-park'),resid=a.zone.endsWith('-resid');
    const paved=!park&&!riverside;
    const tone=park?'#baa98a':riverside?'#b4ab8d':resid?'#c5b1a0':'#c3b3a0';
    for(let j=0;j<n;j++){
      const p=j/n,q=(j+1)/n,m=(p+q)/2;
      sector(a.x+dx*m,a.z+dz*m).detail.push(bb=>{
        const xy=(t,k,h)=>ground(a.x+dx*t+nx*k,a.z+dz*t+nz*k,h);
        bb.quad(xy(p,-width,1.6),xy(q,-width,1.6),xy(q,width,1.6),xy(p,width,1.6),tone,1,paved?-5:-6);
        if(paved)for(const side of [-1,1])bb.quad(xy(p,width*side,2),xy(q,width*side,2),xy(q,(width+5)*side,2),xy(p,(width+5)*side,2),'#d3c5ad');
      });
    }
  }
  const booth=(b,x,y,z,f,colour)=>{
    b.box(x,y,z,45,23,21,'#986e4e',-4);b.box(x,y+23,z,48,3,23,'#bf9971');
    for(let q=0;q<6;q++)b.leaf(x+(q%3-1)*12,y+29,z+(q<3?-4:3),5.5,4,4.5,colour,6);
    for(const side of [-1,1])b.box(x+side*20,y+1,z+f*11,4,25,4,'#755a44');
  };
  for(const p of city.parcels){
    const {x,z,w,d,front:f,kind}=p;
    sector(x,z).detail.push(bb=>{
      const y=terr.sample(x,z),fz=z+f*d/2;
      const isShop=['bakery','cafe','arcade','stall'].includes(kind);
      if(isShop){
        const xx=x+w*.31;
        // A display just inside one side leaves the middle entrance passable.
        bb.height(y,1.55);booth(bb,xx,y,fz-f*14,f,kind==='stall'?'#ce9665':'#dfb579');
        for(let j=0;j<3;j++)bb.box(x-w*.35+j*8,y+30,fz-f*7,5,10+j,7,['#a28d62','#b9ad81','#8b9d88'][j]);bb.height(0,1);
      }
      if(kind==='home'){
        bb.height(y,1.55);
        const side=p.seed%2?1:-1,wings=p.seed%3,corner=x+side*w*.26,zz=fz+f*8;
        if(wings!==1){
          bb.box(corner,y+33,zz,w*.29,5,12,'#987351',-4);
          for(let j=-1;j<=1;j++)bb.leaf(corner+j*12,y+42,zz,8,7.6,6,j===0?'#c89977':'#7e9869',6);
        }else{
          bb.bar([x-side*w*.42,y+48,zz],[x+side*w*.07,y+48,zz],.8,.8,'#907d5e',4);
          for(let j=0;j<3;j++)bb.box(x-side*(w*.34-j*14),y+33,zz,10,15,2,['#adc5be','#d8ceaf','#a58278'][j]);
        }
        if(p.seed%4===0){
          const ax=x+side*w*.33;bb.box(ax,y+82,zz,55,5,20,'#89755a',-4);
          for(const a of [-1,0,1])bb.box(ax+a*24,y+86,zz+f*9,3,13,3,'#8c806b');
          bb.box(ax,y+98,zz+f*9,53,3,3,'#9b907a');
        }
        bb.height(0,1);
      }
    });
  }
  const clock=city.parcels.find(p=>p.kind==='clock');
  if(clock){
    const {x,z,w,d}=clock;
    sector(x,z).detail.push(b=>{
      const y=terr.sample(x,z);
      for(const side of [-1,1]){
        const xx=x+side*(w*.5+19);
        b.box(xx,y-3,z,25,12,d+106,'#a89e87',-5);
        for(let j=-2;j<=2;j++){const zz=z+j*33;b.leaf(xx,y+13,zz,12,8.2,16,'#829168',7);}
      }
    });
  }
  const station=city.point('station');
  for(const sd of [-1,1])for(let j=0;j<7;j++){
    const x=station.x+(j-3)*118,z=station.z-238+sd*12;
    sector(x,z).detail.push(b=>{
      const y=terr.sample(x,z);
      b.box(x,y+.6,z,118,2.6,2.8,'#695f54');
      if(sd===1)for(let sleeper=-2;sleeper<=2;sleeper++)b.box(x+sleeper*24,y-.3,z-12,7,1.8,38,'#8a775d');
    });
  }
  for(let z=3320;z<8570;z+=36){
    const x=city.riverX(z);
    sector(x,z).detail.push(b=>{
      const z2=z+36,xx=city.riverX(z2),w=city.riverWidth(z),v=city.riverWidth(z2);
      const quay=z>4840 && z<6720;
      for(const s of [-1,1]){
        const stone=quay && (s<0 || Math.abs(z-city.bridgeZ)<280);
        const offset=stone?36:22;
        const x1=x+s*(w+offset),x2=xx+s*(v+offset);
        const h1=terr.sample(x1,z),h2=terr.sample(x2,z2);
        const edge1=ground(x1,z),edge2=ground(x2,z2);
        b.quad([x+s*w,-2.2,z],[xx+s*v,-2.2,z2],edge2,edge1,stone?'#aaa18b':'#b5ad86',1,stone?-5:-6);
        if(stone){
          b.quad(edge1,edge2,ground(x2+s*6,z2),ground(x1+s*6,z),'#c1af8f');
          b.quad(ground(x1+s*6,z),ground(x2+s*6,z2),ground(x2+s*34,z2),ground(x1+s*34,z),'#c4b793',1,-5);
          if((z-3320)%108===0 && Math.abs(z-city.bridgeZ)>72){
            b.box(x1+s*8,h1,z,5,18,6,'#8d826c');
            b.bar([x1+s*8,h1+17,z],[x2+s*8,h2+17,z2],1.3,1.3,'#978772',4);
          }
        }
        if(!stone && (z-3320)%72===0){
          const xx=x1+s*4,yy=terr.sample(xx,z);
          for(let k=0;k<4;k++)b.bar([xx+k*4,yy,z+k],[xx+k*4+s*3,yy+12+k*2,z+k+1],1.7,.4,'#85925f',4);
        }
      }
    });
  }
  // A single water surface crosses all draw cells. Its specular ripples and
  // sky reflection stay continuous when the surrounding architecture changes LOD.
  let water=null;
  function buildRiver(){
    const waterPos=[],bankCoord=[],indices=[];
    for(let z=3320;z<=8584;z+=28){
      const x=city.riverX(z),w=city.riverWidth(z),i=waterPos.length/3;
      for(let j=0;j<=4;j++){const v=j*.5-1;waterPos.push(x+v*w,.85,-z);bankCoord.push(v);}
      if(i)for(let j=0;j<4;j++)indices.push(i+j-5,i+j-4,i+j,i+j-4,i+j+1,i+j);
    }
    const waterGeom=keep(new T.BufferGeometry());
    waterGeom.setAttribute('position',new T.Float32BufferAttribute(waterPos,3));
    waterGeom.setAttribute('bank',new T.Float32BufferAttribute(bankCoord,1));waterGeom.setIndex(indices);
    const waterUniforms={clock:{value:0},wind:{value:.4},sun:{value:new T.Vector3()},haze:{value:new T.Color('#d1cebd')},night:{value:0}};
    const waterMat=keep(new T.ShaderMaterial({uniforms:waterUniforms,side:T.DoubleSide,
      vertexShader:`attribute float bank;varying float vBank;varying vec3 vWorld;
        void main(){vBank=bank;vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,
      fragmentShader:`varying float vBank;varying vec3 vWorld;uniform float clock,wind,night;uniform vec3 sun,haze;
        void main(){
          vec2 p=vWorld.xz;float t=clock*(.76+.19*wind);
          float rip=sin(p.y*.044+p.x*.06+t*1.4+sin(p.x*.029-t))+.5*sin(p.x*.097-p.y*.063+t*1.9);
          float ripple=sin(p.x*.04+p.y*.084-t*1.3);
          vec3 n=normalize(vec3(.071*rip,1.,.043*ripple)),viewDir=normalize(cameraPosition-vWorld);
          float fres=.075+.34*pow(1.-max(0.,dot(n,viewDir)),2.),edge=smoothstep(.58,1.,abs(vBank));
          vec3 bed=mix(vec3(.027,.127,.137),vec3(.12,.261,.221),edge);
          float glint=pow(max(dot(normalize(sun+viewDir),n),0.),52.);
          vec3 reflection=mix(vec3(.15,.32,.35),haze,.28);
          vec3 water=mix(bed,reflection,fres)+(.006+.009*wind)*rip+glint*vec3(.14,.105,.052);
          water*=1.-.64*night;float fogFactor=smoothstep(1550.,3400.,distance(cameraPosition,vWorld));
          gl_FragColor=vec4(mix(water,haze,fogFactor),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}));
    const mesh=new T.Mesh(waterGeom,waterMat);mesh.name='shonai:river';scene.add(mesh);
    return {mesh,uniforms:waterUniforms};
  }
  const bridgeZ=city.bridgeZ,bx=city.riverX(bridgeZ);
  sector(bx,bridgeZ).detail.push(bridge=>{
    bridge.box(bx,12,bridgeZ,246,6,96,'#ab957b');
    for(const d of [-1,1]){
      const z=bridgeZ+d*49;
      for(let j=0;j<8;j++){
        const x=bx-122+j*35;
        bridge.bar([x,17,z],[x,53,z],2.8,2.8,'#536c65');
        if(j<7){bridge.bar([x,20,z],[x+35,49,z],1.75,1.75,'#728279');bridge.bar([x,49,z],[x+35,20,z],1.75,1.75,'#728279');}
      }
      bridge.bar([bx-123,53,z],[bx+124,53,z],3,3,'#586c64');
      for(const s of [-1,1])bridge.box(bx+s*94,-16,z-d*8,12,32,14,'#8b8072');
    }
    for(const side of [-1,1]){
      const x1=bx+side*122,x2=bx+side*156,y=terr.sample(x2,bridgeZ);
      bridge.quad([x1,18,bridgeZ-48],[x1,18,bridgeZ+48],[x2,y+.7,bridgeZ+48],[x2,y+.7,bridgeZ-48],'#ad9d80');
    }
    bridge.sign(bx-90,21,bridgeZ-50,43,13,-1,5);
  });
  for(const t of city.trees){
    const h=t.size*1.2,cell=sector(t.x,t.z);
    cell.detail.push(b=>tree(b,t.x,terr.sample(t.x,t.z),t.z,h,t.style));
    cell.distant.push(far=>{
      const y=terr.sample(t.x,t.z);
      far.bar([t.x,y,t.z],[t.x+3,y+h*.66,t.z],h*.05,h*.024,'#7b6d55',5);
      for(let i=0;i<3;i++)far.leaf(t.x+Math.cos(i*2.1)*h*.13,y+h*(.66+i*.055),t.z+Math.sin(i*2.1)*h*.14,
        h*.24,h*.25,h*.23,i===2?'#82966c':'#70885e',5);
    });
  }
  // Use the opaque foreground policy of the main camera for doors, fixtures
  // and roofs even though many physical premises share one render batch.
  const parcels=city.parcels.map(p=>{
    const y=terr.sample(p.x,p.z),h=(p.kind==='home'?110+(p.seed%3)*37:p.kind==='station'?136:p.kind==='stall'?79:118)*1.55;
    const box=(x,z,w,d,base,top)=>new T.Box3(new T.Vector3(x-w/2-8,base,-z-d/2-8),new T.Vector3(x+w/2+8,top,-z+d/2+8));
    const nearby=city.walls.filter(r=>r.shape==='box'&&Math.abs(r.x-p.x)<=p.w/2+2&&Math.abs(r.z-p.z)<=p.d/2+2);
    const solids=nearby.map(r=>box(r.x,r.z,r.hd*2,r.hw*2,y-6,y+(r.hw<=12&&r.hd>14&&r.hd<p.w*.4?56:h)));
    solids.push(box(p.x,p.z,p.w+15,p.d+15,y+h-10,y+h+50));
    return {x:p.x,z:p.z,r:Math.max(p.w,p.d)*.55,solids};
  });
  scene.userData.cityCamera=parcels;
  let warming=null;
  function build(cell,distant,deadline=Infinity){
    const draws=distant?cell.distant:cell.detail;
    if(!draws.length)return;
    const work=(!distant && cell.partial) || {batch:createWorldBatch(T),cursor:0};
    while(work.cursor<draws.length){
      draws[work.cursor++](work.batch);
      if(work.cursor<draws.length && deadline!==Infinity && performance.now()>=deadline){
        cell.partial=work;
        return;
      }
    }
    if(!distant)cell.partial=null;
    draws.length=0;
    const mesh=new T.Mesh(keep(indexCityQuads(T,work.batch.finish())),cityMaterial());
    mesh.name='shonai:'+(distant?'distant:':'quarter:')+cell.cx+':'+cell.cz;
    mesh.receiveShadow=!distant;
    scene.add(mesh);
    if(distant)cell.proxy=mesh;else cell.mesh=mesh;
    return mesh;
  }
  return (player,env,air,seconds)=>{
    if(player.x>5800 && !water)water=buildRiver();
    if(water)water.mesh.visible=player.x>5800;
    if(water?.mesh.visible){
      const waterUniforms=water.uniforms;
      waterUniforms.clock.value=seconds;waterUniforms.wind.value=air.wind;
      waterUniforms.sun.value.set(...air.body).normalize();waterUniforms.night.value=env.time==='night'?1:0;
      if(scene.fog)waterUniforms.haze.value.copy(scene.fog.color);
    }
    lamp.value=env.time==='night'?1.15:env.time==='evening'?.72:.12;
    let nextDetail=null,nearest=Infinity;
    for(const c of chunks.values()){
      const d2=(c.cx-player.x)**2+(c.cz-player.z)**2;
      const far=d2>(c.proxyVisible?1500:1680)**2;
      c.proxyVisible=far && d2<3500**2;
      if(!far && c.detail.length)build(c,false);
      if(c.proxyVisible && c.distant.length)build(c,true);
      if(c.mesh)c.mesh.visible=!far;
      if(c.proxy)c.proxy.visible=c.proxyVisible;
      // Give the current cell priority so a moving walker finishes one batch
      // before starting another. A jump into town still fills required draws now.
      if(c.proxyVisible && d2<2010**2 && c.detail.length && (c===warming || d2<nearest)){
        nextDetail=c;nearest=c===warming?-1:d2;
      }
    }
    if(warming && warming!==nextDetail)warming.partial=null;
    warming=nextDetail;
    if(warming){
      const ready=build(warming,false,performance.now()+2);
      if(ready){ready.visible=false;warming=null;}
    }
  };
}
