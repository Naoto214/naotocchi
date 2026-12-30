// The line, the wake and the held catch all follow one measured fish.
// World coordinates in this module use Three's convention (world z points south).
import {waterProjection} from './shoal-optics.mjs';
import {fishBody} from './pier-visitor.mjs';
import {fish} from './beach-pantry.mjs';

const unit=n=>Math.max(0,Math.min(1,n));
const ease=n=>{const t=unit(n);return t*t*(3-2*t);};
const submerged=waterProjection.replace('modelMatrix*instanceMatrix*','modelMatrix*');
const geometries=new WeakMap();
function shape(T,scene,keep,id){
  let library=geometries.get(scene);
  if(!library){library=new Map();geometries.set(scene,library);}
  if(!library.has(id)){
    const body=keep(fishBody(T,fish[id].name));body.computeBoundingBox();library.set(id,body);
  }
  return library.get(id);
}
const beat={aji:6.8,iwashi:11,kisu:8.4,saba:8.1,suzuki:4.4,mebaru:4.9,kurodai:5.6,hirame:3.4,kasago:4.2,kawahagi:5.1,ika:3.2,tachiuo:3.7};

export function catchMaterial(T,keep){
  const phase={value:0},amplitude={value:0},jaw={value:20},squid={value:0},night={value:0},glint={value:-2},fill={value:0};
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true}));
  mat.onBeforeCompile=program=>{
    Object.assign(program.uniforms,{catchPhase:phase,catchBeat:amplitude,catchJaw:jaw,catchSquid:squid,catchNight:night,catchGlint:glint,catchFill:fill});
    program.vertexShader='uniform float catchPhase,catchBeat,catchJaw,catchSquid; varying float catchFlank;varying float catchLength;\n'+program.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float along=position.x/catchJaw;
      catchLength=along;
      float tail=smoothstep(.18,1.10,-along);
      float fin=sin(catchPhase-tail*2.7);
      transformed.z+=catchJaw*.21*catchBeat*tail*tail*fin*(1.-catchSquid);
      transformed.y+=catchJaw*.036*tail*cos(catchPhase-tail*3.);
      transformed.z*=1.+catchSquid*.12*sin(catchPhase)*smoothstep(-1.,-.15,along);
      transformed.y+=catchSquid*.11*catchJaw*smoothstep(.71,1.3,along)*sin(catchPhase+along*4.);
      catchFlank=abs(normal.z)*(.55+.45*sin(catchPhase*.27+normal.y*2.2));
    `).replace('#include <project_vertex>',submerged);
    program.fragmentShader='uniform float catchNight,catchGlint,catchFill;varying float catchFlank,catchLength;\n'+program.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*(.21*catchNight+.036*catchFlank+catchFill*.14*(.61+.39*catchFlank))+vec3(.012,.016,.014)*catchFlank;
      totalEmissiveRadiance+=vec3(.35,.32,.24)*catchFlank*(1.-smoothstep(.015,.13,abs(catchLength-catchGlint)));
    `).replace('#include <opaque_fragment>',`
      if(catchFill>0.){
        // A wet flank above the water catches cool skylight along its back
        // and a broad silver reflection at its cheek. Keep the eye and
        // pigment dark, even against the white foam of a sunny shore.
        float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
        float cheek=clamp(dot(normal,normalize(vec3(-.36,.56,.77))),0.,1.);
        vec3 pigment=diffuseColor.rgb;
        float silver=smoothstep(.08,.56,dot(pigment,vec3(.26,.59,.15)));
        vec3 foil=pigment*(.86+.27*cheek)+vec3(.47,.55,.58)*silver*pow(cheek,3.);
        foil=mix(vec3(.045,.082,.095)+pigment*.12,foil,smoothstep(.05,.65,facing));
        outgoingLight=mix(outgoingLight,foil,catchFill);
      }
      #include <opaque_fragment>
    `);
  };
  return {mat,phase,amplitude,jaw,squid,night,glint,fill};
}

