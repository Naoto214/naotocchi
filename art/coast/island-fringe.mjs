// Private expedition only. Dimensions, port opening, old-growth trunks and the
// tidal margin come from the island the ferry actually visits.
const BARK=0,SPRAY=1,BANANA=2,SCREW=3,THATCH=4,STONE=5,PLAIN=7,PLANK=8;
const TAU=Math.PI*2;
function noise(x){const s=Math.sin(x*78.366+31.427)*43758.542;return s-Math.floor(s);}
function coastAt(points,z){
  if(z<=points[0][1])return points[0][0];
  for(let i=1;i<points.length;i++)if(z<=points[i][1]){
    const [x0,z0]=points[i-1],[x1,z1]=points[i];return x0+(x1-x0)*(z-z0)/(z1-z0||1);
  }
  return points.at(-1)[0];
}

function craft(T){
  const pos=[],colour=[],uv=[],bend=[],indices=[],brush=new T.Color();
  function point(p,tex,u,v,col,wind=0){
    const k=pos.length/3;
    pos.push(p[0],p[1],-p[2]);brush.set(col);
    colour.push(Math.round(255*brush.r),Math.round(255*brush.g),Math.round(255*brush.b));
    // Timber shares the white fittings' atlas cell. Keep plain fittings in
    // its padded swatch and sample below that swatch for real plank grain.
    if(tex===PLANK){tex=PLAIN;v*=.81;}else if(tex===PLAIN){u=.072;v=.927;}
    uv.push(Math.round(65535*(tex%4*256+7+u*242)/1024),Math.round(65535*(256-Math.floor(tex/4)*256+7+v*242)/512));bend.push(Math.round(wind*255));return k;
  }
  function quad(p,tex,col,wind){
    const a=p.map((v,i)=>point(v,tex,[0,1,1,0][i],[0,0,1,1][i],col,wind?.[i]??0));
    indices.push(a[0],a[1],a[2],a[0],a[2],a[3]);
  }
  function box(x,y,z,w,h,d,tex,col){
    const l=x-w/2,r=x+w/2,n=z-d/2,f=z+d/2,t=y+h;
    quad([[r,y,n],[l,y,n],[l,t,n],[r,t,n]],tex,col);quad([[l,y,f],[r,y,f],[r,t,f],[l,t,f]],tex,col);
    quad([[l,y,n],[l,y,f],[l,t,f],[l,t,n]],tex,col);quad([[r,y,f],[r,y,n],[r,t,n],[r,t,f]],tex,col);
    quad([[l,t,f],[r,t,f],[r,t,n],[l,t,n]],tex,col);
  }
  function stem(path,tex,col,sides=7){
    const rings=[];
    for(let j=0;j<path.length;j++){
      const p=path[j],prev=path[Math.max(0,j-1)],next=path[Math.min(path.length-1,j+1)];
      const axis=new T.Vector3(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize();
      const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)<.91?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),v=new T.Vector3().crossVectors(axis,u);
      const ring=[];
      for(let i=0;i<=sides;i++){
        const co=Math.cos(i*TAU/sides)*p[3],si=Math.sin(i*TAU/sides)*p[3];
        ring.push(point([p[0]+u.x*co+v.x*si,p[1]+u.y*co+v.y*si,p[2]+u.z*co+v.z*si],tex,i/sides,j/(path.length-1),col));
      }
      if(j)for(let i=0;i<sides;i++)indices.push(rings[j-1][i],ring[i],ring[i+1],rings[j-1][i],ring[i+1],rings[j-1][i+1]);
      rings.push(ring);
    }
  }
  function blade(x,y,z,angle,reach,rise,sag,width,tex,col,phase=0,motion=.6,sections=4){
    const co=Math.cos(angle),si=Math.sin(angle),rows=[];
    for(let j=0;j<=sections;j++){
      const t=j/sections,h=y+rise*t+sag*Math.sin(t*Math.PI),r=reach*(t*.83+.17*t*t);
      const cx=x+co*r,cz=z+si*r,row=[];
      // The atlas determines the leaf's outline. Fold both halves along its
      // raised midrib and arc the lamina progressively under its own weight.
      for(const k of [-1,0,1]){
        const w=width*k*(.85+.15*t),tilt=(k===0?0:width*.16*Math.sin(t*Math.PI))+(k===1?width*.05:0)*Math.sin(t*2+phase);
        row.push(point([cx-si*w,h-tilt,cz+co*w],tex,(k+1)/2,t,col,t*motion));
      }
      if(j)for(let k=0;k<2;k++)indices.push(rows[j-1][k],row[k],row[k+1],rows[j-1][k],row[k+1],rows[j-1][k+1]);
      rows.push(row);
    }
  }
  function finish(keep){
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Uint8BufferAttribute(colour,3,true));
    g.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true));g.setAttribute('islandBend',new T.Uint8BufferAttribute(bend,1,true));g.setIndex(indices);g.computeVertexNormals();
    const normals=g.attributes.normal.array;g.setAttribute('normal',new T.Int16BufferAttribute(normals.map(n=>Math.round(n*32767)),3,true));
    g.computeBoundingSphere();g.boundingSphere.radius+=9;return g;
  }
  return {quad,box,stem,blade,finish};
}

