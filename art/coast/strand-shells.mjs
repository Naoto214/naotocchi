// One draw per species along a stretch of coast. Each visible shell is also a
// pickup; hiding one instance leaves the others on the same wrack line intact.
const kinds=['sakura','takara','hotate'];

export function strandFinds(world,M,original){
  const entries=original.map((p,i)=>({...p,id:kinds[i],spot:'strand-shell-'+i}));
  // Thin pink valves gather at the high-water line. Cowries sit on firm sand
  // by the rocks. The low, broad scallops settle just inside the swash.
  const beaches=[
    [640,0,68],[1030,2,9],[1745,1,39],[2200,0,55],[2740,2,16],
    [3380,1,28],[3740,0,71],[4070,0,47],[4350,2,18],[4820,1,40],
    [5300,0,60],[5830,2,14],[6250,1,41],[6900,0,68],[7370,1,30]
  ];
  for(const [z,kind,inset] of beaches){
    for(let i=0;i<3;i++){
      const at=z+[0,29,68][i],bank=M.shoreX(world,at);
      for(const d of [0,21,44,72]){
        const x=bank+inset+[0,17,-7][i]+d;
        if(M.harbourDeckY(M.pierAtZ(world.harbour,at),x,at)!=null || M.collidesAt(world,x,at,10))continue;
        entries.push({x,z:at,id:kinds[kind],spot:'strand-shell-'+z+'-'+i});break;
      }
    }
  }
  return entries;
}

