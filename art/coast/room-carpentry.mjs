import { layFishTrays, fitFilletingBench } from './fish-counter.mjs';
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

// A working shelf has a place for hot crockery, packed lunches and the
// tea things. The lower shelf begins at the actual 60-unit counter surface.
function supperShelf(part,shelf,z){
  const x=shelf.x,w=shelf.width,upper=104.5;
  const lacquer=['#895240','#9f6750','#bb8767','#5f4136'];
  const celadon=['#a4b6a6','#81a49b','#658b87','#e4d5b4'];
  function bowl(cx,y,cz,r,tones){
    part.finishAs?.(3);
    turned(part,cx,y,cz,[[0,r*.37],[1.2,r*.4],[2,r*.51],[r*.63,r],[r*.73,r*1.02],[r*.75,r*.9],[2.8,r*.45]],tones,12);
    part.finishAs?.(0);
  }
  for(let j=0;j<3;j++)bowl(x-w*.31+j*.42,upper+j*2.65,z+3-j*.25,9.1,celadon);
  bowl(x-w*.30+14,upper,z+7,7.1,lacquer);
  for(let j=0;j<2;j++)bowl(x+w*.24,60+j*2.6,z+2,9.7,lacquer);
  bowl(x+w*.26+15,60,z+6,7.7,celadon);
  // Pale washi folds meet along a real diagonal seam. A knot and two loose
  // ends lie on the top face rather than intersecting the next parcel.
  for(const [u,v,wid,depth,tilt,tone] of [[-.27,3,23,13,.14,'#dbc6a4'],[-.08,-2,21,13,-.19,'#9cae9a']]){
    const cx=x+w*u,c=Math.cos(tilt),sn=Math.sin(tilt);
    const pt=(u,h,v0)=>[cx+u*c-v0*sn,60+h,z+v+u*sn+v0*c];
    const hw=wid*.5,hd=depth*.5;
    const shape=[[-hw+2,-hd],[hw-1,-hd],[hw,-hd+2],[hw,hd-2],[hw-2,hd],[-hw+1,hd],[-hw,hd-2],[-hw,-hd+1]];
    const ring=(k,h,shrink)=>pt(shape[k%8][0]*shrink,h,shape[k%8][1]*shrink);
    for(let j=0;j<8;j++){
      part.quad(ring(j,0,.9),ring(j+1,0,.9),ring(j+1,5.4,1),ring(j,5.4,1),tone);
      part.tri(ring(j,5.4,1),ring(j+1,5.4,1),pt(-1.2,6.7,.4),j%4===0?'#bbab8c':tone);
    }
    part.rod(pt(-1.3,6.7,-depth*.44),pt(-1.3,6.7,depth*.46),.54,'#9a7954',5);
    part.rod(pt(-1.3,6.8,.3),pt(2.6,8.3,1.2),.7,'#a5815e',5);
    part.rod(pt(-1.3,6.8,.3),pt(-4.1,6.6,2.2),.53,'#a5815e',5);
  }
  // A lidded earthenware pot rests on a cork trivet. The handles are hollow,
  // the rim sits proud of the shoulder and the vent is offset from the knob.
  const potX=x+w*.12,potZ=z-.3;
  turned(part,potX,upper,potZ,[[0,7.7],[1.1,8.3],[1.4,.01]],['#967e58','#b19b72']);
  part.finishAs?.(3);
  turned(part,potX,upper+1.4,potZ,[[0,5.8],[1.6,7.6],[4.3,10.3],[7.2,11.5],[9,11.2],
    [9.5,11.6],[10.4,11.5],[10.9,10.7],[12.1,9.5],[14.0,5.3],[14.6,1.6],
    [15.6,1.5],[16.4,2.3],[17.1,1.8],[17.4,.05]],
    ['#7c6954','#8b7763','#ac8974','#b89d86','#675c50','#9a8873','#b1a28b','#768c83','#85998b','#a3aa93','#7a897c','#72796b','#808679','#8e9989'],18);
  for(const sign of [-1,1]){
    const at=a=>[potX+sign*(10.2+4.3*Math.sin(a)),upper+8.1+.64*Math.sin(a),potZ+3.7*Math.cos(a)];
    for(let j=0;j<5;j++)part.rod(at(j*Math.PI/5),at((j+1)*Math.PI/5),1.02,'#9a826a',6);
  }
  part.finishAs?.(0);
  const tinX=x+w*.34;
  turned(part,tinX,upper,z-4,[[0,5.2],[1.2,6],[16,6],[17.2,6.3],[18,6.3],[18.2,.01]],
    ['#907752','#ab9269','#a28c63','#776b53','#b7a47c'],12);
  part.quad([tinX-2,upper+4,z+2.05],[tinX+2,upper+4,z+2.05],[tinX+2,upper+14,z+2.05],[tinX-2,upper+14,z+2.05],'#ddd0b4');
  part.finishAs?.(2);
  const cloth=(u,row)=>{
    const reach=[shelf.depth*.26,shelf.depth*.47,shelf.depth*.48,shelf.depth*.48],
      y=[60.7,60.8,55.4,39.1],wave=Math.sin(u*Math.PI*3.6);
    return [x-w*.31+u*14.3,y[row]+(row===3?1.3*wave:0),z+reach[row]+wave*row*.51+1.15];
  };
  for(let j=0;j<8;j++)for(let k=0;k<3;k++)
    part.quad(cloth(j/8,k),cloth((j+1)/8,k),cloth((j+1)/8,k+1),cloth(j/8,k+1),
      j===1||j===6?'#7a9a94':j%2?'#dfd2ad':'#e1d6b7');
  part.finishAs?.(0);
  // A striped tenugui and a scooping spoon overlap at their own thickness.
  for(let i=0;i<3;i++)part.box(x+w*.03+i*.2,61+i*1.4,z+4,14,1.3,12,i%2?'#cbcfb6':'#56827f');
  part.rod([x+w*.39,upper+1,z+1],[x+w*.33,upper+2.4,z+10],1.0,'#ab875e',6);
  bowl(x+w*.33,upper+1,z+11,3,['#9d7f58','#a78c63','#b7976d']);
}

