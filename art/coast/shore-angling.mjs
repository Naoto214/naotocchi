import {mountFieldCarrier} from './field-collecting.mjs';
import {shoalSpecies,tackle} from './fish-journal.mjs';
export {shoalSpecies};
import {fish,operationId,fishingPlaces,privatePantry} from './beach-pantry.mjs';
import {catchMaterial,mountCatchEffects,closeWaterFish} from './tideline-catch.mjs';
import {mountTackleShop} from './tackle-shop.mjs';
import {makeSwimmers,swimmerDepth} from './shoal-optics.mjs';
import {startCoastGesture} from './action-pose.mjs';
import {aimLine,watchFloat,playLine,landingNotice,showCatch,walkingTool} from './shore-fishing-controls.mjs';

import {biteWindowMs,createLineContest,advanceDrawnContest,setReel} from './line-contest.mjs';

const reach=335;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));

export function fishingWater(world,M,angler,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||(!(world.harbour?.walkBeyond) && (z<0||z>world.len))||gap(angler,{x,z})>reach)return {error:'そこは竿が届かないよ。岸に近い魚影を選んでね。'};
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

// The size belongs to the visible swimmer. Combining two tides puts typical fish
// near the middle of the range and leaves record-sized individuals uncommon.
export function swimmerLength(id,positionSeed,visit=0){
  const [lo,hi]=fish[id].cm;
  const phase=positionSeed*.179+visit*1.713;
  const sample=angle=>{const n=Math.sin(angle)*43571.611;return n-Math.floor(n);};
  return Math.round(lo+(hi-lo)*(sample(phase+13.53)+sample(phase*2.37+51.09))*.5);
}
export function startFight(cm,id,assisted=true){
  return Object.assign(createLineContest(cm,fish[id].cm,tackle[id],assisted),{id});
}
// Position the mouth on the float while the fish turns and rolls to pull the line.
// The model's snout always points along local +X.
export function hookedMotion(track,seconds,running,side){
  const wave=Math.sin(seconds*3.6),beat=.5-.5*Math.cos(seconds*4.5);
  if(!running)return {offset:wave*2,dip:.8*wave,pitch:.025*wave};
  switch(track){
    case 'dive':return {offset:side*(3+beat*8),dip:-3-7*beat,pitch:.26+.22*beat};
    case 'rise':return {offset:side*6*wave,dip:1+beat*2.7,pitch:-.13-.27*beat};
    case 'leap':return {offset:side*(7+12*wave),dip:1+6*beat*beat,pitch:-.42*wave};
    case 'jet':return {offset:side*(3+16*beat**3),dip:-2*beat,pitch:.09*wave};
    case 'sweep':return {offset:side*18*wave,dip:-1-2*beat,pitch:.06*wave};
    case 'dart':return {offset:side*8*Math.sin(seconds*6),dip:-1+wave,pitch:.08*wave};
    default:return {offset:side*3*wave,dip:-3*Math.abs(Math.sin(seconds*7)),pitch:.12*wave};
  }
}
// An approach finishes on contact with the bobber and waits there for the hook.
// The curve is in real elapsed time so a brief render stall never misses a bite.
export function baitApproach(track,fraction){
  const f=clamp(fraction,0,1),smooth=v=>v*v*(3-2*v);
  if(track==='peck'||track==='jet'||track==='dive'){
    const lead=track==='peck'?.93:track==='jet'?.73:.80;
    if(f<.51)return lead*smooth(f/.51);
    if(f<.78)return lead-(track==='peck'?.065:.032)*Math.sin((f-.51)/.27*Math.PI)**2;
    return lead+(1-lead)*smooth((f-.78)/.22);
  }
  return smooth(f);
}
const nibbleHint={
  peck:'浮きがこつこつ。深く沈むまで待とう。',
  jet:'影がすっと止まった。浮きが沈んだら竿を立てよう。',
  dive:'底の影が近づいてきた。浮きの先を見てね。'
};

