// A small copper follows the mouths of two actual sea-bindweed flowers. Each
// patch keeps its own clock so stopping beside one reveals feeding and flight.
export function flowerVisitor(t, pair, startle, pose) {
  const cycle=(t*.121+pair.phase)%2,dir=cycle<1?0:1;
  const u=(cycle%1-.36)/.64, a=pair[dir],b=pair[1-dir];
  const travel=Math.max(0,u), smooth=travel*travel*(3-2*travel);
  const arc=Math.sin(Math.PI*travel), dx=b.x-a.x,dz=b.z-a.z;
  const distance=Math.hypot(dx,dz)||1, curl=arc*(5+6*Math.sin(t*2.6+pair.phase));
  const lift=arc*(14+4*Math.sin(t*3.1))+startle*25;
  pose.x=a.x+dx*smooth-dz/distance*curl;
  pose.z=a.z+dz*smooth+dx/distance*curl;
  pose.y=a.y+(b.y-a.y)*smooth+lift+1.2;
  pose.yaw=Math.atan2(dz,dx)+arc*.46*Math.sin(t*3.5);
  // The wings close while the proboscis is at the throat and reopen to bask.
  const flying=Math.max(arc,startle);
  pose.fold=.50+.56*Math.sin(t*2.2+pair.phase)**2+flying*.54*Math.sin(t*20+pair.phase);
  return pose;
}

