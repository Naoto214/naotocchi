// One-shot gestures are measured from the accepted input, independently of frame rate.
// Columns: milliseconds, lean towards the activity, leading limb, pull back, mouth, turn.
const clips = {
  pickup: [[0,0,0,0,0,0], [140,.20,.12,0,0,.08], [380,1,1,0,0,.10], [490,.96,.94,0,0,.10], [720,.24,.49,.10,0,-.06], [940,0,0,0,0,0]],
  eat:    [[0,0,0,0,0,0], [230,.55,.86,0,.75,.06], [390,.30,1,0,1,.08], [530,.18,.85,0,0,.05],
           [675,.24,.78,0,.75,.04], [810,.11,.66,0,0,0], [980,.17,.46,0,.68,-.05], [1110,.06,.31,0,0,-.06],
           [1320,0,.10,.31,0,-.04], [1540,0,0,0,0,0]],
  aim:    [[0,0,0,0,0,0], [200,.18,.75,.10,0,-.07]],
  cast:   [[0,.18,.75,.10,0,-.07], [155,0,.44,.93,0,-.72], [345,.79,1,0,0,.65], [510,.48,.86,0,0,.26], [760,.18,.75,.10,0,-.07]],
  hook:   [[0,.23,.76,0,0,.04], [115,0,.92,1,0,-.32], [300,0,.95,.72,0,-.24], [620,.16,.76,.18,0,-.06]],
  reel:   [[0,.16,.76,.18,0,-.06], [145,0,1,.76,0,.23], [305,.25,.42,.18,0,-.31], [475,.05,.93,.45,0,.16], [650,.16,.76,.18,0,-.06]],
  give:   [[0,.16,.76,.18,0,-.06], [180,.58,1,0,0,.35], [365,.44,.93,0,0,.22], [650,.16,.76,.18,0,-.06]],
  land:   [[0,.16,.76,.18,0,-.06], [225,0,.96,1,0,-.38], [525,0,.54,.61,0,-.17], [850,0,0,0,0,0]],
};
const smooth = t => t*t*(3-2*t);

// Only the sea interaction controllers call this. Neither the borrowed-tool
// ledger nor the home character's care or emotion state contains these fields.
export function startCoastGesture(player, kind, heading) {
  if (player && Object.hasOwn(clips,kind)) {
    player.coastGesture = {kind,began:performance.now(),heading};
  }
}

export function sampleCoastGesture(player, now, reduced=false) {
  const gesture=player.coastGesture;
  if (!gesture || !Object.hasOwn(clips,gesture.kind)) return null;
  const {kind,began,heading}=gesture, frames=clips[kind], end=frames.at(-1)[0];
  const age=now-began;
  if (!Number.isFinite(age) || age<0 || (age>=end && kind!=='aim')) return null;
  const rest=player.coastBedRest || player.coastBedRise?.rest;
  if (rest && (kind!=='eat' || (rest.kind!=='bench' && rest.kind!=='chair'))) return null;
  let i=1;
  while (i<frames.length-1 && age>frames[i][0]) i++;
  const a=frames[i-1], b=frames[i], t=smooth(Math.min(1,(age-a[0])/(b[0]-a[0])));
  const channel=k=>a[k]+(b[k]-a[k])*t;
  // A small settled pose lets reduced-motion players see the action without
  // the repeated mouth movements, twist or recoil of the full clip.
  if (reduced) {
    const weight=smooth(Math.min(1,age/150,kind==='aim'?1:(end-age)/150));
    return {kind, heading, weight, bow:(kind==='pickup'?.42:.12)*weight,
      reach:.50*weight, pull:0, mouth:0, twist:0};
  }
  return {kind, heading, weight:smooth(Math.min(1,age/160,kind==='aim'?1:(end-age)/175)),
    bow:channel(1), reach:channel(2), pull:channel(3), mouth:channel(4), twist:channel(5)};
}

export function coastGestureExpression(info, pose) {
  // Open/smiling expressions already exist for the character's own face atlas
  // and geometry. The two closes and final swallow follow the authored head beats.
  if (pose.kind==='eat' || pose.kind==='land') {
    info.emotion=(pose.mouth>.42 || pose.pull>.24)?'positive':'normal';
    info.reactOnChange=false;
    info.cue=null;
    info.accent=false;
  }
}

export function applyCoastGesture(instance,pose,seated=false) {
  const {bones,holder,tpl,locomotion}=instance;
  const {kind,bow,reach,pull,mouth,twist}=pose;
  const body=bones.body || bones.root;
  const head=bones.head || bones[tpl.rig.faceSpec?.bone];
  const size=tpl.size.y;
  const pickup=kind==='pickup', eat=kind==='eat', four=locomotion==='quadWalk';
  const shelled=tpl.id==='turtle' || tpl.id==='frog';
  const torso=(seated?.07:four?.09:pickup?.42:.22)*bow-(four?.085:.22)*pull;
  const angle=(b,axis,v)=>{if (b) b.rotation[axis]+=v;};

  // The holder's base rotation/position and every bone come fresh from the
  // character presenter on each frame. The actual walker and seats stay put.
  if (!seated && Number.isFinite(pose.heading)) {
    const target=Math.PI-pose.heading-holder.rotation.y;
    holder.rotation.y+=Math.atan2(Math.sin(target),Math.cos(target))*pose.weight;
  }
  angle(body,'x',torso);
  angle(body,'y',twist*.24);
  if (head && head!==body) {
    angle(head,'x',(pickup?(shelled?.43:.80):eat?.52:.32)*bow-.28*pull+.16*mouth);
    angle(head,'y',-.14*twist);
    if (pickup || eat) head.position.y-=size*(pickup?(shelled?.045:.18):.03)*bow;
    if (pickup) head.position.z+=size*.085*bow;
  } else {
    // Single-piece creatures and facet or cluster bodies have no jaw joint.
    body.scale.y*=1-(pickup?.16:.055)*bow-.035*mouth;
    angle(body,'x',.16*bow-.12*pull);
  }
  if (four) {
    // Most of the reach comes from the neck and one forepaw. A small torso
    // rotation keeps the hind paws close to their usual ground contacts.
    angle(bones.legFL,'x',-.72*reach-torso);
    angle(bones.legFR,'x',-.34*reach-torso);
    angle(bones.legBR,'x',-torso);
    angle(bones.legBL,'x',-torso);
  } else {
    angle(bones.armR,'x',-1.32*reach-.18*pull);
    angle(bones.armL,'x',-(eat?.25:.75)*reach+.13*twist);
    angle(bones.armR,'z',.16*twist);
    angle(bones.wingL,'z',-.20*reach);
    angle(bones.wingR,'z',.28*reach);
    angle(bones.finR,'y',-.30*reach);
    angle(bones.finL,'y',.17*reach);
    angle(bones.stem,'x',.22*bow);
  }
  angle(bones.earL,'x',-.10*pull+.12*bow);
  angle(bones.earR,'x',-.13*pull+.08*bow);
  angle(bones.tail,'y',.40*twist+.16*pull);
}

export function applyCoastSpriteGesture(sprite,pose,facing) {
  const side=facing==='left'?-1:1;
  sprite.rotation.z+=side*(.20*pose.bow-.13*pose.pull);
  sprite.scale.y*=1-.16*pose.bow-.024*pose.mouth;
}
