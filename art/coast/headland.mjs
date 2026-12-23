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
    const strata=['#c0b59b','#c2b7a1','#ccc3aa','#c8bda4','#d0c4ac','#c6bfa8',
      '#d9cbb0','#cec3ac','#d6cab2','#d3c8ae','#d8ceba','#c8c0a7'];
    let prev=null;
    for(let i=0;i<=56;i++) {
      const u=i/56, along=-38+u*765, q=(along-420)/120;
      const frontZ=archZ-21*Math.sin(u*8)-51*u;
      const lower=Math.abs(q)<1 ? 172*Math.pow(1-q*q,.56) : -19;
      const shape=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.48);
      const roof=Math.max(lower+18,12+shape*(253+44*Math.sin(6*u)+21*Math.sin(17*u)+7*Math.cos(38*u)));
      const face=[],away=[];
      for (let j=0;j<layers.length;j++){
        const h=layers[j], bend=h*(1-h)*(.13*Math.sin(6*u+.6*h)+.12*Math.sin(21*u+3*h));
        const y=lower+(roof-lower)*(h+bend);
        const crack=6*Math.cos(32*u+1.6*h)+3*Math.sin(87*u+3*h);
        const z=frontZ+Math.sin(j*1.2+u*18)*1.5+crack-h*h*14+15*Math.cos(19*u+2*h);
        // Keep the closing end of the cape on the water side of the bank.
        const off=50+along+12*Math.sin(u*18);
        face.push(xyz(off,y,z));
        const bz=z-45-116*shape;
        away.push([face[j][0]-18*shape,y+5*h,-bz]);
      }
      if(prev){
        const [a,b]=prev;
        for(let j=0;j<layers.length-1;j++) {
          const daylight=.98+.07*Math.cos(18*u+layers[j]*.8)+.018*random();
          quad(a[j],a[j+1],face[j+1],face[j],strata[j],daylight);
          quad(b[j],away[j],away[j+1],b[j+1],strata[j],daylight*.89);
        }
        quad(a[0],face[0],away[0],b[0],'#89948d');
        quad(a.at(-1),b.at(-1),away.at(-1),face.at(-1),'#789268');
        // Silhouetted coastal scrub in small clumps, growing from the crest.
        if (i%2===0 && roof>80){
          const v=face.at(-1), r=10+random()*20, y=v[1]-3;
          const peak=[v[0]-3,y+8+random()*15,v[2]+r*.2];
          for(let k=0;k<7;k++){
            const a=k*Math.PI*2/7,b=(k+1)*Math.PI*2/7;
            tri([v[0]+r*Math.cos(a),y,v[2]+r*.72*Math.sin(a)],peak,
              [v[0]+r*Math.cos(b),y,v[2]+r*.72*Math.sin(b)],k%2?'#768966':'#697e59');
          }
        }
      }
      if(i===0 || i===56)quad(face[0],away[0],away.at(-1),face.at(-1),'#cfbea3');
      prev=[face,away];
    }
  }
  if(world.harbour.artStudy?.harborLife){
    // Intertidal groups crest above the actual water, with low, stained
    // undercuts and sun-bleached shoulders. Keep the ferry channel clear.
    for(const [z0,off] of [[5350,38],[5245,65],[5162,104],[5040,71],[4820,117],[4330,86],[4200,170]]){
      for(let i=0;i<4;i++){
        const z=z0+(random()-.5)*73,x=bank(z)-off-random()*43;
        const radius=11+random()*29,height=radius*(.26+.27*random());
        let last;
        for(const [h,r,tone] of [[-12,.76,'#677b72'],[1,1,'#718477'],[height*.57,.85,'#968e7e'],[height,.36,'#c3b29b']]){
          const ring=[];
          for(let j=0;j<10;j++){
            const a=j*Math.PI/5,spread=r*radius*(.92+.12*Math.sin(3*a+i));
            ring.push([x+Math.cos(a)*spread*1.4,h+Math.cos(a+i)*height*.12,-z+Math.sin(a)*spread*.67]);
          }
          if(last)for(let j=0;j<10;j++){
            const n=(j+1)%10;quad(last[j],ring[j],ring[n],last[n],tone,.92+random()*.13);
          }
          last=ring;
        }
        for(let k=1;k<9;k++)tri(last[0],last[k],last[k+1],'#bdae98');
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