function bookcase(part,s,back,palette,living){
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
  // A tide log waits open on the upper shelf. Pages curl toward the gutter
  // and a fading strip of binding cloth hangs slightly over the front edge.
  if(living){
    const cx=x-w*.20,cz=z+2,level=top+2.4;
    part.finishAs?.(2);part.box(cx,level,cz,32,1.7,18,'#766856');
    part.finishAs?.(1);
    const page=(u,v)=>[cx+u*14.8,level+1.35+1.75*Math.sin(Math.PI*Math.abs(u))+.48*Math.abs(u),cz+v*8.1];
    for(const sign of [-1,1])for(let i=0;i<4;i++){
      const a=sign*i/4,b=sign*(i+1)/4;
      part.quad(page(a,-1),page(b,-1),page(b,1),page(a,1),'#ddcba9');
      for(let j=0;j<4;j++){
        const v=-.65+j*.30,l=page(a,v),h=page(b,v);
        l[1]+=.07;h[1]+=.07;
        part.quad(l,h,[h[0],h[1],h[2]+.24],[l[0],l[1],l[2]+.24],'#a69476');
      }
    }
    part.quad([cx-1,level+1.55,cz-2],[cx+1,level+1.55,cz-2],[cx+1.3,level+1.5,cz+8.9],[cx-.7,level+1.5,cz+8.9],'#987762');
    part.finishAs?.(0);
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

function quilt(part,bed,p,living){
  const x=bed.x,z=-bed.z,w=bed.width,d=bed.depth;
  const shades=[p.linen,p.paint,p.linen], end=z+d*.47,start=z-d*.21;
  const across=t=>x-w*.49+t*w*.98;
  part.finishAs?.(2);
  const quiltTop=t=>43+6*Math.sin(Math.PI*t)**.65;
  for(let j=0;j<6;j++){
    const lo=start+(end-start)*j/6,hi=start+(end-start)*(j+1)/6;
    for(let k=0;k<8;k++){
      const u=k/8,v=(k+1)/8,xx=across,h=quiltTop;
      const tone=living?(j===4?p.paint:p.linen):shades[(j+k)%3];
      part.quad([xx(u),h(u),lo],[xx(v),h(v),lo],[xx(v),h(v),hi],[xx(u),h(u),hi],tone);
      if(j===4 || !living && j===1)part.quad([xx(u),h(u)+.38,lo+1],[xx(v),h(v)+.38,lo+1],
        [xx(v),h(v)+.38,lo+2.2],[xx(u),h(u)+.38,lo+2.2],p.seam);
    }
  }
  if(living){
    // Sashiko running stitches follow the duvet's crown. Broken indigo waves
    // of different heights remain legible along the folded foot of each bed.
    for(let band=0;band<2;band++)for(let i=0;i<29;i++){
      const mark=u=>[across(u),quiltTop(u)+.46,
        end-d*(.10+band*.046)-3.1*Math.abs(Math.sin(u*Math.PI*3))];
      const a=mark((i+.22)/29),b=mark((i+.83)/29);
      part.quad(a,b,[b[0],b[1],b[2]+.83],[a[0],a[1],a[2]+.83],p.seam);
    }
  }
  for(const side of [-1,1]){
    const edge=x+side*w*.49;
    part.quad([edge,43,start],[edge,43,end],[edge+side*2.2,33,end-1],[edge+side*2.2,34,start+1],p.paint);
  }
  // Pillow and headboard stand inside the original bed footprint.
  if(living){
    // The turned-down sheet rests on the duvet. Its hem is slightly askew and
    // follows the curved flanks of the mattress all the way to the side seam.
    const fold=(u,edge,height)=>[across(u),quiltTop(u)+height,
      start+edge*(d*.091+1.7*Math.sin(4.8*u)-2.6*u)];
    for(let k=0;k<8;k++){
      const u=k/8,v=(k+1)/8;
      part.quad(fold(u,0,.13),fold(v,0,.13),fold(v,.83,.43),fold(u,.83,.43),'#e5d8bc');
      part.quad(fold(u,.83,.43),fold(v,.83,.43),fold(v,1,.16),fold(u,1,.16),'#d8c6ab');
    }
    // Stitched percale, with a pinched hem and a soft domed crown on both sides.
    const pillow=(radius,a)=>{
      const co=Math.cos(a),si=Math.sin(a),square=t=>Math.sign(t)*Math.abs(t)**.69;
      return [x+square(co)*w*.443*radius,47+8.1*(1-radius*radius),z-d*.33+square(si)*16.5*radius];
    };
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10,b=(k+1)*Math.PI/10;
      for(const [lo,hi,tone] of [[0,.52,'#efdfbe'],[.52,.87,'#e9d9b9'],[.87,1,'#d3bda1']])
        part.quad(pillow(lo,a),pillow(lo,b),pillow(hi,b),pillow(hi,a),tone);
      part.rod(pillow(.91,a),pillow(.91,b),.48,p.seam,4);
    }
  }else part.box(x,47,z-d*.33,w*.77,12,24,'#eadcbb');
  part.finishAs?.(0);
  part.box(x,51,z-d*.46,w*.96,40,5,p.wood);
  for(const dx of [-.35,0,.35])part.box(x+dx*w,58,z-d*.438,3,18,2,endgrain);
}

function servingList(part,x,y,z,living){
  part.box(x,y-15,z,76,44,3,timber);part.box(x,y-15,z+2,69,37,2,'#d8c8a8');
  if(!living)for(let i=0;i<6;i++)part.box(x-3+i%2*4,y-3-i*4,z+3.6,48-i%3*7,.85,.7,'#9f8a6b');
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

// Four coastal households use the rear wall above the existing, readable
// cabinet as a working display. Relief and joinery stay behind its footprint.
const householdFinish={
  netHome:{deck:['#a88b68','#ae9470','#a38967','#b29a77'],soffit:['#ba9b78','#c1a680','#b69a75','#c3a784'],joist:'#765e45',width:23},
  capeHome:{deck:['#bc9f7c','#c3aa83','#b89b77','#c4a983'],soffit:['#d8c9ac','#d4c3a5','#ddceb2','#d8c6a7'],joist:'#746352',width:17},
  portHome:{deck:['#bca98c','#c5b294','#c0ae91','#cab799'],soffit:['#cad1bc','#cbd1be','#c3cab5','#d0d4c0'],joist:'#788a7c',width:20},
  warehouse:{deck:['#9c7d63','#a6876b','#a18264','#a98c70'],soffit:['#b3b5a2','#b4b7a6','#b2b29d','#bdc1ad'],joist:'#745444',width:25}
};
function householdWall(part,f,back){
  const cx=f.x-17,wall=back+10,cy=f.eaveHeight-51;
  const point=(x,y,face=0)=>[cx+x,cy+y,wall+face];
  const beam=(a,b,r,tone,n=5)=>part.rod(point(...a),point(...b),r,tone,n);
  const face=(a,b,c,tone)=>part.tri(point(...a),point(...b),point(...c),tone);
  const panel=(u,v,z,w,h,d,tone)=>part.box(cx+u,cy+v,wall+z,w,h,d,tone);
  const line=(a,b,tone,r=.85,face=4)=>beam([a[0],a[1],face],[b[0],b[1],face],r,tone,4);

  if(f.spot==='netHome'){
    // Cork headrope and a slack asymmetric belly: each diamond follows the
    // sag of the hung net, with the lower left corner reaching the repair rack.
    const cols=15,rows=6;
    const knot=(i,j)=>{
      const t=(i+(j%2*.5))/cols,sag=Math.sin(t*Math.PI);
      return [-98+180*t,28-11*sag-j*(6+4.5*sag)-9*(1-t)*j/rows,4+3*sag+1.2*Math.sin(j*.9+t*4)];
    };
    const cord=(a,b,color)=>{
      // One two-sided woven ribbon: the mounting wall hides its reverse and
      // the varied physical depth keeps adjacent knots apart.
      const dx=b[0]-a[0],dy=b[1]-a[1],inv=.9/Math.hypot(dx,dy),nx=-dy*inv,ny=dx*inv;
      part.quad(point(a[0]-nx,a[1]-ny,a[2]),point(a[0]+nx,a[1]+ny,a[2]+.25),
        point(b[0]+nx,b[1]+ny,b[2]+.25),point(b[0]-nx,b[1]-ny,b[2]),color);
    };
    for(let i=0;i<cols;i++){
      beam(knot(i,0),knot(i+1,0),1.7,'#958064',6);
      if(i%2===0){
        const [u,v,d]=knot(i+.27,0);
        turned(part,cx+u,cy+v-3,wall+d,[[0,2.3],[1,3.5],[5.6,3.8],[7.2,2.4]],['#a87e4c','#c0a06c','#aa8958'],8);
      }
      for(let j=0;j<rows;j++){
        cord(knot(i,j),knot(i,j+1),'#5e7869');
        const adjacent=i+(j%2?1:-1);
        if(adjacent>=0 && adjacent<=cols)cord(knot(i,j),knot(adjacent,j+1),'#8b9675');
      }
    }
    for(const x of [-99,83]){panel(x,31,1,7,9,9,'#815b40');panel(x,31,6,3,4,2,'#a18c66');}
    // Wood shuttle wound with pale twine at the left of the hanging net.
    beam([-111,26,4],[-102,-16,9],2.9,'#b99161',6);
    for(let j=0;j<5;j++)beam([-111+j*.52,13-j*2.8,7],[-105+j*.52,12-j*2.8,8],1.2,'#cfbb91',5);
    return;
  }
  if(f.spot==='capeHome'){
    // A wall-mounted brass compass rose and weather bar over the real
    // telescope. The long North pointer, quadrant ticks and deep face work at room scale.
    panel(0,0,0,143,66,4,'#7c6651');panel(0,0,3,136,60,2.5,'#667e80');
    const dialX=-15,radius=27;
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14,b=(i+1)*Math.PI/14,at=(ang,r,z)=>[dialX+Math.cos(ang)*r,Math.sin(ang)*r,z];
      face([dialX,0,5.3],at(a,radius,5.3),at(b,radius,5.3),'#e2d1a6');
      beam(at(a,radius,6),at(b,radius,6),1.6,'#ac9164',5);
      if(i%2===0)beam(at(a,radius-2,6),at(a,radius-(i%7===0?7:4),6),.85,'#675d4f',4);
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,rr=i%2?13:22.5;
      const p=[dialX+rr*Math.cos(a),rr*Math.sin(a),7];
      face([dialX,0,7.2],[dialX+3.5*Math.cos(a+Math.PI/2),3.5*Math.sin(a+Math.PI/2),7],p,'#7e9186');
      face([dialX,0,7.2],p,[dialX-3.5*Math.cos(a+Math.PI/2),-3.5*Math.sin(a+Math.PI/2),7],i===2?'#ac6d50':'#556f70');
    }
    for(const x of [35,49]){
      panel(x,-1,5,4,45,3,'#af976d');
      for(let j=0;j<9;j++)panel(x+2,17-j*4.6,7,3+j%2*2,.8,1,'#e6d6af');
    }
    return;
  }
  if(f.spot==='portHome'){
    // The family chart is unrolled from a rod. Hand-inked soundings surround
    // a blue-green bay and an offlying island, all attached to the parchment.
    panel(2,0,1,164,66,2.8,'#b3a184');panel(2,0,2.9,160,63,1.5,'#e3d4b0');
    beam([-85,33,4],[89,33,4],2.7,'#98734f',8);
    beam([-77,-32,5],[81,-32,5],1.9,'#a78a60',7);
    const coast=[[-77,-13],[-64,-9],[-55,1],[-43,-2],[-33,9],[-18,15],[-8,8],[-1,6],
      [10,12],[20,9],[25,-3],[35,-8],[45,-5],[56,2],[70,-2],[80,-10]];
    for(let j=1;j<coast.length;j++){
      const a=coast[j-1],b=coast[j];
      part.quad(point(a[0],a[1],4.2),point(b[0],b[1],4.2),point(b[0],-28,4.2),point(a[0],-28,4.2),'#8eaaa0');
      line(a,b,'#6a8981',1.05,5);
      if(j%3===1)line([a[0]+2,a[1]-8],[b[0]-2,b[1]-7],'#b4c1ac',.6,4.8);
    }
    face([4,-17,5],[15,-12,5],[21,-18,5],'#c9bea0');face([4,-17,5],[21,-18,5],[12,-21,5],'#c9bea0');
    for(const [x,y] of [[-44,-16],[-21,-7],[30,-18],[56,-14]])line([x-2,y],[x+2,y], '#697f76',.55,5.1);
    line([-62,19],[-52,19],'#987f63',.75,5);line([-62,15],[-56,15],'#987f63',.75,5);
    return;
  }
  // A half-hull of the pilot's working sailboat: shaped timber, real raised
  // spars, square stern, projecting bowsprit and a pair of signal pennants.
  panel(-1,5,.5,198,69,2.4,'#7f654e');
  panel(-1,5,2,191,62,1.3,'#637d79');
  panel(-1,-17,3.8,175,6,11,'#a27c55');
  for(const u of [-45,38])panel(u,-10,2,5,15,6,'#a1845e');
  const rim=[[-72,-2,5],[-50,-8,6],[-2,-9,8],[45,-5,7],[75,5,6]];
  const keel=[[-68,-9,3],[-45,-16,5],[1,-17,7],[42,-12,5],[75,5,6]];
  for(let i=1;i<rim.length;i++){
    part.quad(point(...rim[i-1]),point(...rim[i]),point(...keel[i]),point(...keel[i-1]),i%2?'#825744':'#93684b');
    beam(rim[i-1],rim[i],1.5,'#d1b083',5);
  }
  beam([-15,-9,7],[-13,37,7],1.65,'#927856',7);
  beam([44,-4,8],[78,9,8],1.2,'#ae916d',6);
  face([-16,34,7],[-18,0,9],[-63,2,11],'#cc9473');
  face([-10,33,7],[47,0,8],[-10,-1,10],'#ebd5a8');
  beam([-66,-2,5],[-13,34,7],.7,'#a08b6b',4);
  beam([-13,34,7],[72,7,7],.7,'#a08b6b',4);
  face([-13,35,8],[4,31,10],[-13,28,8],'#698a8a');
  for(const [x,y] of [[-90,14],[86,19]]){
    panel(x,y,2,12,18,2,'#758e91');panel(x,y,3.5,12,5,1,'#d1b78c');
  }
}

function householdFloor(part,f){
  // The mat is thin, flush at its edge and on the same walkable floor.
  // Two painted runners and the softer hemp/linen rugs reflect different use.
  const x=f.x-f.width*.22,z=-f.z+f.depth*.07;
  const strip=(u,v,w,d,tint,y=3.85)=>part.quad([x+u-w/2,y,z+v-d/2],[x+u-w/2,y,z+v+d/2],
    [x+u+w/2,y,z+v+d/2],[x+u+w/2,y,z+v-d/2],tint);
  if(f.spot==='netHome'||f.spot==='portHome'){
    const hemp=f.spot==='netHome',w=hemp?74:87,d=hemp?100:111;
    strip(0,0,w,d,hemp?'#89927a':'#759a99');
    strip(0,0,w-8,d-9,hemp?'#ae9b70':'#d5c5a3',4.15);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++)strip(0,side*(d/2-9-i*3.1),w-10,i%2?1.2:2,hemp?'#88865f':'#729695',4.45);
      for(let i=-5;i<=5;i++)strip(i*w/12,side*(d/2+1.1),1.3,4,hemp?'#ab986f':'#cfc2a1',3.8);
    }
  }else if(f.spot==='warehouse'){
    for(const side of [-1,1]){
      strip(side*36,8,3.2,114,'#bca182');strip(side*36+3,8,1.4,114,'#8f785e',4);
      for(let i=0;i<5;i++)strip(side*36,48-i*21,2.3,2.3,'#7c6f58',4.3);
    }
  }
}

