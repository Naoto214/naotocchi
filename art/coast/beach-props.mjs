// Independent batches for the little things that disappear when picked up.
export function lifeLayout(world,M){
  const dry=(z,inset)=>({x:M.shoreX(world,z)+inset,z});
  const study=world.harbour.artStudy,stall=study.marketStall;
  const transform=(across,depth)=>({x:stall.x+across*Math.cos(stall.yaw)+depth*Math.sin(stall.yaw),
    z:stall.z+across*Math.sin(stall.yaw)-depth*Math.cos(stall.yaw)});
  return {camp:dry(4250,120),seller:transform(stall.seller.across,stall.seller.depth),pier:study.fishing,
    market:study.counterFront,beach:[
      {id:'bottle',spot:'strand-glass',...dry(4520,44)},
      {id:'spool',spot:'strand-twine',...dry(4890,75)},
      {id:'bottle',spot:'strand-green',...dry(6050,24)},
      {id:'spool',spot:'strand-cord',...dry(3250,52)}],
    shells:[dry(4360,37),dry(4560,12),dry(4770,-7)]};
}
export function addBeachProps(T,scene,terr,keep,layout){
  const material=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  const shape={box:new T.BoxGeometry(1,1,1),stone:new T.IcosahedronGeometry(1,1),cyl:new T.CylinderGeometry(1,1,1,14),ring:new T.TorusGeometry(1,.11,5,24),cone:new T.ConeGeometry(1,1,9),orb:new T.SphereGeometry(1,12,8)};
  const cube=new T.Object3D(),p=new T.Vector3(),n=new T.Vector3(),color=new T.Color(),normal=new T.Matrix3();
  let positions=[],normals=[],colors=[];
  function part(form,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const g=shape[form],pi=g.attributes.position,ni=g.attributes.normal;
    cube.position.set(x,y,z);cube.scale.set(w,h,d);cube.rotation.set(rx,ry,rz);cube.updateMatrix();
    color.set(tint);normal.getNormalMatrix(cube.matrix);
    for(let i=0,len=g.index?.count||pi.count;i<len;i++){
      const k=g.index?g.index.getX(i):i;
      p.fromBufferAttribute(pi,k).applyMatrix4(cube.matrix);n.fromBufferAttribute(ni,k).applyNormalMatrix(normal);
      positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);
    }
  }
  function batch(origin,name,mat=material){
    const g=keep(new T.BufferGeometry());
    for(const [key,values] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(values,3));
    positions=[];normals=[];colors=[];
    const m=new T.Mesh(g,mat);m.name=name;m.position.set(origin.x,terr.surfaceY(origin.x,origin.z),-origin.z);
    m.receiveShadow=true;scene.add(m);return m;
  }
  const debris=layout.beach.map((point,i)=>{
    if(point.id==='bottle'){
      const a=1.24;
      part('cyl','#528d76',-3,5,0,5,15,5,0,0,a);part('orb','#74a891',-10,7,0,3.5,5,4,0,0,a);
      part('cyl','#59967e',-15,9,0,2.1,8,2.1,0,0,a);part('cyl','#c3d5a5',-18,10.5,0,2.8,2,2.8,0,0,a);
      part('cyl','#e1cba0',-1,5,0,5.1,6,5.1,0,0,a);
    }else{
      part('cyl','#a89a68',0,5,0,5.3,12,5.3,0,0,1.4);
      for(const j of [-5,6])part('cyl','#9c7150',j,5-j*.11,0,7.4,2,7.4,0,0,1.4);
      for(let k=0;k<5;k++)part('ring','#597e79',k*1.7-3.4,5,0,5.4,5.4,5.4,0,1.5,0);
      part('ring','#5c7873',10,1,4,7.5,3.4,3.5,Math.PI/2);
    }
    const mesh=batch(point,'beach:tideline-'+point.spot);mesh.rotation.y=i*.87+.51;
    return {...point,mesh};
  });
  const camp=layout.camp;
  for(let i=0;i<13;i++){
    const a=i*2*Math.PI/13,r=35+2*Math.sin(4*i);
    part('stone',i%3===0?'#746a59':i%3===1?'#81745e':'#655e51',Math.cos(a)*r,4,Math.sin(a)*r,9,5+i%3,8,.12*i,.7*i);
  }
  part('cyl','#53463a',0,1,0,33,2,32);
  for(let i=0;i<5;i++)part('cyl',i%2?'#644431':'#80513a',Math.cos(i*2)*9,7+i*.75,Math.sin(i)*7,4.6,49,4.6,Math.PI/2,i*.8,i*.64);
  // Folding grate stands above the fire, with room on the water side to cook.
  for(const x of [-20,20])for(const z of [-16,16])part('cyl','#514e44',x,17,z,1.2,33,1.2);
  for(const x of [-20,20])part('box','#615c4d',x,32,0,1.5,1.9,37);
  for(let z=-17;z<18;z+=5)part('box','#615c4d',0,32,z,42,1.5,1.5);
  batch(camp,'beach:fire-ring');
  for(let i=0;i<6;i++){
    const a=i*2.4;part('orb',i%2?'#ffbb4c':'#ee6a34',Math.cos(a)*9,12+i,Math.sin(a)*8,4+i%3,9+i,4,0,0,.14*Math.sin(i));
    part('cone','#ffd478',Math.cos(a)*8,14+i*1.2,Math.sin(a)*8,2.6,13+i,3.6,0,0,.14);
  }
  const flame=batch(camp,'beach:flame',keep(new T.MeshBasicMaterial({vertexColors:true})));
  const smokeGeo=keep(new T.IcosahedronGeometry(1,0)),smoke=new T.InstancedMesh(smokeGeo,keep(new T.MeshBasicMaterial({color:'#b3a99b',transparent:true,opacity:.16,depthWrite:false})),5);
  smoke.name='beach:wood-smoke';smoke.position.copy(flame.position);smoke.boundingSphere=new T.Sphere(new T.Vector3(3,49,0),90);scene.add(keep(smoke));
  const glow=new T.Mesh(keep(new T.CircleGeometry(1,32)),keep(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{level:{value:.22}},vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float level;void main(){gl_FragColor=vec4(.95,.35,.09,level*pow(max(0.,1.-2.*length(v)),2.));}'})));
  glow.position.copy(flame.position);glow.position.y+=2.5;glow.rotation.x=-Math.PI/2;glow.scale.setScalar(70);scene.add(glow);
  const flash=glow.material.uniforms.level;
  const tmp=new T.Object3D(),campGround=flame.position.y;
  for(const geo of Object.values(shape))geo.dispose();
  function update(t,player,env,air){
    const nearby=Math.hypot(player.x-camp.x,player.z-camp.z)<670;
    const rain=env.weather==='rain'||env.weather==='snow';
    flame.visible=glow.visible=nearby&&!rain;smoke.visible=nearby;
    if(!nearby)return;
    const wind=Math.min(2,air?.wind||0);
    flame.scale.y=.91+.13*Math.sin(t*7.4)+.07*Math.cos(t*11.8);flame.rotation.z=.04*wind;
    flame.position.y=campGround;flash.value=(env.time==='night'?.8:.34)*flame.scale.y;
    for(let i=0;i<5;i++){
      const f=(t*(rain?.17:.28)+i*.2)%1;
      tmp.position.set((8+13*wind)*f*f+Math.sin(i*4+t*.87)*f*3,20+f*51,Math.cos(i*1.9+t)*4*f);
      tmp.scale.setScalar((rain?3:1.7)+f*4.3);tmp.rotation.y=t*.5+i;tmp.updateMatrix();smoke.setMatrixAt(i,tmp.matrix);
    }
    smoke.instanceMatrix.needsUpdate=true;
  }
  return {debris,update};
}
