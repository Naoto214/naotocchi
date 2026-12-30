// A shared branch skeleton gives near and distant crowns the same silhouette.
// Positive U samples an original cutout spray. A negative U marks solid wood
// or the folded mass of leaves inside a branch. All surviving samples write depth.
const tau=2*Math.PI;
export const woodlandForks=[[],[],[]];
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

export function woodlandCrown(T,species,near){
  const evergreen=species===2,birch=species===1,rng=random(19241+species*8311);
  const wood=[],foliage=[],color=new T.Color();
  const oak=['#4e704f','#68875a','#789956','#87a75b','#9eb569'];
  const silver=['#78915d','#87a15e','#a3b866','#afbd6c','#b5c979'];
  const pine=['#385e58','#457267','#527b66','#629172','#709977'];
  const greens=evergreen?pine:birch?silver:oak;
  const bark=evergreen?'#796c59':birch?'#beb39b':'#837459';
  function face(dst,a,b,c,tint,strength=1,uv,solid=-1){
    color.set(tint).multiplyScalar(strength);
    const rgb=[color.r,color.g,color.b].map(v=>Math.min(255,Math.round(255*v)));
    for(const [i,p] of [a,b,c].entries()){
      dst.push(...p,...rgb,...(uv?uv[i]:[solid,0]));
    }
  }
  function cyl(path,radii,count,tint){
    const rings=path.map((p,i)=>{
      const before=path[Math.max(0,i-1)],after=path[Math.min(path.length-1,i+1)];
      const axis=new T.Vector3().fromArray(after).sub(new T.Vector3().fromArray(before)).normalize();
      const u=new T.Vector3().crossVectors(axis,new T.Vector3(0,0,1)).normalize();
      const v=new T.Vector3().crossVectors(axis,u);
      return Array.from({length:count},(_,j)=>{
        const a=j*tau/count,r=radii[i]*(1+.058*Math.sin(j*4.7+species));
        return [p[0]+r*(u.x*Math.cos(a)+v.x*Math.sin(a)),p[1]+r*(u.y*Math.cos(a)+v.y*Math.sin(a)),p[2]+r*(u.z*Math.cos(a)+v.z*Math.sin(a))];
      });
    });
    for(let i=1;i<rings.length;i++)for(let j=0;j<count;j++){
      const k=(j+1)%count,a=rings[i-1][j],b=rings[i-1][k],c=rings[i][k],d=rings[i][j];
      const shade=.80+.23*(.5+.5*Math.sin(j*2.3+i*.61));
      const left=-.55-.43*j/count,right=-.55-.43*(j+1)/count;
      face(wood,a,b,c,tint,shade,[[left,a[1]],[right,b[1]],[right,c[1]]]);
      face(wood,a,c,d,tint,shade,[[left,a[1]],[right,c[1]],[left,d[1]]]);
    }
  }
  function spray(root,angle,span,width,raise,roll,tint){
    const c=Math.cos(angle),s=Math.sin(angle),a0=birch?.502:.002,a1=birch?.998:.498;
    function p(t,side){
      const bend=span*.09*Math.sin(t*Math.PI),w=side*width;
      return [root[0]+c*span*t-s*(w*Math.cos(roll)+bend),
        root[1]+span*(raise*t+.11*Math.sin(t*Math.PI)-.13*t*t)+w*Math.sin(roll),
        root[2]+s*span*t+c*(w*Math.cos(roll)+bend)];
    }
    const uv=(t,edge)=>[a0+(a1-a0)*t,(1+edge)*.5];
    for(let i=0;i<2;i++){
      const a=i/2,b=(i+1)/2,lt=p(a,-1),lb=p(a,1),rt=p(b,-1),rb=p(b,1);
      face(foliage,lt,lb,rb,tint,1,[uv(a,-1),uv(a,1),uv(b,1)]);
      face(foliage,lt,rb,rt,tint,1,[uv(a,-1),uv(b,1),uv(b,-1)]);
    }
  }
  // The core occupies the fork; smaller peripheral sprays leave gaps for skylight.
  function cluster(p,a,l,w,thick,tint,seed,edges=6){
    const c=Math.cos(a),s=Math.sin(a),centre=[p[0]+c*l*.43,p[1],p[2]+s*l*.43];
    const above=[centre[0]+c*l*.10,centre[1]+thick,centre[2]+s*l*.1],below=[centre[0],centre[1]-thick*.69,centre[2]];
    const rim=Array.from({length:edges},(_,j)=>{
      const t=j*tau/edges,jag=1+.17*Math.sin(seed+j*4.8),u=Math.cos(t)*l*.56*jag,v=Math.sin(t)*w*jag;
      return [centre[0]+c*u-s*v,centre[1]+.14*u+thick*.27*Math.sin(j*2.4),centre[2]+s*u+c*v];
    });
    for(let j=0;j<rim.length;j++){
      const k=(j+1)%rim.length;
      face(foliage,rim[j],above,rim[k],tint,.93+.12*Math.cos(j*2+seed),undefined,evergreen?-.43:-.25);
      face(foliage,rim[k],below,rim[j],tint,.62+.09*Math.sin(j*2+seed),undefined,evergreen?-.43:-.25);
    }
  }
  const stem=[[0,-.022,0],[.006,.049,.003],[birch?.021:-.011,.31,.018],
    [birch?.049:.039,.53,.007],[birch?.019:.085,.74,-.020],[birch?.066:.053,.96,.006]];
  if(evergreen)for(const v of stem){v[0]*=.23;v[2]*=.45;}
  if(near)cyl(stem,[.060,.043,.032,.022,.012,.003],8,bark);
  else cyl([stem[0],stem[2],stem[3],stem[5]],[.060,.032,.022,.003],4,bark);
  if(near){
    for(let j=0;j<5;j++){
      const a=j*tau/5+.56,x=Math.cos(a),z=Math.sin(a);
      cyl([[x*.12,-.012,z*.12],[x*.052,.018,z*.052],[x*.023,.084,z*.023]],[.003,.013,.011],3,bark);
    }
  }
  if(near)woodlandForks[species]=[];
  const branches=evergreen?13:birch?11:12;
  for(let j=0;j<branches;j++){
    const u=(j+.3)/branches,a=j*2.39996+species*.73+(.5-rng())*.34,c=Math.cos(a),s=Math.sin(a);
    const y=(evergreen?.23:birch?.35:.28)+u*(evergreen?.68:birch?.56:.63);
    const stemSpan=stem.findIndex((v,i)=>i>0&&v[1]>=y);
    const low=stem[stemSpan-1],high=stem[stemSpan],base=mix(low,high,(y-low[1])/(high[1]-low[1]));
    const reach=(evergreen?.28*(1-u)+.035:birch?.223:.297)*(.72+.24*Math.sin(Math.PI*u)+.11*rng())*(evergreen?1:1-.29*u);
    const lift=evergreen?.026+.044*rng():.096+.067*rng();
    const bend=(rng()-.5)*.092;
    const elbow=[base[0]+c*reach*.56-s*bend,base[1]+lift*.33,base[2]+s*reach*.56+c*bend];
    const end=[base[0]+c*reach,base[1]+lift,base[2]+s*reach];
    if(near && j<6)woodlandForks[species].push(mix(elbow,end,.65));
    if(!near){
      if(j%2!==0 && j!==branches-1)continue;
      const upper=greens[Math.min(4,1+Math.floor(3*u))];
      cyl([base,end],[(evergreen?.012:.015)*(1-.45*u),.0026],3,bark);
      const size=evergreen?.16:.19;
      cluster(mix(elbow,end,.14),a,size*(1.4-.27*u),size*(evergreen?.44:.61),size*(evergreen?.30:.43),upper,j,5);
      if(!evergreen&&j%4===0)cluster(elbow,a+.77,size*.93,size*.37,size*.24,greens[2],j+1.2,5);
      continue;
    }
    cyl([base,elbow,end],[(evergreen?.012:.015)*(1-.45*u),.0068,.0023],evergreen?3:4,bark);
    const fork=mix(elbow,end,.23),len=evergreen?.125:birch?.116:.132;
    for(let side=-1;side<=1;side+=2){
      const theta=a+side*(evergreen?.61:.79),cc=Math.cos(theta),ss=Math.sin(theta),drop=birch?-.022:evergreen?-.048:.033;
      const tip=[end[0]+cc*len*.43,end[1]+drop,end[2]+ss*len*.43];
      if(!evergreen || j%2===0)cyl([fork,tip],[.0052,.0011],3,bark);
      const k=Math.min(4,Math.max(0,Math.round(.7+2*u+(rng()-.4)*2))),tint=greens[k];
      const r=(evergreen?.95:1.04)+rng()*.40;
      cluster(mix(fork,tip,.34),theta,len*r, len*(evergreen?.37:.34),len*(evergreen?.24:.26),tint,j+side,evergreen?5:6);
      const tilt=(rng()-.5)*1.4,whole=(evergreen?.17:.19)*(1+.16*rng())*(1-.12*u);
      if(!evergreen && near){
        spray(mix(fork,tip,.42),theta,whole,whole*.46,birch?-.26:.10,tilt,tint);
        spray(mix(fork,tip,.75),theta+.65*side+.45,whole*.76,whole*.45,-.27,tilt+.65,greens[Math.min(4,k+1)]);
      }
      if(evergreen&&near){
        // Tapered, folded terminal shoots emerge from each weight-bearing branch.
        const mid=mix(fork,tip,.68),root=[mid[0]+cc*.013,mid[1],mid[2]+ss*.013];
        cluster(root,theta+.41,whole*.67,whole*.12,whole*.055,greens[Math.min(4,k+1)],j,4);
      }
    }
  }
  const data=wood.concat(foliage),n=data.length/8,g=new T.BufferGeometry(),pos=new Float32Array(n*3),rgb=new Uint8Array(n*3),uv=new Int16Array(n*2);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){
    pos[3*i+k]=data[i*8+k];rgb[3*i+k]=data[i*8+3+k];
    if(k<2)uv[2*i+k]=Math.round(Math.max(-1,Math.min(1,data[i*8+6+k]))*32767);
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
  g.setAttribute('sprayUv',new T.BufferAttribute(uv,2,true));g.computeVertexNormals();
  const normal=g.attributes.normal,short=new Int16Array(normal.array.length);
  for(let i=0;i<short.length;i++)short[i]=Math.round(normal.array[i]*32767);
  g.setAttribute('normal',new T.BufferAttribute(short,3,true));
  return g;
}