export function furnishCoastalRoom(batch,f,living=false){
  const part=batch('inside-'+f.spot),x=f.x,z=-f.z,w=f.width,d=f.depth,h=f.eaveHeight;
  const back=z-d/2,front=z+d/2,p=homes[f.spot],fish=f.use==='fish';
  const finish=householdFinish[f.spot];
  const decking=finish?.deck??board;
  const ceiling=finish?.soffit??['#c3aa87','#c8b08e','#c0a785','#c7ab87'];
  const painted=p?.paint??(fish?'#758b82':'#799491');
  // Solid backed ceiling with modest board variation, interrupted by real
  // joists and housed ends. It has the same physical underside at every yaw.
  part.box(x,h-2.1,z,w+2,4,d+2,'#a58665');
  const count=Math.ceil(w/24);
  for(let i=0;i<count;i++)part.box(x-w/2+4+(i+.5)*(w-8)/count,h-4.25,z,(w-8)/count-.85,1.2,d-8,
    ceiling[i%ceiling.length]);
  for(const t of [-.34,0,.34]){
    const cz=z+d*t;
    part.box(x,h-12,cz,w-8,13,10,finish?.joist??timber);
    for(const side of [-1,1]){
      const edge=x+side*(w/2-8);
      part.rod([edge,h-38,cz],[edge-side*28,h-12,cz],3.8,endgrain,5);
    }
  }

  if(!fish){
    // Floor strips use two staggered lengths per board and a dark, sealed
    // underfloor. The doorway remains flush and every new prop sits on a fixture.
    const crosswise=f.spot==='capeHome'||f.spot==='warehouse';
    const breadth=crosswise?d:w,length=crosswise?w:d,rows=Math.ceil(breadth/(finish?.width??20));
    const onFloor=(u,v)=>crosswise?[x+v,2.65,z+u]:[x+u,2.65,z+v];
    for(let i=0;i<rows;i++){
      const left=-breadth/2+6+i*(breadth-12)/rows,right=left+(breadth-12)/rows-.85;
      const joint=length*(-.31+((i*7)%13)*.048);
      for(const [lo,hi] of [[-length/2+5,joint-.6],[joint+.6,length/2-5]])
        part.quad(onFloor(left,lo),onFloor(left,hi),onFloor(right,hi),onFloor(right,lo),decking[(i+(lo<joint?0:2))%decking.length]);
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
    part.finishAs?.(1);
    part.box(x,(h+58)/2,back+5.5,w-12,h-58,2.2,plaster[f.spot.length%3]);
    part.finishAs?.(0);
    part.box(x,30,back+6,w-10,55,3,painted);
    part.box(x,59,back+8,w-9,5,6,endgrain);
    part.box(x,h-20,back+8,w-10,10,7,timber);
  }
  const counter=f.fixtures[0],shelf=f.fixtures[1];
  if(p){
    bookcase(part,shelf,back,p,living);quilt(part,counter,p,living);
    householdWall(part,f,back);
    cabinBelongings(part,f,p);
    householdFloor(part,f);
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
    if(living)supperShelf(part,shelf,rz);
    else for(let i=0;i<5;i++){
      const cx=shelf.x+(i-2)*shelf.width*.18,cy=105;
      turned(part,cx,cy,rz,[[0,4],[2,6],[14+i%3*2,7],[16+i%3*2,7.6],[17+i%3*2,4]],['#c5b494','#8aabab','#678e91','#d3c09c']);
      turned(part,cx,cy,rz+14,[[0,3],[1,4],[5,6.5],[6,6.6],[5,5.5],[2,2.5]],['#cfbc98','#b88269','#ddd1b2']);
    }
    servingList(part,x+w*.21,157,back+10,living);
  }else{
    // The market's rear hatches and trays are working openings. Hang the
    // scales and price slates at the worktop, clear of the wet aisle.
    const cx=counter.x, cz=-counter.z;
    if(living){layFishTrays(part,counter);fitFilletingBench(part,shelf);}
    else for(let i=0;i<4;i++)marketCatch(part,cx,cz-(i-1.5)*counter.depth/4,i);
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
