// World-space fittings share the six occupied ground floors, door openings and
// exhibit footprints from makeHarbour(). +Z in these builders faces the lane.
const homes={
  portHome:{wood:'#a98160',paint:'#71928a',linen:'#719da5',seam:'#d7d2a7',work:'chart'},
  netHome:{wood:'#a87f59',paint:'#839172',linen:'#8b9d77',seam:'#d9be8d',work:'net'},
  capeHome:{wood:'#a98068',paint:'#948985',linen:'#af8277',seam:'#e5c59b',work:'flowers'},
  warehouse:{wood:'#a37a55',paint:'#7c8585',linen:'#778e9a',seam:'#ccb388',work:'log'}
};
const board=['#b29676','#b69b7d','#ae9376','#bea384','#b99d7d'];
const plaster=['#ddcbaa','#d9c8aa','#e3d0ae'];
const timber='#80624c',endgrain='#a68564',rebate='#765f4c',brass='#c49a61';

// A circular profile with a lip and real opening. Used for crockery,
// fishing floats, earthenware and the opal-glass pendant.
function turned(part,x,y,z,profile,tones,n=12){
  for(let j=1;j<profile.length;j++){
    const [y0,r0]=profile[j-1],[y1,r1]=profile[j];
    for(let k=0;k<n;k++){
      const a=k*2*Math.PI/n,b=(k+1)*2*Math.PI/n;
      const point=(h,r,t)=>[x+r*Math.cos(t),y+h,z+r*Math.sin(t)];
      part.quad(point(y0,r0,a),point(y1,r1,a),point(y1,r1,b),point(y0,r0,b),tones[(j-1)%tones.length]);
    }
  }
}

function bookcase(part,s,back,palette){
  const x=s.x,z=-s.z,w=s.width,d=s.depth,base=61,top=122;
  const wall=z-d*.43,front=z+d*.35;
  part.box(x,(base+top)/2,wall,w-5,top-base,4,'#695746');
  for(const side of [-1,1])part.box(x+side*(w/2-3),91,z,6,65,d-6,palette.wood);
  for(const y of [base,90,top])part.box(x,y,z,w,4,d-3,endgrain);
  for(const yy of [base+2,92]){
    let xx=x-w/2+10;
    for(let i=0;xx<x+w/2-11;i++){
      const bw=5+(i*7+Math.round(yy))%5,bh=16+(i*13+Math.round(yy))%10;
      const depth=12+i%4*2,z0=front-9-i%3*1.5;
      const binding=[palette.paint,'#b88768','#b1a37d','#73858a','#9a7770'][i%5];
      part.box(xx+bw*.5,yy+bh*.5,z0,bw-.7,bh,depth,binding);
      part.box(xx+bw*.5,yy+bh-1,z0,bw-2.2,1,depth-1,'#cfbc98');
      if(i%3!==0)part.box(xx+bw*.5,yy+bh*.65,z0+depth/2+.2,bw*.7,1.3,.7,'#c8b793');
      xx+=bw+(i%4===0?4:1);
    }
  }
  // Two framed cupboard doors below the open books. Their bead, stop and
  // pulls project just inside the original shelf footprint.
  for(const side of [-1,1]){
    const dx=x+side*w*.247,cz=z+d*.495;
    part.box(dx,31,cz,w*.47,45,2.4,palette.wood);
    part.box(dx,31,cz+1.7,w*.39,37,1.7,endgrain);
    part.box(dx,31,cz+2.9,w*.32,28,1,palette.paint);
    const pull=dx-side*w*.131;
    part.box(pull,37,cz+4,5.8,6.4,2.2,rebate);
    part.rod([pull-2.5,37,cz+6.3],[pull+2.5,37,cz+6.3],1.3,brass,6);
  }
  // Keep the back of the bookcase in contact with the original wall/shelf.
  part.box(x,top+3,back+12,w+4,5,14,palette.wood);
}

