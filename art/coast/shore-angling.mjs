import {fish,operationId,fishingPlaces} from './beach-pantry.mjs';
import {fishBody} from './pier-visitor.mjs';
import {mountTackleShop} from './tackle-shop.mjs';
import {aimLine,playLine} from './shore-fishing-controls.mjs';

const reach=335;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));

export function shoalSpecies(habitat,env,seed){
  const choices={
    sand:['kisu','kisu','hirame','aji'], reef:['kasago','kawahagi','mebaru','kurodai'],
    pier:['aji','aji','saba','kurodai'], port:['saba','suzuki','aji','kurodai'], outer:['saba','suzuki','hirame','kurodai']
  }[habitat].slice();
  if(env.time==='night'){choices[0]='ika';choices[2]='mebaru';}
  if(env.time==='evening'&&habitat==='sand')choices[2]='hirame';
  if(env.weather==='rain')choices[1]='suzuki';
  if(env.season==='winter')choices[1]='mebaru';
  return choices[Math.abs(seed)%choices.length];
}

export function fishingWater(world,M,angler,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||z<0||z>world.len||gap(angler,{x,z})>reach)return {error:'そこは竿が届かないよ。岸に近い魚影を選んでね。'};
  const depth=M.coastWadeDepth(world,x,z);
  if(depth<6)return {error:'陸や板の上には垂らせないよ。魚が通れる深さの水面を選んでね。'};
  const h=world.harbour;
  let zone=depth>46?'outer':'sand';
  if(Math.abs(z-h.artStudy.reefWalk.z)<630)zone='reef';
  for(const [key,d] of [['port',h.dock],['pier',h.fishingPier||h.dock]]){
    if(x>=d.end-190 && x<=d.land+85 && Math.abs(z-d.z)<295)zone=key;
  }
  const deck=M.harbourDeckY(M.pierAtZ(h,angler.z),angler.x,angler.z);
  const place=deck===null && (zone==='port'||zone==='pier')?fishingPlaces[zone+'Beach']:fishingPlaces[zone];
  return {x,z,depth,zone,place};
}

// Every tap handles one rod movement. Fish runs have a visible wind-up and
// there is no frame-rate-dependent deadline to choose a counter-move.
export function startFight(cm,id){
  const [lo,hi]=fish[id].cm;
  const surge=({suzuki:1.24,saba:1.18,kurodai:1.22,hirame:1.08,kisu:.76,ika:.93})[id]||1;
  return {tension:.20,progress:0,power:surge*(.85+.42*(cm-lo)/(hi-lo)),turn:0,running:false,
    burstLength:({saba:4.8,hirame:2.7,mebaru:3.2,kisu:2.4})[id]||3.8,changedAt:0};
}
export function workLine(fight,move){
  if(move==='ease'){
    fight.tension=Math.max(.04,fight.tension-(fight.running?.42:.25));
    fight.progress=Math.max(0,fight.progress-(fight.running?.015:.045));
    fight.running=false;
  }else{
    fight.tension+=fight.power*(fight.running?.54:.14);
    fight.progress+=fight.running?.025:.29/fight.power;
    fight.turn++;
    // A larger fish can make two successive runs if the player tries to
    // muscle through the first surge. Feeding line allows it to tire.
    fight.running=fight.running||(fight.turn%(fight.power>1.25?4:3)!==2);
  }
  return fight.tension>=1?'lost':fight.progress>=1?'landed':'playing';
}

