import {fieldModels} from './field-models.mjs';
import {specimens} from './shore-specimens.mjs';
import {operationId,tideInterval} from './beach-pantry.mjs';
import {startCoastGesture} from './action-pose.mjs';
import {sandNormalAt} from './strand-shells.mjs';

const fossilIds=['hadrosaur-tooth','theropod-track','ceratopsian-frill'];
const needs=id=>specimens[id].kind==='fossil'?'shovel':'net';
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const resting=p=>p.coastBedRest||p.coastBedRise||p.coastFireSeat||p.coastDiningSeat;
const guides={aburazemi:'セミがとまる木',tonosama:'バッタの草むら',ageha:'アゲハの花辺',fossil:'化石がのぞく地面'};

export function locateFieldSites(world,M,terr){
  const art=world.harbour.artStudy,sites=[];
  const buildings=[...world.harbour.facilities,art.tackleShop].filter(Boolean);
  function outdoors(x,z,r){
    if(x<(world.minX??-world.halfW)+40 || x>(world.maxX??world.halfW)-40 || x<M.shoreX(world,z)+48 ||
       M.harbourDeckY(M.pierAtZ(world.harbour,z),x,z)!=null || M.collidesAt(world,x,z,r))return false;
    return !buildings.some(b=>Math.abs(x-b.x)<b.width*.5+48 && Math.abs(z-b.z)<b.depth*.5+48);
  }
  function add(id,i,x,z,extra={}){
    const site={id,i,x,z,spot:'field:'+id+':'+i,baseY:terr.surfaceY(x,z),...extra};
    sites.push(site);return site;
  }
  const trunks=[...(art.shadeTrees||[]),...Array.from(art.strandTrees||[],([index,tree])=>({...world.props[index],h:tree.scale,broadleaf:tree.broadleaf})).filter(p=>p.broadleaf)];
  const selected=[];
  for(const nearZ of [4700,1100,2850,6550]){
    const sorted=trunks.filter(p=>!selected.includes(p)&&!selected.some(a=>gap(p,a)<420)).sort((a,b)=>Math.abs(a.z-nearZ)-Math.abs(b.z-nearZ));
    for(const trunk of sorted){
      const radius=trunk.h*.056;
      let landing;
      for(let k=0;k<10;k++){
        const yaw=Math.PI+k*.63,dx=Math.cos(yaw),dz=Math.sin(yaw);
        if(outdoors(trunk.x+dx*(radius+58),trunk.z+dz*(radius+58),M.RULES.bodyRadius)){
          landing={x:trunk.x+dx*(radius+58),z:trunk.z+dz*(radius+58),dx,dz};break;
        }
      }
      if(!landing)continue;
      const x=trunk.x+radius*landing.dx,z=trunk.z+radius*landing.dz;
      add('aburazemi',selected.length,x,z,{landing,dy:clamp(trunk.h*.19,40,62),trunkX:trunk.x,trunkZ:trunk.z,barkYaw:Math.atan2(-landing.dx,landing.dz)});
      selected.push(trunk);break;
    }
  }
  // Coordinates are stable across reloads. Test the footprint swept by the
  // insect as well as the standing place and the complete excavation mark.
  function patch(id,i,z0,inland){
    for(let k=0;k<36;k++){
      const z=z0+Math.sin(k*2.1)*Math.min(152,14*k);
      const x=M.shoreX(world,z)+inland+Math.cos(k*2.9)*Math.min(220,12*k);
      if(!outdoors(x,z,53) || sites.some(s=>gap(s,{x,z})<98))continue;
      const y=terr.surfaceY(x,z),slope=Math.max(...[[32,0],[-32,0],[0,32],[0,-32]].map(([a,b])=>Math.abs(terr.surfaceY(x+a,z+b)-y)));
      if(slope>12)continue;
      add(id,i,x,z);return;
    }
  }
  for(const [i,z] of [4690,1130,3030,6460].entries()){
    patch('ageha',i,z+119,291);
    patch('tonosama',i,z-102,341);
    patch(fossilIds[i%3],i,z,158);
    patch(fossilIds[(i+1)%3],i+4,z+295,174);
  }
  return sites;
}

