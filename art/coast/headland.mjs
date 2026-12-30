import {capeProbeIds,lightCape} from './cape-light.mjs';
import {capeSightDistance,capeBodyContact} from './rock-sight.mjs';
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
// Oblique limestone spur beyond the fish market. Cross-sections follow a
// weathered ridge, around its soil pockets and through the entire wave-cut
// opening. All distances are in the existing simulation's world units.
function marketLimestone({side,bank,archZ,tri,quad,pineRoots,scrubBeds,coastLiving}){
  const segments=68,roofBands=coastLiving?8:6;
  const wallBands=coastLiving?[0,.075,.15,.22,.32,.49,.67,.82,.94,1]:
    [0,.06,.17,.31,.46,.62,.79,.92,1];
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t));
  const bell=(x,center,spread)=>Math.exp(-(((x-center)/spread)**2));
  const grain=(u,t)=>.49*Math.sin(34*u+3*t)+.28*Math.sin(67*u-5*t)+.23*Math.cos(109*u+8*t);
  const columns=[];
  for(let i=0;i<=segments;i++){
    const u=i/segments,along=-70+878*u;
    const archFront=archZ-38*Math.sin(u*6.7)-69*u+14*Math.cos(23*u);
    const x=bank(archFront)+side*(along+124);
    const envelope=Math.sin(Math.PI*u)**.71;
    const q=(along-416)/207;
    const feet=Math.max(bell(u,.28,.18),bell(u,.79,.14));
    // Both feet spread towards the open inlet. Their land-facing backs stay
    // near the previous dry strand. A narrower saddle spans the opening.
    const forward=20+envelope*(49+113*feet+15*Math.cos(17*u))+
      (coastLiving ? envelope*(56+118*bell(u,.27,.14)+76*bell(u,.82,.105)) : 0);
    const back=20+envelope*(92+22*feet+12*Math.sin(21*u))+
      (coastLiving ? envelope*(50+72*bell(u,.36,.13)+88*bell(u,.76,.16)) : 0);
    const vault=(t)=>{
      const opening=(q+.14*Math.sin(t*Math.PI)-.085*t)/(1+.07*Math.sin(2*Math.PI*t));
      return Math.abs(opening)<1 ? 282*Math.sqrt(1-opening*opening)*(1-.10*opening+.035*Math.sin(5*opening))+
        9*Math.sin(Math.PI*t)*(1-opening*opening) : -29;
    };
    const crest=10+envelope*(282+67*Math.sin(6*u+.52)+23*Math.sin(17*u)+9*grain(u,1));
    const center=.51+.085*Math.sin(11*u);
    // Narrow fracture edges with longer slumped shoulders interrupt the crest.
    const fault=(v,width)=>Math.exp(-Math.abs(v)/(v<0?width*.18:width));
    // This spur is the end of an oblique limestone bed. Two resistant
    // blocks remain on opposing shoulders of a jointed, lower saddle.
    // Trace their outlines through both walls and across the top surface.
    const spine=t=>coastLiving ? (31+18*t)*bell(u,.248+.108*t,.116)
      +39*bell(u,.795-.077*t,.086)-34*bell(u,.428+.09*t,.088)
      -27*bell(u,.835-.19*t,.049)-19*bell(u,.294+.059*t,.026)*bell(t,.27,.45) : 0;
    const outerRib=(t,h)=>!coastLiving ? 0 : (t>.5?1:-1)*(
      (93-48*h)*bell(u,.235+.068*h+.083*t,.055+.034*h)
      +(62-20*h)*bell(u,.801-.072*h-.046*t,.054+.019*h)
      -29*bell(u,.341+.065*h+.03*t,.040))*(.54+.46*envelope);
    // A surviving block stands at the mainland end. A diagonal fracture
    // dropped the next block seaward. Both surfaces run into the ridge;
    // neither is a cap perched on the crest of the arched opening.
    const ramp=x=>Math.max(0,Math.min(1,x));
    const terrace=(t,h)=>{
      const faultLine=.360+.107*t-.037*h;
      const wedge=ramp((u-.124-.038*t)/.127)*ramp((faultLine-u)/.038);
      const ledge=ramp((u-.628+.064*t)/.065)*ramp((.809-.036*t-u)/.044);
      return wedge*(65+19*t)+ledge*(29+23*t)-33*bell(u,faultLine+.022,.064);
    };
    const roof=t=>{
      const curvature=1-((t-center)/Math.max(center,1-center))**2;
      // A longitudinal joint released the cap at the seaward shoulder. It
      // makes a slumped notch and a remaining block instead of a smooth dome.
      const slipped=coastLiving?envelope*(-27*bell(u,.343+.024*t,.044)*bell(t,.24,.37)
        +15*bell(u,.304+.020*t,.052)*bell(t,.23,.42)
        -18*bell(u,.812-.022*t,.041)*bell(t,.73,.35)
        -25*fault(u-.218-.052*t,.067)*bell(t,.30,.40)
        -19*fault(u-.646+.071*t,.054)*bell(t,.66,.48)
        +11*fault(.775+.046*t-u,.048)*bell(t,.42,.41)):0;
      // Caprock is part of the continuous roof, including its eroded
      // hollows. Detached strips here used to resemble branches from above.
      const caprock=coastLiving ? envelope*(
        21*bell(t,.37+.26*u,.19)*fault(u-.19-.074*t,.096)
        +19*bell(t,.58-.11*u,.22)*fault(.374-.08*t-u,.076)
        +18*bell(t,.66-.17*u,.24)*fault(u-.701+.086*t,.105)
        -15*bell(t,.42+.13*u,.27)*bell(u,.767-.060*t,.037)) : 0;
      const y=Math.max(crest+slipped+spine(t)+caprock+(coastLiving?terrace(t,1):0)+envelope*(53*curvature+8*grain(u,t)-26*(t-.52)),
        vault(t)+(coastLiving?55:32)+12*curvature);
      const shoulder=10*Math.sin(23*u+3*t)+7*Math.cos(50*u-2*t);
      return [x+side*(16*Math.sin(8*u)+t*(36+46*envelope)+shoulder),y,
        -archFront+mix(-forward*.55+outerRib(0,1),back*.64+outerRib(1,1),t)+9*Math.sin(24*u+2*t)];
    };
    const bedY=(band,t)=>band===0 ? 81+.048*along+8*Math.sin(13*u+.8*t)
      : 174+.059*along+9*Math.sin(10*u-.9*t);
    const face=(rear,h)=>{
      const t=rear?1:0,lip=roof(t);
      const y=mix(vault(t),lip[1],h);
      const bed=Math.sin(.053*y+.013*along+.64*Math.sin(11*u));
      const flutes=.56*Math.cos(28*u+1.3*h)+.30*Math.cos(56*u-2.1*h)+.14*Math.cos(89*u+4*h);
      // Water has undercut the base of the spur and left an inclined
      // bench. Its width dies out through the vault to preserve headroom.
      const step=coastLiving?feet*(24*Math.exp(-(((h-.25)/.11)**2))+
        13*Math.exp(-(((h-.63)/.055)**2)))*(1+.34*Math.sin(29*u)):0;
      // An undercut beside the marine bench is deepest on the two waveward
      // toes. It dies out along the vault; the opening keeps its full width.
      const notch=coastLiving ? 23*bell(y,35+13*Math.sin(u*11),19)*feet : 0;
      let outcrop=0;
      if(coastLiving){
        // Softer marl retreats under the lower edge of a dense limestone
        // bed. Its exposed top slopes back gradually. The wall itself folds
        // through this lip, including around either entrance of the tunnel.
        for(let band=0;band<2;band++){
          const dy=y-bedY(band,t),profile=Math.exp(-Math.abs(dy)/(dy<0?5:21));
          const strength=band===0?bell(u,.21+.05*t,.18)+.72*bell(u,.79,.13)
            : .69*bell(u,.32,.14)+bell(u,.81-.045*t,.13);
          outcrop+=profile*strength*(band===0?24:17);
        }
        outcrop*=Math.min(1,9*h,9*(1-h));
      }
      const wall=mix(rear?back:-forward,lip[2]+archFront-outerRib(t,1),h)
        +outerRib(t,h)+(rear?1:-1)*(step-notch+outcrop);
      const roll=Math.sin(Math.PI*h),direction=rear?1:-1;
      // Hard beds cantilever over marl. The outer face breaks at a joint
      // then retreats on the far side instead of tapering like a sand cone.
      const apron=coastLiving?roll*(.51+.36*h)*terrace(t,h):0;
      const broken=coastLiving?(-29*fault(u-.234-.054*h-(rear?.06:0),.052)
        -21*fault(u-.724+.067*h+(rear?.08:0),.049)
        +14*fault(.36+.024*h-u,.045))*(.48+.52*h)*roll:0;
      return [mix(x+side*(t*61+6*Math.sin(21*u)),lip[0],h)+side*roll*11*grain(u,h),
        y,-archFront+wall+direction*(roll*((rear?25:35)*flutes+9*bed)+broken+apron)+
        direction*(1-h)*(10*grain(u,t)+7*Math.cos(24*u))];
    };
    const wallRow=rear=>{
      if(!coastLiving)return wallBands.map(h=>face(rear,h));
      const t=rear?1:0,bottom=vault(t),height=roof(t)[1]-bottom;
      const knots=[...wallBands];
      for(let band=0;band<2;band++)for(const rise of [-8,1,15]){
        const h=(bedY(band,t)+rise-bottom)/height;
        // Outside the vault, keep the strip continuous using interior
        // samples. The two banks of the cave never bridge the open span.
        knots.push(h>0 && h<1 ? h : .13+.37*band+.006*(rise+8));
      }
      return knots.sort((a,b)=>a-b).map(h=>face(rear,h));
    };
    const seaward=wallRow(false),landward=wallRow(true);
    const roofRow=Array.from({length:roofBands+1},(_,k)=>roof(k/roofBands));
    roofRow[0]=seaward.at(-1);roofRow[roofBands]=landward.at(-1);
    const soffit=Array.from({length:9},(_,k)=>{
      const t=k/8,p=lerp(seaward[0],landward[0],t);
      const scour=Math.sin(t*Math.PI)*grain(u,t);
      p[0]+=6*scour;
      p[1]=vault(t)+10*scour;
      if(coastLiving && Math.abs(q)<.96){
        // The sea opens two diagonal joints above the arch. Look up from
        // either entrance and the roof rises into their eroded channels.
        p[1]+=(32*bell(u,.46+.091*t,.054)+24*bell(u,.614-.056*t,.046))*Math.sin(Math.PI*t);
      }
      return p;
    });
    const current={seaward,landward,roofRow,soffit};
    if(i){
      const old=columns.at(-1),hue=Math.cos(19*u+.85);
      for(const [wall,last] of [[seaward,old.seaward],[landward,old.landward]]){
        for(let j=0;j<wall.length-1;j++){
          const y=(wall[j][1]+last[j+1][1])*.5;
          // Mineral bands cut across the vault; the two faces share bedding.
          const seam=Math.cos(y*.058+along*.011+wall[j][2]*.006);
          const tint=y<17?'#a9ab9e':'#cdbda7';
          const light=.99+.033*seam+.025*hue;
          if(wall===seaward)quad(last[j],wall[j],wall[j+1],last[j+1],tint,light);
          else quad(last[j+1],wall[j+1],wall[j],last[j],tint,light);
        }
      }
      for(let k=0;k<roofBands;k++){
        const rough=grain(u,k/roofBands),drySoil=k>1 && k<5 && rough>.31;
        quad(old.roofRow[k],roofRow[k],roofRow[k+1],old.roofRow[k+1],
          coastLiving?'#d0c5ad':drySoil?'#acaa83':rough<-.39?'#c8c3a9':'#d4c9ad',coastLiving?1:.97+.04*rough);
      }
      for(let k=0;k<soffit.length-1;k++)
        quad(old.soffit[k+1],soffit[k+1],soffit[k],old.soffit[k],
          '#b5a89a',.9+.075*Math.cos(k*Math.PI/4)+.045*grain(u,k/8));
    }
    // The end closes below low water, at the same profile used by both faces.
    if(!i || i===segments){
      const end=lerp(seaward[0],landward[0],.5);end[1]=(end[1]+roofRow[roofBands/2][1])*.5;
      const outline=[...seaward,...roofRow.slice(1),...landward.slice(0,-1).reverse(),...soffit.slice(1,-1).reverse()];
      for(let k=0;k<outline.length;k++)tri(end,outline[k],outline[(k+1)%outline.length],'#beb19c');
    }
    columns.push(current);
  }
  // Pick a barycentric point on the roof triangles already rendered, including
  // where the spur curves steeply. Wind-scoured saddles carry bare limestone.
  function grounded(u,t){
    const s=u*segments,i=Math.floor(s),v=s-i,b=t*roofBands,j=Math.floor(b),w=b-j;
    const a=columns[i].roofRow[j],c=columns[i+1].roofRow[j+1];
    const b0=v>w?columns[i+1].roofRow[j]:columns[i].roofRow[j+1];
    return a.map((x,k)=>x*(1-Math.max(v,w))+b0[k]*Math.abs(v-w)+c[k]*Math.min(v,w));
  }
  for(const [u,t,s] of [[.16,.58,9],[.205,.45,15],[.275,.78,13],[.33,.61,31],
    [.395,.44,17],[.725,.62,27],[.782,.36,21],[.846,.67,39]]){
    if(coastLiving)continue; // No soil deep enough to support a pine on this spur.
    const [x,y,z]=grounded(u,t);pineRoots.push({x,y,z,seed:s});
  }
  for(let n=0;n<(coastLiving?92:57);n++){
    const u=.075+.844*((n*.618034)%1),t=.18+.68*((n*.754877+.3)%1);
    const shelter=Math.max(bell(u,.23,.114),bell(u,.415,.068),bell(u,.78,.082));
    if(shelter>.29)scrubBeds.push({root:grounded(u,t),seed:n+105,size:(.55+.52*shelter)*(coastLiving?.55+.26*Math.sin(n):1)});
  }
  return columns;
}