function mangrove(b,x,y,z,h,k){
  const crown=[x+8,y+h*.65,z-12];
  b.stem([[x,y-12,z,h*.063],[x-3,y+h*.21,z+3,h*.064],[x+4,y+h*.43,z-3,h*.05],[...crown,h*.026]],BARK,'#c7b5a0');
  // Prop roots branch ABOVE the tidal line, then split and penetrate the
  // mud. A boat-side view sees open space between them in every direction.
  for(let i=0;i<8;i++){
    const a=i*2.399+k,co=Math.cos(a),si=Math.sin(a),r=h*(.19+.15*noise(i+k));
    b.stem([[x,y+h*(.23+.13*noise(i+k*3)),z,h*.031],[x+co*r*.68,y+h*.20,z+si*r*.68,h*.023],[x+co*r,y+h*.085,z+si*r,h*.016],[x+co*r*.97,y-14,z+si*r*.98,h*.011]],BARK,'#beab90',6);
    if(i%2===0)b.stem([[x+co*r*.72,y+h*.19,z+si*r*.72,h*.014],[x+co*r*.80-si*18,y+h*.045,z+si*r*.80+co*18,h*.008],[x+co*r*.86-si*25,y-12,z+si*r*.86+co*25,h*.005]],BARK,'#a79b81',5);
  }
  for(let i=0;i<8;i++){
    const a=i*2.399+k,r=h*(.20+.27*noise(i+13*k)),ux=Math.cos(a),uz=Math.sin(a);
    const top=[x+ux*r,y+h*(.69+.23*noise(i+k)),z+uz*r];
    b.stem([[...crown,h*.024],[x+ux*r*.52,y+h*.70,z+uz*r*.56,h*.018],[...top,h*.008]],BARK,'#baa78c',5);
    // Short, overlapping inner sprays make a rounded evergreen crown. The
    // long outer leaves remain separated against the bright water and sky.
    for(let j=0;j<3;j++){
      const aa=a+j*2.09+.38;
      b.blade(top[0]-ux*h*.12,top[1]-h*.105,top[2]-uz*h*.12,aa,h*.25,h*.16,h*.046,h*.13,SPRAY,'#a5bc85',i+j,.48,3);
    }
    for(let j=0;j<6;j++){
      const aa=a+(j-2.5)*.93,V=(.24+.11*noise(i*9+j+k))*h;
      b.blade(top[0]-ux*V*.19,top[1]-2+8*noise(j+k),top[2]-uz*V*.19,aa,V,h*(-.055+.09*noise(i+j)),h*.065,V*.66,SPRAY,
        (i+j)%3===0?'#c8d99a':(i+j)%3===1?'#abca91':'#dbe2b4',i+j,.74);
    }
  }
}

function underplant(b,x,y,z,h,k,kind,far=false){
  const banana=kind===0,spike=kind===2;
  const crown=banana?h*.40:spike?h*.18:h*.27;
  if(banana)b.stem([[x,y-2,z,h*.064],[x-2,y+crown*.65,z+2,h*.049],[x+2,y+crown,z+.3,h*.027]],BARK,'#9fa36f',6);
  for(let j=0;j<(spike?9:banana?7:6);j+=far?2:1){
    const a=k+j*2.399,r=h*(.31+.33*noise(k*2+j)),rise=h*(.17+.38*noise(j+k+29)),sag=h*(.13+.16*noise(j*4+k));
    b.blade(x,y+crown,z,a,r,rise-(spike?0:h*.13),sag,r*(spike?.13:banana?.43:.65),spike?SCREW:banana?BANANA:SPRAY,
      (j+k)%3===0?'#b6ce91':j%2?'#9fbc85':'#d0dba3',k+j,banana?.86:.47,far?2:4);
  }
  if(banana)b.blade(x,y+crown,z,k+.3,h*.10,h*.69,h*.04,h*.049,SCREW,'#d9d29e',k,.56,far?2:4);
  if(kind===3){
    const top=y+h*.83;
    b.stem([[x,y,z,h*.018],[x+h*.025,top,z,h*.012]],PLAIN,'#768b4e',4);
    for(let j=0;j<(far?3:6);j++){
      const a=k+j*2.399,co=Math.cos(a),si=Math.sin(a),yy=top-h*.26+j*h*.045,r=h*(.15-j*.012);
      b.quad([[x,yy,z],[x+co*r-si*r*.31,yy+h*.055,z+si*r+co*r*.31],[x+co*r*1.13,yy+h*.128,z+si*r*1.13],[x+co*r+si*r*.31,yy+h*.045,z+si*r-co*r*.31]],
        PLAIN,j%2?'#c76b40':'#d39352');
    }
  }
}

function oldGrowth(b,ob,ground,id){
  const {x,z,height:h}=ob,r=ob.collision?.hw??45;
  for(let i=0;i<7;i++){
    const a=id*.14+i*2.399,co=Math.cos(a),si=Math.sin(a),R=r*(1.09+.23*noise(i)),toe=r*(1.46+.39*noise(i+id));
    const p=(rad,y,off=0)=>[x+co*rad-si*off,ground+y,z+si*rad+co*off];
    b.quad([p(r*.43,0,-9),p(toe,0,-3),p(R,36,-2),p(r*.48,h*.36,-6)],BARK,'#bdad91');
    b.quad([p(r*.48,h*.36,-6),p(R,36,-2),p(R,34,3),p(r*.50,h*.35,6)],BARK,'#cfc1a2');
    b.quad([p(r*.50,h*.35,6),p(R,34,3),p(toe,0,3),p(r*.45,0,8)],BARK,'#aa9c79');
    const ey=ground+h*(.29+.13*noise(i+id));
    if(i%2===0)underplant(b,x+co*r*.69,ey,z+si*r*.69,h*.12,id+i,2);
    if(i<3){
      const rad=r*(.73+.20*noise(i+id)),xx=x+co*rad,zz=z+si*rad;
      b.stem([[xx,ground+8,zz,3],[xx+si*9,ground+h*.19,zz-co*8,3.2],[xx+si*19,ground+h*.41,zz-co*17,2.8],[xx+co*16,ground+h*.63,zz+si*16,2]],BARK,'#879069',5);
    }
  }
}

