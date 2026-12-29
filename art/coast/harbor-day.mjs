// The fishing boat works in the inlet north of the old fishing jetty. The
// passenger berth and its crossing are farther south and use a different hull.
export function fishingRounds(T,pier){
  const x=pier.end+154,z=pier.z+pier.halfWidth+44;
  const points=[[0,0],[-320,22],[-880,152],[-1310,385],[-1500,610],
    [-1380,733],[-1010,677],[-627,426],[-70,324],[220,190],[200,95],[145,45],[85,12],[30,1]];
  const route=new T.CatmullRomCurve3(points.map(([dx,dz])=>new T.Vector3(x+dx,0,-z-dz)),true,'centripetal');
  const bearing=new T.Vector3();
  const state={position:new T.Vector3(),yaw:0,activity:'仕度',progress:0,delivery:0,speed:0};
  let phase,previous,along=0,atPier=0;
  function update(seconds,env,wind=0){
    const storm=env.weather==='storm'||env.weather==='snow'||wind>=5.5;
    const night=env.time==='night',dusk=env.time==='evening';
    const winter=env.season==='winter',rain=env.weather==='rain';
    const maySail=!storm&&!night&&!dusk;
    if(!phase){
      phase=storm||night?'berthed':env.time==='morning'?'rigging':dusk?'returning':'fishing';
      along=phase==='returning'?.83:phase==='fishing'?.36:0;
      previous=seconds;
    }
    // A changed clock or sudden squall sends an underway boat home along its
    // actual track. Time changes do not teleport the hull past the pier.
    const dt=Math.min(2,Math.max(0,seconds-previous));previous=seconds;
    if(along===0){
      atPier+=dt;
      if(phase==='landing'&&atPier>=14){phase='berthed';atPier=0;}
      if(phase==='berthed'&&maySail&&atPier>=(winter?11:7)){phase='rigging';atPier=0;}
      if(phase==='rigging'){
        if(!maySail){phase='berthed';atPier=0;}
        else if(atPier>=6){phase='outbound';along=.00001;atPier=0;}
      }
    }
    if(along>0){
      const hauling=along>=.30&&along<.62;
      const duration=!maySail?74:hauling?(winter?117:rain?108:155):winter?124:102;
      along+=dt/duration;
      phase=along<.30?'outbound':along<.62&&maySail?'fishing':'returning';
      if(along>=1){along=0;phase='landing';atPier=0;}
    }
    // Arc length keeps the same speed through the short berthing turns and
    // the long offshore reaches. Ease into and out of the last few lengths.
    const dockRamp=.07,edge=Math.min(along,1-along)/dockRamp;
    const eased=edge<1 ? dockRamp*edge*edge*(2-edge) : 0;
    const distance=edge>=1?along:along<.5?eased:1-eased;
    route.getPointAt(distance,state.position);
    route.getPointAt((distance+.0002)%1,bearing).sub(state.position);
    state.yaw=Math.atan2(bearing.x,bearing.z);
    state.progress=along;state.phase=phase;state.working=phase==='fishing';
    state.speed=along===0?0:phase==='fishing'?.42:1;
    state.delivery=phase==='landing'?Math.min(1,atPier/12):0;
    state.activity=phase==='landing'?'水揚げ':phase==='outbound'?'出港':phase==='fishing'?'漁場で網を上げる':
      phase==='returning'?'帰港':phase==='rigging'?'出港の仕度':storm?'しけ待ち':night?'夜の係留':'港で網を繕う';
    return state;
  }
  return {x,z,update};
}

