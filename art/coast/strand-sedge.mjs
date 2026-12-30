// Small stands of coastal sedge advance along the dry sand by runners.
// Their heads turn straw-coloured after summer; the base remains rooted.
export function sedgeBanks(world,M,terr){
  const centres=[], side=world.terrain.side;
  const paths=[...(world.segments||[]),...(world.harbour.artStudy.quayRoad||[])];
  const plots=[[3370,125],[3670,95],[3990,92],[4300,142],[4480,85],
    [4820,120],[5480,184],[5610,184],[5830,215],[6100,158],[6250,233],[6600,286],[6950,176],[7350,171]];
  function clear(x,z){
    for(const {a,b,half=55} of paths){
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<half+24)return false;
    }
    if(world.harbour.facilities.some(f=>Math.abs(x-f.x)<f.width/2+28 && Math.abs(z-f.z)<f.depth/2+28))return false;
    if(world.harbour.piers.some(p=>Math.abs(z-p.z)<p.halfWidth+30 && x<p.land+35))return false;
    const stall=world.harbour.artStudy.marketStall;
    if(stall){
      const dx=x-stall.x,dz=stall.z-z,c=Math.cos(stall.yaw),s=Math.sin(stall.yaw);
      if(Math.abs(dx*c-dz*s)<216 && Math.abs(dx*s+dz*c)<150)return false;
    }
    return true;
  }
  for(const [k,[station,inland]] of plots.entries()){
    for(let i=0;i<10;i++){
      const z=station+(i-4.5)*19+9*Math.sin(k+i*1.8),bend=Math.sin(i*.65+k)*21;
      const x=M.shoreX(world,z)-side*(inland+bend+13*Math.cos(k*.4+i*2.3));
      if(!clear(x,z))continue;
      const y=terr.surfaceY(x,z);
      if(y<3 || y>95)continue;
      centres.push({x,y,z,turn:2.40*i+.67*k,scale:.59+.38*Math.sin(1.3+k+i*1.1)**2});
    }
  }
  return centres;
}

