import {clearBelow} from './rest-portrait-layout.mjs';

// World-only pose applied after the existing species/stage rig and its own sleeping face.
// The simulation stays at the accessible side of the bed for a safe wake-up.
const supports=new WeakMap(),matSlopes=new WeakMap();
const restingTilt={swimHover:-.14,flutter:-.46,insectWalk:-.12,plantSway:-.22,hangSway:-.57,blobFloat:-.29};
// The trial chooses its own bed portrait and reactions. The shared presenter
// only receives the pose for this frame, without writing to the care save.
export function coastBedPortrait(playerKey, expressions=globalThis.NaotocchiPetExpression){
  const match=/^([a-z_]+):([0-7])$/.exec(playerKey);
  if(!match || !expressions?.assetFor)return null;
  const base='assets/characters/'+match[1]+'/0'+(Number(match[2])+1)+'.png';
  const portrait=expressions.assetFor(base,'sleeping');
  return portrait && portrait!==base ? portrait : null;
}

// Each atlas holds one species, in two rows of four. The two clear pixels
// around each cell keep neighbouring silhouettes out of filtered edges.
export function coastBedTile(portrait){
  const match=/^assets\/characters\/expressions\/([a-z_]+)\/0([1-8])-sleeping(?:-v[0-9]+)?\.png$/.exec(portrait);
  if(!match || !Object.hasOwn(clearBelow,match[1]))return null;
  const i=Number(match[2])-1, column=i%4,row=Math.floor(i/4);
  return {asset:'art/coast/rest-portraits/'+match[1]+'.webp',u:(132*column+2)/528,
    v:1-(132*row+130)/264,width:128/528,height:128/264,pad:clearBelow[match[1]][i]/128};
}

export function coastRestSurface(rest,terrain){
  const {fixture,kind}=rest;
  if(!kind || kind==='bed')return 49.5;
  const base=terrain?.surfaceY?.(fixture.x,fixture.z)??0;
  return base+(kind==='mat'?2.3:kind==='bench'?31.9:23.6);
}

export function coastRestProgress(rest,now,reduced,riseAt){
  if(reduced)return riseAt==null?1:0;
  if(riseAt!=null)return 1-Math.min(1,Math.max(0,(now-riseAt)/360));
  return Math.min(1,Math.max(0,(now-rest.began)/570));
}

export function applyCoastActivityPose(info,actor,now){
  if(actor.coastBedRest){
    const kind=actor.coastBedRest.kind??'bed';
    info.emotion=kind==='bed'?'sleeping':'normal';
    info.moving=false;
    info.cue=null;
    info.accent=false;
    if(now-actor.coastBedRest.began>750)info.dt*=.13;
  }else if(actor.coastMealUntil>now){
    info.emotion='positive';
    info.cue=null;
  }
}