function buildFishingBoat(T,group,batch){
  const boat=batch('fishing-boat-hull',group),under='#8d5f49',top='#346866',light='#c8c6a3';
  // Cross sections follow the sheer and the rising bow. The foredeck, open
  // afterwell and inner coaming remain visible when looking down from the quay.
  const frames=[[-113,15,27],[-94,28,23],[-63,34,22],[-18,36,21],[32,34,22],[73,25,29],[101,11,36],[118,0.9,40]];
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    for(const side of [-1,1]){
      const ring=([v,r,h])=>[[side*r*.16,-15,v],[side*r*.81,-6,v],[side*r,9,v],
        [side*r*1.01,h-4,v],[side*r,h,v],[side*(r-1.8),h-.4,v],[side*r*.84,9,v]];
      const left=ring(a),right=ring(b);
      ['#956e52',under,top,light,'#c4996e','#918570'].forEach((tone,k)=>boat.quad(left[k],right[k],right[k+1],left[k+1],tone));
      boat.rod(left[4],right[4],1.55,'#8a7351',6);
    }
    const [za,ra,ha]=a,[zb,rb,hb]=b;
    boat.quad([-ra*.87,9,za],[ra*.87,9,za],[rb*.87,9,zb],[-rb*.87,9,zb],'#907e62');
    if(i>=5)boat.quad([-ra*.94,ha-2,za],[ra*.94,ha-2,za],[rb*.94,hb-2,zb],[-rb*.94,hb-2,zb],'#b6a784');
  }
  boat.quad([-15,27,-113],[15,27,-113],[12,-6,-113],[-12,-6,-113],top);
  // A little glazed wheelhouse has a pitched rain cap and a central hinged light.
  boat.box(0,26,25,47,32,42,'#c9b793');boat.box(0,50,25,46,19,40,'#59797c');
  for(const side of [-1,1]){
    for(const v of [6,26,44])boat.box(side*23,51,v,3,24,2.2,light);
    boat.box(side*15,51,45,2.4,24,2.7,light);
  }
  boat.box(0,61,25,53,4,50,'#426c68');boat.box(0,63,25,49,1.8,47,'#919e87');
  boat.rod([-5,60,39],[-5,98,41],1.45,'#a77b53',6);
  boat.rod([-5,81,40],[-21,86,40],.85,'#947758',5);
  boat.tri([-5,97,41],[-5,91,41],[-17,94,39],'#bd6643');
  for(const side of [-1,1]){
    for(const v of [-72,-27]){
      boat.rod([side*33,23,v],[side*37,11,v+2],.65,'#b59d76',4);
      boat.rod([side*36.5,14,v+2],[side*37,4,v+2],3,'#465651',7);
    }
    boat.rod([side*19,13,-62],[side*19,52,-62],2,'#7e7361',7);
  }
  boat.rod([-21,50,-62],[21,50,-62],2.2,'#ac9270',7);
  for(let i=0;i<8;i++){
    const j=i%2;boat.rod([-15,19+j,-71+i*2.5],[15,19+j,-71+i*2.5],2,i%3?'#667c6e':'#8c967a',6);
  }
  for(const v of [-87,-40])boat.box(-16,13,v,16,8,13,'#9c8057');
  boat.rod([17,19,-35],[20,75,-34],2.2,'#927954',7);
  const body=boat.finish();body.castShadow=false;
  // One deckhand wears yellow oilskins, boots and a knitted cap. Their arm
  // and back incline toward the mesh and settle upright between pulls.
  const deckhand=new T.Group();deckhand.position.set(-13,10,-47);deckhand.scale.setScalar(1.6);group.add(deckhand);
  const crew=batch('fishing-deckhand',deckhand),skin='#c79468',coat='#c59c55';
  // A dropped shoulder, a bent elbow and a forward boot describe a pull
  // on the line. The oilskin has a separate yoke, turned cuffs and a belt.
  const cross=[[11,5,3],[17,6.8,4.8],[24,7.2,4.2],[28,5.9,3.9],[30,3.1,2.8]];
  function torso(i,j){
    const [y,rx,rz]=cross[i],a=j*Math.PI*.25;
    return [Math.cos(a)*rx,y,Math.sin(a)*rz];
  }
  for(let i=1;i<cross.length;i++)for(let j=0;j<8;j++)
    crew.quad(torso(i-1,j),torso(i-1,j+1),torso(i,j+1),torso(i,j),i===4?'#a47e48':i===1?'#b7884e':coat);
  for(const side of [-1,1]){
    const fore=side===1?2.2:-1.3;
    crew.rod([side*3.2,3,fore],[side*3.8,14,0],2.5,'#455959',7);
    crew.box(side*3.4,1.55,fore+1.2,5.4,3.1,7.4,'#49554b');
    crew.rod([side*3.3,4,fore],[side*3.6,8,fore*.65],2.7,'#566760',7);
    crew.rod([side*5.9,26.5,0],[side*8.2,20,4],2.7,coat,7);
    crew.rod([side*8.2,20,4],[side*4,22,9.8+fore],2.04,'#b38a50',7);
    crew.rod([side*4,22,9.8+fore],[side*3.4,22.3,11.1+fore],1.49,'#738477',6);
    crew.rod([side*3.4,22.3,11.1+fore],[side*2.7,21.8,12.4+fore],1.27,skin,6);
  }
  crew.rod([0,28.5,.4],[0,35.5,.4],3.9,skin,9);
  crew.rod([0,34,0],[0,36.2,0],4.6,'#4e6567',10);
  crew.rod([0,36.2,0],[0,38.2,-.3],4.25,'#657774',10);
  crew.rod([0,35.2,3.1],[0,35.3,5.5],2.9,'#455c60',8);
  crew.rod([0,31,4],[0,32.5,4.25],.92,'#ba865d',5);
  crew.rod([-1.9,30.3,3.6],[1.8,30,3.7],.33,'#876547',5);
  crew.rod([0,16.2,0],[0,17.6,0],6.15,'#786b4e',9);
  crew.quad([-3.8,24.6,4.05],[-.6,24.8,4.26],[-1,21.8,4.58],[-3.7,21.6,4.37],'#dfbc74');
  const clothing=crew.finish();
  const points=clothing.geometry.getAttribute('position');
  if(points){
    // Move the upper body around its hips and the wrists towards the
    // hoist. The soles stay on the planks throughout every stroke.
    const pull=new Float32Array(points.array),rest=new Float32Array(points.array);
    for(let i=0;i<points.count;i++){
      const y=points.getY(i),z=points.getZ(i),above=T.MathUtils.smoothstep(y,10,31);
      pull[i*3+2]+=above*3.1;pull[i*3+1]-=above*2.6;
      rest[i*3+2]-=above*.8;rest[i*3+1]-=above*1.12;
      if(y>16&&y<25&&z>4){
        const hand=T.MathUtils.smoothstep(z,4,11);
        pull[i*3+2]+=5.2*hand;pull[i*3+1]-=2.6*hand;
        rest[i*3+2]-=3.6*hand;rest[i*3+1]-=6*hand;
      }
    }
    clothing.geometry.morphAttributes.position=[new T.Float32BufferAttribute(pull,3),new T.Float32BufferAttribute(rest,3)];
    clothing.updateMorphTargets();
    deckhand.userData.pose=clothing.morphTargetInfluences;
  }
  return deckhand;
}