function rodAndFloat(T,scene,keep){
  const rod=new T.Group();rod.name='coast:borrowed-rod';scene.add(rod);
  const bamboo=keep(new T.MeshLambertMaterial({color:'#b08b54'})),ferrule=keep(new T.MeshLambertMaterial({color:'#4e5e5a'}));
  const pieces=[[0,0,0],[2,15,-12],[3,40,-33],[4,64,-60],[4,79,-86]];
  const joints=[],up=new T.Vector3(0,1,0);
  let previous=rod;
  for(let i=1;i<pieces.length;i++){
    const a=new T.Vector3(...pieces[i-1]),b=new T.Vector3(...pieces[i]),dir=b.clone().sub(a);
    const joint=new T.Group();
    if(i>1)joint.position.copy(a).sub(new T.Vector3(...pieces[i-2]));
    previous.add(joint);joints.push(joint);previous=joint;
    const g=keep(new T.CylinderGeometry(2.35-i*.46,2.75-i*.46,dir.length(),7));
    const m=new T.Mesh(g,i===1?ferrule:bamboo);
    m.position.copy(dir).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,dir.normalize());joint.add(m);
  }
  const tip=new T.Vector3(...pieces.at(-1)).sub(new T.Vector3(...pieces.at(-2)));
  const reel=new T.Mesh(keep(new T.CylinderGeometry(3.7,3.7,4,9)),ferrule);
  reel.position.set(4,13,-7);reel.rotation.z=Math.PI/2;rod.add(reel);
  const crank=new T.Group();crank.position.set(6,13,-7);rod.add(crank);
  const lever=new T.Mesh(keep(new T.BoxGeometry(1.8,4,1.3)),ferrule);lever.position.y=2;crank.add(lever);
  const knob=new T.Mesh(keep(new T.SphereGeometry(1.8,6,4)),bamboo);knob.position.set(1,4,0);crank.add(knob);
  const float=new T.Group();float.name='coast:fishing-float';scene.add(float);
  const rings=[[.25,-9],[1.1,-8],[1.6,-4],[3.2,-2.5],[3.8,.5],[3.5,2.6],[2,4.4],[.95,5.2],[.95,7.5],[1.2,7.8],[1.2,12],[.5,12.5]];
  const hull=keep(new T.LatheGeometry(rings.map(([radius,y])=>new T.Vector2(radius,y)),12));
  const colors=[],paint=new T.Color(),vertices=hull.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i);
    paint.set(y>7.6?'#f4cd88':y>4.6?'#364951':y>2.5?'#fff1d5':y>-.5?'#d77c51':'#7f624c');
    colors.push(paint.r,paint.g,paint.b);
  }
  hull.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const wood=keep(new T.MeshLambertMaterial({vertexColors:true})),nightTip={value:0};
  wood.onBeforeCompile=shader=>{
    shader.uniforms.nightTip=nightTip;
    shader.vertexShader='varying float antenna;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nantenna=smoothstep(7.45,8.1,position.y);');
    shader.fragmentShader='varying float antenna;uniform float nightTip;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.46,.53,.23)*antenna*nightTip;');
  };
  float.add(new T.Mesh(hull,wood));
  const ring=new T.Mesh(keep(new T.RingGeometry(.90,1,32,1,.34,5.65)),
    keep(new T.MeshBasicMaterial({color:'#b9d6ca',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})));
  ring.name='coast:float-ripple';ring.rotation.x=-Math.PI/2;ring.renderOrder=5;scene.add(ring);
  const coords=new T.Float32BufferAttribute(9*3,3).setUsage(T.DynamicDrawUsage);
  const geo=keep(new T.BufferGeometry());geo.setAttribute('position',coords);
  const line=new T.Line(geo,keep(new T.LineBasicMaterial({color:'#e6e0bd',transparent:true,opacity:.86})));
  line.name='coast:running-line';line.frustumCulled=false;scene.add(line);
  const start=new T.Vector3(),end=new T.Vector3(),surfaceEnd=new T.Vector3(),socket=new T.Vector3(),gripOffset=new T.Vector3();
  const localGrip=new T.Vector3(1,7.5,-6);
  let slack=1,flight=1,lastRig,gripBone,gripFloor=0;
  function stow(){
    rod.visible=false;line.visible=false;float.visible=false;ring.visible=false;
  }
  stow();
  function trace(){
    if(!line.visible)return;
    joints.at(-1).localToWorld(start.copy(tip));
    float.position.lerpVectors(start,surfaceEnd,flight);
    float.position.y+=Math.sin(Math.PI*flight)*24;
    end.copy(float.position);end.y+=3.5;
    for(let i=0;i<9;i++){
      const f=i/8,sag=Math.sin(f*Math.PI)*slack*11*flight;
      coords.setXYZ(i,start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f-sag,start.z+(end.z-start.z)*f);
    }
    coords.needsUpdate=true;
  }
  function fitGrip(rig,onContact){
    if((!rod.visible&&!onContact)||!rig)return;
    if(lastRig!==rig){
      lastRig=rig;gripBone=null;
      if(rig.meta.handEnds?.right && rig.bones.armR){
        // Keep the cane in its own hand.
        const otherHand=rig.meta.hold==='cane' && rig.bones.armL && rig.meta.handEnds.left;
        gripBone=otherHand?rig.bones.armL:rig.bones.armR;
        socket.fromArray(otherHand||rig.meta.handEnds.right);
      }else{
        // Match the mouth on the posed model's own projected face. A bird,
        // kitten and tall adult need different grip heights and forward offsets.
        const face=rig.faces[0],spec=[].concat(rig.tpl.rig.faceSpec)[0];
        const decal=face?.decal,uv=decal?.geometry.attributes.uv,pos=decal?.geometry.attributes.position;
        if(pos&&uv){
          const mouthV=1-(spec.layout?.mouthY??82)/128;
          let nearest=0,best=Infinity;
          const indices=decal.geometry.index;
          for(let j=0;j<(indices?.count??uv.count);j++){
            const i=indices?indices.getX(j):j;
            const d=(uv.getX(i)-.5)**2+(uv.getY(i)-mouthV)**2;
            if(d<best){nearest=i;best=d;}
          }
          gripBone=decal;socket.fromBufferAttribute(pos,nearest);
        }else if(face?.feats?.mouths?.small){
          gripBone=face.feats.mouths.small;socket.set(0,0,0);
        }
      }
    }
    if(!gripBone)return;
    gripBone.localToWorld(rod.position.copy(socket));
    if(onContact)onContact(rod.position);
    if(!rod.visible)return;
    gripOffset.copy(localGrip).applyQuaternion(rod.quaternion);
    // A low rosette or larva grips nearer the butt of the cork, even during
    // a stroke. Keep the same mouth contact and leave room for the ferrule.
    const allowance=Math.max(0,rod.position.y-gripFloor-2.6);
    if(gripOffset.y>allowance)gripOffset.multiplyScalar(allowance/gripOffset.y);
    rod.position.sub(gripOffset);
    trace();
  }
  function draw(player,y,gesture,target,t,strain,phase,env,now){
    if(!gesture){stow();return;}
    const transferred=gesture.kind==='land' && target?.landed && now-gesture.began>900;
    rod.visible=!transferred;line.visible=!!target&&!transferred;float.visible=line.visible&&!target?.landed;
    const seconds=Math.max(0,(now-gesture.began)/1000),kind=gesture.kind;
    gripFloor=y;
    const beat=(duration)=>Math.sin(Math.PI*clamp(seconds/duration,0,1));
    const castSwing=kind==='cast'?(seconds<.17?.50*beat(.17):-.36*Math.sin(Math.PI*clamp((seconds-.17)/.41,0,1))):0;
    const lift=kind==='hook'?.63*beat(.62):kind==='land'?.49*beat(1.3):kind==='reel'?.15*beat(.52):kind==='give'?-.17*beat(.55):0;
    const yaw=gesture.heading??player.heading??0;
    rod.position.set(player.x+Math.cos(yaw)*9+Math.sin(yaw)*26,y+39,-player.z+Math.sin(yaw)*9-Math.cos(yaw)*26);
    // Rest a carried pole up and out beside the cheek. In a fight the tip drops
    // forward while the rigid cork grip keeps the same contact on the character.
    if(kind==='carry')rod.rotation.set(.60,-yaw+.54,-.18,'YXZ');
    else rod.rotation.set(-.17+castSwing+lift+strain*.08,-yaw,.07,'YXZ');
    for(let i=1;i<joints.length;i++)joints[i].rotation.x=-strain*(.062+.064*i)-lift*.045*i;
    crank.rotation.x=kind==='reel'?Math.PI*2*clamp(seconds/.48,0,1):0;
    flight=kind==='cast'?clamp((seconds-.16)/.39,0,1):1;
    ring.visible=float.visible&&flight===1;
    if(!target)return;
    slack=phase==='fight'?2.8*(1-strain)**1.65:1-strain;
    surfaceEnd.set(target.x,target.y??(3.2+Math.sin(t*3.2)*1.4-strain*4),-target.z);
    nightTip.value=env.time==='night'?.83:env.time==='evening'?.20:0;
    if(ring.visible){
      const bite=phase==='bite',cycle=(t*(bite?.84:.52))%1;
      const surface=2.2+Math.sin(target.x*.009-target.z*.004+t);
      ring.position.set(target.x,surface+1.8,-target.z);
      ring.rotation.z=t*.12;ring.scale.setScalar(4+(bite?17:10)*cycle);
      ring.material.opacity=(bite?.48:.24)*Math.sin(cycle*Math.PI);
    }
    trace();
  }
  return {stow,draw,fitGrip};
}