export function settleOnBed(T,instance,bed,player,now,reduced,riseAt=null,surface=49.5,ground=0,terrain=null){
  const {holder,bones,locomotion}=instance;
  const elapsed=Math.max(0,(now-bed.began)/1000);
  const step=coastRestProgress(bed,now,reduced,riseAt);
  const blend=step*step*(3-2*step);
  const quad=locomotion==='quadWalk', human=locomotion==='humanWalk', bird=locomotion==='waddle';
  const turn=(bone,axis,value)=>{if(bone)bone.rotation[axis]+=blend*value;};
  const sitting=bed.kind==='bench' || bed.kind==='chair',id=instance.tpl?.id;
  const stage=instance.tpl?.stage, shelled=id==='turtle' || id==='frog', cat=id==='cat';
  // The approved portraits show the youngest and oldest cats curled into their tails,
  // intermediate sitting cats, a nose-to-paws puppy, and upright resting adult dogs.
  const curled=cat && (stage===1 || stage===8);
  const haunches=cat && [2,6,7].includes(stage) || id==='dog' && [2,3,7,8].includes(stage);
  const puppy=id==='dog' && stage===1;
  const stuffed=id==='plush',crawling=locomotion==='crawl';
  holder.rotation.order='YXZ';
  const yaw=holder.rotation.y;
  const inBed=!bed.kind || bed.kind==='bed';
  // Give broad wings, petals and faces the open side of the bed. Long bodies still
  // follow the quilt, with the head turned a little towards the aisle.
  let target=bed.fixture.yaw;
  if(inBed){
    if(human)target=.06;
    else if(locomotion==='swimHover')target=Math.PI+.18;
    else if(quad || crawling || locomotion==='insectWalk' || locomotion==='inchCrawl')target=Math.PI+.58;
    else target=-1.90;
  }
  holder.rotation.y=yaw+Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*blend;
  let roll=restingTilt[locomotion]??-.13, pitch=0;
  if(quad){
    roll=-.35;
    if(shelled)roll=-.08;
    else if(bed.kind==='mat')roll=-.70;
    else if(curled)roll=-.65;
    else if(haunches)roll=-.17;
    else if(puppy)roll=-.14;
  }else if(human){
    // Roll the cheek toward the room and recline on the back. Positive pitch
    // presses the eyes into the pillow on a rig whose face points along local +Z.
    roll=inBed?.07:-.10;pitch=inBed?-1.33:1.27;
  }
  else if(stuffed){roll=-.09;pitch=.19;}
  else if(bird){roll=-.18;pitch=.39;}
  holder.rotation.z=sitting?0:roll*blend;
  holder.rotation.x=sitting?0:pitch*blend;
  if(sitting){
    if(quad && !shelled){
      turn(bones.body,'x',-.21);turn(bones.legBL,'x',-1.21);turn(bones.legBR,'x',-1.19);
      turn(bones.legFL,'x',.16);turn(bones.legFR,'x',.19);turn(bones.tail,'y',.44);
    }else if(human){
      turn(bones.legL,'x',-1.24);turn(bones.legR,'x',-1.21);
      turn(bones.armL,'x',-.43);turn(bones.armR,'x',-.41);
    }
    turn(bones.head,'x',-.09);
  }else if(quad && shelled){
    // Turtles keep their carapace level; frogs draw the hind feet under their flanks.
    turn(bones.head,'x',.12);turn(bones.legBL,'x',-.32);turn(bones.legBR,'x',-.36);
  }else if(quad){
    // Use the existing quadruped rig's reclining direction. Its front
    // paws point forward when folded toward the chest with negative rotation.
    for(const [name,fold] of [['legFL',-1.40],['legFR',-1.65],['legBL',-1.31],['legBR',-1.47]]){
      const limb=bones[name];
      const amount=haunches && name.startsWith('legF')?fold*.37:fold;
      if(limb)limb.rotation.x+=(limb.userData.rest.r.x+amount-limb.rotation.x)*blend;
    }
    turn(bones.body,'y',cat?.24:.11);
    // These two stages already have a tail modelled around the front paws.
    const tailTurn=curled?(inBed?.04:1.88):(cat?1.19:.72);
    turn(bones.tail,'y',tailTurn);
    const headTurn=curled?(inBed?.43:1.09):(cat?.57:.27);
    turn(bones.head,'y',headTurn);
    // The curled kitten and elder already tuck their chins in the source rig.
    // Lift the cheek off the percale just enough to see the closed eyes.
    if(curled && inBed)turn(bones.head,'x',-.62);
    turn(bones.head,'z',curled?.28:cat?.17:.10);
    const chinDrop=puppy || bed.kind==='mat' ? .78 : haunches ? .34 : .47;
    if(bones.head)bones.head.position.y-=(instance.meta?.bodyR??.35)*chinDrop*blend;
  }else if(human){
    turn(bones.legL,'x',.19);turn(bones.legR,'x',.33);
    turn(bones.armL,'x',-.65);turn(bones.armR,'x',-.70);
    turn(bones.armL,'z',.24);turn(bones.armR,'z',-.24);
    turn(bones.head,'y',inBed?-.68:.23);
  }else if(stuffed || crawling){
    turn(bones.head,'x',.23);turn(bones.head,'z',stuffed && stage===7?-.21:-.08);
    turn(bones.armL,'x',-.36);turn(bones.armR,'x',-.40);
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
    // Keep the head toward the pillow while clipping the adjustment to the free quilt.
    let pillowOffset=0;
    if((!bed.kind || bed.kind==='bed') && Number.isFinite(bed.fixture.depth) && bones.head){
      const centre=(box.min.z+box.max.z)*.5, slack=Math.max(0,(bed.fixture.depth-(box.max.z-box.min.z))*.5-3);
      const head=bones.head.getWorldPosition(new T.Vector3()).z;
      pillowOffset=Math.max(-slack,Math.min(slack,head-centre+bed.fixture.depth*.30));
    }
    const centre=box.getCenter(new T.Vector3());
    let underside=box.min.y;
    if(sitting && human && bones.body){
      // Seat the pelvis on the sling; forward shoes may hang as far as the sand.
      const hip=bones.body.getWorldPosition(new T.Vector3());
      underside=Math.max(underside,Math.min(hip.y-2,underside+(bed.kind==='bench'?30:22)));
      centre.x=hip.x;centre.z=hip.z;
    }else if((!bed.kind || bed.kind==='bed') && Number.isFinite(bed.fixture.width)){
      // All four coastal beds share a wall on the right. Broad shells, wings
      // and branches can overhang into the open aisle, away from that wall.
      centre.x+=Math.max(0,(box.max.x-box.min.x-bed.fixture.width)/2-5);
    }
    support={instance,settled:step>=1,x:centre.x,y:underside,z:centre.z+pillowOffset};
    supports.set(bed,support);
  }
  const seat=bed.fixture;
  holder.position.set(player.x+(seat.x-support.x-player.x)*blend,
    ground+(surface-support.y-ground)*blend+Math.sin(step*Math.PI)*(bed.kind==='mat'?3:10),
    -player.z+(-seat.z-support.z+player.z)*blend);
  if(bed.kind==='mat' && typeof terrain?.surfaceY==='function'){
    // The cloth is sheared to the sand tangent. Rotate the laid-out character
    // about the contact point to keep the downhill shoulder on the blanket.
    let slope=matSlopes.get(bed);
    if(!slope){
      const dx=(terrain.surfaceY(seat.x+16,seat.z)-terrain.surfaceY(seat.x-16,seat.z))/32;
      const dz=(terrain.surfaceY(seat.x,seat.z+16)-terrain.surfaceY(seat.x,seat.z-16))/32;
      const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-dx,1,dz).normalize());
      slope={rotation,partial:new T.Quaternion(),anchor:new T.Vector3(seat.x,surface,-seat.z)};
      matSlopes.set(bed,slope);
    }
    const turn=slope.partial.identity().slerp(slope.rotation,blend);
    holder.position.sub(slope.anchor).applyQuaternion(turn).add(slope.anchor);
    holder.quaternion.premultiply(turn);
  }
}