export function addFishingRounds(T,scene,harbour,batch,street,keep){
  const pier=harbour.fishingPier;
  // The unrelocated passenger quay is also the ferry's berth. Keep it clear.
  if(!harbour.artStudy?.coastLiving || !pier)return;
  const rounds=fishingRounds(T,pier),group=new T.Group();
  group.name='coast:working-fishing-boat';scene.add(group);
  const crew=buildFishingBoat(T,group,batch);
  // Warm light behind the glass makes the moored hull readable after dusk.
  // The crossbars remain dark, with one draw for all eight panes.
  const cabinLamp=keep(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true}));
  const cabin=batch('fishing-cabin-light',group,cabinLamp);
  for(const side of [-1,1]){
    for(const start of [8,28]){
      const xx=side*23.2;
      cabin.quad([xx,43,start],[xx,43,start+15],[xx,57.4,start+15],[xx,57.4,start],'#edc697');
    }
    const lo=side<0?-20:0,hi=side<0?-1:20;
    for(const zz of [4.8,45.2])
      cabin.quad([lo,43,zz],[hi,43,zz],[hi,57.4,zz],[lo,57.4,zz],'#dcbc8b');
  }
  const cabinGlow=cabin.finish();
  const boom=new T.Group();boom.position.set(20,75,-34);group.add(boom);
  const spar=batch('fishing-boat-derrick',boom);
  spar.rod([0,0,0],[0,8,-30],2,'#ac916b',7);
  spar.rod([0,5,-30],[0,8,-30],1.9,'#626956',6);
  spar.finish();
  const catchFrame=new T.Group();group.add(catchFrame);
  const crate=batch('lift-net',catchFrame);
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7,b=(i+1)*2*Math.PI/7;
    const point=(t,r,h)=>[Math.cos(t)*r,h,Math.sin(t)*r];
    crate.quad(point(a,9,0),point(b,9,0),point(b,5,-9),point(a,5,-9),i%2?'#718a7c':'#688174');
    crate.rod(point(a,9,0),point(b,9,0),.85,'#b4a16d',5);
    crate.rod(point(a,9,0),[0,13,0],.42,'#b7ac85',4);
  }
  for(const [u,v,n] of [[-2,1,3],[2,-2,4],[4,2,2]]){
    crate.rod([u-3,0,v-1],[u+n,1,v],1.35,'#b9b99b',6);
    crate.tri([u-3,0,v-1],[u-6,1,v-2.5],[u-5.5,1,v+1],'#738d8b');
  }
  crate.finish();
  // The rope follows the iron block and the lifting bag at both ends. This
  // set of fittings moves only on the anchored boat or while hauling offshore.
  const ropeGeo=keep(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]));
  const rope=new T.Line(ropeGeo,keep(new T.LineBasicMaterial({color:'#a59a77'})));rope.frustumCulled=false;group.add(rope);
  // Its landing tray hangs outside the walkable pier on two brackets.
  const px=rounds.x+58, pz=-(pier.z+pier.halfWidth+9),deck=pier.height;
  for(const d of [-12,12])street.rod([px+d,deck-19,pz+11],[px+d,deck-1,pz-12],2,'#666457',6);
  street.box(px,deck+1,pz,35,4,24,'#998366');
  for(const s of [-1,1]){
    street.box(px+s*16,deck+5,pz,3,7,24,'#658379');
    street.box(px,deck+5,pz+s*10.5,33,7,3,'#658379');
  }
  // Split V of foam; the two tapered ribbons ride the water, outside the hull.
  const trail=new T.Group();group.add(trail);
  const foam=batch('fishing-boat-foam',trail);
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const v=-64-j*18,w=36+j*3;
    foam.quad([side*w,.1,v],[side*(w+1.15),.15,v-1],[side*(w+7),.35,v-10],[side*(w+5),.2,v-11],'#abbfba');
  }
  foam.finish();
  return {
    update(seconds,player,env,air){
      const state=rounds.update(seconds,env,air?.wind??0);
      const swell=env.weather==='storm'?2.3:1;
      group.position.copy(state.position);group.position.y=2+Math.sin(seconds*1.55)*1.1*swell;
      group.rotation.set(.009*Math.sin(seconds*.83)*swell,state.yaw,.015*Math.sin(seconds*1.32)*swell,'YXZ');
      const range=player?Math.hypot(player.x-group.position.x,player.z+group.position.z):0;
      group.visible=range<4800;
      group.userData.activity=state.activity;
      if(!group.visible)return state;
      cabinLamp.opacity=env.time==='night'?.72:env.time==='evening'?.38:0;
      cabinGlow.visible=cabinLamp.opacity>0;
      const near=range<1550,stroke=.5+.5*Math.sin(seconds*1.85);
      crew.visible=catchFrame.visible=rope.visible=near;
      if(near){
        const lift=state.phase==='landing'?Math.sin(Math.PI*state.delivery)**2:0;
        const reach=lift>0 ? lift : state.working?(.12+.24*stroke):0;
        boom.rotation.y=.55-1.15*reach;
        const hookX=20-30*Math.sin(boom.rotation.y),hookZ=-34-30*Math.cos(boom.rotation.y);
        catchFrame.position.set(hookX,24+43*Math.min(1,reach*1.85),hookZ);
        catchFrame.rotation.z=-.48*lift**5;
        const line=rope.geometry.attributes.position;
        line.setXYZ(0,hookX,81,hookZ);line.setXYZ(1,hookX,catchFrame.position.y+13,hookZ);line.needsUpdate=true;
        crew.rotation.y=.82-.48*stroke*Number(state.working);
        if(crew.userData.pose){
          const pull=state.working?.15+.85*stroke:state.phase==='landing'?lift:state.phase==='rigging'?.3*stroke:0;
          const rest=state.phase==='berthed'?.88+.08*Math.sin(seconds*1.1):0;
          crew.userData.pose[0]=pull;crew.userData.pose[1]=rest;
        }
      }
      trail.visible=state.speed>0&&range<2400;trail.scale.z=.86+.12*state.speed+.04*Math.sin(seconds*2.1);
      trail.position.y=-group.position.y+.8;
      return state;
    }
  };
}

