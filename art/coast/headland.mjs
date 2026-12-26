// Eroded limestone beyond the dry beach. Distances follow the game's world
// map (+z along the coast); Three renders that axis as -z.
export function addHeadland(T, scene, world, M, terr, keep) {
  if (world.regionId !== 'sea' || world.terrain?.kind !== 'coast') return;
  const side = world.terrain.side, bank = z => M.shoreX(world, z);
  const xyz = (off, y, z) => [bank(z) + side * off, y, -z];
  const positions = [], colors = [], paint = new T.Color();
  let randomState = 72991;
  const random = () => ((randomState = (Math.imul(randomState,1664525) + 1013904223) >>> 0) / 4294967296);
  function tri(a,b,c,tint,light = 1) {
    paint.set(tint).multiplyScalar(light);
    for (const v of [a,b,c]) {
      positions.push(v[0],v[1],v[2]);
      colors.push(paint.r,paint.g,paint.b);
    }
  }
  function quad(a,b,c,d,tint,light) {
    tri(a,b,c,tint,light);
    tri(a,c,d,tint,light);
  }
  function flush(name) {
    const geo = keep(new T.BufferGeometry());
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const mat = keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    if(world.harbour.artStudy?.harborLife && name==='far-beach:arch-and-stacks'){
      const uv=[],n=geo.attributes.normal;
      for(let i=0;i<n.count;i++){
        const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
        const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
        uv.push((ax>az && ax>ay ? z : x)/244,(ay>ax && ay>az ? z : y)/244);
      }
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const surface=keep(new T.TextureLoader().load(new URL('./surfaces/limestone-grain.webp',import.meta.url).href));
      surface.wrapS=surface.wrapT=T.RepeatWrapping;
      mat.map=surface;
    }
    const mesh = new T.Mesh(geo,mat); mesh.name = name; scene.add(mesh);
    positions.length=colors.length=0;
  }

  // One continuous rock volume. The lower profile climbs through the middle
  // to form the vaulted tunnel; its roof, jambs and back are real surfaces.
  const layers=[0,.065,.092,.23,.27,.46,.49,.68,.72,.86,.90,.965,1];
  const limestone=['#739290','#a7aea0','#c8bda4','#9e998a','#e0d0af','#aaa894',
    '#dbcaac','#b4ac91','#eadbb8','#ada890','#e4d4b5','#bfbd9b'];
  const previous=[];
  const caveSections=world.harbour?.artStudy?.reefWalk ? [] : null;
  if(caveSections)scene.userData.caveSections=caveSections;
  for(let i=0;i<=88;i++) {
    const u=i/88, z=7050+u*1290, w=(z-7605)/177;
    const cave=Math.abs(w)<1 ? 263*Math.pow(1-w*w,.57)*(1+.065*Math.sin(8*w)) : -24;
    const shoulders=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.42);
    const roof=22+shoulders*(365+51*Math.sin(8*u-.9)+18*Math.sin(25*u)+10*Math.sin(53*u));
    const foot=Math.min(cave,roof-30);
    const face=194+58*Math.cos(9*u)+26*Math.sin(21*u)+16*Math.cos(43*u);
    const bevel=11*Math.sin(u*98)+7*Math.sin(u*171);
    const front=[],back=[];
    for(let j=0;j<layers.length;j++) {
      const h=layers[j], y=foot+(roof-foot)*h;
      const ledge=(j%2 ? -7 : 4) + h*h*29;
      const x=face+ledge+bevel*(.15+.85*Math.sin(h*2.3+.25));
      front.push(xyz(x,y,z));
      back.push(xyz(x+75+224*shoulders+26*Math.cos(u*10+h),y+9*Math.sin(h*4+u*9),z));
    }
    if(i) {
      const [f,b]=previous;
      if(caveSections){
        const box=new T.Box3(),point=new T.Vector3();
        for(const ring of [front,back,f,b])for(const v of ring)box.expandByPoint(point.fromArray(v));
        caveSections.push(box);
      }
      for(let j=0;j<layers.length-1;j++) {
        const sun=.92+.08*Math.cos(u*27)+.065*random();
        quad(f[j],front[j],front[j+1],f[j+1],limestone[j],sun);
        quad(b[j+1],back[j+1],back[j],b[j],limestone[j],sun*.88);
      }
      quad(f[0],b[0],back[0],front[0],'#8e968d');
      quad(f.at(-1),front.at(-1),back.at(-1),b.at(-1),'#84926a',.94+.13*random());
    }
    if(i===0 || i===88) quad(front[0],back[0],back.at(-1),front.at(-1),'#d3c6a4');
    previous.splice(0,2,front,back);
  }

  // Stacks consist of separate irregular horizontal beds. Broad low reefs
  // and tall splintered needles break up the silhouette of the main cape.
  function stack(z,off,rx,rz,height) {
    const phase=random()*6.28,n=13;
    const angles=Array.from({length:n},(_,i)=>i*2*Math.PI/n);
    const radii=angles.map(a=>.81+.14*Math.sin(3*a+phase)+random()*.21);
    let last=null;
    const rings=[[-.18,1.02],[.05,1],[.10,.87],[.27,.86],[.31,.81],[.54,.84],[.58,.71],[.80,.69],[.86,.57],[1,.46]];
    const tints=['#768683','#8b9d92','#c5bda2','#989a8a','#dfcfaf','#b8b29a','#d9cbb0','#ada893','#ddceb0'];
    for(let j=0;j<rings.length;j++) {
      const [y,r]=rings[j];
      const ring=angles.map((a,i)=>{
        const along=z+Math.sin(a)*rz*r*radii[i]+y*.13*rz;
        const d=off+Math.cos(a)*rx*r*radii[i]+y*.15*rx;
        return xyz(d,height*(y+.024*Math.sin(a+phase)+.018*Math.sin(a*3+2*y)),along);
      });
      if(last) for(let i=0;i<n;i++) {
        const k=(i+1)%n;
        quad(last[i],ring[i],ring[k],last[k],tints[j-1],.88+.18*random());
      }
      last=ring;
    }
    const peak=xyz(off+rx*.15,height*1.03,z+rz*.14);
    for(let i=0;i<n;i++) tri(last[i],last[(i+1)%n],peak,'#a7aa85');
  }
  for(const [z,d,w,l,h] of [[6955,269,66,72,119],[6860,395,79,51,162],
    [7310,165,83,83,92],[7856,168,51,60,104],[8045,163,110,90,67],
    [6895,302,120,111,30],[7210,186,91,68,47],[8070,231,93,179,85],
    [8460,370,132,213,244],[8640,582,141,152,177]]) stack(z,d,w,l,h);
  if(world.harbour?.artStudy?.harborLife) {
    // The market faces the sea through a smaller limestone spur on the other
    // side of its inlet. Its vault opens toward the working quay. It lies
    // completely beyond the bank, with clear water between it and the ferry.
    const archZ=world.harbour.dock.z-380;
    const alongAt=u=>-70+878*u;
    const frontAt=u=>archZ-38*Math.sin(u*6.7)-69*u+14*Math.cos(23*u);
    const wave=(u,v)=>.48*Math.sin(22*u+2*v)+.29*Math.sin(51*u-3*v)+.23*Math.cos(104*u+5*v);
    // Shared by the front, the roof scrub and the foot boulders. The open
    // throat is wide enough to see sky through both faces from the market;
    // the landward shoulder carries the heavier part of the tilted roof.
    const throat=along=>(along-416)/188;
    function section(u){
      const along=alongAt(u),q=throat(along);
      const foot=Math.abs(q)<1 ? 286*Math.pow(1-q*q,.62)*(1-.11*q+.045*Math.sin(5*q)) : -23;
      const shoulders=Math.max(0,Math.sin(Math.PI*u))**.66;
      const crown=11+shoulders*(306+68*Math.sin(6*u+.52)+29*Math.sin(17*u)+9*wave(u,1));
      return {along,foot,shoulders,crown:Math.max(foot+34,crown)};
    }
    const span=70, levels=15;
    let previousRow;
    for(let i=0;i<=span;i++) {
      const u=i/span,{along,foot:base,shoulders,crown:high}=section(u),cave=throat(along);
      const face=[],back=[];
      for(let j=0;j<=levels;j++){
        const h=j/levels;
        const shear=19*wave(u,h)*Math.sin(Math.PI*h)+9*h*Math.cos(u*24);
        const alongRow=along+shear;
        const y=base+(high-base)*h+5*Math.sin(Math.PI*h)*wave(u,h*2.3);
        // Water-cut talus widens each foot. Deep parallel joints and hollow
        // alveoli break up the wave-exposed face at several scales.
        const foot=26*Math.exp(-5*h)*(1-Math.exp(-Math.abs(cave*cave-1)*2));
        const ribs=26*Math.cos(26*u+1.4*h)+11*Math.cos(49*u-2.5*h);
        const pockets=7*Math.sin(43*u+5*h)*Math.sin(13*h+u*12);
        const bed=Math.cos(y*.063+along*.013+wave(u,.4));
        const z=frontAt(u)+foot+9*bed+ribs*(.45+.65*Math.sin(Math.PI*h))+
          12*Math.sin(h*5+u*11)+pockets-10*h*h;
        face.push(xyz(alongRow+124,y,z));
        back.push([face[j][0]-24*shoulders,y+8*h,-(frontAt(u)-44-104*shoulders+9*wave(u,h))]);
      }
      if(previousRow){
        const [old,behind]=previousRow;
        for(let j=0;j<levels;j++){
          const h=(j+.5)/levels;
          const warm=.56+.19*wave(u,h)+.12*Math.cos(u*32+h*5);
          const y=(old[j][1]+face[j+1][1])*.5,bed=Math.cos(y*.063+along*.013+wave(u,.4));
          const dapple=.88+warm*.19+.075*bed;
          const salt=y<24?'#758783':h>.80?'#e0ccb0':bed<-.35?'#b5a89e':'#cfb99e';
          quad(old[j],old[j+1],face[j+1],face[j],salt,dapple);
          quad(behind[j],back[j],back[j+1],behind[j+1],salt,dapple*.93);
        }
        quad(old[0],face[0],back[0],behind[0],'#81918d');
        quad(old.at(-1),behind.at(-1),back.at(-1),face.at(-1),'#7c8563');
      }
      if(i===0 || i===span)quad(face[0],back[0],back.at(-1),face.at(-1),'#c1b397');
      previousRow=[face,back];
    }
    // Interlocking limestone knuckles with their own tilted bedding. Each
    // knuckle has a weathered toe, a sloping crown and an uneven radial rim.
    function crag(x,y,z,rx,ry,rz,seed,cover){
      const sides=9,phase=seed*2.4,radii=[];
      for(let k=0;k<sides;k++)radii.push(.80+.16*Math.cos(phase+k*1.87)+.13*random());
      let prev;
      const bands=[[-.85,.47],[-.43,.92],[.06,1],[.54,.81],[.83,.50]];
      const cap=[x+rx*.14,y+ry,z-rz*.08];
      for(let j=0;j<bands.length;j++){
        const [h,r]=bands[j];
        const ring=radii.map((v,k)=>{
          const a=k*2*Math.PI/sides+phase+.09*h;
          return [x+rx*(Math.cos(a)*v*r+.12*h),
            y+ry*(h+.094*Math.sin(a+phase)+.06*Math.sin(2*a+j*.6)),
            z+rz*(Math.sin(a)*r*v-.13*h)];
        });
        if(prev)for(let k=0;k<sides;k++){
          const n=(k+1)%sides;
          quad(prev[n],prev[k],ring[k],ring[n],cover?
            (j<3?'#748060':'#85916c'):(j<2?'#b2afa0':'#d0c3a7'),.92+.09*random());
        }
        prev=ring;
      }
      for(let k=0;k<sides;k++)tri(prev[k],cap,prev[(k+1)%sides],
        cover?'#929a72':'#d0c3a7',.91+.12*random());
    }
    for(let i=0;i<94;i++){
      const u=.035+random()*.92,along=alongAt(u),q=throat(along);
      if(Math.abs(q)<1.05)continue;
      const z=frontAt(u),x=bank(z)+side*(along+125);
      const scale=.48+random()*.85, height=15+random()*30;
      crag(x,6+height*.38,-z+15+random()*48,31*scale,height,29*scale,i,false);
    }
    for(let i=1;i<43;i++){
      const u=i/44,{along,crown:h}=section(u);
      if(u>.54 && u<.77 && i%3!==0)continue; // exposed, wind-scoured outer lip
      const z=frontAt(u),x=bank(z)+side*(along+124);
      crag(x,h-4,-z+18,20+random()*17,10+random()*12,18+random()*16,i,true);
    }
  }
  const shelf=world.harbour?.artStudy?.reefWalk;
  if(shelf){
    // A wave-planed shelf runs below the existing vault, with lower ragged
    // edges outside the safe walking surface. No open-water floor or teleport.
    const offsets=[-shelf.inland,-66,-38,0,32,69,110,151,193,232,276,319,363,404,449,489,532,shelf.reach];
    let last=null;
    for(const [i,d] of offsets.entries()){
      const shoulder=8+6*Math.sin(i*2.3);
      const zs=[-shelf.half-shoulder,-shelf.half,-44,-15,16,48,shelf.half,shelf.half+shoulder];
      const row=zs.map((v,j)=>{
        const z=shelf.z+v,x=bank(z)-d;
        const h=M.reefShelfY(world,x,Math.min(shelf.z+shelf.half,Math.max(shelf.z-shelf.half,z)));
        return [x,(h??8)-(j===0||j===7?22:0),-z];
      });
      if(last)for(let j=1;j<row.length;j++){
        const edge=j===1||j===7;
        quad(last[j-1],last[j],row[j],row[j-1],edge?'#697f71':['#b8afa0','#b2b0a1','#b7ad9a'][(i+j)%3],.96+.035*Math.cos(i*2+j));
      }
      last=row;
    }
    // Exposed fossil bed on the north shoulder, beyond the walking lane.
    const x0=bank(shelf.z)-320,z0=shelf.z+shelf.half+9;
    const point=(x,y,z)=>[x0+x,y,-z0-z];
    const ledges=[[0,-5],[4,15],[11,36],[18,59],[33,78],[57,91]];
    for(let j=1;j<ledges.length;j++){
      const [lo,y0]=ledges[j-1],[hi,y1]=ledges[j];
      for(let i=0;i<11;i++){
        const a=-87+i*16,b=a+16,noise=u=>Math.sin(u*.071)*4+Math.cos(u*.029)*6;
        quad(point(a,y0,lo+noise(a)),point(b,y0,lo+noise(b)),point(b,y1,hi+noise(b)),point(a,y1,hi+noise(a)),j%2?'#958a72':'#b7a685');
      }
    }
    // Paired raised curves in the face of the bed remain visible while
    // circling the fossil. The fan ribs are geometry, including in silhouette.
    for(const [cx,cy,sc] of [[-44,32,1],[5,52,.8],[47,30,.65]]){
      const face=(x,y)=>{
        const along=cx+x*sc,h=cy+y*sc;
        const t=Math.max(0,Math.min(1,(h-15)/44));
        return point(along,h,4+14*t+Math.sin(along*.071)*4+Math.cos(along*.029)*6-2);
      };
      for(let j=0;j<9;j++){
        const a=-1+j*.25,dx=Math.sin(a),dy=Math.cos(a);
        const tip=face(19*dx,17*dy),base=face(0,-2);
        const left=face(9*dx-1.1,9*dy+.8),right=face(9*dx+1.1,9*dy+.8);
        tri(base,left,tip,'#e8d2a0');tri(base,tip,right,'#bcaa81');
      }
    }
  }
  flush('far-beach:arch-and-stacks');

  // Separated islands leave open water between silhouettes, even broadside.
  // Each crest folds down to both shores so a turn of view reveals relief.
  function ridge(z0,off,length,width,height,phase,front,back) {
    let last;
    for(let i=0;i<=40;i++) {
      const u=i/40,z=z0+length*u, taper=Math.pow(Math.sin(Math.PI*u),.77);
      const peak=height*taper*(.49+.24*Math.sin(7*u+phase)+.19*Math.sin(18*u+phase)+.08*Math.sin(43*u));
      const d=off+110*Math.sin(u*7+phase);
      const row=[xyz(d,-32,z),xyz(d+width*.25*taper,peak*.37,z),xyz(d+width*.55*taper,peak,z),
        xyz(d+width*.82*taper,peak*.54,z),xyz(d+width*taper,-32,z)];
      if(last) for(let j=0;j<4;j++) quad(last[j],row[j],row[j+1],last[j+1],j<2?front:back,.91+.08*Math.sin(u*19+j));
      last=row;
    }
  }
  for(const [z,d,l,w,h,p] of [[-900,2830,2940,760,410,2],[3170,3380,2850,850,489,1],
    [6280,3010,2640,700,462,0],[8200,4100,2110,620,347,3]]) {
    ridge(z,d,l,w,h,p,'#829f9c','#719197');
  }
  flush('far-beach:offshore-ridges');
}