// Only the nearest three free swimmers need individual fins and eyes. The
// far school remains a single instanced draw. Geometry is shared with the
// fish that approaches the float, so a target never changes species or size.
export function closeWaterFish(T,scene,keep){
  const slots=[],nearest=[null,null,null],range=[0,0,0];
  function update(active,player,env,time){
    nearest.fill(null);range.fill(238**2);
    for(const f of active){
      const distance=(f.x-player.x)**2+(f.z-player.z)**2;
      f.detailed=false;
      let i=2;
      if(distance>=range[i])continue;
      while(i>0 && distance<range[i-1]){nearest[i]=nearest[i-1];range[i]=range[i-1];i--;}
      nearest[i]=f;range[i]=distance;
    }
    for(let i=0;i<3;i++){
      const f=nearest[i];
      if(!f){if(slots[i])slots[i].mesh.visible=false;continue;}
      if(!slots[i]){
        const skin=catchMaterial(T,keep),mesh=new T.Mesh(shape(T,scene,keep,f.id),skin.mat);
        mesh.name='coast:near-swimmer-'+i;mesh.renderOrder=5;scene.add(mesh);slots[i]={mesh,skin};
      }
      const {skin,mesh}=slots[i],cm=fish[f.id].cm;
      mesh.visible=true;f.detailed=true;
      mesh.geometry=shape(T,scene,keep,f.id);mesh.scale.setScalar(2*f.cm/(cm[0]+cm[1]));
      mesh.position.set(f.x,f.y,-f.z);mesh.rotation.set(f.roll,f.yaw,f.pitch,'YXZ');
      skin.jaw.value=mesh.geometry.userData.jawX;skin.phase.value=time*beat[f.id]+f.spot.phase;
      skin.amplitude.value=.58;skin.squid.value=f.id==='ika'?1:0;skin.night.value=env.time==='night'?1:0;
      skin.mat.opacity=.84*unit((238-Math.sqrt(range[i]))/38);
    }
  }
  return update;
}