export function quayService(env,round){
  const time=env.time,storm=env.weather==='storm'||env.weather==='snow',cold=env.season==='winter';
  const landing=round?.phase==='landing',outward=round?.phase==='outbound';
  const menu=storm||cold||time==='night'?'broth':time==='morning'?'rice':'grill';
  const market=landing?'桟橋で網の魚を降ろしているよ。魚屋さんが氷をならしている。':
    outward?'漁船が網を積んで出たよ。魚屋さんは朝の荷を並べている。':
    storm?'魚屋さん「波が高い日は港で網の手入れだよ。今日のお魚も見ておいで」':
    time==='night'?'魚屋さん「夜は小窓でお渡しだよ。木箱から選んでね」':
    time==='morning'?'魚屋さんが、朝市の氷の上に魚を並べている。':'魚の名前と値段を見て、好きな魚を選べるよ。';
  const dining=landing?'桟橋では水揚げの時間。窓辺の鍋から、だしの湯気が上がっている。':
    menu==='broth'?'料理人「浜汁を温めてあるよ。窓辺の席もどうぞ」':
    menu==='rice'?'料理人「朝のおだしができたよ。茶づけを食べていく？」':
    '料理人「今日の塩焼きができたよ。窓辺で海を見ていってね」';
  return {menu,market,dining,watch:round?.phase};
}