export function dunePollinators(T,scene,keep,pairs) {
  if(!pairs.length)return ()=>{};
  const xyz=[],rgb=[],wing=[],pattern=[],c=new T.Color();
  function triangle(a,b,d,color,side=0,kind=0){
    c.set(color);
    for(const v of [a,b,d]){
      xyz.push(v[0],v[1],v[2]);rgb.push(c.r,c.g,c.b);wing.push(side);
      pattern.push(v[3]??0,v[4]??0,kind);
    }
  }
  // A forewing lies a little above its smaller hindwing. Both sides of
  // each membrane are painted on the same surface, even with wings shut.
  function membrane(side,kind,sections){
    let previous;
    for(const [i,[span,lead,trail]] of sections.entries()){
      const radial=i/(sections.length-1);
      const row=[0,.46,1].map(chord=>[
        lead+(trail-lead)*chord,(kind===1?.17:-.04)+.19*radial+.21*Math.sin(chord*Math.PI)*Math.sin(radial*Math.PI),
        side*span,radial,chord]);
      if(previous){
        for(let k=0;k<2;k++){
          const a=previous[k],b=row[k],c=row[k+1],d=previous[k+1];
          if(side>0){triangle(a,c,b,'#ffffff',side,kind);triangle(a,d,c,'#ffffff',side,kind);}
          else{triangle(a,b,c,'#ffffff',side,kind);triangle(a,c,d,'#ffffff',side,kind);}
        }
      }
      previous=row;
    }
  }
  for(const side of [-1,1]){
    membrane(side,1,[[.44,1.15,-.75],[1.75,2.26,-.79],[3.45,3.15,-1.04],
      [4.88,3.58,-.81],[5.93,3.64,.02],[6.40,3.20,.97],[6.56,2.43,1.87]]);
    membrane(side,2,[[.43,.09,-2.87],[1.65,.35,-3.74],[2.81,.38,-4.03],
      [3.87,.14,-3.78],[4.53,-.38,-3.18],[4.74,-1.03,-2.22]]);
    triangle([-3.7,.10,0],[.70,.82,0],[1,-.12,.53*side],'#564b3d');
    triangle([.65,.80,0],[1.52,.73,.25*side],[1.20,.19,.49*side],'#62513e');
    const base=[1.37,.63,.22*side],bend=[2.45,1.05,.70*side],tip=[3.42,1.18,1.11*side];
    triangle(base,[bend[0],bend[1]+.07,bend[2]],bend,'#78614a');
    triangle(bend,[bend[0],bend[1]+.07,bend[2]],tip,'#78614a');
    triangle(tip,[3.06,1.16,1.12*side],[3.39,1.32,1.22*side],'#66503d');
  }
  const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(rgb.map(v=>Math.round(v*255)),3,true));
  g.setAttribute('wingSide',new T.Int8BufferAttribute(wing,1));
  g.setAttribute('wingMark',new T.Float32BufferAttribute(pattern,3));
  const capacity=8,folds=new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('foldAngle',folds);g.computeVertexNormals();
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wingSide,foldAngle; attribute vec3 wingMark; varying vec3 marking;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat flap=foldAngle*wingSide;mat2 flutter=mat2(cos(flap),-sin(flap),sin(flap),cos(flap));objectNormal.yz=flutter*objectNormal.yz;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.yz=flutter*vec2(position.y,position.z-wingSide*.48)+vec2(0.,wingSide*.48);marking=wingMark;');
    shader.fragmentShader=`varying vec3 marking;
      float copperSpot(vec2 uv,vec2 centre,vec2 size){
        float r=length((uv-centre)/size),halfPixel=max(.06,fwidth(r)*.5);
        return 1.-smoothstep(1.-halfPixel,1.+halfPixel,r);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if(marking.z>.5){
        vec2 uv=marking.xy;
        float top=gl_FrontFacing?1.:0.;
        vec3 copper=mix(vec3(.67,.36,.16),vec3(.88,.31,.055),top);
        vec3 edge=mix(vec3(.44,.37,.29),vec3(.14,.093,.057),top);
        float dots=copperSpot(uv,vec2(.41,.47),vec2(.063,.065))
          +copperSpot(uv,vec2(.57,.33),vec2(.05,.06))+copperSpot(uv,vec2(.60,.62),vec2(.051,.075))
          +copperSpot(uv,vec2(.71,.48),vec2(.042,.047));
        float golden=smoothstep(.05,.84,uv.x)*(.50+.50*(1.-uv.y));
        if(marking.z<1.5){
          float apical=smoothstep(.74,.87,uv.x+.13*(1.-uv.y));
          vec3 ground=mix(copper*.76,copper*(1.+.12*golden),uv.x);
          diffuseColor.rgb=mix(ground,edge,clamp(dots*.95+apical,0.,1.));
        }else{
          float band=(1.-smoothstep(.062,.16,abs(uv.x-.81-.035*cos(uv.y*16.))));
          vec3 underside=mix(vec3(.59,.51,.40),vec3(.41,.37,.28),uv.x);
          diffuseColor.rgb=mix(mix(underside,edge,top),copper,(.26+.74*top)*band);
        }
        float hem=smoothstep(.93,.995,uv.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.68,.48),hem*.75);
      }`);
  };
  const mesh=keep(new T.InstancedMesh(g,mat,capacity));
  mesh.name='life:dune-coppers';mesh.count=0;mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  // The field note requires the player to approach a butterfly that is actually
  // present. Use the same positions sent to the renderer, including alarm flight.
  scene.userData.butterflyNearby=walker=>{
    const matrix=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count;i++){
      const base=16*i;
      if((matrix[base+12]-walker.x)**2+(matrix[base+14]+walker.z)**2<66**2)return true;
    }
    return false;
  };
  const dummy=new T.Object3D(),p={};
  const bands=new Map();
  for(const pair of pairs){
    const band=Math.floor(pair[0].z/256);
    if(!bands.has(band))bands.set(band,[]);
    bands.get(band).push(pair);
  }
  let lastTime=null,previousX,previousZ;
  return (t,player,open,wind,camera)=>{
    const dt=lastTime===null?0:Math.min(.35,Math.max(0,t-lastTime));
    lastTime=t;
    const moving=Math.hypot(player.x-previousX,player.z-previousZ)>Math.max(.25,dt*10);
    previousX=player.x;previousZ=player.z;
    mesh.count=0;mesh.visible=false;
    if(!open)return;
    const shelter=Math.max(0,Math.min(1,(wind-.91)/.34));
    const band=Math.floor(player.z/256);
    for(let k=band-2;k<=band+2;k++){
      const patch=bands.get(k);if(!patch)continue;
      for(const pair of patch){
        const a=pair[0],distance=(a.x-player.x)**2+(a.z-player.z)**2;
        if(distance>280**2||mesh.count===capacity)continue;
        if(camera && (a.x-camera.position.x)**2+(a.z+camera.position.z)**2>500**2)continue;
        pair.alarm=Math.max(0,(pair.alarm||0)-dt*.55);
        if(moving && distance<45**2)pair.alarm=Math.min(1,pair.alarm+dt*4);
        flowerVisitor(t,pair,pair.alarm,p);
        // Ordinary gusts can cross the mean wind strength in clear weather.
        // Settle on a blossom during a gust instead of abruptly despawning.
        if(shelter>0 && pair.shelteredAt==null){
          const distance=flower=>(flower.x-p.x)**2+(flower.z-p.z)**2;
          pair.shelteredAt=distance(pair[0])<distance(pair[1])?0:1;
        }
        pair.shelter??=shelter;
        pair.shelter+=(shelter-pair.shelter)*(1-Math.exp(-dt*1.6));
        if(pair.shelter>.002){
          const flower=pair[pair.shelteredAt??0],hold=pair.shelter;
          p.x+=(flower.x-p.x)*hold;p.z+=(flower.z-p.z)*hold;
          p.y+=(flower.y+1.1-p.y)*hold;p.fold+=(1.38-p.fold)*hold;
        } else if(shelter===0)pair.shelteredAt=null;
        dummy.position.set(p.x,p.y,-p.z);dummy.rotation.y=p.yaw;dummy.updateMatrix();
        mesh.setMatrixAt(mesh.count,dummy.matrix);folds.setX(mesh.count++,p.fold);
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;folds.needsUpdate=true;mesh.computeBoundingSphere();}
  };
}
