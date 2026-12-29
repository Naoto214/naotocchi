// The ring, the split-log seats, the two neighbours and the cooking supports
// are all addressed in the same coordinate system as the walkable beach.
export function buildBeachHearth(T,scene,terr,keep,camp,part,batch){
  const ground=terr.surfaceY(camp.x,camp.z),step=new T.Vector3(),up=new T.Vector3(0,1,0);
  const q=new T.Quaternion(),euler=new T.Euler();
  function twig(start,end,radius,wood){
    step.set(end[0]-start[0],end[1]-start[1],end[2]-start[2]);
    const len=step.length();q.setFromUnitVectors(up,step.normalize());euler.setFromQuaternion(q);
    part('cyl',wood,(start[0]+end[0])*.5,(start[1]+end[1])*.5,(start[2]+end[2])*.5,
      radius,len,radius,euler.x,euler.y,euler.z);
  }
  // A low bed of coals, partly charred split logs and a windward ring.
  part('cyl','#5a4b40',0,2,0,54,4,51);
  for(let i=0;i<22;i++){
    const a=i*2*Math.PI/22,rr=54+2*Math.sin(i*3.4);
    const x=Math.cos(a)*rr,z=Math.sin(a)*rr,base=terr.surfaceY(camp.x+x,camp.z-z)-ground;
    part('stone',['#847863','#a19379','#656a61','#85725f'][i%4],x,base+4,z,11,9+i%4,10,.11*i,a);
    if(i%3===0)part('orb','#d07547',x*.64,7,z*.64,4.2,1.2,2.6);
  }
  for(let i=0;i<7;i++){
    const a=i*.89,ax=39*Math.cos(a),az=39*Math.sin(a);
    twig([ax,4,az],[-ax*.22,15+(i%3)*4,-az*.22],8-i%3,['#5f4635','#75543c','#423730'][i%3]);
    twig([ax*.35,10,az*.35],[ax*.10,12,az*.10],7-i%3,'#9b583c');
  }
  // Forked driftwood uprights carry the spit. The fish is threaded lengthwise.
  for(const x of [-46,46]){
    twig([x+1,2,-22],[x,54,-17],3.2,'#80684a');
    twig([x,42,-17],[x+4,54,-23],2.2,'#9e8058');
  }
  const spitY=51,spitZ=-19;
  twig([-60,spitY,spitZ],[60,spitY,spitZ],1.9,'#caab72');
  twig([48,spitY,spitZ],[59,spitY+4,spitZ-5],1.4,'#c09a63');
  const base=batch(camp,'beach:fire-ring');base.castShadow=true;
  const seats=camp.seats.map((s,i)=>{
    const level=terr.surfaceY(s.x,s.z),angle=Math.atan2(camp.x-s.x,s.z-camp.z);
    for(const x of [-11,11])for(const z of [-8,8])twig([x*1.1,0,z*1.25],[x,14,z],3.1,'#745942');
    for(const z of [-6,6])part('box',i%2?'#9c8059':'#aa8658',0,15,z,38,5.6,11.3);
    part('box','#705b43',0,10.7,0,30,4,4);
    const seat=batch(s,'beach:split-log-seat-'+i);seat.rotation.y=angle;seat.castShadow=true;
    return {...s,y:level+18,angle};
  });

  // Travelling companions have their own places. Woven mats sit on the sand
  // clear of the occupied seats, the public path and the skewers.
  const mats=[[-99,-47],[13,111]].map(([dx,dz],i)=>{
    const x=camp.x+dx,z=camp.z+dz,level=terr.surfaceY(x,z);
    const angle=Math.atan2(camp.x-x,z-camp.z);
    part('box',i?'#c29d74':'#bca378',0,1,0,47,1.7,54);
    for(const k of [-21,-17,17,21])part('box',i?'#8e6354':'#677d71',0,2.1,k,47,.65,1.8);
    for(let k=-20;k<=20;k+=4)for(const side of [-1,1])part('box','#b9a17b',k,1.4,side*28,1.2,1,3.8);
    const rug=batch({x,z},'beach:companion-mat-'+i);rug.rotation.y=angle;
    return {x,z,y:level+2.4,angle};
  });
  function makeNeighbour(s,i){
    const shirt=i?'#9e6049':'#4f797c',skin=i?'#c58f62':'#e3b18a';
    const dark=i?'#564435':'#433d35',cloth=i?'#5b635e':'#465966';
    for(const side of [-1,1]){
      twig([side*6.8,24,0],[side*10,24,11],5.3,cloth);
      twig([side*10,24,11],[side*10,5,13],4.5,cloth);
      part('orb','#654d3c',side*10,3.1,14.8,5.2,3.5,8.3);
    }
    part('orb',shirt,0,39,0,14,20,9,.08);
    part('orb',i?'#c3996e':'#955b41',0,51.5,1.6,10.1,4.8,8);
    part('orb',skin,0,62,2,9.7,11.5,8.7,-.09);
    part('orb',dark,0,68.5,.3,9.9,7.1,8.8);
    if(!i){
      part('orb','#d3ae72',0,71.5,1.1,12.5,2.4,12.8,.05);
      part('orb','#a28659',0,74.2,.4,8.7,5,8.8);
    }else{
      part('orb','#68707a',0,69,1.8,10.7,7.4,9.1);
      part('orb','#84959a',0,68,7,10,2.1,6);
    }
    for(const side of [-1,1]){
      part('orb','#4a4238',side*3.8,63.1,9.5,1.05,.88,.66);
      twig([side*10,47,1],[side*15,35,3],4.1,shirt);
      twig([side*15,35,3],[side*(i?7:10),38,13],3.4,shirt);
      part('orb',skin,side*(i?7:10),38.7,14,3,3.5,3);
    }
    if(i){
      part('cyl','#676958',0,39,13.2,5.2,8.3,5.2);
      part('cyl','#584738',0,43.3,13.2,4.35,.7,4.35);
    }else{
      twig([-10,37,11],[4,49,49],1.16,'#c7a16e');
      part('orb','#bc925d',1,46.5,40,3.8,4,8,-.36,.34);
      part('cone','#9e754c',-1.6,44.5,31.8,3.5,8.5,3.4,1.29,.2);
    }
    const m=batch(s,'beach:hearth-neighbour-'+i);m.rotation.y=s.angle;m.castShadow=true;return m;
  }
  const people=seats.filter(s=>s.occupied).map(makeNeighbour);
  for(let i=0;i<12;i++){
    const a=i*2.41,r=8+i%5*4.6;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,h=28+i%5*6.6;
    part('orb',i%2?'#ffb33d':'#e9622c',x,15,z,9.3,h*.59,8.7);
    part('cone',i%3?'#ffb341':'#ffde76',x+2,15+h*.58,z,6.5,h,6,.2*Math.sin(i),0,-.12);
  }
  const flame=batch(camp,'beach:flame',keep(new T.MeshBasicMaterial({vertexColors:true})));
  const smoke=new T.InstancedMesh(keep(new T.IcosahedronGeometry(1,1)),keep(new T.MeshBasicMaterial({color:'#c4bcb0',transparent:true,opacity:.14,depthWrite:false})),8);
  smoke.name='beach:wood-smoke';smoke.position.copy(flame.position);smoke.boundingSphere=new T.Sphere(new T.Vector3(14,93,0),132);scene.add(keep(smoke));
  const glow=new T.Mesh(keep(new T.CircleGeometry(1,32)),keep(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{level:{value:.22}},vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float level;void main(){gl_FragColor=vec4(.97,.31,.07,level*pow(max(0.,1.-2.*length(v)),2.));}'})));
  glow.position.copy(flame.position);glow.position.y+=3;glow.rotation.x=-Math.PI/2;glow.scale.setScalar(118);scene.add(glow);
  const tmp=new T.Object3D(),updating=glow.material.uniforms.level;
  return {
    seats,mats,spit:{x:camp.x,y:ground+spitY,z:camp.z-spitZ},
    update(t,player,env,air){
      const near=Math.hypot(player.x-camp.x,player.z-camp.z)<920;
      const wet=env.weather==='rain'||env.weather==='snow',wind=Math.min(2,air?.wind||0);
      flame.visible=glow.visible=near&&!wet;smoke.visible=near&&!wet;
      people.forEach((m,i)=>{m.visible=!wet;if(near)m.rotation.y=seats[i+1].angle+.027*Math.sin(t*.7+i);});
      if(!near||wet)return;
      flame.scale.y=.90+.12*Math.sin(t*7.4)+.075*Math.cos(t*11.8);flame.rotation.z=.055*wind;
      updating.value=(env.time==='night'?.88:.37)*flame.scale.y;
      for(let i=0;i<8;i++){
        const f=(t*.23+i/8)%1;
        tmp.position.set((10+23*wind)*f*f+Math.sin(i*4+t*.87)*f*5,35+f*101,Math.cos(i*1.9+t)*7*f);
        tmp.scale.setScalar(2+f*7.5);tmp.rotation.y=t*.5+i;tmp.updateMatrix();smoke.setMatrixAt(i,tmp.matrix);
      }
      smoke.instanceMatrix.needsUpdate=true;
    }
  };
}

export function sitAtFire(T,player,camp,seats,field='coastFireSeat'){
  if(player[field])return;
  const open=seats.filter(s=>!s.occupied);
  open.sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z));
  const s=open[0],from={x:player.x,z:player.z},began=performance.now();
  let support,settled=false;
  player[field]={from,seat:s,
    pose(instance,groundY,reduced){
      const {holder,bones,locomotion}=instance;
      const blend=reduced?1:Math.min(1,(performance.now()-began)/430);
      const mix=blend*blend*(3-2*blend);
      const angle=(n,axis,delta)=>{if(bones[n])bones[n].rotation[axis]+=mix*delta;};
      if(locomotion==='quadWalk'){
        angle('body','x',-.25);angle('head','x',.18);
        angle('legBL','x',-1.24);angle('legBR','x',-1.18);
        angle('legFL','x',.19);angle('legFR','x',.22);angle('tail','y',.58);
      }else if(locomotion==='humanWalk'){
        angle('legL','x',-1.22);angle('legR','x',-1.18);angle('armL','x',-.5);angle('armR','x',-.51);
      }else{
        angle('body','x',-.14);angle('head','x',.13);angle('wingL','y',.19);angle('wingR','y',-.19);
      }
      holder.rotation.y+=Math.atan2(Math.sin(s.angle-holder.rotation.y),Math.cos(s.angle-holder.rotation.y))*mix;
      if(!settled){
        holder.position.y=0;holder.updateMatrixWorld(true);
        const box=new T.Box3().setFromObject(instance.root,blend>=1);
        settled=blend>=1;
        support=Number.isFinite(box.min.y)?box.min.y:0;
      }
      holder.position.set(from.x+(s.x-from.x)*mix,groundY+(s.y-support-groundY)*mix+Math.sin(mix*Math.PI)*4,-from.z-(s.z-from.z)*mix);
    }};
}

// Companions keep their simulation positions and relationship state. An
// arriving animal settles only after it has actually walked up to the circle.
export function campCompany(T,camp,mats){
  const seated=new Map();
  function release(actor){
    if(actor.coastFireSeat===seated.get(actor)?.pose)delete actor.coastFireSeat;
    seated.delete(actor);
  }
  function clear(){for(const a of seated.keys())release(a);}
  function update(player,party){
    if(!player.coastFireSeat){clear();return;}
    for(const a of seated.keys())if(!party.includes(a))release(a);
    for(const a of party){
      if(seated.has(a) || a.coastFireSeat || Math.hypot(a.x-camp.x,a.z-camp.z)>270)continue;
      const free=mats.filter(s=>![...seated.values()].some(v=>v.seat===s));
      if(!free.length)break;
      sitAtFire(T,a,camp,free);seated.set(a,{pose:a.coastFireSeat,seat:a.coastFireSeat.seat});
    }
  }
  return {update,clear};
}