function makeSpray(T,scene,keep){
  const drop=keep(new T.InstancedMesh(keep(new T.OctahedronGeometry(1,0)),
    keep(new T.MeshBasicMaterial({color:'#d3e6db',transparent:true,opacity:.84,depthWrite:false})),48));
  drop.name='coast:fish-spray';
  const ringGeo=keep(new T.RingGeometry(.89,1,26,1,.25,5.42));
  const ages=new T.InstancedBufferAttribute(new Float32Array(7),1);ringGeo.setAttribute('foamAge',ages);
  const foam=keep(new T.MeshBasicMaterial({color:'#f5ebc7',transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
  foam.onBeforeCompile=p=>{
    p.vertexShader='attribute float foamAge; varying float crest;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncrest=foamAge;');
    p.fragmentShader='varying float crest;\n'+p.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=crest;');
  };
  const wake=keep(new T.InstancedMesh(ringGeo,foam,7));wake.name='coast:fish-whitewater';
  for(const m of [drop,wake]){
    m.count=0;m.visible=false;m.frustumCulled=false;m.renderOrder=6;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);
  }
  const drops=Array.from({length:48},()=>({at:-Infinity})),rings=Array.from({length:7},()=>({at:-Infinity}));
  const obj=new T.Object3D();
  let cursor=0,ringCursor=0;
  function burst(x,y,z,amount,at,wet=true){
    if(wet){
      const r=rings[ringCursor++%rings.length];
      Object.assign(r,{x,y:4.3,z,amount,at,spin:cursor*1.21});
    }
    const n=wet?Math.ceil(4+8*amount):3;
    for(let i=0;i<n;i++){
      const d=drops[cursor++%drops.length],a=cursor*2.39996,r=(.4+.6*(cursor*13%23)/23)*(wet?13+29*amount:7),s=wet?.70+amount:1;
      Object.assign(d,{x,y,z,at,dx:Math.cos(a)*r,dz:Math.sin(a)*r,dy:wet?(15+(cursor*7%19)*1.5)*s:-5,sz:wet?.7+.8*amount:.85,wet});
    }
  }
  function draw(now){
    let n=0;
    for(const d of drops){
      const t=(now-d.at)/1000,yy=d.y+d.dy*t-53*t*t;
      if(t<0||t>.92||yy<1)continue;
      obj.rotation.set(0,0,.26*Math.sin(d.dx));obj.position.set(d.x+d.dx*t,yy,d.z+d.dz*t);
      const size=(1-.52*t)*d.sz;obj.scale.set(size,size*(1+.75*Math.abs(d.dy-106*t)/45),size);
      obj.updateMatrix();drop.setMatrixAt(n++,obj.matrix);
    }
    drop.count=n;drop.visible=n>0;if(n)drop.instanceMatrix.needsUpdate=true;
    n=0;
    for(const r of rings){
      const t=(now-r.at)/1150;
      if(t<0||t>=1)continue;
      const radius=4+(17+r.amount*32)*t;
      obj.position.set(r.x,r.y,r.z);obj.rotation.set(-Math.PI/2,0,r.spin);
      obj.scale.set(radius,radius*.83,1);obj.updateMatrix();
      wake.setMatrixAt(n,obj.matrix);ages.setX(n++,(1-t)*(1-t)*Math.min(1,.4+t*6));
    }
    wake.count=n;wake.visible=n>0;if(n){wake.instanceMatrix.needsUpdate=true;ages.needsUpdate=true;}
  }
  return {burst,draw,clear(){
    for(const p of drops)p.at=-Infinity;for(const r of rings)r.at=-Infinity;
    wake.visible=drop.visible=false;
  }};
}

export function mountCatchEffects(T,scene,keep,animal,skin,terrain,trial,signal,depthAt){
  const spray=makeSpray(T,scene,keep);
  animal.renderOrder=5;
  const shadowMaterial=keep(new T.MeshBasicMaterial({color:'#345a56',transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
  shadowMaterial.onBeforeCompile=p=>{p.vertexShader=p.vertexShader.replace('#include <project_vertex>',submerged);};
  const shadow=new T.Mesh(keep(new T.CircleGeometry(1,20)),shadowMaterial);
  shadow.name='coast:hooked-fish-shadow';shadow.renderOrder=4;shadow.rotation.x=-Math.PI/2;shadow.visible=false;scene.add(shadow);
  const portraitTurn=2.36; // Keep the mouth, near cheek and the fish flank in the same shot.
  const reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const start=new T.Vector3(),target=new T.Vector3(),localContact=new T.Vector3(),fallback=new T.Vector3();
  let id=null,length=0,award=null,released=null,view=null,angle=null,returnView=null,lastFrame=null,previousPhase=null,wasAbove=false;
  let lastFoam=0,lastSound=0,lastShake=0,lastDrop=0,lastWind=0,heldAt=0;
  function choose(species,cm){
    id=species;length=cm;
    animal.geometry=shape(T,scene,keep,id);const range=fish[id].cm;
    animal.scale.setScalar(cm/((range[0]+range[1])*.5));
    skin.jaw.value=animal.geometry.userData.jawX;skin.squid.value=id==='ika'?1:0;
    animal.visible=true;skin.glint.value=-2;skin.fill.value=0;previousPhase=null;wasAbove=false;released=null;
  }
  function sound(kind,strength=1){
    if(globalThis.document?.hidden)return;
    const now=performance.now();
    if(kind==='strain'||kind==='splash'){
      if(now-lastSound<390)return;
      lastSound=now;
    }
    if(kind==='wind')lastWind=now;
    if(typeof globalThis.CustomEvent==='function')globalThis.dispatchEvent?.(new CustomEvent('meguru-angler-sound',{detail:{kind,strength}}));
    if(!reduced && (kind==='bite'||kind==='hook'||kind==='win'||kind==='lost') && now-lastShake>420){
      globalThis.navigator?.vibrate?.(kind==='hook'?18:kind==='lost'?12:25);lastShake=now;
    }
  }
  function castView(cast,now){
    const f=cast.float??cast;
    returnView=null;
    if(!view)view={phase:'water',at:now,x:f.x,z:f.z};
    view.x=f.x;view.z=f.z;
  }
  function swimming(cast,player,env,now){
    const fight=cast.fight,phase=cast.phase,seconds=now/1000,running=!!fight?.running;
    if(!id)return;
    skin.phase.value=seconds*beat[id]*(running?1.45:1);skin.amplitude.value=reduced?.22:running?1.35:phase==='fight'?.68:.56;
    skin.night.value=env.time==='night'?1:env.time==='evening'?.35:0;
    const x=animal.position.x,z=animal.position.z;
    const ground=depthAt?2.2-depthAt(x,-z):terrain.surfaceY(x,-z);
    shadow.visible=ground<1.5 && ground>-69 && animal.position.y>ground+4;
    if(shadow.visible){
      shadow.position.set(x,ground+.9,z);
      shadow.rotation.set(-Math.PI/2,0,animal.rotation.y);
      shadow.scale.set(skin.jaw.value*animal.scale.x*.92,skin.jaw.value*animal.scale.x*(id==='hirame'?.39:.19),1);
      shadowMaterial.opacity=.14+.12*(1-unit((animal.position.y-ground)/65));
    }
    const f=cast.float??cast,above=animal.position.y>7;
    if((phase==='bite' && previousPhase!=='bite') || (!above&&wasAbove&&phase==='fight')){
      spray.burst(f.x,4,-f.z,.85,now);sound('splash');
    }else if(running && Math.abs(animal.position.y-3)<13 && now-lastFoam>580){
      spray.burst(x,3.5,z,.38+Math.min(.4,length/160),now);lastFoam=now;
    }
    if(fight?.control==='wind' && now-lastWind>820)sound('wind',fight.power);
    if(running && (fight.tension??0)>.70 && now-lastSound>880)sound('strain',fight.tension);
    previousPhase=phase;wasAbove=above;spray.draw(now);
  }
  function rise(species,cm,player,heading,ground,now,badges={}){
    const special=!!(badges.first||badges.best),forwardX=Math.sin(heading),forwardZ=-Math.cos(heading);
    start.copy(animal.position);
    award={player,heading,ground,at:now,special,swimYaw:animal.rotation.y,painted:0,settled:false};
    fallback.set(player.x+forwardX*36,ground+42,-player.z+forwardZ*36);
    award.anchor=fallback.clone();
    view={phase:'show',at:now,x:player.x,z:player.z,heading};
    const g=animal.geometry.boundingBox;
    // Grip just behind the head. The tail extends out of the sitter's silhouette
    // and the near cheek of the fish faces the camera rather than the dog's legs.
    localContact.set(skin.jaw.value*(species==='ika'?.84:.86),g.max.y*.37,-g.max.z*.54);
    if(player.coastGesture?.kind==='land')player.coastGesture.showCatch=true;
    spray.burst(start.x,4,start.z,Math.min(1,.5+cm/100),now);
    shadow.visible=false;heldAt=now;
  }
  animal.onAfterRender=(_renderer,_scene,camera)=>{
    if(!award || !camera.isPerspectiveCamera)return;
    award.painted++;
    if(award.arrived)award.settled=true;
  };
  function placeAward(socket,now){
    if(!award)return;
    if(socket)award.anchor.copy(socket);
    const duration=reduced?.42:.88;
    // A slow first draw must show both the lift above water and the transfer
    // to the real grip before the postcard can be taken.
    const age=Math.max(0,(now-award.at)/1000);
    // When a bank occludes the first arc, finish transferring it to the
    // camera's focus at the grip. Only the actual submitted portrait unlocks
    // its shutter; the walk-away control is available throughout the lift.
    const elapsed=reduced || age>1.6?age:Math.min(age,award.painted===0?.29:award.painted===1?.65:Infinity);
    const f=ease(elapsed/duration);
    award.arrived=f===1;
    const tailBeat=reduced?0:Math.exp(-Math.max(0,elapsed-.85)*2.6)*Math.sin(elapsed*12)+.14*Math.sin(elapsed*3);
    // The jaw/hand meets the upper gill plate; the tail extends across the player's front.
    const yaw=-award.heading-portraitTurn;
    const turn=Math.atan2(Math.sin(yaw-award.swimYaw),Math.cos(yaw-award.swimYaw));
    animal.rotation.set(.12*tailBeat,award.swimYaw+turn*f,-.22+tailBeat*.11,'YXZ');
    skin.fill.value=f*.83;
    target.copy(localContact).multiplyScalar(animal.scale.x).applyQuaternion(animal.quaternion);
    target.multiplyScalar(-1).add(award.anchor);
    const bounds=animal.geometry.boundingBox;
    // Very low creatures brace their heavy catches on the bank instead of pushing them through it.
    const support=award.ground+2+(-bounds.min.y+Math.abs(Math.sin(animal.rotation.z))*Math.max(-bounds.min.x,bounds.max.x))*animal.scale.y;
    target.y=Math.max(target.y,support);
    animal.position.lerpVectors(start,target,f);
    animal.position.y+=(reduced?7:42+Math.min(20,length*.17))*Math.sin(Math.PI*f);
    skin.glint.value=!reduced&&award.special&&elapsed>.75&&elapsed<1.7?-1.25+(elapsed-.75)*2.8:-2;
    skin.amplitude.value=reduced?.14:.27+Math.exp(-elapsed*2.5)*.9;skin.phase.value=elapsed*beat[id];
    if(!socket){
      if(elapsed<1.9 && now-lastDrop>115){
        spray.burst(animal.position.x,animal.position.y,animal.position.z,.30,now,false);lastDrop=now;
      }
      spray.draw(now);
    }
    heldAt=now;
  }
  // Derive the shot from the actual shore, fish and player. The usual camera boom
  // still checks every wall, rock and bank before this reaches the renderer.
  function frame(camera,player,now){
    if(!view){
      if(!returnView)return camera;
      const weight=1-ease((now-returnView.at)/410);
      if(!weight){returnView=null;return camera;}
      const q=returnView;
      return {...camera,x:camera.x+q.dx*weight,z:camera.z+q.dz*weight,yaw:camera.yaw+q.dyaw*weight,
        pitch:camera.pitch+q.dpitch*weight,fishDistance:430+q.zoom*weight};
    }
    const show=view.phase==='show';
    let dx=view.x-player.x,dz=view.z-player.z;
    if(show){
      // With the whole flank shown, a long tail can extend past the edge of a
      // portrait frame centered on the player. Place the eye line between the
      // two real silhouettes only once the catch arrives at the hands/mouth.
      const transfer=ease((now-view.at-350)/600);
      dx=(animal.position.x-player.x)*transfer;
      dz=(-animal.position.z-player.z)*transfer;
    }
    const reach=Math.hypot(dx,dz);
    // Pick one shoulder for the cast. Reversing the camera at every sideways
    // dash can put both the fish and float behind the angler's head.
    if(!show && view.shoulder==null)view.shoulder=dx*Math.cos(camera.yaw)-dz*Math.sin(camera.yaw)>0?-1:1;
    const closeWater=1-unit((reach-75)/125);
    const offset=show?portraitTurn:view.shoulder*(.72+.28*closeWater);
    const desired=show?view.heading+offset:Math.atan2(dx,dz)+offset;
    if(angle===null)angle=camera.yaw;
    const delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle));
    const dt=Math.min(.25,Math.max(0,(now-(view.last??view.at))/1000));
    angle+=delta*(1-Math.exp(-dt*(show?4.5:3.4)));view.last=now;
    const f=reduced?1:ease((now-view.at)/(show?770:620));
    const yaw=camera.yaw+Math.atan2(Math.sin(angle-camera.yaw),Math.cos(angle-camera.yaw))*f;
    const pitch=(show?.07:.34+.10*closeWater)-camera.pitch;
    const bounds=animal.geometry.boundingBox;
    const span=show&&bounds?(bounds.max.x-bounds.min.x)*animal.scale.x:0;
    const zoom=(show?Math.max(218,39+1.52*(reach+span*.5+43)):Math.max(295,220+reach*.54))-430;
    const shift=(show?.57:.32)*f;
    lastFrame??={};
    Object.assign(lastFrame,{dx:dx*shift,dz:dz*shift,dyaw:yaw-camera.yaw,dpitch:pitch*f,zoom:zoom*f});
    return {...camera,yaw,pitch:camera.pitch+lastFrame.dpitch,x:camera.x+lastFrame.dx,z:camera.z+lastFrame.dz,
      fishDistance:430+lastFrame.zoom};
  }
  function releaseWater(player){
    if(!depthAt)return null;
    // Search only on a bag action. The actual hook/wade depth rejects dry slope,
    // jetty planks and decorative pools; the shortest wet route wins.
    for(let r=16;r<=300;r+=24)for(let i=0;i<16;i++){
      const a=(player.heading??0)+Math.PI*i/8,dx=Math.sin(a),dz=Math.cos(a);
      const x=player.x+dx*r,z=player.z+dz*r;
      if(depthAt(x,z)>9 && depthAt(x+dx*30,z+dz*30)>10)return {x,z,dx,dz};
    }
    return null;
  }
  function release(species,player,ground){
    const wet=releaseWater(player);
    if(!wet||!fish[species]||award)return;
    const [lo,hi]=fish[species].cm;choose(species,Math.round((lo+hi)*.5));
    const now=performance.now();
    released={...wet,fromX:player.x,fromZ:player.z,fromY:ground+32,at:now,entered:false};
    animal.visible=true;
  }
  function swimAway(now){
    if(!released)return;
    const r=released,t=(now-r.at)/1000;
    if(t>2.65){released=null;animal.visible=false;spray.clear();return;}
    const f=ease(t/.55),swim=Math.max(0,t-.55),run=swim*23;
    let x=r.x+r.dx*run,z=r.z+r.dz*run;
    if(depthAt(x,z)<=4){x=r.x;z=r.z;}
    const y=Math.max(terrain.surfaceY(x,-z)+2,-2-swim*4);
    animal.position.set(r.fromX+(x-r.fromX)*f,r.fromY+(y-r.fromY)*f+10*Math.sin(f*Math.PI),-(r.fromZ+(z-r.fromZ)*f));
    animal.rotation.set(0,Math.atan2(r.dz,r.dx),-.12*(1-f),'YXZ');
    skin.phase.value=t*beat[id];skin.amplitude.value=.76;
    if(f===1&&!r.entered){r.entered=true;sound('splash');spray.burst(x,3,-z,.66,now);}
    spray.draw(now);
  }
  trial.fishingFrame=frame;
  function clear(){
    if(award?.player?.coastGesture)delete award.player.coastGesture.showCatch;
    if(view && lastFrame && !reduced)returnView={...lastFrame,at:performance.now()};
    award=view=released=lastFrame=null;angle=null;id=null;shadow.visible=false;spray.clear();previousPhase=null;
  }
  signal.addEventListener('abort',()=>{clear();delete trial.fishingFrame;},{once:true});
  return {choose,castView,swimming,sound,rise,clear,releaseWater,release,swimAway,awardFrame:now=>placeAward(null,now),
    get portraitReady(){return !!award?.settled;},get holding(){return !!award;},socket:point=>placeAward(point,heldAt)};
}