function rodAndFloat(T,scene,keep){
  const rod=new T.Group();rod.name='coast:borrowed-rod';scene.add(rod);
  const bamboo=keep(new T.MeshLambertMaterial({color:'#b08b54'})),ferrule=keep(new T.MeshLambertMaterial({color:'#4e5e5a'}));
  const pieces=[[0,0,0],[2,15,-12],[3,40,-33],[4,64,-60],[4,79,-86]];
  const tip=new T.Vector3(...pieces.at(-1));
  for(let i=1;i<pieces.length;i++){
    const a=new T.Vector3(...pieces[i-1]),b=new T.Vector3(...pieces[i]),dir=b.clone().sub(a);
    const g=keep(new T.CylinderGeometry(2.35-i*.46,2.75-i*.46,dir.length(),6));
    const m=new T.Mesh(g,i===1?ferrule:bamboo);
    m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());rod.add(m);
  }
  const reel=new T.Mesh(keep(new T.CylinderGeometry(3.7,3.7,4,9)),ferrule);
  reel.position.set(4,13,-7);reel.rotation.z=Math.PI/2;rod.add(reel);
  const float=new T.Group();float.name='coast:fishing-float';scene.add(float);
  for(const [radius,height,color] of [[3.9,0,'#d75b3b'],[2.6,4.7,'#ffedd2']]){
    const m=new T.Mesh(keep(new T.SphereGeometry(radius,8,6)),keep(new T.MeshLambertMaterial({color})));
    m.scale.y=1.32;m.position.y=height;float.add(m);
  }
  const coords=new T.Float32BufferAttribute(9*3,3).setUsage(T.DynamicDrawUsage);
  const geo=keep(new T.BufferGeometry());geo.setAttribute('position',coords);
  const line=new T.Line(geo,keep(new T.LineBasicMaterial({color:'#e6e0bd',transparent:true,opacity:.86})));
  line.name='coast:running-line';line.frustumCulled=false;scene.add(line);
  const start=new T.Vector3(),end=new T.Vector3();
  return function draw(player,y,borrowed,target,t,strain){
    rod.visible=borrowed&&!player.coastBedRest;
    line.visible=rod.visible&&!!target;float.visible=line.visible&&!target?.landed;
    if(!rod.visible)return;
    const yaw=target?Math.atan2(target.x-player.x,target.z-player.z):(player.heading||0);
    rod.position.set(player.x+Math.cos(yaw)*21,y+46,-player.z+Math.sin(yaw)*21);
    rod.rotation.set(target?-.15-strain*.23:.25,-yaw,.08,'YXZ');
    if(!target)return;
    float.position.set(target.x,target.y??(3.2+Math.sin(t*3.2)*1.4-strain*4),-target.z);
    rod.localToWorld(start.copy(tip));end.copy(float.position);end.y+=3.5;
    for(let i=0;i<9;i++){
      const f=i/8,sag=Math.sin(f*Math.PI)*(1-strain)*11;
      coords.setXYZ(i,start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f-sag,start.z+(end.z-start.z)*f);
    }
    coords.needsUpdate=true;
  };
}

// One instanced silhouette draw for the nearby water. Each fish has a fixed
// home in the chart: walking alongshore reveals the next school in its place.
function makeShoals(T,scene,keep,world,M){
  const outline=[[-17,0],[-12,3],[-9,3],[1,5],[11,3],[16,0],[9,-3],[0,-5],[-9,-3],[-16,-6],[-13,0],[-17,6]];
  const p=[];for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];p.push(0,0,0,a[0],0,a[1],b[0],0,b[1]);
  }
  const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  const mat=keep(new T.MeshBasicMaterial({color:'#234e51',transparent:true,opacity:.70,side:T.DoubleSide,depthWrite:false}));
  const mesh=new T.InstancedMesh(geo,mat,56);mesh.name='coast:swimming-shadows';mesh.frustumCulled=false;
  mesh.renderOrder=4;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(keep(mesh));
  const pose=new T.Object3D(),spots=[];
  const {fishingPier,dock}=world.harbour;
  for(let band=0;band<=Math.ceil(world.len/165);band++){
    for(let j=0;j<2;j++){
      const seed=band*17+j*7,z=band*165+32+j*21;
      if(z>world.len)continue;
      const profile=48+(band%4)*12+j*96;
      spots.push({x:M.shoreX(world,z)-profile,z,seed,phase:seed*1.63});
    }
  }
  for(const d of [fishingPier,dock].filter(Boolean)){
    for(let i=0;i<10;i++){
      const z=d.z+(i%2?1:-1)*(d.halfWidth+51+(i%3)*19);
      spots.push({x:d.end+75+Math.floor(i/2)*91,z,seed:17*i,phase:2.1*i});
    }
  }
  const active=[];
  function update(t,player,env,reserved){
    active.length=0;
    if(player.z<0 || player.z>world.len || player.x>M.shoreX(world,player.z)+720){
      mesh.visible=false;mesh.count=0;return;
    }
    for(const spot of spots){
      if(Math.abs(spot.z-player.z)>560 || Math.abs(spot.x-player.x)>590)continue;
      const a=t*(.55+.06*(spot.seed%4))+spot.phase;
      const x=spot.x+24*Math.sin(a),z=spot.z+13*Math.cos(a)+5*Math.sin(2*a);
      const water=fishingWater(world,M,{x,z},x,z);
      if(water.error||reserved===spot)continue;
      const id=shoalSpecies(water.zone,env,spot.seed);
      const width=id==='hirame'?1.6:id==='kisu'?.70:1;
      const length=id==='suzuki'||id==='saba'?1.34:.94;
      pose.position.set(x,1.5,-z);pose.rotation.y=Math.atan2(-13*Math.sin(a)+10*Math.cos(2*a),24*Math.cos(a));
      pose.scale.set(length,1,width);pose.updateMatrix();
      mesh.setMatrixAt(active.length,pose.matrix);active.push({x,z,id,spot,water});
      if(active.length===56)break;
    }
    mesh.count=active.length;mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;
  }
  return {update,nearest(target){
    let found=null,distance=95;
    for(const f of active){const d=gap(f,target);if(d<distance){found=f;distance=d;}}
    return found;
  }};
}