function quilt(part,bed,p){
  const x=bed.x,z=-bed.z,w=bed.width,d=bed.depth;
  const shades=[p.linen,p.paint,p.linen], end=z+d*.47,start=z-d*.21;
  for(let j=0;j<6;j++){
    const lo=start+(end-start)*j/6,hi=start+(end-start)*(j+1)/6;
    for(let k=0;k<8;k++){
      const u=k/8,v=(k+1)/8,xx=t=>x-w*.49+t*w*.98;
      const h=t=>43+6*Math.sin(Math.PI*t)**.65;
      const tone=shades[(j+k)%3];
      part.quad([xx(u),h(u),lo],[xx(v),h(v),lo],[xx(v),h(v),hi],[xx(u),h(u),hi],tone);
      if(j===1||j===4)part.quad([xx(u),h(u)+.38,lo+1],[xx(v),h(v)+.38,lo+1],
        [xx(v),h(v)+.38,lo+2.2],[xx(u),h(u)+.38,lo+2.2],p.seam);
    }
  }
  for(const side of [-1,1]){
    const edge=x+side*w*.49;
    part.quad([edge,43,start],[edge,43,end],[edge+side*2.2,33,end-1],[edge+side*2.2,34,start+1],p.paint);
  }
  // Pillow and headboard stand inside the original bed footprint.
  part.box(x,47,z-d*.33,w*.77,12,24,'#eadcbb');
  part.box(x,51,z-d*.46,w*.96,40,5,p.wood);
  for(const dx of [-.35,0,.35])part.box(x+dx*w,58,z-d*.438,3,18,2,endgrain);
}

function hangingWork(part,spot,x,y,z){
  if(spot==='net'){
    const w=92,h=43;
    part.rod([x-w*.53,y+1,z],[x+w*.53,y+1,z],2.2,timber,7);
    const knot=(i,j)=>[x-w/2+i*w/8+(j%2)*w/16,y-j*h/6-3*Math.sin(i*Math.PI/8),z+2*Math.sin(i*.47+j*.6)];
    for(let j=1;j<7;j++)for(let i=0;i<8;i++){
      part.rod(knot(i,j-1),knot(i,j),.64,'#ad966e',3);
      if(i+(j%2?1:-1)>=0 && i+(j%2?1:-1)<8)
        part.rod(knot(i+(j%2?1:-1),j-1),knot(i,j),.64,'#ad966e',3);
    }
    for(let i=0;i<5;i++)turned(part,x-w*.45+i*w*.22,y-6,z,[[0,1],[1,3.1],[6,3.4],[8,1]],['#b39462'],8);
    return;
  }
  part.box(x,y-15,z,76,44,3,timber);part.box(x,y-15,z+2,69,37,2,'#d8c8a8');
  if(spot==='flowers'){
    const stem=[x-2,y-29,z+3.5];
    for(let i=0;i<4;i++){
      const end=[x-18+i*10,y-6+Math.sin(i)*4,z+3.7];
      part.rod(stem,end,.65,'#747e61',4);
      for(const side of [-1,1])part.tri([end[0],end[1],end[2]],[end[0]+6*side,end[1]+3,end[2]],[end[0]+5*side,end[1]-1,end[2]],'#8f976c');
    }
  }else if(spot==='chart'){
    let px=x-29,py=y-21;
    for(let i=1;i<=10;i++){
      const nx=x-30+i*5.8,ny=y-17+5*Math.sin(i*.72)+2.2*Math.sin(i*1.9);
      part.rod([px,py,z+3.7],[nx,ny,z+3.7],.95,'#789390',4);px=nx;py=ny;
    }
    part.rod([x+20,y-6,z+3.8],[x+20,y+1,z+3.8],.55,rebate,4);
  }else{
    for(let i=0;i<6;i++)part.box(x-3+i%2*4,y-3-i*4,z+3.6,48-i%3*7,.85,.7,'#9f8a6b');
  }
}

// The fish lie inside their wicker-edged ice trays. Give the red sea bream
// a deep back, the blue fish a long silver flank, and both a forked caudal fin.
function marketCatch(part,cx,cz,row){
  const blue=row%2===0,sign=row%3===0?-1:1;
  const dorsal=blue?'#608c99':'#ae726b',flank=blue?'#9db5ad':'#cb9384',belly=blue?'#c6cec0':'#ddbc9f';
  const profile=[[-17,.9],[-13,2.5],[-8,5.3],[-1,7.1],[6,7.5],[12,5.7],[16.5,2.6],[18,.8]];
  const pt=(along,y,across)=>[cx+sign*along,69.7+y,cz+sign*across];
  const ring=(i,j)=>{
    const [u,r]=profile[i],a=j*Math.PI/5;
    return pt(u,Math.sin(a)*r*(blue?.64:.77),Math.cos(a)*r*(blue?.92:1.03));
  };
  for(let i=1;i<profile.length;i++)for(let j=0;j<10;j++){
    const a=(j+.5)*Math.PI/5;
    const color=Math.sin(a)>.48?dorsal:Math.sin(a)<-.35?belly:flank;
    part.quad(ring(i-1,j),ring(i,j),ring(i,j+1),ring(i-1,j+1),color);
  }
  for(const sd of [-1,1]){
    part.tri(pt(-15.9,-.4,0),pt(-23.7,.1,sd*7.5),pt(-20.1,.1,0),dorsal);
    part.tri(pt(1,5.0,sd),pt(-7,5.6,sd*3.5),pt(-4,2.6,sd*5.1),flank);
    part.rod(pt(12,2.1,sd*4.0),pt(12,2.3,sd*5.35),1.45,'#e1c993',8);
    part.rod(pt(12,2.3,sd*5.4),pt(12,2.3,sd*5.68),.87,'#37464a',8);
  }
  part.tri(pt(-9,2.7,0),pt(-3.1,blue?7.1:9.8,.6),pt(4,4.4,.2),dorsal);
}