export function supperKitchen(T,scene,room,table,batch,keep){
  const counter=room.fixtures[0],x=counter.x+17,z=-counter.z;
  const pot=batch('supper-stockpot');
  // Glazed soup pot, two loop handles, a cracked lid and the resting ladle.
  pot.rod([x,64.5,z],[x,68,z],8.2,'#6d6553',12);
  pot.rod([x,68,z],[x,80,z],10.8,'#957658',16);
  pot.rod([x,78,z],[x,80,z],11.4,'#b7a581',16);
  pot.rod([x,80.2,z],[x,80.45,z],10.5,'#785e43',16);
  for(const side of [-1,1]){
    const a=x+side*10,b=x+side*13.5;
    pot.rod([a,77,z-3.5],[b,78,z-2.8],1.25,'#b6a47e',6);
    pot.rod([b,78,z-2.8],[b,78,z+2.8],1.25,'#b6a47e',6);
    pot.rod([b,78,z+2.8],[a,77,z+3.5],1.25,'#b6a47e',6);
  }
  pot.rod([x-2,81,z-2],[x-1.4,82,z-2],9.1,'#c1ae89',16);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
    pot.tri([x,80.45,z],[x+10.5*Math.cos(b),80.45,z+10.5*Math.sin(b)],
      [x+10.5*Math.cos(a),80.45,z+10.5*Math.sin(a)],'#785e43');
    pot.tri([x-1.2,83,z-2],[x-1.4+9.1*Math.cos(b),82,z-2+9.1*Math.sin(b)],
      [x-1.4+9.1*Math.cos(a),82,z-2+9.1*Math.sin(a)],i%4?'#c1ae89':'#bdab87');
  }
  pot.rod([x-1.4,82,z-2],[x-1.2,85,z-2],2.9,'#82725b',8);
  pot.rod([x+6,79,z+6],[x+15,88,z+9],.76,'#bda27c',6);
  const vessel=pot.finish();
  // Low-opacity ribbons use the camera's horizontal axis. Their edges and
  // ends fade individually, so the steam reads from the other side of a bowl.
  const positions=[],offsets=[],indices=[];
  function ribbons(atX,atY,atZ,serving){
    for(let i=0;i<3;i++)for(let k=0;k<=12;k++){
      const h=k/12,base=positions.length/3;
      for(const side of [-1,1]){
        positions.push(atX,atY,atZ);offsets.push(side,h,i+serving*3,serving);
      }
      if(k)indices.push(base-2,base-1,base,base,base-1,base+1);
    }
  }
  ribbons(x+5,81,z+3,0);ribbons(table.x,58,-table.z,1);
  const vapourGeo=keep(new T.BufferGeometry());
  vapourGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  vapourGeo.setAttribute('strand',new T.Float32BufferAttribute(offsets,4));vapourGeo.setIndex(indices);
  const vapor=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0},meal:{value:0},warm:{value:.6}},
    vertexShader:`attribute vec4 strand;uniform float clock,meal;varying float edge,height,servingSteam;
      void main(){float k=strand.z,h=strand.y;vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.x+=(k-1.-strand.w*3.)*2.+sin(5.*h-clock*1.35+k*2.1)*(1.+4.2*h)+strand.x*(.7+2.1*h);
        eye.y+=h*(20.+2.5*sin(k+clock*.37));
        edge=strand.x;height=h;servingSteam=mix(1.,meal,strand.w);gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`uniform float clock,warm;varying float edge,height,servingSteam;
      void main(){float a=(1.-edge*edge)*smoothstep(0.,.13,height)*(1.-smoothstep(.25,1.,height));
        gl_FragColor=vec4(.89,.86,.78,a*servingSteam*warm*(.14+.065*sin(7.*height-1.85*clock)));}`}));
  const steam=new T.Mesh(vapourGeo,vapor);steam.name='coast:supper-steam';scene.add(steam);
  // Only the real window glass is luminous. Mullions and the half-curtain
  // cut its silhouette. The paper pendant is lit on its lower hemisphere.
  const lumens=keep(new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false}));
  const pane=batch('supper-evening-light',scene,lumens);
  const front=-room.z+room.depth/2,wx=room.x+room.width*.23;
  for(const side of [-1,1])for(let row=0;row<2;row++){
    const left=wx+(side<0?-1:0)*room.width*.154+2,right=left+room.width*.154-4;
    const low=row?126:82,high=row?138:122;
    pane.quad([left,low,front+10],[right,low,front+10],[right,high,front+10],[left,high,front+10],row?'#dbaf78':'#c99161');
  }
  // The existing paper lantern is centred at 145 + 3 units above the room
  // datum. Follow its lower surface and leave both bamboo ribs exposed.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
    const globe=(angle,h)=>{
      const radius=10.88*Math.sqrt(Math.max(0,1-((h-148)/10.58)**2));
      return [table.x+radius*Math.cos(angle),h,-table.z+radius*Math.sin(angle)];
    };
    for(const [low,high] of [[137.48,140.6],[141.8,144.5],[145.6,147.5]]){
      pane.quad(globe(a,low),globe(a,high),globe(b,high),globe(b,low),'#f9d196');
    }
  }
  const glow=pane.finish();
  return (seconds,player,env,served)=>{
    const dist=player?Math.hypot(room.x-player.x,room.z-player.z):0;
    vessel.visible=steam.visible=dist<590;
    const night=env.time==='night',dusk=env.time==='evening',wet=env.weather==='rain'||env.weather==='snow'||env.weather==='storm';
    lumens.opacity=night?.84:dusk?.54:wet?.29:0;glow.visible=lumens.opacity>0&&dist<2200;
    if(scene.userData.supperLamp)scene.userData.supperLamp.value=night?.86:dusk?.39:wet?.17:0;
    if(!steam.visible)return;
    vapor.uniforms.clock.value=seconds;vapor.uniforms.meal.value=served?1:0;
    vapor.uniforms.warm.value=env.season==='winter'||wet?1:.68;
  };
}