function roomCraft(b,f){
  const L=f.roofWidth*.5+19,D=f.roofDepth*.5+25,H=Math.min(D*.68,104),hip=L*.39;
  for(const k of [-1,1]){
    for(let u=0;u<5;u++){
      const a=u/5,c=(u+1)/5;
      b.quad([[-L+2*L*a,3,k*D],[-L+2*L*c,3,k*D],[-L+hip+2*(L-hip)*c,H,0],[-L+hip+2*(L-hip)*a,H,0]],THATCH,'#f4ddac');
    }
    for(const sign of [-1,1]){
      const A=[k*L,3,sign*D],B=[k*L,3,0],C=[k*(L-hip),H,0];
      b.quad([A,B,C,C],THATCH,'#efd7a6');
      b.stem([[...A,3.3],[...C,4.4]],BARK,'#c0ac85',6);
    }
    b.box(0,-6,k*D,2*L,10,8,THATCH,'#d7b780');
    b.box(k*L,-6,0,8,10,2*D,THATCH,'#ccad79');
  }
  b.stem([[-L+hip,H+1,0,5.3],[L-hip,H+1,0,5.3]],BARK,'#a58c65',8);
  for(let i=0;i<12;i++)for(const k of [-1,1]){
    const x=-L+9+(2*L-18)*i/11;
    b.stem([[x,-7,k*(D-20),2],[x,-8,k*D,2.6]],BARK,'#a99165',5);
  }
}

function weatheredScreens(b,f){
  const l=f.x-f.width/2,r=f.x+f.width/2,front=f.z-f.depth/2,back=f.z+f.depth/2;
  const e=f.eaveHeight;
  // The harbour looks onto the gable's West window. End the lattice on
  // either side of that glass, preserving the original interior and portal.
  for(const side of [-1,1]){
    const wall=side===-1?l:r,x=wall+side*6.6;
    for(const zz of [front+f.depth*.16,back-f.depth*.16])for(let i=0;i<8;i++){
      const z=zz+(i-3.5)*4.5;
      b.stem([[x,16,z,1.5],[x,e-17,z,1.6]],BARK,i%3===0?'#c8ad7e':'#dbbf8b',5);
    }
    for(const yy of [19,47,e-22])b.box(x,yy,f.z,4.4,4,f.depth-11,BARK,'#ad9474');
    b.box(x+side*3,78,f.z,13,5,f.depth*.45,BARK,'#b49c74');
    for(const z of [front+8,back-8]){
      b.stem([[x,e-61,z,3.1],[x+side*23,e-4,z,3.6]],BARK,'#bc9e72',6);
    }
  }
  for(const z of [back,front]){
    const sign=z===back?1:-1;
    for(let i=0;i<11;i++){
      const x=l+17+(f.width-34)*i/10;
      if(sign<0 && Math.abs(x-f.doorX)<f.opening*.56)continue;
      b.box(x,10,z+sign*6,4,e-19,3.5,BARK,'#c8ab7c');
    }
  }
  // The west window serves the quay. A shallow counter and gear hang wholly
  // against the existing wall. The high awning reaches the public shade.
  const zz=f.z,edge=l-50;
  b.quad([[l-5,158,zz-79],[l-5,158,zz+79],[edge,135,zz+79],[edge,135,zz-79]],THATCH,'#e2c894');
  b.box(edge,129,zz,4,6,161,BARK,'#a88c6c');
  for(const sign of [-1,1]){
    b.stem([[l-7,106,zz+sign*69,3.5],[edge+4,133,zz+sign*69,3.1]],BARK,'#ad9775',6);
    b.stem([[l-12,61,zz+sign*49,2.8],[l-22,75,zz+sign*49,3]],BARK,'#998262',5);
  }
  b.box(l-16,74,zz,28,5,132,BARK,'#c5ac82');
  // Buoys are turned with a pinched neck and an ochre band rather than
  // painted onto the window. Twine is fastened into a rail over the counter.
  for(let j=0;j<4;j++){
    const z=zz-43+j*9;
    b.stem([[l-15,100,z,1],[l-15,128,z,1]],BARK,'#c0ac84',5);
    b.stem([[l-15,84+j%2*3,z,1.8],[l-15,87+j%2*3,z,4.5],[l-15,95+j%2*3,z,4.0],[l-15,101+j%2*3,z,1.4]],PLAIN,j%2?'#dba35c':'#5b9290',7);
  }
  for(let j=0;j<2;j++){
    const cz=zz+20+j*17;
    for(let row=0;row<3;row++){
      const knots=[];
      for(let n=0;n<=10;n++){const a=n*TAU/10;knots.push([l-18+Math.sin(a)*(5+row*.8),81+row*2,cz+Math.cos(a)*(7+row),1.2]);}
      b.stem(knots,BARK,'#b6a179',4);
    }
  }
  const X=r+7,Z=back-38;
  // Two hanging island creels on the rear wall, below the eave line.
  for(let j=0;j<2;j++){
    const z=Z-44*j;for(let i=0;i<6;i++){
      const a=i*TAU/6;b.stem([[X+4,54,z,1.35],[X+4+Math.cos(a)*8,75,z+Math.sin(a)*12,1.35],[X+4+Math.cos(a)*6,91,z+Math.sin(a)*9,1.25]],BARK,'#e0c28d',4);
    }
    b.stem([[X+2,91,z,1],[X+2,112,z,1]],BARK,'#b2a285',4);
  }
}

// Each physical finger follows an actual branch of this authored path graph.
// The dock has its own boarding marker; these are the decisions farther inland.
export function islandDirections(world){
  const branches={islandBeach:[['quay','桟橋'],['clearing','森の広場']],clearing:[['ruins','遺跡'],['vines1','つるの道']]};
  const posts=[];
  for(const {id,x,z} of world.harbour?.trailPosts||[]){
    const fork=world.spots.find(s=>s.id===id),choices=branches[id];
    if(!fork || !choices)continue;
    const point={id,x,z,signs:[]};
    for(const [target,label] of choices){
      const exit=world.segments.find(s=>s.a.id===id&&s.b.id===target || s.b.id===id&&s.a.id===target);
      if(!exit)continue;
      const there=exit.a.id===target?exit.a:exit.b;
      const x=there.x-fork.x,z=there.z-fork.z,length=Math.hypot(x,z);
      if(length>0)point.signs.push({target,label,ux:x/length,uz:z/length});
    }
    if(point.signs.length)posts.push(point);
  }
  return posts;
}