function cabinBelongings(part,f,p){
  const s=f.fixtures[1],x=s.x+s.width*.25,y=125,z=-s.z+5;
  if(p.work==='net'){
    // Net-cork floats strung under the headrope, tied off at the two pins.
    for(const side of [-1,1]){
      const xx=x+side*11,top=160,cz=z-13;
      part.rod([xx+side*10,top,cz],[xx,top-9,cz+3],.85,'#8c7756',5);
      turned(part,xx,top-23,cz+3,[[0,1.8],[2,5],[8,7.8],[13,5],[15,2]],
        ['#9d9469','#889780','#a8aa85','#a38a65'],9);
    }
  }else if(p.work==='flowers'){
    // The cape keeper's brass telescope rests on a three-legged stand. Its
    // long lens, eyecup and angled mount read clearly from the doorway.
    const pivot=[x,144,z];
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3;
      part.rod([x+10*Math.cos(a),y,z+9*Math.sin(a)],pivot,1.65,timber,5);
    }
    part.rod([x-14,140,z+2],[x+19,150,z-2],3.6,brass,10);
    part.rod([x+14,148.5,z-1.5],[x+23,151.2,z-2.5],5.1,'#9d865b',10);
    part.rod([x+23,151.2,z-2.5],[x+23.8,151.4,z-2.6],3.7,'#5e7b7b',10);
    part.rod([x-19,138.5,z+2.6],[x-12.5,140.4,z+2],2.5,'#716c59',8);
  }else if(p.work==='chart'){
    // Tea beside the chart and two gathered, sun-bleached linen curtains.
    part.box(x,y,z,41,2.2,20,timber);
    turned(part,x-4,y+1.3,z,[[0,4],[2,7],[8,8],[13,5.4],[13.7,3],[15,1.8]],
      ['#9daba0','#72938a','#6c8881','#c6ae86','#b19268']);
    part.rod([x-8,y+8,z+2],[x-15,y+12,z+2],2.1,'#879d90',7);
    turned(part,x+12,y+1.2,z+2,[[0,2],[1,3],[5,4.1],[5.5,3.6],[2,2]],
      ['#ad9c78','#ded1ad','#e4d9bc','#ad9c78'],10);
    const d=f.depth,wall=f.x+f.width/2-15;
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const fabric=(k,row)=>{
        const width=[.078,.027,.048][row],yy=[155,111,83][row];
        return [wall-1.4*Math.cos(k*Math.PI)-row*.7,yy+Math.sin(k*.65)*(row===2?1.7:.3),
          -f.z+side*(d*.19-d*width*(1-k/5))];
      };
      for(let row=0;row<2;row++)part.quad(fabric(j,row),fabric(j+1,row),fabric(j+1,row+1),fabric(j,row+1),
        j%2?'#d6bf9b':'#e6cfac');
    }
  }else{
    // Harbour master's leather chart case with stitched straps and brass hasps.
    part.box(x,y+7,z,44,13,20,'#8a654c');
    part.box(x,y+14,z,44,2.7,21,'#a68364');
    for(const side of [-1,1]){
      part.box(x+side*12,y+16,z,4,1.8,21,'#665746');
      part.box(x+side*12,y+8,z+10.7,4,13,1.4,'#665746');
      part.box(x+side*12,y+11,z+11.8,3.7,3.4,1.1,brass);
    }
    part.rod([x-4,y+16.5,z],[x-4,y+20,z],1.05,brass,5);
    part.rod([x+4,y+16.5,z],[x+4,y+20,z],1.05,brass,5);
    part.rod([x-4,y+20,z],[x+4,y+20,z],1.3,'#705c44',7);
  }
}