export function summerGeometryRange(geometry){
  const uv=geometry.attributes.sprayUv;
  let i=0;
  while(i<uv.count && uv.getX(i)<-.5)i++;
  return i;
}

export function woodlandMaterial(T,keep,barkMap){
  const material=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const map=typeof document==='undefined'?null:keep(new T.TextureLoader().load(new URL('./surfaces/woodland-sprays.webp',import.meta.url).href));
  const uniforms={woodlandSprays:{value:map},groveClock:{value:0},groveBreeze:{value:new T.Vector2()},groveSun:{value:new T.Vector3()},groveSunlight:{value:0},groveSeason:{value:0}};
  material.customProgramCacheKey=()=>barkMap?'woodland-sprays-and-bark':'woodland-sprays';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    if(barkMap)shader.uniforms.groveBark={value:barkMap};
    shader.vertexShader='attribute vec2 sprayUv; varying vec2 vSpray; varying float vCrownLight; varying float vTreeVariant; uniform float groveClock; uniform vec2 groveBreeze; uniform vec3 groveSun;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vSpray=sprayUv;
      vec3 root=instanceMatrix[3].xyz;
      float phase=root.x*.037+root.z*.023;
      vTreeVariant=.5+.5*sin(phase);
      vCrownLight=max(.0,dot(normalize(mat3(instanceMatrix)*normal),groveSun));
      float elastic=smoothstep(.22,1.0,position.y);
      float pulse=sin(groveClock*1.6+phase+position.y*3.)*.65+sin(groveClock*.79+root.x*.013)*.35;
      vec2 wobble=groveBreeze*(elastic*elastic)*(.0045*pulse);
      transformed.xz+=vec2(dot(wobble,normalize(instanceMatrix[0].xz)),dot(wobble,normalize(instanceMatrix[2].xz)));
    `);
    shader.fragmentShader=(barkMap?'uniform sampler2D groveBark;\n':'')+'uniform sampler2D woodlandSprays; uniform float groveSunlight; uniform float groveSeason; varying vec2 vSpray; varying float vCrownLight; varying float vTreeVariant;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      ${barkMap?`if(vSpray.x<-.5){
        float grain=texture2D(groveBark,vec2((-.55-vSpray.x)*1.63,vSpray.y*1.18)).r;
        diffuseColor.rgb*=.70+.66*grain;
      }`:''}
      if(vSpray.x>=0.){
        vec4 leaf=texture2D(woodlandSprays,vSpray);
        if(leaf.a<.37)discard;
        diffuseColor.rgb*=leaf.rgb*1.5;
      }
      if(vSpray.x>-.5){
        float lum=dot(diffuseColor.rgb,vec3(.25,.56,.19));
        if(groveSeason>.5 && vSpray.x>-.35)diffuseColor.rgb=mix(diffuseColor.rgb,lum*mix(vec3(1.72,.88,.25),vec3(1.62,.56,.21),vTreeVariant),.87);
        if(groveSeason<-.5 && vSpray.x>-.35)diffuseColor.rgb=mix(diffuseColor.rgb,lum*vec3(1.08,1.22,.62),.38);
        diffuseColor.rgb*=vec3(.93, .99,1.)+groveSunlight*vCrownLight*vec3(.27,.18,.06);
      }
    `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      if(vSpray.x>-.5){
        float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*groveSunlight*(.055+.13*rim*rim)*vec3(1.08,1.07,.77);
      }
    `);
  };
  return {material,update(environment,air,seconds){
    uniforms.groveClock.value=seconds||0;
    const gust=air?.wind??.4;
    uniforms.groveBreeze.value.set((air?.x??1)*gust,-(air?.z??0)*gust);
    if(environment.time==='evening')uniforms.groveSun.value.set(-.835,.077,.545).normalize();
    else if(air?.body)uniforms.groveSun.value.set(...air.body).normalize();
    uniforms.groveSunlight.value=environment.time==='night'?0:1-Math.min(1,air?.cover||0);
    uniforms.groveSeason.value=environment.season==='autumn'?1:environment.season==='spring'?-1:0;
  }};
}

// Bake a local canopy-density field from the real tree placements. The terrain
// samples it in the direction of sunlight. One texture replaces off-camera
// forest shadow casters; the receivers remain on the real relief.
export function forestFloorLight(T,mesh,keep,trees){
  if(!mesh?.material||!trees.length)return;
  const size=256,x0=1900,z0=3000,spanX=4750,spanZ=5500,data=new Uint8Array(size*size*4);
  const sunlight={value:1},deciduous={value:1},offset={value:new T.Vector2()};
  for(const {x,z,r,conifer,phase} of trees){
    const dx=spanX/size,dz=spanZ/size;
    const imin=Math.max(1,Math.floor((x-r-x0)/dx)),imax=Math.min(size-2,Math.ceil((x+r-x0)/dx));
    const jmin=Math.max(1,Math.floor((z-r-z0)/dz)),jmax=Math.min(size-2,Math.ceil((z+r-z0)/dz));
    for(let j=jmin;j<=jmax;j++)for(let i=imin;i<=imax;i++){
      const u=(x0+(i+.5)*dx-x)/r,v=(z0+(j+.5)*dz-z)/r,q=Math.sqrt(u*u+v*v);
      const a=Math.atan2(v,u);
      const edge=.86+.12*Math.sin(a*3+phase)+.15*Math.sin(a*5-phase);
      const light=Math.max(0,Math.min(1,(edge-q)*3.1))*(.70+.17*Math.sin(i*2.17+j*1.31+phase)+.12*Math.cos(i*.73-j*2.56));
      const base=4*(j*size+i),channel=conifer?1:0;
      data[base+channel]=Math.max(data[base+channel],Math.round(255*light));
      data[base+2]=Math.max(data[base+2],Math.round(255*Math.max(0,1-q/.87)));
    }
  }
  const map=keep(new T.DataTexture(data,size,size,T.RGBAFormat));map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  const material=mesh.material,before=material.onBeforeCompile,key=material.customProgramCacheKey(),rect={value:new T.Vector4(x0,z0,1/spanX,1/spanZ)};
  material.customProgramCacheKey=()=>key+'-wooded-floor';
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer);
    Object.assign(shader.uniforms,{floorCrownMap:{value:map},floorRect:rect,floorSun:sunlight,floorLeaf:deciduous,floorOffset:offset});
    shader.vertexShader='varying vec2 vCrownGround; uniform vec4 floorRect;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCrownGround=(vec2(position.x,-position.z)-floorRect.xy)*floorRect.zw;');
    shader.fragmentShader='varying vec2 vCrownGround; uniform sampler2D floorCrownMap; uniform vec2 floorOffset; uniform float floorSun; uniform float floorLeaf;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      if(all(greaterThan(vCrownGround,vec2(.0))) && all(lessThan(vCrownGround,vec2(1.)))){
        vec3 treeCover=texture2D(floorCrownMap,vCrownGround+floorOffset).rgb;
        float shade=max(treeCover.r*floorLeaf,treeCover.g)*floorSun;
        reflectedLight.directDiffuse*=1.-.72*shade;
        reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.73,.80,.89),shade);
      }
    `);
  };
  material.needsUpdate=true;
  return (env,air)=>{
    if(env.time==='evening')offset.value.set(-137/spanX,-83/spanZ);
    else if(air?.body){const [x,y,z]=air.body,reach=85/Math.max(.5,y);offset.value.set(x*reach/spanX,-z*reach/spanZ);}
    sunlight.value=env.time==='night'?0:1-Math.min(.92,air?.cover||0);
    deciduous.value=env.season==='winter'?.12:env.season==='spring'?.72:1;
  };
}