export function mountFieldCarrier(T,scene,keep,pantry){
  const model=fieldModels(T,keep),group=new T.Group();
  group.visible=false;group.name='coast:held-field-tool';scene.add(group);
  let current,player,y=0,time=0,stroke=null;
  const direction=new T.Vector3(),aim=new T.Vector3(),fallback=new T.Vector3();
  function fit(socket){
    if(!group.visible||!player)return;
    group.position.copy(socket);
    const h=stroke?.heading??player.heading??0;
    const age=stroke?clamp((time-stroke.began)/1000,0,1.05):0;
    const relax=stroke?Math.max(0,1-Math.abs(age-.36)/.35):0;
    const back=stroke?Math.max(0,1-Math.abs(age-.16)/.16):0;
    const lift=stroke?Math.max(0,1-Math.abs(age-.83)/.34):0;
    const side=stroke?(stroke.tool==='net'?.45:.15):.72;
    const height=.54+.035*Math.sin(time*.004)+back*.9+lift*.30;
    direction.set(Math.sin(h+side),height,-Math.cos(h+side)).normalize();
    const length=current==='net'?70:62;
    if(stroke){
      aim.copy(stroke.contact).sub(socket);const dist=aim.length();
      if(dist>.1)direction.lerp(aim.normalize(),relax).normalize();
      group.scale.setScalar(1);group.scale.z=1+(clamp(dist/length,.6,1.48)-1)*relax;
    }else group.scale.setScalar(1);
    // A short character can hold a full sized shaft without its end scraping
    // the sand in its travelling pose.
    if(!stroke)direction.y=Math.max(direction.y,(y+3-socket.y)/length);
    direction.normalize();
    group.rotation.set(-Math.asin(direction.y),Math.atan2(direction.x,direction.z),-.08+back*.53,'YXZ');
  }
  return {group,contact:()=>group.visible?fit:undefined,hide(){group.visible=false;},update(p,foot,t,action=null){
    player=p;y=foot;time=t;stroke=action;
    const desired=p&&!resting(p)?pantry.current.fieldTool:null;
    group.visible=desired==='net'||desired==='shovel';if(!group.visible)return;
    if(current!==desired){group.clear();group.add(model(desired));current=desired;}
    const h=p.heading??0;
    fallback.set(p.x+14*Math.sin(h),foot+34,-p.z-14*Math.cos(h));fit(fallback);
  }};
}

