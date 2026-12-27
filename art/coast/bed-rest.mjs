// World-only pose applied after the existing species/stage rig and its own sleeping face.
// The simulation stays at the accessible side of the bed for a safe wake-up.
const supports=new WeakMap();
const restingTilt={swimHover:-1.04,flutter:-.46,insectWalk:-.12,plantSway:-.22,hangSway:-.57,blobFloat:-.29};
// The trial chooses its own bed portrait and reactions. The shared presenter
// only receives the pose for this frame, without writing to the care save.
export function coastBedPortrait(playerKey){
  const [id,index]=String(playerKey??'').split(':');
  const stage=Number(index)+1;
  if(!/^[a-z_]+$/.test(id) || !Number.isInteger(stage) || stage<1 || stage>8)return null;
  return `assets/characters/expressions/${id}/0${stage}-sleeping.png`;
}

export function applyCoastActivityPose(info,actor,now){
  if(actor.coastBedRest){
    info.emotion='sleeping';
    info.moving=false;
    info.cue=null;
    info.accent=false;
    if(now-actor.coastBedRest.began>750)info.dt*=.13;
  }else if(actor.coastMealUntil>now){
    info.emotion='positive';
    info.cue=null;
  }
}

export function settleOnBed(T,instance,bed,player,now,reduced,riseAt=null){
  const {holder,bones,locomotion}=instance;
  const elapsed=Math.max(0,(now-bed.began)/1000);
  const step=riseAt==null?(reduced?1:Math.min(1,elapsed/.57)):
    (reduced?0:1-Math.min(1,Math.max(0,(now-riseAt)/360)));
  const blend=step*step*(3-2*step);
  const quad=locomotion==='quadWalk', human=locomotion==='humanWalk', bird=locomotion==='waddle';
  const turn=(bone,axis,value)=>{if(bone)bone.rotation[axis]+=blend*value;};
  holder.rotation.order='YXZ';
  const yaw=holder.rotation.y;
  holder.rotation.y=yaw+Math.atan2(Math.sin(Math.PI-yaw),Math.cos(Math.PI-yaw))*blend;
  holder.rotation.z=(quad?-.84:human?-.13:bird?-.31:restingTilt[locomotion]??-.17)*blend;
  holder.rotation.x=(human?1.22:bird?.53:0)*blend;
  if(quad){
    // Use the existing quadruped rig's reclining direction. Its front
    // paws point forward when folded toward the chest with negative rotation.
    for(const [name,fold] of [['legFL',-1.40],['legFR',-1.65],['legBL',-1.31],['legBR',-1.47]]){
      const limb=bones[name];
      if(limb)limb.rotation.x+=(limb.userData.rest.r.x+fold-limb.rotation.x)*blend;
    }
    turn(bones.body,'y',.18);turn(bones.tail,'y',1.12);turn(bones.head,'y',.83);turn(bones.head,'z',.22);
    if(bones.head)bones.head.position.y-=(instance.meta?.bodyR??.35)*.47*blend;
  }else if(human){
    turn(bones.legL,'x',.19);turn(bones.legR,'x',.33);
    turn(bones.armL,'x',-.45);turn(bones.armR,'x',-.58);
    turn(bones.head,'y',.23);
  }else if(bird || locomotion==='flutter'){
    turn(bones.head,'y',.42);turn(bones.head,'x',.15);
    turn(bones.wingL,'y',.51);turn(bones.wingR,'y',-.51);
  }else if(locomotion==='swimHover'){
    turn(bones.tail,'y',.41);turn(bones.finL,'x',.38);turn(bones.finR,'x',.30);
  }else if(locomotion==='plantSway'){
    turn(bones.stem,'z',-.20);turn(bones.leavesA,'z',-.12);turn(bones.leavesB,'z',.10);
  }
  if(bones.body && !reduced)bones.body.scale.y*=1+.016*Math.sin(elapsed*1.7)*blend;
  instance.accent.visible=false;
  // Measure the underside of the posed body, including shell, coat or fins.
  // The individual meshes already carry a cached local bounding box.
  let support=supports.get(bed);
  if(!support || support.instance!==instance || step<1 || !support.settled){
    holder.position.set(0,0,0);holder.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(instance.root,step===1);
    support={instance,settled:step>=1,
      x:(box.min.x+box.max.x)/2,y:box.min.y,z:(box.min.z+box.max.z)/2};
    supports.set(bed,support);
  }
  const seat=bed.fixture;
  holder.position.set(player.x+(seat.x-support.x-player.x)*blend,
    (49.5-support.y)*blend+Math.sin(step*Math.PI)*11,
    -player.z+(-seat.z-support.z+player.z)*blend);
}
