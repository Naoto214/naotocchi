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
  const xyz=[],rgb=[],wing=[],c=new T.Color();
  function triangle(a,b,d,color,side=0){
    c.set(color);
    for(const p of [a,b,d]){xyz.push(...p);rgb.push(c.r,c.g,c.b);wing.push(side);}
  }
  // Positive X is the head. The copper forewing, dark tip and cream underwing
  // are visible when resting side-on, as well as when looking down from above.
  for(const s of [-1,1]){
    const root=[.5,0,.48*s],wrist=[2.9,.38,4.5*s],tip=[3.5,.7,5.8*s];
    const outer=[.3,.2,6.9*s],notch=[-1.5,.15,5.1*s],hind=[-3.7,.08,3.6*s],tail=[-3.5,.06,1.5*s];
    triangle(root,wrist,notch,'#dc803b',s);triangle(wrist,outer,notch,'#b56831',s);
    triangle(wrist,tip,outer,'#5a4e3c',s);triangle(root,notch,hind,'#785747',s);
    triangle(root,hind,tail,'#b78349',s);
    triangle([.68,.36,2.9*s],[1.47,.43,3.05*s],[1.1,.44,3.59*s],'#504235',s);
    triangle([-.2,.41,4.18*s],[.6,.44,4.56*s],[.08,.46,4.87*s],'#584032',s);
    triangle([.4,-.2,.42*s],[2.8,.03,4.38*s],[-1.5,-.04,5.06*s],'#c6b49a',s);
    triangle([.4,-.2,.42*s],[-1.6,-.05,5*s],[-3.4,-.12,2.95*s],'#b6aa96',s);
    triangle([-3,-.18,0],[1.2,.85,0],[1.5,-.10,.55*s],'#453e32');
    triangle([1.4,.4,0],[3.7,1.2,1.5*s],[3.3,1.15,1.6*s],'#574939');
  }
  const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('wingSide',new T.Int8BufferAttribute(wing,1));
  const capacity=8,folds=new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('foldAngle',folds);g.computeVertexNormals();
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wingSide,foldAngle;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat flap=foldAngle*wingSide;mat2 flutter=mat2(cos(flap),-sin(flap),sin(flap),cos(flap));objectNormal.yz=flutter*objectNormal.yz;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.yz=flutter*vec2(position.y,position.z-wingSide*.48)+vec2(0.,wingSide*.48);');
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