export function furnishCoastalRoom(batch,f){
  const part=batch('inside-'+f.spot),x=f.x,z=-f.z,w=f.width,d=f.depth,h=f.eaveHeight;
  const back=z-d/2,front=z+d/2,p=homes[f.spot],fish=f.use==='fish';
  const painted=p?.paint??(fish?'#758b82':'#799491');
  // Solid backed ceiling with modest board variation, interrupted by real
  // joists and housed ends. It has the same physical underside at every yaw.
  part.box(x,h-2.1,z,w+2,4,d+2,'#a58665');
  const count=Math.ceil(w/24);
  for(let i=0;i<count;i++)part.box(x-w/2+4+(i+.5)*(w-8)/count,h-4.25,z,(w-8)/count-.85,1.2,d-8,
    ['#c3aa87','#c8b08e','#c0a785','#c7ab87'][i%4]);
  for(const t of [-.34,0,.34]){
    const cz=z+d*t;
    part.box(x,h-12,cz,w-8,13,10,timber);
    for(const side of [-1,1]){
      const edge=x+side*(w/2-8);
      part.rod([edge,h-38,cz],[edge-side*28,h-12,cz],3.8,endgrain,5);
    }
  }

  if(!fish){
    // Floor strips use two staggered lengths per board and a dark, sealed
    // underfloor. The doorway remains flush and every new prop sits on a fixture.
    const rows=Math.ceil(w/20);
    for(let i=0;i<rows;i++){
      const left=x-w/2+6+i*(w-12)/rows,right=left+(w-12)/rows-.85;
      const joint=back+d*(.19+((i*7)%13)*.048);
      for(const [lo,hi] of [[back+5,joint-.6],[joint+.6,front-5]])part.quad(
        [left,2.65,lo],[left,2.65,hi],[right,2.65,hi],[right,2.65,lo],board[(i+(lo<joint?0:2))%5]);
    }
    for(const side of [-1,1]){
      const wall=x+side*(w/2-5.5),inward=-side;
      part.box(wall,29,z,3,53,d-9,painted);
      for(let j=0;j<12;j++)part.box(wall+inward*1.5,29,z+(j-5.5)*(d-14)/12,1,51,1.5,'#827d67');
      part.box(wall+inward*2.6,59,z,5,5,d-9,endgrain);
      part.box(wall+inward*2,9,z,5,13,d-8,timber);
      // The divided-light sash is an open gap in the matching structural
      // wall. A timber lining and rolled reed blind have thickness at oblique views.
      const ww=d*.39,wy=115,fx=wall+inward*4;
      for(const sideZ of [-1,1])part.box(fx,wy,z+sideZ*(ww*.5+2.8),6,65,5,endgrain);
      part.box(fx+inward*3.8,wy-34,z,12,5,ww+15,endgrain);
      part.box(fx+inward,wy+34,z,7,6,ww+14,timber);
      part.rod([fx+inward*6,wy+39,z-ww*.51],[fx+inward*6,wy+39,z+ww*.51],4.2,'#bdab82',8);
      for(const t of [-.28,.27])part.rod([fx+inward*8,wy+35,z+t*ww],[fx+inward*7,wy+44,z+t*ww],1.15,rebate,5);
      for(const k of [-.46,.46])part.box(wall+inward*2,h/2,z+d*k,7,h-7,8,timber);
      part.box(wall+inward*1.5,h-22,z,5,11,d-8,endgrain);
    }
    // Rear elevation: warm lime above a boxed dado. Neither occupies the
    // entry or the sides of the existing readable shelf.
    part.box(x,(h+58)/2,back+5.5,w-12,h-58,2.2,plaster[f.spot.length%3]);
    part.box(x,30,back+6,w-10,55,3,painted);
    part.box(x,59,back+8,w-9,5,6,endgrain);
    part.box(x,h-20,back+8,w-10,10,7,timber);
  }
  const counter=f.fixtures[0],shelf=f.fixtures[1];
  if(p){
    bookcase(part,shelf,back,p);quilt(part,counter,p);
    hangingWork(part,p.work,x+w*.16,159,back+11);
    cabinBelongings(part,f,p);
    // A reading light hangs over the bed, outside the clear walking aisle.
  }else if(!fish){
    const rz=-shelf.z;
    part.box(shelf.x,81,rz-shelf.depth*.40,shelf.width-3,43,4,timber);
    part.box(shelf.x,102,rz,shelf.width+2,5,shelf.depth-4,endgrain);
    for(const side of [-1,1])part.box(shelf.x+side*(shelf.width/2-3),83,rz,5,44,shelf.depth-6,painted);
    // Cooled barley tea, folded takeaway wrappers and a bowl of cape citrus.
    const serveZ=-counter.z,serveX=counter.x;
    for(let j=0;j<4;j++){
      const cz=serveZ+(j-1.5)*counter.depth/4;
      if(j===0){
        turned(part,serveX,64,cz,[[0,5],[2,8],[5,8.5],[19,6.8],[22,5.1],[23,4.1],[19,3.9]],
          ['#bbac8b','#8da49b','#76968e','#c0af8e','#dfcfa9','#9da491']);
        part.rod([serveX+6,70,cz],[serveX+11,73,cz],1.5,brass,6);
        part.rod([serveX+11,73,cz],[serveX+11,80,cz],1.3,brass,6);
        part.rod([serveX+11,80,cz],[serveX+6,82,cz],1.4,brass,6);
      }else if(j===2){
        turned(part,serveX,64,cz,[[0,3],[1,6],[6,11],[7,11.2],[7.4,10.3],[3,5]],
          ['#a9825c','#b9996f','#c3a37c','#dfc298','#a88862']);
        for(let k=0;k<3;k++){
          const a=k*Math.PI*2/3;
          turned(part,serveX+4.7*Math.cos(a),68,cz+4.7*Math.sin(a),[[0,1.6],[1.3,3.6],[4.5,4.2],[7.1,2.4],[7.8,.6]],
            ['#c19558','#ca9955','#d5a861','#80905c'],8);
        }
      }else{
        const cx=serveX;
        for(let k=0;k<2;k++){
          const cz0=cz+(k-.5)*8;
          part.box(cx,68,cz0,23,7,7.6,j===1?'#c6b397':'#809d97');
          part.box(cx-2,71.9,cz0,3,1.2,7.8,'#a28262');
          part.box(cx-2,68,cz0+3.95,3,7,.9,'#ad906b');
        }
      }
    }
    for(const r of [counter,shelf]){
      const face=r===counter,span=face?r.depth:r.width,sideX=r.x-(face?r.width/2-1:0),sideZ=-r.z+(face?0:r.depth/2-1);
      for(const k of [-1.5,-.5,.5,1.5]){
        const xx=sideX+(face?0:k*span/4),zz=sideZ+(face?k*span/4:0);
        part.box(xx,33,zz,face?3:span/4-2,45,face?span/4-2:3,painted);
        part.box(xx-(face?1.4:0),34,zz+(face?0:1.4),face?3:span/4-7,35,face?span/4-7:3,'#a4ad98');
      }
    }
    for(let i=0;i<5;i++){
      const cx=shelf.x+(i-2)*shelf.width*.18,cy=105;
      turned(part,cx,cy,rz,[[0,4],[2,6],[14+i%3*2,7],[16+i%3*2,7.6],[17+i%3*2,4]],['#c5b494','#8aabab','#678e91','#d3c09c']);
      turned(part,cx,cy,rz+14,[[0,3],[1,4],[5,6.5],[6,6.6],[5,5.5],[2,2.5]],['#cfbc98','#b88269','#ddd1b2']);
    }
    hangingWork(part,'log',x+w*.21,157,back+10);
  }else{
    // The market's rear hatches and trays are working openings. Hang the
    // scales and price slates at the worktop, clear of the wet aisle.
    const cx=counter.x, cz=-counter.z;
    for(let i=0;i<4;i++)marketCatch(part,cx,cz-(i-1.5)*counter.depth/4,i);
    part.rod([cx+22,60,cz-28],[cx+22,105,cz-28],2.4,rebate,7);
    part.rod([cx+22,103,cz-28],[cx-8,103,cz-28],2,brass,7);
    for(const sd of [-1,1])part.rod([cx-8,101,cz-28],[cx-8+sd*8,84,cz-28],.7,'#928365',4);
    turned(part,cx-8,79,cz-28,[[0,3],[2,7],[5,10],[5.8,9.3],[2.4,4]],['#a99b76','#b9aa83']);
  }
  const lampX=counter.x-4,lampZ=-counter.z+(p?-18:22);
  part.rod([lampX,h-4,lampZ],[lampX,h-36,lampZ],1.3,'#66594d',6);
  turned(part,lampX,h-63,lampZ,[[0,4],[2,7],[12,8],[16,5.5],[18,4]],['#d3ad78','#e8cca0','#e1c59c','#8c7656']);
  turned(part,lampX,h-51,lampZ,[[0,15],[1.7,16],[7,9.4],[14,4],[16,2.8]],['#bba57c',painted,painted,brass]);
  return part.finish();
}