export function woodlandLitter(T,scene,keep,trees,grove,terrain,collides){
  if(!grove)return;
  const near=trees.filter(p=>Math.hypot(p.x-grove.x,p.z-grove.z)<495);
  if(!near.length)return;
  const rng=random(7172),pos=[],rgb=[],pigment=new T.Color();
  function tri(a,b,c,tint,gain=1){
    pigment.set(tint).multiplyScalar(gain);
    for(const p of [a,b,c]){
      pos.push(...p);rgb.push(Math.round(255*pigment.r),Math.round(255*pigment.g),Math.round(255*pigment.b));
    }
  }
  // Mixed fallen oak leaves and fresh woodland sedge. Upturned margins keep
  // their shapes legible at paw height without a transparent ground decal.
  for(let i=0;i<39;i++){
    const a=rng()*tau,l=3.6+rng()*5.8,d=Math.sqrt(rng())*30,phi=rng()*tau;
    const x=d*Math.cos(phi),z=d*Math.sin(phi),c=Math.cos(a),s=Math.sin(a),w=l*(.18+rng()*.11);
    const root=[x,.48+rng()*1.3,z],tip=[x+c*l,.81+rng()*2,z+s*l];
    const hinge=[x+c*l*.55,root[1]+.52,z+s*l*.55];
    const left=[hinge[0]-s*w,hinge[1]+.62,hinge[2]+c*w],right=[hinge[0]+s*w,hinge[1]+.41,hinge[2]-c*w];
    const tint=['#b69d6a','#98845a','#a66c4c','#bd995f','#897856'][i%5];
    tri(root,left,tip,tint,.91);tri(root,tip,right,tint,1.06);
  }
  const greenBegin=pos.length/3;
  for(let tuft=0;tuft<5;tuft++){
    const a=rng()*tau,d=tuft?11+rng()*15:0,x=Math.cos(a)*d,z=Math.sin(a)*d,rot=rng()*tau;
    for(let j=0;j<8;j++){
      const v=rot+j*2.4,c=Math.cos(v),s=Math.sin(v),length=8+rng()*15,width=1.22+rng()*.73,high=length*(.65+.28*rng());
      const x1=x+c*length*.41,z1=z+s*length*.41;
      const root=[x,.92,z],left=[x1-s*width,high,z1+c*width],right=[x1+s*width,high,z1-c*width];
      const tip=[x+c*length,high*(.56+.5*rng()),z+s*length];
      const tint=['#709366','#74965b','#537c56','#93a66a'][j%4];
      // The ridge and pointed tip read as a single fold at walking distance.
      tri(root,left,tip,tint,.89);tri(root,tip,right,tint,1.10);
    }
  }
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));g.computeVertexNormals();
  const material=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const positions=[];
  for(const tree of near){
    for(let i=0;i<4;i++){
      const a=rng()*tau,r=tree.r*(.6+rng()*.95);
      const x=tree.x+Math.cos(a)*r,z=tree.z+Math.sin(a)*r;
      if(terrain.segD(x,z)<-22||collides?.(x,z,5))continue;
      positions.push({x,z,angle:rng()*tau,size:.65+.68*rng()});
    }
  }
  const mesh=keep(new T.InstancedMesh(g,material,positions.length));
  mesh.name='grove:sedge-and-litter';const m=new T.Object3D(),samples=[];
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(const [i,p] of positions.entries()){
    m.position.set(p.x,terrain.surfaceY(p.x,p.z),-p.z);
    const gx=(terrain.surfaceY(p.x+9,p.z)-terrain.surfaceY(p.x-9,p.z))/18;
    const gz=(terrain.surfaceY(p.x,p.z+9)-terrain.surfaceY(p.x,p.z-9))/18;
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-gx,1,gz).normalize());
    m.rotateY(p.angle);m.scale.setScalar(p.size);m.updateMatrix();
    samples.push({matrix:Float32Array.from(m.matrix.elements),bounds:new T.Sphere(m.position.clone(),47*p.size)});
  }
  scene.add(mesh);
  let season,close=false,previous=[],next=[];
  function present(frustum){
    if(!close){mesh.visible=false;return;}
    for(const sample of samples)if(frustum.intersectsSphere(sample.bounds))next.push(sample);
    mesh.count=next.length;mesh.visible=next.length>0;
    if(next.length && (previous.length!==next.length||next.some((s,i)=>s!==previous[i]))){
      for(let i=0;i<next.length;i++)mesh.instanceMatrix.array.set(next[i].matrix,i*16);
      mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,next.length*16);mesh.instanceMatrix.needsUpdate=true;
    }
    const reuse=previous;previous=next;next=reuse;next.length=0;
  }
  function update(player,env){
    close=Math.hypot(player.x-grove.x,player.z-grove.z)<(close?950:840);
    if(season===env.season)return;
    season=env.season;
    g.setDrawRange(0,season==='winter'?greenBegin:Infinity);
    material.color.set(season==='autumn'?'#e1c698':season==='winter'?'#bcb8a4':'#ffffff');
  }
  return {present,update};
}