// One instanced silhouette draw for the nearby water. Each fish has a fixed
// home in the chart: walking alongshore reveals the next school in its place.
export function makeShoals(T,scene,keep,world,M){
  const {mesh,forms,light}=makeSwimmers(T,keep,56);scene.add(mesh);
  const closeSchool=closeWaterFish(T,scene,keep);
  const pose=new T.Object3D(),dockSpots=[],bands=new Map();
  const {fishingPier,dock}=world.harbour;
  for(const d of [fishingPier,dock].filter(Boolean)){
    for(let i=0;i<10;i++){
      const z=d.z+(i%2?1:-1)*(d.halfWidth+51+(i%3)*19);
      dockSpots.push({x:d.end+75+Math.floor(i/2)*91,z,seed:17*i,phase:2.1*i});
    }
  }
  const skinBySpecies={hirame:1,kisu:1,kasago:1,ika:2,saba:3,iwashi:3,aji:3,tachiuo:3};
  const formsBySpecies={hirame:1,ika:2,kisu:3,iwashi:3,tachiuo:3,saba:3,suzuki:3,kasago:4,mebaru:4,kawahagi:4};
  // A passage changes on a subsequent visit to the beach, never while aiming at a visible fish.
  const visit=Math.floor(Date.now()/900000);
  const landedSpots=new Map();
  let commotion=null;
  // Remember only recent catches, including when the player briefly leaves the local shore band.

  function taken(spot,t,player=spot){
    commotion={x:player.x,z:player.z,at:performance.now(),cooling:null};
    if(landedSpots.size>=56)landedSpots.delete(landedSpots.keys().next().value);
    landedSpots.set(spot.key,t);
  }
  const samples=Array.from({length:56},()=>({}));
  const active=[],nearby=[];let lastBand=null;
  function nearbyShore(centre){
    if(centre===lastBand)return;lastBand=centre;
    nearby.length=0;nearby.push(...dockSpots);
    for(const n of bands.keys())if(Math.abs(n-centre)>4)bands.delete(n);
    for(let band=centre-4;band<=centre+4;band++){
      if(!bands.has(band)){
        const group=[];
        for(let j=0;j<2;j++){
          const seed=band*17+j*7,z=band*165+32+j*21;
          if(!world.harbour.walkBeyond && (z<0||z>world.len))continue;
          const across=48+((band%4+4)%4)*12+j*96;
          const x=M.shoreX(world,z)-across,phase=seed*1.63;
          group.push({x,z,seed,phase});
          // Along open stretches small silver fish travel together. Each
          // follower is separately hookable and keeps its own escape response.
          if(j===0 && band%3===0)for(const follower of [-1,1]){
            group.push({x:x-16+3*follower,z:z+follower*18,seed,
              phase:phase+follower*.32,follower:true});
          }
        }
        bands.set(band,group);
      }
      nearby.push(...bands.get(band));
    }
  }
  let lastFoot;
  function update(t,player,env,reserved,celebrating=false){
    let retreat=0;
    if(commotion){
      const now=performance.now();
      if(!celebrating)commotion.cooling??=now;
      const fade=commotion.cooling===null?1:Math.max(0,1-(now-commotion.cooling)/2400);
      retreat=Math.min(1,(now-commotion.at)/950)*fade;
      if(!fade)commotion=null;
    }
    let changedForms=false;
    active.length=0;light(t,env);
    const foot=player.coastFoot;
    const splash=foot!==lastFoot && foot?.wet && player.deckHeight==null;
    lastFoot=foot;
    if((!world.harbour.walkBeyond && (player.z<0||player.z>world.len)) || Math.abs(player.x-M.shoreX(world,player.z))>1050){
      mesh.visible=false;mesh.count=0;closeSchool(active,player,env,t);return;
    }
    nearbyShore(Math.floor(player.z/165));
    for(const spot of nearby){
      if(spot===reserved || Math.abs(spot.z-player.z)>560 || Math.abs(spot.x-player.x)>590)continue;
      if(!spot.water){spot.water=fishingWater(world,M,spot,spot.x,spot.z);spot.key=spot.x+','+spot.z;}
      const takenAt=landedSpots.get(spot.key);
      if(takenAt!==undefined && t-takenAt<65)continue;
      if(takenAt!==undefined && t-takenAt>=65){spot.returnedAt=takenAt;landedSpots.delete(spot.key);}
      if(spot.water.error)continue;
      const id=shoalSpecies(spot.water.zone,env,spot.seed+(visit%12)+(spot.returnedAt===undefined?0:1)),form=formsBySpecies[id]||0;
      if(spot.follower && id!=='iwashi' && id!=='aji' && id!=='saba')continue;
      const trait=tackle[id],phase=t*trait.pace+spot.phase;
      // Bottom dwellers pause to browse. A squid coasts, then jets mantle-first
      // through the long side of its loop. Fast schooling fish keep formation.
      const surge=trait.track==='jet'?.91:form===1||form===4?.74:id==='tachiuo'?.52:.24;
      const a=phase+surge*Math.sin(phase);
      const sweep=form===1?10:form===4?14:trait.track==='jet'?26:form===3?31:23;
      const side=form===1?6:id==='tachiuo'?6:13;
      let x=spot.x+sweep*Math.sin(a),z=spot.z+side*Math.cos(a)+3*Math.sin(2*a);
      const rate=trait.pace*(1+surge*Math.cos(phase));
      let vx=rate*sweep*Math.cos(a),vz=rate*(-side*Math.sin(a)+6*Math.cos(2*a));
      if(splash && (spot.dashedAt===undefined || t-spot.dashedAt>1.6)){
        const dx=x-foot.x,dz=z-foot.z,d=Math.hypot(dx,dz);
        if(d<82){
          // Flee a nearby splash in a short arc out to water. A dry foot,
          // a still angler, and a rod above a pier leave this shoal alone.
          const distance=(1-d/82)*(form===1?20:35);
          spot.dashedAt=t;spot.dashX=-Math.max(.28,Math.abs(dx)/(d||1))*distance;
          spot.dashZ=dz/(d||1)*distance;
        }
      }
      const u=(t-spot.dashedAt)/1.6;
      if(u>=0 && u<1){
        const back=1-u,offset=9.4815*u*back**3,velocity=9.4815/1.6*back**2*(1-4*u);
        x+=spot.dashX*offset;z+=spot.dashZ*offset;
        vx+=spot.dashX*velocity;vz+=spot.dashZ*velocity;
      }
      if(commotion && retreat>0){
        const distance=Math.hypot(spot.x-commotion.x,spot.z-commotion.z);
        // The landing splash sends nearby shoalmates out to deeper water,
        // away from the held catch. They circle back after the photograph.
        if(distance<245){
          const away=retreat*Math.min(1,(245-distance)/65);
          x-=away*177;z+=away*(spot.z>commotion.z?48:-48);vx-=away*20;
        }
      }
      const depth=M.coastWadeDepth(world,x,z);
      if(depth<6)continue;
      const length=(id==='tachiuo'?1.86:id==='iwashi'?.73:id==='suzuki'||id==='saba'?1.32:id==='kasago'?.88:1)*(spot.follower?.83:1);
      if(spot.lengthFor!==id || spot.lastPass!==spot.returnedAt){
        spot.lengthFor=id;spot.lastPass=spot.returnedAt;
        spot.cm=swimmerLength(id,spot.phase+spot.x*.1,visit+(spot.returnedAt||0));
      }
      const [lo,hi]=fish[id].cm,individual=spot.cm/((lo+hi)/2);
      const below=swimmerDepth(id,depth,phase);
      pose.position.set(x,2.2-below,-z);
      const pitch=id==='mebaru'?.14+.11*Math.cos(phase):id==='tachiuo'?.19*Math.cos(phase):id==='kawahagi'?-.18* Math.sin(phase)**2:0;
      const roll=form===1?0:.11*Math.sin(a+spot.phase);
      pose.rotation.set(roll,Math.atan2(vz,vx)+(id==='ika'?Math.PI:0),pitch,'YXZ');
      pose.scale.set(length*individual,1,(id==='tachiuo'?.65:id==='kurodai'?1.15:1)*individual);pose.updateMatrix();
      const skin=skinBySpecies[id]||0;
      mesh.setMatrixAt(active.length,pose.matrix);
      const sample=samples[active.length];
      sample.roll=roll;sample.pitch=pitch;sample.form=form;sample.skin=skin;sample.bottom=2.2-depth;
      sample.x=x;sample.z=z;sample.y=pose.position.y;sample.yaw=pose.rotation.y;sample.id=id;sample.cm=spot.cm;sample.spot=spot;sample.water=spot.water;
      active.push(sample);
      if(active.length===56)break;
    }
    closeSchool(active,player,env,t);
    for(let i=0;i<active.length;i++){
      const f=active[i],skin=f.skin+(f.detailed?8:0);
      if(forms.getX(i)!==f.form||forms.getY(i)!==skin){forms.setXY(i,f.form,skin);changedForms=true;}
      if(f.detailed){
        // The compact far silhouette doubles as the shadow on the sea floor.
        mesh.getMatrixAt(i,pose.matrix);
        pose.matrix.elements[13]=f.bottom+.75;
        mesh.setMatrixAt(i,pose.matrix);
      }
    }
    mesh.count=active.length;mesh.visible=mesh.count>0;
    if(mesh.visible){
      mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,16*mesh.count);mesh.instanceMatrix.needsUpdate=true;
      if(changedForms){forms.clearUpdateRanges();forms.addUpdateRange(0,mesh.count*forms.itemSize);forms.needsUpdate=true;}
    }
  }
  return {update,taken,active,nearest(target){
    let found=null,distance=95;
    for(const f of active){
      const d=gap(f,target);
      if(d>=distance)continue;
      // Two pools on either side of the dry jetty can be closer than a cast;
      // the swimmer needs a submerged route from its actual shadow to the float.
      let clear=true;
      for(let length=14;length<d;length+=14){
        const fraction=length/d;
        if(M.coastWadeDepth(world,f.x+(target.x-f.x)*fraction,f.z+(target.z-f.z)*fraction)<6){clear=false;break;}
      }
      if(clear){found=f;distance=d;}
    }
    return found;
  }};
}