function trailSigns(T,scene,world,terrain,wood,keep){
  const posts=islandDirections(world),pos=[],uv=[],indices=[],labels=[];
  for(const p of posts){
    const floor=terrain.walkY(p.x,p.z);
    wood.stem([[p.x,floor-.7,p.z,5.3],[p.x,floor+96,p.z,4.1]],BARK,'#d9bd83',7);
    for(const [i,s] of p.signs.entries()){
      const y=floor+81-i*29,h=13;
      const at=(run,up,across)=>[p.x+s.ux*run-s.uz*across,y+up,p.z+s.uz*run+s.ux*across];
      const tip=91;
      const outline=[[-8,-h],[tip-15,-h],[tip,0],[tip-15,h],[-8,h]];
      const bands=[-3.4,3.4].map(off=>outline.map(([r,up])=>at(r,up,off)));
      for(const q of bands){
        wood.quad([q[0],q[1],q[3],q[4]],PLANK,'#dec9a4');
        wood.quad([q[1],q[2],q[2],q[3]],PLANK,'#dec9a4');
      }
      for(let j=0;j<5;j++){
        const k=(j+1)%5;wood.quad([bands[0][j],bands[0][k],bands[1][k],bands[1][j]],PLANK,'#b19b72');
      }
      // A single opaque atlas carries the lettering on both sides. Reverse
      // the local U direction on the back so each inscription reads normally.
      const row=labels.length;labels.push(s.label);
      for(const side of [-1,1]){
        const points=[[3,-h+3],[tip-18,-h+3],[tip-18,h-3],[3,h-3]];
        const n=pos.length/3;
        for(const [j,[r,up]] of points.entries()){
          const [x,yy,z]=at(r,up,side*3.67);pos.push(x,yy,-z);
          const u=(j===1||j===2)?1:0;
          uv.push(side===-1?u:1-u,row+(j<2?1:0));
        }
        const face=[0,1,2,0,2,3];
        indices.push(...(side===-1?face:face.slice().reverse()).map(v=>n+v));
      }
    }
  }
  const canvas=globalThis.document?.createElement('canvas');
  if(!canvas || !labels.length)return;
  canvas.width=256;canvas.height=64*labels.length;
  const brush=canvas.getContext('2d');
  labels.forEach((text,i)=>{
    const off=i*64;
    brush.fillStyle=i<2?'#38645d':'#5e5137';brush.fillRect(0,off,256,64);
    brush.fillStyle='#f3dfb3';brush.fillRect(12,off+9,3,46);brush.fillRect(241,off+9,3,46);
    brush.font='bold 43px sans-serif';brush.textAlign='center';brush.textBaseline='middle';brush.fillText(text,128,off+32,207);
  });
  for(let i=1;i<uv.length;i+=2)uv[i]=1-uv[i]/labels.length;
  const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const faces=new T.Mesh(g,keep(new T.MeshLambertMaterial({map})));
  faces.name='island-fringe:trail-directions';scene.add(faces);
  return faces;
}

// The existing ramp is the movement surface. Lay weathered crossboards on its
// surveyed slope and bed its landward end in sand. All dressing is part of
// the nearby tidal-bank mesh, so the approach costs no additional submission.
function landingTimber(b,dock,terrain){
  const run=dock.land-dock.ramp,steps=Math.ceil(run/18),span=run/steps;
  const rise=x=>dock.height*(dock.land-x)/run;
  for(let n=0;n<steps;n++){
    const x=dock.ramp+n*span+.65,edge=x+span-1.25;
    const lo=dock.z-dock.halfWidth+.65*noise(n+2),hi=dock.z+dock.halfWidth-.72*noise(n+8);
    const a=rise(x)+1.15,c=rise(edge)+1.15;
    const tint=['#d7bd95','#d8c39f','#c7b291','#decaa9'][n%4];
    b.quad([[x,a,lo],[x,a,hi],[edge,c,hi],[edge,c,lo]],PLANK,tint);
    // End grain along both verges and alternating nail heads on the bearers.
    for(const side of [lo,hi]){
      b.quad([[x,a-3.3,side],[x,a,side],[edge,c,side],[edge,c-3.3,side]],PLAIN,'#7a6346');
      const nail=side+(side===lo?1:-1)*8,m=x+span*.44;
      b.quad([[m-1,rise(m-1)+1.43,nail],[m,rise(m)+1.43,nail+1],
        [m+1,rise(m+1)+1.43,nail],[m,rise(m)+1.43,nail-1]],PLAIN,'#787162');
    }
  }
  // Storm-worn stones hold the two edges. The sand path and ferry opening
  // stay clear, including at the sitting height of a small companion.
  for(const sign of [-1,1])for(let j=0;j<8;j++){
    const k=j+sign*43,x=dock.land-32+j*10+3*noise(k),z=dock.z+sign*(dock.halfWidth+4+11*noise(k+2));
    const y=terrain.surfaceY(x,z),length=7+7*noise(k+3),width=6+4*noise(k+6);
    const rim=[],top=[],h=2.5+3*noise(k+8);
    for(let n=0;n<6;n++){
      const a=n*TAU/6+noise(k)*.6,dx=Math.cos(a)*length,dz=Math.sin(a)*width;
      rim.push([x+dx,y-1.4,z+dz]);top.push([x+dx*.68,y+h*(.78+.23*noise(k+n)),z+dz*.7]);
    }
    for(let n=0;n<6;n++)b.quad([rim[n],rim[(n+1)%6],top[(n+1)%6],top[n]],STONE,'#c9b99c');
    b.quad([top[0],top[1],top[2],top[3]],STONE,'#e0d0b4');
    b.quad([top[3],top[4],top[5],top[0]],STONE,'#e0d0b4');
  }
}