export function addStrandSedge(T,scene,world,M,terr,keep){
  const banks=sedgeBanks(world,M,terr);
  if(!banks.length)return ()=>{};
  const points=[],tints=[],flex=[], part=[],ink=new T.Color();
  function tri(a,b,c,shade,seed=0){
    ink.set(shade);
    for(const p of [a,b,c]){
      points.push(...p);const light=.70+.30*Math.min(1,p[1]*4.2);
      tints.push(Math.round(255*ink.r*light),Math.round(255*ink.g*light),Math.round(255*ink.b*light));
      flex.push(Math.round(255*Math.min(1,p[1]*3.9)**1.55));part.push(seed);
    }
  }
  for(let i=0;i<15;i++){
    const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),height=.15+.084*Math.sin(i*1.41+.6)**2;
    const root=.014+.022*Math.cos(i*1.7)**2,spread=.11+.075*Math.sin(i*.92)**2;
    const point=(d,y,w)=>[dx*d-dz*w,y,dz*d+dx*w];
    const l=point(root,0,-.009),r=point(root,0,.009),base=point(root+.01,.012,0);
    const m=point(root+.29*spread,height,0),lm=point(root+.31*spread,height-.009,-.010);
    const rm=point(root+.31*spread,height-.009,.010),tip=point(root+spread,.66*height,0);
    const side=i%3?'#819668':'#b9b27a';
    tri(l,base,lm,side);tri(base,m,lm,side);tri(lm,m,tip,side);
    tri(base,r,rm,'#728a6d');tri(base,rm,m,'#728a6d');tri(m,rm,tip,'#92a079');
  }
  for(let j=0;j<3;j++){
    const az=j*2.31+.31,dx=Math.cos(az),dz=Math.sin(az),height=.27+j*.019;
    const axis=(h,w,n)=>[dx*(.035+h*.19)+w*Math.cos(n),h,dz*(.035+h*.19)+w*Math.sin(n)];
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,b=(i+1)*Math.PI/2;
      tri(axis(0,.004,a),axis(height,.0035,a),axis(height,.0035,b),'#b0a365',1);
      tri(axis(0,.004,a),axis(height,.0035,b),axis(0,.004,b),'#a3a472',1);
    }
    // Overlapping glumes meet around the spike; the profile stays legible
    // from both sides and when the wind bends it across the other culms.
    for(let i=0;i<9;i++){
      const a=i*2.4,base=height-.017+i*.005;
      const left=axis(base,.011,a-.72),right=axis(base,.011,a+.72);
      const ridge=axis(base+.017,.020,a),tip=axis(base+.035,.013,a);
      tri(left,ridge,tip,'#bea366',1);tri(ridge,right,tip,'#887844',1);
    }
  }
  const geo=keep(new T.BufferGeometry());
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Uint8BufferAttribute(tints,3,true));
  geo.setAttribute('sedgeFlex',new T.Uint8BufferAttribute(flex,1,true));
  geo.setAttribute('ear',new T.Uint8BufferAttribute(part,1));
  geo.computeVertexNormals();
  const normals=Int16Array.from(geo.attributes.normal.array,v=>Math.round(v*32767));
  geo.setAttribute('normal',new T.Int16BufferAttribute(normals,3,true));
  const wind={value:new T.Vector2()},viewer={value:new T.Vector2()},clock={value:0},dry={value:0};
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mat.customProgramCacheKey=()=>'coastal-sedge-1';
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{sedgeWind:wind,sedgeEye:viewer,sedgeTime:clock,sedgeDry:dry});
    s.vertexShader='attribute float sedgeFlex,ear; uniform vec2 sedgeWind,sedgeEye; uniform float sedgeTime,sedgeDry;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 centre=instanceMatrix[3].xz;
        float phase=sedgeTime*1.38+dot(centre,vec2(.012,.008));
        vec2 breeze=vec2(dot(normalize(instanceMatrix[0].xz),sedgeWind),dot(normalize(instanceMatrix[2].xz),sedgeWind));
        transformed.xz+=sedgeFlex*(.66*sin(phase)+.24*sin(phase*1.89+.4)+.4)*breeze*.035;
        transformed*=1.-smoothstep(1100.,1550.,distance(centre,sedgeEye));
      `).replace('#include <color_vertex>',`#include <color_vertex>
        vColor=mix(vColor,vec3(.39,.26,.11)*(.72+.42*sedgeFlex),sedgeDry*(.70-.52*ear));
      `);
  };
  const mesh=new T.InstancedMesh(geo,mat,banks.length),pose=new T.Object3D();
  for(const [i,plant] of banks.entries()){
    pose.position.set(plant.x,plant.y-.6,-plant.z);
    pose.rotation.y=plant.turn;pose.scale.setScalar(M.ACTOR_SIZE*plant.scale);
    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
  }
  mesh.name='foreshore:salt-grass';mesh.computeBoundingSphere();mesh.boundingSphere.radius+=16;
  mesh.receiveShadow=true;scene.add(mesh);
  // The fine ears are under one pixel beyond the last band. Keep nearby
  // roots in one draw and skip remote vertices entirely after the fade.
  const original=mesh.instanceMatrix.array.slice();
  const last=new T.Vector2(Infinity,Infinity);
  return (air,seconds,env,player)=>{
    if(player){
      viewer.value.set(player.x,-player.z);
      if(last.distanceToSquared(viewer.value)>64*64){
        last.copy(viewer.value);let count=0;
        for(let i=0;i<banks.length;i++){
          if((banks[i].x-player.x)**2+(banks[i].z-player.z)**2>1640*1640)continue;
          mesh.instanceMatrix.array.set(original.subarray(16*i,16*i+16),16*count++);
        }
        mesh.count=count;mesh.visible=count>0;
        mesh.instanceMatrix.clearUpdateRanges();
        if(count){mesh.instanceMatrix.addUpdateRange(0,16*count);mesh.instanceMatrix.needsUpdate=true;}
      }
    }
    clock.value=seconds;wind.value.set((air?.x??0)*(air?.wind??0),-(air?.z??0)*(air?.wind??0));
    dry.value=env?.season==='winter'?.90:env?.season==='autumn'?.65:env?.season==='summer'?.15:0;
  };
}