export function mountFieldCollecting(T,scene,terr,keep,world,trial,pantry,signal,M,announce){
  const model=fieldModels(T,keep),carrier=mountFieldCarrier(T,scene,keep,pantry);
  const sites=locateFieldSites(world,M,terr),present=new T.Group(),up=new T.Vector3(0,1,0),normal=new T.Vector3();
  const shell=new T.Group();shell.name='coast:field-sites';scene.add(shell,present);
  let lastPlayer=null,action=null,show=null,active=true,button;
  trial.fieldGripContact=carrier.contact;
  function build(id){
    const g=new T.Group();g.add(model(id));
    if(id==='ageha')g.add(model('wingL'),model('wingR'));
    return g;
  }
  for(const site of sites){
    const isDig=needs(site.id)==='shovel',obj=build(isDig?'mark':site.id);
    site.obj=obj;site.wx=site.x;site.wz=site.z;obj.name=site.spot;obj.visible=false;shell.add(obj);
    obj.position.set(site.x,site.baseY+(site.dy??0),-site.z);
    obj.scale.setScalar(isDig?1.27:site.id==='ageha'?1.32:1.17);
    if(site.id==='ageha'||site.id==='tonosama'){
      const patch=model(site.id==='ageha'?'bloom':'grass');
      patch.position.set(site.x,site.baseY,-site.z);
      patch.quaternion.setFromUnitVectors(up,sandNormalAt(terr,site.x,site.z,normal));
      patch.rotateY(site.i*1.73);patch.visible=false;shell.add(patch);site.patch=patch;
    }
    if(isDig){
      obj.quaternion.setFromUnitVectors(up,sandNormalAt(terr,site.x,site.z,normal));obj.rotateY(site.z%5);
    }else if(site.id==='aburazemi'){
      obj.rotation.set(-Math.PI/2,site.barkYaw,0,'YXZ');
    }
  }
  const hollow=model('digging');hollow.visible=false;scene.add(hollow);
  const grit=model('grains'),spray=new T.InstancedMesh(grit.geometry,grit.material,7),grain=new T.Object3D();
  spray.visible=false;spray.frustumCulled=false;scene.add(keep(spray));let digSite=null;
  const treePose=new T.Matrix4(),barkFace=new T.Mesh(grit.geometry,grit.material),probe=new T.Raycaster();
  // Sample a single matching instanced tree when it enters the detailed grove.
  // Lower boles bend away from the nominal centre and grow at different widths.
  // Share its surface so the cicada's legs meet bark on either side of a curve.
  function findPerch(s,t){
    if(s.perch||t<(s.afterProbe??0))return;
    s.afterProbe=t+1.6;
    const direction=probe.ray.direction.set(-s.landing.dx,0,s.landing.dz);
    probe.ray.origin.set(s.x-direction.x*48,s.baseY+s.dy,-s.z-direction.z*48);
    probe.near=0;probe.far=86;
    for(const trees of scene.children){
      if(trees.name!=='groves:laurel'||!trees.visible||!trees.count)continue;
      for(let i=0;i<trees.count;i++){
        trees.getMatrixAt(i,treePose);
        const e=treePose.elements;
        if(Math.abs(e[12]-s.trunkX)>2||Math.abs(e[14]+s.trunkZ)>2)continue;
        barkFace.geometry=trees.geometry;barkFace.material=trees.material;
        barkFace.matrixWorld.multiplyMatrices(trees.matrixWorld,treePose);
        const hits=[];barkFace.raycast(probe,hits);
        if(hits.length){
          hits.sort((a,b)=>a.distance-b.distance);
          s.perch=hits[0].point.clone().addScaledVector(direction,-2.4);
        }
        return;
      }
    }
  }
  const ripe=(s,now=Date.now())=>pantry.current.picked[s.spot]===undefined||now-pantry.current.picked[s.spot]>=tideInterval;
  function move(s,t,env){
    let x=s.x,z=s.z,y=s.baseY;
    if(s.id==='ageha'){
      const slow=env.weather==='rain'||env.weather==='snow'||env.time==='night'?.32:1;
      const a=t*.63*slow+s.i*2.7;
      x+=Math.cos(a)*23;z+=Math.sin(a*2)*12;
      y=terr.surfaceY(x,z)+28+Math.sin(a*2.4)*9+(1+Math.sin(a*.7))*5;
      s.obj.rotation.y=Math.atan2(-Math.sin(a)*23,-Math.cos(a*2)*24);
      const beat=.23+.75*Math.sin(t*10+s.i);
      s.obj.children[1].rotation.z=-beat;s.obj.children[2].rotation.z=beat;
    }else if(s.id==='tonosama'){
      const phase=(t*.47+s.i*.67)%2,p=phase%1;
      const jump=clamp(p/.26,0,1),f=phase>=1?1-jump:jump;
      x+=(f-.5)*30;z+=(f-.5)*15;
      y=terr.surfaceY(x,z)+2+Math.sin(Math.PI*jump)*16;
      s.obj.rotation.y=phase<1?2.03:2.03+Math.PI;
      s.obj.rotation.x=p<.26?-.53*Math.cos(Math.PI*jump):0;
    }else if(s.id==='aburazemi'){
      findPerch(s,t);
      if(s.perch){x=s.perch.x;z=-s.perch.z;}
      y+=s.dy;s.obj.rotation.z=.035*Math.sin(t*2.2+s.i);
    }
    s.wx=x;s.wz=z;s.obj.position.set(x,y,-z);
  }
  const visibleArea=(p,s)=>Math.abs(s.x-p.x)<670 && Math.abs(s.z-p.z)<670;
  function hasReach(p,s){
    const dx=s.wx-p.x,dz=s.wz-p.z,d=Math.hypot(dx,dz);
    // Avoid reaching through house walls, rail posts or the neighbouring
    // boulder. Stop before bark so a cicada resting on its surface is reachable.
    for(let n=8;n<d-(s.id==='aburazemi'?12:4);n+=12){
      if(M.collidesAt(world,p.x+dx*n/d,p.z+dz*n/d,2))return false;
    }
    return true;
  }
  function close(p,tool=null){
    const now=Date.now();let best=null,rank=Infinity;
    for(const s of sites){
      if(!ripe(s,now)||tool&&tool!==needs(s.id))continue;
      const dx=s.wx-p.x,dz=s.wz-p.z,d=Math.hypot(dx,dz);
      if(d>100)continue;
      if(s.id==='aburazemi' && (dx*s.landing.dx+dz*s.landing.dz)>4)continue; // solid tree between player and insect
      const forward=d>1?(dx*Math.sin(p.heading??0)+dz*Math.cos(p.heading??0))/d:1;
      const score=d+Math.max(0,-forward)*25;
      if(score<rank&&hasReach(p,s)){best=s;rank=score;}
    }
    return best;
  }
  const toolVerb=tool=>tool==='net'?'あみを振る':'スコップで掘る';
  function near(player){
    if(!active||!player||resting(player))return null;
    const equipped=pantry.current.fieldTool,site=close(player,equipped)||close(player);
    if(!site)return null;
    const tool=needs(site.id),ready=tool===equipped;
    return {beach:'field-use',site,equipped:ready,label:ready?toolVerb(tool):tool==='net'?'虫あみを持つ':'スコップを持つ',
      hint:ready?(tool==='net'?'虫のほうを向いて、あみをひと振り。':'小石の筋のそばで、そっと掘ろう。'):specimens[site.id].hint};
  }
  async function act(found,p){
    if(action||!active||signal.aborted||resting(p))return;
    const site=found.site,tool=site?needs(site.id):pantry.current.fieldTool;
    if(!tool||site&&(!ripe(site)||Math.hypot(site.wx-p.x,site.wz-p.z)>101))return;
    if(tool!==pantry.current.fieldTool){
      const op=await pantry.commit({kind:'equip-field',tool},operationId());
      if(!signal.aborted)announce(op.ok?(tool==='net'?'虫あみを持ったよ。虫のほうを向いて振ってみよう。':'スコップを持ったよ。小石の筋を掘ってみよう。'):op.message);
      return;
    }
    const heading=p.heading??0,dx=site?site.wx-p.x:0,dz=site?site.wz-p.z:0,d=Math.hypot(dx,dz);
    const facing=d<32||dx*Math.sin(heading)+dz*Math.cos(heading)>-.13*d;
    const target=site&&facing?site:null,aim=target?Math.atan2(dx,dz):heading;
    const x=target?.wx??p.x+50*Math.sin(aim),z=target?.wz??p.z+50*Math.cos(aim);
    startCoastGesture(p,tool==='net'?'sweep':'dig',aim);
    action={tool,target,heading:aim,began:performance.now(),from:{x:p.x,z:p.z},op:operationId(),landed:false,pending:false,
      contact:new T.Vector3(x,target?target.obj.position.y+2:terr.surfaceY(x,z)+(tool==='net'?26:1),-z)};
  }
  async function strike(a,p){
    a.landed=true;
    const site=a.target;
    if(!site||!ripe(site)||!hasReach(p,site)||Math.hypot(site.wx-a.contact.x,site.wz+a.contact.z)>30||gap(p,a.from)>29){
      announce(a.tool==='net'?'すかっ。虫のほうを向いて、もう一度。':'さらさらの砂だった。小石と白いすじを探そう。');return;
    }
    a.pending=true;
    try{
      const placeName=guides[needs(site.id)==='net'?site.id:'fossil'];
      const r=await pantry.commit({kind:'collect-field',id:site.id,spot:site.spot,place:placeName},a.op);
      if(signal.aborted||!active)return;
      announce(r.message);
      if(r.ok){
        site.obj.visible=false;present.clear();
        const exhibit=build(site.id);present.add(exhibit);
        show={site,began:performance.now(),capture:a.tool==='net',heading:a.heading};
        if(a.tool==='shovel'){
          digSite=site;hollow.position.copy(site.obj.position);hollow.quaternion.copy(site.obj.quaternion);
        }
      }
    }finally{a.pending=false;}
  }
  function update(t,p,env={}){
    lastPlayer=p;
    if(!active)return;
    const now=performance.now(),date=Date.now();
    for(const s of sites){
      const local=visibleArea(p,s);
      if(s.patch)s.patch.visible=local;
      s.obj.visible=local&&ripe(s,date);
      if(s.obj.visible)move(s,t,env);
    }
    if(action){
      const a=action;
      if(pantry.current.fieldTool!==a.tool||resting(p)||gap(p,a.from)>60){if(!a.pending)action=null;}
      else{
        if(!a.landed&&now-a.began>=350)strike(a,p);
        if(!a.pending&&now-a.began>1040)action=null;
      }
    }
    carrier.update(p,terr.walkY?terr.walkY(p.x,p.z):terr.surfaceY(p.x,p.z),now,action);
    // The contextual button belongs to nearby people and buildings. A separate
    // tool action allows a deliberate empty swing without replacing their verb.
    const held=pantry.current.fieldTool,wrap=globalThis.document?.querySelector('.mgr-wrap');
    if(held&&!resting(p)&&wrap&&!button){
      button=document.createElement('button');button.type='button';
      button.style.cssText='position:absolute;left:50%;bottom:8px;transform:translateX(-50%);min-height:44px;z-index:3;border:1px solid #b9cec5;border-radius:16px;padding:4px 11px;background:#28595b;color:#fff9e9;touch-action:manipulation';
      button.onclick=()=>{const s=close(lastPlayer,pantry.current.fieldTool);act({site:s},lastPlayer);};wrap.append(button);
    }
    if(button){
      const verb=toolVerb(held);
      if(button.textContent!==verb)button.textContent=verb;
      button.hidden=!held||!!resting(p)||document.querySelector('#mgrTalk')?.textContent===verb;
      if(!held){button.remove();button=null;}
    }
    hollow.visible=!!digSite&&visibleArea(p,digSite)&&!ripe(digSite,date);
    spray.visible=false;
    if(show){
      const {site,began,heading,capture}=show,f=clamp((now-began)/580,0,1);
      const y=site.obj.position.y+(capture?10:2)+Math.sin(f*Math.PI*.6)*(capture?37:47);
      const pulse=clamp((now-began)/520,0,1);
      if(!capture&&pulse<1){
        spray.visible=true;spray.position.copy(site.obj.position);
        for(let i=0;i<7;i++){
          const a=i*2.4,r=(7+i*1.7)*pulse;
          grain.position.set(Math.sin(a)*r,2+(14+i)*4*pulse*(1-pulse),Math.cos(a)*r);
          grain.scale.setScalar(1-pulse*.86);grain.updateMatrix();spray.setMatrixAt(i,grain.matrix);
        }
        spray.instanceMatrix.needsUpdate=true;
      }
      present.position.set(site.wx,y,-site.wz);present.rotation.set(capture?.1:.5,heading+.45+f*.55,0);
      present.scale.setScalar(1.15+1.12*f);
      if(site.id==='ageha'){const wings=present.children[0].children;wings[1].rotation.z=-.42;wings[2].rotation.z=.42;}
      if(now-began>1900||gap(p,site)>150){show=null;present.clear();}
    }
  }
  function directions(p){
    const by=new Map();
    for(const s of sites){
      if(!ripe(s))continue;
      const kind=needs(s.id)==='net'?s.id:'fossil',d=gap(p,s.landing||s);
      if(!by.has(kind)||d<by.get(kind).d)by.set(kind,{s,d});
    }
    return Array.from(by,([kind,{s}])=>({x:(s.landing||s).x,z:(s.landing||s).z,label:guides[kind],available:()=>ripe(s),
      arrived:walker=>gap(walker,s.landing||s)<(s.landing?44:74)}));
  }
  function setActive(value){
    active=value;if(!value){button?.remove();button=null;action=null;show=null;carrier.hide();present.clear();spray.visible=false;hollow.visible=false;shell.visible=false;}
    else shell.visible=true;
  }
  const original=trial.setRodSceneActive;
  trial.setRodSceneActive=value=>{original?.(value);setActive(value);};
  signal.addEventListener('abort',()=>{
    setActive(false);delete trial.fieldGripContact;shell.removeFromParent();present.removeFromParent();spray.removeFromParent();hollow.removeFromParent();carrier.group.removeFromParent();
  },{once:true});
  return {near,act,update,directions,sites};
}