export function mountShoreAngling(T,scene,world,M,terrain,keep,trial,pantry,signal,announce,record){
  const h=world.harbour,shop=h.artStudy.tackleShop;
  const kiosk=mountTackleShop(T,scene,terrain,keep,shop);
  const drawRod=rodAndFloat(T,scene,keep);
  const shoals=makeShoals(T,scene,keep,world,M);
  const cache=new Map(),catchMat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const animal=new T.Mesh(keep(new T.BufferGeometry()),catchMat);animal.visible=false;animal.name='coast:hooked-fish';scene.add(animal);
  let cast=null,aim=null,play=null,landed=null,player=null,env={},saving=false;
  const wrap=()=>document.querySelector('.mgr-wrap');
  const footHeight=p=>terrain.walkY?terrain.walkY(p.x,p.z):
    (M.harbourDeckY(M.pierAtZ(h,p.z),p.x,p.z)??terrain.surfaceY(p.x,p.z));
  const pointAtShop=p=>Math.abs(p.x-shop.x)<shop.width*.5+16 && p.z>shop.z+shop.depth*.5-3 && p.z<shop.z+shop.depth*.5+90;
  function nearWater(p){
    if(p.z<0 || p.z>world.len)return false;
    const bank=M.shoreX(world,p.z);
    return p.x<bank+130 || M.harbourDeckY(M.pierAtZ(h,p.z),p.x,p.z)!==null;
  }
  function cancel(){
    cast=null;landed=null;animal.visible=false;aim?.();aim=null;play?.close();play=null;
  }
  signal.addEventListener('abort',cancel,{once:true});
  function approach(f){
    cast.swimmer=f;cast.begin=performance.now();cast.phase='approach';
    if(!cache.has(f.id))cache.set(f.id,keep(fishBody(T,fish[f.id].name)));
    animal.geometry=cache.get(f.id);animal.visible=true;
    const [lo,hi]=fish[f.id].cm;
    cast.cm=Math.round(lo+(hi-lo)*Math.random());animal.scale.setScalar(cast.cm/((lo+hi)/2));
    animal.position.set(f.x,.6,-f.z);
    cast.approachMs=1600+gap(f,cast)*22;
  }
  function begin(target){
    aim?.();aim=null;
    if(signal.aborted||!pantry.refresh().rod || !nearWater(player))return;
    cast={...target,origin:{x:player.x,z:player.z},phase:'wait',begin:performance.now(),token:operationId(),env:{season:env.season,time:env.time}};
    const visible=shoals.nearest(target);
    if(visible)approach(visible);
    announce('糸を垂らしたよ。魚が浮きを引くまで待とう。');
  }
  async function land(current){
    if(saving || current!==cast)return;
    saving=true;play?.close();play=null;cast.phase='saving';
    const id=current.swimmer.id;
    const result=await pantry.commit({kind:'catch',species:id,cm:current.cm,...current.env,place:current.place,habitat:current.swimmer.water.zone},current.token);
    saving=false;
    if(signal.aborted)return;
    if(result.ok){
      record(fish[id].name);
      if(current===cast){
        const dx=animal.position.x-player.x,dz=animal.position.z+player.z,len=Math.hypot(dx,dz)||1;
        const y=footHeight(player);
        if(!animal.geometry.boundingSphere)animal.geometry.computeBoundingSphere();
        const clearance=24+animal.geometry.boundingSphere.radius*animal.scale.x;
        landed={from:animal.position.clone(),to:new T.Vector3(player.x+clearance*dx/len,y+34,-player.z+clearance*dz/len),at:performance.now()};
        cast=null;
      }
    }else cancel();
    announce(result.message);
  }
  function move(which){
    if(!cast||cast.phase!=='fight'||saving)return;
    const current=cast,step=workLine(current.fight,which);current.fight.changedAt=performance.now();
    if(step==='lost'){cancel();announce('糸が張りすぎて魚が逃げた。走ったときは「糸を送る」で休ませよう。');}
    else if(step==='landed')land(current);
    else play?.update(current.fight,current.fight.running);
  }
  function near(p,onlyActive=false){
    if(!p||p.coastBedRest)return null;
    const item=(beach,label,hint)=>({beach,label,hint});
    if(aim)return item('line-cancel','ねらいをやめる','魚影のそばの水面にタップしてね。');
    if(cast){
      if(cast.phase==='bite')return item('line-hook','竿を立てる','浮きが沈んだ！ 竿を立てて針にかけよう。');
      if(cast.phase==='fight')return item('line-cancel','釣りをやめる','魚の動きを見て、巻いたり糸を送ったりしよう。');
      return item('line-cancel','糸を巻き戻す',cast.phase==='approach'?'魚が寄ってきた。浮きが沈むのを待とう。':'流れてくる魚を待つか、魚影のそばに投げ直そう。');
    }
    if(onlyActive)return null;
    if(pointAtShop(p))return item('rod',pantry.current.rod?'釣具店で竿を返す':'釣具店で竿を借りる','しおかぜ釣具店。無料の竿を借りて好きな水辺まで運べるよ。');
    if(nearWater(p)&&pantry.current.rod)return item('line-aim','水面に糸を垂らす','泳ぐ魚影を見つけたら、そばの水面に糸を垂らそう。');
    if(nearWater(p)&&gap(p,h.artStudy.fishing)<100)return item('line-guide','釣具店への案内','桟橋を浜へ戻って右手。青と生成りのひさしが釣具店だよ。');
    return null;
  }
  function act(action){
    if(action==='line-guide')return '桟橋を浜へ歩いて右手、浜辺の家と桟橋の間に「しおかぜ釣具店」があるよ。竿は無料だよ。';
    if(action==='line-cancel'){cancel();return 'そっと糸を巻き戻した。';}
    if(action==='line-aim'){
      if(!pantry.refresh().rod||!trial.camera||!wrap())return '釣具店で竿を借りて水際に立ってみよう。';
      aim=aimLine(T,wrap(),trial.camera,(x,z)=>fishingWater(world,M,player,x,z),begin,cancel,signal);
    }
    if(action==='line-hook'&&cast?.phase==='bite'){
      cast.phase='fight';cast.fight=startFight(cast.cm,cast.swimmer.id);cast.fight.changedAt=performance.now();
      play=playLine(wrap(),move,cancel,signal);play.update(cast.fight,false);
    }
  }
  globalThis.addEventListener?.('meguru-beach-ready-rod',event=>{
    if(!cast&&!aim&&player&&!player.coastBedRest&&nearWater(player))event.detail.use=()=>{
      if(!signal.aborted&&nearWater(player)&&!cast&&!aim)act('line-aim');
    };
  },{signal});
  function update(t,p,environment){
    player=p;env=environment;
    kiosk.visible=gap(player,shop)<2600;
    if((aim||cast) && (!pantry.current.rod||!nearWater(p)||p.coastBedRest||(cast&&gap(p,cast.origin)>105)))cancel();
    shoals.update(t,p,env,cast?.swimmer?.spot);
    const now=performance.now();
    const feet=footHeight(p);
    if(cast){
      if(cast.phase==='fight'){
        const fight=cast.fight,seconds=fight.running?fight.burstLength:6.4;
        if(now-fight.changedAt>seconds*1000){
          fight.running=!fight.running;fight.changedAt=now;play?.update(fight,fight.running);
        }
      }
      if(cast.phase==='wait'){
        const arriving=shoals.nearest(cast);
        if(arriving)approach(arriving);
        else if(now-cast.begin>11500){cancel();announce('ここには魚が寄らなかった。泳いでいる影の近くを試そう。');}
      }
      if(cast?.swimmer){
        const f=cast.swimmer,progress=Math.min(1,(now-cast.begin)/cast.approachMs);
        const yaw=Math.atan2(cast.z-f.z,cast.x-f.x);
        if(cast.phase==='approach'&&progress===1)cast.phase='bite';
        const tension=cast.fight?.tension||0,wiggle=Math.sin(t*(cast.fight?.running?9:4))*tension*9;
        animal.rotation.set(.07*Math.sin(t*3),yaw,Math.sin(t*9)*tension*.19);
        const pull=cast.fight?.progress||0;
        const x=cast.x+(p.x-cast.x)*pull*.61,z=cast.z+(p.z-cast.z)*pull*.61;
        cast.float={x,z};
        animal.position.set(f.x+(x-f.x)*progress-12*Math.cos(yaw),1+Math.sin(t*4),-(f.z+(z-f.z)*progress)+12*Math.sin(yaw)+wiggle);
      }
    }else if(landed){
      const f=clamp((now-landed.at)/950,0,1);
      animal.position.lerpVectors(landed.from,landed.to,f);animal.position.y+=53*Math.sin(f*Math.PI);
      animal.rotation.z=-.4+Math.sin(f*13)*.23;
      if(now-landed.at>1300){landed=null;animal.visible=false;}
    }
    const leader=landed?{x:animal.position.x,y:animal.position.y,z:-animal.position.z,landed:true}:cast?.float||cast;
    drawRod(p,feet,pantry.current.rod && gap(p,shop)>34,leader,t,cast?.fight?.tension||(cast?.phase==='bite'?.75:0));
  }
  return {near,act,update};
}