// Borrowing and carrying are distinct persisted choices. A fishing encounter can
// close (or move to another chart) without putting away a manually equipped rod.
function carryController(pantry,signal,extras=()=>({}),startAtWater){
  let button=null,activeScene=true;
  const carry={kind:'carry',began:0,heading:0};
  async function setEquipped(value){
    if(signal.aborted||!activeScene)return {ok:false};
    const state=pantry.refresh();
    if(value&&!state.rod)return {ok:false,message:'釣具屋で竿を借りてね。'};
    if(!!state.rodEquipped===value)return {ok:true};
    const receipt=await pantry.commit({kind:'equip-rod',equipped:value},operationId());
    return receipt;
  }
  globalThis.addEventListener?.('meguru-beach-ready-rod',e=>{
    if(!activeScene)return;
    Object.assign(e.detail,extras());
    if(!pantry.current.rod)return;
    Object.assign(e.detail,{equipped:!!pantry.current.rodEquipped,equip:()=>setEquipped(true),stow:()=>setEquipped(false)});
  },{signal});
  signal.addEventListener('abort',()=>{button?.close();button=null;},{once:true});
  return {setEquipped,setActive(value){
    activeScene=value;
    if(!value){button?.close();button=null;}
  },frame(player,active,now,atWater=false){
    if(!activeScene)return null;
    const equipped=pantry.current.rod && pantry.current.rodEquipped;
    if(equipped&&!active&&!button)button=walkingTool(globalThis.document?.querySelector('.mgr-wrap'),()=>setEquipped(false),startAtWater);
    if((!equipped||active)&&button){button.close();button=null;}
    button?.shore(atWater&&!player.coastBedRest&&!player.coastFireSeat&&!player.coastDiningSeat);
    if(!equipped || player.coastBedRest || player.coastBedRise || player.coastFireSeat || player.coastDiningSeat)return null;
    carry.heading=player.heading;carry.began=now;return carry;
  }};
}