function shellGeometry(T,id){
  const pos=[],cols=[],index=[],tint=new T.Color();
  const vertex=(x,y,z,color,shade=1)=>{
    pos.push(x,y,z);tint.set(color).multiplyScalar(shade);cols.push(tint.r,tint.g,tint.b);
  };
  function surface(rows,cols,fn){
    const first=pos.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      fn(j/rows,i/cols);
      if(i && j){const k=first+j*(cols+1)+i;index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);}
    }
  }
  if(id==='takara'){
    // A polished olive shell with a visible toothed slit and amber mottling.
    surface(12,48,(u,v)=>{
      const a=(u-.5)*Math.PI,b=v*Math.PI*2,j=Math.cos(a),slit=Math.cos(b);
      const pigment=slit>.957?'#654333':slit>.83?'#ead5a1':
        Math.sin(9*a+Math.sin(4*b))*Math.sin(12*b+a)>.43?'#9e653e':'#e0b681';
      const tooth=slit>.90?1-.17*(.5+.5*Math.cos(a*43)):1;
      vertex(18*Math.sin(a),6+j*(slit*7*tooth),10*j*Math.sin(b),pigment);
    });
  }else if(id==='hotate'){
    surface(10,48,(r,u)=>{
      const a=(u-.5)*2.38,flute=.5+.5*Math.cos(u*24*Math.PI),edge=r*(1+.042*flute*r);
      vertex(18*edge*Math.sin(a),1.1+5*Math.sin(2.8*r)+2*flute*r,
        -9+24*edge*Math.cos(a),flute>.45?'#ead1a1':'#b68253',.91+.09*r);
    });
    // The inner valve starts at the same fluted lip and cups towards the hinge.
    surface(4,48,(v,u)=>{
      const r=1-v, a=(u-.5)*2.38, flute=.5+.5*Math.cos(u*24*Math.PI);
      const edge=r*(1+.042*flute*r), mass=(1-r)*1.3;
      vertex(18*edge*Math.sin(a),1.1+5*Math.sin(2.8*r)+2*flute*r*r-mass,
        -9+24*edge*Math.cos(a),r>.97?'#e9ceb0':r<.27?'#dcbaa3':'#f2e3cc',.93+.06*flute);
    });
    for(const s of [-1,1]){
      const k=pos.length/3;
      vertex(0,1.6,-10,'#ac7857');vertex(s*9,1,-12,'#d8aa7a');vertex(s*8,2,-5,'#e3c39a');index.push(k,k+1,k+2);
    }
  }else{
    surface(14,36,(r,u)=>{
      const a=u*Math.PI*2,growth=Math.cos(r*10*Math.PI),v=Math.sin(a),x=Math.cos(a);
      vertex(15.7*r*x,1+5.4*(1-r*r)+.48*growth*r,10.3*r*v*(1-.23*x)+2*r*x,
        r>.91?'#f3e1cd':growth>.2?'#df9e9c':'#eab8b0');
    });
    surface(4,36,(v,u)=>{
      const r=1-v, a=u*Math.PI*2, x=Math.cos(a), wave=Math.sin(a);
      vertex(15.7*r*x,1+4.1*(1-r*r)+.48*Math.cos(r*10*Math.PI)*r,
        10.3*r*wave*(1-.23*x)+2*r*x,r<.34?'#dcc5b9':r>.90?'#e9c3be':'#f2ddd6');
    });
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Shared by shell valves and the bottles, cans and spools on the wrack line.
export function sandNormalAt(terr,x,z,out){
  const dx=(terr.surfaceY(x+5,z)-terr.surfaceY(x-5,z))*.1;
  const dz=(terr.surfaceY(x,z+5)-terr.surfaceY(x,z-5))*.1;
  return out.set(-dx,1,dz).normalize();
}
export function sandSupportY(terr,x,z,pose,geometry,sandNormal,support){
  // A seam between two sand slopes can sit higher than the tangent at
  // the centre. Sample the turned object's footprint on the real beach.
  const points=geometry.getAttribute('position');
  const contacts=new Map();
  for(let j=0;j<points.count;j++){
    support.fromBufferAttribute(points,j).applyQuaternion(pose.quaternion).multiply(pose.scale);
    // Only the underside of each small patch can touch the ground.
    const column=Math.floor(support.x/4)+32*Math.floor(support.z/4);
    const depth=support.dot(sandNormal),prior=contacts.get(column);
    if(!prior || depth<prior.depth)contacts.set(column,{x:support.x,y:support.y,z:support.z,depth});
  }
  let restingY=-Infinity;
  for(const v of contacts.values()){
    restingY=Math.max(restingY,terr.surfaceY(x+v.x,z-v.z)-v.y);
  }
  return restingY;
}

export function addStrandShells(T,scene,terr,keep,entries,packShoreFinds){
  const pickups=[],mat=keep(new T.MeshStandardMaterial({roughness:.42,vertexColors:true,side:T.DoubleSide}));
  const hidden=new T.Matrix4().makeScale(0,0,0),pose=new T.Object3D();
  const up=new T.Vector3(0,1,0),sandNormal=new T.Vector3(),turn=new T.Quaternion(),roll=new T.Quaternion();
  const across=new T.Vector3(1,0,0), support=new T.Vector3();
  for(const id of kinds){
    const geometry=keep(shellGeometry(T,id));
    const group=entries.filter(p=>p.id===id);
    if(!group.length)continue;
    const mesh=new T.InstancedMesh(geometry,mat,group.length);
    mesh.name='beach:strand-'+id;mesh.receiveShadow=true;scene.add(keep(mesh));
    group.forEach((p,i)=>{
      sandNormalAt(terr,p.x,p.z,sandNormal);
      pose.quaternion.setFromUnitVectors(up,sandNormal);
      turn.setFromAxisAngle(up,i*1.61+.32);
      const insideUp=(i+Math.floor(p.z/400))%3===1;
      roll.setFromAxisAngle(across,(insideUp?Math.PI:0)+.12*Math.sin(p.z*.07));
      pose.quaternion.multiply(turn).multiply(roll);
      const size=1.01+.18*Math.sin(p.z*.08);
      pose.scale.setScalar(size);
      const restingY=sandSupportY(terr,p.x,p.z,pose,geometry,sandNormal,support);
      pose.position.set(p.x,restingY-.3,-p.z);pose.updateMatrix();
      const visibleMatrix=pose.matrix.clone();mesh.setMatrixAt(i,visibleMatrix);
      let visible=true;
      const handle={get visible(){return visible;},set visible(on){
        if(on===visible)return;visible=on;mesh.setMatrixAt(i,on?visibleMatrix:hidden);mesh.instanceMatrix.needsUpdate=true;
      }};
      pickups.push({...p,mesh:handle});
    });
    mesh.computeBoundingSphere();mesh.instanceMatrix.needsUpdate=true;
    packShoreFinds?.(mesh);
  }
  return pickups;
}
