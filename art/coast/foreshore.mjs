import { addStrandSedge } from './strand-sedge.mjs';
import { marketTransect, reefBeds, addReefStone } from './intertidal.mjs';
import { shorelinePulse } from '../../world-atmosphere.mjs';

// Map coordinates (x, z) are rendered as (x, height, -z).
export function addForeshore(THREE, scene, world, M, terr, keep) {
  if (world.regionId !== 'sea' || world.terrain?.kind !== 'coast') return () => {};
  const side = world.terrain.side || -1;
  const bank = z => M.shoreX(world, z);
  const floor = (x,z) => terr?.sample(x,z) ?? 0;
  const t = { value: 0 }, wind = { value: 1 }, pulse = { value: 0 };
  const mesh = (geometry, material, name) => {
    const object = new THREE.Mesh(keep(geometry), keep(material));
    object.name = 'foreshore:' + name;
    scene.add(object);
    return object;
  };
  // A narrow, draped strip in real shore coordinates. Each end tapers into the
  // surrounding coast. No plane or image sits behind the horizon.
  function strip(land) {
    const pos = [], uv = [], index = [];
    const rows = 116, cols = land ? 6 : 2, width = land ? 150 : 380;
    for (let row = 0; row <= rows; row++) {
      const z = 3430 + row * 21;
      for (let col = 0; col <= cols; col++) {
        const d = col / cols * width;
        const x = bank(z) + side * d * (land ? -1 : 1);
        pos.push(x, land ? Math.max(1.2,floor(x,z)) + 1.9 : 4.3, -z);
        uv.push(d,z - 3430);
        if (row && col) {
          const i = row * (cols+1) + col;
          index.push(i-cols-2, i-cols-1, i, i-cols-2, i, i-1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(index); g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({
      color: 0xffffff, transparent:true, depthWrite:false, side:THREE.DoubleSide
    });
    mat.customProgramCacheKey = () => land ? 'tidal-sand-1' : 'tidal-surf-1';
    mat.onBeforeCompile = shader => {
      shader.uniforms.tideClock = t; shader.uniforms.coastWind = wind; shader.uniforms.surfPulse = pulse;
      const vary = 'varying vec2 coastUV;\n';
      shader.vertexShader = vary + shader.vertexShader.replace('#include <uv_vertex>',
        '#include <uv_vertex>\ncoastUV = uv;');
      shader.fragmentShader = vary + 'uniform float tideClock; uniform float coastWind; uniform float surfPulse;\n' + shader.fragmentShader;
      const surface = land ? `
        float dry = smoothstep(0.,138.,d + 6.*sin(along*.033));
        float striae = sin(d*.29 + sin(along*.035)*2.3 + along*.07);
        float grit = fract(sin(dot(floor(coastUV*.53),vec2(15.7,7.3)))*3967.);
        diffuseColor.rgb = mix(vec3(.43,.32,.18),vec3(.85,.7,.45),dry) *
          (.96 + .025*striae + .03*grit);
        diffuseColor.a *= (1.-smoothstep(70.,150.,d))*.67;
      ` : `
        float arc = d - (7.+3.*coastWind)*surfPulse + 11.*sin(along*.015) + 4.*sin(along*.046) + along*.019;
        float wave = arc*.109 - tideClock*(.68+.055*coastWind) + .8*sin(along*.024+tideClock*.21);
        float cap = smoothstep(.78,1.,cos(wave)) * (.22+.78*smoothstep(-.8,.7,sin(along*.054+d*.017)+.4*sin(along*.117)));
        float ripple = sin(d*.17 + sin(along*.052+tideClock*.39)*1.7 - tideClock*.7)
          * cos(along*.083 + .05*d - tideClock*.34);
        float foam = cap * (1.-smoothstep(40.,145.,d)) * (.58+.38*ripple);
        vec3 shoal = mix(vec3(.23,.66,.54),vec3(.035,.35,.43),smoothstep(0.,290.,d));
        diffuseColor.rgb = mix(shoal * (1.+.16*ripple),vec3(.94,.97,.85),foam);
        diffuseColor.a *= (1.-smoothstep(205.,380.,d))*(.34+.51*foam);
      `;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        `#include <color_fragment>
        float d=coastUV.x, along=coastUV.y;
        diffuseColor.a*=smoothstep(0.,130.,along)*(1.-smoothstep(2290.,2436.,along));
        ` + surface);
    };
    const o = mesh(g, mat, land ? 'sand' : 'surf');
    o.renderOrder = land ? 1 : 2;
  }
  // The full-bay shader already blends the wet beach, waves, foam and
  // caustics. A second transparent sheet here obscures the seabed.
  if(!world.harbour?.artStudy?.harborLife){strip(true);strip(false);}

  let seed = 43183;
  function rand() { seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  // Layered, weathered intertidal granite. Stations keep the ferry fairway open.
  const stonePos=[], stoneCol=[];
  const tidalStone=!!world.harbour?.artStudy?.harborLife;
  const salt=new THREE.Color(), tau=Math.PI*2;
  // Individual granite boulders follow oblique joints in the intertidal
  // shelf. Fluting, cross-fractures and basal staining read across the cove.
  function wavecut(x,z,r,h,az) {
    const rings=[], n=14, flank=.47+rand()*.42;
    const lobes=Array.from({length:n},(_,i)=>.89+.10*Math.cos(i*3+az)+.12*rand());
    for(const [sy,radius] of [[-.58,.87],[-.05,1.01],[.18,.98],[.45,.91],[.62,.78],[.84,.57],[.96,.26]]){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=i*tau/n, rim=r*radius*lobes[i]*(.98+.045*Math.cos(a*4+sy*1.7));
        const u=Math.cos(a)*rim+r*.20*sy,v=Math.sin(a)*rim*flank;
        ring.push([x+u*Math.cos(az)-v*Math.sin(az),
          1+h*(sy+.14*Math.cos(a-.2)*radius+.055*Math.sin(a*4+az)), -z+u*Math.sin(az)+v*Math.cos(az)]);
      }
      rings.push(ring);
    }
    const lookup=['#44585c','#586864','#727973','#86877b','#959182','#afab98'];
    for(let j=1;j<rings.length;j++)for(let k=0;k<n;k++){
      const l=(k+1)%n;
      salt.set(lookup[j-1]).multiplyScalar(.92+.09*Math.sin(k+az)+.035*rand());
      tri(rings[j-1][k],rings[j][k],rings[j][l],salt);
      tri(rings[j-1][k],rings[j][l],rings[j-1][l],salt);
    }
    const peak=[x+r*.22*Math.cos(az),1+h,-z+r*.22*Math.sin(az)];
    for(let k=0;k<n;k++)tri(rings[6][k],peak,rings[6][(k+1)%n],salt.set('#a6a08c'));
    // Small colonies occupy a few adjacent faces at the high-tide line.
    for(let j=0;j<17;j++){
      const k=j%3,l=(k+1)%n,t=rand(),a=rings[2][k],b=rings[2][l];
      const cx=a[0]*(1-t)+b[0]*t, cy=a[1]*(1-t)+b[1]*t+rand()*4, cz=a[2]*(1-t)+b[2]*t;
      const size=1.1+rand()*1.8, apex=[cx+size*.2,cy+size,cz+size*.2];
      for(let v=0;v<4;v++)tri([cx+Math.cos(v*tau/4)*size,cy,cz+Math.sin(v*tau/4)*size],apex,
        [cx+Math.cos((v+1)*tau/4)*size,cy,cz+Math.sin((v+1)*tau/4)*size],salt.set(v%2?'#a59d8c':'#c5baa1'));
    }
  }
  function tri(a,b,c,color) {
    stonePos.push(...a,...b,...c);
    for (let v=0;v<3;v++) stoneCol.push(color.r,color.g,color.b);
  }
  for (const [z0,depth,scale] of [[3720,390,1.1],[4100,96,.62],[4410,180,.77],[5320,610,1.6],[5670,1060,2.2]]) {
    for (let j=0;j<7;j++) {
      const z=z0+(rand()-.5)*148*scale, x=bank(z)+side*(depth+(rand()-.5)*115*scale);
      const r=(20+rand()*34)*scale, height=r*(.46+rand()*.6);
      if(tidalStone){
        wavecut(x,z,r*(.88+rand()*.64),height*.71,-.30+rand()*.40);
        if(j%3===0)wavecut(x+r*.8,z+r*.15,r*.5,height*.26,.38);
        continue;
      }
      const originY = 1, rings=[], sides=9, phase=rand()*Math.PI*2;
      const radii=Array.from({length:sides},()=>.72+.44*rand());
      for (const [fraction,y] of [[1,-.48],[1.09,.22],[.85,.62],[.52,.94]]) {
        const ring=[];
        for (let i=0;i<sides;i++) {
          const a=phase+i/sides*Math.PI*2, k=r*radii[i]*fraction;
          ring.push([x+k*Math.cos(a)+r*y*.18,originY+height*(y+.12*Math.sin(a+phase)),-z+k*.67*Math.sin(a)]);
        }
        rings.push(ring);
      }
      for (let k=1;k<4;k++) for (let i=0;i<sides;i++) {
        const h=(i+1)%sides;
        const col=new THREE.Color(['#3f5052','#676b62','#91907a'][k-1]).multiplyScalar(.87+rand()*.23);
        tri(rings[k-1][i],rings[k][i],rings[k][h],col);
        tri(rings[k-1][i],rings[k][h],rings[k-1][h],col);
      }
      for (let i=0;i<sides;i++) tri(rings[3][(i+1)%sides],rings[3][i],[x+r*.12,originY+height,-z],new THREE.Color('#9f9986'));
    }
  }
  function coloredMesh(pos, colors, name, compact=false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',compact
      ? new THREE.Uint8BufferAttribute(Uint8Array.from(colors,c=>Math.round(255*Math.min(1,c))),3,true)
      : new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    if(compact){
      const normals=Int16Array.from(g.attributes.normal.array,n=>Math.round(n*32767));
      g.setAttribute('normal',new THREE.Int16BufferAttribute(normals,3,true));
    }
    const material=compact && name==='granite'
      ? new THREE.MeshStandardMaterial({vertexColors:true,roughness:.79,side:THREE.DoubleSide})
      : new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    return mesh(g,material,name);
  }
  const marketTide=world.hinterland && tidalStone;
  if(marketTide)addReefStone(reefBeds(bank(marketTransect),side),(a,b,c,tint,light)=>{
    tri(a,b,c,salt.set(tint).multiplyScalar(light));
  });
  const granite=coloredMesh(stonePos,stoneCol,'granite',marketTide);
  if(marketTide){
    // Keep the original single opaque submission. Wet toes and sunlit,
    // scoured tops share a continuous material across the joined beds.
    const material=granite.material;
    const living=!!world.harbour.artStudy.coastLiving;
    material.customProgramCacheKey=()=>living?'salt-strand-granite-2':'salt-strand-granite-1';
    const showers={value:0};
    material.userData.showers=showers;
    material.onBeforeCompile=shader=>{
      shader.uniforms.reefRain=showers;shader.uniforms.reefSurge=pulse;
      shader.vertexShader='varying vec3 shoreStone;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nshoreStone=position;');
      shader.fragmentShader='varying vec3 shoreStone; uniform float reefRain,reefSurge;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 p=shoreStone;
          float bed=p.y*.20+p.z*.052-p.x*.028+.52*sin(p.z*.055+p.x*.031);
          float antialias=1.-smoothstep(.10,.88,fwidth(bed));
          float cleavage=(1.-smoothstep(.035,.22,abs(sin(bed))))*antialias;
          float quartz=smoothstep(.952,.998,cos(bed*.56+.7*sin(p.x*.033)+.5*sin(p.z*.108)))*antialias;
          float stain=1.-smoothstep(4.,13.+3.*sin(p.z*.079+p.x*.044),p.y);
          ${living?`
          // Brown-green algae take hold in connected joints under the splash
          // line. High, convex faces stay pale and show drying runnels.
          float joint=.55*sin(p.z*.093+p.x*.056+.63*sin(p.x*.049))+.45*cos(p.x*.067-p.z*.037);
          float coat=(1.-smoothstep(7.,17.,p.y+joint*5.))*smoothstep(.26,.79,joint);
          float film=1.-smoothstep(2.,6.,abs(p.y-6.-reefSurge*1.4-3.*joint));
          stain=max(stain,max(.32*film,.36*reefRain));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.160,.197,.103),.47*coat);
          `:''}
          diffuseColor.rgb*=mix(vec3(.98,.98,1.),vec3(.60,.71,.69),stain)*(1.-.17*cleavage);
          diffuseColor.rgb+=vec3(.19,.17,.14)*quartz*(1.-.6*stain);`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.28,stain);');
    };
  }
  // Salt grass stays low and gathers in clumps above the wrack line.
  const blades=[],colors=[];
  const updateSedge=marketTide ? addStrandSedge(THREE,scene,world,M,terr,keep) : null;
  for (let i=0;!marketTide && i<52;i++) {
    const z=3600+rand()*2080, inland=72+rand()*62, x=bank(z)-side*inland;
    if (Math.abs(z-(world.harbour?.dock?.z ?? 4700))<190) continue;
    if (world.harbour?.facilities?.some(f=>Math.abs(x-f.x)<f.width/2+40 && Math.abs(z-f.z)<f.depth/2+40)) continue;
    if (world.segments?.some(s=>{
      const dx=s.b.x-s.a.x, dz=s.b.z-s.a.z;
      const k=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-s.a.x-k*dx,z-s.a.z-k*dz)<s.half+12;
    })) continue;
    for (let j=0;j<18;j++) {
      const a=rand()*Math.PI*2, b=2+rand()*9, x0=x+(rand()-.5)*34, z0=z+(rand()-.5)*28;
      const y=floor(x0,z0)+.65, h=4+rand()*10;
      blades.push(x0-1.2,y,-z0, x0+1.2,y,-z0, x0+Math.cos(a)*b,y+h,-z0+Math.sin(a)*b);
      const base=new THREE.Color('#67734e'), tip=new THREE.Color(rand()<.5?'#acc182':'#cab887');
      colors.push(base.r,base.g,base.b, base.r,base.g,base.b, tip.r,tip.g,tip.b);
    }
  }
  if (blades.length) coloredMesh(blades,colors,'salt-grass');

  // Two working marker buoys share the same swell as the surface. They sit
  // outside the landing and occupy no walkable ground.
  const markerPos=[], markerCol=[];
  for (const [z,depth] of [[4360,330],[5110,490]]) {
    const x=bank(z)+side*depth, n=10;
    const profile=[[-5,2],[0,8],[7,9],[13,5],[14,1.7],[27,1.3],[30,2.1]];
    for(let j=1;j<profile.length;j++) for(let i=0;i<n;i++){
      const point=(k,i)=>[x+Math.cos(i*2*Math.PI/n)*profile[k][1],profile[k][0],-z+Math.sin(i*2*Math.PI/n)*profile[k][1]];
      const c=new THREE.Color(j===3||j===6?'#e6d29c':'#ad523d');
      for(const v of [point(j-1,i),point(j,i),point(j,i+1),point(j-1,i),point(j,i+1),point(j-1,i+1)]){
        markerPos.push(...v);markerCol.push(c.r,c.g,c.b);
      }
    }
  }
  const buoys=coloredMesh(markerPos,markerCol,'buoys');
  return (air,seconds,env,player) => {
    updateSedge?.(air,seconds,env,player);
    if(granite.material.userData.showers)granite.material.userData.showers.value=air?.rain??0;
    t.value=seconds;
    wind.value=air?.wind ?? 1;
    pulse.value=shorelinePulse(seconds);
    buoys.position.y=4.6+pulse.value*(1+.35*wind.value);
  };
}
