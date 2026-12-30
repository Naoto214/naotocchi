// Japanese tits forage in the open leaf litter and settle on the actual low
// forks of the bordering trees. The two walks have no inventory or save effects.
function titGeometry(T){
  const xyz=[],colors=[],wingUp=[],wingDown=[],tint=new T.Color();
  function tri(a,b,c,paint,wing=0){
    tint.set(paint);
    for(const p of [a,b,c]){
      xyz.push(...p);
      colors.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255));
      const spread=wing*Math.max(0,1.8-p[0])*.90,reach=Math.abs(spread);
      wingUp.push(p[0]+reach*.64,p[1]+reach*.98,p[2]+spread*1.07);
      wingDown.push(p[0]+reach*.7,p[1]-reach*.63,p[2]+spread*1.51);
    }
  }
  function body(rows,paint){
    const n=10,pt=(r,k)=>[r[0],r[1]+r[2]*Math.cos(k*2*Math.PI/n),r[3]*Math.sin(k*2*Math.PI/n)];
    for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
      const a=pt(rows[i-1],j),b=pt(rows[i],j),c=pt(rows[i],j+1),d=pt(rows[i-1],j+1),color=paint(i,Math.cos((j+.5)*2*Math.PI/n));
      tri(a,b,c,color);tri(a,c,d,color);
    }
  }
  body([[-6.5,5.6,.45,.45],[-3.6,6,2.2,2.45],[-.1,6.4,3.05,3.05],[2.6,6.7,2.8,2.6],[4.3,7.2,1.55,1.5],[4.7,7.1,.3,.45]],
    (i,y)=>y>.35?'#8a9b6d':y<-.85 && i>=3?'#424948':y<.18?'#ded7a6':'#b4b48a');
  body([[.6,8.8,.4,.6],[1.5,9.6,2.15,2],[3.3,9.8,2.62,2.65],[4.75,9.6,2.19,2.24],[5.55,9.2,1.18,1.45],[5.9,9,.18,.48]],
    (i,y)=>y>.22||y<-.73||i===5?'#263335':'#f4ebc8');
  body([[5.35,9.1,.67,.84],[6.8,9,.36,.43],[7.68,8.87,.04,.04]],()=> '#343c3a');
  for(const side of [-1,1]){
    const z=y=>y*side;
    tri([-2,6.5,z(.8)],[-11.7,6.03,z(1.05)],[-11.1,6.26,z(1.95)],'#626c6b');
    tri([-2,6.5,z(.8)],[-11.1,6.26,z(1.95)],[-4.1,6,z(2.1)],'#7f908e');
    const arm=[1.75,8.14,z(1.8)],wrist=[-1.9,7.1,z(3.2)],back=[-2.1,8.57,z(2)],bar=[-4.1,7.38,z(2.65)],tip=[-7.55,5.77,z(2.4)];
    tri(arm,wrist,back,'#929f92',side);tri(wrist,bar,back,'#eee5ca',side);tri(back,bar,tip,'#718589',side);tri(wrist,tip,bar,'#4e676a',side);
    tri([.55,4.20,z(1.14)],[.10,.55,z(1.35)],[-.34,.56,z(1.35)],'#916f53');
    tri([.1,.65,z(1.35)],[1.78,.27,z(1.67)],[-.55,.17,z(1.29)],'#916f53');
    tri([3.55,10.14,z(2.61)],[4.21,10.06,z(2.49)],[3.85,10.74,z(2.51)],'#191f20');
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
  g.morphAttributes.position=[new T.Float32BufferAttribute(wingUp,3),new T.Float32BufferAttribute(wingDown,3)];
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function addWoodlandBirds(T,scene,keep,trees,grove,terrain,collides){
  if(!grove||trees.length<2)return;
  const side=p=>Math.atan2(p.x-grove.x,p.z-grove.z);
  const ordered=trees.slice().sort((a,b)=>a.distance-b.distance);
  const first=ordered[0],other=ordered.find(p=>Math.cos(side(p)-side(first))<-.25);
  if(!other)return;
  const group=new T.Group();group.name='grove:tits';scene.add(group);
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),geo=keep(titGeometry(T));
  const members=[first,other].map((tree,i)=>{
    // Pick the natural fork facing the clearing; a settled bird rests on wood in winter too.
    const distance=p=>Math.hypot(p.x-grove.x,p.z+grove.z);
    const perch=tree.forks.reduce((a,b)=>distance(a)<distance(b)?a:b).clone();
    const ground=[];
    for(let j=0;j<5;j++){
      const t=.25+j*.075,angle=side(tree);
      const x=grove.x+(tree.x-grove.x)*t+Math.cos(angle)*(j%2?17:-16);
      const z=grove.z+(tree.z-grove.z)*t-Math.sin(angle)*(j%2?17:-16);
      if(!collides?.(x,z,4))ground.push(new T.Vector3(x,terrain.surfaceY(x,z)+.45,-z));
    }
    if(!ground.length)return null;
    const mesh=new T.Mesh(geo,mat);mesh.scale.setScalar(i?.94:1.07);mesh.name='grove:shijukara';
    mesh.position.copy(ground[0]);group.add(mesh);
    return {mesh,perch,ground,perched:false,origin:new T.Vector3(),target:new T.Vector3(),
      moving:false,flight:false,index:0,next:0,avoidUntil:0,phase:i*1.71,start:0,duration:0};
  }).filter(Boolean);
  function move(b,to,perched,t,flight){
    b.origin.copy(b.mesh.position);b.target.copy(to);b.start=t;b.moving=true;b.flight=flight;b.perched=perched;
    b.duration=Math.max(flight?.8:.36,b.origin.distanceTo(to)/(flight?110:38));
    b.mesh.rotation.y=Math.atan2(b.origin.z-to.z,to.x-b.origin.x);
  }
  return (player,env,air,t)=>{
    group.visible=Math.hypot(player.x-grove.x,player.z-grove.z)<850;
    if(!group.visible)return;
    const roost=env.time==='night'||env.time==='evening'||env.weather==='rain'||env.weather==='storm'||env.weather==='snow'||(air?.rain||0)>.38;
    for(const b of members){
      const m=b.mesh,pos=m.position,d=Math.hypot(player.x-pos.x,player.z+pos.z);
      if(d<58&&!b.perched)b.avoidUntil=t+9;
      const shelter=roost||t<b.avoidUntil;
      if(shelter&&!b.perched)move(b,b.perch,true,t,true);
      if(!b.moving && t>=b.next && !shelter){
        b.index=(b.index+1)%b.ground.length;
        move(b,b.ground[b.index],false,t,b.perched);
      }
      if(b.moving){
        const u=Math.min(1,Math.max(0,(t-b.start)/b.duration)),arc=Math.sin(Math.PI*u);
        pos.lerpVectors(b.origin,b.target,u);
        pos.y+=arc*(b.flight?24:3.3);
        const beat=(1+Math.sin(t*32+b.phase))*.5;
        m.morphTargetInfluences[0]=b.flight?arc*beat:0;
        m.morphTargetInfluences[1]=b.flight?arc*(1-beat):0;
        m.rotation.z=arc*(b.flight?.09:.12);
        m.userData.mode=b.flight?'飛翔':'跳ね歩き';
        if(u>=1){b.moving=false;b.next=t+(b.perched?2.9:2.35)+b.phase;}
      }else{
        const beat=Math.sin(t*4.3+b.phase);
        m.rotation.z=b.perched?.045*Math.sin(t*1.2+b.phase):-.41*Math.max(0,beat)**3;
        m.userData.mode=b.perched?'枝で休む':'落ち葉で採餌';
      }
    }
  };
}