export function addHeadland(T, scene, world, M, terr, keep, cache, weather, sharedLimestone) {
  if (world.regionId !== 'sea' || world.terrain?.kind !== 'coast') return;
  const side = world.terrain.side, bank = z => M.shoreX(world, z);
  const xyz = (off, y, z) => [bank(z) + side * off, y, -z];
  // Only immutable vertex streams and camera bounds, never live geometries,
  // materials, textures, culling indices, or the sim, survive a crossing.
  const h=world.harbour,study=h?.artStudy;
  const key=cache && JSON.stringify([side,world.terrain.pts,!!study?.harborLife,!!study?.coastLiving,!!world.hinterland,study?.reefWalk,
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
  let marketVertexStart=0,marketVertexEnd=0;
  function softenMarketBeds(geo){
    // The terrace is continuous between stations. Share the lighting across
    // adjacent triangles, preserving real faults, undercuts and roof edges.
    const normals=geo.getAttribute('normal'),groups=new Map();
    for(let i=marketVertexStart;i<marketVertexEnd;i++){
      const f=i*3,key=Math.round(positions[f]*128)+','+Math.round(positions[f+1]*128)+','+Math.round(positions[f+2]*128);
      let corners=groups.get(key);
      if(!corners)groups.set(key,corners=[]);
      corners.push([i,normals.getX(i),normals.getY(i),normals.getZ(i)]);
    }
    for(const corners of groups.values()){
      for(const [i,nx,ny,nz] of corners){
        let x=0,y=0,z=0;
        for(const [,a,b,c] of corners){
          if(nx*a+ny*b+nz*c>.78){x+=a;y+=b;z+=c;}
        }
        const length=Math.hypot(x,y,z);
        if(length>0)normals.setXYZ(i,x/length,y/length,z/length);
      }
    }
  }
  function flush(name) {
    const geo = keep(new T.BufferGeometry());
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    if(name==='far-beach:arch-and-stacks' && marketVertexEnd)softenMarketBeds(geo);
    if(world.hinterland && (name==='far-beach:wind-pines' || name==='far-beach:arch-and-stacks')){
      // Preserve world positions and bedding UVs while packing unit normals
      // and linear colours of the static rock and vegetation streams.
      const normal=geo.attributes.normal.array;
      geo.setAttribute('normal',new T.BufferAttribute(Int16Array.from(normal,n=>Math.round(n*32767)),3,true));
      const probe=name==='far-beach:arch-and-stacks' && study?.coastLiving && capeProbeIds(geo.attributes.position.array);
      if(probe)geo.setAttribute('capeProbe',new T.BufferAttribute(probe,1));
      const bits=probe?255:65535,storage=probe?Uint8Array:Uint16Array;
      geo.setAttribute('color',new T.BufferAttribute(storage.from(colors,c=>Math.round(Math.min(1,c)*bits)),3,true));
    }else geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    // World-projected limestone uses positions and normals. Ordinary
    // mapped versions of the cape still need their baked UV stream.
    if(world.harbour.artStudy?.harborLife && name==='far-beach:arch-and-stacks' && !(study?.coastLiving && world.hinterland)){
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
    if(study?.coastLiving && name==='far-beach:arch-and-stacks'){
      const faces=geo.getAttribute('position');
      scene.userData.capeSightDistance=capeSightDistance(T,faces);
      world.harbour.capeBodyContact=capeBodyContact(faces,terr.walkY,M.ACTOR_SIZE*.86);
    }

    const coastRock=world.hinterland && name==='far-beach:arch-and-stacks';
    const mat = keep(coastRock ? new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82})
      : new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    if(world.harbour.artStudy?.harborLife && name==='far-beach:arch-and-stacks'){
      const surface=sharedLimestone??keep(new T.TextureLoader().load(new URL('./surfaces/limestone-grain.webp',import.meta.url).href));
      surface.wrapS=surface.wrapT=T.RepeatWrapping;
      mat.map=surface;
      if(coastRock){
        const hasBake=geo.hasAttribute('capeProbe') && !!weather?.capeIrradiance;
        if(hasBake)weather.capeSurveyActive.value=1;
        mat.customProgramCacheKey=()=>hasBake?'coast-baked-karst-1':study?.coastLiving?'coast-weathered-limestone-5':'coast-tilted-limestone-1';
        mat.onBeforeCompile=shader=>{
          if(study?.coastLiving){
            shader.uniforms.capeRain=weather?.rainfall??{value:0};
            shader.uniforms.capeSwell=weather?.surf??{value:0};
            shader.fragmentShader='uniform float capeRain; uniform float capeSwell;\n'+shader.fragmentShader;
          }
          shader.vertexShader='varying vec3 ledgePoint; varying vec3 ledgeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nledgePoint=position;ledgeNormal=normal;');
          shader.fragmentShader='varying vec3 ledgePoint; varying vec3 ledgeNormal;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec3 ledgeAxis=abs(normalize(ledgeNormal));
            // Oblique world-space bedding continues through the rock instead
            // of bending upwards to trace the cut-out arch of the cave.
            vec3 q=ledgePoint;
            float strata=q.y*.043+q.z*.004+q.x*.0024+sin(q.z*.0061+q.x*.004)*.61;
            ${study?.coastLiving?'strata+=.40*sin(q.x*.013-q.z*.008+q.y*.009)+.22*sin(q.z*.027+q.y*.008);':''}
            vec2 faceUv=vec2(q.x*.0032+q.z*.0043,q.y*.0058);
            vec2 topUv=q.xz*vec2(.0044,.0049);
            ${study?.coastLiving?`// A single oblique coordinate collapses on some diagonal cliffs.
            // Use world projections with the same scale on all three faces;
            // steep normals usually need only one or two filtered samples.
            vec3 weight=ledgeAxis*ledgeAxis;
            weight*=weight;
            weight=max(weight-vec3(.018),vec3(0.));
            weight/=max(.001,weight.x+weight.y+weight.z);
            vec3 grain=vec3(0.);
            if(weight.x>.0)grain+=weight.x*texture2D(map,vec2(q.z*.0041+.21,q.y*.0041+.37)).rgb;
            if(weight.y>.0)grain+=weight.y*texture2D(map,q.xz*.0041+vec2(.47,.13)).rgb;
            if(weight.z>.0)grain+=weight.z*texture2D(map,vec2(q.x*.0041,q.y*.0041)).rgb;
            `:`vec3 grain=texture2D(map,mix(faceUv,topUv,smoothstep(.43,.85,ledgeAxis.y))).rgb;`}
            float seam=1.-smoothstep(.04,.20,abs(sin(strata+(grain.r-.7)*.88)));
            float joint=1.-smoothstep(.025,.16,abs(sin(q.x*.024+q.z*.019+.41*sin(q.y*.019)+.48*sin(q.z*.043))));
            float mineral=clamp(.5+.32*sin(strata*.48)+.12*sin(strata*1.9)+.45*(grain.r-.72),0.,1.);
            float capeRelief=(.76*grain.r-.68*seam-.46*joint)*
              (1.-smoothstep(1.1,4.0,max(length(dFdx(q)),length(dFdy(q)))));
            float cap=smoothstep(.52,.94,ledgeNormal.y)*smoothstep(62.,190.,q.y);
            ${study?.coastLiving?`
            // Soil collects in shallow joints. Exposed ridges retain the light
            // colour of the rock, even on a generally upward-facing surface.
            float soilBed=.52+.24*sin(q.x*.023+q.z*.012)+.16*cos(q.z*.038-q.x*.009)+.32*(grain.g-.5);
            cap*=smoothstep(.32,.79,soilBed);`:''}
            vec3 limestone=mix(vec3(.83,.81,.71),vec3(1.13,1.01,.87),mineral);
            vec3 surfaceColour=limestone*mix(.75,1.14,grain.r)*(1.-.19*seam-.10*joint);
            surfaceColour=mix(surfaceColour,vec3(.67,.74,.51)*(.80+.26*grain.r),cap*.60);
            float wet=1.-smoothstep(6.,37.+7.*sin(q.z*.044),q.y);
            ${study?.coastLiving?`
            // Salt eats small bowls in the face above the wave wash. A stratum
            // carries pockets intermittently; upward shelves retain dry crusts.
            vec2 holes=vec2(dot(q.xz,vec2(.076,.061)),q.y*.103);
            holes.x+=.35*sin(holes.y*1.72)+(grain.g-.5)*.46;
            holes.y+=.29*sin(holes.x*1.39);
            vec2 cell=floor(holes),local=fract(holes);
            float seed=fract(sin(dot(cell,vec2(19.31,67.72)))*4371.53);
            vec2 pitCentre=.5+.37*(fract(seed*vec2(13.77,9.37))-.5);
            float footprint=max(fwidth(holes.x),fwidth(holes.y));
            float radius=.10+.13*seed;
            float pocket=(1.-smoothstep(radius*.31,radius+min(.13,footprint),length((local-pitCentre)*vec2(.91,1.16))))
              *smoothstep(.23,.74,seed);
            float eroded=pocket*(1.-ledgeAxis.y)*smoothstep(12.,52.,q.y)*(1.-smoothstep(97.,167.,q.y))
              *smoothstep(.12,.77,mineral)*(1.-smoothstep(.34,.88,max(fwidth(holes.x),fwidth(holes.y))));
            // Broken faces expose fresh limestone between irregular darker inclusions.
            float shale=smoothstep(.36,.82,mineral)*smoothstep(.32,.78,.5+.42*sin(q.x*.017-q.z*.009+strata*.20));
            float crack=smoothstep(.07,.38,.66-grain.g);
            float pale=smoothstep(.71,.96,grain.r);
            surfaceColour*=1.-.26*eroded-.25*crack*(.54+.46*shale);
            surfaceColour+=vec3(.095,.076,.044)*pale*(1.-cap);
            surfaceColour*=mix(vec3(1.),vec3(.86,.82,.78),shale*.55);
            // Chalk lenses, honey-coloured calcite and cool marl follow
            // inclined bedding. Break their edges with the actual joint map.
            float lens=.48+.29*sin(strata*.30+q.z*.004)+.24*cos(q.x*.008-q.z*.005)+.25*(grain.r-.5);
            float chalk=smoothstep(.48,.86,lens)*(1.-.75*cap);
            float ochre=smoothstep(.46,.94,shale+.34*(1.-grain.g))*(1.-chalk);
            surfaceColour=mix(surfaceColour,surfaceColour*vec3(1.32,1.28,1.17),chalk);
            surfaceColour*=mix(vec3(1.),vec3(1.10,.95,.77),ochre*.78);
            float splashZone=(1.-smoothstep(10.,47.,q.y+17.*(grain.r-.5)))*(1.-ledgeAxis.y*.55);
            surfaceColour*=mix(vec3(1.),vec3(.65,.85,.75),splashZone*.73);
            capeRelief+=.52*pale-1.07*crack;
            capeRelief-=1.50*eroded;
            float spray=1.-smoothstep(8.,29.+12.*clamp(capeSwell,0.,1.)+11.*sin(q.z*.035+grain.b*2.),q.y);
            float exposed=smoothstep(-.40,.68,ledgeNormal.y);
            float rain=capeRain*(.26+.74*exposed)*(.74+.26*grain.g);
            wet=max(spray,rain);
            surfaceColour=mix(surfaceColour,vec3(.72,.72,.61),.17*(1.-rain)*smoothstep(.30,.85,mineral)*(1.-spray));`:''}
            diffuseColor.rgb*=mix(surfaceColour,surfaceColour*vec3(.62,.73,.68),wet);`);
          // Two screen derivatives turn the existing single grain sample into
          // fine relief without allocating a normal map or another texture tap.
          shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            vec3 ledgeDx=dFdx(-vViewPosition),ledgeDy=dFdy(-vViewPosition);
            vec3 ledgeR1=cross(ledgeDy,normal),ledgeR2=cross(normal,ledgeDx);
            float ledgeDet=dot(ledgeDx,ledgeR1);
            normal=normalize(max(abs(ledgeDet),1e-6)*normal-sign(ledgeDet)*
              (dFdx(capeRelief)*ledgeR1+dFdy(capeRelief)*ledgeR2));`);
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,'+(study?.coastLiving?'.38':'.59')+',wet);');
          if(hasBake)lightCape(shader,weather);
        };
      }
    }
    if(world.harbour?.artStudy?.harborLife && name==='far-beach:offshore-ridges'){
      // Keep air perspective over the sea while the sunlit headlands retain
      // their local woodland/mineral colours. The sky's fog still changes
      // with weather and time of day.
      const clearCoast=study?.coastLiving && weather?.late;
      mat.customProgramCacheKey=()=>clearCoast?'coastal-distance-haze-2':'coastal-distance-haze-1';
      mat.onBeforeCompile=shader=>{
        let opacity='fogFactor * (.67 + .33 * fogFactor * fogFactor)';
        if(clearCoast){
          Object.assign(shader.uniforms,{ridgeLowSun:weather.late,ridgeNight:weather.dark,ridgeCover:weather.cloud});
          shader.fragmentShader='uniform float ridgeLowSun,ridgeNight,ridgeCover;\n'+shader.fragmentShader;
          // The near face of a sunlit ridge can be beyond the general scene's
          // fog limit. Retain some of its relief behind the blue air. The outer
          // ranges still dissolve into haze; low sun, night and overcast keep
          // their existing atmospheric perspective.
          opacity+=' * (1. - .45 * (1.-ridgeLowSun)*(1.-ridgeNight)*(1.-smoothstep(.26,.50,ridgeCover))'
            +' * smoothstep(.48,.94,fogFactor)*(1.-smoothstep(5100.,9700.,vFogDepth)))';
        }
        shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
          T.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
            'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, '+opacity+' );'));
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
      // Vary the far face independently along three buried ribs. This
      // produces a knuckled promontory when approached along the shoreline.
      const rib=study?.coastLiving ? shoulders*(75+93*Math.exp(-(((u-.24)/.12)**2))+
        82*Math.exp(-(((u-.75)/.11)**2)))*(1-.33*h)+17*Math.sin(17*u+2*h)*shoulders : 0;
      back.push(xyz(x+75+224*shoulders+26*Math.cos(u*10+h)+rib,y+9*Math.sin(h*4+u*9),z));
    }
    const through=(left,right,sag)=>{
      const stations=sculpted?5:1;
      return Array.from({length:stations+1},(_,k)=>{
        const t=k/stations,arch=Math.sin(Math.PI*t);
        return [left[0]+(right[0]-left[0])*t,left[1]+(right[1]-left[1])*t+
          sag*arch*(.78+.17*Math.sin(26*u+6*t)+.12*Math.cos(49*u-3*t)),left[2]];
      });
    };
    const soffit=through(front[0],back[0],Math.abs(w)<1?30:6);
    const summit=through(front.at(-1),back.at(-1),24*shoulders);
    if(study?.coastLiving){
      for(let k=1;k<summit.length-1;k++){
        const t=k/(summit.length-1),across=Math.sin(t*Math.PI);
        const cleft=(centre,breadth)=>Math.exp(-Math.abs(u-centre)/breadth);
        summit[k][1]+=across*shoulders*(53*cleft(.24+.14*t,.085)
          +39*cleft(.76-.10*t,.065)-57*cleft(.38+.11*t,.041)-36*cleft(.68-.13*t,.046));
      }
    }
    if(i) {
      const [f,b,lastSoffit,lastSummit]=previous;
      if(caveSections){
        const box=new T.Box3(),point=new T.Vector3();
        for(const ring of [front,back,f,b,soffit,summit,lastSoffit,lastSummit])for(const v of ring)box.expandByPoint(point.fromArray(v));
        caveSections.push(box);
      }
      for(let j=0;j<layers.length-1;j++) {
        const sun=.92+.08*Math.cos(u*27)+.065*random();
        const tint=sculpted?'#c7beac':limestone[j];
        quad(f[j],front[j],front[j+1],f[j+1],tint,sun);
        quad(b[j+1],back[j+1],back[j],b[j],tint,sun*.88);
      }
      const rockLight=.94+.13*random();
      for(let k=0;k<soffit.length-1;k++){
        quad(lastSoffit[k],lastSoffit[k+1],soffit[k+1],soffit[k],sculpted?'#ada897':'#8e968d',
          sculpted?.98+.05*Math.cos(8*u+k):1);
        quad(lastSummit[k],summit[k],summit[k+1],lastSummit[k+1],sculpted?'#b8b496':'#84926a',rockLight);
      }
    }
    if(i===0 || i===88){
      if(sculpted){
        const edge=[...front,...summit.slice(1),...back.slice(0,-1).reverse(),...soffit.slice(1,-1).reverse()];
        const middle=edge.reduce((center,v)=>center.map((value,k)=>value+v[k]/edge.length),[0,0,0]);
        for(let k=0;k<edge.length;k++)tri(middle,edge[k],edge[(k+1)%edge.length],'#c7bdab');
      }else quad(front[0],back[0],back.at(-1),front.at(-1),'#d3c6a4');
    }
    if(sculpted && i>9 && i<83 && i%10===2){
      const root=summit[1+i%3];
      if(study?.coastLiving){
        // The far headland is bare salt-scoured limestone with a small
        // lee pocket above the inner end. Colonies settle in its fissures.
        if(i===22)pineRoots.push({x:root[0],y:root[1]-1,z:root[2],seed:i+53});
        for(let j=0;j<3;j++)scrubBeds.push({root:summit[1+j],size:.54+.10*j,seed:i*3+j});
      }else pineRoots.push({x:root[0],y:root[1]-1,z:root[2],seed:i+53});
    }
    previous.splice(0,previous.length,front,back,soffit,summit);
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
        // An inclined fracture truncates some stacks while softer seams
        // undercut their sheltered flank. The old circular rings stayed
        // horizontal on every stack, like identical layers of masonry.
        const high=Math.max(0,y),flank=Math.cos(a-phase),joint=Math.cos(a*2+phase*.71);
        const cut=study?.coastLiving ? 1-.25*high*Math.max(0,joint)
          -.14*Math.exp(-(((y-.33)/.12)**2))*Math.max(0,-flank) : 1;
        const radius=r*radii[i]*cut;
        const along=z+Math.sin(a)*rz*radius+y*.13*rz;
        const d=off+Math.cos(a)*rx*radius+y*.15*rx;
        const bedDip=study?.coastLiving ? (.085*flank+.043*joint)*(.55+.45*high) : 0;
        return xyz(d,height*(y+bedDip+.024*Math.sin(a+phase)+.018*Math.sin(a*3+2*y)),along);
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
    let karst;
    if(world.hinterland){
      marketVertexStart=positions.length/3;
      karst=marketLimestone({side,bank,archZ,tri,quad,pineRoots,scrubBeds,coastLiving:study.coastLiving});
      marketVertexEnd=positions.length/3;
    } else {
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
          // The sea has cut obliquely through this spur. Retain the pier and
          // both feet while letting daylight run along the curved inner vault.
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
          const dx=Math.cos(a),dz=Math.sin(a);
          const chip=study?.coastLiving ? 1-.37*Math.max(h,0)*Math.max(0,dx*.82-dz*.58) : 1;
          const dip=study?.coastLiving ? .17*r*(dx+.37*dz)+.075*dx*dz : 0;
          return [x+rx*(dx*v*r*chip+.12*h),
            y+ry*(h+dip+.094*Math.sin(a+phase)+.06*Math.sin(2*a+j*.6)),
            z+rz*(dz*r*v*chip-.13*h)];
        });
        if(prev)for(let k=0;k<sides;k++){
          const n=(k+1)%sides;
          quad(prev[n],prev[k],ring[k],ring[n],cover?
            (j<3?'#748060':'#85916c'):(j<2?'#b2afa0':'#d0c3a7'),.92+.09*random());
        }
        prev=ring;
      }
      for(let k=0;k<sides;k++)tri(prev[k],cap,prev[(k+1)%sides],
        cover?'#929a72':study?.coastLiving?'#c0b79e':'#d0c3a7',.91+.12*random());
    }
    for(let i=0;i<94;i++){
      const u=.035+random()*.92,along=alongAt(u),q=throat(along);
      if(Math.abs(q)<1.05)continue;
      const z=frontAt(u),x=bank(z)+side*(along+125);
      const scale=.48+random()*.85, height=15+random()*30;
      if(karst){
        const station=karst[Math.round(u*(karst.length-1))],rear=i%3===0;
        const toe=(rear?station.landward:station.seaward)[0],out=rear?1:-1;
        // Talus accumulates where a foot actually meets the surf. Alternate
        // embedded blocks and low scour shelves on both sides of the reef.
        const groundZ=toe[2]+out*(3+random()*22);
        crag(toe[0]+(random()-.5)*22,height*.24,groundZ,(23+18*scale)*scale,
          height*(i%5===0?1.4:.73),(26+random()*20)*scale,i,false);
        if(i%7===0){
          const bed=(rear?station.landward:station.seaward)[2];
          crag(bed[0],bed[1]-9,bed[2]-out*6,26*scale,height*1.25,19*scale,i+100,false);
        }
      }else crag(x,6+height*.38,-z+15+random()*48,31*scale,height,29*scale,i,false);
    }
    if(karst){
      // The bank turns sharply behind the landward pier. Seat its foot just
      // on the wet side of the actual strand instead of blocking dry sand
      // with a hidden collision shape. High, clear overhangs stay in place.
      const profiles=new Map();
      for(let f=marketVertexStart*3;f<positions.length;f+=3){
        const x=positions[f],y=positions[f+1],z=-positions[f+2];
        if(y>180 || z>4430)continue;
        // Four-unit shoreline stations are small against an actor 110 units
        // high. Reuse their bank crossing for coincident mesh corners.
        const column=Math.round(x/4);
        let shore=profiles.get(column);
        if(shore===undefined){
          const px=column*4;
          let lo=3990,hi=4440;
          for(let k=0;k<10;k++){
            const mid=(lo+hi)*.5;
            if(side*(px-bank(mid))>10)hi=mid;else lo=mid;
          }
          shore=hi;profiles.set(column,shore);
        }
        const skin=6,headroom=Math.max(0,Math.min(1,(180-y)/60));
        const dz=shore-z;
        const shift=(dz+Math.sqrt(dz*dz+skin*skin))*.5;
        positions[f+2]-=shift*headroom;
      }
    }
    for(let i=1;!world.hinterland && i<43;i++){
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
  // Salt-pruned evergreen and dune grass occupy fissures in the lee. Expose
  // branching wood below irregular sprays and almond-shaped fleshy leaves.
  for(const {root:[x,y,z],seed,size} of scrubBeds){
    const root=vec(x,y-2.2,z);
    for(let k=0;k<4;k++){
      const a=seed*.79+k*2.4,reach=size*(7+3*Math.cos(seed+2*k));
      const fork=vec(x+Math.cos(a)*reach*.44,y+size*(4+k*.8),z+Math.sin(a)*reach*.44);
      const twig=vec(x+Math.cos(a)*reach+size*2,y+size*(11+4*Math.cos(a)),z+Math.sin(a)*reach);
      branch(root,fork,1.7*size,1.1*size,'#605444');
      branch(fork,twig,1.1*size,.44*size,'#786c53');
      for(let leaf=0;leaf<7;leaf++){
        const angle=a+leaf*2.37,len=size*(5.4+2*Math.sin(k+leaf));
        const tip=[twig.x+len*Math.cos(angle),twig.y+size*(2.1+leaf*.47),twig.z+len*Math.sin(angle)];
        const mid=[(twig.x+tip[0])*.5,twig.y+size*3,(twig.z+tip[2])*.5],width=1.72*size;
        const l=[mid[0]-Math.sin(angle)*width,mid[1]-.5,mid[2]+Math.cos(angle)*width];
        const r=[mid[0]+Math.sin(angle)*width,mid[1]-.3,mid[2]-Math.cos(angle)*width];
        tri(twig.toArray(),l,tip,'#718455',.94+.06*Math.cos(angle));
        tri(twig.toArray(),tip,r,'#87965c',.94+.06*Math.sin(angle));
      }
    }
    for(let n=0;n<6;n++){
      const a=seed+n*2.39,r=size*(3+n*.7),dx=Math.cos(a),dz=Math.sin(a);
      tri([x-dz*size,y-1,z+dx*size],[x+dz*size,y-1,z-dx*size],
        [x+dx*r,y+size*(8+n*.78),z+dz*r],n%2?'#91915d':'#7e865c');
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
  if(pineRoots.length||scrubBeds.length)flush('far-beach:wind-pines');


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
