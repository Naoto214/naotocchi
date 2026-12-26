import { addMarketPavilion } from './market-pavilion.mjs';

// Original littoral architecture. The occupied ground floors and their doorways
// belong to makeHarbour(); upper floors and fittings share those measured walls.
export function addVillage(T, scene, world, M, terr, keep, ferryRoot) {
  if (!world.harbour || world.regionId !== 'sea') return () => {};
  const wood = '#68432e', trim = '#a56d45', cream = '#f3d99c', glass = '#41676d';
  const rope = '#987d55', iron = '#475858', honey = '#ffcd74';
  const masonry = ['#ba9d7c','#c7ae89','#a78c72','#b6a38a'];
  const harborLife=!!world.harbour.artStudy?.harborLife;
  const colors = new Map();
  const mat = keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const light = keep(new T.MeshStandardMaterial({
    vertexColors:true,roughness:.48,emissive:'#ffb453',emissiveIntensity:0
  }));
  function batch(name, owner=scene, paint=mat) {
    const p=[], c=[], indices=[];
    function vertices(points,color) {
      if(!colors.has(color)) colors.set(color,new T.Color(color));
      const rgb=colors.get(color),first=p.length/3;
      for(const pt of points){p.push(...pt);c.push(rgb.r,rgb.g,rgb.b);}
      return first;
    }
    function tri(a,b,d,color) {
      const i=vertices([a,b,d],color);
      if(harborLife)indices.push(i,i+1,i+2);
    }
    function quad(a,b,d,e,color) {
      if(!harborLife){tri(a,b,d,color);tri(a,d,e,color);return;}
      const i=vertices([a,b,d,e],color);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function box(x,y,z,w,h,d,col) {
      const X=w/2,Y=h/2,Z=d/2;
      const points=[[-X,-Y,-Z],[X,-Y,-Z],[X,-Y,Z],[-X,-Y,Z],[-X,Y,-Z],[X,Y,-Z],[X,Y,Z],[-X,Y,Z]].map(([u,v,t])=>[x+u,y+v,z+t]);
      for(const [a,b,d,e] of [[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]])quad(points[a],points[b],points[d],points[e],col);
    }
    function rod(a,b,r,col,n=5) {
      const va=new T.Vector3(...a), vb=new T.Vector3(...b);
      const t=vb.clone().sub(va).normalize();
      const u=new T.Vector3().crossVectors(t,Math.abs(t.y)<.84?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
      const v=new T.Vector3().crossVectors(t,u);
      const ring=Array.from({length:n},(_,i)=>u.clone().multiplyScalar(r*Math.cos(i*2*Math.PI/n)).addScaledVector(v,r*Math.sin(i*2*Math.PI/n)));
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        quad(va.clone().add(ring[i]).toArray(),va.clone().add(ring[j]).toArray(),vb.clone().add(ring[j]).toArray(),vb.clone().add(ring[i]).toArray(),col);
      }
    }
    function finish(){
      if(!p.length)return null;
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
      if(harborLife){
        geometry.setIndex(indices);
        geometry.setAttribute('color',new T.Uint8BufferAttribute(c.map(v=>Math.round(255*v)),3,true));
      }else geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
      geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,paint);mesh.name='coast:'+name;owner.add(mesh);
      return mesh;
    }
    return {tri,quad,box,rod,finish};
  }
  const street=batch('port-facades'), lamps=batch('lantern-glass',scene,light);
  const roofs=[];
  const animatePavilion=harborLife ? addMarketPavilion(T,scene,world,terr,keep,batch,light) : null;
  const roofColors=harborLife ? {
    terracotta:['#995b47','#a66750','#af7256','#a96950'],patina:['#627d77','#68827c','#708982','#66817b'],
    umber:['#986f54','#a5795d','#a88063','#a0765a'],sage:['#667868','#718171','#7a8876','#70816e']
  } : {
    terracotta:['#924c3a','#ab6148','#ba7054','#c9825d'],patina:['#4a716f','#638783','#70928c','#587b78'],
    umber:['#916648','#ae7858','#b88662','#996b51'],sage:['#636f60','#7c8978','#8b9582','#768574']
  };
  function window(layer,x,y,z,w,h) {
    layer.box(x,y,z,w+7,h+7,4,wood);
    layer.box(x,y,z+2.5,w,h,2,glass);
    layer.box(x,y,z+4,3,h+1,1.8,cream);
    layer.box(x,y+h*.10,z+4,w+1,3,1.8,cream);
    layer.box(x,y-h/2-5,z+2,w+14,4,10,trim);
  }
  // The harbour is seen from both sides of the jetty. Give the occupied
  // houses a working rear elevation: a glazed storm porch over tarred boards,
  // lime at the gable and a shallow copper hood. The joinery is inside their
  // existing collision margin and stays out of the front entrance.
  function addQuaysideHouse(f, roof, x, z, base, ridgeY, ridgeX) {
    const w=f.width, d=f.depth, face=z-d/2;
    const port=f.spot==='portHome', boards=port ? ['#758783','#7f928a','#87998f'] :
      ['#a27c5d','#ac896a','#b18b68'];
    const sash=port ? '#466463' : '#665144';
    const near=face-8, sill=79, head=151, windowWidth=w*.70;
    // Shiplap changes from damp dark stock at the base to sun-bleached paint.
    // Two faces per course make an actual shadow lip without stacking boxes.
    for(let j=0;j<12;j++){
      const y=16+j*14.7, depth=face-5.3, out=depth-2.5;
      const color=j<2 ? '#786a58' : boards[j%boards.length];
      street.quad([x-w/2+3,y,out],[x+w/2-3,y,out],[x+w/2-3,y+14.5,depth],[x-w/2+3,y+14.5,depth],color);
      street.quad([x+w/2-3,y,out],[x-w/2+3,y,out],[x-w/2+3,y,depth],[x+w/2-3,y,depth],'#776956');
    }
    street.box(x,(sill+head)/2,near-1,windowWidth+10,head-sill+12,5,'#574d42');
    const panes=port?6:4;
    for(let j=0;j<panes;j++){
      const left=x-windowWidth/2+j*windowWidth/panes+2,right=left+windowWidth/panes-4;
      const mid=near-5;
      // Two tones of opaque glass record sky and the darker room at its base.
      street.quad([left,sill,mid],[right,sill,mid],[right,head,mid],[left,head,mid],j%3?'#548082':'#597d7c');
      street.quad([left,sill,mid-.4],[right,sill,mid-.4],[right,sill+16+j*1.8,mid-.4],[left,sill+20+j*1.6,mid-.4],'#46696a');
      street.box(left-2,(sill+head)/2,mid-1,3.5,head-sill,3.5,sash);
    }
    street.box(x,head-20,near-7,windowWidth,3.5,4,sash);
    for(const y of [sill-3,head+3])street.box(x,y,near-5,windowWidth+17,6,13,wood);
    const edge=face-27;
    street.quad([x-windowWidth*.55,head+17,face-4],[x+windowWidth*.55,head+17,face-4],
      [x+windowWidth*.55,head+6,edge],[x-windowWidth*.55,head+6,edge],'#71928b');
    street.box(x,head+5,edge,windowWidth*1.1,4,4,'#816d51');
    for(const side of [-1,1]){
      street.rod([x+side*windowWidth*.43,head-7,face-6],[x+side*windowWidth*.43,head+5,edge],2.6,wood,5);
      street.box(x+side*(w/2-7),base*.47,near-1,8,base*.89,9,wood);
    }
    // Only the harbourmaster's home has the ridge lookout. Its tiled hip roof,
    // glazed band and gull vane mark the working port from the water.
    if(!port)return;
    const cx=ridgeX, cz=z-29, width=93, depth=81, bottom=ridgeY-6;
    roof.box(cx,bottom+27,cz,width,55,depth,'#627675');
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++){
        roof.box(cx+j*18,bottom+30,cz+side*(depth/2+1),13,30,3,'#acc2b5');
        roof.box(cx+side*(width/2+1),bottom+30,cz+j*15,3,30,11,'#8aa8a3');
      }
      roof.box(cx,bottom+9,cz+side*(depth/2+2),width+6,6,4,'#d0b78b');
    }
    const ring=(radiusX,radiusZ,y)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[cx+u*radiusX,y,cz+v*radiusZ]);
    const low=ring(61,55,bottom+54), lip=ring(60,54,bottom+58),cap=ring(19,15,bottom+84);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      roof.quad(low[j],low[k],lip[k],lip[j],'#624e40');
      roof.quad(lip[j],lip[k],cap[k],cap[j],['#657b72','#83968a','#75877e','#71847d'][j]);
    }
    roof.quad(...cap,'#887656');
    const y=bottom+85;
    roof.rod([cx,y,cz],[cx,y+26,cz],2.2,iron,6);
    roof.tri([cx-18,y+21,cz],[cx+16,y+20,cz],[cx-15,y+30,cz],'#977444');
  }
  for(const [i,f] of world.harbour.facilities.entries()) {
    const x=f.x,z=-f.z,w=f.width,d=f.depth,front=z+d/2,base=f.eaveHeight+13;
    const roof=batch('roof-'+f.spot);
    const upper=f.use==='fish'?52:f.use==='home'?35:19;
    const wallTop=base+upper, W=f.roofWidth/2+14,D=f.roofDepth/2+17;
    const ridgeX=x+(i%2?.055:-.035)*w, ridgeY=wallTop+w*(f.use==='fish'?.32:.29);
    const palette=f.use==='fish'?'terracotta':f.use==='hut'?'patina':i%2?'umber':'sage';
    const tiles=roofColors[palette];
    if(harborLife && f.use==='home')addQuaysideHouse(f,roof,x,z,base,ridgeY,ridgeX);
    // The loft is closed on all four sides. The dormer and the ridge beam read
    // from the pier as well as from the front market lane.
    roof.box(x,base+upper/2,z,w+7,upper,d+7,f.use==='fish'?'#dfb688':'#eed5aa');
    for(const side of [-1,1]){
      const gable=z+side*(d/2+4), eave=z+side*D;
      roof.tri([x-w/2,wallTop,gable],[ridgeX,ridgeY,gable],[x+w/2,wallTop,gable],'#eac891');
      roof.box(x,wallTop,gable,w+8,7,9,wood);
      roof.rod([ridgeX,wallTop,gable],[ridgeX,ridgeY-2,gable],4,wood);
      for(const dir of [-1,1]){
        roof.rod([ridgeX+dir*w*.29,wallTop,gable],[ridgeX+dir*w*.12,ridgeY-w*.09,gable],2.8,trim);
        roof.rod([x+dir*W,wallTop-1,eave],[ridgeX,ridgeY+1,eave],6,wood);
      }
      const atticX=ridgeX+w*.19;
      roof.box(atticX,wallTop+upper*.38,gable+side*3,26,23,5,'#473e35');
      for(let s=-2;s<=2;s++)roof.box(atticX,wallTop+upper*.38+s*4.1,gable+side*6,27,1.8,3,trim);
    }
    // Overlapping tile courses, staggered half a tile; the slightly lifted lip
    // casts shade at each course. Painted variation follows tiles, not triangles.
    const rows=harborLife?8:10,columns=Math.ceil(D*2/(harborLife?30:24));
    for(const side of [-1,1]){
      const ex=x+side*W;
      const pt=(t,u,lip)=>[ex+(ridgeX-ex)*t,wallTop+(ridgeY-wallTop)*t+lip,z+u];
      for(let r=0;r<rows;r++){
        for(let j=-1;j<columns;j++){
          const offset=r%2*.5;
          const u0=Math.max(-D,-D+(j+offset)*2*D/columns);
          const u1=Math.min(D,-D+(j+1+offset)*2*D/columns);
          if(u1<=u0)continue;
          const t0=r/rows,t1=(r+1)/rows;
          const shade=tiles[Math.abs((j+11)*19+r*7+i*3+Math.floor(Math.sin(j*8.3+r)*7))%tiles.length];
          roof.quad(pt(t0,u0,2.5),pt(t0,u1,2.5),pt(t1,u1,0),pt(t1,u0,0),shade);
          roof.quad(pt(t0,u1,2.5),pt(t0,u0,2.5),pt(t0,u0,-.5),pt(t0,u1,-.5),tiles[0]);
        }
      }
      roof.rod([ex,wallTop-2,z-D],[ex,wallTop-2,z+D],4,wood);
      // Along-side decorative gutter and downspout stay on the shell.
      street.rod([x+side*(w/2+6),base-5,z-d/2+4],[x+side*(w/2+6),8,z-d/2+4],2.8,iron);
    }
    roof.rod([ridgeX,ridgeY+2,z-D-2],[ridgeX,ridgeY+2,z+D+2],5.5,tiles[2],8);
    // Chimney intersects the slope at its base and has a ceramic cap.
    const chimneyX=x+w*.24, chimneyZ=z-d*.25;
    roof.box(chimneyX,ridgeY-10,chimneyZ,22,66,25,'#b78766');
    roof.box(chimneyX,ridgeY+22,chimneyZ,29,6,32,wood);
    roof.box(chimneyX,ridgeY+29,chimneyZ,14,10,17,'#a86549');

    // Front sunny balcony above the door. Its brackets spring from the wall;
    // everything over the entrance clears the existing 161-unit open portal.
    if(f.use!=='hut') {
      const bx=x+w*.14, by=base+4, bw=w*.47;
      roof.box(bx,by,front+18,bw,5,36,wood);
      for(let j=-3;j<=3;j++)roof.box(bx+j*bw/6,by+12,front+34,3.2,22,3.2,trim);
      roof.box(bx,by+24,front+34,bw+5,4.5,5,cream);
      for(const s of [-1,1]){
        roof.rod([bx+s*bw*.42,by-21,front+4],[bx+s*bw*.42,by,front+32],2.6,wood);
        window(roof,bx+s*bw*.2,by+20,front+4,bw*.21,23);
      }
    }
    if(harborLife){
      // The lane facade gets sheltered cedar wainscot below its window.
      // Split it at the two masonry piers so it cannot close the doorway.
      for(const panel of f.walls.slice(0,2)){
        const left=panel.x-panel.width/2+2,right=panel.x+panel.width/2-2;
        for(let j=0;j<6;j++){
          const y=18+j*8.8,depth=front+5.1;
          street.quad([left,y,depth+1.8],[right,y,depth+1.8],[right,y+8.7,depth],[left,y+8.7,depth],
            ['#8b6d53','#9b7d60','#98775b'][j%3]);
        }
        street.box(panel.x,71,front+6,panel.width,4,7,'#a48a69');
      }
      const sillX=f.x+f.width*.23,span=f.width*.39;
      street.box(sillX,76,front+6,span,7,16,wood);
      for(let j=-1;j<=1;j++)street.box(sillX+j*span*.23,111,front+10,3,58,3,'#75644e');
      street.box(sillX,124,front+10,span-12,3,3,'#75644e');
      street.box(f.doorX,162.5,front+8,f.opening+18,9,18,wood);
    }
    // Side-board siding, frame bands and quay-facing shutters. Keep it flush
    // with the physics shell; the lower side windows remain clear.
    for(const side of [-1,1]) {
      const wx=x+side*(w/2+5);
      for(let row=0;row<4;row++)street.box(wx,14+row*12,z,3,9,d-9,row%2?'#ac8060':'#ba916d');
      for(let j=-2;j<=2;j++)street.box(wx,base-35,z+j*d*.20,6,52,6,wood);
      street.box(wx,base-60,z,7,7,d+4,trim);
      for(let k=-1;k<=1;k+=2) {
        street.box(wx+side*3,116,z+k*d*.27,4,64,d*.11,'#66877b');
        for(let row=0;row<7;row++)street.box(wx+side*6,89+row*9,z+k*d*.27,2,2,d*.105,'#9ba897');
      }
    }
    // Masonry only covers existing solid walls on the front and back.
    for(const wall of f.walls.filter(wall=>wall.width>wall.depth)){
      const wz=-wall.z+(wall.z<f.z?5:-5),n=Math.max(1,Math.round(wall.width/38));
      for(let j=0;j<n;j++)street.box(wall.x-wall.width/2+(j+.5)*wall.width/n,9,wz,wall.width/n-.8,19,5,masonry[(i+j)%4]);
    }
    if(harborLife && f.use==='fish'){
      // The north face looks onto the market approach. The original rear wall
      // becomes two serving hatches over a continuous, solid waist-high sill.
      const north=z-d/2;
      const darkCedar='#5e4633',pine='#b08256',chalk='#e8d2a6';
      for(const side of [-1,1]){
        const cx=x+side*w*.25, width=w*.49;
        for(let j=0;j<13;j++){
          const bx=cx-width/2+(j+.5)*width/13;
          street.box(bx,40,north-6,width/13-1,52,5,j%3?'#ad8258':'#bc9367');
        }
        street.box(cx,66,north-9,width,6,15,darkCedar);
        street.box(cx,70,north-12,width-3,5,28,pine);
        street.box(cx,158,north-8,width+2,8,16,darkCedar);
        // Sliding shutters stack at the sides, leaving most of the opening clear.
        const shutterX=cx+side*width*.36;
        street.box(shutterX,112,north-6,width*.20,80,5,'#48676a');
        for(let j=-4;j<=4;j++)street.box(shutterX,113+j*8,north-9,width*.19,1.7,3,'#b49366');
        for(const u of [-1,1]){
          street.box(shutterX+u*width*.10,111,north-9,4,80,5,darkCedar);
          street.box(cx+u*(width*.47),112,north-3,5,85,14,pine);
        }
        for(let k=0;k<3;k++){
          const tx=cx+(k-1)*width*.19-side*10;
          street.box(tx,75,north-11,width*.17,4,20,'#d4b58a');
          for(const edge of [-1,1])street.box(tx,78,north-11+edge*10,width*.17,3,2,wood);
          for(let j=0;j<3;j++){
            const xx=tx-10+j*9,zz=north-12+(j%2)*4;
            const back=j%3===0?'#ba7057':'#6f8e94', belly=j%3===0?'#e2a381':'#b7c3b3';
            street.quad([xx-3,80,zz-5],[xx,83,zz-6],[xx+5,81,zz+3],[xx+4,80,zz+7],back);
            street.tri([xx-3,80,zz-5],[xx+4,80,zz+7],[xx,80,zz+6],belly);
            street.tri([xx-2,81,zz-5],[xx-4,81,zz-9],[xx+1,81,zz-8],back);
          }
        }
      }
      for(const bx of [x-w/2+3,x,x+w/2-3]){
        street.box(bx,110,north-6,10,96,17,wood);
        street.rod([bx,152,north-4],[bx,174,north-35],2.8,wood);
      }
      // Cantilevered, scalloped fabric sunshade leaves a clear view of the goods.
      const aw=w+15, start=north-4;
      for(let j=0;j<18;j++){
        const a=x-aw/2+j*aw/18,b=a+aw/18;
        const color=j%6===1?'#80969a':j%4===0?'#e1cba4':chalk;
        roof.quad([a,185,start],[b,185,start],[b,170,start-39],[a,170,start-39],color);
        roof.quad([a,170,start-39],[b,170,start-39],[b,164,start-39.8],[a,163-(j%3),start-40.2],color);
      }
      street.rod([x-aw/2,169,start-39],[x+aw/2,169,start-39],2.4,darkCedar,6);
      for(const side of [-1,1]){
        const bx=x+side*w*.39,bz=north-19;
        street.rod([bx,157,bz],[bx,166,bz],1.2,iron);
        lamps.box(bx,147,bz,11,19,11,honey);
        for(const sy of [-1,1])street.box(bx,147+sy*10.5,bz,15,3,15,darkCedar);
        for(const ux of [-1,1])for(const uz of [-1,1])street.box(bx+ux*5.2,147,bz+uz*5.2,1.4,19,1.4,wood);
      }
      // Eave-height loft glazing adds depth to the gable facing the pier.
      const gableZ=north-7;
      for(let j=-2;j<=2;j++) {
        const bx=x+j*w*.16;
        roof.box(bx,base+upper*.49,gableZ,47,26,4,'#655442');
        roof.box(bx,base+upper*.49,gableZ-3,40,19,3,'#94a69a');
        roof.box(bx,base+upper*.49,gableZ-5,2.5,23,2,cream);
        roof.box(bx,base+upper*.49-8,gableZ-6,43,2.5,3,pine);
      }
    }
    const lx=f.doorX+f.opening/2+12,ly=144;
    street.rod([lx,ly+18,front+4],[lx,ly+18,front+21],2.2,iron);
    street.rod([lx,ly+18,front+20],[lx,ly+9,front+20],1.4,iron);
    lamps.box(lx,ly,front+20,12,15,12,honey);
    for(const k of [-1,1]){
      street.box(lx,ly+k*8,front+20,16,3,16,iron);
      for(const j of [-1,1])street.box(lx+k*5.8,ly,front+20+j*5.8,1.6,15,1.6,iron);
    }
    roofs.push({f,mesh:roof.finish()});
  }

  const {dock}=world.harbour;
  // Landward retaining stones and iron-banded rubbing piles under the deck.
  // The gangway side is clear over its entire boarding width.
  const edge=dock.z-dock.halfWidth+4, span=dock.ramp-dock.end;
  const piles=Math.max(2,Math.round(span/108));
  for(let i=0;i<=piles;i++){
    const x=dock.end+12+(span-24)*i/piles;
    street.rod([x,-32,-edge],[x,dock.height-1,-edge],8,'#6c5141',8);
    for(const h of [6,23,40])street.rod([x,h,-edge],[x,h+3,-edge],8.8,iron,8);
    if(i<piles)street.rod([x,-3,-edge],[x+(span-24)/piles,dock.height-13,-edge],3.4,wood);
  }
  if(harborLife){
    // Paired bronze-edged cleats and planked rub rails give the pier its own
    // silhouette. Keep the landward ramp and the boarding point entirely clear.
    for(let i=0;i<=piles;i+=2){
      const x=dock.end+15+(span-32)*i/piles,z=-edge+1;
      street.box(x,dock.height-1,z,26,4,13,'#776955');
      street.box(x,dock.height+2,z,9,6,7,'#655f51');
      street.rod([x-15,dock.height+5,z],[x+15,dock.height+5,z],2.7,'#9b8965',7);
    }
    // Mooring ropes hang along the outer face. The boarding edge and ramp keep
    // their full walkable width. Rust caps and salt stains sit below the planks.
    for(let i=0;i<piles;i++){
      const x=dock.end+12+(span-24)*i/piles,dx=(span-24)/piles,z=-edge+8;
      for(let j=0;j<6;j++){
        const point=k=>[x+dx*k/6,dock.height-7-13*Math.sin(k*Math.PI/6),z];
        street.rod(point(j),point(j+1),1.55,'#b89663',6);
      }
      for(const lift of [13,17])street.rod([x,lift,z-8],[x,lift+2.5,z-8],9.4,'#a38963',8);
      street.box(x,dock.height-2,z-7,20,3,19,'#697676');
    }
  }
  street.finish();lamps.finish();

  let pennant=null;
  if(ferryRoot){
    const rig=batch('ferry-rigging',ferryRoot);
    rig.rod([0,2.87,-2.05],[0,4.18,-2.05],.029,cream,8);
    rig.rod([-.53,3.82,-2.05],[.53,3.82,-2.05],.025,cream);
    for(const side of [-1,1]){
      rig.rod([0,4.03,-2.05],[side*.77,2.91,-2.39],.009,rope,4);
      rig.rod([side*.52,3.82,-2.05],[side*.52,2.92,-1.88],.008,rope,4);
    }
    if(harborLife){
      // Cabin joinery and ventilators follow the moving ferry in actor units.
      for(const s of [-1,1]){
        for(const z of [-2.36,-1.84,-1.32,-.8,-.28]){
          rig.box(s*.999,1.36,z,.026,.54,.023,cream);
          rig.box(s*1.002,1.10,z,.045,.033,.45,trim);
        }
        for(const z of [-2.4,-1.85,-1.25,-.67])rig.box(s*.998,1.72,z,.025,.12,.075,'#68838a');
        for(const z of [-2.2,-1.18]){
          rig.box(s*.815,2.49,z,.034,.43,.028,cream);
        }
        // Shallow rubbing strips sit outside the hull, beneath the boarding edge.
        for(let j=0;j<5;j++){
          const z=-2.23+j*.9;
          rig.rod([s*1.275,.32,z],[s*1.286,.32,z+.88],.021,'#b58a63',5);
        }
      }
      // Turned lifebelts project from their teak cradles and remain on the
      // cabin sidewalls, well above the open brow. Quarter bands are woven line.
      for(const side of [-1,1]){
        for(const z of [-2.6,-.45]){
          const cx=side*1.013, cy=1.01, radius=.193;
          rig.box(cx,cy,z,.042,.39,.32,'#8a654a');
          for(let j=0;j<16;j++){
            const circle=i=>{
              const a=i*Math.PI/8;
              return [cx+side*.07,cy+radius*Math.cos(a),z+radius*Math.sin(a)];
            };
            rig.rod(circle(j),circle(j+1),.044,j%4===0?'#efe2ba':'#c25f36',6);
          }
        }
        // Raised bronze cabin lettering reads as a small gilded fish crest.
        const cx=side*1.016;
        rig.quad([cx,1.04,-1.68],[cx,1.10,-1.52],[cx,1.055,-1.33],[cx,.995,-1.51],'#d5ad68');
        rig.tri([cx,1.055,-1.35],[cx,1.115,-1.23],[cx,.995,-1.23],'#c49159');
      }
      // Aft-facing varnished doors, round glazed deadlights and rolled metal
      // drip-edge. Glazing lies against the cabin, clear of the playable deck.
      for(const x of [-.61,.61]){
        const ring=(r,j,z)=>[x+r*Math.cos(j*Math.PI/8),1.36+r*Math.sin(j*Math.PI/8),z];
        for(let j=0;j<16;j++){
          rig.quad(ring(.167,j,.257),ring(.167,j+1,.257),ring(.135,j+1,.266),ring(.135,j,.266),j<8?'#eed19a':'#917555');
          rig.tri([x,1.36,.264],ring(.135,j,.264),ring(.135,j+1,.264),j<8?'#87a9ad':'#557d84');
        }
      }
      for(const s of [-1,1])rig.box(s*.322,1.10,.301,.045,1.20,.043,'#98704e');
      for(const x of [-.24,.24])rig.box(x,.94,.303,.027,.50,.028,'#758274');
      rig.box(.18,1.13,.33,.14,.032,.032,'#dbb779');
      rig.rod([-1.07,1.93,.365],[1.07,1.93,.365],.043,'#ae855c',8);
      // The curved spray rail follows the bow stations instead of cutting
      // across the prow like a straight board.
      const fair=[[3.74,.49],[3.46,.73],[3.05,1.01],[2.65,1.13]];
      for(const s of [-1,1])for(let j=1;j<fair.length;j++){
        const [pz,pw]=fair[j-1],[z,w]=fair[j];
        rig.rod([s*pw,.55,-pz],[s*w,.55,-z],.029,'#e0c9a2',6);
      }
      for(let j=0;j<13;j++){
        const z=1.2+j*.195;
        const width=Math.min(1.96,2.18-.27*Math.max(0,z-2.4));
        rig.box(0,.5035,z,width,.008,.016,'#986b4b');
      }
      // A raised skylight on the wheelhouse catches the sunset from the pier.
      rig.box(0,2.93,-1.95,.71,.095,.49,'#745b46');
      for(const x of [-.17,.17])rig.box(x,2.988,-1.95,.30,.025,.41,'#789a9a');
      for(const z of [-2.4,-1.90,-.93]){
        rig.box(0,2.91,z,.94,.032,.20,'#bd8c63');
      }
    }
    rig.finish();
    const bunting=batch('captains-pennant',ferryRoot);
    bunting.tri([0,0,0],[.58,-.055,.04],[0,-.17,0],'#ce503c');
    pennant=bunting.finish();pennant.position.set(0,4.14,-2.05);
  }
  return (air,seconds,env,player)=>{
    if(animatePavilion)animatePavilion(air,seconds,player);
    light.emissiveIntensity=env?.time==='night'?.82:env?.time==='evening'?.34:.03;
    if(pennant)pennant.rotation.y=.16*Math.sin(seconds*(1.6+.23*(air?.wind??1)));
    for(const {f,mesh} of roofs){
      mesh.visible=!player || Math.abs(player.x-f.x)>f.width/2 || Math.abs(player.z-f.z)>f.depth/2;
    }
  };
}