export function mountTravellingRod(T,scene,keep,trial,signal,footHeight){
  const pantry=privatePantry(),carry=carryController(pantry,signal),field=mountFieldCarrier(T,scene,keep,pantry);
  let roomActive=true;
  let gear=null;
  const fit=rig=>gear?.fitGrip(rig,field.contact());
  trial.fitRodGrip=fit;trial.setRodSceneActive=active=>{roomActive=active;carry.setActive(active);if(!active){gear?.stow();field.hide();}};
  signal.addEventListener('abort',()=>{gear?.stow();field.group.removeFromParent();if(trial.fitRodGrip===fit){delete trial.fitRodGrip;delete trial.setRodSceneActive;}},{once:true});
  return {update(t,player,env){
    const now=performance.now(),pose=carry.frame(player,false,now);
    if(roomActive)field.update(player,footHeight(player),now);
    if(!pose){
      if(field.group.visible&&!gear)gear=rodAndFloat(T,scene,keep);
      gear?.stow();return;
    }
    if(!gear)gear=rodAndFloat(T,scene,keep);
    gear.draw(player,footHeight(player),pose,null,t,0,'carry',env,now);
  }};
}

export function mountShoreAngling(T,scene,world,M,terrain,keep,trial,pantry,signal,announce,record){
  const h=world.harbour,shop=h.artStudy.tackleShop;
  const kiosk=mountTackleShop(T,scene,terrain,keep,shop);
  const gear=rodAndFloat(T,scene,keep);
  const shoals=makeShoals(T,scene,keep,world,M);
  const skin=catchMaterial(T,keep),catchMat=skin.mat;
  const animal=new T.Mesh(keep(new T.BufferGeometry()),catchMat);animal.visible=false;animal.name='coast:hooked-fish';scene.add(animal);
  const effects=mountCatchEffects(T,scene,keep,animal,skin,terrain,trial,signal,(x,z)=>M.coastWadeDepth(world,x,z));
  trial.fitRodGrip=rig=>gear.fitGrip(rig,effects.holding?effects.socket:trial.fieldGripContact?.());
  let cast=null,aim=null,watch=null,play=null,landed=null,player=null,env={},saving=false,waterClock=0;
  const wrap=()=>globalThis.document?.querySelector('.mgr-wrap');
  const options={assisted:true};
  let liftPanel=null,resultPanel=null,preparing=false,activeScene=true;
  const carry=carryController(pantry,signal,()=>({
    use:player && !player.coastBedRest && nearWater(player)?()=>act('line-aim'):undefined,
    canRelease:()=>!!player && nearWater(player) && !!effects.releaseWater(player),
    released:id=>{if(player && nearWater(player))effects.release(id,player,footHeight(player));}
  }),()=>act('line-aim'));
  const footHeight=p=>terrain.walkY?terrain.walkY(p.x,p.z):
    (M.harbourDeckY(M.pierAtZ(h,p.z),p.x,p.z)??terrain.surfaceY(p.x,p.z));
  const pointAtShop=p=>Math.abs(p.x-shop.x)<shop.width*.5+16 && p.z>shop.z+shop.depth*.5-3 && p.z<shop.z+shop.depth*.5+90;
  function nearWater(p){
    if(!h.walkBeyond && (p.z<0 || p.z>world.len))return false;
    const bank=M.shoreX(world,p.z);
    return p.x<bank+130 || M.harbourDeckY(M.pierAtZ(h,p.z),p.x,p.z)!==null;
  }
  let gesture=null,origin=null;
  function pose(kind,target){
    const heading=target?Math.atan2(target.x-player.x,target.z-player.z):gesture?.heading??player.heading??0;
    startCoastGesture(player,kind,heading);gesture=player.coastGesture;
  }
  function cancel(){
    if(gesture && player?.coastGesture===gesture)delete player.coastGesture;
    gesture=null;origin=null;gear.stow();effects.clear();delete trial.catchPortrait;
    liftPanel?.close();liftPanel=null;resultPanel?.close();resultPanel=null;
    cast=null;landed=null;animal.visible=false;aim?.close();aim=null;watch?.close();watch=null;play?.close();play=null;
  }
  trial.setRodSceneActive=active=>{activeScene=active;carry.setActive(active);if(!active)cancel();};
  signal.addEventListener('abort',()=>{cancel();delete trial.fitRodGrip;delete trial.setRodSceneActive;},{once:true});
  globalThis.addEventListener?.('meguru-beach-open-sheet',cancel,{signal});
  globalThis.document?.addEventListener?.('visibilitychange',()=>{
    if(!cast)return;
    const now=performance.now();
    if(cast.phase==='fight')cast.fightAt=now;
    if(cast.phase==='bite')cast.biteFrame=now;
  },{signal});
  function approach(f){
    cast.swimmer={...f};cast.begin=performance.now();cast.phase='approach';
    cast.cm=f.cm;effects.choose(f.id,cast.cm);
    cast.jaw=animal.geometry.userData.jawX*animal.scale.x;
    cast.side=f.spot.seed%2?1:-1;
    cast.lastVisual=cast.begin;cast.heading=f.yaw;cast.pullVisual=0;cast.sideVisual=0;cast.dipVisual=0;
    animal.position.set(f.x,f.y,-f.z);
    const patience=tackle[f.id].track;
    cast.approachMs=1350+gap(f,cast)*19+(patience==='peck'?1300:patience==='dive'||patience==='jet'?850:300);
  }
  function begin(target){
    aim?.close();aim=null;
    if(signal.aborted||!pantry.refresh().rod || !nearWater(player)){cancel();return;}
    pose('cast',target);effects.sound('cast');
    cast={...target,origin:{x:player.x,z:player.z},phase:'wait',begin:performance.now(),castFrame:0,token:operationId(),env:{season:env.season,time:env.time,weather:env.weather}};
    const visible=shoals.nearest(target);
    if(visible)approach(visible);
    watch=watchFloat(wrap(),()=>act('line-hook'),cancel,signal);
    watch.update('wait');
  }
  async function land(current){
    if(saving || current!==cast)return;
    saving=true;play?.close();play=null;cast.phase='saving';
    const id=current.swimmer.id;
    const result=await pantry.commit({kind:'catch',species:id,cm:current.cm,...current.env,place:current.place,habitat:current.swimmer.water.zone},current.token);
    saving=false;
    if(signal.aborted)return;
    if(result.ok){
      shoals.taken(current.swimmer.spot,waterClock,player);
      record(fish[id].name);
      if(current===cast){
        pose('land',current);
        const at=performance.now();
        const portrait={species:id,name:fish[id].name,cm:current.cm,first:!!result.firstCatch,best:!!result.newBest};
        landed={at,portrait,receipt:result};
        effects.rise(id,current.cm,player,gesture.heading,footHeight(player),at,portrait);
        effects.sound('win');cast=null;
        liftPanel=landingNotice(wrap(),cancel,signal);

      }
    }else if(current===cast){cancel();announce(result.message);}
  }
  function move(which,input){
    if(!cast||cast.phase!=='fight'||saving)return;
    const fight=cast.fight;
    if(setReel(fight,which,input)){
      pose(which==='wind'?'reel':'give',cast);
      effects.sound(which,fight.power);fight.lastStroke=performance.now();
    }
    play?.update(fight);
  }
  function escapeLine(message){
    effects.sound('lost');cancel();announce(message);
  }
  function near(p,onlyActive=false){
    if(!activeScene||!p||p.coastBedRest)return null;
    const item=(beach,label,hint)=>({beach,label,hint});
    if(aim)return item('line-cancel','ねらいをやめる','魚影のそばの水面にタップしてね。');
    if(cast){
      if(cast.phase==='bite')return item('line-hook','竿を立てる','浮きが沈んだ！ 竿を立てて針にかけよう。');
      if(cast.phase==='fight')return item('line-cancel','釣りをやめる','魚の動きを見て、巻いたり糸を送ったりしよう。');
      return item('line-cancel','糸を巻き戻す',cast.phase==='approach'?(cast.nibble||'魚が寄ってきた。浮きが沈むのを待とう。'):'流れてくる魚を待つか、魚影のそばに投げ直そう。');
    }
    if(landed)return item('line-cancel','散歩をつづける','釣れた魚といっしょに写真が撮れるよ。');
    if(onlyActive)return null;
    if(pointAtShop(p))return item('rod',pantry.current.rod?'釣具店で竿を返す':'釣具店で竿を借りる','しおかぜ釣具店。無料の竿を借りて好きな水辺まで運べるよ。');
    if(nearWater(p)&&pantry.current.rod)return item('line-aim','水面に糸を垂らす','泳ぐ魚影を見つけたら、そばの水面に糸を垂らそう。');
    if(nearWater(p)&&gap(p,h.artStudy.fishing)<100)return item('line-guide','釣具店への案内','桟橋を浜へ戻って右手。青と生成りのひさしが釣具店だよ。');
    return null;
  }
  const projection=new T.Vector3(),anglerProjection=new T.Vector3();
  function seesWater(camera,x,z,height=2.2){
    const eye=camera.position,dx=x-eye.x,dz=z+eye.z;
    const steps=Math.ceil(Math.hypot(dx,dz)/22);
    for(let i=1;i<steps;i++){
      const f=i/steps,px=eye.x+dx*f,pz=-eye.z+dz*f;
      const rayY=eye.y+(height-eye.y)*f;
      if(terrain.surfaceY(px,pz)>rayY+1 ||
         (M.reefShelfY(world,px,pz)??-Infinity)>rayY+1 ||
         (M.harbourDeckY(M.pierAtZ(h,pz),px,pz)??-Infinity)>rayY+1)return false;
    }
    return true;
  }
  function followHookedFish(now,feet){
    const panel=play||watch;
    if(!panel || !cast || (cast.phase!=='bite' && cast.phase!=='fight'))return;
    const camera=trial.camera;
    const body=animal.position;
    // Match the fish shader's apparent underwater depth. At the bite the
    // player's attention is on the dipping float; afterwards follow the body.
    if(cast.phase==='bite')projection.set(cast.float.x,2.2,-cast.float.z);
    else projection.set(body.x,body.y+Math.max(0,2.2-body.y)*.28,body.z);
    if(now>=(cast.sightAt??0)){
      cast.inSight=seesWater(camera,projection.x,-projection.z,Math.max(2.2,projection.y));
      cast.sightAt=now+140;
    }
    if(!cast.inSight){panel.follow(null);return;}
    anglerProjection.set(player.x,feet+40,-player.z).project(camera);
    panel.follow(projection.project(camera),anglerProjection.x);
  }
  function visibleShadow(key){
    const camera=trial.camera;
    let best=null,score=Infinity;
    for(const f of shoals.active){
      if(key && f.spot.key!==key || gap(f,player)>reach-5)continue;
      projection.set(f.x,2.2+(f.y-2.2)*.72,-f.z).project(camera);
      const {x,y,z}=projection;
      if(z<0||z>1||Math.abs(x)>.83||y<-.62||y>.33)continue;
      const rank=x*x+(y+.11)**2;
      if(rank>=score || !seesWater(camera,f.x,f.z))continue;
      best={key:f.spot.key,x:f.x,z:f.z,u:(1+x)/2,v:(1-y)/2};score=rank;
    }
    return best;
  }
  function startAim(){
      if(signal.aborted||!activeScene||aim||cast||landed||!player||!nearWater(player)||!pantry.current.rodEquipped||!wrap())return;
      const camera=trial.camera;
      camera.getWorldDirection(projection);
      origin={x:player.x,z:player.z};
      pose('aim',{x:player.x+projection.x,z:player.z-projection.z});
      aim=aimLine(T,wrap(),camera,(x,z)=>{
        const water=fishingWater(world,M,player,x,z);
        if(water.error)return water;
        if(!seesWater(camera,x,z))return {error:'手前に岩や桟橋があるよ。見えている水面に垂らそう。'};
        if(options.assisted){
          const swimmer=shoals.nearest(water);
          if(swimmer && gap(swimmer,water)<29)water.key=swimmer.spot.key;
        }
        return water;
      },visibleShadow,begin,cancel,signal,options);
  }
  function act(action){
    if(action==='line-guide')return '桟橋を浜へ歩いて右手、浜辺の家と桟橋の間に「しおかぜ釣具店」があるよ。竿は無料だよ。';
    if(action==='line-cancel'){cancel();return 'そっと糸を巻き戻した。';}
    if(action==='line-aim'){
      if(aim||cast||landed||preparing)return;
      if(!player||!pantry.refresh().rod||!nearWater(player)||!trial.camera||!wrap())return '釣具店で竿を借りて水際に立ってみよう。';
      if(pantry.current.rodEquipped){startAim();return;}
      preparing=true;
      carry.setEquipped(true).then(result=>{if(result.ok)startAim();else if(result.message)announce(result.message);}).finally(()=>{preparing=false;});
      return;
    }
    if(action==='line-hook'&&cast){
      if(cast.phase==='wait'||cast.phase==='approach'){
        if(options.assisted)return;
        escapeLine('浮きがしずんだら ↓ でひこう。もう一度なげられるよ。');return;
      }
      if(cast.phase!=='bite')return;
      pose('hook',cast);effects.sound('hook');
      watch?.close();watch=null;cast.phase='fight';cast.fight=startFight(cast.cm,cast.swimmer.id,options.assisted);
      cast.fightAt=performance.now();
      // The matching hook press also starts the first wind in assisted play.
      if(options.assisted)setReel(cast.fight,'wind');
      play=playLine(wrap(),move,cancel,signal,options.assisted);play.update(cast.fight);
    }
  }
  function update(t,p,environment){
    player=p;env=environment;waterClock=t;
    kiosk.visible=gap(player,shop)<2600;
    if(gesture && (!pantry.current.rod||!nearWater(p)||p.coastBedRest||p.coastBedRise||p.coastDiningSeat||p.coastFireSeat||
       p.coastGesture!==gesture||gap(p,origin)>8))cancel();
    shoals.update(t,p,env,cast?.swimmer?.spot,!!landed);
    const now=performance.now();
    aim?.follow(now);
    const feet=footHeight(p);
    if(cast){
      effects.castView(cast,now);
      // First use can compile the swimmer's material on a slow GPU. Make the
      // preparation and forward stroke land on drawn frames before retiring
      // the short clip. The bite window and accepted reel inputs keep their clocks.
      if(gesture?.kind==='cast' && cast.castFrame<2){
        const elapsed=now-gesture.began;
        if(cast.castFrame===0 && elapsed>=85){
          if(elapsed>122)gesture.began=now-100;
          cast.castFrame=1;
        }else if(cast.castFrame===1 && elapsed>=320){
          if(elapsed>390)gesture.began=now-345;
          cast.castFrame=2;
        }
      }
      if(cast.phase==='fight'){
        const fight=cast.fight;
        // Do not advance several seconds of peril for a single dropped frame.
        // The player must be able to see a turn before being asked to answer it.
        const dt=globalThis.document?.hidden?0:Math.max(0,(now-cast.fightAt)/1000);cast.fightAt=now;
        const outcome=advanceDrawnContest(fight,dt);
        if(outcome==='playing' && fight.control==='wind' && now-(fight.lastStroke??now)>720){
          pose('reel',cast);fight.lastStroke=now;
        }
        if(outcome==='landed')land(cast);
        else if(outcome==='snapped'||outcome==='slipped'){
          escapeLine(outcome==='snapped'?'ぷつん！ 糸が切れたよ。魚が走ったら ↑ でゆるめよう。':'糸がたるんで魚が逃げたよ。魚が休んだら ↓ でひこう。');
          return;
        }else play?.update(fight);
      }
      if(cast.phase==='bite'){
        if(!globalThis.document?.hidden)cast.biteRemaining-=Math.min(650,Math.max(0,now-cast.biteFrame));
        cast.biteFrame=now;
        if(cast.biteRemaining<=0){escapeLine('魚がえさをはなしたよ。つぎは浮きがしずんだら ↓ でひこう。');return;}
      }
      if(cast.phase==='wait'){
        const arriving=shoals.nearest(cast);
        if(arriving)approach(arriving);
        else if(now-cast.begin>11500){cancel();announce('ここには魚が寄らなかった。泳いでいる影の近くを試そう。');}
      }
      if(cast?.swimmer){
        const f=cast.swimmer,track=tackle[f.id].track;
        const approachTime=Math.min(1,(now-cast.begin)/cast.approachMs);
        const progress=baitApproach(track,approachTime);
        cast.nibble=approachTime>.48&&approachTime<1?nibbleHint[track]:null;
        const yaw=Math.atan2(cast.z-f.z,cast.x-f.x);
        if(cast.phase==='approach'&&progress===1){
          cast.phase='bite';cast.biteFrame=now;
          cast.biteRemaining=biteWindowMs(tackle[f.id],options.assisted);
          effects.sound('bite');
        }
        if(watch)watch.update(cast.phase,cast.nibble);
        const fight=cast.fight,active=fight?.running;
        const motion=hookedMotion(track,t,active,cast.side);
        const scale=.78+Math.min(.78,cast.cm/95);
        motion.offset*=scale;
        if(active && track==='leap'){
          const breach=Math.max(0,Math.sin(t*4.5-.65));
          motion.dip+=breach*breach*24*scale;
          motion.pitch-=.38*Math.cos(t*4.5-.65)*breach;
        }
        const dt=Math.max(0,(now-cast.lastVisual)/1000);
        cast.lastVisual=now;
        const follow=1-Math.exp(-dt*6);
        // Ease the distance and heading separately. A reel movement on a long cast
        // draws the line tight and the swimmer follows it instead of teleporting.
        cast.pullVisual+=((fight?.progress||0)-cast.pullVisual)*follow;
        cast.sideVisual+=((fight?motion.offset:0)-cast.sideVisual)*follow;
        const pull=cast.pullVisual,sideStep=cast.sideVisual;
        const toward=Math.atan2(p.z-cast.z,p.x-cast.x);
        let x=cast.x+(p.x-cast.x)*pull*.61-sideStep*Math.sin(toward);
        let z=cast.z+(p.z-cast.z)*pull*.61+sideStep*Math.cos(toward);
        // Once the leader touches the shallow lip, lift the fish there. Reeling
        // from a dry bank must not drag the animal through the dry beach.
        if(M.coastWadeDepth(world,x,z)<6){x=cast.float?.x??cast.x;z=cast.float?.z??cast.z;}
        const surface=3.2+Math.sin(t*3.2)*1.1;
        const nibble=cast.phase==='approach' && progress>.86 ? Math.sin(approachTime*(track==='peck'?53:27))**2*(track==='peck'?3:1.6) : 0;
        const dip=fight?motion.dip:(cast.phase==='bite'?-4:-nibble);
        cast.dipVisual+=(dip-cast.dipVisual)*follow;
        const y=surface+cast.dipVisual;
        cast.float={x,z,y};
        const desired=fight?toward+(active?.55*Math.sin(t*3)*cast.side:0):yaw;
        const diff=desired-cast.heading;
        cast.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*follow;
        const turning=cast.heading;
        const pitch=fight?motion.pitch:Math.sin(t*3)*.035*(1-progress);
        animal.rotation.set(active?.16*Math.sin(t*4):.03*Math.sin(t*2),turning,pitch,'YXZ');
        animal.position.set(f.x+(x-cast.jaw*Math.cos(turning)*Math.cos(pitch)-f.x)*progress,
          f.y+(y-cast.jaw*Math.sin(pitch)-f.y)*progress,-f.z+(-z+cast.jaw*Math.sin(turning)*Math.cos(pitch)+f.z)*progress);
        effects.swimming(cast,p,env,now);
        followHookedFish(now,feet);
      }
    }else if(landed){
      effects.awardFrame(now);
      if(!resultPanel && effects.portraitReady){
        liftPanel?.close();liftPanel=null;
        const {portrait,receipt}=landed;
        trial.catchPortrait=portrait;
        resultPanel=showCatch(wrap(),portrait.name,portrait.cm,receipt,
          ()=>{cancel();act('line-aim');},cancel,()=>wrap()?.dispatchEvent(new Event('meguru-catch-postcard')),signal);
      }
    }else effects.swimAway(now);
    const leader=landed?{x:animal.position.x,y:animal.position.y,z:-animal.position.z,landed:true}:cast?.float||cast;
    const walking=carry.frame(p,!!(aim||cast||landed),now,nearWater(p));
    gear.draw(p,feet,gesture||walking,leader,t,cast?.fight?.tension||(cast?.phase==='bite'?.75:0),cast?.phase,env,now);
  }
  return {near,act,update};
}