function floorField(T,scene,world,objects,keep,map,night,underfoot){
  const size=128,data=new Uint8Array(size*size*4),x0=-1450,z0=-125,w=2580,h=2490;
  const pts=world.terrain.pts,trees=objects.filter(o=>['palm','broadleaf','bigtree'].includes(o.type)&&o.x>x0-200&&o.x<x0+w+200&&o.z>z0-260&&o.z<z0+h+260);
  const paths=world.segments.filter(s=>Math.min(s.a.x,s.b.x)<x0+w+360&&Math.max(s.a.x,s.b.x)>x0-360&&Math.min(s.a.z,s.b.z)<z0+h+360&&Math.max(s.a.z,s.b.z)>z0-360);
  const rootedShade=new Float32Array(size*size);
  for(const tree of trees){
    const radius=tree.type==='bigtree'?tree.height*.30:tree.height*.30+21,cx=tree.x+17,cz=tree.z-8;
    const row0=Math.max(0,Math.floor((cz-radius*1.4-z0)*size/h)),row1=Math.min(size-1,Math.ceil((cz+radius*1.4-z0)*size/h));
    const col0=Math.max(0,Math.floor((cx-radius*1.6-x0)*size/w)),col1=Math.min(size-1,Math.ceil((cx+radius*1.6-x0)*size/w));
    for(let j=row0;j<=row1;j++)for(let i=col0;i<=col1;i++){
      const dx=(x0+(i+.5)*w/size-cx)/radius,dz=(z0+(j+.5)*h/size-cz)/(radius*.88);
      const n=j*size+i,d=dx*dx+dz*dz;
      if(d<2.3)rootedShade[n]=Math.max(rootedShade[n],(1-d/2.3)**1.4);
    }
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=x0+(i+.5)*w/size,z=z0+(j+.5)*h/size,shadow=rootedShade[j*size+i];
    const edge=Math.max(0,Math.min(1,Math.min(i,j,size-1-i,size-1-j)/5));
    const shore=Math.max(0,Math.min(1,1-(x-coastAt(pts,z)-24)/410));
    const n=(j*size+i)*4;data[n]=Math.round(shadow*edge*255);data[n+1]=Math.round(shore*edge*255);data[n+2]=Math.round(edge*255);
    let verge=1e4;
    for(const path of paths){
      const a=path.a,b=path.b,dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      verge=Math.min(verge,Math.hypot(x-a.x-t*dx,z-a.z-t*dz)-path.half*.72);
    }
    const worn=Math.max(0,Math.min(1,.50-verge/81+.07*Math.sin(z*.022+x*.037)));
    data[n+3]=Math.round(worn*worn*(3-2*worn)*255);
  }
  const field=keep(new T.DataTexture(data,size,size));field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const materials=new Set();
  scene.traverse(mesh=>{
    if(mesh.name==='terrain'||mesh.name==='island:beach'||mesh.userData.softwareSurface===-2)materials.add(mesh.material);
  });
  for(const mat of materials){
    const old=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>cache+':tidal-fringe-2';
    mat.onBeforeCompile=(s,renderer)=>{
      old.call(mat,s,renderer);s.uniforms.tidalShade={value:field};s.uniforms.tidalGrain={value:map};s.uniforms.tidalNight=night;s.uniforms.tidalUnderfoot=underfoot;
      s.vertexShader='uniform float tidalUnderfoot;varying vec2 tidalGround;\n'+s.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        // The pet camera clips foreground walls from its stable boom. The
        // opaque ground remains in front of the eye even inside that slice.
        float raisedNear=projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
        if(tidalUnderfoot>.5 && raisedNear>23. && gl_Position.w>1.)
          gl_Position.z=max(gl_Position.z,-gl_Position.w+.0001);
      `).replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
        vec4 islandPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        islandPosition=instanceMatrix*islandPosition;
        #endif
        tidalGround=(modelMatrix*islandPosition).xz*vec2(1.,-1.);`);
      s.fragmentShader='uniform sampler2D tidalShade,tidalGrain; uniform float tidalNight; varying vec2 tidalGround;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec4 field=texture2D(tidalShade,(tidalGround-vec2(-1450.,-125.))/vec2(2580.,2490.));
        vec2 tile=fract(tidalGround/148.);vec3 grit=texture2D(tidalGrain,vec2((519.+242.*tile.x)/1024.,(7.+242.*tile.y)/512.)).rgb;
        vec3 trail=mix(vec3(.151,.202,.090),vec3(.415,.303,.169),field.a);
        // Drift follows the alongshore wind. Break up the smooth terrain
        // polygons with damp and dry sand in the intertidal belt.
        float drift=sin(tidalGround.y*.018+1.6*sin(tidalGround.x*.011));
        float grain=dot(grit,vec3(.32,.50,.18));
        float sand=field.g*field.g*(.82+.09*drift);
        trail=mix(trail,vec3(.71,.566,.342),sand);
        trail*=.72+grit*.73+min(.21,grain*grain*1.3);
        float ripple=.5+.5*sin(tidalGround.x*.30+2.7*drift+.7*sin(tidalGround.y*.14));
        float distanceFade=1.-smoothstep(300.,960.,distance(cameraPosition.xz,tidalGround*vec2(1.,-1.)));
        trail*=1.+(ripple*ripple-.38)*sand*.19*distanceFade;
        diffuseColor.rgb=mix(diffuseColor.rgb,trail,field.b*.91);
        diffuseColor.rgb*=1.-field.r*vec3(.47,.35,.29)*(1.-.38*tidalNight);
      `);};
    mat.needsUpdate=true;
  }
}

function livingBark(T,scene,map,keep){
  for(const mesh of scene.children.filter(m=>m.name==='strand:palmStem'||m.name==='strand:treeStem')){
    const mat=keep(mesh.material.clone()),base=mesh.material,palm=mesh.name.endsWith('palmStem');
    mat.customProgramCacheKey=()=>base.customProgramCacheKey()+':fringe-bark-'+palm;
    mat.onBeforeCompile=(shader,renderer)=>{
      base.onBeforeCompile(shader,renderer);shader.uniforms.barkSheet={value:map};
      shader.vertexShader='varying vec3 fringeTrunk;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        fringeTrunk=vec3(position.xz,(instanceMatrix*vec4(position,1.)).y);`);
      shader.fragmentShader='uniform sampler2D barkSheet;varying vec3 fringeTrunk;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float angle=atan(fringeTrunk.x,fringeTrunk.y);
        vec2 bUV=fract(vec2(angle*.3183+.5,fringeTrunk.z/143.));
        vec3 bark=texture2D(barkSheet,vec2((7.+242.*bUV.x)/1024.,(263.+242.*bUV.y)/512.)).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,bark*.78+.025,.53);
        ${palm?'float scar=smoothstep(.69,.99,cos(fringeTrunk.z*.18+.60*sin(angle*3.)));diffuseColor.rgb*=1.-scar*.17;':'float furrow=sin(angle*18.+1.8*sin(fringeTrunk.z*.014));diffuseColor.rgb*=.96+.11*furrow;'}
      `);
    };mesh.material=mat;
  }
}

function instancedUnderstory(T,scene,plants,keep,material){
  const bins=[],matrix=new T.Object3D();
  for(let family=0;family<plants.length;family++){
    if(!plants[family].length)continue;
    const tiers=[false,true].map(far=>{
      const model=craft(T);underplant(model,0,0,0,100,19+family*.7,family,far);
      const geometry=model.finish(keep),mesh=keep(new T.InstancedMesh(geometry,material,plants[family].length));
      mesh.name='island-fringe:'+['broad-leaves','ferns','screw-pines','flower-spikes'][family]+(far?'-far':'');
      mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
      return {mesh,next:[],previous:[]};
    });
    const samples=plants[family].map(({x,y,z,h,k})=>{
      matrix.position.set(x,y,-z);matrix.rotation.set(0,k*.73,0);matrix.scale.setScalar(h/100);matrix.updateMatrix();
      return {x,z,bounds:tiers[0].mesh.geometry.boundingSphere.clone().applyMatrix4(matrix.matrix),matrix:Float32Array.from(matrix.matrix.elements),tier:0};
    });
    bins.push({samples,tiers});
  }
  const view=new T.Frustum(),m=new T.Matrix4(),previousRender=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,world,camera,...rest){
    previousRender.call(this,renderer,world,camera,...rest);
    view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {samples,tiers} of bins){
      for(const plant of samples)if(plant.tier<2 && view.intersectsSphere(plant.bounds))tiers[plant.tier].next.push(plant);
      for(const bin of tiers){
        const {mesh,next,previous}=bin;mesh.count=next.length;mesh.visible=next.length>0;
        if(next.length && (next.length!==previous.length || next.some((p,i)=>p!==previous[i]))){
          for(let i=0;i<next.length;i++)mesh.instanceMatrix.array.set(next[i].matrix,i*16);
          mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,next.length*16);mesh.instanceMatrix.needsUpdate=true;
        }
        bin.next=previous;bin.previous=next;previous.length=0;
      }
    }
  };
  return player=>{
    for(const {samples} of bins)for(const p of samples){
      const d=(player.x-p.x)**2+(player.z-p.z)**2;
      p.tier=d<(p.tier===0?615:560)**2?0:d<(p.tier===2?1640:1780)**2?1:2;
    }
  };
}

function tideCrabs(T,scene,world,terrain,keep,gravel){
  const model=craft(T),brown='#855a3d',shell='#bd7545',tip='#edbb79';
  model.stem([[0,2,0,4.3],[0,3.3,0,7.3],[0,5.6,0,6.5],[0,7.2,0,2.2]],PLAIN,shell,9);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const z=-3.7+i*2.1;
      model.stem([[side*4.6,4.4,z,1.05],[side*(8.7+i*.23),5.9,z+(i-1)*.5,.82],[side*(11+i*.28),.15,z+(i-2)*1.4,.38]],PLAIN,brown,4);
    }
    model.stem([[side*2.8,5.3,1.5,.8],[side*3.3,9,3.5,.9]],PLAIN,brown,5);
    model.stem([[side*3.3,8.6,3.5,1.1],[side*3.3,10.1,3.5,.75]],PLAIN,'#322e25',6);
  }
  model.stem([[4.6,4.8,3.4,1.55],[8,7.4,4.4,1.5],[10.5,11.9,4.9,2.6],[10.8,14.5,4.7,1.9]],PLAIN,'#cf8050',6);
  model.stem([[10.7,13.7,4.7,1.6],[10.3,17,5,.5]],PLAIN,tip,5);
  model.stem([[10.2,12.5,5,1.4],[8,15.8,5.4,.45]],PLAIN,'#e3ae73',5);
  const seconds={value:0},material=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  material.onBeforeCompile=s=>{
    s.uniforms.crabSeconds=seconds;
    s.vertexShader='uniform float crabSeconds;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      float weight=smoothstep(7.,12.,position.y)*smoothstep(4.5,8.,position.x);
      float wave=sin(crabSeconds*3.+instanceMatrix[3].z*.07)*.38;
      vec2 joint=position.xy-vec2(7.,7.);
      transformed.xy+=weight*(mat2(cos(wave),sin(wave),-sin(wave),cos(wave))*joint-joint);
      #endif`);
  };
  const homes=[472,508,855,905,996,1057].map((z,i)=>{
    const x=coastAt(world.terrain.pts,z)+52+(i%3)*9;
    const y=Math.max(2.7,terrain.surfaceY(x,z)),r=4.7;
    // A damp rim sits on the sand; each retreat ends under its own entrance.
    for(let k=0;k<7;k++){
      const a=k*TAU/7,b=(k+1)*TAU/7;
      gravel.quad([[x,y+.65,z],[x+Math.cos(a)*r,y+.65,z+Math.sin(a)*r],[x+Math.cos(b)*r,y+.65,z+Math.sin(b)*r],[x,y+.65,z]],PLAIN,'#675a47');
    }
    return {x,z,y,out:.55,quiet:0,angle:.4+i*.85};
  });
  const geo=model.finish(keep),mesh=keep(new T.InstancedMesh(geo,material,homes.length));
  const pose=new T.Object3D();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='island-fringe:fiddler-crabs';mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);
  let last=null,px=null,pz=null;
  return (player,env,t)=>{
    const dt=Math.min(.25,Math.max(0,last===null?0:t-last));last=t;seconds.value=t;
    const moving=px!==null&&Math.hypot(player.x-px,player.z-pz)>Math.max(1,dt*19);px=player.x;pz=player.z;
    mesh.visible=(player.x+570)**2+(player.z-725)**2<1150**2;
    if(!mesh.visible)return;
    const active=env.time!=='night' && env.weather!=='storm'&&env.weather!=='snow';
    let count=0;
    for(const [i,crab] of homes.entries()){
      const distance=Math.hypot(player.x-crab.x,player.z-crab.z);
      crab.quiet=moving&&distance<135?0:crab.quiet+dt;
      const emerge=active && distance>38 && (distance>132||crab.quiet>3.8);
      crab.out=Math.min(1,Math.max(0,crab.out+dt*(emerge?.24:-.92)));
      if(crab.out<.025)continue;
      const a=crab.angle+.12*Math.sin(t*.46+i),radius=crab.out*(24+5*Math.cos(t*.5+i));
      const x=crab.x+Math.cos(a)*radius,z=crab.z+Math.sin(a)*radius;
      const y=Math.max(2.55,terrain.surfaceY(x,z))-.9-Math.max(0,1-crab.out*6)*13;
      pose.position.set(x,y,-z);pose.rotation.set(0,-a+.45,0);pose.scale.setScalar(.93+.07*i);pose.updateMatrix();mesh.setMatrixAt(count++,pose.matrix);
    }
    mesh.count=count;mesh.instanceMatrix.clearUpdateRanges();if(count){mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;}
  };
}

