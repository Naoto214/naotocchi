// Eroded limestone beyond the dry beach. Distances follow the game's world
// map (+z along the coast); Three renders that axis as -z.
const originalRanges=[[-900,2830,2940,760,410,2],[3170,3380,2850,850,489,1],
  [6280,3010,2640,700,462,0],[8200,4100,2110,620,347,3]];
// There is a real strait for both berths. Ship and deck camera pass at local
// z 4294.5 (outer) and 5444.5 (market) while crossing this line of headlands.
export const shippingRanges=[originalRanges[0],[2720,3380,820,610,326,1],
  originalRanges[2],originalRanges[3]];

export function seaRangePoint(range,u,v){
  const [z0,off,length,width,height,phase]=range;
  const envelope=Math.sin(Math.PI*u)**.72;
  const mesa=.70*Math.exp(-((u-.35-.065*Math.cos(phase))**2)/.020);
  const shoulder=.50*Math.exp(-((u-.73+.06*Math.sin(phase))**2)/.016);
  const ledges=.04*Math.sin(39*u+phase)+.015*Math.sin(87*u);
  const ravine=.10*Math.exp(-((u-.24+.035*Math.sin(8*v+phase))**2)/.006);
  const foothill=.22*Math.exp(-((v-.245-.055*Math.sin(12*u+phase))**2)/.012)*
    (.50+.34*Math.cos(14*u)+.18*Math.sin(31*u));
  const watershed=.48+.14*Math.sin(7*u+phase);
  const grade=Math.max(0,v<watershed?v/watershed:(1-v)/(1-watershed));
  const relief=grade**1.30*(.24+mesa+shoulder+ledges);
  const heights=height*envelope*Math.max(0,relief+foothill-ravine*grade);
  const z=z0+length*u,d=off+width*(.15*Math.sin(11*u+phase)+.067*Math.sin(27*u));
  return [d+v*width*envelope,-22+heights,z];
}
export function addHeadland(T, scene, world, M, terr, keep, cache) {
  if (world.regionId !== 'sea' || world.terrain?.kind !== 'coast') return;
  const side = world.terrain.side, bank = z => M.shoreX(world, z);
  const xyz = (off, y, z) => [bank(z) + side * off, y, -z];
  // Only immutable vertex streams and camera bounds, never live geometries,
  // materials, textures, culling indices, or the sim, survive a crossing.
  const h=world.harbour,study=h?.artStudy;
  const key=cache && JSON.stringify([side,world.terrain.pts,!!study?.harborLife,!!world.hinterland,study?.reefWalk,
    (h?.fishingPier??h?.dock)?.z]);
  if(cache && cache.key===key){
    if(cache.caves)scene.userData.caveSections=cache.caves.map(b=>b.clone());
    for(const old of cache.meshes){
      const geo=keep(new T.BufferGeometry());
      for(const [name,array,itemSize,normalized] of old.attrs)
        geo.setAttribute(name,new T.BufferAttribute(array,itemSize,normalized));
      geo.boundingSphere=old.sphere.clone();mount(old.name,geo);
    }
    return;
  }
  if (cache) {
    cache.key = null;
    cache.meshes = null;
    cache.caves = null;
    cache.bytes = 0;
  }
  const saved=[];
  const positions = [], colors = [], pineRoots = [], scrubBeds = [], paint = new T.Color();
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
    if(world.hinterland && name==='far-beach:wind-pines'){
      // These distant opaque crowns use no normal-mapped material. Keep the
      // continuous world positions while reducing stable per-vertex channels.
      const normal=geo.attributes.normal.array;
      geo.setAttribute('normal',new T.BufferAttribute(Int16Array.from(normal,n=>Math.round(n*32767)),3,true));
      geo.setAttribute('color',new T.BufferAttribute(Uint16Array.from(colors,c=>Math.round(Math.min(1,c)*65535)),3,true));
    }
    if(world.harbour.artStudy?.harborLife && name==='far-beach:arch-and-stacks'){
      const uv=[],n=geo.attributes.normal;
      for(let i=0;i<n.count;i++){
        const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
        const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
        uv.push((ax>az && ax>ay ? z : x)/244,(ay>ax && ay>az ? z : y)/244);
      }
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    }
    if(cache)saved.push({name,attrs:Object.entries(geo.attributes).map(([key,attr])=>[key,attr.array,attr.itemSize,attr.normalized]),
      sphere:geo.boundingSphere.clone()});
    mount(name,geo);positions.length=colors.length=0;
  }
  function mount(name,geo){
    const coastRock=world.hinterland && name==='far-beach:arch-and-stacks';
    const mat = keep(coastRock ? new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82})
      : new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    if(world.harbour.artStudy?.harborLife && name==='far-beach:arch-and-stacks'){
      const surface=keep(new T.TextureLoader().load(new URL('./surfaces/limestone-grain.webp',import.meta.url).href));
      surface.wrapS=surface.wrapT=T.RepeatWrapping;
      mat.map=surface;
      if(coastRock){
        mat.customProgramCacheKey=()=>'coast-tilted-limestone-1';
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 ledgePoint; varying vec3 ledgeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nledgePoint=position;ledgeNormal=normal;');
          shader.fragmentShader='varying vec3 ledgePoint; varying vec3 ledgeNormal;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 ledgeAxis=abs(normalize(ledgeNormal));
            // Oblique world-space bedding continues through the rock instead
            // of bending upwards to trace the cut-out arch of the cave.
            vec3 q=ledgePoint;
            float strata=q.y*.043+q.z*.004+q.x*.0024+sin(q.z*.0061+q.x*.004)*.61;
            vec2 faceUv=vec2(q.x*.0032+q.z*.0043,q.y*.0058);
            vec2 topUv=q.xz*vec2(.0044,.0049);
            vec3 grain=texture2D(map,mix(faceUv,topUv,smoothstep(.43,.85,ledgeAxis.y))).rgb;
            float seam=1.-smoothstep(.04,.20,abs(sin(strata+(grain.r-.7)*.88)));
            float joint=1.-smoothstep(.025,.16,abs(sin(q.x*.024+q.z*.019+.41*sin(q.y*.019)+.48*sin(q.z*.043))));
            float mineral=clamp(.5+.32*sin(strata*.48)+.12*sin(strata*1.9)+.45*(grain.r-.72),0.,1.);
            float cap=smoothstep(.52,.94,ledgeNormal.y)*smoothstep(62.,190.,q.y);
            vec3 limestone=mix(vec3(.83,.81,.71),vec3(1.13,1.01,.87),mineral);
            vec3 surfaceColour=limestone*mix(.75,1.14,grain.r)*(1.-.19*seam-.10*joint);
            surfaceColour=mix(surfaceColour,vec3(.67,.74,.51)*(.80+.26*grain.r),cap*.60);
            float wet=1.-smoothstep(6.,37.+7.*sin(q.z*.044),q.y);
            diffuseColor.rgb*=mix(surfaceColour,surfaceColour*vec3(.62,.73,.68),wet);`);
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.59,wet);');
        };
      }
    }
    if(world.harbour?.artStudy?.harborLife && name==='far-beach:offshore-ridges'){
      // Keep air perspective over the sea while the sunlit headlands retain
      // their local woodland/mineral colours. The sky's fog still changes
      // with weather and time of day.
      mat.customProgramCacheKey=()=>'coastal-distance-haze-1';
      mat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
          T.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
            'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * (.67 + .33 * fogFactor * fogFactor) );'));
      };
    }
    const mesh = new T.Mesh(geo,mat); mesh.name = name; scene.add(mesh);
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
    const sculpted=!!world.hinterland;
    const opening=sculpted?w+.105*Math.sin(w*2.17+.9)-.055:w;
    const cave=Math.abs(opening)<1 ? 263*Math.pow(1-opening*opening,sculpted?.45:.57)*
      (1+.065*Math.sin(8*w)+(sculpted?.054*Math.cos(13*w-.8):0)) : -24;
    const shoulders=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.42);
    const roof=22+shoulders*(365+51*Math.sin(8*u-.9)+18*Math.sin(25*u)+10*Math.sin(53*u));
    const foot=Math.min(cave,roof-30);
    const face=194+58*Math.cos(9*u)+26*Math.sin(21*u)+16*Math.cos(43*u);
    const bevel=11*Math.sin(u*98)+7*Math.sin(u*171);
    const terrace=sculpted?19*Math.sin(u*21+.4)+13*Math.cos(u*61)+8*Math.sin(u*117):0;
    const front=[],back=[];
    for(let j=0;j<layers.length;j++) {
      const h=layers[j], y=foot+(roof-foot)*h;
      const ledge=(sculpted?0:(j%2 ? -7 : 4)) + h*h*29;
      const stratified=sculpted?9*Math.cos(y*.038+.69*Math.sin(z*.009))+5*Math.sin(y*.087+z*.007):0;
      const x=face+ledge+bevel*(.15+.85*Math.sin(h*2.3+.25))+terrace*(1-.6*h)+stratified;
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
        const tint=sculpted?'#c7beac':limestone[j];
        quad(f[j],front[j],front[j+1],f[j+1],tint,sun);
        quad(b[j+1],back[j+1],back[j],b[j],tint,sun*.88);
      }
      quad(f[0],b[0],back[0],front[0],'#8e968d');
      quad(f.at(-1),front.at(-1),back.at(-1),b.at(-1),'#84926a',.94+.13*random());
    }
    if(i===0 || i===88)quad(front[0],back[0],back.at(-1),front.at(-1),'#d3c6a4');
    if(sculpted && i>9 && i<83 && i%10===2){
      const crest=front.at(-1),inner=back.at(-1);
      const t=.22+.18*Math.sin(i*2.1);
      pineRoots.push({x:crest[0]+(inner[0]-crest[0])*t,y:crest[1]+(inner[1]-crest[1])*t-1,z:crest[2],seed:i+53});
    }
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
    const archZ=(world.harbour.fishingPier ?? world.harbour.dock).z-380;
    const alongAt=u=>-70+878*u;
    const frontAt=u=>archZ-38*Math.sin(u*6.7)-69*u+14*Math.cos(23*u);
    const wave=(u,v)=>.48*Math.sin(22*u+2*v)+.29*Math.sin(51*u-3*v)+.23*Math.cos(104*u+5*v);
    // Shared by the front, the roof scrub and the foot boulders. The open
    // throat is wide enough to see sky through both faces from the market;
    // the landward shoulder carries the heavier part of the tilted roof.
    const throat=along=>(along-416)/(world.hinterland?207:188);
    function section(u){
      const along=alongAt(u),q=throat(along);
      const foot=Math.abs(q)<1 ? 286*Math.pow(1-q*q,world.hinterland ? .48 : .62)*(1-.11*q+.045*Math.sin(5*q)) : -23;
      const shoulders=Math.max(0,Math.sin(Math.PI*u))**.66;
      const crown=11+shoulders*(306+68*Math.sin(6*u+.52)+29*Math.sin(17*u)+9*wave(u,1));
      return {along,foot,shoulders,crown:Math.max(foot+34,crown)};
    }
    const span=70, levels=15;
    let previousRow, previousVault;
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
        // The sea has cut obliquely through this spur. Retain the pier and
        // both feet while letting daylight run along the curved inner vault.
        const sweep=world.hinterland?side*(30+53*Math.max(0,1-cave*cave*.44)):-24;
        back.push([face[j][0]+sweep*shoulders,y+8*h,-(frontAt(u)-44-104*shoulders+9*wave(u,h))]);
      }
      const vault=face[0].map((v,k)=>(v+back[0][k])*.5);
      vault[1]+=world.hinterland?Math.max(0,1-cave*cave)*(11+4*wave(u,.5)):0;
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
        if(world.hinterland){
          quad(old[0],face[0],vault,previousVault,'#a99988');
          quad(previousVault,vault,back[0],behind[0],'#7d8780');
        }else quad(old[0],face[0],back[0],behind[0],'#81918d');
        quad(old.at(-1),behind.at(-1),back.at(-1),face.at(-1),'#7c8563');
      }
      if(i===0 || i===span)quad(face[0],back[0],back.at(-1),face.at(-1),'#c1b397');
      if(world.hinterland && i%2===0){
        // Plant in sheltered pockets of the actual roof. Exposed gaps keep
        // the opening legible from the fish market and from the returning boat.
        const shelter=Math.max(0,1-Math.abs(u-.22)/.15,1-Math.abs(u-.48)/.12,
          1-Math.abs(u-.80)/.14);
        if(shelter>.18){
          const lip=face.at(-1),lee=back.at(-1);
          for(let layer=0;layer<(shelter>.54?2:1);layer++){
            const t=(layer?.65:.28)+.1*Math.sin(i*2.97);
            const root=lip.map((value,k)=>value+(lee[k]-value)*t);
            scrubBeds.push({root,seed:i+layer*89,size:(.72+.37*Math.sin(i*2.13+layer))*(.6+.55*shelter)});
          }
        }
      }
      previousVault=vault;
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
      const rx=20+random()*17, ry=10+random()*12, rz=18+random()*16;
      // Salt-exposed scrub hugs the crest, with taller black pines in sheltered pockets.
      crag(x,h-4,-z+18,rx,ry*.57,rz,i,true);
      if ((i%4===1 && u<.54) || i===33 || i===38) pineRoots.push({x,y:h+1,z:-z+15,seed:i});

    }
  }
  const shelf=world.harbour?.artStudy?.reefWalk;
  if(shelf){
    // A wave-planed shelf runs below the existing vault, with lower ragged
    // edges outside the safe walking surface. No open-water floor or teleport.
    const offsets=shelf.spanAt?Array.from({length:38},(_,i)=>-shelf.inland+i*(shelf.reach+shelf.inland)/37):[-shelf.inland,-66,-38,0,32,69,110,151,193,232,276,319,363,404,449,489,532,shelf.reach];
    let last=null;
    for(const [i,d] of offsets.entries()){
      const shoulder=8+6*Math.sin(i*2.3);
      const fray=world.hinterland?14+9*Math.sin(d*.019)+5*Math.cos(d*.041):0;
      const wing=world.hinterland?10+8*Math.sin(d*.024+.5):0;
      const [lo,hi]=shelf.spanAt?.(d)??[shelf.z-shelf.half,shelf.z+shelf.half];
      const fractions=[0,.13,.33,.51,.68,.84,1];
      const zs=shelf.spanAt?[lo-shoulder-wing,...fractions.map(t=>lo+(hi-lo)*t),hi+shoulder+fray]:
        [-shelf.half-shoulder,-shelf.half,-44,-15,16,48,shelf.half,shelf.half+shoulder].map(v=>shelf.z+v);
      const row=zs.map((z,j)=>{
        const edge=j===0||j===zs.length-1, onBed=Math.max(lo,Math.min(hi,z));
        const x=bank(shelf.spanAt?onBed:z)-d, h=M.reefShelfY(world,x,onBed);
        return [x,(h??8)-(edge?(world.hinterland?20+5*Math.sin(d*.03+j):22):0),-z];
      });
      if(last)for(let j=1;j<row.length;j++){
        const edge=j===1||j===row.length-1;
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

  // Wind-pruned pines sit in the same ridgeline mesh coordinates as the scrub.
  // Crooked trunks and horizontally layered needle pads read against the sky.
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  function branch(a,b,r1,r2,shade) {
    const direction=b.clone().sub(a).normalize(), h=direction.clone().cross(vec(0,0,1)).normalize();
    const v=direction.clone().cross(h);
    function ring(p,r,i) {const angle=i*Math.PI*2/5;return p.clone().addScaledVector(h,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle)).toArray();}
    for(let i=0;i<5;i++)quad(ring(a,r1,i),ring(a,r1,i+1),ring(b,r2,i+1),ring(b,r2,i),shade,.82+i*.032);
  }
  function needlePad(center,width,height,seed) {
    let rim=[],mid=[];
    for(let i=0;i<8;i++) {
      const a=Math.PI*i/4+seed*.17, r=width*(.88+.14*Math.sin(seed*2+i*2.35));
      const x=center.x+r*Math.cos(a), z=center.z+r*.61*Math.sin(a);
      rim.push([x,center.y-.14*height+Math.sin(a*2)*height*.16,z]);
      mid.push([center.x+(x-center.x)*.71,center.y+height*.36,center.z+(z-center.z)*.72]);
    }
    const cap=[center.x+width*.13,center.y+height,center.z+width*.04],bottom=[center.x,center.y-height*.52,center.z];
    for(let i=0;i<8;i++) {
      const j=(i+1)%8;
      tri(bottom,rim[j],rim[i],'#354c41');quad(rim[i],rim[j],mid[j],mid[i],'#4d644f',.91+.033*(i%4));
      tri(mid[i],mid[j],cap,'#778264',.88+.045*Math.cos(i));
    }
  }
  // Salt-pruned evergreen thickets. Each crown opens toward land with a
  // deep shaded skirt, a broken silhouette and a paler outer flush.
  for(const {root:[x,y,z],seed,size} of scrubBeds){
    for(let lobe=0;lobe<2;lobe++){
      const phase=seed*.81+lobe*2.4;
      const radius=size*(21+7*Math.sin(phase)),height=size*(23+11*Math.cos(phase*.6));
      const cx=x+size*15*Math.cos(phase), cz=z+size*14*Math.sin(phase);
      const base=[cx,y-4,cz],skirt=[],shoulder=[];
      for(let i=0;i<8;i++){
        const a=phase+2*Math.PI*i/8,r=radius*(.88+.13*Math.cos(3*a+phase));
        const dx=r*Math.cos(a),dz=r*.73*Math.sin(a);
        skirt.push([cx+dx,y+height*(.25+.11*Math.sin(2*a+seed)),cz+dz]);
        shoulder.push([cx+.72*dx+radius*.16,y+height*(.73+.14*Math.cos(3*a)),cz+.78*dz]);
      }
      const top=[cx+radius*.33,y+height,cz-radius*.09];
      for(let i=0;i<skirt.length;i++){
        const j=(i+1)%skirt.length;
        tri(base,skirt[i],skirt[j],'#485d47');
        quad(skirt[j],skirt[i],shoulder[i],shoulder[j],lobe===1?'#60704b':'#556f52',.92+.07*Math.sin(i+phase));
        tri(shoulder[j],shoulder[i],top,lobe===1?'#959455':'#83935d',.94+.12*Math.cos(i+seed));
      }
    }
  }
  for(const {x,y,z,seed} of pineRoots){
    const size=.68+.33*Math.sin(seed*1.29)+.26*Math.cos(seed*1.8);
    const p=(a,b,c)=>vec(x+a*size,y+b*size,z+c*size);
    const base=p(0,-3,0), bend=p(-6,23,3), shoulder=p(7,43,-1), crown=p(18,65,6);
    branch(base,bend,4.7*size,3.5*size,'#574d42');
    branch(bend,shoulder,3.6*size,2.6*size,'#655847');
    branch(shoulder,crown,2.6*size,.8*size,'#71624b');
    for(let k=0;k<4;k++){
      const sign=k%2 ? -1:1;
      const base=k<2?bend:shoulder;
      const reach=(k<2?30:21)*sign;
      const elbow=p(reach*.70,base===bend?32+k*2:50+k,9*Math.sin(seed+k*2));
      const tip=p(reach+7,k<2?40+k*2:55+k,9*Math.cos(k+seed));
      branch(base,elbow,2.3*size,1.6*size,'#6a5b4a');
      branch(elbow,tip,1.7*size,.6*size,'#71604e');
      needlePad(tip,(20-k*1.4)*size,(7+k%2*2)*size,seed+k);
    }
    needlePad(crown,18*size,9*size,seed+4);
  }
  if(pineRoots.length)flush('far-beach:wind-pines');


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
  function coastalRange(z0,off,length,width,height,phase) {
    // A low seaward terrace, a wooded saddle and a higher inland spine form
    // overlapping silhouettes. Every sample refers to the same coast section.
    const steps=51,levels=[0,.04,.14,.28,.45,.61,.79,.92,1];
    const shelf=['#b6b29b','#9caa97','#8b9b85','#758e79','#627d72','#71887d','#7d9690','#889d98'];
    const range=[z0,off,length,width,height,phase];
    const point=(u,v)=>xyz(...seaRangePoint(range,u,v));
    let last;
    for(let i=0;i<=steps;i++){
      const u=i/steps,row=levels.map(v=>point(u,v));
      if(last)for(let j=0;j<levels.length-1;j++){
        const ravine=Math.sin(31*u+3*levels[j]+phase);
        const face=j===2 && ravine>.51?'#a7a38b':j===3 && ravine<-.43?'#739383':shelf[j];
        quad(last[j],row[j],row[j+1],last[j+1],face,.92+.11*Math.cos(24*u+2.6*j+phase));
      }
      last=row;
    }
    // On the seaward terraces distant windbreaks collect in pockets. At play
    // distance the crowns read as a wooded shoulder a few pixels high.
    for(let i=0;i<39;i++){
      const u=.09+.82*(i+.4*Math.sin(i*36.1))/39;
      if(Math.sin(u*33+phase)<-.30)continue;
      const v=.30+.15*Math.sin(u*7+phase),base=point(u,v),radius=15+11*Math.sin(i*14+phase)**2;
      if(base[1]<31)continue;
      const cap=[base[0]+radius*.24,base[1]+radius*.82,base[2]+radius*.13];
      const color=i%3?'#718878':'#7a907e';
      for(let j=0;j<6;j++){
        const corner=k=>[base[0]+radius*Math.cos(k*Math.PI/3+u),base[1]-2+.18*radius*Math.sin(k*2+u),
          base[2]+radius*1.42*Math.sin(k*Math.PI/3+u)];
        tri(corner(j),cap,corner(j+1),color,.94+.1*Math.sin(j));
      }
    }
  }
  for(const [z,d,l,w,h,p] of world.harbour?.artStudy?.harborLife?shippingRanges:originalRanges) {
    if(world.harbour?.artStudy?.harborLife)coastalRange(z,d,l,w,h,p);
    else ridge(z,d,l,w,h,p,'#829f9c','#719197');
  }
  flush('far-beach:offshore-ridges');
  if(cache){
    const bytes=saved.reduce((sum,m)=>sum+m.attrs.reduce((n,[,a])=>n+a.byteLength,0),0);
    // A future enlarged coastline still works normally and cannot grow the retained budget.
    if (bytes <= 4 * 1024 * 1024) {
      cache.key = key;
      cache.meshes = saved;
      cache.caves = caveSections?.map(box => box.clone());
      cache.bytes = bytes;
    }
  }
}