function tidalShelf(b,x,z,r,k){
  const points=[],count=9;
  for(let j=0;j<4;j++){
    const ring=[];
    for(let i=0;i<count;i++){
      const a=i*TAU/count,flute=1+.12*Math.sin(a*3+k)+.09*Math.sin(a*5+k*.6);
      const width=[.86,1,.87,.44][j]*r*flute,h=[-15,1.7,8,14][j]*(.93+.11*Math.sin(a*3+k));
      ring.push([x+Math.cos(a)*width,h,z+Math.sin(a)*width*.65]);
    }
    points.push(ring);
  }
  for(let j=1;j<4;j++)for(let i=0;i<count;i++){
    const n=(i+1)%count;b.quad([points[j-1][i],points[j-1][n],points[j][n],points[j][i]],STONE,['#887b67','#a69f83','#b7ad87'][j-1]);
  }
  for(let i=0;i<count;i++){const n=(i+1)%count;b.quad([points[3][i],points[3][n],[x,15,z],[x,15,z]],STONE,'#a6a78c');}
}

export function installIslandFringe(T,scene,world,terrain,objects,keep,roomRoofs=[],oldGrass={}){
  if(world.regionId!=='jungle'||!world.harbour?.dock||!world.terrain?.pts?.length)return ()=>{};
  const texture=keep(new T.TextureLoader().load(new URL('./surfaces/island-fringe.webp',import.meta.url).href));
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  const mat=keep(new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide,alphaTest:.46}));
  const clock={value:0},wind={value:.5},night={value:0},underfoot={value:1};
  mat.onBeforeCompile=s=>{
    s.uniforms.islandClock=clock;s.uniforms.islandWind=wind;
    s.vertexShader='uniform float islandClock,islandWind;attribute float islandBend;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 airPoint=position.xz;
      #ifdef USE_INSTANCING
      airPoint+=instanceMatrix[3].xz;
      #endif
      float breeze=sin(islandClock*1.57+airPoint.x*.017-airPoint.y*.009)+.35*sin(islandClock*2.74+airPoint.y*.019);
      #ifdef ISLAND_GRASS
      float bendDistance=.075;
      #else
      float bendDistance=3.8;
      #endif
      transformed.x+=islandBend*breeze*islandWind*bendDistance; transformed.z+=islandBend*breeze*islandWind*bendDistance*.5;`);
  };
  // Keep each existing plant footprint, scale and headroom. In a private
  // island visit the cone clusters grow individual folded, pointed blades.
  for(const field of ['marks','blades']){
    const source=oldGrass[field];if(!source)continue;
    const g=craft(T),marks=field==='marks';
    for(let j=0;j<2;j++){
      const a=j*2.399+.26,broad=!marks&&j===0;
      g.blade(0,.004,0,a,marks?.70:.91,.66+j*.08,.21+(j%2)*.046,broad?.79:marks?.36:.47,broad?BANANA:SCREW,'#f1f2b7',j,.65,j===0?2:1);
    }
    source.geometry=g.finish(keep);source.geometry.computeBoundingSphere();source.geometry.boundingSphere.radius+=.12;source.computeBoundingSphere();
    const bladeMat=keep(mat.clone());bladeMat.defines={...bladeMat.defines,ISLAND_GRASS:1};bladeMat.onBeforeCompile=s=>{
      mat.onBeforeCompile(s);
      s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
        vColor.rgb=mix(vec3(.65,.76,.50),vColor.rgb,.22);
        #endif`);
    };
    bladeMat.customProgramCacheKey=()=> 'island-screw-pine-blades';source.material=bladeMat;
    if(!marks && source.instanceColor)oldGrass.pack?.(source);
  }
  const groups=[];
  function attach(b,name,parent=scene){
    const mesh=new T.Mesh(b.finish(keep),mat);
    mesh.name='island-fringe:'+name;mesh.receiveShadow=true;parent.add(mesh);groups.push(mesh);return mesh;
  }
  const pts=world.terrain.pts,sy=(x,z)=>terrain.surfaceY(x,z);
  for(const [name,group] of [['ebb-roots',[[340,-57,196],[428,-52,230],[500,-33,152]]],['flood-roots',[[858,-52,172],[953,-57,258],[1079,-31,202],[1165,-29,164]]]]){
    const b=craft(T);for(const [z,off,height] of group){const x=coastAt(pts,z)+off;mangrove(b,x,0,z,height,z*.069);}
    attach(b,name);
  }
  const mudbank=craft(T);
  landingTimber(mudbank,world.harbour.dock,terrain);
  const signPanels=trailSigns(T,scene,world,terrain,mudbank,keep);
  if(signPanels)groups.push(signPanels);
  for(const [i,z] of [336,383,439,483,865,907,956,1014,1088,1142].entries()){
    tidalShelf(mudbank,coastAt(pts,z)-32-(i%3)*18,z,21+15*noise(i+3),i*1.22);
  }
  const crabs=tideCrabs(T,scene,world,terrain,keep,mudbank);
  attach(mudbank,'tidal-rock-and-burrows');
  const plants=[[],[],[],[]];
  const woodland=objects.filter(o=>o.collision && ['palm','broadleaf','bigtree'].includes(o.type)&&o.x>-550&&o.x<900&&o.z>32&&o.z<2010);
  for(const [index,[z0,z1]] of [[32,590],[590,1060],[1060,1560],[1560,2010]].entries()){
    const b=craft(T);let rooted=false;
    for(const tree of woodland.filter(o=>o.z>=z0&&o.z<z1)){
      const y=sy(tree.x,tree.z),h=tree.height;
      if(tree.type==='bigtree'){oldGrowth(b,tree,y,tree.pi||index);rooted=true;}
      // Place shoulder-height colonies against existing collidable stems; the
      // lower outer leaves may lean over the verge but the walking aisle stays open.
      for(let n=0;n<(tree.type==='bigtree'?7:3);n++){
        const k=n*17+(tree.pi||index)*3,a=k*2.399,r=(tree.collision.hw||13)+12+26*noise(k);
        const x=tree.x+r*Math.cos(a),z=tree.z+r*Math.sin(a);
        if(terrain.segD(x,z)<-16)continue;
        plants[n%3].push({x,y:sy(x,z),z,h:(tree.type==='bigtree'?87:49)*(.70+.63*noise(k+25)),k});
      }
      if(h>320 && tree.type!=='bigtree')plants[2].push({x:tree.x,y:y+h*.28,z:tree.z,h:53,k:tree.pi||3});
    }
    if(rooted)attach(b,'forest-'+index);
  }
  // Colonies follow damp verges and gaps between trunks. Break up straight
  // footpath edges while leaving the registered ferry, door and trail clear.
  for(let j=0;j<20;j++)for(let i=0;i<15;i++){
    const k=i*83+j*251,baseX=-560+i*83+48*noise(k+4),baseZ=140+j*84+48*noise(k+8);
    if(noise(k+41)<.31)continue;
    for(let n=0;n<3;n++){
      const x=baseX+37*Math.cos(k+n*2.399),z=baseZ+31*Math.sin(k+n*2.399),dist=terrain.segD(x,z);
      if(x<coastAt(pts,z)+53 || dist<8 || dist>168)continue;
      if(roomRoofs.some(({f})=>Math.abs(x-f.x)<f.width/2+42 && Math.abs(z-f.z)<f.depth/2+42))continue;
      if(Math.abs(z-world.harbour.dock.z)<world.harbour.dock.halfWidth+28 && x<world.harbour.dock.land+45)continue;
      const kind=n===1 && noise(k)>.56?3:n%3;
      plants[kind].push({x,y:sy(x,z),z,h:24+39*noise(k+n*14),k:k+n*3});
    }
  }
  const understory=instancedUnderstory(T,scene,plants,keep,mat);
  for(const {f,roof,cameraBoxes} of roomRoofs){
    if(f.spot!=='islandBeach')continue;
    const crown=craft(T);roomCraft(crown,f);attach(crown,'palm-thatch',roof);
    const screens=craft(T);weatheredScreens(screens,f);attach(screens,'bamboo-screens');
    if(cameraBoxes){
      const west=f.x-f.width/2,z=-f.z;
      cameraBoxes.push(new T.Box3(new T.Vector3(west-50,128,z-80),new T.Vector3(west-4,158,z+80)),
        new T.Box3(new T.Vector3(west-30,72,z-66),new T.Vector3(west-3,80,z+66)));
    }
  }
  livingBark(T,scene,texture,keep);
  floorField(T,scene,world,objects,keep,texture,night,underfoot);
  return (player,env,air,seconds)=>{
    wind.value=Math.min(1.65,.4+(air?.wind??.4));clock.value=seconds||0;night.value=env.time==='night'?1:0;
    underfoot.value=roomRoofs.some(({f})=>Math.abs(player.x-f.x)<=f.width/2 && Math.abs(player.z-f.z)<=f.depth/2)?0:1;
    crabs(player,env,seconds||0);understory(player);
    // The forest interior uses its own vegetation. Keep this compact, coastal
    // layer out of submission when the player crosses the inland watershed.
    const range=(player.x+160)**2+(player.z-950)**2;
    for(const m of groups)m.visible=range<3350**2;
  };
}
