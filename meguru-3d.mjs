import {coastalCameraSweep} from './art/coast/camera-sweep.mjs';
import {continuousSeaRows} from './art/coast/continuous-sea.mjs';
import {openCoastField} from './art/coast/coastal-uplands.mjs';
import {configureHomeCamera,rotateWheelPoint,homeTrailPartition,homePartitionHeight} from './home-scenery.mjs';
// なおとっち — めぐる 3D prototype(forest だけ・?meguru3d=1 の ときだけ よみこむ)。
//
// ・せかい / シミュレーション(meguru.js)は そのまま。ここは sim.view() を うけとって えがく だけ(view は かきかえない)。
// ・hybrid: forest の world(3D モードで 組んだ もの)だけ 3D。corridor・transition・ほかの 地域は いまの 2D レンダラー。
// ・キャラは いまの 2D の 絵(PNG / 絵文字イラスト)の 立て看板(y 軸だけ まわる)。
//   Character 3D Pilot(&char3d=1 の ときだけ): pilot の species だけ character-3d/runtime.mjs の 3D で えがく。
//   actor の 状態は おなじ もの を つかう(見た目だけ さしかえ)。3D が だめな actor は その actor だけ 立て看板
// ・かたい 物の 見た目は あたり(world.obstacles)から つくる(meguru.js の worldObjects3d)。見えない かべ も、とおれる 木 も つくらない。
// ・WebGL が つかえない / context lost のときは すぐ 2D に もどる(その あとは この あそびの あいだ ずっと 2D)。
// ・座標: せかいの (x, z) → three の (x, y, -z)。カメラは 2D と おなじ ピンホール(焦点 0.95W・地平線 30%・水平)。
import {markCoastGestureDrawn, sampleCoastGesture, coastGestureExpression, applyCoastGesture, applyCoastSpriteGesture} from './art/coast/action-pose.mjs';
import {subjectLightField,walkingPawContacts} from './art/coast/subject-light.mjs';
import { paintHarborSign } from './art/coast/seaside-lettering.mjs';
import { coastBedPortrait, coastBedTile, coastRestProgress, coastRestSurface, applyCoastActivityPose, settleOnBed } from './art/coast/bed-rest.mjs';
import {projectHomeOcclusion} from './home-occlusion.mjs';
import * as THREE from './vendor/three-0.170.0/three.module.min.js';
import { createSoftwareRenderer } from './world-software.mjs';
import { createWorldAtmosphere, windMaterial, shoreMaterial, waterPresence, environmentControls, roofSnowMaterial, roofSnowDepth } from './world-atmosphere.mjs';
import { installWind, drawProjectedLife, createAquaticLife } from './world-ambient.mjs';

// The coast stone material samples UVs even on the smallest visible rocks. Keep
// each surviving corner's original spherical seam coordinates when culling.
export function exposedMoundGeometry(source, withRockMap) {
  const pos = source.attributes.position;
  const positions = [], uvs = [], sourceUV = source.attributes.uv;
  for (let f = 0; f < pos.count; f += 3) {
    if (pos.getY(f) < -0.15 && pos.getY(f + 1) < -0.15 && pos.getY(f + 2) < -0.15) continue;
    for (let i = f; i < f + 3; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (withRockMap) uvs.push(sourceUV.getX(i), sourceUV.getY(i));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (withRockMap) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// Two distinct, indexed headlands share their rock material and the original
// cliff footprints. Surface colour and bedding continue over the summit.
// Rounded wave-cut toes give way to angular split crowns. Both variants keep
// the radius of the simulated rock where it meets the sand.
function strandBoulder(T,variant,seaClast=false){
  const positions=[],colors=[],uv=[],indices=[],sides=11,tint=new T.Color();
  const phase=variant?2.17:.46;
  const bands=seaClast ? (variant
    ? [[-.19,1],[.07,.98],[.28,.96],[.54,.84],[.69,.65],[.77,.42],[.79,.17]]
    : [[-.19,1],[.06,.98],[.24,.94],[.37,.88],[.43,.80],[.59,.65],[.64,.32]])
    : [[-.19,1],[.06,.98],[.29,.93],[.54,.83],[.73,.67],[.82,.38],[.85,.14]];
  for(const [j,[height,width]] of bands.entries()){
    for(let k=0;k<sides;k++){
      const a=2*Math.PI*k/sides,dx=Math.cos(a),dz=Math.sin(a);
      const bulge=.95+.047*Math.cos(3*a+phase)+.034*Math.sin(4*a-2*phase);
      const joint=.065*Math.cos(4*a+phase)+.04*Math.sin(6*a-phase);
      // A through-joint truncates one shoulder. Both tidal blocks keep the
      // original basal footprint; the compact sandstone has a lower cap.
      const breakage=seaClast ? Math.max(0,height-.06)*Math.max(0,dx*.84-dz*.54)*(.40+.12*variant) : 0;
      const r=width*(bulge+joint*Math.max(0,height)-breakage);
      const x=r*dx+height*(variant?.18:-.12),z=r*dz+height*(variant?-.14:.22);
      // A single bedding plane crosses both faces. Hard corners sit on the
      // fractured crown; the intertidal base has gentler curvature.
      // Carry the inclined bed across the actual X/Z section. Its relief
      // converges at the crown instead of leaving angular spikes at the pole.
      const y=seaClast ? height+Math.max(0,height)*width*(.26*dx-.14*dz+.065*Math.sin(2*a+phase))
        : height*(1+.12*dx+.055*Math.cos(a*3+phase))+Math.max(0,height)*.15*Math.sin(2*a+phase);
      positions.push(x,y,z);uv.push((x*.74+z*.83)*.94,y*.97-.12*z);
      const belt=.5+.5*Math.cos(9*y+.7*x-.8*z+phase);
      tint.set(seaClast?(variant?'#afb0a1':'#c2ac92'):(variant?'#aeaa96':'#b3ac9a')).multiplyScalar(.86+.16*belt);
      if(j<2)tint.multiplyScalar(.76);
      colors.push(tint.r,tint.g,tint.b);
      if(j){
        const lower=(j-1)*sides+k,next=(j-1)*sides+(k+1)%sides;
        indices.push(lower,lower+sides,next,next,lower+sides,next+sides);
      }
    }
  }
  const cap=positions.length/3,top=(bands.length-1)*sides;
  positions.push(variant?.14:-.14,seaClast?bands.at(-1)[0]+.005:.86,variant?-.09:.17);uv.push(.5,.91);
  tint.set('#b3af9d');colors.push(tint.r,tint.g,tint.b);
  for(let k=0;k<sides;k++)indices.push(top+k,cap,top+(k+1)%sides);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  if(!seaClast)return geometry;
  // Keep smooth corners on the wave-worn side and a planar broken face on
  // the other. Project the mineral photograph onto each face in its own
  // dominant plane; no oblique face collapses to a line of stretched grain.
  const clast=geometry.toNonIndexed(),p=clast.attributes.position,n=clast.attributes.normal,tex=clast.attributes.uv;
  const a=new T.Vector3(),b=new T.Vector3(),face=new T.Vector3(),normal=new T.Vector3();
  for(let f=0;f<p.count;f+=3){
    face.fromBufferAttribute(p,f);
    a.fromBufferAttribute(p,f+1).sub(face);b.fromBufferAttribute(p,f+2).sub(face);
    face.crossVectors(a,b).normalize();
    const side=Math.abs(face.x)>Math.abs(face.z),up=Math.abs(face.y)>Math.max(Math.abs(face.x),Math.abs(face.z));
    for(let i=f;i<f+3;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      tex.setXY(i,.77*(up?x:side?z:x),.77*(up?z:y));
      normal.fromBufferAttribute(n,i).lerp(face,face.x*.84-face.z*.54>.51?.64:.14).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
  }
  geometry.dispose();
  return clast;
}

// A bleached root log with interrupted bark, an eroded tip and a broken
// branch collar. Both ends follow the sampled grade of the actual strand.
function strandDriftwood(T) {
  const position=[],colors=[],index=[],paint=new T.Color();
  const tube=(rings,cross,branch)=>{
    const offset=position.length/3;
    for(const [i,[x,y,z,r]] of rings.entries())for(let k=0;k<cross;k++){
      const a=k*Math.PI*2/cross, fluted=1+.063*Math.sin(3*a+i*.35)+.043*Math.sin(a*7-.4*i);
      const sing=Math.sin(a),cos=Math.cos(a),rad=r*fluted;
      position.push(x+(branch?-.042*cos*r:0),y+cos*rad*(branch?.66:.85),z+sing*rad);
      const bark=k===2||k===3&&i<5||k>=8&&i%6>1;
      paint.set(bark?'#948578':(k+i*3)%5===0?'#b0a48d':'#c3b59b').multiplyScalar(.88+.13*Math.sin(a+1));
      colors.push(paint.r,paint.g,paint.b);
      if(i){
        const j=offset+i*cross+k,n=offset+i*cross+(k+1)%cross;
        index.push(j-cross,n-cross,j,n-cross,n,j);
      }
    }
    for(const end of [0,rings.length-1]){
      const [x,y,z]=rings[end],cap=position.length/3;
      position.push(x+(end?.005:-.009),y-.02,z+.011);paint.set('#b8ac92');colors.push(paint.r,paint.g,paint.b);
      for(let i=0;i<cross;i++){
        const a=offset+end*cross+i,b=offset+end*cross+(i+1)%cross;
        if(end)index.push(a,b,cap);else index.push(b,a,cap);
      }
    }
  };
  tube([[-.50,.51,.13,.34],[-.475,.52,.10,.59],[-.404,.54,.03,.82],[-.19,.56,-.09,.85],
    [.027,.54,-.13,.84],[.195,.49,-.075,.67],[.37,.40,.086,.56],[.485,.46,.22,.32],[.5,.47,.24,.18]],12,false);
  tube([[.12,.66,-.05,.48],[.138,.88,-.14,.39],[.154,1.16,-.24,.25],[.20,1.36,-.29,.12],
    [.237,1.39,-.31,.07]],8,true);
  tube([[-.24,.60,-.09,.37],[-.245,.71,.43,.25],[-.29,.78,.75,.12],[-.31,.74,.88,.06]],7,true);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('color',new T.Uint8BufferAttribute(colors.map(v=>Math.round(v*255)),3,true));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

export function raisedBeachGeometry(T,variant){
  const pos=[],rgb=[],uv=[],indices=[],sides=19,colour=new T.Color(),moss=new T.Color('#929967');
  const strata=[[-.035,1],[.055,.99],[.15,.95],[.25,.98],[.36,.87],[.44,.89],
    [.56,.76],[.68,.79],[.77,.69],[.86,.61],[.91,.43],[.92,.20]];
  for(const [j,[level,radius]] of strata.entries()){
    for(let i=0;i<sides;i++){
      const angle=i*Math.PI*2/sides,dx=Math.cos(angle),dz=Math.sin(angle);
      const k=variant?1.6:.34;
      const lobes=.92+.087*Math.sin(3*angle+k)+.043*Math.cos(7*angle+.45);
      const buttress=Math.max(0,Math.cos(angle*3+k))**4;
      const rib=.065*buttress*Math.sin(Math.PI*Math.max(0,level))+.033*Math.cos(5*angle-2*level+k)*level;
      const r=radius*lobes+rib;
      const gullies=.85+.105*Math.cos(angle+k)+.089*Math.sin(3*angle-2*k);
      const step=level*(1-level)*(.050*Math.cos(3*angle+k)+.026*Math.sin(8*angle+k));
      const y=level*gullies+step;
      const x=r*dx+level*(variant?.18:-.11),z=r*dz+level*(variant?-.14:.10);
      pos.push(x,y,z);
      const seam=.5+.5*Math.sin(15*y-1.4*x+2*z+k);
      colour.set(variant?'#cab8a1':'#cec5ae').lerp(moss,Math.max(0,(j-7)/4)*(.65+.25*Math.sin(5*angle+k)));
      colour.multiplyScalar(.91+.10*seam-.08*(1-buttress)*(1-Math.abs(.43-y)));
      rgb.push(colour.r,colour.g,colour.b);uv.push((2*x+1.7*z)*.71,1.63*y+.34*x);
      if(j){
        const a=(j-1)*sides+i,b=(j-1)*sides+(i+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  pos.push(variant?.18:-.11,.868,variant?-.14:.10);rgb.push(moss.r,moss.g,moss.b);uv.push(0,.95);
  const last=(strata.length-1)*sides,tip=pos.length/3-1;
  for(let k=0;k<sides;k++)indices.push(last+k,tip,last+(k+1)%sides);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}

export const THREE_REVISION = THREE.REVISION;
// Home's DOM cast owns its screen position. Align the clear ground beneath it,
// without changing the exploration camera or inventing terrain collision.
const homeGroundPoint = new THREE.Vector3();
export function alignHomeGround(camera, width, height, anchorY) {
  if (!Number.isFinite(anchorY)) return;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  homeGroundPoint.set(0, 0, -550).project(camera);
  const projectedY = (1 - homeGroundPoint.y) * height / 2;
  camera.setViewOffset(width, height, 0, projectedY - anchorY, width, height);
  camera.updateProjectionMatrix();
}
// Upward ground leaves reuse the palm mesh with a proper rotation, never a
// negative instance scale (which would invert Lambert normal/winding parity).
export function frondPose(pt) {
  return { sx: pt.len, sy: pt.len * (pt.droop || 0.5), sz: pt.w,
    ry: Math.PI / 2 - pt.dir + (pt.rise ? Math.PI : 0), rz: pt.rise ? Math.PI : 0 };
}

// Shallow carving inside the existing stone head: all original corners/edges
// survive, and no new vertex projects outside the old icosahedron hull.
export function statueHeadGeometry() {
  const base = new THREE.IcosahedronGeometry(1, 0), src = base.attributes.position;
  const positions = [], colors = [];
  const triangle = (a, b, c, shade = 1) => {
    for (const p of [a, b, c]) { positions.push(p.x, p.y, p.z); colors.push(shade, shade, shade); }
  };
  for (let i = 0; i < src.count; i += 3) {
    const outer = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(src, i + j));
    const normal = outer[1].clone().sub(outer[0]).cross(outer[2].clone().sub(outer[0])).normalize();
    if (normal.z < 0.9 || Math.abs(normal.y) > 1e-6) { triangle(...outer); continue; }
    const side = Math.sign(normal.x), plane = normal.dot(outer[0]);
    const onFace = ([x, y]) => new THREE.Vector3(x, y, (plane - normal.x * x) / normal.z);
    const holes = [
      { points: [[.15,.10],[.32,.10],[.32,.17],[.15,.17]], depth: .03, shade: .62 },
      // Two short grooves leave the original central stone ridge as a low nose.
      { points: [[.035,.035],[.13,-.18],[.035,-.18]], depth: .018, shade: .88 }
    ].map(h => ({ ...h, points: h.points.map(([x,y]) => new THREE.Vector2(side * x,y)) }));
    const contour = outer.map(p => new THREE.Vector2(p.x,p.y));
    const planar = contour.concat(...holes.map(h => h.points));
    for (const face of THREE.ShapeUtils.triangulateShape(contour, holes.map(h => h.points))) {
      const v = face.map(j => onFace(planar[j].toArray()));
      if (v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).dot(normal) < 0) v.reverse();
      triangle(...v);
    }
    for (const hole of holes) {
      // CCW viewed from outside; floor and rim share exactly the same vertices.
      const rim = hole.points.map(p => onFace(p.toArray()));
      if (rim[1].clone().sub(rim[0]).cross(rim[2].clone().sub(rim[0])).dot(normal) < 0) rim.reverse();
      const floor = rim.map(p => p.clone().addScaledVector(normal, -hole.depth));
      for (let j = 1; j < floor.length - 1; j++) triangle(floor[0], floor[j], floor[j+1], hole.shade);
      for (let j = 0; j < rim.length; j++) {
        const k = (j + 1) % rim.length;
        triangle(rim[j], rim[k], floor[k]); triangle(rim[j], floor[k], floor[j]);
      }
    }
  }
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals(); return g;
}

const TAU = Math.PI * 2;
const HOR_BASE = 0.30, FEET_FRAC = 0.80;   // 2D の createCanvasRenderer と おなじ

const roomRay=new THREE.Ray(),roomHit=new THREE.Vector3();
export function coastalRoomSight(f){
  const box=(x,z,width,depth,bottom,top)=>new THREE.Box3(
    new THREE.Vector3(x-width/2-7,bottom-7,z-depth/2-7),new THREE.Vector3(x+width/2+7,top+7,z+depth/2+7));
  const [counter,shelf]=f.fixtures;
  const tableY=f.use==='home'?72:f.use==='fish'?107:91;
  const shelfY=f.use==='home'?153:f.use==='fish'?117:127;
  return [
    box(counter.x-f.x,f.z-counter.z,counter.width,counter.depth,0,tableY),
    box(shelf.x-f.x,f.z-shelf.z,shelf.width,shelf.depth,0,shelfY),
    box(counter.x-f.x-4,f.z-counter.z+(f.use==='home'?-18:22),32,32,f.eaveHeight-63,f.eaveHeight)
  ];
}

// Work in the room's own horizontal axes, including the rotated auction shed.
// A point on the swept sightline reaches the wall before its near plane does.
// Taking a real photograph from below the roof keeps the entire envelope opaque.
export function coastalRoomEye(room,player,yaw,pitch,result={},shoulderView=false) {
  const cs=room.cos??1, sn=room.sin??0, dx=player.x-room.x,dz=room.z-player.z;
  const x=dx*cs-dz*sn,z=dx*sn+dz*cs;
  const halfW=room.width*.5,halfD=room.depth*.5;
  const laneWidth=room.opening*.5+27;
  const approach=room.doorX!=null && Math.abs(player.x-room.doorX)<laneWidth &&
    z>=halfD && z<halfD+93;
  const aroundShed=room.doorX==null ? Math.hypot(Math.max(0,Math.abs(x)-halfW),Math.max(0,Math.abs(z)-halfD)):0;
  if(room.doorX==null ? aroundShed>=93 : Math.abs(x)>halfW || (Math.abs(z)>halfD && !approach))return null;
  const t=Math.max(0,Math.min(1,room.doorX==null?1-aroundShed/93:(halfD+93-z)/93));
  const lateral=approach?Math.min(1,Math.max(0,(laneWidth-Math.abs(player.x-room.doorX))/26)):1;
  const blend=approach || aroundShed>0 ? t*t*(3-2*t)*lateral*lateral*(3-2*lateral):1;
  const bkX=-Math.sin(yaw),bkZ=Math.cos(yaw);
  const ux=bkX*cs-bkZ*sn,uz=bkX*sn+bkZ*cs;
  const edge=(at,direction,half)=>Math.abs(direction)<1e-6?Infinity:
    Math.max(0,(Math.sign(direction)*(half-13)-at)/direction);
  const orbit=Math.max(24,Math.cos(pitch)*189-Math.sin(pitch)*38);
  let depth=Math.min(orbit,edge(x,ux,halfW),edge(z,uz,halfD));
  // At the public door the lens can remain on the street, looking through
  // the physical opening while the character steps across the flush sill.
  if(room.doorX!=null && uz>.08){
    const edgeAt=(halfD-z)/uz;
    if(edgeAt>=-93 && Math.abs(room.x+x+ux*edgeAt-room.doorX)<room.opening*.5-16){
      depth=Math.min(orbit,edge(x,ux,halfW));
    }
  }
  let lateralEye=0;
  if(shoulderView){
    // When a wall immediately behind the character shortens the orbit, keep
    // the lens next to their shoulder. The heading still belongs to the
    // player. Available clearance changes continuously across a room corner.
    const atX=x+ux*depth,atZ=z+uz*depth;
    const right=Math.min(48,edge(atX,uz,halfW),edge(atZ,-ux,halfD));
    const left=Math.min(48,edge(atX,-uz,halfW),edge(atZ,ux,halfD));
    const tight=1-smoothT(44,156,depth);
    const preference=Math.max(-1,Math.min(1,(right-left+16)/16));
    lateralEye=preference*Math.min(preference>=0?right:left,9+33*tight)*tight;
  }
  // The eye must also clear tall bookshelves, the scale and hanging lamps.
  // Trace in the local floor frame, so the rotated market uses its own posts.
  let height=Math.max(64,Math.min(room.eaveHeight-28,113+Math.sin(pitch)*87));
  height=Math.max(height,146-Math.min(60,depth));
  if(room.doorX!=null && z+uz*depth>halfD-8)height=Math.min(height,147);
  if(room.sight?.length){
    const pivot=player.restEyeY??137;
    roomRay.origin.set(x,pivot,z);roomRay.direction.set(ux*depth+uz*lateralEye,height-pivot,uz*depth-ux*lateralEye);
    const length=roomRay.direction.length();
    if(length>1){
      roomRay.direction.multiplyScalar(1/length);
      let safe=length;
      for(const solid of room.sight){
        if(roomRay.intersectBox(solid,roomHit))safe=Math.min(safe,Math.max(0,roomRay.origin.distanceTo(roomHit)-1));
      }
      depth*=safe/length;lateralEye*=safe/length;
      height=pivot+(height-pivot)*safe/length;
    }
  }
  const ex=x+ux*depth+uz*lateralEye,ez=z+uz*depth-ux*lateralEye;
  result.x=room.x+cs*ex+sn*ez;result.z=-room.z-sn*ex+cs*ez;
  result.y=(room.floorY||0)+height;result.near=3.5;result.blend=blend;
  result.focal=shoulderView ? .29+.23*smoothT(60,189,depth) : .32+Math.min(1,depth/175)*.255;
  return result;
}

// The lower lighthouse is a round room. Intersect the camera boom with the
// interior face of the actual ring, except for a view through the open door.
export function keeperRoomEye(court,ground,player,yaw,pitch,result={}){
  const x=player.x-court.x,z=court.z-player.z;
  const co=Math.cos(court.bearing),si=Math.sin(court.bearing);
  const along=x*co+z*si,across=z*co-x*si;
  const inner=court.radius-court.thickness,range=Math.hypot(x,z);
  const apron=along>inner-14 && Math.abs(across)<court.radius*Math.sin(court.doorHalfAngle)-14;
  if(range>inner && (!apron || along>court.radius+49))return null;
  const ux=-Math.sin(yaw),uz=Math.cos(yaw);
  const dot=x*ux+z*uz,rr=inner-9;
  const discriminant=dot*dot+rr*rr-x*x-z*z;
  const edge=discriminant>=0?Math.max(0,-dot+Math.sqrt(discriminant)):0;
  const crossX=x+ux*edge,crossZ=z+uz*edge;
  const port=crossX*co+crossZ*si>0 && Math.abs(crossZ*co-crossX*si)<inner*Math.sin(court.doorHalfAngle)-12;
  const boom=port?181:Math.min(181,edge),blend=apron?1-smoothT(inner-6,court.radius+49,along):1;
  result.x=player.x+ux*boom;result.z=-player.z+uz*boom;
  result.y=ground+Math.max(88,Math.min(155,115+Math.sin(pitch)*48));result.near=3.5;
  result.blend=blend;result.focal=.32+.16*smoothT(25,165,boom);
  return result;
}

// Visual Quality pass (2026-10-02): static ambient contact, not a new sun /
// weather system. Only world silhouettes contribute. Reused by ground, paths
// and banks; no shadow meshes, transparent layers or per-frame instance writes.
export function contactFootprints(objects) {
  const out = [], eligible = /^(broadleaf|bigtree|conifer|palm|buttress|house|tower|wall|temple|dome|rock|rockwall|ledge|ruin|pillar|statue|lm_)/;
  for (const ob of objects) {
    if (!eligible.test(ob.type)) continue;
    let baseDone = false, crownDone = false;
    for (const p of ob.parts || []) {
      const crown = p.shape === 'crown' && !crownDone;
      const base = !baseDone && (p.y || 0) <= 2 && /^(trunk|box|rock|cliff|wpost|mound|dome)$/.test(p.shape);
      if (!crown && !base) continue;
      let rx = p.r || p.rx || 12, rz = p.r || p.rz || rx;
      if (base) { baseDone = true; rx = rx * 1.3 + 14; rz = rz * 1.3 + 14; }
      if (crown) { crownDone = true; rx *= 1.15; rz *= 1.15; }
      out.push({ x: ob.x + (p.dx || 0), z: ob.z + (p.dz || 0), rx: Math.min(240, rx), rz: Math.min(240, rz),
        angle: p.ang || 0, strength: crown ? 0.16 : 0.26 });
    }
  }
  return out;
}

// All receiving surfaces use world coordinates, including InstancedMesh roads.
// The field is baked once per scene, sampled once per fragment and disposed with
// the scene. Clamp accumulation so dense forests retain readable ground color.
function contactMaterial(material, texture, bounds) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.worldContact = { value: texture };
    shader.uniforms.worldContactBounds = { value: bounds };
    shader.vertexShader = 'varying vec2 vWorldContact;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 contactPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        contactPosition = instanceMatrix * contactPosition;
      #endif
      vWorldContact = (modelMatrix * contactPosition).xz;
      #include <project_vertex>`);
    shader.fragmentShader = 'uniform sampler2D worldContact;\nuniform vec4 worldContactBounds;\nvarying vec2 vWorldContact;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 contactUV = (vec2(vWorldContact.x, -vWorldContact.y) - worldContactBounds.xy) / worldContactBounds.zw;
      diffuseColor.rgb *= max(vec3(0.64), texture2D(worldContact, contactUV).rgb);`);
  };
  material.customProgramCacheKey = () => 'world-contact-v1';
  return material;
}

export function webgl2Available(doc = typeof document !== 'undefined' ? document : null) {
  try { const c = doc && doc.createElement('canvas'); return !!(c && c.getContext && c.getContext('webgl2')); } catch (_) { return false; }
}

// script.js は <script type="module"> で よむ ので、ここで window に のせる(Node の テストは import で つかう)
if (typeof window !== 'undefined') window.NaotocchiMeguru3D = { createMeguru3D: (M, opts) => createMeguru3D(M, opts), webgl2Available, THREE_REVISION };

// start(container, { renderer }) に わたす factory
export function createMeguru3D(M, opts = {}) {
  return (o) => createHybridRenderer(M, o, opts);
}

function createHybridRenderer(M, o, opts) {
  const r2d = M.createCanvasRenderer(o);
  let r3d = null, failed = false, active = false, fadeOn = false, adaptiveOn = true, diagWant = false, failReason = null;
  let ctx = o.ctx, W = o.W, H = o.H;
  // v2(F3): corridor(地域の あいだの 道)も 3D。3D の 地域 どうしを むすぶ 道は 3D 世界 → 3D の 道 → 3D 世界 と つづく
  const want = (view) => {
    const w = view && view.world;
    if (!w || opts.force2d || failed) return false;
    if (w.corridor) return !!w.chartFrom && !!w.corridorTo && M.WORLD3D_REGIONS.has(w.chartFrom) && M.WORLD3D_REGIONS.has(w.corridorTo);
    return !!w.world3d && M.WORLD3D_REGIONS.has(w.regionId);
  };
  // 実機の 計測(&perf=1): フレームの 間かく(avg / p95 / p99 / 60ms 超)と 3D の draw call・三角形を 画面の 左上に
  const gaps = []; let lastNow = 0, animLv = 2;
  // Character 3D Pilot(QA: &char3d=1)。セーブには のこさない。r3d を つくりなおしても おなじ 設定
  const char3dOpts = { on: !!opts.char3d, playerKey: opts.playerKey || null, faceMode: opts.char3dFace || 'C', force: null, hooks: {} };
  function perfText(now) {
    if (lastNow) { gaps.push(now - lastNow); if (gaps.length > 600) gaps.shift(); }
    lastNow = now;
    if (!ctx || gaps.length < 10) return;
    const xs = gaps.slice().sort((a, b) => a - b), q = (k) => xs[Math.min(xs.length - 1, Math.floor(xs.length * k))];
    const avg = xs.reduce((a, b) => a + b, 0) / xs.length, st = r3d && active ? r3d.stats() : null;
    const lines = [(active ? '3D' : '2D') + ' avg ' + avg.toFixed(1) + ' p95 ' + q(0.95).toFixed(0) + ' p99 ' + q(0.99).toFixed(0) + ' >60 ' + xs.filter((v) => v > 60).length + '/' + xs.length];
    if (st) lines.push('calls ' + st.calls + ' tris ' + (st.triangles / 1000).toFixed(0) + 'k tex ' + st.textures + ' js ' + st.drawMsAvg.toFixed(1) + 'ms dpr ' + st.pixelRatio);
    // v2(F1 / F2): ghost の pool(visible / attached / pool)と すかして いる 物の 数、player の 絵が 見えて いるか(見えない frame の 数)
    if (st && st.ghosts) lines.push('ghost ' + st.ghosts.visible + '/' + st.ghosts.attached + '/' + st.ghosts.total + ' hid ' + st.ghosts.hiddenObjects + ' player ' + (st.player.ok ? 'ok' : 'NG:' + st.player.why) + ' miss ' + st.player.missFrames);
    // Geometry pass(HQ-1〜3): ray で 見える 本数(足 / むね / あたま)・3 本とも かくれた 回数・さえぎった 形・長い frame(> 50ms)・instance 送り・解像度の 段
    if (st && st.diag && st.diag.on) lines.push('ray ' + st.diag.ray.seen + '/' + st.diag.ray.of + ' occl ' + st.diag.occlFrames + '/' + st.diag.rayChecks + (st.diag.ray.blk ? ' blk ' + st.diag.ray.blk : '') + ' long ' + st.diag.longFrames + ' up ' + st.diag.uploads + (st.diag.dprSteps.length ? ' dpr→' + st.diag.dprSteps.join('→') : ''));
    if (st && st.char3d) lines.push('c3d ' + st.char3d.live + ' actors · ' + st.char3d.templates + ' tpl · ' + (st.char3d.tris / 1000).toFixed(0) + 'k tris · mat ' + st.char3d.materials + ' · fb ' + st.char3d.fallbacks);
    ctx.save(); ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    lines.forEach((t, i) => { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(4, 40 + i * 14, ctx.measureText(t).width + 6, 14); ctx.fillStyle = '#fff'; ctx.fillText(t, 7, 41 + i * 14); });
    ctx.restore();
  }
  function fail(err) {
    failed = true; failReason = String((err && err.message) || err || 'unknown');
    if (r3d) { try { r3d.destroy(); } catch (_) { /* もう こわれて いる */ } r3d = null; }
    setActive(false);
    if (opts.onFallback) { try { opts.onFallback(err); } catch (_) { /* diagnostics must not interrupt Canvas */ } }
  }
  function setActive(on) {
    if (on === active) return;
    active = on;
    if (r3d) r3d.show(on);
    if (o.canvas && o.canvas.style) o.canvas.style.background = on ? 'transparent' : '';
  }
  const api = {
    draw(view, now) {
      M.prepareExpressions?.(view, now);
      if (want(view)) {
        try {
          if (!r3d) { r3d = create3DRenderer(M, Object.assign({}, o, { ctx, W, H, char3d: char3dOpts }), () => fail(new Error('webgl context lost'))); r3d.setOccluderFade(fadeOn); r3d.setAnimLevel(animLv); r3d.setDiag(diagWant || !!opts.perf); r3d.setAdaptiveDpr(adaptiveOn); }
          setActive(true);
          r3d.draw(view, now);
          if (opts.perf) perfText(now);
          return;
        } catch (err) { fail(err); }
      }
      setActive(false);
      r2d.draw(view, now);
      if (opts.perf) perfText(now);
    },
    resize(n) { ctx = n.ctx || ctx; W = n.W || W; H = n.H || H; r2d.resize(n); if (r3d) { try { r3d.resize({ ctx, W, H }); } catch (err) { fail(err); } } },
    destroy() { const old = r3d; r3d = null; try { if (old) old.destroy(); } catch (err) { fail(err); } finally { setActive(false); r2d.destroy(); } },
    setAnimLevel(v) { animLv = v; if (r2d.setAnimLevel) r2d.setAnimLevel(v); if (r3d) r3d.setAnimLevel(v); },
    setDistant(v) { if (r2d.setDistant) r2d.setDistant(v); },
    project: (x, z) => (r2d.project ? r2d.project(x, z) : null),
    get spriteStats() { return r2d.spriteStats; },
    get is3D() { return active; },
    soundscape() { return active ? r3d?.soundscape() : null; },
    ferryChart() { return active ? r3d?.ferryChart() : null; },
    get reefPassageReady() {return active && !!r3d?.reefPassageReady;},
    get reefPassageDepth() {return active ? r3d?.reefPassageDepth ?? 0 : 0;},
    prepareFerryGround(world,budget,key) { if(active)r3d?.prepareFerryGround(world,budget,key); },
    get failed() { return failed; },
    capturePhoto() { return active ? r3d.capturePhoto() : Promise.resolve(null); },
    fieldNotes() { return active ? r3d?.fieldNotes()||[] : []; },
    reliefHeight(x,z) { return active ? r3d?.reliefHeight(x,z)??0 : 0; },
    coastFind(player) { return active && r3d?.coastFind(player); },
    collectCoast(player) { return active && r3d?.collectCoast(player); },
    measureFrames(probe) { return active ? r3d?.measureFrames(probe) : null; },
    stats3d() { return r3d ? r3d.stats() : null; },
    probeNow() { return r3d && active ? r3d.probeNow() : null; },   // QA(Geometry pass HQ-2)
    frames3d() { return r3d ? r3d.frames() : 0; },
    triBreakdown() { return r3d ? r3d.triBreakdown() : null; },
    loseContext() { if (r3d) r3d.loseContext(); },   // QA: context lost の ためし
    setOccluderFade(on) { fadeOn = !!on; if (r3d) r3d.setOccluderFade(fadeOn); },   // QA: すかし あり / なし の くらべ
    setAdaptiveDpr(on) { adaptiveOn = !!on; if (r3d) r3d.setAdaptiveDpr(adaptiveOn); },   // QA: headless の しゃしんは 解像度を 固定
    get playerVisible() { const st = r3d && active ? r3d.stats() : null; return st ? st.player : { ok: true, why: '2d', missFrames: 0 }; },   // QA(v2 F1)
    // ---- Character 3D Pilot の QA まど(セーブに のこさない)
    setChar3D(on) { char3dOpts.on = !!on; if (r3d) r3d.char3dChanged(); },
    get char3d() { return char3dOpts.on; },
    setChar3DForce(name) { char3dOpts.force = name || null; },          // QA: 3D の 表情を 強制(通常の カメラ距離で 読めるか)
    setChar3DFace(m) { char3dOpts.faceMode = m; if (r3d) r3d.char3dChanged(); },
    char3dHooks(h) { char3dOpts.hooks = h || {}; if (r3d) r3d.char3dChanged(); },   // QA: 1 actor だけ こわす(actor 単位 fallback)
    char3dReact(kind) { return r3d ? r3d.char3dReact(kind) : 0; },
    get char3dPresenter() { return r3d ? r3d.charPresenter : null; },
    // QA: 3D の キャラの しらべ もの(表情 QA が つかう)。ふだんは off
    setDiag3d(on) { diagWant = !!on; if (r3d) r3d.setDiag(diagWant); },
    diag3d() { return { active, failed, failReason, webgl2: webgl2Available(), detail: r3d && active ? r3d.diag() : null }; },
  };
  return api;
}

// すかす 物を えらぶ: カメラ (ex, ez) → player の 線分に、あたりの まる(+ キャラの はば)が かかる かたい 物 だけ(8 つ まで)。
// きょり・むき・大きさ では えらばない(とおい から すける こと は ない)。線分から はずれたら すぐ もとに もどる
// v2(Human QA v1 F1): 判定の 半径は あたり(幹)では なく **見た目の 半径**(oc.vr: えだはり・ひさし まで)。幹が 線分から 外れて いても
// えだはりが player を 隠す ことが ある。高さ(oc.top)が 線分の その 位置の 高さ(camH → 0)に とどかない 低い 物は すかさない
// Geometry pass(2026-10-02・Human QA AD v1 HQ-2): 候補を ぜんぶ あつめて「線分に ふかく かかる 順」(d − 半径 が 小さい 順)に 12 まで。
// 以前は 配列の 順で 8 つで 打ち切り → 密な 森 / ジャングルで ほんとうに 隠して いる 物が もれて player が 見えなく なった。
// 中心は あたりの まる(oc.ob.collision)か、あたりの ない 高い 物(ヤシ・電柱・サボテン …)は oc.c
export const OCCLUDER_MAX = 16;
export function pickOccluders(occluders, ex, ez, player, actorSize, camH) {
  const want = new Set();
  if (!player) return want;
  const vx = player.x - ex, vz = player.z - ez, L2 = vx * vx + vz * vz || 1, cand = [];
  for (const oc of occluders) {
    // 線分(カメラ → player)までの きょり。カメラの まわりの 大きな 物(がけの 中 / うしろに カメラが ある)も 入る(HQ-2: ジャングルの どうくつ)
    const c = oc.c || oc.ob.collision, t0 = ((c.x - ex) * vx + (c.z - ez) * vz) / L2, t = Math.max(0, Math.min(1, t0));
    const d = Math.hypot(c.x - ex - vx * t, c.z - ez - vz * t), R = Math.max(oc.r, oc.vr || 0) + actorSize * 0.45;
    if (d >= R) continue;
    if (camH > 0 && oc.top != null && oc.top < camH * (1 - t) * 0.5) continue;   // 線分より ずっと 低い 物(小石・切り株)は player を 隠さない
    cand.push([d - R, oc]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < cand.length && i < OCCLUDER_MAX; i++) want.add(cand[i][1]);
  return want;
}
// ghost(すかしの 半透明の かたち)の pool の 契約(v2・Human QA v1 F2)。pure: three に よらない ので Node の テストで しばる。
//   wanted: この frame に ほしい ghost の 鍵(owner:ref)の 配列。make(key) で 新しい ghost を つくる。
//   ・使う ものだけ visible。使わなかった ものは その frame で hidden。
//   ・1 frame 使われなければ scene から はずす(detach)。pool には のこして つかいまわす(上限 GHOST_POOL_MAX、こえた ぶんは dispose)
//   ・ghost ごとに owner / createdFrame / lastUsed を もつ(perf 表示 と stats3d().ghosts)
export const GHOST_POOL_MAX = 16;
export function ghostPoolStep(pool, wanted, frame, hooks) {
  const byKey = new Map(); for (const g of pool) byKey.set(g.key, g);
  const used = new Set();
  for (const key of wanted) {
    let g = byKey.get(key);
    if (!g) { g = pool.find((q) => !used.has(q) && !wanted.includes(q.key)) || null; if (g) { byKey.delete(g.key); g.key = key; byKey.set(key, g); } }
    if (!g) { g = { key, createdFrame: frame, lastUsed: frame, visible: false, attached: false }; pool.push(g); byKey.set(key, g); }
    g.lastUsed = frame; g.visible = true; used.add(g);
    if (!g.attached) { g.attached = true; if (hooks && hooks.attach) hooks.attach(g); }
    if (hooks && hooks.place) hooks.place(g, key);
  }
  for (const g of pool) {
    if (used.has(g)) continue;
    g.visible = false;
    if (g.attached && frame - g.lastUsed >= 1) { g.attached = false; if (hooks && hooks.detach) hooks.detach(g); }
  }
  while (pool.length > GHOST_POOL_MAX) { const i = pool.findIndex((q) => !used.has(q)); if (i < 0) break; const [g] = pool.splice(i, 1); if (g.attached && hooks && hooks.detach) hooks.detach(g); if (hooks && hooks.dispose) hooks.dispose(g); }
  return { visible: used.size, attached: pool.filter((g) => g.attached).length, total: pool.length };
}
// すかしの ghost の 濃さ と、線分から はずれた あと すかした まま に する frame 数(Geometry pass・HQ-1)
const LEAF_N = [7, 13, 21];
const CROWN_SHAPES = new Set(['crown', 'crownBig', 'crownSmall']);
const AUT_DARK = new THREE.Color('#9a5f28'), AUT_MID = new THREE.Color('#c8843a'), AUT_LITE = new THREE.Color('#e8a85a');   // 2D の 大木 / 公園 / 川の 木の 秋   // 2D の RENDER_TUNING.anim.counts(animLv 0 / 1 / 2。2D は どの 段でも えがく)
export const GHOST_OPACITY = 0.34, GHOST_OPACITY_BIG = 0.16, FADE_HOLD = 6;
// ray 診断の 格子(pure・three に よらない): instance の リスト(shape → [{ x, y, z, sx, sy, sz }]、three 座標)を xz の ます目に。
// rayCandidates はカメラ → player の 線分が とおる ます目の instance(shape, index)を かえす。ray で「ほんとうに 見えて いるか」を しらべる 候補
export const RAY_CELL = 160;
export function buildRayGrid(inst, skip) {
  const grid = new Map();
  for (const shape of Object.keys(inst)) {
    if (skip && skip.has(shape)) continue;
    inst[shape].forEach((it, i) => {
      const r = Math.min(400, Math.max(Math.abs(it.sx), Math.abs(it.sz)) * (shape === 'palmStem' ? 3.5 : shape === 'wbox' || shape === 'box' || shape === 'wslab' || shape === 'plank' ? 1.5 : 1.15) + 4);
      const x0 = Math.floor((it.x - r) / RAY_CELL), x1 = Math.floor((it.x + r) / RAY_CELL), z0 = Math.floor((it.z - r) / RAY_CELL), z1 = Math.floor((it.z + r) / RAY_CELL);
      const entry=[shape,i];
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = gx + ',' + gz; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(entry); }
    });
  }
  return grid;
}
export function rayCandidates(grid, ax, az, bx, bz) {
  const out = [], seen = new Set(), cells = new Set(), L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (RAY_CELL / 2)));
  for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; cells.add(Math.floor(x / RAY_CELL) + ',' + Math.floor(z / RAY_CELL)); }
  for (const c of cells) for (const e of grid.get(c) || []) { const key = e[0] + ':' + e[1]; if (!seen.has(key)) { seen.add(key); out.push(e); } }
  return out;
}
// player の 絵が この frame で ほんとうに 見えるか(v2・F1)。座標に いる のに 描かれない 状態を 1 つの 判定に まとめる
export function billboardVisible(m, fogFar, dist) {
  if (!m || !m.visible) return { ok: false, why: 'hidden' };
  const s = m.scale; if (!(Number.isFinite(s.x) && Number.isFinite(s.y) && Math.abs(s.x) > 1 && s.y > 1)) return { ok: false, why: 'scale' };
  if (!m.material || !m.material.map) return { ok: false, why: 'texture' };
  if (m.material.fog && fogFar != null && dist != null && dist >= fogFar) return { ok: false, why: 'fog' };
  return { ok: true, why: '' };
}

export function activeActorVisible(presenter, actor, billboard, fogFar, dist, camera) {
  const inst = presenter && presenter.instanceOf ? presenter.instanceOf(actor) : null;
  if (!inst) return { ...billboardVisible(billboard, fogFar, dist), mode: '2d', pixelVisibility: 'NOT_MEASURED' };
  const bad = (why) => ({ ok: false, why, mode: '3d', pixelVisibility: 'NOT_MEASURED' });
  if (!inst.holder || !inst.root || inst.disposed) return bad('3d-detached');
  let attached = false;
  for (let o = inst.holder; o; o = o.parent) {
    if (!o.visible) return bad('3d-hidden');
    if (![o.scale.x,o.scale.y,o.scale.z,o.position.x,o.position.y,o.position.z].every(Number.isFinite)) return bad('3d-transform');
    if ([o.scale.x,o.scale.y,o.scale.z].some(v => Math.abs(v) < 1e-8)) return bad('3d-scale');
    if (o === presenter.scene) attached = true;
  }
  if (!attached) return bad('3d-detached');
  let bodies = 0, inFrustum = 0;
  let frustum = null;
  if (camera) {
    camera.updateMatrixWorld(true);
    inst.holder.updateMatrixWorld(true);
    frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  inst.root.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes?.position?.count) return;
    for (let p=m;p&&p!==inst.holder;p=p.parent) if (!p.visible || [p.scale.x,p.scale.y,p.scale.z].some(v=>!Number.isFinite(v)||Math.abs(v)<1e-8)) return;
    const mats=Array.isArray(m.material)?m.material:[m.material];
    if (!mats.some(mat=>mat && mat.visible!==false && (!mat.transparent || mat.opacity>0))) return;
    bodies++;
    if (!frustum || frustum.intersectsObject(m)) inFrustum++;
  });
  if (!bodies) return bad('3d-no-body-mesh');
  if (!inFrustum) return bad('3d-frustum');
  return { ok:true, why:'', mode:'3d', meshes:bodies, inFrustum, pixelVisibility:'NOT_MEASURED' };
}

// ---------------------------------------------------------------- Water v2(Human QA v1 F10): 水は いみ ごとに べつの geometry。池を ならべて 川や 海に 見せない

// ---------------------------------------------------------------- Geometry pass(2026-10-02・Human QA AD v1 HQ-5 / HQ-6): Terrain v1 と 小川 / 川 v3
// 地形は 見た目 だけ(あたり・道・spot は 2D の まま)。意味の ある 起伏: 道 / spot = 平ら、建物の 敷地 = 平ら、ひらけた ところ = ゆるい 丘 / くぼみ、
// 森 = 根の こまかい 起伏、砂丘 = 尾根、雪 = 道ばたの 土手、がけ = 足もとの もりあがり、海 / 湖 = 水へ むかって ひくく、池 = 浅い くぼ地、
// 小川 / 川 = 谷(川底 + 岸)。ランダムな こぶを 全面に まかない(hill は ひらけた ところ だけ・道から 30〜340 で 0 → 1)
export const TERRAIN_CELL = 80;
export const STREAM_WATER_Y = { creek: -9, river: -11, ditch: -5 }, BRIDGE_DECK_Y = 6;   // 橋の 床の 上面(meguru.js の BRIDGE_DECK と おなじ)
function vnoise(seed) {
  const hh = (ix, iz) => { let n = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295 * 2 - 1; };
  return (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz), a = hh(ix, iz), b = hh(ix + 1, iz), c = hh(ix, iz + 1), d = hh(ix + 1, iz + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; };
}
const smoothT = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// 小川 / 川の 断面(中心からの きょり d、はば w): 岸の 上(地面)→ 岸の ふち → 土の 斜面 → 砂利 → 川底。null = 帯の そと
export const STREAM_BED = [[1, 75, 'g'], [1, 35, 0.6], [1, 8, -6], [0.6, 0, -13], [0, 0, -17]];
export function streamBedY(d, w, river, ditch) {
  const k = river ? 1.35 : ditch ? 0.55 : 1, pts = STREAM_BED.map(([a, b, y]) => [a * w + b, y === 'g' ? 0.3 : y * k]);
  if (d >= pts[0][0]) return null;
  for (let i = 0; i < pts.length - 1; i++) { const [d0, y0] = pts[i], [d1, y1] = pts[i + 1]; if (d <= d0 && d >= d1) return y1 + (y0 - y1) * (d - d1) / ((d0 - d1) || 1); }
  return pts[pts.length - 1][1];
}
// 帯の データ(はばが 点ごとに かわる): pts = [{ x, z, w }]、lanes = [{ a, b, y | 'g', c }](左 −、右 +。o = s × (a × w + b))。groundAt(x, z) で 'g' の 高さ
export function streamStripData(pts, lanes, groundAt) {
  const fr = polylineFrames(pts.map((p) => [p.x, p.z])), pos = [], col = [], uv = [], idx = [], Ln = lanes.length;
  const patchNoise = vnoise(83);
  fr.forEach((f, i) => {
    const w = pts[i].w;
    lanes.forEach((ln, j) => {
      const edge = (ln.edgeVariation || 0) * (Math.sin(f.x * 0.018 + f.z * 0.013 + ln.s) * 0.6 + Math.sin(f.s * 0.039 + ln.s * 2) * 0.4);
      const o = ln.s * (ln.a * w + ln.b + edge), x = f.x + f.nx * o, z = f.z + f.nz * o;
      const y = ln.y === 'g' ? (groundAt ? groundAt(x, z) : 0) + 0.4 : ln.y;
      pos.push(x, y, -z);
      // Broad soil/gravel patches share world coordinates across both banks.
      // Only explicitly painted dry lanes participate; water and bed stay exact.
      const mix = ln.patch ? (patchNoise(x / 170, z / 170) + 1) * 0.5 : 0;
      for (let channel = 0; channel < 3; channel++) col.push(ln.c[channel] + (ln.patch ? (ln.patch[channel] - ln.c[channel]) * mix : 0));
      uv.push(j / Math.max(1, Ln - 1), f.s / 400);
    });
  });
  for (let i = 0; i < fr.length - 1; i++) for (let j = 0; j < Ln - 1; j++) { const a = i * Ln + j, b = a + 1, c = a + Ln, d = c + 1; idx.push(a, c, b, b, c, d); }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), uvs: new Float32Array(uv), index: idx };
}
// 地形の 格子(world 座標・TERRAIN_CELL ごと)。h = 高さ、shade = 頂点の いろの 明暗、sample(x, z) = 双線形、surfaceY = 物を おく 高さ(小川の 帯では 断面)
// Ground height and drift are evaluated in world space, so a leaf can settle on a slope.
function createLeafFall(THREE, scene, keep) {
  const count = 52;
  const geometry = keep(new THREE.CircleGeometry(1, 6));
  const material = keep(new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const mesh = keep(new THREE.InstancedMesh(geometry, material, count));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const pose = new THREE.Object3D(), color = new THREE.Color();
  const leaves = Array.from({ length: count }, (_, i) => ({
    phase: i * 2.39996, speed: 5 + (i * 13 % 19) * .38, size: 1.7 + (i * 7 % 13) * .15,
    x: 0, z: 0, height: 0, rest: 0, age: 0, cycle: 0
  }));
  let last = null, previousSeason;
  return (view, terrain, air, now, level, visible) => {
    const dt = last === null ? 0 : Math.min(.12, Math.max(0, (now-last)/1000));
    last = now;
    const initialize = !mesh.visible;
    mesh.visible = !!visible && level > 0;
    if (!mesh.visible) return;
    const season = view.env.season;
    mesh.count = level === 1 ? 24 : count;
    for (let i=0; i<mesh.count; i++) {
      const l=leaves[i], p=view.player;
      if (initialize || l.rest >= 3 || Math.hypot(l.x-p.x,l.z-p.z)>530) {
        const angle=l.phase + ++l.cycle * 1.91, radius=30 + (i*59 % 390);
        l.x=p.x+radius*Math.cos(angle); l.z=p.z+radius*Math.sin(angle);
        l.height=initialize ? 8+(i*37%116) : 110+(i*41%60); l.age=0; l.rest=0;
      }
      l.age+=dt;
      const wave=l.age*(.85+(i%7)*.12)+l.phase;
      if (l.height>0) {
        l.height=Math.max(0,l.height-dt*l.speed*(.83+.17*Math.cos(wave)));
        l.x+=dt*(air.x*air.wind*18+Math.cos(wave)*7);
        l.z+=dt*(-air.z*air.wind*18+Math.sin(wave*.73)*4);
      } else l.rest+=dt;
      const ground=terrain?.walkY(l.x,l.z) || 0, lift=Math.min(1,l.height/5);
      pose.position.set(l.x,ground+.6+l.height,-l.z);
      pose.rotation.set(-Math.PI/2+lift*Math.sin(wave)*1.15,l.phase,
        lift*wave*(i%2 ? .63 : -.54));
      const scale=l.size*Math.min(1,(3-l.rest)/1.4);
      pose.scale.set(scale*1.6,scale*.73,1); pose.updateMatrix(); mesh.setMatrixAt(i,pose.matrix);
      if (season!==previousSeason || initialize) mesh.setColorAt(i,color.set(
        (season==='spring'?['#ecaeb6','#f3ced2']:season==='autumn'?['#bd6336','#dc9a49']:['#8bab67','#b2ba76'])[i%2]));
    }
    mesh.instanceMatrix.needsUpdate=true;
    if ((previousSeason!==season || initialize) && mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    previousSeason=season;
  };
}

function alderCrown(small=false) {
  const xyz=[], tint=[], color=new THREE.Color();
  for(let b=0;b<(small?3:7);b++){
    const az=b*2.4,ring=b<5?.48:.19;
    const cx=Math.cos(az)*ring,cz=Math.sin(az)*ring,cy=b<5?-.11+.14*Math.sin(az):.36;
    const width=small?.71:b<5?.51:.60;
    const at=(a,r,y)=>[cx+Math.cos(a)*r*width,cy+y,cz+Math.sin(a)*r*width];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+az,n=a+Math.PI/4,r=.91+.13*Math.sin(3*a);
      const foot=at(a,.62,-.37),next=at(n,.65,-.35),edge=at(a,r,.04),other=at(n,.93,.07);
      const top=at(a+.18,.56,.31+.06*Math.cos(a*2)),lid=at(n+.18,.59,.34);
      for(const [aa,bb,cc,hue] of [[foot,edge,next,0],[edge,other,next,1],[edge,top,other,2],
        [top,lid,other,2],[top,at(0,.08,.48),lid,3]]){
        color.setScalar([.62,.72,.86,1.03][hue]*(.98+.06*Math.cos(a+b)));
        for(const v of [aa,bb,cc]){xyz.push(...v);tint.push(color.r,color.g,color.b);}
      }
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));g.computeVertexNormals();return g;
}
function wetlandLife(scene,world,terr,keep,objects) {
  const wet=world.expeditionWetland, temp=new THREE.Object3D(), color=new THREE.Color();
  const reedGeo=keep(new THREE.CylinderGeometry(.55,1,1,5).translate(0,.5,0));
  const seedGeo=keep(new THREE.SphereGeometry(1,7,5));
  const positions=[],pads=[];
  for(let i=0;145+i*23<wet.pts.at(-1).z-40;i++){
    const z=145+i*23,q=wet.section(z),side=i%3?-1:1;
    if(Math.abs(z-1070)<140 || Math.sin(z*.018)<-.45)continue;
    for(let j=0;j<7;j++){
      const x=q.x+side*(q.w+8+Math.sin(i+j*1.7)*19);
      const zz=z+Math.sin(j*5.73)*19;
      positions.push([x,terr.surfaceY(x,zz)-1,zz,24+17*hash01(i+':reed:'+j),Math.cos(i+j)*.12]);
    }
    if((z>1320 && z<1920) || (z>3160 && z<3500))pads.push([q.x+side*q.w*.46,STREAM_WATER_Y.creek+1.2,z]);
  }
  function instances(name,g,number){
    const m=keep(new THREE.InstancedMesh(g,keep(new THREE.MeshLambertMaterial()),number));
    scene.add(m);m.name='wetland:'+name;return m;
  }
  function place(mesh,i,x,y,z,sx,sy,sz,tilt,heading,tint){
    temp.position.set(x,y,-z);temp.rotation.set(0,heading,tilt);temp.scale.set(sx,sy,sz);temp.updateMatrix();
    mesh.setMatrixAt(i,temp.matrix);if(tint)mesh.setColorAt(i,color.set(tint));
  }
  // Thin folded blades interleave with the taller flowering rushes. Each
  // clump uses the prop's real ground point, including vegetation off-trail.
  const bladePos=[],bladeColor=[];
  for(let i=0;i<14;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),root=[c*.29,0,s*.29];
    const edge=[c*.51-s*.034,.53,s*.51+c*.034],ridge=[c*.49,.64,s*.49],tip=[c*.73,.68+.21*Math.sin(i),s*.73];
    const right=[c*.51+s*.034,.53,s*.51-c*.034];
    for(const [aa,bb,cc,col] of [[root,edge,ridge,'#7f914f'],[root,ridge,right,'#697e49'],[edge,tip,ridge,'#92a261'],[ridge,tip,right,'#859652']]){
      color.set(col);for(const v of [aa,bb,cc]){bladePos.push(...v);bladeColor.push(color.r,color.g,color.b);}
    }
  }
  const g=keep(new THREE.BufferGeometry());
  g.setAttribute('position',new THREE.Float32BufferAttribute(bladePos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(bladeColor,3));g.computeVertexNormals();
  const groundPlants=objects.filter(ob=>ob.type==='grass'||ob.type==='flower'||ob.kind==='cover:grass'||ob.kind==='cover:flowers');
  const grass=instances('sedge',g,groundPlants.length);grass.material.vertexColors=true;grass.material.side=THREE.DoubleSide;
  groundPlants.forEach((ob,i)=>{const scale=16+14*hash01(ob.id);
    place(grass,i,ob.x,terr.surfaceY(ob.x,ob.z),ob.z,scale,scale,scale,0,i,null);});
  const stems=instances('bulrush',reedGeo,positions.length), heads=instances('seed-head',seedGeo,positions.length);
  positions.forEach(([x,y,z,h,tilt],i)=>{
    place(stems,i,x,y,z,1.35,h,1.35,tilt,0,i%2?'#84904f':'#698345');
    place(heads,i,x-Math.sin(tilt)*h*.91,y+Math.cos(tilt)*h*.91,z,1.9,h*.14,1.9,tilt,0,'#806347');
  });
  const disks=instances('water-lilies',keep(new THREE.CircleGeometry(1,12,0,5.91).rotateX(-Math.PI/2)),pads.length);
  pads.forEach(([x,y,z],i)=>place(disks,i,x,y,z,9+i%4,1,7+i%3,0,i,'#799153'));
  // Survey post on the gravel foreshore, with alternating enamel marks on
  // all four sides. Bleached snags and storm-tossed pebbles mark the next bay.
  const [gauge,bay]=wet.observations;
  const gaugeY=terr.surfaceY(gauge.x,gauge.z);
  const marks=instances('lake-gauge',keep(new THREE.BoxGeometry(1,1,1)),12);
  place(marks,0,gauge.x,gaugeY+23,gauge.z,6,58,6,0,0,'#5a4638');
  for(let i=1;i<12;i++)place(marks,i,gauge.x,gaugeY+i*4,gauge.z,6.3,2.5,6.3,0,0,i%2?'#f4e8c6':'#ad6550');
  const debris=[];
  for(let i=0;i<17;i++){
    const z=bay.z+Math.sin(i*8.1)*53, shore=wet.section(z),x=shore.x+shore.w*(.97+.08*hash01('strand-x'+i));
    const y=terr.surfaceY(x,z)+2;
    const length=i<4?56+8*i:12+4*(i%5);
    debris.push({x,y,z,length,heading:.42+.35*Math.sin(i*1.92),radius:i<4?3.1:1.4});
  }
  const snags=instances('stranded-willow',reedGeo,debris.length);
  debris.forEach(({x,y,z,length,heading,radius},i)=>{
    temp.position.set(x,y,-z);
    const direction=new THREE.Vector3(Math.sin(heading),.07,Math.cos(heading)).normalize();
    temp.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    temp.scale.set(radius,length,radius);temp.updateMatrix();snags.setMatrixAt(i,temp.matrix);
    snags.setColorAt(i,color.set(i%3?'#b1a48a':'#857d70'));
  });
  const shingle=instances('lake-shingle',seedGeo,125);
  for(let i=0;i<125;i++){
    const z=2660+hash01('pebble-z'+i)*830,q=wet.section(z);
    const x=q.x+q.w*(.9+.19*hash01('pebble-x'+i));
    const r=2+6*hash01('pebble-size'+i);
    place(shingle,i,x,terr.surfaceY(x,z)+r*.18,z,r*1.35,r*.55,r,.09,i,i%3?'#92988a':'#b2a488');
  }
  // Outcrops shape a sheltered hollow; snow prints form a short trail to
  // the birds. Keep each family in one batch and conform every piece to soil.
  const hollow=wet.observations.find(q=>q.spot==='ptarmigan');
  const tracks=wet.observations.find(q=>q.spot==='snowtracks');
  const talusGeo=keep(new THREE.IcosahedronGeometry(1,1));
  const stonePos=talusGeo.attributes.position;
  for(let i=0;i<stonePos.count;i++){
    const x=stonePos.getX(i),y=stonePos.getY(i),z=stonePos.getZ(i);
    const grain=1+.13*Math.cos(x*4+z*6)+.06*Math.sin(y*8-z*3);
    stonePos.setXYZ(i,x*grain,.85*y+.09*x,grain*z);
  }
  talusGeo.computeVertexNormals();
  const erratics=instances('moraine-granite',talusGeo,118);
  let rockIndex=0;
  function erratic(x,z,r,height,angle){
    place(erratics,rockIndex++,x,terr.surfaceY(x,z)-2,z,r,height,r*.78,.09,angle,
      ['#79796f','#626966','#89908a','#959184'][rockIndex%4]);
  }
  for(let i=0;i<97;i++){
    const z=3690+hash01('talus-z'+i)*2030;
    const x=(710*Math.sin(z*.0037)+260*Math.sin(z*.012)+600*(hash01('talus-x'+i)-.5));
    const radius=8+14*hash01('talus-size'+i);
    erratic(x,z,radius,radius*(.50+.34*hash01('talus-h'+i)),i);
  }
  for(let i=0;i<15;i++){
    const z=hollow.z+22+i*3.2,x=hollow.x-41+i*7;
    erratic(x,z,11+8*Math.sin(i*.5)**2,15+11*Math.sin(i*.27),i*.67);
  }
  const cairn=world.spots.find(q=>q.id==='highsummit');
  for(let i=0;i<6;i++){
    const rad=14-i*1.55;
    place(erratics,rockIndex++,cairn.x+17+Math.sin(i)*1.6,terr.surfaceY(cairn.x+17,cairn.z)+i*3.5,
      cairn.z,rad,5.8,rad*.86,.04,i,'#787c76');
  }
  const prints=instances('three-toed-tracks',seedGeo,27*3);
  for(let i=0;i<27;i++){
    const t=i/26,swell=Math.sin(t*Math.PI*2)*19;
    const x=tracks.x+(hollow.x-tracks.x)*t+swell+(i%2?2:-2);
    const z=tracks.z+(hollow.z-tracks.z)*t-swell;
    for(let toe=-1;toe<=1;toe++){
      const angle=.78+toe*.52,xx=x+Math.sin(angle)*1.9,zz=z+Math.cos(angle)*1.9;
      place(prints,i*3+toe+1,xx,terr.surfaceY(xx,zz)+.65,zz,.84,.30,3.3,0,-angle,'#71818b');
    }
  }
  const covey=instances('rock-ptarmigan',seedGeo,16);
  const plumage={
    summer:['#76624d','#9a866c','#dcd5bf'],
    winter:['#f2efe5','#e0e3df','#fbfaf2'],
    other:['#c9c1a9','#b4a589','#eae5d4']
  };
  covey.frustumCulled=false;covey.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const insects=6,body=instances('dragonflies',seedGeo,insects),wing=instances('dragonfly-wings',seedGeo,insects*2);
  body.frustumCulled=wing.frustumCulled=false;
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);wing.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let lastSeason,cullTerrain;
  const terrainMesh=scene.getObjectByName('terrain');
  if(terrainMesh && !terrainMesh.castShadow && new URLSearchParams(location.search).get('watershedSurface')!=='whole'){
    import('./art/coast/visible-surface.mjs').then(({createSurfaceCuller})=>{
      cullTerrain=createSurfaceCuller(THREE,terrainMesh,500);
    }).catch(()=>{ /* The full terrain remains playable if the optional culler fails to load. */ });
  }
  return (air,t,env,player,camera)=>{
    cullTerrain?.(camera);
    // Update this small bird family only while the player can actually see it.
    const inRange=Math.abs(player.x-hollow.x)<930 && Math.abs(player.z-hollow.z)<930;
    covey.visible=inRange;
    if(inRange){
      const colors=plumage[env.season]||plumage.other;
      for(let i=0;i<2;i++){
        const rest=env.time==='night',h=i?-.9:.5;
        const x=hollow.x+(i?16:-8),z=hollow.z+(i?7:-3);
        const y=terr.surfaceY(x,z)+3;
        const peck=rest?-2.5:1.2*Math.sin(t*.7+i)-2*Math.max(0,Math.sin(t*1.13+i))**7;
        const part=(j,u,dy,v,sx,sy,sz,tint)=>{
          place(covey,i*8+j,x+u*Math.cos(h)+v*Math.sin(h),y+dy,z-u*Math.sin(h)+v*Math.cos(h),sx,sy,sz,0,-h,tint);
        };
        part(0,0,5,0,4.8,4.5,7.7,colors[0]);part(1,0,4,-6.7,2.8,1.4,4.4,'#443f3a');
        part(2,0,10+peck,4.5,3.35,3.5,3.6,colors[2]);part(3,0,9.7+peck,8.1,1.1,.84,1.4,'#423e37');
        for(const side of [-1,1]){
          part(side<0?4:5,side*3.7,5.4,0,1.8,2.6,5.1,colors[1]);
          part(side<0?6:7,side*2.9,10.5+peck,5.4,.51,.51,.51,'#302e2a');
        }
      }
      covey.instanceMatrix.needsUpdate=true;covey.instanceColor.needsUpdate=true;
    }
    if(lastSeason!==env.season){
      const dormant=env.season==='winter'||env.season==='autumn';
      grass.material.color.set(dormant?'#d1ad76':'#ffffff');stems.material.color.set(dormant?'#ba9c6b':'#ffffff');disks.visible=!dormant;lastSeason=env.season;
    }
    body.visible=wing.visible=env.season!=='winter' && env.time!=='night' && air.rain<.4;
    if(!body.visible)return;
    for(let i=0;i<insects;i++){
      const z=(i<2?830:1330)+i*70+Math.sin(t*.61+i)*32, q=wet.section(z);
      const x=q.x+Math.sin(t*.45+i*1.7)*q.w*.80, y=14+Math.sin(t*1.7+i)*4;
      const heading=Math.atan2(Math.cos(t*.45+i*1.7),-Math.cos(t*.61+i));
      place(body,i,x,y,z,1.24,1.2,7.5,0,heading,'#4d9091');
      for(const side of [-1,1]){
        const d=side*4.7;
        place(wing,i*2+(side+1)/2,x+Math.cos(heading)*d,y+1,z+Math.sin(heading)*d,
          6.2,.46,1.55,side*(.20+.43*Math.sin(t*33+i)),heading,'#bbd4c5');
      }
    }
    body.instanceMatrix.needsUpdate=wing.instanceMatrix.needsUpdate=true;
  };
}

// Query trail centre-lines in spatial order. Subtracting the largest half-width
// from a node's bounds also works inside wide roads, where distance is negative.
function watershedTrailDistance(segments){
  if(!segments.length)return ()=>Infinity;
  const paths=segments.map(({a,b,half})=>{
    const dx=b.x-a.x,dz=b.z-a.z;
    return {x:a.x,z:a.z,dx,dz,len2:dx*dx+dz*dz||1,half,
      minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)};
  });
  function build(list){
    const node={minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity,half:0};
    for(const p of list){
      node.minX=Math.min(node.minX,p.minX);node.maxX=Math.max(node.maxX,p.maxX);
      node.minZ=Math.min(node.minZ,p.minZ);node.maxZ=Math.max(node.maxZ,p.maxZ);
      node.half=Math.max(node.half,p.half);
    }
    if(list.length<=6)node.paths=list;
    else{
      const alongX=node.maxX-node.minX>node.maxZ-node.minZ;
      const middle=Math.floor(list.length/2);
      list.sort((a,b)=>alongX?(a.minX+a.maxX)-(b.minX+b.maxX):(a.minZ+a.maxZ)-(b.minZ+b.maxZ));
      node.left=build(list.slice(0,middle));node.right=build(list.slice(middle));
    }
    return node;
  }
  const root=build(paths);
  const bound=(p,x,z)=>Math.max(0,p.minX-x,x-p.maxX,p.minZ-z,z-p.maxZ)-p.half;
  function nearest(node,x,z,best){
    if(node.paths){
      for(const p of node.paths){
        if(bound(p,x,z)>=best)continue;
        const u=x-p.x,v=z-p.z,t=Math.max(0,Math.min(1,(u*p.dx+v*p.dz)/p.len2));
        best=Math.min(best,Math.hypot(u-p.dx*t,v-p.dz*t)-p.half);
      }
      return best;
    }
    const a=node.left,b=node.right,da=bound(a,x,z),db=bound(b,x,z);
    if(da<=db){
      if(da<best)best=nearest(a,x,z,best);
      if(db<best)best=nearest(b,x,z,best);
    }else{
      if(db<best)best=nearest(b,x,z,best);
      if(da<best)best=nearest(a,x,z,best);
    }
    return best;
  }
  return (x,z)=>nearest(root,x,z,Infinity);
}

// Flatten the stream polylines once. Rejected segments cannot improve the
// current distance; ties retain their original segment and interpolated width.
function streamDistanceField(streams) {
  const segments=[];
  for(const stream of streams)for(let i=1;i<stream.pts.length;i++){
    const a=stream.pts[i-1],b=stream.pts[i],dx=b.x-a.x,dz=b.z-a.z;
    segments.push({a,dx,dz,square:dx*dx+dz*dz||1,dw:b.w-a.w,
      minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z),
      river:stream.kind==='river',ditch:stream.kind==='ditch'});
  }
  return (x,z)=>{
    let d=Infinity,w=0,river=false,ditch=false;
    for(const s of segments){
      if(x+d<s.minX || x-d>s.maxX || z+d<s.minZ || z-d>s.maxZ)continue;
      const px=x-s.a.x,pz=z-s.a.z,t=Math.max(0,Math.min(1,(px*s.dx+pz*s.dz)/s.square));
      const distance=Math.hypot(px-s.dx*t,pz-s.dz*t);
      if(distance<d){d=distance;w=s.a.w+s.dw*t;river=s.river;ditch=s.ditch;}
    }
    return {d,w,river,ditch};
  };
}

// Steeply turning bays can place a whole coarse terrain triangle underwater
// at the shoreline. A narrow, coast-aligned strip supplies the missing sand.
// Its triangles are appended to the original terrain draw and sampled on foot.
function coastalSandStrip(world,M,sample) {
  if(!world.harbour?.artStudy?.coastLiving)return null;
  const offsets=[-660,-280,-135,-60,0,48,112],width=offsets.length;
  const levels=new Set([0,world.len]);
  for(let z=0;z<world.len;z+=54)levels.add(z);
  for(const [,z] of world.terrain.pts)if(z>0 && z<world.len)levels.add(z);
  const rows=Array.from(levels).sort((a,b)=>a-b).map(z=>{
    const bank=M.shoreX(world,z);
    const ys=offsets.map(d=>{
      if(d<0)return M.coastSandBed(M.coastShoreDistance(world,bank+d,z,bank),z)-.55;
      if(d===0)return -.12;
      if(d===48)return Math.max(-.18,sample(bank+d,z)-.9);
      return sample(bank+d,z)-1.1;
    });
    return {z,bank,ys};
  });
  const west=Math.min(...rows.map(row=>row.bank))+offsets[0];
  const east=Math.max(...rows.map(row=>row.bank))+offsets[width-1];
  function height(x,z){
    if(x<=west || x>=east || z<0 || z>=world.len)return -Infinity;
    let lo=0,hi=rows.length-1;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(rows[mid].z<=z)lo=mid;else hi=mid;}
    const a=rows[lo],b=rows[hi],v=(z-a.z)/(b.z-a.z);
    const d=x-(a.bank+(b.bank-a.bank)*v);
    if(d<=offsets[0] || d>=offsets[width-1])return -Infinity;
    let j=0;
    while(offsets[j+1]<d)j++;
    const u=(d-offsets[j])/(offsets[j+1]-offsets[j]);
    return u+v<=1 ? (1-u-v)*a.ys[j]+u*a.ys[j+1]+v*b.ys[j] :
      (1-v)*a.ys[j+1]+(u+v-1)*b.ys[j+1]+(1-u)*b.ys[j];
  }
  return {rows,offsets,height};
}

export function terrainGrid(world,M,objects) {
  return sampleTerrain(world,M,objects,0).next().value;
}
function* sampleTerrain(world,M,objects,sliceRows) {
  // Sample the very same authored watershed on the coastal grid. Both the
  // walk camera and the merged coastline mesh use the resulting samples.
  const inlandTerrain=world.hinterland && (yield* sampleTerrain(world.hinterland.survey,M,[],sliceRows));
  const prof = (M.REGION3D && M.REGION3D[world.regionId]) || {}, R = prof.relief || {};
  const lo = world.minX != null ? world.minX : -world.halfW, hi = world.maxX != null ? world.maxX : world.halfW, pad = 400, cell = world.expeditionWetland ? 36 : TERRAIN_CELL;
  const x0 = lo - pad, z0 = -pad, nx = Math.ceil((hi + pad - x0) / cell), nz = Math.ceil((world.len + 2 * pad) / cell);
  const H = new Float32Array((nx + 1) * (nz + 1)), S = new Float32Array((nx + 1) * (nz + 1)), wet = new Float32Array((nx + 1) * (nz + 1)), AR = new Float32Array((nx + 1) * (nz + 1));
  const springGround=world.tidalGrotto?new Map():null;
  const watershed=world.expeditionWetland ? {
    rise:new Float32Array(H.length),trail:new Float32Array(H.length)
  } : null;
  const areas = world.areas || [];   // 地面の まだら(したくさ・砂利 など)= 頂点の いろ(平らな 円盤を 地形の 上に うかべない)
  let seed = 0; for (const ch of String(world.regionId)) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const n1 = vnoise(seed), n2 = vnoise(seed + 7);
  const segs = world.segments || [], spots = world.spots || [], T = world.terrain;
  const streams = M.streams3d ? M.streams3d(world) : [], gullies = world._gullies3d || [];
  const crossings = []; for (const st of streams) for (const c of st.crossings) crossings.push(c);
  const anchorIds = new Set(); for (const st of streams) for (const nd of st.nodes || []) if (nd.spot) anchorIds.add(nd.spot.id);
  const ownPool = new Set((objects || []).filter((ob) => ob.spot && ob.parts && ob.parts.some((pt) => pt.shape === 'pool')).map((ob) => ob.spot));   // たきつぼ を もつ spot は たきの 物が 水を もつ
  const ponds = spots.filter((q) => q.kind === 'water' && !q.surveyWater && !anchorIds.has(q.id) && !ownPool.has(q.id) && !pondCovered(world, q, (w, z) => (M.shoreX ? M.shoreX(w, z) : null)));
  const flat = (objects || []).filter((o) => /^(house|tower|temple|wall|dome|tent|lm_)/.test(o.type)).map((o) => ({ x: o.x, z: o.z, r: o.collision ? Math.max(o.collision.hw, o.collision.hd) : o.halfW * 0.5 }));
  const cliffs = R.cliffFoot ? (objects || []).filter((o) => o.type === 'rockwall' || o.type === 'ledge').map((o) => ({ x: o.x, z: o.z, r: o.collision ? Math.max(o.collision.hw, o.collision.hd) : 60 })) : [];
  const surveyTerrain=!!(world.expeditionWetland || world.hinterland);
  const segD = surveyTerrain?watershedTrailDistance(segs):(x, z) => { let best = Infinity; for (const s of segs) { const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / L2)), d = Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t) - s.half; if (d < best) best = d; } return best; };
  const sDist = world.expeditionWetland?.distance ||
    (world.hinterland && streams.length===1 ? world.hinterland.distance : null) || streamDistanceField(streams);
  // 水の spot(小川 / 川の 上の よどみ・浅瀬)と 交わりの まわりは 道の 上でも 掘る(道は 水へ 入る / 橋・飛び石が わたす)
  const wetSpots = spots.filter((q) => q.kind === 'water' && sDist(q.x, q.z).d < q.r);
  const nearCross = (x, z) => crossings.some((c) => Math.hypot(c.x - x, c.z - z) < c.w * 2 + 120) || wetSpots.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 40);
  const areasInRow=Array.from({length:nz+1},()=>[]);
  for(const a of areas){
    const ca=Math.cos(a.ang||0),sa=Math.sin(a.ang||0),rx=a.w/2,rz=a.h/2;
    const boundZ=Math.sqrt(1.3)*Math.hypot(rx*sa,rz*ca)+1e-6;
    const boundX=Math.sqrt(1.3)*Math.hypot(rx*ca,rz*sa)+1e-6;
    const ellipse={a,ca,sa,rx,rz,boundX};
    for(let j=Math.max(0,Math.ceil((a.z-boundZ-z0)/cell));j<=Math.min(nz,Math.floor((a.z+boundZ-z0)/cell));j++)
      areasInRow[j].push(ellipse);
  }
  // The extended survey is much wider than any town lot or spot. Bucket
  // authored footprints by grid row, keeping their original multiplication
  // order where they overlap. Every retained shape uses the old exact test.
  const rowCandidates=(entries,reach)=>{
    if(!surveyTerrain)return Array(nz+1).fill(entries);
    const rows=Array.from({length:nz+1},()=>[]);
    for(const p of entries){
      const r=reach(p);
      const first=Math.max(0,Math.ceil((p.z-r-z0)/cell));
      const last=Math.min(nz,Math.floor((p.z+r-z0)/cell));
      for(let j=first;j<=last;j++)rows[j].push(p);
    }
    return rows;
  };
  const rowPlots=rowCandidates(flat,p=>p.r+220),rowCliffs=rowCandidates(cliffs,p=>p.r+260);
  const rowSpots=rowCandidates(spots.filter(p=>p.kind!=='water'),p=>p.r+340);
  const rowPonds=rowCandidates(ponds,p=>1.4*p.r);
  const shoreRows=(T?.kind==='coast' || world.harbour?.artStudy?.panorama) && M.shoreX
    ? Array.from({length:nz+1},(_,j)=>M.shoreX(world,z0+j*cell)) : null;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    if(!i && sliceRows && j && j%sliceRows===0)yield;
    const x = x0 + i * cell, z = z0 + j * cell, k = j * (nx + 1) + i;
    const dp = segD(x, z);
    let ds = Infinity;
    for(const q of rowSpots[j]){
      const dx=q.x-x,dz=q.z-z;
      // Beyond 340 every walking-distance blend below has saturated.
      if(surveyTerrain && (Math.abs(dx)>340+q.r || Math.abs(dz)>340+q.r))continue;
      ds=Math.min(ds,Math.hypot(dx,dz)-q.r);
    }
    const walk = Math.min(dp, ds), edge = smoothT(-200, 300, Math.min(x - lo, hi - x, z, world.len - z));
    let plot = 1;   // 建物の 敷地は 平ら(丘 だけで なく 根の 起伏・土手・浜の もりあがり・がけの 足もと も。2026-10-02 監査: 浜の 家の はしが 18 浮いた)
    for (const f of rowPlots[j]) { if(surveyTerrain && Math.abs(f.x-x)>f.r+220)continue; const d = Math.hypot(f.x - x, f.z - z); if (d < f.r + 220) plot *= smoothT(f.r + 30, f.r + 200, d); }
    const open = smoothT(30, 340, walk) * edge * plot;
    let h = 0;
    if (R.hill) h += R.hill * (n1(x / (R.wave || 900), z / (R.wave || 900)) * 0.75 + n2(x / ((R.wave || 900) * 0.45), z / ((R.wave || 900) * 0.45)) * 0.25) * open;
    if (R.root) h += R.root * n2(x / 110, z / 110) * smoothT(20, 120, walk) * edge * plot;
    if (R.dune) { const r = Math.abs(Math.sin((x * 0.8 + z * 0.6) / 420 + n1(x / 900, z / 900) * 2)); h += R.dune * (r * r - 0.3) * open; }
    if (R.bank && dp > 0) h += R.bank * Math.exp(-((dp - 140) ** 2) / (2 * 50 * 50)) * edge * plot;   // 道ばたの 土手(道の へりから すこし はなれて)
    for (const c of rowCliffs[j]) { if(surveyTerrain && Math.abs(c.x-x)>c.r+260)continue; const d = Math.hypot(c.x - x, c.z - z) - c.r; if (d < 260) h += R.cliffFoot * Math.exp(-((d - 30) ** 2) / (2 * 70 * 70)) * smoothT(0, 60, walk) * plot; }
    if (T && T.kind === 'coast' && M.shoreX) { const sx = shoreRows[j]; if (sx != null) { const di = (T.side || -1) < 0 ? x - sx : sx - x; h = di < 0 ? -(world.harbour ? 82 : 30) * Math.min(1, -di / (world.harbour ? 165 : 250)) : h * smoothT(80, 600, di) + (R.beach ? 12 : 0) * smoothT(150, 900, di) * (0.7 + 0.3 * n1(x / 500, z / 500)) * edge * plot; } }
    let wv = 0;
    for (const q of rowPonds[j]) { const d = Math.hypot(q.x - x, q.z - z) / q.r; if (d < 1.4) { h = Math.min(h * smoothT(0.9, 1.4, d), -14 * (1 - smoothT(0.5, 1.15, d))); wv = Math.max(wv, 1 - smoothT(0.9, 1.5, d)); } }
    const sd = sDist(x, z);
    if (sd.d < sd.w + 95) {
      const depth = sd.river ? 32 : sd.ditch ? 13 : 24, kk = (1 - smoothT(sd.w + 20, sd.w + 95, sd.d)) * (nearCross(x, z) ? 1 : smoothT(-10, 40, dp));
      h = h * (1 - kk) - depth * kk;
    }
    if (sd.d < sd.w + 160) wv = Math.max(wv, 1 - smoothT(sd.w + 40, sd.w + 160, sd.d));
    for (const g of gullies) { const ux = Math.sin(g.streamAng), uz = Math.cos(g.streamAng), t = Math.max(-210, Math.min(210, (x - g.x) * ux + (z - g.z) * uz)), d = Math.hypot(x - g.x - ux * t, z - g.z - uz * t); if (d < 130) h = Math.min(h, -16 * (1 - smoothT(30, 130, d)) * (1 - smoothT(150, 210, Math.abs(t)))); }
    if (T && T.kind === 'chasm' && T.pts) { const d = distToPolyline(T.pts, x, z), half = T.half || 230; if (d < half + 60) h = Math.min(h, -40 * (1 - smoothT(half - 40, half + 60, d))); }
    if (h > 0 && walk < 130) h *= smoothT(40, 130, walk);   // 格子(80)の 三角形が 道の へりを こえない はば   // 道 / spot の ふちでは 地面を 道の 面より 上げない(道の へりが ぎざぎざに うまらない)
    let ar=0;
    for(const {a,ca,sa,rx,rz,boundX} of areasInRow[j]){
      const dx=x-a.x;if(Math.abs(dx)>boundX)continue;
      const dz=z-a.z,lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
      const e=(lx/rx)**2+(lz/rz)**2;
      if(e<1.3)ar=Math.max(ar,1-smoothT(.6,1.3,e));
    }
    if(world.harbour?.artStudy?.panorama){
      const inland=x-shoreRows[j];
      const dune=Math.sin(z*.0026+x*.0033+.85*Math.sin(z*.006));
      const lee=Math.max(0,dune)*Math.max(0,dune);
      h+=(26+113*lee+46*n1(x/570,z/780))*smoothT(60,680,inland)*edge*plot;
    }
    if (world.landscapeWeight) {
      h += (115*Math.exp(-((x-500)**2+(z-580)**2)/200000)
        + 42*Math.sin(x/495)*Math.cos(z/410))*open;
      if(watershed){
        watershed.rise[k]=world.expeditionWetland.rise(x,z);
        watershed.trail[k]=dp;
        h+=watershed.rise[k];
      }
      if(world.expeditionWetland && z>2040){
        const basin=smoothT(2040,2530,z)*(1-smoothT(3530,3970,z));
        const ridge=Math.exp(-((x+915)**2)/175000);
        h+=basin*(ridge*(205+46*Math.sin(z/195))+85*Math.exp(-((x-775)**2+(z-2470)**2)/65000));
      }
      if(world.expeditionWetland && sd.d<sd.w+200){
        const inner=sd.d/Math.max(1,sd.w);
        const depth=18+24*smoothT(180,480,sd.w);
        const channel=inner<.88 ? -depth+(depth-9)*smoothT(.24,.88,inner) : -9+14*smoothT(.88,1.40,inner);
        const floodplain=smoothT(sd.w+74,sd.w+200,sd.d);
        h=channel+(h-channel)*floodplain;
      }
    }
    if(world.hinterland){
      const inlet=world.hinterland, blend=inlet.mask(x,z);
      if(blend>0){
        const u=x-inlet.dx,v=z-inlet.dz;
        let land=inlandTerrain.sample(u,v);
        const rim=1740+107*Math.sin(v/630)+63*Math.sin(v/290);
        const ridgeH=(140+106*Math.cos(v/540)**2)*Math.exp(-(((u-rim)/315)**2));
        land+=ridgeH*smoothT(980,1480,u)*smoothT(0,670,v)*(1-smoothT(3800,5700,v));
        if(v<120){
          const s=inlet.distance(x,z),bank=smoothT(s.w+19,s.w+165,s.d);
          land=bank*land+(1-bank)*(-20+14*smoothT(0,Math.max(3,s.w),s.d));
        }
        h+=(land-h)*blend;
      }
      h+=inlet.duneSaddle?.(x,z)??0;
      const town=inlet.city,urban=town?.weight(x,z);
      if(urban)h+=(town.elevation(x,z)-h)*urban;
      const dry=inlet.dry,lee=dry?.weight(x,z);
      if(lee)h+=(dry.elevation(x,z)-h)*lee;
      if(inlet.valley)h=inlet.valley.height(x,z,h);
      if(inlet.lift)h=inlet.lift.height(x,z,h);
    }
    if(world.harbour?.artStudy?.duneHeight && x>shoreRows[j]+32){
      h+=world.harbour.artStudy.duneHeight(x,z)*plot*smoothT(32,145,x-shoreRows[j])*
        smoothT(0,95,walk);
    }
    for (const f of world.harbour?.facilities || []) {
      const outside = Math.max(Math.abs(x-f.x)-f.width/2,Math.abs(z-f.z)-f.depth/2);
      h *= smoothT(cell,cell+100,outside);
    }
    const stall=world.harbour?.artStudy?.marketStall;
    if(stall){
      const outside=Math.max(Math.abs(x-stall.x)-162,Math.abs(z-stall.z)-193);
      h*=smoothT(cell,cell+100,outside);
    }
    const court=world.harbour?.artStudy?.beaconCourt;
    if(court)h*=smoothT(court.radius+cell,court.radius+cell+108,Math.hypot(x-court.x,z-court.z));
    if(world.tidalGrotto){
      const eye=world.tidalGrotto;
      if(Math.abs(x-eye.x)<350 && Math.abs(z-eye.z)<350){
        springGround.set(k,h);
        const ratio=Math.hypot(x-eye.x,z-eye.z)/eye.r;
        // Coarse triangles stay under the detailed shell. At the outermost
        // ring both meshes meet the exact same native terrain samples.
        const cut=1-smoothT(1.56,2.02,ratio);
        h+=(-64-h)*cut;wv=Math.max(wv,cut);
      }
    }
    // The render mesh, foot height, speed and maximum walking depth all
    // sample the same shelf. Harbour plots must not flatten submerged sand.
    if(world.harbour?.artStudy?.coastLiving && shoreRows && x<shoreRows[j])
      h=M.coastSandBed(M.coastShoreDistance(world,x,z,shoreRows[j]),z);
    H[k] = h; wet[k] = wv; AR[k] = ar;
    S[k] = 1 + Math.max(-0.22, Math.min(0.12, h / 70)) + n2(x / 60, z / 60) * 0.04;
  }
  const sample = (x, z) => { const fx = Math.max(0, Math.min(nx - 1e-6, (x - x0) / cell)), fz = Math.max(0, Math.min(nz - 1e-6, (z - z0) / cell)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * (nx + 1) + i; if(world.expeditionWetland || world.homeHabitat || world.harbour?.artStudy?.panorama)return u+v<=1?H[k]*(1-u-v)+H[k+1]*u+H[k+nx+1]*v:H[k+1]*(1-v)+H[k+nx+2]*(u+v-1)+H[k+nx+1]*(1-u); return H[k] * (1 - u) * (1 - v) + H[k + 1] * u * (1 - v) + H[k + nx + 1] * (1 - u) * v + H[k + nx + 2] * u * v; };
  const strand=coastalSandStrip(world,M,sample);
  const sandSurface=strand ? (x,z)=>Math.max(sample(x,z),strand.height(x,z)) : sample;
  const openLand=world.hinterland&&world.harbour?.artStudy?.coastLiving
    ? openCoastField(world,M,{x0,z0,cell,nx,nz,sample}) : null;
  if(openLand)world.harbour.walkBeyond=openLand;
  if(strand)world.harbour.wadeGround=(x,z)=>openLand?.outside(x,z)?openLand.height(x,z):
    Math.max(sandSurface(x,z),world.harbour.crabSurface?.(x,z)??-Infinity);
  function originalSpringGround(x,z){
    const fx=(x-x0)/cell,fz=(z-z0)/cell,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*(nx+1)+i;
    const at=ix=>springGround.get(ix)??H[ix];
    return u+v<=1 ? at(k)*(1-u-v)+at(k+1)*u+at(k+nx+1)*v : at(k+1)*(1-v)+at(k+nx+2)*(u+v-1)+at(k+nx+1)*(1-u);
  }
  const homePartition=world.homeTrail?homeTrailPartition(world,sample):null;
  const surfaceY = (x, z) => { if(openLand?.outside(x,z))return openLand.height(x,z); if(world.tidalGrotto && Math.abs(x-world.tidalGrotto.x)<330 && Math.abs(z-world.tidalGrotto.z)<330)return world.tidalGrotto.height(x,z,originalSpringGround(x,z)); if(homePartition)return homePartitionHeight(homePartition,x,z); if(world.expeditionWetland)return sample(x,z); const g = sandSurface(x, z), sd = sDist(x, z), b = sd.d < sd.w + 75 ? streamBedY(sd.d, sd.w, sd.river, sd.ditch) : null; return b == null ? g : Math.max(g, b); };
  // キャラの 足もと: 道 / spot の 上は 0(橋の 上は 床の 高さ)、そと は 地形(池 / 小川の 中では 水面 ちかく まで)
  const decks = crossings.filter((c) => c.kind === 'bridge').concat(gullies);
  const walkY = (x, z) => {
    const dockY = world.harbour && M.harbourDeckY(M.pierAtZ(world.harbour,z), x, z);
    if (dockY != null) return dockY;
    const porch=world.hinterland?.valley?.porch(x,z);
    if(porch)return porch.floor+15;
    const town=world.hinterland?.city;
    if(town && Math.abs(z-town.bridgeZ)<50){
      const across=Math.abs(x-town.riverX(town.bridgeZ));
      if(across<155)return Math.max(sample(x,z),18*(1-smoothT(120,155,across)));
    }
    const crabY=world.harbour?.crabSurface?.(x,z);
    if(crabY!=null)return Math.max(surfaceY(x,z),crabY);
    const shelfY=M.reefShelfY?.(world,x,z);
    if(shelfY!=null)return Math.max(surfaceY(x,z),shelfY);
    if(openLand?.outside(x,z))return openLand.height(x,z);
    if(town && town.weight(x,z)>.85 && segD(x,z)<0)return surfaceY(x,z)+2.5;
    if(world.expeditionWetland || (world.hinterland && world.hinterland.mask(x,z)>.03)){
      for(const c of decks){
        const dx=x-c.x,dz=z-c.z,ux=Math.sin(c.pathAng),uz=Math.cos(c.pathAng);
        const along=Math.abs(dx*ux+dz*uz),across=Math.abs(dx*uz-dz*ux);
        const half=(c.w+30)/Math.max(.45,Math.abs(Math.sin(c.pathAng-c.streamAng)))+20;
        if(across<=Math.max(76,Math.min(130,c.seg.half*1.2))/2 && along<=half+14)
          return BRIDGE_DECK_Y*(1-smoothT(half,half+14,along));
      }
      return surfaceY(x,z);
    }
    if(homePartition || world.harbour?.artStudy?.panorama)return surfaceY(x,z);
    if (segD(x, z) < 6 || spots.some((q) => q.kind !== 'water' && Math.hypot(q.x - x, q.z - z) < q.r)) {
      for (const c of decks) if (Math.hypot(c.x - x, c.z - z) < (c.w + 30) / Math.max(0.45, Math.abs(Math.sin(c.pathAng - c.streamAng))) + 20) return BRIDGE_DECK_Y;
      const sd = sDist(x, z); if (sd.d < sd.w * 0.9) return STREAM_WATER_Y[sd.river ? 'river' : sd.ditch ? 'ditch' : 'creek'] + 3;   // 水の 中の 道: 水面 ちかく(あさせを あるく)
      for (const q of ponds) if (Math.hypot(q.x - x, q.z - z) < q.r * 0.85) return -2;   // 池の 中(2D で 水の spot へ 入る): 水面(−4)ちかく
      return 0;
    }
    return world.homeHabitat?surfaceY(x,z):Math.max(surfaceY(x, z), -5);
  };
  return { x0, z0, cell, nx, nz, H, S, wet, AR, watershed, homePartition, strand, sample, surfaceY, walkY, segD, sDist, crossings, ponds, anchorIds, streams, wetSpots };
}
// 接地(2026-10-02・Geometry 監査): 物の 中心の 高さ だけで すわらせると、斜面で 岩 / 盛り土 / 大木の 根 / 岸の 花の はしが 浮く(山 95・砂漠 35)。
//   構造物(家・遺跡・柵 …)= 足もとの いちばん ひくい 所まで 物ごと しずめる(30 まで。屋根と からだが ずれない)。
//   それ以外 = 地面に つく parts(y ≤ 2)ごとに その 足もとの いちばん ひくい 所へ(厚みの 0.6 まで しずめる。坂の 上がわは 地面に うまる = 地面から 生えて 見える)。
//   y > 2 の parts(かんむり・屋根)は 物の 高さの まま。橋 / 飛び石は 水面 と 道の 高さ が 基準(ここでは あつかわない)
export const GROUND_SHAPES = new Set(['trunk', 'rock', 'stone', 'stump', 'box', 'mound', 'post', 'wpost', 'wstem', 'stem', 'blade', 'flower', 'pebble', 'cliff', 'log', 'wcone', 'wslab', 'slab', 'plank', 'dome', 'leaf', 'decal', 'nut', 'billboard', 'moss', 'wblade', 'frond']);
export const STRUCT_RE = /^(house|tower|temple|wall|dome|tent|lm_|hull|pier|ruin|bench|gate|torii|fountain|statue|obelisk|pillar|signal|lamp|signpost|ferris|wheel|slide|parasol|telescope|orrery|boat|car|bike|hotspring|fence|vent|neon|pot|boxprop)/;
export const STRUCT_SINK_MAX = 30, PART_SINK_K = 0.6;
export const LOOSE_SHAPES = new Set(['pebble', 'mound', 'flower', 'blade', 'stone', 'leaf', 'decal', 'nut', 'billboard', 'wblade']);
export function partFootprint(pt) { return Math.min(120, Math.max(pt.r || 0, pt.rx || 0, pt.rz || 0, (pt.len || 0) / 2) * 0.8); }
export function footprintMin(surfaceY, x, z, rr) {
  let lo = surfaceY(x, z);
  if (rr > 12) for (const [sx, sz] of [[rr, 0], [-rr, 0], [0, rr], [0, -rr]]) lo = Math.min(lo, surfaceY(x + sx, z + sz));
  return lo;
}
export function objectGround(terr, ob) {
  if (!terr || ob.type === 'bridge' || ob.type === 'ford') return { base: 0, part: null };
  const sy = terr.surfaceY, base = sy(ob.x, ob.z), parts = ob.parts || [];
  const grounded = (pt) => GROUND_SHAPES.has(pt.shape) && (pt.y || 0) <= 2;
  const own = (pt) => {
    const x = ob.x + (pt.dx || 0), z = ob.z + (pt.dz || 0), c = (pt.dx || pt.dz) ? sy(x, z) : base, thick = pt.h || (pt.r ? pt.r * 2 : 10);
    return Math.max(c - thick * PART_SINK_K, footprintMin(sy, x, z, partFootprint(pt)));
  };
  // The entire palm follows its root on slopes, including the joint and crown.
  if (ob.type === 'palm') {
    const root = parts.find(pt => pt.shape === 'trunk' && grounded(pt));
    if (root) return { base: own(root), part: null };
  }
  if (ob.type === 'pier') {
    const deck = parts.find(pt => pt.shape === 'plank');
    if (deck) {
      const dx = Math.sin(deck.ang) * deck.len / 2, dz = Math.cos(deck.ang) * deck.len / 2;
      const shore = Math.max(0, base, sy(ob.x - dx, ob.z - dz), sy(ob.x + dx, ob.z + dz));
      return { base: shore, part: pt => pt.shape === 'wpost' ? Math.min(shore, own(pt)) : shore };
    }
  }
  if (STRUCT_RE.test(ob.type)) {
    // 構造物の まわりの 石 / 盛り土 / 花(つみ上げない 物)は parts ごと(遺跡の がれきが 坂の 上で うまらない)
    let lo = base;
    for (const pt of parts) if (grounded(pt) && !LOOSE_SHAPES.has(pt.shape)) lo = Math.min(lo, footprintMin(sy, ob.x + (pt.dx || 0), ob.z + (pt.dz || 0), partFootprint(pt)));
    const sb = Math.max(base - STRUCT_SINK_MAX, lo);
    return { base: sb, part: (pt) => (grounded(pt) && LOOSE_SHAPES.has(pt.shape) ? own(pt) : sb) };
  }
  return { base, part: (pt) => {
    if (!grounded(pt)) return base;
    return own(pt);
  } };
}
// 折れ線の frame: 点ごとの いち と 単位 法線(せかいの x/z。法線は 進行方向の 右)
export function polylineFrames(pts, ks) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    out.push({ x: pts[i][0], z: pts[i][1], nx: tz, nz: -tx, s: i ? out[i - 1].s + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) : 0, k: ks ? ks[i] : 1 });
  }
  return out;
}
// Art Direction v1(水の 統合): 川の 折れ線を なめらかに(Catmull-Rom を 直線と まぜる・区間 sub 分割)し、はばの ゆらぎ k(0.62〜0.9)を つける(pure)。
// あたり(2D の 岸の clamp)は 元の 直線の 帯(half)の まま。見た目の 水は つねに その 内がわ(k ≤ 0.9・曲線の ふくらみは 直線 40% まぜで 小さい)なので 水の 上を あるかない
export function riverCurve(pts, opts = {}) {
  const sub = opts.sub || 3, mix = opts.mix != null ? opts.mix : 0.6, n = pts.length, out = [], k = [];
  const P = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let j = 0; j < sub; j++) {
      const t = j / sub, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      const sx = p1[0] + (p2[0] - p1[0]) * t, sz = p1[1] + (p2[1] - p1[1]) * t;
      out.push([sx + (cr(p0[0], p1[0], p2[0], p3[0]) - sx) * mix, sz + (cr(p0[1], p1[1], p2[1], p3[1]) - sz) * mix]);
      const u = i + t; k.push(Math.max(0.62, Math.min(0.9, 0.76 + 0.11 * Math.sin(u * 2.1 + 0.7) + 0.05 * Math.sin(u * 5.3 + 1.9))));
    }
  }
  out.push([pts[n - 1][0], pts[n - 1][1]]); k.push(0.78);
  return { pts: out, k };
}
// 帯(strip)の データ: frame × lane の 頂点を 1 まいに。lane = { o: 法線方向の ずれ, y: 高さ, c: [r,g,b], a?: alpha }。
// となりの frame / lane と 頂点を 共有する ので「途切れない 1 まいの 面」に なる(池の ならび では ない)。
// uv: u = lane の わりあい、v = 道のり / 400(ながれの アニメ 用)。せかい (x, z) → three (x, y, -z)
export function stripGeometryData(frames, lanes, opts = {}) {
  const F = frames.length, Ln = lanes.length, pos = [], col = [], uv = [], idx = [];
  const along = opts.along || null;   // lane の ずれを 法線 では なく 固定の 向き(うみ: 岸から 沖へ x 方向)に する
  for (let i = 0; i < F; i++) {
    const f = frames[i];
    for (let j = 0; j < Ln; j++) {
      const kk = opts.vary ? (f.k || 1) : 1, ln = lanes[j], ox = along ? along[0] * ln.o : f.nx * ln.o * kk, oz = along ? along[1] * ln.o : f.nz * ln.o * kk;   // vary: frame ごとの はばの ゆらぎ(川)
      pos.push(f.x + ox, ln.y, -(f.z + oz)); col.push(ln.c[0], ln.c[1], ln.c[2]); uv.push(j / Math.max(1, Ln - 1), f.s / 400);
    }
  }
  for (let i = 0; i < F - 1; i++) for (let j = 0; j < Ln - 1; j++) {
    const a = i * Ln + j, b = a + 1, c = a + Ln, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), uvs: new Float32Array(uv), index: idx, frames: F, lanes: Ln };
}
// 池 / 湖: でこぼこの 閉じた かたち(seed で きまる)。中心 = ふかい いろ、ふち = あさい いろ(vertex color)。まとめて 1 まいに
export function discFanData(discs, segs = 28) {
  const pos = [], col = [], idx = [];
  for (const d of discs) {
    const base = pos.length / 3, amp = d.amp == null ? 0.12 : d.amp;
    pos.push(d.x, d.y, -d.z); col.push(d.deep[0], d.deep[1], d.deep[2]);
    for (let k = 0; k < segs; k++) {
      const a = k / segs * TAU + (d.rot || 0), w = 1 + amp * (hash01(d.seed + ':' + k) - 0.5) * 2 + amp * 0.5 * (hash01(d.seed + ':w' + (k >> 1)) - 0.5);
      pos.push(d.x + Math.cos(a) * d.rx * w, d.y, -(d.z + Math.sin(a) * d.rz * w)); col.push(d.edge[0], d.edge[1], d.edge[2]);
    }
    for (let k = 0; k < segs; k++) idx.push(base, base + 1 + ((k + 1) % segs), base + 1 + k);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), index: idx, count: discs.length };
}
// 点から 折れ線 までの きょり(川の 帯に かくれる 池を おかない)
export function distToPolyline(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
// この 池(water の spot)は 大きな 水(川の 帯 / 海・湖の 面)に かくれるか。かくれる 池は おかない(池の ならび 禁止)
export function pondCovered(world, q, shoreXAt) {
  // Coastal spot names describe stretches of beach. The actual water is
  // rendered by the bay, surveyed rock shelves and tidal cave at sea level.
  if(world.harbour?.artStudy?.coastLiving && ['tidepool','cove','bayhead','oysters','rockpool'].includes(q.id))return true;
  if(world.hinterland?.valley && q.id==='inland-home-pond')return true;
  const t = world.terrain; if (!t) return false;
  if (q.r >= 280) return false;   // 湖(大きな 水)は 川が そそいで いても じぶんの 面を もつ(川の 帯の 上に のる)
  if ((t.kind === 'river' || t.kind === 'chasm') && t.pts) return distToPolyline(t.pts, q.x, q.z) < (t.half || 200) + q.r * 0.6;
  if (t.kind === 'coast' && shoreXAt) { const sx = shoreXAt(world, q.z); if (sx == null) return false; return (t.side || -1) < 0 ? q.x - q.r * 0.3 < sx : q.x + q.r * 0.3 > sx; }
  return false;
}
const WATER_DEFAULT = { deep: '#2f6f98', shallow: '#79bcd6', bank: null, foam: '#f4fbff' };
function rgbOf(hex) { const c = hex instanceof THREE.Color ? hex : new THREE.Color(hex); return [c.r, c.g, c.b]; }
// ---------------------------------------------------------------- 3D レンダラー
function hash01(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
const LITTER = new Set(['🍂', '🍃', '🍁', '🌰', '🌱']);
// Art Direction v1: 葉の いろ = 地域の palette(instance color・明 / 中 / 暗 の 3 段)× 季節の tint(material。夏 = そのまま)
const SEASON_CROWN = { spring: '#e6ffd6', summer: '#ffffff', autumn: '#f6c47c', winter: '#cfdcd2' };
const SEASON_CONIFER = { spring: '#dcf2e0', summer: '#ffffff', autumn: '#e6f0e2', winter: '#d2dedb' };
const FOLIAGE_DEFAULT = { crown: ['#4a9a44', '#5fb353', '#82cc62'], conifer: ['#2f6b3f', '#3b7f4a', '#4f9a5a'] };
const shadeOf = (list, k) => list[Math.max(0, Math.min(list.length - 1, k == null ? 1 : k))];

// Home shares the complete scene builder; camera, cast and input remain Home-owned.
export function createHomeEnvironmentRenderer(M, o) {
  return create3DRenderer(M, {...o, home:true}, () => o.onLost?.());
}

// Local units are character heights. The origin is the loaded waterline.
function passengerFerry(scene, keep, unit, browAlong) {
  const root = new THREE.Group();
  root.scale.setScalar(unit);
  scene.add(root);
  const rings = [[-4,.035],[-3.72,.55],[-3.05,1.04],[-2.35,1.29],[-1,1.35],[1.9,1.35],[3.25,1.25],[3.88,1],[4,.79]];
  const levels = [[-.34,.51],[-.11,.84],[.03,.91],[.12,.95],[.43,1],[.50,.99]];
  const positions=[], colors=[];
  function triangle(a,b,c,paint) {
    positions.push(...a,...b,...c);
    const tint=new THREE.Color(paint);
    for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b);
  }
  function quad(a,b,c,d,color) { triangle(a,b,c,color); triangle(a,c,d,color); }
  const bands=['#913f39','#253e4c','#ce7051','#183e50','#eadbc0'];
  for(let i=1;i<rings.length;i++) {
    const [fore,w]=rings[i-1], [aft,v]=rings[i];
    for(const side of [-1,1]) for(let j=1;j<levels.length;j++) {
      const [y,k]=levels[j-1],[top,m]=levels[j];
      quad([side*w*k,y,fore],[side*v*k,y,aft],[side*v*m,top,aft],[side*w*m,top,fore],bands[j-1]);
    }
    quad([-w*.99,.5,fore],[w*.99,.5,fore],[v*.99,.5,aft],[-v*.99,.5,aft],'#bc9467');
  }
  for(const [z,w] of [rings[0],rings[rings.length-1]]) for(let j=1;j<levels.length;j++) {
    const [y,k]=levels[j-1],[t,m]=levels[j];
    quad([-w*k,y,z],[w*k,y,z],[w*m,t,z],[-w*m,t,z],bands[j-1]);
  }
  const geo=keep(new THREE.BufferGeometry());
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); geo.computeVertexNormals();
  root.add(new THREE.Mesh(geo,keep(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))));
  const parts=[];
  const box=(x,y,z,w,h,d,color)=>parts.push({x,y,z,w,h,d,color});
  const ivory='#eee5ce', teak='#986e49', glass='#376875', rail='#dee2d5', red='#aa513f';
  box(0,1.19,-1.23,1.93,1.38,2.94,ivory);
  box(0,1.91,-1.22,2.17,.13,3.18,teak);
  box(0,2.36,-1.67,1.60,.84,1.75,ivory);
  box(0,2.83,-1.67,1.85,.12,1.96,red);
  for(const side of [-1,1]) {
    for(const z of [-2.36,-1.84,-1.32,-.8,-.28]) box(side*.974,1.37,z,.04,.55,.43,glass);
    for(const z of [-2.15,-1.65,-1.15]) box(side*.813,2.49,z,.04,.38,.39,glass);
    for(const z of [-2.84,-2.2,-1.52,-.84,-.18,.5,1.18,1.86,2.54,3.22]) {
      const x=side*(Math.abs(z)>2.8?1.12:1.25);
      box(x,.74,z,.045,.48,.045,rail);
      if(side===-1 && z===1.18) continue; // boarding opening on the port promenade
      for(const y of [.73,.95]) box(x,y,z+.3,.045,.05,.64,rail);
    }
    for(const z of [-.4,.7]) {
      if(side===1) continue; // leave the stair clear
      box(side*.99,.75,z,.32,.1,.52,teak); box(side*1.14,.87,z,.07,.32,.52,teak);
    }
  }
  for(const z of [-2.56,-.78]) for(const x of [-.49,0,.49]) box(x,2.47,z,.43,.4,.04,glass);
  box(0,1.09,.26,.63,1.17,.05,'#4b625c'); box(0,1.38,.29,.46,.42,.04,glass);
  for(let i=0;i<10;i++) box(.91,.51+i*.15,1.04-i*.143,.53,.12,.18,teak);
  box(0,1.92,-.37,2.26,.11,.35,teak);
  for(const x of [-1.10,1.1]) {
    box(x,2.17,-.49,.055,.49,.055,rail);
    box(x,2.39,-.39,.055,.05,.25,rail);
  }
  box(0,3.18,-1.48,.51,.67,.54,red); box(0,3.55,-1.48,.54,.12,.57,'#3a4544');
  const fittings=new THREE.InstancedMesh(keep(new THREE.BoxGeometry()),keep(new THREE.MeshLambertMaterial()),parts.length);
  const dummy=new THREE.Object3D();
  parts.forEach(({x,y,z,w,h,d,color},i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
    fittings.setMatrixAt(i,dummy.matrix); fittings.setColorAt(i,new THREE.Color(color));
  });
  keep(fittings);root.add(fittings);
  const wake=new THREE.Group(), foam=keep(new THREE.MeshBasicMaterial({color:'#e0eee3',transparent:true,opacity:.42,depthWrite:false}));
  const patch=keep(new THREE.CircleGeometry(1,16));
  for(const side of [-1,1]) for(let i=0;i<6;i++) {
    const mesh=new THREE.Mesh(patch,foam);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(side*(.68+i*.17),.08,3.65+i*.73);
    mesh.scale.set(.18+.07*i,.7,.9);wake.add(mesh);
  }
  // A short brow links the opening in the rail to the pier at both ports.
  const brow=new THREE.Mesh(keep(new THREE.BoxGeometry(.59,.05,.50)),keep(new THREE.MeshLambertMaterial({color:'#bd986d'})));
  brow.position.set(-1.43,.5,browAlong);root.add(brow);
  root.add(wake);
  return {root,wake,foam,brow};
}

export function walkPixelRatio(current,medianMs,harborLife=false,mobileBudget=false){
  const floor=mobileBudget ? .72:harborLife?1:1.5;
  const limit=mobileBudget?36:harborLife?34:22;
  return medianMs>limit && current>floor ? Math.max(floor,current-(mobileBudget ? .14:.25)) : current;
}

function create3DRenderer(M, o, onLost) {
  let takePhoto=null;
  let packetArt=null,passageArt=null,ferryModules=null,passageChart=null;
  const shoreFinds = new Set();
  const marketVisit = {tickets:2, meals:0, caught:0, crabSeen:false};
  const canvas2d = o.canvas;
  const doc = canvas2d.ownerDocument || document;
  const gl = doc.createElement('canvas');
  gl.className = 'meguru-3d-canvas';
  const parent = canvas2d.parentNode;
  parent.insertBefore(gl, canvas2d);
  const place = () => {
    // 2D の canvas と ぴったり かさねる(2D は うえで 名まえ・ふきだし だけ えがく)
    Object.assign(gl.style, { position: 'absolute', left: canvas2d.offsetLeft + 'px', top: canvas2d.offsetTop + 'px', width: canvas2d.offsetWidth + 'px', height: canvas2d.offsetHeight + 'px', pointerEvents: 'none' });
    if (parent.style && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
    canvas2d.style.position = 'relative'; canvas2d.style.zIndex = '1';
  };
  let lost = false, frameProbe = null;
  const onContextLost = (e) => { e.preventDefault(); lost = true; frameProbe?.interrupt(); onLost(); };
  gl.addEventListener('webglcontextlost', onContextLost, false);
  const oldStyle = { position: canvas2d.style.position, zIndex: canvas2d.style.zIndex };
  const query = doc.defaultView?.location?.search;
  const flags=new URLSearchParams(query||'');
  let reefModule=null,reefPassage=null;
  if(!o.home && flags.get('coastHinterland')==='1' && flags.get('harborLife')==='1' &&
     flags.get('coastArt')==='B' && flags.get('seaScenery')==='1' && flags.get('coastDive')!=='0'){
    import('./art/coast/reef-passage.mjs').then(mod=>{reefModule=mod;})
      .catch(()=>{/* The authored dive remains available if the experiment cannot load. */});
  }
  const touchTrial=flags.get('coastLiving')==='1' &&
    doc.defaultView?.matchMedia?.('(pointer: coarse) and (max-width: 700px)').matches;
  const mobileBudget=!o.home && flags.get('harborLife')==='1' &&
    (flags.get('coastBudget')==='mobile' || (!flags.has('coastBudget') && touchTrial));
  const qa = !o.home && query && new URLSearchParams(query).get('meguruEnvQA') === '1'
    ? environmentControls(doc, canvas2d.parentNode) : null;
  let renderer = null, released = false;
  function releaseRenderer() {
    if (released) return;
    released = true;
    frameProbe?.interrupt();frameProbe=null;
    qa?.panel.remove();
    gl.removeEventListener('webglcontextlost', onContextLost, false);
    try { if (renderer) { try { renderer.dispose(); } finally { renderer.forceContextLoss(); } } }
    finally {
      if (gl.parentNode) gl.parentNode.removeChild(gl);
      Object.assign(canvas2d.style, oldStyle);
    }
  }
  try {
  renderer = o.home && !webgl2Available(doc) ? createSoftwareRenderer(gl) : new THREE.WebGLRenderer({ canvas: gl, antialias: !mobileBudget, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  // 残像(まえの frame が のこる)を ふせぐ きまり: canvas は 不透明(alpha: false)・drawing buffer は のこさない・まい frame いろ と depth を けす。
  // すかしの ghost は frame ごとに visible を 入れなおし、hidden の 物は 線分から はずれた frame で もとに もどす(fadeOccluders)
  renderer.debug.onShaderError = () => { throw new Error('WebGL shader program failed'); };
  renderer.autoClear = true; renderer.autoClearColor = true; renderer.autoClearDepth = true; renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2));
  let ctx = o.ctx, W = o.W, H = o.H;
  renderer.setSize(W, H, false);
  place();

  // Character presentation includes session-only social attention; AI headings stay unchanged.
  // ---- Character 3D Pilot: &char3d=1 の ときだけ module を よむ(よみおわるまでは 立て看板)
  const C3 = o.char3d || { on: false };
  let charMod = null, charPresenter = null, charLoading = false, actorFrame = 0;
  function loadChar3d() {
    if (charMod || charLoading || !C3.on) return;
    charLoading = true;
    const q = (() => { try { return new URL(import.meta.url).search; } catch (_) { return ''; } })();
    import('./character-3d/runtime.mjs' + q).then((m) => { charMod = m; }).catch((err) => { console.warn('character 3D: load failed → 2D', err && err.message); C3.on = false; });
  }
  function ensurePresenter(sc) {
    if (!C3.on || !charMod) { if (charPresenter) charPresenter.reset(); return null; }
    if (!charPresenter) charPresenter = charMod.createCharacterPresenter({ scene: sc, actorSize: M.ACTOR_SIZE, faceMode: C3.faceMode, animLevel: animLv, hooks: C3.hooks, bounds: (typeof window !== 'undefined' && window.NaotocchiCastBounds) || {}, onActorFallback: (a, err) => console.warn('character 3D: actor → 2D', a && a.key, err && err.message) });
    charPresenter.setScene(sc); charPresenter.setAnimLevel(animLv);
    return charPresenter;
  }
  // actor → 3D の spec と 見た目の 入力(pilot に ない ものは null = 立て看板のまま)。
  // きもち の 名まえ・#368 との つなぎ は character-3d/runtime.mjs の actorInfo だけが もつ(この renderer は もたない)
  function charInfo(a, isPlayer, dt) { return charMod.actorInfo(a, isPlayer, dt, C3); }
  const camera = new THREE.PerspectiveCamera(50, 1, 20, 12000);   // 遠 12000: 海の 面は 水平線(きりの むこう)まで。きりが 遠い 地域でも 面の はしが 見えない
  camera.rotation.order = 'YXZ';
  const texCache = new Map();
  let sceneOf = null, scene = null, built = null;
  let shoreHeadlands=null;
  const wheelRotation=new THREE.Quaternion(),wheelAxis=new THREE.Vector3(0,0,-1);
  const tmp = new THREE.Object3D(), col = new THREE.Color(), FOGC = new THREE.Color(), TMPC = new THREE.Color();   // まい frame の いろは つかいまわす(GC で カクつかない)

  function canvasTexture(c) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
    return t;
  }
  // 絵文字(けしき / キャラの 絵文字イラスト)→ texture。いちど つくって つかいまわす
  // 絵(イラスト / アトラス)が あとから よみこまれると glyphSprite は ちがう canvas を かえす。そのときは 絵を さしかえる
  const glyphs = [];
  function glyphTexture(emoji, wrap, ns) {
    const key = 'g:' + ns + ':' + emoji;
    if (texCache.has(key)) return texCache.get(key);
    const c = M.glyphSprite(emoji, 128, wrap, ns);
    const t = c ? { tex: canvasTexture(c), aspect: c.width / c.height, pad: 2 / c.height, src: c, emoji, wrap, ns } : null;
    texCache.set(key, t);
    if (t) glyphs.push(t);
    return t;
  }
  function refreshGlyphs() {
    for (const t of glyphs) {
      const c = M.glyphSprite(t.emoji, 128, t.wrap, t.ns);
      if (c && c !== t.src) { t.src = c; t.tex.image = c; t.tex.needsUpdate = true; }
    }
  }
  // キャラの PNG(読みこみ前は 絵文字で まつ。読めたら さしかえる)。
  // 表情(sprite.asset)は 2D と おなじ spriteFor から くる(きもちの 名まえは ここに ない)。表情の えが まだ よめない あいだは base(ふつう)の
  // texture。texture は asset ごとに 1 まい だけ つくって つかいまわす(表情が かわっても decode しなおさず、map を さしかえる だけ)
  //
  // Safari(WebKit)対策: decoding='async' の <img> を そのまま texImage2D に わたすと、decode 前は 透明な 画素が
  // GPU に あがる ことが ある(alphaTest で ぜんぶ すてられ、キャラだけ きえる。Chromium は upload で 同期 decode する ので おきない)。
  // そこで img.decode() の あとで canvas に うつし、画素が 入って いる ことを たしかめてから CanvasTexture に する。
  // それまでは base → 絵文字 → 色の まる の 順で、かならず なにかを 出す
  function actorTexture(a) {
    const s = M.spriteFor(a, 'front');
    for (const asset of [s && s.asset, s && s.base]) {
      if (!asset) continue;
      const key = 'a:' + asset;
      if (texCache.has(key)) return texCache.get(key);
      const t = pngTexture(asset);
      if (t) { texCache.set(key, t); return t; }
    }
    return glyphTexture(a.emoji || '🐾', o.wrapCtx || null, 'c') || solidTexture();
  }
  // asset → { state: 'wait' | 'fetching' | 'ready' | 'error', px, t }
  // iOS Safari の CDN preview では <img> → canvas が origin-clean でない場合がある。
  // その状態を px=-1 のまま ready 扱いすると CanvasTexture の GPU upload が失敗しても mesh/map は存在し、
  // 「影だけ・住民本体なし」になる。actor PNG は fetch → Blob → ImageBitmap を正本経路にして canvas を通さない。
  const pngState = new Map();
  function pngTexture(asset) {
    let st = pngState.get(asset);
    if (!st) { st = { state: 'wait', tries: 0, px: null, t: null, err: null }; pngState.set(asset, st); }
    if (st.state === 'ready') return st.t;
    if (st.state !== 'wait') return null;
    st.state = 'fetching';
    const fail = (e) => { st.state = 'error'; st.err = String((e && e.message) || e); };
    const fromBlob = async () => {
      try {
        const res = await fetch(asset, { cache: 'force-cache', credentials: 'same-origin' });
        if (!res.ok) throw new Error('actor png HTTP ' + res.status);
        const blob = await res.blob();
        if (typeof createImageBitmap !== 'function') throw new Error('createImageBitmap unavailable');
        const bm = await createImageBitmap(blob, { imageOrientation: 'flipY' });
        if (!bm || !bm.width || !bm.height) throw new Error('empty ImageBitmap');
        const tex = new THREE.Texture(bm);
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2; tex.needsUpdate = true;
        st.px = 'bitmap';
        st.t = { tex, aspect: bm.width / bm.height, pad: 0, src: bm, asset, bitmap: true };
        st.state = 'ready';
      } catch (e) { fail(e); }
    };
    fromBlob();
    return null;
  }
  // さいごの 手: 絵文字も つくれない ときの 色の まる(きえる より まし)
  let solidTex = null;
  function solidTexture() {
    if (solidTex) return solidTex;
    const c = doc.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = '#f4a261'; g.beginPath(); g.arc(32, 36, 26, 0, TAU); g.fill(); g.lineWidth = 4; g.strokeStyle = '#7a4a1f'; g.stroke();
    solidTex = { tex: canvasTexture(c), aspect: 1, pad: 0, src: c, solid: true };
    return solidTex;
  }

  function skyTexture(top, bottom) {
    const c = doc.createElement('canvas'); c.width = 2; c.height = 128;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, top); gr.addColorStop(o.home ? 0.62 : HOR_BASE, bottom); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 128);
    return canvasTexture(c);
  }
  // 水の 面: まんなか ふかく(こい)・ふち あさく(うすい)+ うすい 波の すじ。池・たきつぼ で 1 まい
  function waterTexture() {
    const c = doc.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, '#2f6f98'); gr.addColorStop(0.6, '#4a93bb'); gr.addColorStop(0.9, '#79bcd6'); gr.addColorStop(1, '#a9d8e4');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { const r = 14 + hash01('wr' + i) * 40, a0 = hash01('wa' + i) * TAU; g.beginPath(); g.arc(64, 64, r, a0, a0 + 0.5 + hash01('wl' + i) * 0.7); g.stroke(); }
    return canvasTexture(c);
  }
  // 昆布の は(Kit v2): たて 6 だんの 帯。横に ゆれる sine の 曲がり・先ほそり(幹 や 柱に 見えない)。両面。1 まいを 高さ h・幅 w に scale する
  function kelpBladeGeometry() {
    const N = 6, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, w = 0.5 * (1 - t * 0.55), sx = Math.sin(t * Math.PI * 1.6) * 0.35; pos.push(sx - w, t, 0, sx + w, t, 0); uv.push(0, t, 1, t); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.translate(0, -0.5, 0);
    return g;
  }
  // ヤシ / シダの は(Art Direction v1): 根もとから 先へ のびる 平らな は。先へ ほそり、たれる(y が さがる)。両面。x 方向に 長さ 1・幅 1 を scale する
  function frondGeometry() {
    const N = 4, pos = [], idx = [];   // Geometry pass(予算): 6 → 4 だん(12 → 8 三角形)。シダ / ヤシの は は 数千まい
    for (let i = 0; i <= N; i++) { const t = i / N, w = 0.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.9 + 0.05, y = -t * t; pos.push(t, y, -w, t, y, w); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // The raised midrib arches out of the crown. Paired tapered leaflets meet it
  // along its length; each blade stays a single instanced mesh.
  function treeStemGeometry(curve) {
    // Each ring shares its vertices with the next, including at the bend.
    const g = new THREE.CylinderGeometry(1, 1, 1, 9, 6, false).translate(0,.5,0);
    const positions = g.attributes.position;
    for (let i=0;i<positions.count;i++) {
      const y=positions.getY(i);
      const radius=1-.53*y+.24*(1-y)**8;
      positions.setXYZ(i,positions.getX(i)*radius + curve*y*y,y,positions.getZ(i)*radius);
    }
    g.computeVertexNormals();
    return g;
  }
  function palmLeafGeometry(folded) {
    const positions = [], indices = [];
    const height = t => .46 * Math.sin(t*Math.PI) - .82*t*t;
    function vertex(x,y,z) { positions.push(x,y,z); return positions.length/3-1; }
    const pairs = folded ? 9 : 7;
    for (let i=0;i<=pairs;i++) {
      const t=i/pairs, halfRib=.035*(1-t)+.007;
      vertex(t,height(t),-halfRib); vertex(t,height(t),halfRib);
      if (i) { const a=2*i-2; indices.push(a,a+1,a+2,a+1,a+3,a+2); }
    }
    for (let i=0;i<pairs;i++) {
      const t=i/pairs, span=.48*Math.sin(Math.PI*(.13+.78*t));
      for (const side of [-1,1]) {
        const base=2*i+(side===1?1:0), next=base+2;
        const reach=Math.min(1,t+.21), tip=vertex(reach,height(reach)-.13*span,side*span);
        if (folded) {
          const crease=vertex(t+.08,height(t)+.038,side*span*.58);
          if(side>0) indices.push(base,crease,next,crease,tip,next);
          else indices.push(base,next,crease,crease,next,tip);
        } else if (side>0) indices.push(base,tip,next); else indices.push(base,next,tip);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return geometry;
  }
  // 波の すじ(Water v2): 白地に うすい すじ。vertex color(あさい / ふかい)に かける。くりかえし・ずらして ながす
  function waveTexture() {
    const c = doc.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#f4f8fb'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) { const y = hash01('wy' + i) * 128, x = hash01('wx' + i) * 128, L = 20 + hash01('wl' + i) * 50; g.strokeStyle = i % 3 ? 'rgba(255,255,255,0.9)' : 'rgba(120,160,190,0.35)'; g.lineWidth = 1.5 + hash01('ww' + i) * 2; g.beginPath(); g.moveTo(x - L / 2, y); g.quadraticCurveTo(x, y - 6 + hash01('wc' + i) * 12, x + L / 2, y); g.stroke(); }
    const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // キノコの かさ: 地の いろ + 白い てん
  function capTexture(base) {
    const c = doc.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(hash01('mx' + i) * 64, hash01('my' + i) * 40 + 2, 3 + hash01('mr' + i) * 4, 0, TAU); g.fill(); }
    return canvasTexture(c);
  }
  // 岩の かたまり(mound): 半分 うまった だ円。頂点を 内がわへ すこし ずらして ごつごつ(あたりの まる の そとへ 出ない)
  function ruggedMound(withRockMap = false) {
    const g0 = new THREE.IcosahedronGeometry(1, 1), pos = g0.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 - 0.12 * hash01(Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000)); pos.setXYZ(i, x * k, o.home?Math.max(0,y*k):y*k, z * k); }
    // Geometry pass(予算): 地面の 下に うまる 三角形(3 頂点とも y < −0.15)は つくらない(80 → 約 45)
    const exposed = exposedMoundGeometry(g0, withRockMap);
    g0.dispose();
    return exposed;
  }
  // ぬれた 地面: まんなか くらく、ふちへ すける(たきつぼ の まわり・ながれ の まわり)
  function wetTexture(ground) {
    const c = doc.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 8, 64, 64, 64), col = new THREE.Color(ground).multiplyScalar(0.55);
    const rgb = Math.round(col.r * 255) + ',' + Math.round(col.g * 255) + ',' + Math.round(col.b * 255);
    gr.addColorStop(0, 'rgba(' + rgb + ',0.7)'); gr.addColorStop(0.55, 'rgba(' + rgb + ',0.45)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return canvasTexture(c);
  }
  // おちる 水: たての すじ(うすい / こい)。v を ずらして ながれて 見せる
  function fallTexture() {
    const c = doc.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = 'rgba(214,236,248,0.78)'; g.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 26; i++) { const x = hash01('fx' + i) * 64, y = hash01('fy' + i) * 128; g.fillStyle = i % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(150,196,222,0.55)'; g.fillRect(x, y, 1.5 + hash01('fw' + i) * 3, 20 + hash01('fh' + i) * 50); g.fillRect(x, y - 128, 1.5 + hash01('fw' + i) * 3, 20 + hash01('fh' + i) * 50); }
    const edge = g.createLinearGradient(0, 0, 64, 0); edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(0.12, 'rgba(0,0,0,1)'); edge.addColorStop(0.88, 'rgba(0,0,0,1)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = edge; g.fillRect(0, 0, 64, 128);
    const t = canvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2);
    return t;
  }
  // がけの 面: よこの 地層(あかるい / くらい おび)と たての ひび。1 まいを くりかえす
  function cliffTexture() {
    const c = doc.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#b9b7ae'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 12; i++) { const y = hash01('cy' + i) * 128, hh = 4 + hash01('ch' + i) * 12; g.fillStyle = i % 2 ? 'rgba(80,82,76,0.16)' : 'rgba(225,222,212,0.22)'; g.fillRect(0, y, 128, hh); g.fillRect(0, y - 128, 128, hh); }
    g.strokeStyle = 'rgba(70,72,66,0.28)'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const x = hash01('cx' + i) * 128, y = hash01('cyy' + i) * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash01('cdx' + i) - 0.5) * 14, y + 18 + hash01('cl' + i) * 40); g.stroke(); }
    const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  // がけ: 箱の 頂点を 内がわへ だけ すこし ずらす(ごつごつ。あたりの 箱の そとへは 出ない)。上の ふちは すこし でこぼこ(下は 地面の まま)
  function ruggedBox(weathered) {
    const g = new THREE.BoxGeometry(2, 1, 2, 4, 3, 2), pos = g.attributes.position, uv = g.attributes.uv;   // Geometry pass(予算): 208 → 104 三角形
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000);
      const k = 1 - 0.1 * hash01(key), dy = y > 0.49 ? -0.06 * hash01('t' + Math.round(x * 1000) + ',' + Math.round(z * 1000)) : 0;
      const ledge = weathered ? (y > .49 ? .87 : y > 0 ? .96 : 1) : 1;
      pos.setXYZ(i, x * k * ledge, y + dy, z * k * ledge);
      uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.0);   // 地層は 高さ 1 ぶんで 1 まい
    }
    g.computeVertexNormals();
    return g;
  }
  // Broad wave-cut shelves with a narrowed crown and alternating hard strata.
  function coastalOutcrop() {
    const g=new THREE.CylinderGeometry(1,1,1,22,12);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), z=pos.getZ(i), height=pos.getY(i)+.5;
      const angle=Math.atan2(z,x);
      const radius=(1-.46*height*height)*(.91+.06*Math.cos(3*angle)+.035*Math.sin(7*angle))
        +.036*Math.sin(height*38+Math.sin(3*angle));
      pos.setXYZ(i,x*radius+.12*height,height*(.89+.08*Math.cos(2*angle)*Math.hypot(x,z))-.5,z*radius);
    }
    g.computeVertexNormals();
    return g;
  }
  // ---------------- せかい(1 world に 1 かい だけ 組む)
  // Keep one opposite shoreline's CPU scenery in the private expedition.
  // A new visit still owns a fresh simulation. Differing build keys (also
  // weather, visitors, day and locality), other journeys or shutdown evict it.
  const keepOppositeShore=!o.home && flags.get('coastArt')==='B' && flags.get('seaScenery')==='1' &&
    flags.get('harborLife')==='1' && flags.get('coastHinterland')==='1' && flags.get('coastRevisit')!=='0';
  let oppositeShore=null, shoreRestores=0;
  const ferryGround=new WeakMap();
  function prepareFerryGround(world,budget,key){
    if(key && oppositeShore?.key===key)return;
    const prepared=ferryGround.get(world);
    if(!prepared){
      const {objects}=M.worldObjects3d(world);
      ferryGround.set(world,{objects,steps:sampleTerrain(world,M,objects,2),terrain:null});
    }else if(!prepared.terrain){
      const until=performance.now()+budget;
      do{
        const row=prepared.steps.next();
        if(row.done){prepared.terrain=row.value;prepared.steps=null;}
      }while(!prepared.terrain && performance.now()<until);
    }
  }
  // Rock colliders and camera ghosts retain their original per-instance IDs.
  // Send only the visible stones to WebGL, in the same order and material.
  function visibleRockBatch(source,keep,windMargin=0,removable=false){
    const count=source.count,mesh=keep(new THREE.InstancedMesh(source.geometry,source.material,count));
    mesh.instanceColor=source.instanceColor?.clone()??null;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.name='strand:'+source.name;
    const bounds=[],matrix=new THREE.Matrix4(),ids=new Int32Array(count);
    source.geometry.computeBoundingSphere();
    for(let i=0;i<count;i++){
      source.getMatrixAt(i,matrix);
      const sphere=source.geometry.boundingSphere.clone().applyMatrix4(matrix);
      sphere.radius+=.01+windMargin;bounds.push(sphere);
    }
    let lastCount=-1,lastMatrix=-1,lastColor=-1,lastVisible,lastCaster;
    const dirty=()=>lastMatrix!==source.instanceMatrix.version || lastColor!==source.instanceColor?.version ||
      lastVisible!==source.visible || lastCaster!==mesh.castShadow;
    function update(frustum){
      let used=0,changed=false;
      for(let i=0;i<count;i++){
        // A caster outside the eye frustum may still shadow the deck or beach.
        if(!mesh.castShadow && !frustum.intersectsSphere(bounds[i]))continue;
        if(removable){
          const a=source.instanceMatrix.array,k=i*16;
          if(a[k]===0 && a[k+1]===0 && a[k+2]===0)continue;
        }
        if(ids[used]!==i)changed=true;
        ids[used++]=i;
      }
      mesh.visible=source.visible && used>0;
      if(!changed && used===lastCount && !dirty())return;
      lastVisible=source.visible;lastCaster=mesh.castShadow;
      lastCount=mesh.count=used;lastMatrix=source.instanceMatrix.version;lastColor=source.instanceColor?.version;
      for(const [from,to] of [[source.instanceMatrix,mesh.instanceMatrix],[source.instanceColor,mesh.instanceColor]]){
        if(!from)continue;
        const width=from.itemSize,original=from.array,packed=to.array;
        for(let i=0;i<used;i++)for(let j=0;j<width;j++)packed[i*width+j]=original[ids[i]*width+j];
        from.clearUpdateRanges();to.clearUpdateRanges();
        if(used){to.addUpdateRange(0,used*width);to.needsUpdate=true;}
      }
    }
    return {mesh,update,dirty};
  }
  function buildWorldScene(world) {
    const sc = new THREE.Scene();
    const prepared=ferryGround.get(world);
    ferryGround.delete(world);
    const objects=prepared?.objects || M.worldObjects3d(world).objects;
    const panorama=!o.home && !!world.harbour?.artStudy?.panorama;
    const islandArt=!o.home && world.regionId==='jungle' && flags.get('coastArt')==='B' && flags.get('seaScenery')==='1' &&
      flags.get('harborLife')==='1' && flags.get('coastHinterland')==='1' && flags.get('coastOuterPort')==='1';
    const coastalScale = !o.home && ['sea', 'jungle'].includes(world.regionId);
    const prof0 = (M.REGION3D && M.REGION3D[world.corridor ? world.chartFrom : world.regionId]) || null;
    const lo = world.minX != null ? world.minX : -world.halfW, hi = world.maxX != null ? world.maxX : world.halfW;
    const disposables = [];
    const keep = (x) => { disposables.push(x); return x; };
    const contactCanvas = doc.createElement('canvas'); contactCanvas.width = contactCanvas.height = 1024;
    const contactCtx = contactCanvas.getContext('2d'), contactBounds = new THREE.Vector4(lo - 400, -400, hi - lo + 800, world.len + 800);
    contactCtx.fillStyle = '#ffffff'; contactCtx.fillRect(0, 0, 1024, 1024);
    contactCtx.scale(1024 / contactBounds.z, 1024 / contactBounds.w);
    // Bake soil onto the same terrain triangles as the grass, including slopes.
    for (const ob of objects) {
      if (!ob.field) continue;
      const bed = ob.parts.find(pt => pt.shape === 'wslab');
      if (!bed) continue;
      contactCtx.save();
      contactCtx.translate(ob.x - contactBounds.x, ob.z - contactBounds.y);
      contactCtx.rotate(Math.PI / 2 - bed.ang);
      contactCtx.fillStyle = '#f1b791';
      contactCtx.fillRect(-bed.len / 2, -bed.w / 2, bed.len, bed.w);
      contactCtx.restore();
    }
    const footprints = contactFootprints(objects);
    for (const f of world.harbour?.facilities || []) {
      footprints.push({x: f.x, z: f.z, angle: Math.PI / 2, rx: f.width * .71,
        rz: f.depth * .79, strength: .36});
    }
    for (const p of footprints) {
      contactCtx.save(); contactCtx.translate(p.x - contactBounds.x, p.z - contactBounds.y);
      contactCtx.rotate(Math.PI / 2 - p.angle); contactCtx.scale(p.rx, p.rz);
      const fade = contactCtx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
      fade.addColorStop(0, 'rgba(0,0,0,' + p.strength + ')');
      fade.addColorStop(0.4, 'rgba(0,0,0,' + p.strength * 0.65 + ')'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      contactCtx.fillStyle = fade; contactCtx.fillRect(-1, -1, 2, 2); contactCtx.restore();
    }
    const contactTex = keep(new THREE.CanvasTexture(contactCanvas)); contactTex.flipY = false;
    contactTex.generateMipmaps = false; contactTex.minFilter = THREE.LinearFilter;
    const groundedMaterial = (mat) => contactMaterial(mat, contactTex, contactBounds);
    // 地面: ground の 2 色で まだらに(のっぺり しない。1 まいの 小さな texture を くりかえす)。
    // corridor では 地面の いろが すすみぐあいで かわる(world.setProgress)ので、いろの 鍵が かわった frame で 描きなおす(refreshGround)
    const gc = doc.createElement('canvas'); gc.width = gc.height = 128;
    let groundOverride = null;   // 季節の 地面の いろ(山: 夏は 高原の みどり、冬は 雪)
    const paintGround = () => {
      // Art Direction v1: 3D だけ 地面の いろを 地域の profile(ground3d)で さしかえられる(まちの アスファルトを 明るい 灰に。2D は かわらない)
      const g3 = groundOverride || (o.home && world.homeGround) || (!world.corridor && prof0 && prof0.ground3d) || world.ground;
      const gg = gc.getContext('2d'); gg.globalAlpha = 1; gg.fillStyle = g3[0]; gg.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 90; i++) { gg.fillStyle = i % 3 ? g3[1] : g3[0]; gg.globalAlpha = 0.18; gg.beginPath(); gg.arc(hash01('gx' + i) * 128, hash01('gz' + i) * 128, 6 + hash01('gr' + i) * 14, 0, TAU); gg.fill(); }
    };
    paintGround();
    const gt = keep(canvasTexture(gc)); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set((hi - lo + 4000) / 420, (world.len + 4000) / 420);
    // Terrain v1(Geometry pass): 地域の なかは 起伏の ある 格子(頂点の いろ = 明暗・水辺の 土)。そとの ひろい 面は ひくく(−3)おいて 地平まで
    if(prepared && !prepared.terrain){
      let row;do{row=prepared.steps.next();}while(!row.done);
      prepared.terrain=row.value;
    }
    const terr = prepared?.terrain || (world.corridor ? null : terrainGrid(world, M, objects));
    const groundMat = keep(groundedMaterial(new THREE.MeshLambertMaterial({ map: gt })));
    groundMat.userData.softwareSurface=-3;
    if (!terr) {
      const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(hi - lo + 4000, world.len + 4000)), groundMat);
      ground.rotation.x = -Math.PI / 2; ground.position.set((lo + hi) / 2, 0, -world.len / 2);
      sc.add(ground);
    } else if(!(o.home&&world.homeIsland) && !world.harbour?.walkBeyond) {
      // 地形の 格子の そとは 平らな わく(4 まい)。格子の 上には かさねない(掘った 谷 / 池 / 川を おおわない)
      const gx0 = terr.x0, gx1 = terr.x0 + terr.nx * terr.cell, gz0 = terr.z0, gz1 = terr.z0 + terr.nz * terr.cell, X0 = lo - 2000, X1 = hi + 2000, Z0 = -2000, Z1 = world.len + 2000;
      for (const [ax, bx, az, bz] of [[X0, X1, Z0, gz0], [X0, X1, gz1, Z1], [X0, gx0, gz0, gz1], [gx1, X1, gz0, gz1]]) {
        if (bx - ax < 1 || bz - az < 1) continue;
        const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(bx - ax, bz - az)), groundMat); m.rotation.x = -Math.PI / 2; m.position.set((ax + bx) / 2, -0.2, -(az + bz) / 2); sc.add(m);
      }
    }
    let gt2 = null;
    if (terr && !(o.home && world.homeTrail)) {
      let groundDetail=gc;
      const fellBase=new THREE.Color('#acbd83'),lichen=new THREE.Color('#938e79'),shale=new THREE.Color('#787b74'),snow=new THREE.Color('#e3ebe8');
      if(world.expeditionWetland){
        groundDetail=doc.createElement('canvas');groundDetail.width=groundDetail.height=128;
        const ctx=groundDetail.getContext('2d'),pixels=ctx.createImageData(128,128);
        for(let j=0;j<128;j++)for(let i=0;i<128;i++){
          const grain=225+13*Math.cos(i*TAU/128+Math.sin(j*TAU/128)*1.7)+17*(hash01(i+':grain:'+j)-.5);
          const k=(i+j*128)*4;
          pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=grain;pixels.data[k+3]=255;
        }
        ctx.putImageData(pixels,0,0);
      }
      gt2 = keep(canvasTexture(groundDetail)); gt2.wrapS = gt2.wrapT = THREE.RepeatWrapping;
      const {x0,z0,cell,nx,nz,H,S,wet,AR,strand}=terr;
      const gridCount=(nx+1)*(nz+1),total=gridCount+(strand?strand.rows.length*strand.offsets.length:0);
      const patchC=new THREE.Color(world.ground[1]).multiplyScalar(1.15),pos=new Float32Array(total*3),
        colA=new Float32Array(total*3),uvA=new Float32Array(total*2),idx=[];
      const soil = prof0 && prof0.water && prof0.water.bank ? new THREE.Color(prof0.water.bank) : new THREE.Color(world.ground[1]).multiplyScalar(0.8).lerp(new THREE.Color('#b59a72'), 0.55), base = new THREE.Color(1, 1, 1);
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const k = j * (nx + 1) + i, x = x0 + i * cell, z = z0 + j * cell;
        pos[k * 3] = x; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = -z; uvA[k * 2] = x / 420; uvA[k * 2 + 1] = z / 420;
        col.copy(base).lerp(patchC, AR[k] * 0.4).lerp(soil, wet[k] * 0.55).multiplyScalar(S[k]); if (world.landscapeWeight) {
          const meadow = world.landscapeWeight(x,z);
          col.r *= .76 + meadow*.31; col.b *= .84 - meadow*.1;
          if(world.expeditionWetland){
            const height=terr.watershed.rise[k],strata=Math.sin(.018*x+.009*z+.8*Math.sin(.021*z));
            const left=H[j*(nx+1)+Math.max(0,i-1)],right=H[j*(nx+1)+Math.min(nx,i+1)];
            const back=H[Math.max(0,j-1)*(nx+1)+i],front=H[Math.min(nz,j+1)*(nx+1)+i];
            const slope=Math.hypot(right-left,front-back)/(2*cell);
            col.multiply(fellBase).lerp(lichen,smoothT(118,310,height)*.9);
            col.lerp(shale,smoothT(245,395,height)*(.65+.19*strata));
            const drift=36*Math.sin(z*.006+x*.009)+14*strata;
            const cover=smoothT(365,520,height+drift)*(1-smoothT(.55,1.2,slope));
            col.lerp(snow,cover);
            const light=.83+.17*(1-cover)*strata+.016*Math.sin(x*.12+z*.23);
            col.multiplyScalar(1+(light-1)*smoothT(250,520,height));

            // A worn trail is ground colour. The footpath ends in sedges where
            // the bank gets wet, so no separate polygon can cover the creek.
            const sd=terr.sDist(x,z), dry=smoothT(sd.w+8,sd.w+68,sd.d);
            const trail=(1-smoothT(-9,29,terr.watershed.trail[k]))*dry;
            const worn=trail*(1-smoothT(322,460,height));
            col.r*=1+.24*worn;col.g*=1-.11*worn;col.b*=1-.18*worn;
          }
        }
        colA[k * 3] = col.r; colA[k * 3 + 1] = col.g; colA[k * 3 + 2] = col.b;
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      if(strand){
        const {rows,offsets}=strand,width=offsets.length;
        rows.forEach(({z,bank,ys},j)=>offsets.forEach((d,i)=>{
          const k=gridCount+j*width+i,x=bank+d;
          pos.set([x,ys[i],-z],k*3);uvA.set([x/420,z/420],k*2);
          const tone=.96+.03*Math.sin(x*.016+z*.022);
          colA.set([tone,tone,tone],k*3);
          if(j+1<rows.length && i+1<width)idx.push(k,k+1,k+width,k+1,k+width+1,k+width);
        }));
      }
      const gg = keep(new THREE.BufferGeometry()); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(colA, 3)); gg.setAttribute('uv', new THREE.BufferAttribute(uvA, 2)); gg.setIndex(idx); gg.computeVertexNormals();
      const tm = new THREE.Mesh(gg, keep(groundedMaterial(new THREE.MeshLambertMaterial({ map: gt2, vertexColors: true })))); tm.name = 'terrain';tm.userData.softwareSurface=-3; tm.frustumCulled = false; sc.add(tm);
    }
    if(o.home && world.homeTrail){
      const partition=terr.homePartition;
      for(const [name,rows] of Object.entries(partition)){
        const cols=rows[0].length/3,idx=[],pos=rows.flat();
        for(let j=0;j<rows.length-1;j++)for(let i=0;i<cols-1;i++){const a=j*cols+i,b=a+1,c=a+cols;idx.push(a,b,c,b,c+1,c);}
        const g=keep(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(pos.flatMap((v,i)=>i%3===0?[v/420,-pos[i+2]/420]:[]),2));g.setIndex(idx);g.computeVertexNormals();
        const mat=name==='path'?keep(groundedMaterial(new THREE.MeshLambertMaterial({color:world.path}))):groundMat;
        const m=new THREE.Mesh(g,mat);m.name='home-floor-'+name;m.userData.softwareSurface=-3;sc.add(m);
      }
    }
    // みち と スポット(道の 面)
    const coloredPaths = o.home && world.regionId === 'city';
    const pathMat = keep(groundedMaterial(new THREE.MeshLambertMaterial({ color: coloredPaths ? '#ffffff' : world.path })));
    let groundKey = world.ground[0] + world.ground[1] + world.path;
    const refreshGround = () => { const k = world.ground[0] + world.ground[1] + world.path; if (k === groundKey) return; groundKey = k; paintGround(); gt.needsUpdate = true; if (gt2) gt2.needsUpdate = true; pathMat.color.set(coloredPaths ? '#ffffff' : world.path); };
    const segs = o.home && world.homeTrail ? [] : o.home && world.homeCityParcels || world.segments || [];
    // Geometry pass: 小川 / 川 / 谷を 横切る ところは 道の 面を きる(橋 / 飛び石が かわりに 渡す。道の 板が 水の 上に のらない)
    const gaps = terr ? terr.crossings.concat(world.tidalGrotto?[{x:world.tidalGrotto.x,z:world.tidalGrotto.z,w:world.tidalGrotto.r,pathAng:0,streamAng:Math.PI/2}]:[],world._gullies3d || [], terr.wetSpots.concat(terr.ponds).map((q) => ({ x: q.x, z: q.z, w: q.r * 0.8, pathAng: 0, streamAng: Math.PI / 2 }))) : [];   // 池の くぼ地の 上にも 道の 板を のせない
    const pieces = [];
    for (const sg of segs) {
      const dx = sg.b.x - sg.a.x, dz = sg.b.z - sg.a.z, L = Math.hypot(dx, dz) || 1, cut = [];
      for (const c of gaps) { const t = ((c.x - sg.a.x) * dx + (c.z - sg.a.z) * dz) / L, off = Math.abs((c.x - sg.a.x) * dz - (c.z - sg.a.z) * dx) / L; if (t < -60 || t > L + 60 || off > sg.half + 30) continue; const g = (c.w + 36) / Math.max(0.45, Math.abs(Math.sin(c.pathAng - c.streamAng))); cut.push([t - g, t + g]); }
      // 道が 水の 帯の 中を とおる ところ(2D で 川の 中を あるく 道)も 道の 面を おかない(水の 上に 板を のせない)
      if (terr) for (let t = 0; t <= L; t += 15) { const sd = terr.sDist(sg.a.x + dx * t / L, sg.a.z + dz * t / L); if (sd.d < sd.w * 0.9) cut.push([t - 10, t + 10]); }
      cut.sort((a, b) => a[0] - b[0]);
      let t0 = 0; for (const [a, b] of cut) { if (a > t0) pieces.push([sg, t0, Math.min(a, L)]); t0 = Math.max(t0, b); } if (t0 < L) pieces.push([sg, t0, L]);
    }
    const parcelFloor = o.home && world.homeCityParcels;
    // Instance transforms belong to each InstancedMesh, independently of its
    // geometry. Register these scene-local batches for teardown as well.
    const road = new THREE.InstancedMesh(keep(parcelFloor ? new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2) : new THREE.BoxGeometry(1, 1, 1)), pathMat, Math.max(1, pieces.length));
    pieces.forEach(([sg, ta, tb], i) => {
      const dx = sg.b.x - sg.a.x, dz = sg.b.z - sg.a.z, L = Math.hypot(dx, dz) || 1, tm = (ta + tb) / 2;
      // 箱の ながさ(ローカル z)を 道の むき(three では (dx, -dz))へ
      tmp.position.set(sg.a.x + dx * tm / L, (sg.height || 1.2) / (parcelFloor ? 1 : 2), -(sg.a.z + dz * tm / L)); tmp.rotation.set(0, Math.atan2(dx, -dz), 0);
      tmp.scale.set(sg.half * 2, sg.height || 1.2, Math.max(1, tb - ta)); tmp.updateMatrix(); road.setMatrixAt(i, tmp.matrix);
      if (coloredPaths) road.setColorAt(i, new THREE.Color(sg.color || world.path));
    });
    road.count = pieces.length; road.visible=!panorama && !world.expeditionWetland; sc.add(keep(road));
    // スポット: 2D の worldLayers と おなじ わけかた(water の spot は 池、ほかは 道の 面)
    const disc = keep(new THREE.CylinderGeometry(1, 1, 1, 28));
    // たき(ランドマーク)が たきつぼ を もつ spot は、spot の 池の かわりに その たきつぼ を つかう
    const ownPool = new Set(objects.filter((ob) => ob.spot && ob.parts.some((pt) => pt.shape === 'pool')).map((ob) => ob.spot));
    const land = (world.spots || []).filter((q) => q.kind !== 'water' && !gaps.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < q.r + c.w)), ponds = (world.spots || []).filter((q) => q.kind === 'water' && !q.surveyWater && !ownPool.has(q.id) && !(terr && terr.anchorIds.has(q.id)));
    const pads = new THREE.InstancedMesh(disc, pathMat, Math.max(1, land.length));
    land.forEach((q, i) => { tmp.position.set(q.x, 0.7, -q.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(q.r * 0.85, 1.4, q.r * 0.85); tmp.updateMatrix(); pads.setMatrixAt(i, tmp.matrix); });
    pads.count = land.length; pads.visible=!panorama && !world.expeditionWetland; pads.userData.softwareSurface=-2;road.userData.softwareSurface=-2;sc.add(keep(pads));
    // 地面の まだら(areas: したくさ など)と 草の たば(marks)。2D と おなじ データ
    const areas = world.areas || [];
    const patch = terr ? null : new THREE.InstancedMesh(keep(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), keep(new THREE.MeshLambertMaterial({ color: world.ground[1], transparent: true, opacity: 0.55, depthWrite: false })), Math.max(1, areas.length));
    if (patch) { areas.forEach((a, i) => { tmp.position.set(a.x, 0.3, -a.z); tmp.rotation.set(0, a.ang || 0, 0); tmp.scale.set(a.w / 2, 1, a.h / 2); tmp.updateMatrix(); patch.setMatrixAt(i, tmp.matrix); }); patch.count = areas.length; sc.add(keep(patch)); }
    // Region Profile v2(F7): 地面の 起伏。areas(砂丘・雪原・海底・砂利 など)の まんなかに ひくい 盛りあがり(mound)を おく。
    // あたりは かえない(areas に あたりは ない)。道を またいでも 高さ 6〜22 なので あるける 見た目の まま
    const BUMP = { dunefield: 22, snowfield: 14, seabed: 12, gravelbar: 8, mudflat: 6, rootmat: 8, snowwood: 10, wetstone: 8, reefflat: 10, wetgrass: 6, undergrowth: 5, fissure: 4 };
    const bumps = terr ? [] : areas.filter((a) => BUMP[a.kind]);   // Terrain v1 が ある とき は 地形の 格子が 起伏を もつ
    if (bumps.length) {
      const bm = new THREE.InstancedMesh(keep(ruggedMound()), keep(new THREE.MeshLambertMaterial({ color: world.ground[1] })), bumps.length);
      bumps.forEach((a, i) => { tmp.position.set(a.x, 0, -a.z); tmp.rotation.set(0, a.ang || 0, 0); tmp.scale.set(a.w * 0.48, BUMP[a.kind], a.h * 0.48); tmp.updateMatrix(); bm.setMatrixAt(i, tmp.matrix); });
      bm.count = bumps.length; sc.add(keep(bm));
    }
    const marks = world.marks || [];
    const tuft = new THREE.InstancedMesh(keep(new THREE.ConeGeometry(1, 1, 3).translate(0, 0.5, 0)), keep(new THREE.MeshLambertMaterial({ color: (world.markStyle && world.markStyle.color) || world.ground[1], flatShading: true })), Math.max(1, marks.length));
    marks.forEach((mk, i) => { const r = mk.size * 0.45; tmp.position.set(mk.x, terr ? terr.surfaceY(mk.x, mk.z) : 0, -mk.z); tmp.rotation.set(0, hash01('m' + i) * TAU, 0); tmp.scale.set(r, mk.size * 1.4, r); tmp.updateMatrix(); tuft.setMatrixAt(i, tmp.matrix); });
    tuft.count = marks.length;tuft.visible=!panorama; sc.add(keep(tuft));

    // かたい 物・草花: かたち ごとに InstancedMesh(draw call を ふやさない)
    const up = (g) => { g.translate(0, 0.5, 0); return keep(g); };
    // 箱の 下の 面は 地面 / 下を むく(上から 見る カメラでは 見えない)= 三角形 12 → 10(2026-10-02 予算 監査: まち の 箱 3400 で 約 7k)
    const noBottom = (g) => { const ny = g.groups[3], idx = Array.from(g.index.array); idx.splice(ny.start, ny.count); g.setIndex(idx); g.clearGroups(); return g; };
    const GEO = {
      // Geometry pass(予算): 幹は ふたなし(上は かんむり、下は 地面 → 見えない面を つくらない。28 → 14 三角形)
      palmStem: keep(treeStemGeometry(2.4)), treeStem: keep(treeStemGeometry(0)),
      trunk: up(new THREE.CylinderGeometry(0.72, 1, 1, 7, 1, true)), cone: up(new THREE.ConeGeometry(1, 1, 8)), crown: keep(world.expeditionWetland?alderCrown():new THREE.IcosahedronGeometry(1, 1)),
      // Kit v2: ほそる 幹(taper 0.5)・えだはりの 小さな かたまり(20 三角形)・曲がった 昆布の は(帯)
      trunk2: up(new THREE.CylinderGeometry(0.5, 1, 1, 7, 1, true)), crownSmall: keep(world.expeditionWetland?alderCrown(true):new THREE.IcosahedronGeometry(1, 0)), kelpblade: up(kelpBladeGeometry()), frond: keep(frondGeometry()), palmLeaf: keep(palmLeafGeometry(coastalScale)),
      cap: keep(new THREE.SphereGeometry(1, 6, 3, 0, TAU, 0, Math.PI / 2)), rock: (() => { const g = new THREE.DodecahedronGeometry(1, panorama ? 1 : 0); if (coastalScale) {
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          const grain = .87 + .1 * Math.sin(4*x + 2*y - 3*z);
          pos.setXYZ(i, x*grain, y*(.82 + .10*x) + .09*z, z*grain);
        }
        g.computeVertexNormals();
      }
      g.translate(0, 0.35, 0); return keep(g); })(),
      log: (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 8); g.rotateZ(Math.PI / 2); g.translate(0, 1, 0); return keep(g); })(), stump: up(new THREE.CylinderGeometry(0.9, 1, 1, 9)),
      pool: (() => { const g = new THREE.CircleGeometry(1, 24); g.rotateX(-Math.PI / 2); g.translate(0, 2.4, 0); return keep(g); })(), plank: up(new THREE.BoxGeometry(1, 1, 1)), fall: up(new THREE.PlaneGeometry(1, 1)),
      cliff: up(panorama ? coastalOutcrop() : ruggedBox(coastalScale)), moss: keep(new THREE.IcosahedronGeometry(1, 1)), shore: keep(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).translate(0, 1.8, 0)),
      // 小物は 三角形を けちる(そこ なし・かど すくなめ): くき 12・草 4・かさ 36・はしら 10
      stem: up(new THREE.CylinderGeometry(0.8, 1, 1, 6, 1, true)), blade: up(new THREE.ConeGeometry(1, 1, 4, 1, true)), petal: keep(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2)),
      statueHead: keep(statueHeadGeometry()), nut: keep(new THREE.IcosahedronGeometry(1, 0)), pebble: keep(new THREE.IcosahedronGeometry(1, 0).translate(0, 0.25, 0)), post: up(new THREE.CylinderGeometry(0.9, 1, 1, 5, 1, true)),
      board: up(new THREE.BoxGeometry(1, 1, 0.12)), mound: keep(ruggedMound(panorama)), box: up(noBottom(new THREE.BoxGeometry(2, 1, 2))), roof4: up(new THREE.ConeGeometry(1, 1, 4)), roof6: up(new THREE.ConeGeometry(1, 1, 6)), roof8: up(new THREE.ConeGeometry(1, 1, 8)),
      wcone4: up(new THREE.ConeGeometry(1, 1, 4, 1, true)), wcone6: up(new THREE.ConeGeometry(1, 1, 6, 1, true)), ring: keep(new THREE.TorusGeometry(1, 0.08, 4, 12)),
      // Geometry pass(予算): かべの 前の うすい 板(まど・わく・入口・看板の 面)は 正面 1 まい(2 三角形)。箱(12)の 見えない 5 面を つくらない。
      // 原型の parts は 箱(rx / h / rz)の まま。rz が うすい(≤ 2.6)ものだけ ここで 板に する。正面 = ローカル +z(箱の 前の 面と おなじ いち)
      wpanel: keep(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 1)), nut8: keep(new THREE.OctahedronGeometry(1, 0)),
      // Building v4: 切妻屋根(三角の 柱。棟は ローカル x = 正面に そう。正面 = +z の 斜面)
      gable: keep((() => { const v = [-1, 0, 1, 1, 0, 1, 1, 1, 0, -1, 0, 1, 1, 1, 0, -1, 1, 0, 1, 0, -1, -1, 0, -1, -1, 1, 0, 1, 0, -1, -1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, -1, 1, 1, 0, -1, 0, -1, -1, 0, 1, -1, 1, 0]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })()), decal: keep(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).translate(0, 1.4, 0)), glowdisc: keep(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).translate(0, 0.9, 0)),
      foam: keep(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).translate(0, 3.2, 0)), wet: keep(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).translate(0, 1.0, 0)), mist: keep(new THREE.IcosahedronGeometry(1, 1)), litter: keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 1.6, 0)),
    };
    const flat = (color) => keep(new THREE.MeshLambertMaterial({ color, flatShading: true }));
    const MAT = { statueHead: keep(new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, vertexColors: true })), trunk: flat('#7a5536'), cone: flat('#ffffff'), crown: flat('#ffffff'), rock: flat(panorama ? '#d3c7ab' : '#8c8f8a'), log: flat('#7a5436'), stump: flat('#8a6440'),
      pool: keep(new THREE.MeshPhongMaterial({ map: keep(waterTexture()), transparent: true, opacity: 0.92, shininess: 70, specular: '#d8ecff' })), shore: keep(new THREE.MeshLambertMaterial({ color: new THREE.Color(world.ground[1]).multiplyScalar(0.62) })),
      cliff: keep(new THREE.MeshLambertMaterial({ map: keep(cliffTexture()), color: '#c4c1b8' })), moss: flat('#5f8c46'), plank: flat('#9a7550'),   // AD v1: 岩 / がけは くらく つぶさない(明るめ)
      fall: keep(new THREE.MeshLambertMaterial({ map: keep(fallTexture()), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })),
      foam: keep(new THREE.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.66, depthWrite: false })),
      wet: keep(new THREE.MeshLambertMaterial({ map: keep(wetTexture(world.ground[1])), transparent: true, depthWrite: false })),
      // キノコ・草花・小物(けしきの 小物は 3D の かたち。立て看板は つかわない)
      stem: flat('#e9dfc8'), cap: keep(new THREE.MeshLambertMaterial({ map: keep(capTexture('#c6473b')) })), glowcap: keep(new THREE.MeshLambertMaterial({ map: keep(capTexture('#7fe3d2')), emissive: '#3fcbb6', emissiveIntensity: 0.55 })),
      glowdisc: keep(new THREE.MeshBasicMaterial({ color: '#9ff3e4', transparent: true, opacity: 0.3, depthWrite: false })), blade: flat('#5aa34c'), petal: keep(new THREE.MeshBasicMaterial({ color: '#f3d14e', side: THREE.DoubleSide })),
      leaf: keep(new THREE.MeshLambertMaterial({ color: '#b8743c', side: THREE.DoubleSide })), nut: flat('#7a4f2a'), spark: keep(new THREE.MeshBasicMaterial({ color: '#fff3a6', transparent: true, opacity: 0.9 })),
      post: flat('#7a5a3a'), board: flat('#c9a46a'), wbox: flat('#ffffff'), wroof: flat('#ffffff'), wdome: flat('#ffffff'), wblade: flat('#ffffff'), wcone: flat('#ffffff'), wpost: flat('#ffffff'), wslab: flat('#ffffff'), wstem: flat('#ffffff'), wring: flat('#ffffff'),
      glowcone: keep(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.45 })), glowboard: keep(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 })), decal: keep(new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false })), kelp: keep(new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide })), slab: flat('#9c9c94'), rail: flat('#8a6a44'), pebble: flat('#8d8a80'), mound: keep(new THREE.MeshLambertMaterial({ map: keep(cliffTexture()), color: '#c4c1b8' })), mist: keep(new THREE.MeshBasicMaterial({ color: '#f2f8fb', transparent: true, opacity: 0.24, depthWrite: false })) };
    if(world.hinterland){
      const grain=keep(new THREE.TextureLoader().load(new URL('./art/coast/surfaces/limestone-grain.webp',import.meta.url).href));
      grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
      const mineral=keep(new THREE.MeshLambertMaterial({map:grain,vertexColors:true}));
      for(let i=0;i<2;i++){
        const name='shoreCrag'+i;GEO[name]=keep(raisedBeachGeometry(THREE,i));MAT[name]=mineral;
        const boulder='strandBoulder'+i;GEO[boulder]=keep(strandBoulder(THREE,i,!!world.harbour?.artStudy?.coastLiving));MAT[boulder]=mineral;
      }
    }
    if(world.harbour?.artStudy?.coastLiving){
      GEO.strandDrift=keep(strandDriftwood(THREE));
      const drift=MAT.strandDrift=keep(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
      drift.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 driftP;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ndriftP=position;');
        s.fragmentShader='varying vec3 driftP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float grain=driftP.z*23.+driftP.y*18.+.8*sin(driftP.x*14.)+1.4*sin(driftP.x*4.+driftP.z*3.);
          float fibre=(.5+.5*sin(grain))*(.5+.5*sin(grain*.395+driftP.x*3.));
          diffuseColor.rgb*=.93+.14*fibre*(1.-smoothstep(.45,2.9,fwidth(grain)));`);
      };
    }
    const GEO_ALIAS = { flowerCenter: 'nut8', flowerStem: 'blade', wtrunk: 'trunk', wnut: 'nut', crownBig: 'crown', kelp: 'kelpblade', frond: 'frond', glowcap: 'cap', slab: 'plank', rail: 'log', leaf: 'litter', spark: 'nut', wbox: 'box', wdome: 'cap', wblade: 'blade', wcone: 'blade', wpost: 'post', wslab: 'plank', wstem: 'stem', wring: 'ring', glowcone: 'blade', glowboard: 'board', wroof: 'roof4', wcone4: 'wcone4', wcone6: 'wcone6', roof6: 'roof6', roof8: 'roof8' };
    // 季節(2026-10-02・2D の 正本に あわせる): 針葉樹の 段ごとの 雪の ぼうし(snowcone)と 山の 頂の 雪(snowcap)。ふだんは かくす
    GEO_ALIAS.snowcone = 'wcone6'; GEO_ALIAS.snowcap = 'cap'; MAT.snowcone = flat('#f2f6fa');
    // Neutral aliases reuse existing geometry/material; raw nuts, flower centers and trees retain their palette.
    const MAT_ALIAS = { palmStem: 'trunk', treeStem: 'trunk', flowerCenter: 'nut', flowerStem: 'blade', winterBough: 'trunk', wtrunk: 'wbox', wnut: 'wbox', snowcap: 'snowcone', trunk2: 'trunk', crownSmall: 'crown', frond: 'kelp', wpanel: 'wbox', nut8: 'nut', gable: 'wroof', wcone4: 'wcone', wcone6: 'wcone', roof6: 'wroof', roof8: 'wroof', roof4: 'wroof', glowcone6: 'glowcone', glowcone4: 'glowcone' };
    const atmosphere = o.home ? null : createWorldAtmosphere(THREE, world, sc, keep, M.WORLD_GEOGRAPHY);
    const roofSnow = { value: 0 };
    if (atmosphere) {
      roofSnowMaterial(MAT.wroof, roofSnow);
      for (const shape of ['crown', 'blade', 'frond']) {
        // Fronds share the kelp material by default. Give rooted leaves their own shader.
        if (shape === 'frond') {
          MAT.frond = keep(MAT.kelp.clone());
          delete MAT_ALIAS.frond;
        }
        windMaterial(MAT[shape], atmosphere, shape);
      }
    }
    MAT_ALIAS.palmLeaf = atmosphere ? 'frond' : 'kelp';
    if(world.expeditionWetland)MAT.crown.vertexColors=true;
    const livingClock = {value:0};
    if(o.home) for(const shape of ['crown','cone','blade','kelp','petal']) if(MAT[shape]) installWind(MAT[shape],livingClock,shape==='crown'?4:2);
    const homeCars=[],homeWheels=[];
    if(o.home){GEO_ALIAS.homewindowwpanel='wpanel';GEO_ALIAS.homewindowwbox='box';MAT.homewindowwbox=MAT.homewindowwpanel=keep(new THREE.MeshLambertMaterial({color:'#b8d8e5',emissive:'#ffd796',emissiveIntensity:0}));MAT.homewindowwpanel.userData.homeNightLight=true;}
    const inst = {};   // shape → [{ x, y, z, sx, sy, sz, ry, tint, color }]
    const board = new Map();   // emoji → [{ x, z, w, h }]
    const occluders = [];   // かたい 物(カメラと player の あいだに 入ったら すかす)
    let cur = null;
    const FOL = Object.assign({}, FOLIAGE_DEFAULT, (prof0 && prof0.foliage) || {});   // 地域の 葉の palette(Art Direction v1)
    // 水・あわ・しぶき・ひらたい 石は すかさない(かたい 物では ない)
    const NO_FADE = new Set(['pool', 'shore', 'foam', 'mist', 'fall', 'wet', 'glowdisc', 'spark', 'decal']);
    let curOy = 0;
    const jungle3d = world.regionId === 'jungle';   // 2D: ジャングルの 木は 秋でも みどり
    const push = (shape, it) => {
      if(o.home&&cur?.part?.homeWindow&&['wpanel','wbox'].includes(shape))shape='homewindow'+shape;
      if (curOy) it.y = (it.y || 0) + curOy;   // Terrain v1: 物は 地形の 高さに すわる
      const l = inst[shape] || (inst[shape] = []);
      if(o.home&&cur?.ob.type==='wheel'&&['trunk','box'].includes(cur.part?.shape)){const arch=cur.ob.parts.find(p=>p.shape==='arch');homeWheels.push({shape,i:l.length,it:{...it},pivot:{x:cur.ob.x,y:curOy+(arch?.y||0),z:-cur.ob.z},angle:arch?.ang||0});}
      if(o.home&&cur?.part?.homeWind)homeWheels.push({shape,i:l.length,it:{...it},pivot:{x:it.x,y:it.y,z:it.z},angle:Math.PI/2});
      if(o.home && cur?.ob.type==='car')homeCars.push({shape,i:l.length,it:{...it},origin:cur.ob});
      if (cur && !NO_FADE.has(shape)) {
        cur.refs.push({ shape, i: l.length, it });
        // 見た目の 半径・高さ(すかしの 判定 用。v2 F1): parts の 中心の ずれ + 大きさ
        cur.vr = Math.max(cur.vr, Math.hypot(it.x - cur.ob.x, it.z + cur.ob.z) + Math.max(Math.abs(it.sx), Math.abs(it.sz)));
        cur.top = Math.max(cur.top, (it.y || 0) + Math.abs(it.sy));
      }
      l.push(it);
    };
    const climate = M.WORLD_GEOGRAPHY?.regions[world.regionId]?.climate;
    const hasDeciduousTrees = !o.home && ['temperate', 'cool-wet', 'alpine', 'subarctic', 'mild-coast'].includes(climate);
    // A tapered cylinder's local +Y axis runs from the start point to the branch tip.
    function woodSegment(x, y, z, vx, vy, vz, radius, tint) {
      if (!GEO.winterBough) GEO.winterBough = up(new THREE.CylinderGeometry(.44, 1, 1, 4, 1, true));
      push('winterBough', {
        x, y, z, sx: radius, sy: Math.hypot(vx, vy, vz), sz: radius,
        ry: Math.atan2(vz, -vx), rz: Math.atan2(Math.hypot(vx, vz), vy), tint
      });
    }
    let count = 0;
    for (const ob of objects) {
      if(world.expeditionWetland && (['grass','flower'].includes(ob.type)||['cover:grass','cover:flowers'].includes(ob.kind)))continue;
      if(world.hinterland && ob.pi!=null && world.props[ob.pi]?.hinterlandProp &&
          (world.props[ob.pi].hinterlandTree || ob.type==='house'))continue;
      // The private strand plants local dune flowers in these dry coral slots.
      if(world.harbour?.artStudy?.harborLife && ob.type==='coral' && ob.x-M.shoreX(world,ob.z)>40)continue;
      if(panorama && world.harbour?.artStudy?.harborLife && ob.type==='parasol')continue;
      if(panorama && world.harbour?.artStudy?.coastLiving && ob.type==='lm_lighthouse')continue;
      if(panorama && (['grass','flower'].includes(ob.type) || ['cover:grass','cover:flowers','cover:bushes'].includes(ob.kind))) continue;
      count++;
      // Geometry pass(HQ-2): かたい 物 + あたりの ない 高い 物(ヤシ・電柱・サボテン・鳥居 …・群生は のぞく)も すかしの 候補。
      // あたりの ない 物は parts を 見てから(高さ ≥ ACTOR_SIZE × 0.9 の ときだけ)候補に 入れる
      const solidOc = !!(ob.collision && ob.solid);
      cur = solidOc ? { ob, r: Math.max(ob.collision.hw, ob.collision.hd), vr: 0, top: 0, refs: [] } : (!ob.dressing ? { ob, c: { x: ob.x, z: ob.z }, r: 10, vr: 0, top: 0, refs: [], soft: true } : null);
      if (cur && solidOc) occluders.push(cur);
      const gr = objectGround(terr, ob);   // 接地(構造物は 物ごと、それ以外は 地面に つく parts ごと)。橋 / 飛び石は 水面 と 道の 高さ が 基準
      if(o.home&&ob.homeWheel){gr.base=ob.homeWheel.baseY;gr.part=null;}
      curOy = gr.base;
      // あたりの 箱の hw 軸(せかい (sin a, cos a))を ローカル x へ: three では θ = π/2 − a
      const t = hash01(ob.id), ry = Math.PI / 2 - (ob.rot || 0);
      const deciduous = hasDeciduousTrees && (ob.type === 'broadleaf' || ob.type === 'bigtree');
      const trunkHeight = deciduous ? Math.max(0, ...ob.parts.filter(p => p.shape === 'trunk' && !p.tilt)
        .map(p => (p.y || 0) + p.h)) : 0;
      const palm=ob.type==='palm', broadleaf=ob.type==='broadleaf';
      const crown=(palm || broadleaf) && ob.parts.find(part=>part.shape==='crown');
      if(world.expeditionWetland && broadleaf && ob.z>2140 && crown){
        // The flooded valley carries split-stem willows. Vary their lean,
        // irregular crown lobes and hanging foliage along the lake contour.
        const h=crown.y*(.95+.22*t),spread=h*(.29+.1*t);
        const limb=(x,y,z,vx,vy,vz,r)=>{
          push('treeStem',{x,y,z,sx:r,sz:r,sy:Math.hypot(vx,vy,vz),
            ry:Math.atan2(vz,-vx),rz:Math.atan2(Math.hypot(vx,vz),vy),tint:t,color:'#736453'});
        };
        const forkX=Math.cos(t*9)*h*.065,forkZ=Math.sin(t*9)*h*.065,forkY=h*.32;
        limb(ob.x,0,-ob.z,forkX,forkY,forkZ,h*.066);
        for(let j=0;j<5;j++){
          const phase=t*8+j*2.4,ex=spread*Math.cos(phase),ez=spread*Math.sin(phase);
          const ey=h*(.68+.17*Math.sin(j*9+t)),r=spread*(.88-.07*(j%3));
          limb(ob.x+forkX,forkY,-ob.z+forkZ,ex-forkX,ey-forkY,ez-forkZ,h*.036);
          push('crown',{x:ob.x+ex,y:ey,z:-ob.z+ez,sx:r,sz:r,sy:r*1.39,ry:phase,
            tint:t,color:shadeOf(FOL.crown,j%3),leafy:true,seasonalRadius:r,seasonalHeight:r*1.39});
        }
        if(cur?.soft && cur.refs.length)occluders.push(cur);
        continue;
      }
      if(crown) {
        const dx=crown.dx||0, dz=crown.dz||0, reach=Math.hypot(dx,dz);
        const radius=palm ? reach/2.4 : ob.parts[1].r;
        const height=palm ? crown.y-2 : Math.hypot(crown.y,reach);
        push(palm?'palmStem':'treeStem',{x:ob.x,y:0,z:-ob.z,sx:radius,sz:radius,sy:height,
          ry:palm?Math.atan2(dz,dx):Math.atan2(-dz,-dx),rz:palm?0:Math.atan2(reach,crown.y),
          tint:t,color:ob.parts[0].color});
      }
      for (const sourcePart of ob.parts) {
        if(panorama && palm)continue;
        if(crown && sourcePart.shape==='trunk' && (palm || sourcePart===ob.parts[0] ||
          sourcePart===ob.parts[1] || sourcePart===ob.parts[2])) continue;
        if(panorama && ob.type==='rockwall' && ['moss','mound'].includes(sourcePart.shape))continue;
        const limestone = panorama && ['cliff','mound','pebble'].includes(sourcePart.shape);
        let pt = limestone ? {...sourcePart,color:'#ddd0b5'} : sourcePart;
        if (coastalScale && (pt.shape === 'flower' || pt.shape === 'blade')) {
          // Keep ornamental foliage and the canopy at their own scale.
          if (pt.shape === 'flower' || ob.dressing || ob.type === 'grass') {
            const flower = pt.shape === 'flower';
            pt = {...pt, h: Math.min(pt.h * .72, M.ACTOR_SIZE * (flower ? .23 : .28)),
              r: Math.min(pt.r * .72, M.ACTOR_SIZE * (flower ? .085 : .10))};
          }
        }
        if (ob.field && pt.shape === 'wslab') continue;
        if(cur)cur.part=pt;
        const px = ob.x + (pt.dx || 0), pz = -(ob.z + (pt.dz || 0));
        if (gr.part) curOy = gr.part(pt);
        switch (pt.shape) {
          // Tree v4: 幹 / 枝の かたむき(tilt)。toward = 枝が むかう せかいの ずれ(dx, dz)
          case 'trunk': push(pt.neutralColor ? 'wtrunk' : pt.taper != null && pt.taper < 0.65 ? 'trunk2' : 'trunk', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: pt.toward ? Math.atan2(-pt.toward[1], -pt.toward[0]) : t * TAU, rz: pt.tilt || 0, tint: t, color: pt.color }); break;
          case 'gable': push('gable', { x: px, y: pt.y || 0, z: pz, sx: pt.rx, sy: pt.h, sz: pt.rz, ry: Math.PI / 2 - (pt.ang || 0), tint: t, color: pt.color }); break;
          case 'cone': push('cone', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t, color: pt.color || shadeOf(FOL.conifer, pt.shade) });
            push('snowcone', { x: px, y: pt.y + pt.h * 0.45, z: pz, sx: pt.r * 0.6, sy: pt.h * 0.6, sz: pt.r * 0.6, ry: t * TAU, tint: 0.5 }); break;   // 段の 上 半分の 雪(2D の 雪の 針葉樹: みどりの 段 + 白い ぼうし)
          case 'crown': {
            const seasonal = deciduous && !pt.color && trunkHeight > 0;
            if (seasonal) {
              // Grow the branch directly from the trunk to this leaf cluster. Crown centres
              // are authored independently, including the rotated crowns of landmark trees.
              const dx = px - ob.x, dz = pz + ob.z;
              const start = Math.min(trunkHeight * .78, pt.y * .76), dy = pt.y - start;
              const span = Math.hypot(dx, dz);
              const leader = span < pt.r * .3;
              const radius = leader ? Math.max(2, pt.r * .13) : Math.max(1.8, pt.r * .08);
              // Carry the terminal leader above the cut end of the source trunk.
              const rise = dy + pt.r * (leader ? .54 : .22);
              const lean = leader ? pt.r * .18 : 0;
              const vx = dx + Math.sin(t * TAU) * lean, vz = dz + Math.cos(t * TAU) * lean;
              woodSegment(ob.x, start, -ob.z, vx, rise, vz, radius, t);
              // A second tip grows from the same limb and lies within the summer crown.
              const fork = .67, side = t > .5 ? 1 : -1;
              const tx = span > 1 ? dz / span : Math.cos(t * TAU);
              const tz = span > 1 ? -dx / span : Math.sin(t * TAU);
              woodSegment(ob.x + vx * fork, start + rise * fork, -ob.z + vz * fork,
                vx * .25 + tx * pt.r * .50 * side, rise * .26 + pt.r * .19,
                vz * .25 + tz * pt.r * .50 * side, radius * .52, t);
            }
            push(pt.small ? 'crownSmall' : ob.type === 'bigtree' ? 'crownBig' : 'crown', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r * pt.sy, sz: pt.r, ry: t * TAU + (pt.spin || 0), tint: t, color: pt.color || shadeOf(FOL.crown, pt.shade), seasonalRadius: seasonal ? pt.r : 0, seasonalHeight: pt.r * pt.sy, leafy: !pt.color && !jungle3d && (ob.type === 'broadleaf' || ob.type === 'bigtree') });
            break;
          }
          case 'cap': push('cap', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r * pt.sy, sz: pt.r, ry: 0, tint: t }); break;
          case 'rock': push('rock', { x: px, y: 0, z: pz, sx: pt.rx, sy: pt.h, sz: pt.rz, ry: ry + t, tint: t }); break;
          case 'log': {
            const yaw=pt.ang!=null?Math.PI/2-pt.ang:ry;
            if(world.harbour?.artStudy?.coastLiving && ob.type==='log'){
              const dx=Math.cos(yaw)*pt.len*.41,dz=Math.sin(yaw)*pt.len*.41;
              const a=terr.surfaceY(px-dx,-pz-dz),b=terr.surfaceY(px+dx,-pz+dz);
              const contact=Math.min((a+b)*.5,terr.surfaceY(px,-pz));
              push('strandDrift',{x:px,y:contact-curOy-pt.r*.05,z:pz,sx:pt.len,sy:pt.r,sz:pt.r,
                ry:yaw,rz:Math.atan2(b-a,.82*pt.len),tint:t});
            }else push('log',{x:px,y:pt.y||0,z:pz,sx:pt.len,sy:pt.r,sz:pt.r,ry:yaw,tint:t,color:pt.color});
            break;
          }
          case 'stump': push('stump', { x: px, y: 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t }); break;
          case 'pool': {
            const rx = pt.rx || pt.r, rz = pt.rz || pt.r, pr = pt.ang != null ? Math.PI / 2 - pt.ang : 0, py = pt.y || 0;
            if (!pt.bare) push('shore', { x: px, y: py, z: pz, sx: rx * 1.07 + 10, sy: 1, sz: rz * 1.07 + 10, ry: pr, tint: 0.5 });
            push('pool', { x: px, y: py, z: pz, sx: rx, sy: 1, sz: rz, ry: pr, tint: 0.5 }); break;
          }
          case 'deep': push('shore', { x: px, y: 0.4, z: pz, sx: pt.rx, sy: 1, sz: pt.rz, ry: Math.PI / 2 - pt.ang, tint: 0.5 }); break;   // たきつぼの 下の くらい まる(水を とおして ふかく 見える)
          case 'wet': push('wet', { x: px, y: 0, z: pz, sx: pt.rx, sy: 1, sz: pt.rz, ry: Math.PI / 2 - pt.ang, tint: 0.5 }); break;
          case 'plank': push('plank', { x: px, y: pt.y || 0, z: pz, sx: pt.len, sy: 8, sz: pt.w, ry: pt.ang != null ? Math.PI / 2 - pt.ang : ry, tint: t }); break;
          // 面の むき f(せかい)→ three の y 回転 θ = atan2(fx, −fz)
          case 'fall': push('fall', { x: px, y: 0, z: pz, sx: pt.w, sy: pt.h, sz: 1, ry: pt.fx != null ? Math.atan2(pt.fx, -pt.fz) : 0, tint: 0.5 }); break;
          case 'cliff': {
            const mineral=!!world.hinterland && ob.kind==='seacliff';
            const variant=Math.abs(Math.floor(ob.x/87)+Math.floor(ob.z/71))%2;
            push(mineral?'shoreCrag'+variant:'cliff',{x:px,y:pt.y||0,z:pz,sx:pt.rx,sy:pt.h,sz:pt.rz,
              ry:pt.ang!=null?Math.PI/2-pt.ang:0,tint:t,color:mineral?null:pt.color});
            break;
          }
          case 'moss': if(world.hinterland && ob.kind==='seacliff')break; push('moss', { x: px, y: pt.y, z: pz, sx: pt.rx, sy: pt.h, sz: pt.rz, ry: Math.PI / 2 - pt.ang, tint: t, color: pt.color }); break;   // こけの もりあがり(半分 うまる)
          case 'foam': push('foam', { x: px, y: 0, z: pz, sx: pt.rx, sy: 1, sz: pt.rz, ry: Math.PI / 2 - pt.ang, tint: 0.5 }); break;
          case 'mist': push('mist', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r * pt.sy, sz: pt.r * 0.6, ry: Math.atan2(pt.fx, -pt.fz), tint: 0.5 }); break;
          case 'stone': push('rock', { x: px, y: pt.y || 0, z: pz, sx: pt.rx, sy: pt.h, sz: pt.rz, ry: t * TAU, tint: t }); break;
          case 'stem': push('stem', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t }); break;
          case 'glowcap': push('glowcap', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r * pt.sy, sz: pt.r, ry: t * TAU, tint: 0.5 }); break;
          case 'glowdisc': push('glowdisc', { x: px, y: 0, z: pz, sx: pt.r, sy: 1, sz: pt.r, ry: 0, tint: 0.5, color: pt.color }); break;
          case 'blade': push('blade', { x: px, y: 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t, color: pt.color }); break;
          case 'leaf': push('leaf', { x: px, y: 0, z: pz, sx: pt.w * 0.5, sy: 1, sz: pt.w * 0.3, ry: t * TAU, tint: t }); break;
          // VQ: elevated pieces (statue heads / nest eggs) must retain their part height and color.
          case 'nut': push(ob.type === 'statue' && pt.stoneFace ? 'statueHead' : pt.color ? 'wnut' : 'nut', { x: px, y: (pt.y || 0) + pt.r * 0.5, z: pz, sx: pt.r, sy: pt.r * 0.8, sz: pt.r, ry: t * TAU, tint: t, color: pt.color }); break;
          case 'spark': push('spark', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r, sz: pt.r, ry: t * TAU, tint: 0.5, color: pt.color }); break;
          case 'flower': push('flowerStem', { x: px, y: pt.y || 0, z: pz, sx: 3, sy: pt.h, sz: 3, ry: 0, tint: t, color: '#5fae4c' }); push('petal', { x: px, y: (pt.y || 0) + pt.h, z: pz, sx: pt.r, sy: 1, sz: pt.r, ry: t * TAU, tint: 0.5, color: pt.color }); push('flowerCenter', { x: px, y: (pt.y || 0) + pt.h + 1.5, z: pz, sx: pt.r * 0.28, sy: pt.r * 0.2, sz: pt.r * 0.28, ry: 0, tint: 0.5, color: '#ffe066' }); break;   // 花の まんなか: 8 三角形(20 → 8)
          case 'petal': push('petal', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: 1, sz: pt.r, ry: t * TAU, tint: 0.5, color: pt.color }); break;
          case 'post': push('post', { x: px, y: 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t }); break;
          case 'board': push(pt.glow ? 'glowboard' : 'board', { x: px, y: pt.y, z: pz, sx: pt.w, sy: pt.h, sz: 1, ry: pt.rotor || (o.home && pt.homeWind) ? 0 : pt.spin != null ? pt.spin : Math.PI - pt.ang, tint: t, color: pt.color, rz: pt.spin != null ? pt.spin : 0 }); break;   // いたは 道の むきを 向く
          case 'slab': push('slab', { x: px, y: pt.y || 0, z: pz, sx: pt.len, sy: 10, sz: pt.w, ry: Math.PI / 2 - pt.ang, tint: t }); break;
          case 'rail': { const sdx = Math.cos(pt.ang) * pt.side, sdz = -Math.sin(pt.ang) * pt.side; push('rail', { x: px + sdx, y: pt.y, z: pz - sdz, sx: pt.len, sy: pt.r, sz: pt.r, ry: Math.PI / 2 - pt.ang, tint: t, color: pt.color }); break; }
          case 'pebble': push('pebble', { x: px, y: 0, z: pz, sx: pt.r, sy: pt.r * 0.7, sz: pt.r * 0.85, ry: t * TAU, tint: t }); break;
          case 'mound': {
            const shoreRock=world.hinterland && (ob.kind==='bigrock'||ob.kind==='searock') &&
              !world.props[ob.pi]?.hinterlandProp;
            const variant=Math.abs(Math.floor(ob.x/47)+Math.floor(ob.z/61))%2;
            push(shoreRock?'strandBoulder'+variant:'mound',{x:px,y:0,z:pz,sx:pt.r,sy:pt.h,sz:pt.r,
              ry:t*TAU,tint:t,color:shoreRock?null:pt.color});
            break;
          }
          case 'box': push(pt.rz <= 2.6 && !pt.solidBox ? 'wpanel' : 'wbox', { x: px, y: pt.y || 0, z: pz, sx: pt.rx, sy: pt.h, sz: pt.rz, ry: Math.PI / 2 - (pt.ang || 0), tint: t, color: pt.color }); break;
          case 'roof': push(pt.seg === 6 ? 'roof6' : pt.seg === 8 ? 'roof8' : 'roof4', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: Math.PI / 4 - (pt.ang || 0), tint: t, color: pt.color }); break;
          case 'dome': push(pt.snow ? 'snowcap' : 'wdome', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.r * (pt.sy || 1), sz: pt.r, ry: t * TAU, tint: t, color: pt.color }); break;
          // lean: その 向き(せかいの 角度 a)へ たおす(ヤシの は)。three の y 回転 θ は cosθ = −sin a・sinθ = −cos a、傾きは z 回転
          case 'wblade': push('wblade', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: pt.lean != null ? Math.atan2(-Math.cos(pt.lean), -Math.sin(pt.lean)) : t * TAU, rz: pt.lean != null ? (pt.tilt || 0.95) : 0, tint: t, color: pt.color }); break;
          case 'kelp': push('kelp', { x: px, y: pt.y || 0, z: pz, sx: pt.w, sy: pt.h, sz: 1, ry: pt.spin != null ? pt.spin : t * TAU, rz: 0, tint: t, color: pt.color }); break;
          // frond: 根もと (px, pz) から せかいの 向き dir へ len だけ のびる は。y 回転 θ: x 軸を (sin dir, cos dir) へ → θ = atan2(-cos dir, sin dir)... three の z は −z なので θ = dir − π/2 を x 軸基準に
          case 'frond': push(!o.home && ob.type === 'palm' && o.tier !== 2 ? 'palmLeaf' : 'frond', { x: px, y: pt.y || 0, z: pz, ...frondPose(pt), tint: t, color: pt.color }); break;
          case 'wcone': push(pt.glow ? 'glowcone' : pt.seg === 4 ? 'wcone4' : pt.seg === 6 ? 'wcone6' : 'wcone', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: t * TAU, tint: t, color: pt.color }); break;
          case 'wpost': push('wpost', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h + (ob.type === 'pier' ? gr.base - curOy : 0), sz: pt.r, ry: 0, tint: t, color: pt.color }); break;
          case 'wstem': push('wstem', { x: px, y: pt.y || 0, z: pz, sx: pt.r, sy: pt.h, sz: pt.r, ry: 0, tint: t, color: pt.color }); break;
          case 'wslab': push('wslab', { x: px, y: pt.y || 0, z: pz, sx: pt.len, sy: pt.h || 8, sz: pt.w, ry: Math.PI / 2 - (pt.ang || 0), tint: t, color: pt.color }); break;
          case 'arch': push('wring', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r, sz: pt.r, ry: Math.PI / 2 - (pt.ang || 0), rx: 0, tint: t, color: pt.color }); break;   // Bridge v4: 石の はしの アーチ(たての わ。下 半分は 川底の 下)
          case 'ring': push('wring', { x: px, y: pt.y, z: pz, sx: pt.r, sy: pt.r, sz: pt.r, ry: Math.PI / 2 - (pt.ang || 0), tint: t, color: pt.color, rx: Math.PI / 2 }); break;
          case 'decal': push('decal', { x: px, y: 0, z: pz, sx: pt.r, sy: 1, sz: pt.r, ry: t * TAU, tint: 0.5, color: pt.color }); break;
          case 'billboard': {
            // 地面に おちて いる もの(はっぱ・どんぐり・め)は 地面に ねかせる。草花・きのこ・かんばんは 立てる
            const flatKey = LITTER.has(ob.emoji) ? 'flat:' + ob.emoji : ob.emoji;
            const list = board.get(flatKey) || []; list.push({ x: px, y: curOy, z: pz, w: pt.w, h: pt.h, ry: t * TAU }); board.set(flatKey, list); break;
          }
          default: break;
        }
      }
      if (cur && cur.soft && cur.top >= M.ACTOR_SIZE * 0.9 && cur.refs.length) occluders.push(cur);
    }
    cur = null; curOy = 0;
    const prof = (M.REGION3D && M.REGION3D[world.regionId]) || {};
    if (prof.stars) for (let i = 0; i < 90; i++) push('spark', { x: lo - 1500 + hash01('sx' + i) * (hi - lo + 3000), y: 900 + hash01('sy' + i) * 1600, z: -(hash01('sz' + i) * (world.len + 2000) - 1000), sx: 6 + hash01('sr' + i) * 10, sy: 6 + hash01('sr' + i) * 10, sz: 6 + hash01('sr' + i) * 10, ry: 0, tint: 0.5, color: i % 4 ? '#fff6c8' : '#bfe3ff' });
    // ---- Water v2(F10): 川 = 1 本の 帯(岸つき)、海 / 湖 = 岸 → ぬれた 砂 → 浅瀬 → 沖 → 水平線 まで 1 まいの 面、しんかいの 谷 = くらい 帯、
    //      池 / 湖(water の spot)= でこぼこの 閉じた かたち(中心 ふかく・ふち あさく)を まとめて 1 まい。川や 海に かくれる 池は おかない
    const WC = Object.assign({}, WATER_DEFAULT, prof.water || {});
    if(world.expeditionWetland)Object.assign(WC,{deep:'#3a716b',shallow:'#a0b8a4',bank:'#8a825d'});
    const deepC = rgbOf(WC.deep), shallowC = rgbOf(WC.shallow), bankC = WC.bank ? rgbOf(WC.bank) : rgbOf(new THREE.Color(world.ground[1]).multiplyScalar(0.62));
    const waterAnim = [];
    const stripMesh = (data, mat, name) => {
      const g = keep(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3)); g.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
      if (data.uvs) g.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
      g.setIndex(data.index); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.name = name;m.userData.softwareSurface=name==='water:bank'||name==='water:creekbed'?-2:name.startsWith('water:')?-1:0; m.frustumCulled = false; sc.add(m); return m;
    };
    const waveTex = keep(waveTexture()); waveTex.repeat.set(3, 1);
    // 帯の 向き(折れ線の 進む 向き・岸の side)で 面の 表裏が かわる ので、水の material は 両面(DoubleSide)
    const waterMat = keep(new THREE.MeshPhongMaterial({ vertexColors: true, map: waveTex, transparent: true, opacity: o.home && world.regionId==='river_lake' ? 0.58 : 0.94, shininess: 60, specular: '#cfe6ff', depthWrite: false, side: THREE.DoubleSide }));
    const bankMat = keep(groundedMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    const foamMat = keep(new THREE.MeshBasicMaterial({ color: WC.foam, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    const water = { kind: null, meshes: [] };
    const T = world.terrain;
    // Creek / River v3(Geometry pass・HQ-6 / HQ-7): 小川 / 川 = 谷の 断面(岸の 上 → 土 → 砂利 → 川底)+ 水面(中心 ふかく・ふち あさく・ながれの すじ)。
    // 水面は 地面より ひくい(小川 −9・川 −11)。池の 円盤を ならべない(小川の とちゅうの 水の spot は 小川の よどみ)
    if (terr && terr.streams.length) {
      const grassC = rgbOf(new THREE.Color(world.ground[0]).multiplyScalar(0.96)), soilCol = new THREE.Color(WC.bank || '#8a7458');
      const lipC = rgbOf(new THREE.Color(world.ground[0]).lerp(soilCol, 0.45)), soilC = rgbOf(soilCol.clone().multiplyScalar(0.92)), gravelC = rgbOf('#b4a78c'), bedC = rgbOf('#6a5d4c');
      const streamTex = keep(waveTexture()); streamTex.repeat.set(1.5, 1);
      const streamMat = keep(new THREE.MeshPhongMaterial({ vertexColors: true, map: streamTex, transparent: true, opacity: world.expeditionWetland || world.hinterland ? .65 : .86, shininess: 60, specular: '#cfe6ff', depthWrite: false, side: THREE.DoubleSide }));
      if(world.expeditionWetland || world.hinterland){
        // Steep lines of sight reveal the bed. At grazing angles the lake
        // reflects the current atmospheric colour, broken up by capillary waves.
        streamMat.onBeforeCompile=shader=>{
          shader.uniforms.lakeClock={value:0};shader.uniforms.lakeWind={value:.5};shader.uniforms.lakeOriginZ={value:world.hinterland?.dz||0};
          streamMat.userData.lakeClock=shader.uniforms.lakeClock;
          streamMat.userData.lakeWind=shader.uniforms.lakeWind;
          shader.vertexShader='varying vec3 lakePoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
            '#include <worldpos_vertex>\n lakePoint=(modelMatrix*vec4(transformed,1.)).xyz;');
          shader.fragmentShader='varying vec3 lakePoint; uniform float lakeClock; uniform float lakeWind; uniform float lakeOriginZ;\n'+shader.fragmentShader
            .replace('#include <map_fragment>',`
              #ifdef USE_MAP
                float lakeUV=smoothstep(2120.,2490.,-lakePoint.z-lakeOriginZ)*(1.-smoothstep(3530.,3820.,-lakePoint.z-lakeOriginZ));
                vec2 uv=lakePoint.xz*vec2(.004,.0058)+lakeClock*vec2(.004,.008);
                diffuseColor.rgb*=mix(texture2D(map,vMapUv).rgb,texture2D(map,uv).rgb,lakeUV);
              #endif`).replace('#include <opaque_fragment>',`
            float lakeBlend=smoothstep(2120.,2490.,-lakePoint.z-lakeOriginZ)*(1.-smoothstep(3530.,3820.,-lakePoint.z-lakeOriginZ));
            vec3 eye=normalize(cameraPosition-lakePoint);
            float waveA=sin(dot(lakePoint.xz,vec2(.059,.081))+lakeClock*1.85);
            float waveB=sin(dot(lakePoint.xz,vec2(-.047,.065))-lakeClock*1.16);
            vec3 n=normalize(vec3(waveA*(.016+.018*lakeWind),1.,waveB*(.012+.015*lakeWind)));
            float reflected=pow(1.-clamp(dot(n,eye),0.,1.),3.);
            #ifdef USE_FOG
              vec3 lakeSky=mix(fogColor,vec3(.30,.53,.62),.12);
              outgoingLight=mix(outgoingLight,lakeSky,lakeBlend*(.12+.42*reflected));
            #endif
            outgoingLight+=lakeBlend*vec3(.085,.094,.095)*pow(max(0.,waveA*waveB),9.)*reflected;
            diffuseColor.a+=lakeBlend*.18;
            #include <opaque_fragment>`);
        };
      }
      for (const st of terr.streams) {
        const river = st.kind === 'river', k = river ? 1.35 : st.kind === 'ditch' ? 0.55 : 1, wy = STREAM_WATER_Y[river ? 'river' : st.kind === 'ditch' ? 'ditch' : 'creek'];
        const L = (sgn, a, b, y, c) => ({ s: sgn, a, b, y, c });
        const bed = [L(-1, 1, 75, 'g', grassC), L(-1, 1, 35, 0.6, lipC), L(-1, 1, 8, -6 * k, soilC), L(-1, 0.6, 0, -13 * k, gravelC), L(1, 0, 0, -17 * k, bedC), L(1, 0.6, 0, -13 * k, gravelC), L(1, 1, 8, -6 * k, soilC), L(1, 1, 35, 0.6, lipC), L(1, 1, 75, 'g', grassC)];
        // VQ: only the dry outer bank changes contour. Water width, bed and crossing data stay canonical.
        if (st.kind !== 'ditch') for (const ln of bed) if (ln.b >= 35) {
          ln.edgeVariation = ln.b >= 75 ? 14 : 7;
          // Break the continuous green ribbon with exposed dry soil and gravel.
          // Keep the outer edge grass-led and the waterline/cross-section intact.
          ln.patch = ln.c.map((v, i) => v + ((ln.b >= 75 ? soilC[i] : gravelC[i]) - v) * (ln.b >= 75 ? 0.28 : 0.5));
        }
        if(!world.expeditionWetland && !world.hinterland)water.meshes.push(stripMesh(streamStripData(st.pts, bed, terr.sample), bankMat, river ? 'water:bank' : 'water:creekbed'));
        const brookShallow=world.hinterland?rgbOf('#a0b8a4'):shallowC,brookDeep=world.hinterland?rgbOf('#3a716b'):deepC;
        const wl = [L(-1, 0.88, 0, wy, brookShallow), L(-1, 0.4, 0, wy, brookDeep), L(1, 0.4, 0, wy, brookDeep), L(1, 0.88, 0, wy, brookShallow)];
        water.meshes.push(stripMesh(streamStripData(st.pts, wl), river ? waterMat : streamMat, river ? 'water:river' : 'water:creek'));
        if (river) water.kind = 'river'; else if (!water.kind) water.kind = 'creek';
      }
      waterAnim.push({ map: streamTex, dx: 0, dy: 0.16 });
      if(world.expeditionWetland || world.hinterland)water.lakeSurface=streamMat;
      if (water.kind === 'river') waterAnim.push({ map: waveTex, dx: 0, dy: 0.12 });
    }
    if (T && (T.kind === 'chasm' || (T.kind === 'river' && !terr)) && T.pts && T.pts.length >= 2) {
      const half = T.half || 200, chasm = T.kind === 'chasm', rc = chasm ? { pts: T.pts, k: null } : riverCurve(T.pts), fr = polylineFrames(rc.pts, rc.k), vary = !chasm;   // AD v1: 川は なめらかに 曲がり・はばが ゆれる(谷は そのまま)
      const dark = chasm ? rgbOf('#07182b') : deepC, mid = chasm ? rgbOf('#0e2a45') : shallowC, bk = chasm ? rgbOf(new THREE.Color(world.ground[1]).multiplyScalar(0.7)) : bankC;
      water.kind = T.kind;
      water.meshes.push(stripMesh(stripGeometryData(fr, [{ o: -half - 48, y: 1.2, c: bk }, { o: -half + 2, y: 1.2, c: bk }, { o: half - 2, y: 1.2, c: bk }, { o: half + 48, y: 1.2, c: bk }], { vary }), bankMat, 'water:bank'));
      water.meshes.push(stripMesh(stripGeometryData(fr, [{ o: -half, y: chasm ? 0.9 : 2.4, c: mid }, { o: -half * 0.45, y: chasm ? 0.9 : 2.4, c: dark }, { o: half * 0.45, y: chasm ? 0.9 : 2.4, c: dark }, { o: half, y: chasm ? 0.9 : 2.4, c: mid }], { vary }), chasm ? keep(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide })) : waterMat, 'water:' + T.kind));
      if (!chasm) waterAnim.push({ map: waveTex, dx: 0, dy: 0.12 });
    } else if (T && T.kind === 'coast' && T.pts && T.pts.length >= 2) {
      const side = T.side || -1, pts = T.pts.slice();
      pts.unshift([pts[0][0], pts[0][1] - camera.far * 2]); pts.push([pts[pts.length - 1][0], pts[pts.length - 1][1] + camera.far * 2]);
      const islandBeach = world.regionId === 'jungle' && !!world.harbour;
      const fr = polylineFrames(pts), along = [side, 0];
      const wet = islandBeach ? rgbOf('#ac986c') : rgbOf(new THREE.Color(world.ground[1]).multiplyScalar(0.78));
      const offshore = islandBeach ? rgbOf('#24688c') : deepC, nearshore = islandBeach ? rgbOf('#88d1be') : shallowC;
      const midC = offshore.map((c,i) => (c+nearshore[i])/2);
      water.kind = prof.lake ? 'lake' : 'sea';
      if (islandBeach) {
        // Taper the island beach into its forest floor; all vertices follow the inland terrain.
        const beachFrames = polylineFrames(pts.filter(p => p[1] >= -600 && p[1] <= 1900));
        const beach = stripGeometryData(beachFrames, [
          {o:-252,y:0,c:rgbOf(world.ground[0])},{o:-168,y:0,c:rgbOf('#9b9f68')},
          {o:-102,y:0,c:rgbOf('#ddca96')},{o:2,y:0,c:rgbOf('#b0a27a')}
        ],{along});
        for(let i=0;i<beach.positions.length;i+=3)
          beach.positions[i+1]=(terr?.sample(beach.positions[i],-beach.positions[i+2]) || 0)+1.8;
        water.meshes.push(stripMesh(beach,bankMat,'island:beach'));
      }
      const surfMat = atmosphere && !prof.lake ? keep(waterMat.clone()) : waterMat;
      if (surfMat !== waterMat) {
        shoreMaterial(surfMat, atmosphere, side, false);
        shoreMaterial(foamMat, atmosphere, side, true);
      }
      water.meshes.push(stripMesh(stripGeometryData(fr, [{ o: -90, y: 1.0, c: wet }, { o: 4, y: 1.0, c: wet }], { along }), bankMat, 'water:wetsand'));
      const continuation=world.hinterland && world.harbour?.artStudy?.coastLiving && continuousSeaRows(world,M,camera.far);
      const waveFrames=continuation?polylineFrames(continuation.rows):fr;
      const coastSea=stripMesh(stripGeometryData(waveFrames, [{ o: 0, y: 2.2, c: nearshore }, { o: 150, y: 2.2, c: nearshore }, { o: 520, y: 2.2, c: midC }, { o: 1400, y: 2.2, c: offshore }, { o: 9000, y: 2.2, c: offshore }, { o: camera.far * 2, y: 2.2, c: offshore }], { along }), surfMat, 'water:' + water.kind);
      if(continuation)coastSea.userData.followShore=z=>continuation.follow(coastSea.geometry,z);
      water.meshes.push(coastSea);
      water.meshes.push(stripMesh(stripGeometryData(fr, [{ o: -4, y: 3.0, c: [1, 1, 1] }, { o: 22, y: 3.0, c: [1, 1, 1] }], { along }), foamMat, 'water:foam'));
      waterAnim.push({ map: waveTex, dx: -side * 0.04, dy: 0 }, { foam: foamMat });
    }
    // 池 / 湖(water の spot)。川や 海に かくれる ものは おかない。r >= 280 は 湖(大きく・でこぼこ 大きめ・ふちに 浅瀬)
    const discs = [], rims = [], shoreXAt = (w, z) => M.shoreX(w, z);
    for (const q of ponds) {
      if (pondCovered(world, q, shoreXAt)) continue;
      const lake = q.r >= 280, seed = world.regionId + ':' + q.id, rot = hash01(seed) * TAU, amp = lake ? 0.16 : 0.11;
      // Terrain v1: 池は 浅い くぼ地(地形が −14 まで さがる)の 中の しずかな 水面(−4)。ふちの 土(rim)は 水面の 下。岸の 線は 地形 と 水面の 交わり
      rims.push({ x: q.x, z: q.z, y: terr ? -6 : 1.8, rx: q.r * 1.0 + 12, rz: q.r * 0.86 + 12, rot, amp, seed, deep: bankC, edge: bankC });
      discs.push({ x: q.x, z: q.z, y: terr ? (lake ? -3.6 : -4) : lake ? 2.7 : 2.4, rx: q.r * 0.95, rz: q.r * 0.8, rot, amp, seed, deep: deepC, edge: shallowC });   // 湖は 川の 帯(2.4)より 上
    }
    if (discs.length) {
      const rm = discFanData(rims, 28), dm = discFanData(discs, 28);
      water.meshes.push(stripMesh({ positions: rm.positions, colors: rm.colors, index: rm.index }, bankMat, 'water:rim'));
      water.meshes.push(stripMesh({ positions: dm.positions, colors: dm.colors, index: dm.index }, keep(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.92, shininess: 70, specular: '#d8ecff', depthWrite: false, side: THREE.DoubleSide })), 'water:pond'));
      water.ponds = discs.length;
    }
    const roomRoofs = [];
    // Keep the ordinary stock in view during the private art import. Its two
    // shared batches only retire when the detailed goods have really mounted.
    const roomStandIns=world.regionId==='sea' && world.harbour?.artStudy?.harborLife && renderer.isWebGLRenderer?
      new THREE.Group():null;
    let ferry=null;
    if (!o.home && world.harbour) {
      const { dock, berth, facilities } = world.harbour;
      const beam = (x, y, z, width, height, depth, color, tilt = 0) =>
        push('wbox', { x, y, z: -z, sx: width/2, sy: height, sz: depth/2, ry: 0, rz: tilt, color, tint: .5 });
      // Deck, ramp and boarding use the same surface, including the water-side edge.
      for (const dock of world.harbour.piers ?? [world.harbour.dock]) {
        const span = dock.ramp - dock.end, count = Math.ceil(span/18);
        for (let i=0; i<count; i++) {
          const x = dock.end + (i+.5)*span/count;
          beam(x,dock.height-5,dock.z,span/count-.5,5,2*dock.halfWidth,i%3 ? '#ae865c' : '#b89369');
        }
        const run = dock.land-dock.ramp, slope = -Math.atan2(dock.height,run);
        beam(dock.ramp+run/2, dock.height/2-4,dock.z,Math.hypot(run,dock.height),4,2*dock.halfWidth,'#ae865c',slope);
        const spans=Math.ceil(span/118);
        for(let i=0;i<=spans;i++) {
          const x=dock.end+8+i*(span-16)/spans;
          beam(x,dock.height-11,dock.z,12,6,2*dock.halfWidth,'#79583d');
          for(const side of [-1,1]) beam(x,-84,dock.z+side*(dock.halfWidth-5),9,dock.height+79,9,'#564836');
        }
      }
      ferry=passengerFerry(sc,keep,M.ACTOR_SIZE,M.FERRY_BROW_ALONG);
      if(/[?&]harborLife=1(?:&|$)/.test(globalThis.location?.search||'')){
        const root=ferry.root;
        if(islandArt){
          import('./art/coast/island-fringe.mjs').then(({installIslandFringe})=>{
            if(root.userData.retired)return;
            ferry.islandFringe=installIslandFringe(THREE,sc,world,terr,objects,keep,roomRoofs,{
              blades:meshes.wblade,marks:tuft,
              pack(source){
                source.name='wblade';
                const batch=visibleRockBatch(source,keep,18);
                sc.remove(source);sc.add(batch.mesh);rockBatches.push(batch);
              }
            });
          }).catch(err=>console.warn('Island waterfront',err));
        }
        const fitBoat=()=>{
          if(!root.parent || root.userData.retired)return;
          ferry.pennant=packetArt(THREE,root,keep);
          if(renderer.isWebGLRenderer && flags.get('coastArt')==='B' && flags.get('seaScenery')==='1')
            ferry.updatePassage=passageArt(THREE,sc,keep);
        };
        if(packetArt && passageArt)fitBoat();
        else {
          ferryModules??=Promise.all([import('./art/coast/packet-boat.mjs'),import('./art/coast/offshore-passage.mjs')]);
          ferryModules.then(([packet,passage])=>{
            packetArt=packet.outfitPacketBoat;passageArt=passage.openSeaPassage;
            passageChart=passage.voyageNavigation(flags.get('coastHinterland')==='1' && flags.get('coastOuterPort')==='1');
            fitBoat();
          }).catch(err=>{ferryModules=null;console.warn('Packet boat fittings',err);});
        }
      }
      ferry.root.position.set(berth.x,2.2,-berth.z);
      ferry.root.rotation.y=Math.PI/2; ferry.wake.visible=false;
      const decoratedHarbor=world.regionId==='sea' && world.harbour.artStudy?.harborLife && flags.get('coastLiving')==='1';
      const signCache = new Map();
      function putSign(text,x,y,z,width=65) {
        let material=signCache.get(text);
        const height=width*.32;
        if(!material) {
          const canvas=doc.createElement('canvas');canvas.width=512;canvas.height=160;
          const g=canvas.getContext('2d');
          g.fillStyle='#245352';g.fillRect(0,0,512,160);
          g.strokeStyle='#e7cb97';g.lineWidth=5;g.strokeRect(12,12,488,136);
          g.fillStyle='#fff5dc';g.font='bold 57px sans-serif';g.textAlign='center';g.textBaseline='middle';
          g.fillText(text,256,82,435);
          for(const u of [20,492]) for(const v of [20,140]) {g.beginPath();g.arc(u,v,4,0,TAU);g.fill();}
          if(decoratedHarbor)paintHarborSign(canvas,text);
          const map=keep(new THREE.CanvasTexture(canvas));map.colorSpace=THREE.SRGBColorSpace;
          material=keep(new THREE.MeshLambertMaterial({map}));signCache.set(text,material);
        }
        const thickness=5;
        beam(x,y-height/2,z,width+4,height,thickness,'#8f6947');
        if(decoratedHarbor && /市場|食堂|の家/.test(text)){
          const hanging=/市場|食堂/.test(text),bar=y+height*.5;
          for(const sd of [-1,1]){
            beam(x+sd*width*.32,bar,z,3,hanging?11:4,3,hanging?'#6d6d55':'#906f4a');
            if(hanging)beam(x+sd*width*.32-1,bar+9,z+4,5,3,14,'#846646');
          }
        }
        if(decoratedHarbor && /食堂/.test(text)){
          // A short split noren hangs beneath the eave, above the window.
          beam(x,y-height/2-2,z,width+15,3,4,'#946a49');
          for(let i=-1;i<=1;i++){
            const panelX=x+i*width*.31,drop=i===0?13:16;
            beam(panelX,y-height/2-drop-1,z,width*.30,drop,2.6,'#a35d48');
            beam(panelX,y-height/2-drop+1,z-1.5,width*.26,1.6,1,'#ead6ac');
          }
        }
        const plate=keep(new THREE.PlaneGeometry(width,height));
        for(const side of [-1,1]) {
          const face=new THREE.Mesh(plate,material);
          face.position.set(x,y,-z+side*(thickness/2+.6));face.rotation.y=side===1?0:Math.PI;
          sc.add(face);
        }
      }
      const waitingBoxes=[],waitingFish=[];
      const stockBox=(x,y,z,w,h,d,color)=>{
        if(roomStandIns)waitingBoxes.push({x,y:y+h*.5,z:-z,w,h,d,color});
        else beam(x,y,z,w,h,d,color);
      };
      for (const f of facilities) {
        // A room is occupied space. Its walls, floor and stock remain opaque.
        const front=f.z-f.depth/2, rear=front+f.depth, eave=f.eaveHeight;
        const wood='#946a4e', cream='#e4d2ad', trim='#634c40';
        const coastRoom=world.regionId==='sea' && world.harbour.artStudy?.harborLife;
        for (const wall of f.walls){
          if(world.harbour.artStudy?.harborLife && f.use==='fish' && wall===f.walls[2]){
            beam(wall.x,0,wall.z,wall.width,68,wall.depth,cream);
            beam(wall.x,157,wall.z,wall.width,eave-157,wall.depth,cream);
            beam(wall.x,68,wall.z,8,89,wall.depth,wood);
          }else if(coastRoom && (wall===f.walls[3]||wall===f.walls[4])){
            // Open sash with a solid waist-high wall and lintel. The same wall
            // continues to stop the animal, and daylight can enter its opening.
            const opening=f.depth*.39,end=(wall.depth-opening)/2;
            beam(wall.x,0,wall.z,wall.width,83,wall.depth,cream);
            beam(wall.x,148,wall.z,wall.width,eave-148,wall.depth,cream);
            for(const side of [-1,1])beam(wall.x,83,wall.z+side*(opening+end)/2,wall.width,65,end,cream);
          }else beam(wall.x,0,wall.z,wall.width,eave,wall.depth,cream);
        }
        // Open portal with a lintel. The sill stays flush with the lane.
        beam(f.doorX,161,front,f.opening,eave-161,9,cream);
        for(const side of [-1,1]) beam(f.doorX+side*(f.opening/2+2),0,front,5,161,14,trim);
        beam(f.doorX,158,front,f.opening+9,6,15,trim);
        beam(f.x,-3,f.z,f.width,4,f.depth,'#ba946d');
        for(let i=1;i<12;i++) beam(f.x-f.width/2+i*f.width/12,1,f.z,1,1,f.depth-10,'#99785a');
        const roof=new THREE.Mesh(keep(new THREE.BoxGeometry(f.roofWidth,12,f.roofDepth)),
          keep(new THREE.MeshStandardMaterial({color:f.roof,roughness:.9})));
        roof.position.set(f.x,eave+6,-f.z);
        if (f.use==='home') {
          const pitch=.33, half=f.roofWidth/2;
          for(const side of [-1,1]) {
            const slope=new THREE.Mesh(keep(new THREE.BoxGeometry(half/Math.cos(pitch)+3,8,f.roofDepth+8)),roof.material);
            slope.rotation.z=-side*pitch;
            slope.position.set(side*half/2,half*Math.tan(pitch)/2,0);
            roof.add(slope);
          }
        }
        sc.add(roof); const cameraBoxes=[...f.walls,...f.fixtures].map((r,i)=>{
          const top=i<f.walls.length ? eave : 85;
          return new THREE.Box3(new THREE.Vector3(r.x-r.width/2-18,-20,-r.z-r.depth/2-18),
            new THREE.Vector3(r.x+r.width/2+18,top+18,-r.z+r.depth/2+18));
        });
        // The occupied loft and its gable rise well above the room walls.
        // A chase lens in the neighbouring house can otherwise look out from
        // inside its roof while the walker is shopping at the north hatch.
        const loft=coastRoom && world.harbour.artStudy?.coastLiving ? new THREE.Box3(
          new THREE.Vector3(f.x-f.roofWidth/2-22,eave-8,-f.z-f.roofDepth/2-24),
          new THREE.Vector3(f.x+f.roofWidth/2+22,eave+70+f.width*.32,-f.z+f.roofDepth/2+24)) : null;
        if(loft)cameraBoxes.push(loft);
        roomRoofs.push({f,roof,cameraBoxes,loft,interior:coastRoom?{...f,sight:coastalRoomSight(f)}:null});
        if(world.regionId==='sea' && world.harbour.artStudy?.harborLife)roof.name='room:structural-roof-'+f.spot;
        for(const side of [-1,1]) {
          const wall=f.x+side*f.width/2;
          if(coastRoom){
            const ww=f.depth*.39;
            for(const y of [81,146])beam(wall,y,f.z,13,5,ww+9,wood);
            for(const q of [-.5,-1/6,1/6,.5])beam(wall,84,f.z+q*ww,12,64,3.2,wood);
            beam(wall,114,f.z,10,2.6,ww,wood);
          }else{
            beam(wall,83,f.z,12,69,f.depth*.4,trim);
            beam(wall,88,f.z,13,59,f.depth*.4-9,'#98bab9');
            beam(wall,86,f.z,14,64,4,trim);
          }
          for(const z of [rear-4,front+4]) beam(wall,0,z,12,eave,12,wood);
        }
        const counter=f.fixtures[0], shelf=f.fixtures[1];
        for(const [i,r] of f.fixtures.entries()) {
          const top=i===0 && f.use==='home'?29:55;
          beam(r.x,4,r.z,r.width-9,top-4,r.depth-8,wood);
          beam(r.x,top,r.z,r.width,5,r.depth,trim);
        }
        if(f.use==='home') {
          beam(counter.x,34,counter.z,counter.width-4,7,counter.depth-5,'#739a91');
          beam(counter.x,41,counter.z+counter.depth*.32,counter.width-12,8,27,'#f1dfbd');
          for(let i=0;i<7;i++) stockBox(shelf.x-45+i*12,60,shelf.z,9,20+i%3*5,15,['#6f9592','#ae715f','#ccac72'][i%3]);
        } else {
          for(let i=0;i<4;i++) {
            const z=counter.z+(i-1.5)*counter.depth/4;
            beam(counter.x,60,z,50,4,27,'#d1b183');
            if(f.use==='fish'){
              const color=i%2?'#719ba3':'#bd8271';
              if(roomStandIns){
                waitingFish.push({x:counter.x,y:69,z:-z,w:17,h:6,d:7,color});
              }else{
                const fish=new THREE.Mesh(keep(new THREE.SphereGeometry(1,8,5)),keep(new THREE.MeshStandardMaterial({color})));
                fish.scale.set(17,6,7);fish.position.set(counter.x,69,-z);sc.add(fish);
              }
              stockBox(counter.x-17,65,z,8,5,13,'#698686');
              stockBox(counter.x+10,70,z-5,3,3,3,'#283e44');
            }else stockBox(counter.x,64,z,22,17,16,i%2?'#cc9158':'#86aaa3');
          }
          const shelfStock=f.use==='hut' && world.harbour.artStudy?.coastLiving ? stockBox : beam;
          for(let i=-2;i<=2;i++)shelfStock(shelf.x+i*25,60,shelf.z,19,14,22,i%2?'#d29a70':'#9aaf95');
        }
        const windowX=f.x+f.width*.23;
        beam(windowX,75,front-4,f.width*.35,70,6,trim);
        beam(windowX,80,front-8,f.width*.35-9,60,3,'#8eb1ae');
        for(let i=0;i<8;i++) beam(f.x+(i-3.5)*f.width/8,eave-10,front-10,f.width/8,5,28,i%2?cream:f.roof);
        putSign(decoratedHarbor && f.use==='hut'?'波音食堂':f.label,windowX,eave-38,front-12,decoratedHarbor?119:100);
      }
      if(roomStandIns){
        const stockMaterial=keep(new THREE.MeshLambertMaterial({color:0xffffff}));
        for(const [pieces,geometry] of [[waitingBoxes,new THREE.BoxGeometry(1,1,1)],[waitingFish,new THREE.SphereGeometry(1,8,5)]]){
          const mesh=keep(new THREE.InstancedMesh(keep(geometry),stockMaterial,pieces.length));
          pieces.forEach((piece,i)=>{
            tmp.position.set(piece.x,piece.y,piece.z);tmp.rotation.set(0,0,0);tmp.scale.set(piece.w,piece.h,piece.d);tmp.updateMatrix();
            mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,new THREE.Color(piece.color));
          });
          mesh.computeBoundingSphere();roomStandIns.add(mesh);
        }
        sc.add(roomStandIns);
      }
      cur = null;
      const island=world.regionId==='jungle';
      const signs=island ? (islandArt ? ['islandPier'] : ['clearing','islandBeach','islandPier']) : ['shore','baywalk','rocks','port','breakwater'];
      for(const id of signs){
        const spot=world.spots.find(q=>q.id===id);
        if(!spot)continue;
        const end=id===world.harbour.boardingSpot, x=spot.x+(end?0:43), z=spot.z+(end?-dock.halfWidth+4:18);
        const y=terr?.walkY(x,z)||0, h=end?91:76;
        beam(x,y,z,7,h-13,6,'#77583d');
        const guideNames={shore:'砂浜',baywalk:'潮風の小道',rocks:'磯の釣り場',port:'魚市場通り',breakwater:'島行きのりば'};
        if(decoratedHarbor)putSign(guideNames[id],x,y+h,z,end?115:100);
        else putSign(end?(island?'本土行きのりば':'島行きのりば'):(island?'⚓ 島の港':'⚓ 島行き港'),x,y+h,z,end?100:83);
      }
    }
    const meshes = {},rockBatches=[];
    const packRocks=renderer.isWebGLRenderer && world.harbour?.artStudy?.harborLife &&
      flags.get('coastRockCull')!=='all';
    MAT.crownBig = flat('#ffffff');
    if (atmosphere) windMaterial(MAT.crownBig, atmosphere, 'crown');
    for (const shape of Object.keys(inst)) {
      const list = inst[shape], geo = GEO[GEO_ALIAS[shape] || shape], matKey = MAT_ALIAS[shape] || shape;
      const m = new THREE.InstancedMesh(geo, MAT[matKey], list.length);
      list.forEach((it, i) => {
        tmp.position.set(it.x, it.y, it.z); tmp.rotation.set(it.rx || 0, it.ry, it.rz || 0); tmp.scale.set(it.sx, it.sy, it.sz); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix);
        if (it.color) m.setColorAt(i, col.set(it.color).multiplyScalar(0.94 + it.tint * 0.12)); else m.setColorAt(i, col.setScalar(0.9 + it.tint * 0.2));
      });
      if(panorama && shape==='palmStem'){
        m.material=keep(m.material.clone());m.material.visible=false;
      }
      m.computeBoundingSphere();
      // 秋(2026-10-02・2D の 正本): 葉の palette の かんむり は 2D の 秋の いろ(#9a5f28 / #c8843a / #e8a85a)へ。明るさの 順は もとの まま。
      // かけ算の tint では みどりが だいだいに ならない(オリーブ に なった)ので、instance の いろを 秋の 組と 入れかえる。ジャングル / 色つきの 木(青い 木・きりの 木)は そのまま
      if (CROWN_SHAPES.has(shape) && list.some((it) => it.leafy)) {
        const base = m.instanceColor.array.slice(), aut = m.instanceColor.array.slice(), c = new THREE.Color();
        list.forEach((it, i) => { if (!it.leafy) return; c.fromArray(base, i * 3); const L = Math.max(0, Math.min(1, (c.r * 0.3 + c.g * 0.59 + c.b * 0.11 - 0.2) / 0.5)); c.copy(L < 0.5 ? AUT_DARK : AUT_MID).lerp(L < 0.5 ? AUT_MID : AUT_LITE, L < 0.5 ? L * 2 : L * 2 - 1); c.toArray(aut, i * 3); });
        m.userData.colors = { base, autumn: aut };
      }
      meshes[shape]=m;
      const islandCover=islandArt && ['palmLeaf','palmStem','crownSmall','treeStem','crownBig','cliff','mound'].includes(shape);
      if(islandCover || (packRocks && ['pebble','cliff','mound','shoreCrag0','shoreCrag1','strandBoulder0','strandBoulder1','strandDrift'].includes(shape))){
        m.name=shape;
        const drift=islandCover && (shape==='palmLeaf' || CROWN_SHAPES.has(shape))?24:0;
        const group=visibleRockBatch(m,keep,drift);sc.add(group.mesh);rockBatches.push(group);
      }else sc.add(m);
    }
    // 立て看板(草花・小物): 絵文字 ごとに 1 つの InstancedMesh。y 軸だけ カメラへ むける(まいフレーム むきだけ そろえる)
    const boards = [];
    for (const [key, list] of board) {
      const isFlat = key.startsWith('flat:'), emoji = isFlat ? key.slice(5) : key;
      const tx = glyphTexture(emoji, o.wrapScenery || null, 's');
      if (!tx) continue;
      const mat = keep(new THREE.MeshLambertMaterial({ map: tx.tex, alphaTest: 0.5, side: THREE.DoubleSide }));
      if (isFlat) {
        // ねかせた もの は むきを かえない(1 かい だけ おく)。大きさは 2D の 見た目の はば くらい
        const m = new THREE.InstancedMesh(GEO.litter, mat, list.length);
        list.forEach((it, i) => { tmp.position.set(it.x, it.y || 0, it.z); tmp.rotation.set(0, it.ry, 0); tmp.scale.set(it.w * 0.55, 1, it.w * 0.55); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
        m.computeBoundingSphere(); sc.add(m); meshes['litter:' + emoji] = m;
        continue;
      }
      const m = new THREE.InstancedMesh(GEO.fall, mat, list.length);
      m.userData.list = list; m.userData.aspect = tx.aspect;
      boards.push(m); sc.add(m);
    }
    // ひかり・そら・きり(env と mood で まいフレーム かえる)
    // 2026-10-02 VQ: retain bright fill, but move part of the flat ambient budget
    // to the existing key light so roof slopes / trunks / cliff planes separate.
    // Same lights, same weather multipliers; no shadow-map pass or new state.
    const hemi = new THREE.HemisphereLight('#eaf4ff', new THREE.Color(world.ground[0]).lerp(new THREE.Color('#ffffff'), 0.35), 1.2), sun = new THREE.DirectionalLight('#fff6e8', 1.55), amb = new THREE.AmbientLight('#ffffff', 0.22);
    sun.position.set(-0.45, 1, 0.5); sc.add(hemi); sc.add(sun); sc.add(amb);
    sc.fog = new THREE.Fog('#dff0ff', 700, 3200);
    // キャラ(player・なかま・住人)と かげ
    const actorGeo = up(new THREE.PlaneGeometry(1, 1));
    const shadows = new THREE.InstancedMesh(keep(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).translate(0, 1.5, 0)), keep(new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false })), 256);
    shadows.count = 0; shadows.frustumCulled = false; sc.add(shadows);   // HQ: 1 frame めの bounding のまま 歩くと かげが きえて いた
    // すかす ための ghost(半透明の おなじ かたち)。いちどに 8 つ まで。pool の 契約は ghostPoolStep(使った ものだけ visible・使わなければ はずす)
    const ghostMat = {}; for (const k of Object.keys(MAT)) { ghostMat[k] = keep(MAT[k].clone()); ghostMat[k].transparent = true; ghostMat[k].opacity = GHOST_OPACITY; ghostMat[k].depthWrite = false; }
    const ghostGeo = (shape) => GEO[GEO_ALIAS[shape] || shape];
    for (const k of Object.keys(MAT_ALIAS)) ghostMat[k] = ghostMat[MAT_ALIAS[k]];
    const aquatic=o.home&&world.regionId==='river_lake'?createAquaticLife(THREE,sc,keep):null;
    let coast = null;
    if (!o.home && world.harbour?.artStudy) {
      const {variant}=world.harbour.artStudy;
      const controller = new AbortController();
      // Limit fill rate on dense coastal scenes on high-density touch displays.
      const coastalDpr=mobileBudget ? 1 : world.harbour.artStudy.harborLife ? 1.16 : 1.4;
      if(panorama && globalThis.matchMedia?.('(pointer: coarse)').matches && renderer.getPixelRatio()>coastalDpr){
        renderer.setPixelRatio(coastalDpr);
        renderer.setSize(W,H,false);
      }
      coast = { variant, harborLife:!!world.harbour.artStudy.harborLife, state:'loading', found:shoreFinds.size, picked:shoreFinds, marketVisit, controller, camera };
      if(world.harbour.artStudy.coastLiving){
        coast.packShoreFinds=source=>{
          const batch=visibleRockBatch(source,keep,0,true);
          batch.mesh.name=source.name;batch.mesh.receiveShadow=source.receiveShadow;
          sc.remove(source);sc.add(batch.mesh);rockBatches.push(batch);
        };
      }
      if(world.tidalGrotto)import('./art/coast/tidal-grotto.mjs').then(({mountGrotto})=>{
        if(!controller.signal.aborted)coast.grotto=mountGrotto(THREE,sc,world.tidalGrotto,terr,keep,atmosphere);
      }).catch(error=>{if(!controller.signal.aborted)console.warn('Tidal spring',error);});

      if(panorama){
        import('./art/coast/panorama.mjs').then(({composeCoast})=>{
          if(controller.signal.aborted)return;
          if(coast.harborLife && flags.get('coastHeadland')==='retained' && !shoreHeadlands)shoreHeadlands={key:null};
          coast.scenery=composeCoast(THREE,sc,world,M,terr,keep,objects,ferry,atmosphere,renderer,shoreHeadlands);
          roomStandIns?.removeFromParent();
          if(coast.harborLife){
            const pavilion=sc.getObjectByName('coast:fish-auction-shed');
            if(pavilion){
              pavilion.updateWorldMatrix(true,true);
              coast.pavilion=pavilion;
              const site=world.harbour.artStudy.marketStall;
              coast.shedRoom={x:site.x,z:site.z,width:300,depth:171,eaveHeight:179,floorY:pavilion.position.y,
                cos:Math.cos(site.yaw),sin:Math.sin(site.yaw)};
              const box=(x,y,z,w,h,d)=>new THREE.Box3(
                new THREE.Vector3(x-w/2,y-h/2,z-d/2),new THREE.Vector3(x+w/2,y+h/2,z+d/2));
              coast.pavilionSolids=[box(0,89,-88,304,178,10),box(0,184,-4,311,10,182),
                box(-63,34,51,156,68,45)];
              if(world.harbour.artStudy.coastLiving)coast.pavilionSolids.push(box(-88,59,-66,102,43,31));
              for(const x of [-145,145])for(const z of [-87,77])coast.pavilionSolids.push(box(x,95,z,14,182,14));
              coast.shedRoom.sight=coast.pavilionSolids.map(box=>box.clone().expandByScalar(7));
            }
          }
          if(coast.harborLife){
            // Soft contact directly under feet, with the long shadow supplied
            // by the directional sun. Existing actor positions drive both.
            const contact=shadows.material;
            contact.customProgramCacheKey=()=>'shore-foot-contact';
            contact.onBeforeCompile=shader=>{
              shader.vertexShader='varying vec2 footUv;\n'+shader.vertexShader.replace(
                '#include <uv_vertex>','#include <uv_vertex>\nfootUv=uv*2.-1.;');
              shader.fragmentShader='varying vec2 footUv;\n'+shader.fragmentShader.replace(
                '#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=1.-smoothstep(.13,1.,length(footUv));');
            };
            contact.needsUpdate=true;
          }
          if(renderer.shadowMap){
            renderer.shadowMap.enabled=true;
            const mapSize=mobileBudget ? 256 : coast.harborLife && renderer.getPixelRatio()<=1.4 ? 512 : 768;
            sun.castShadow=true;sun.shadow.mapSize.set(mapSize,mapSize);
            Object.assign(sun.shadow.camera,{left:-860,right:860,top:860,bottom:-860,near:20,far:4500});
            sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0007;sun.shadow.normalBias=2;
            sun.shadow.autoUpdate=false;sc.add(sun.target);
            sc.traverse(mesh=>{
              if(!mesh.isMesh)return;
              if(/^(coast:|groves:palm)/.test(mesh.name))mesh.castShadow=true;
              if(mesh.name==='terrain'||mesh.name.startsWith('coast:'))mesh.receiveShadow=true;
            });
          }
        }).catch(error=>console.warn('Coastal panorama',error));
      }
      import('./art/coast/trial.mjs').then(({mountCoast}) =>
          mountCoast(THREE,sc,world,M,terr,keep,variant,coast,controller.signal)
        ).catch(error => { if (!controller.signal.aborted) { coast.state='error'; console.warn('Coast trial',error); } });
    }
    // The shore's loan can travel through connected charts without installing
    // a fishing spot, a shop or a new set of fish in those regions.
    let travellingKit=null;
    if(!o.home && !world.harbour?.artStudy?.coastLiving && flags.get('coastLiving')==='1' && flags.get('harborLife')==='1'){
      const controller=new AbortController();
      travellingKit={controller};
      import('./art/coast/shore-angling.mjs').then(({mountTravellingRod})=>{
        if(!controller.signal.aborted){
          const rod=mountTravellingRod(THREE,sc,keep,travellingKit,controller.signal,p=>terr.walkY(p.x,p.z));
          travellingKit.update=rod.update;
          if(travellingKit.active===false)travellingKit.setRodSceneActive?.(false);
        }
      }).catch(error=>{if(!controller.signal.aborted)console.warn('Travelling fishing rod',error);});
    }
    let wetland=world.expeditionWetland?wetlandLife(sc,world,terr,keep,objects):null;
    if(world.hinterland){
      const h=world.hinterland, survey=h.survey, interior=new THREE.Group();
      interior.position.set(h.dx,0,-h.dz);sc.add(interior);
      const localSoil={surfaceY:(x,z)=>terr.surfaceY(x+h.dx,z+h.dz)};
      const groundPlants=objects.filter(o=>o.pi!=null && world.props[o.pi]?.hinterlandProp && o.type==='grass' && o.pi%3===0)
        .map(o=>({...o,x:o.x-h.dx,z:o.z-h.dz}));
      const update=wetlandLife(interior,survey,localSoil,keep,groundPlants);
      if(coast)coast.wetlandFlight={bodies:interior.getObjectByName('wetland:dragonflies'),camera};
      const localPosition={x:0,z:0};
      wetland=(air,t,env,player,camera)=>{
        localPosition.x=player.x-h.dx;localPosition.z=player.z-h.dz;
        interior.visible=localPosition.x> -1950 && localPosition.z> -700;
        if(interior.visible)update(air,t,env,localPosition,camera);
      };
    }
    if(world.gondolaUpper){
      let retired=false;keep({dispose(){retired=true;}});
      const stop=world.spots.find(point=>point.id==='stop');
      import('./art/coast/gondola-valley.mjs').then(({addUpperGondola})=>{
        if(!retired)addUpperGondola(THREE,sc,stop,terr,keep);
      }).catch(error=>{ if(!retired)console.warn('Gondola station',error); });
    }
    return { coast, travellingKit, roomRoofs, rockBatches, ferry, wetland, leaves: atmosphere ? createLeafFall(THREE, sc, keep) : null, atmosphere, climate, roofSnow, aquatic, livingClock, homeCars, homeWheels, homeWindowMaterial:MAT.homewindowwpanel, rid: world.regionId, motion: world.motion || null, sc, hemi, sun, amb, meshes, boards, actorGeo, shadows, actors: new Map(), disposables, objects: count, lastYaw: null, seasonKey: null, refreshGround, water, waterAnim,
      setGroundColors: (cols) => { const k = cols ? cols.join(',') : ''; if ((groundOverride ? groundOverride.join(',') : '') === k) return; groundOverride = cols; paintGround(); gt.needsUpdate = true; if (gt2) gt2.needsUpdate = true; },
      occluders, hidden: new Set(), ghostPool: [], ghostTint: new Map(), rayGrid: buildRayGrid(inst, NO_FADE), inst, terr, camY: null, ghostStat: { visible: 0, attached: 0, total: 0 }, ghostMat, ghostGeo, inst, anim: { fall: MAT.fall.map, foam: MAT.foam, mist: MAT.mist, spark: MAT.spark }, prof };
  }

  // キャラの 立て看板(v2・F1): きりを かけない(fog: false。きりは けしきの 遠近感 であって、player を 消す ものでは ない)。
  // frustum culling も しない(scale で かわる plane の bounding が ずれて 消える ことが ない)
  function actorMesh(b, a) {
    let m = b.actors.get(a);
    if (!m) { m = new THREE.Mesh(b.actorGeo, new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.userData.tex = null; b.actors.set(a, m); b.sc.add(m); }
    return m;
  }
  function placeActor(b, m, a, t, yaw, light, glyph, cp, ci, gesture=null) {
    const wy = a.deckHeight ?? (b.terr ? b.terr.walkY(a.x, a.z) : 0);
    m.userData.seen = actorFrame;
    // Character 3D: えがけたら 立て看板は かくす(おなじ actor を 2D / 3D の どちらか 1 つ だけで)
    if (cp && ci && cp.present(a, { ...ci, groundY: wy })) {
      m.visible = false;
      const fp = cp.footprint(a);
      if(a.coastDiningSeat || a.coastFireSeat)(a.coastDiningSeat || a.coastFireSeat).pose(cp.instanceOf(a),wy,animLv===0);
      if(a.coastBedRest || a.coastBedRise?.rest){
        const rest=a.coastBedRest||a.coastBedRise.rest, surface=coastRestSurface(rest,b.terr);
        settleOnBed(THREE,cp.instanceOf(a),rest,a,performance.now(),animLv===0,a.coastBedRise?.began,surface,wy,b.terr);
        if(gesture)applyCoastGesture(cp.instanceOf(a),gesture,true);
        // A small contact patch follows the quilt while the room's sunlight
        // still casts the long shadow. Nothing is left in the walking aisle.
        if(a.coastBedRest && !a.coastBedRise && performance.now()-a.coastBedRest.began>550 && b.shadows.count<256){
          const bed=a.coastBedRest.fixture;
          if(fp){
            tmp.position.set(bed.x,surface+.12,-bed.z);tmp.rotation.set(0,0,0);
            tmp.scale.set(Math.min(bed.width*.43,fp.w*.44),1,Math.min(bed.depth*.42,fp.d*.42));
            tmp.updateMatrix();b.shadows.setMatrixAt(b.shadows.count++,tmp.matrix);
          }
        }
        return t;
      }
      if(gesture)applyCoastGesture(cp.instanceOf(a),gesture,!!(a.coastDiningSeat || a.coastFireSeat));
      if(b.pawContacts && ci.isPlayer){
        b.pawContacts(cp.instanceOf(a),a,b.terr,wy,b.shadows);
      }
      if (fp) { const seat=(a.coastDiningSeat || a.coastFireSeat)?.seat;tmp.position.set(seat?.x??a.x,seat?.y??wy,-(seat?.z??a.z)); tmp.rotation.set(0, 0, 0); const k = fp.hover > 0 ? 0.7 : 1; tmp.scale.set(Math.max(fp.w, fp.d) * 0.42 * k, 1, Math.min(fp.w, fp.d) * 0.42 * k + M.ACTOR_SIZE * 0.04); tmp.updateMatrix(); if (b.shadows.count < 256) b.shadows.setMatrixAt(b.shadows.count++, tmp.matrix); }
      return t;
    }
    let tx = a.expr && a.expr.asset ? actorTexture(a) : glyph || actorTexture(a);
    if(a.coastBedRest?.kind==='bed'){
      const portrait=coastBedPortrait(typeof C3.playerKey==='function'?C3.playerKey():'');
      if(portrait){
        const cached=m.userData.bedPortrait;
        const cell=cached?.portrait===portrait?cached.cell:coastBedTile(portrait);
        if(!cached || cached.portrait!==portrait)m.userData.bedPortrait={portrait,cell};
        const sheet=cell && pngTexture(cell.asset);
        if(sheet){
          if(sheet.portrait!==portrait){
            sheet.tex.repeat.set(cell.width,cell.height);
            sheet.tex.offset.set(cell.u,cell.v);
            sheet.aspect=1;sheet.pad=cell.pad;sheet.portrait=portrait;
          }
          tx=sheet;
        }
      }
    }
    if (tx && m.userData.tex !== tx) { m.material.map = tx.tex; m.material.needsUpdate = true; m.userData.tex = tx; }
    const size = M.ACTOR_SIZE, facing = M.facingOf(a.heading || 0, yaw);
    const lift = a.moving || a.behavior === 'walk' ? Math.abs(Math.sin((a.bob || 0) * 5)) * size * (0.08 + 0.035 * (a.runBlend || 0)) : 0;
    const w = size * (tx && Number.isFinite(tx.aspect) && tx.aspect > 0 ? tx.aspect : 1);
    m.position.set(a.x, wy + lift - (tx ? tx.pad * size : 0), -a.z); m.rotation.set(0, -yaw, 0);
    m.scale.set(facing === 'left' ? -w : w, size * (facing === 'back' ? 0.95 : 1), 1);
    m.material.color.setScalar(light); m.visible = true;
    if(a.coastDiningSeat || a.coastFireSeat){
      const seat=(a.coastDiningSeat || a.coastFireSeat).seat;
      m.position.set(seat.x,seat.y,-seat.z);m.scale.y*=.79;
    }
    const rest=a.coastBedRest||a.coastBedRise?.rest;
    if(rest){
      const phase=coastRestProgress(rest,performance.now(),animLv===0,a.coastBedRise?.began);
      const weight=phase*phase*(3-2*phase), seat=rest.fixture;
      const sitting=rest.kind==='chair'||rest.kind==='bench',tilt=rest.kind==='mat'?-.61:0;
      // The approved original art already contains its posture and proportions.
      const lift=coastRestSurface(rest,b.terr)-(tx?.pad||0)*size+Math.abs(Math.sin(tilt))*w*.35;
      m.position.set(a.x+(seat.x-a.x)*weight,m.position.y+(lift-m.position.y)*weight,
        -a.z+(a.z-seat.z)*weight);
      m.rotation.z=tilt*weight;
      if(sitting)m.scale.y*=1-.09*weight;
      if(gesture)applyCoastSpriteGesture(m,gesture,facing);
      return t;
    }
    if(gesture)applyCoastSpriteGesture(m,gesture,facing);
    tmp.position.set(a.x, wy, -a.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(size * 0.32, 1, size * 0.14); tmp.updateMatrix();
    if (b.shadows.count < 256) b.shadows.setMatrixAt(b.shadows.count++, tmp.matrix);
    return t;
  }

  // ---------------- まいフレーム
  const frameMs = [];
  let lastView = null;

  const boomAnchor = new THREE.Vector3(), boomVector = new THREE.Vector3();
  const boomShapes = new Set(['box','wbox','wpanel','wslab','gable','roof4','roof6','roof8','wroof','slab','plank',
    'palmStem','treeStem','rock','mound','strandBoulder0','strandBoulder1','strandDrift','post','wpost','log','rail','arch','wdome','wcone','trunk','trunk2','wtrunk','cone','palmLeaf','frond',...CROWN_SHAPES]);
  // Trace from the actor toward the desired eye. Test both roof faces, including
  // the underside of open stalls. Ghosted instances retain their original transform.
  const trunkRayOffsets=[0,-1,1], centreRayOffset=[0];
  const boomMaterial = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  const cabinBounds = new THREE.Box3(new THREE.Vector3(-1.09,.49,-2.89),new THREE.Vector3(1.09,2.9,.40));
  const houseEnvelope=new THREE.Box3();
  const capeRay=new THREE.Ray(),capeDirection=new THREE.Vector3(),capeRight=new THREE.Vector3();
  const capeUp=new THREE.Vector3(0,1,0);
  function capeClearance(distance, direction, length, lane){
    capeRight.set(direction.z,0,-direction.x).normalize();
    let best=length;
    for(const side of trunkRayOffsets){
      capeRay.origin.copy(boomAnchor).addScaledVector(capeRight,side*M.ACTOR_SIZE*.22);
      capeRay.direction.copy(direction);
      best=Math.min(best,distance(capeRay,length,lane++));
    }
    return best;
  }
  function frameCape(b,sight,length,now,player,orbitAllowed){
    const straight=capeClearance(sight,boomVector,length,0);
    const framing=M.ACTOR_SIZE*2.65;
    let target=0,best=straight;
    // Sweep for a clear shoulder along the open water instead of placing
    // the eye against the animal. The centre of the vault stays transparent
    // to all sight tests. The ordinary foreground pass handles the new ray.
    if(orbitAllowed && straight<framing){
      const previous=b.capeTarget??0;
      if(previous){
        capeDirection.copy(boomVector).applyAxisAngle(capeUp,previous);
        const d=capeClearance(sight,capeDirection,length,3);
        if(d>=framing*.9){best=d;target=previous;}
      }
      if(!target){
        for(let i=1;i<=4 && best<framing;i++){
          for(const sign of [-1,1]){
            const angle=sign*i*.68;
            capeDirection.copy(boomVector).applyAxisAngle(capeUp,angle);
            const d=capeClearance(sight,capeDirection,length,6+((i-1)*2+(sign===1?1:0))*3);
            if(d>best+12){best=d;target=angle;}
          }
        }
      }
    }
    b.capeTarget=target;
    const elapsed=Math.max(0,Math.min(.12,(now-(b.boomTime??now))/1000));
    const relocated=b.capeX==null || Math.hypot(player.x-b.capeX,player.z-b.capeZ)>M.ACTOR_SIZE;
    b.capeX=player.x;b.capeZ=player.z;
    let turn=relocated||!orbitAllowed ? target : (b.capeTurn??0)+(target-(b.capeTurn??0))*(-Math.expm1(-8*elapsed));
    if(Math.abs(turn-target)<.012)turn=target;
    b.capeTurn=turn;
    if(!turn)return straight;
    boomVector.applyAxisAngle(capeUp,turn);
    camera.position.copy(boomAnchor).addScaledVector(boomVector,length);
    camera.rotateOnWorldAxis(capeUp,turn);
    lastView.world.harbour.capeViewTurn=-turn;
    return turn===target ? best : capeClearance(sight,boomVector,length,36);
  }
  const cabinRay=new THREE.Ray(), localShip=new THREE.Matrix4(), cabinHit=new THREE.Vector3();
  function clipForeground(b, player, groundY, now, orbitAllowed) {
    boomAnchor.set(player.x, groundY + M.ACTOR_SIZE * .5, -player.z);
    boomVector.subVectors(camera.position, boomAnchor);
    const length = boomVector.length();
    if (length < 1) return;
    boomVector.divideScalar(length);
    const cape=b.sc.userData.capeSightDistance;
    const rock=cape ? frameCape(b,cape,length,now,player,orbitAllowed) : length;
    rc.set(boomAnchor, boomVector); rc.near = 0; rc.far = length;
    const coastWalk=lastView?.world?.harbour?.artStudy?.coastLiving;
    const sweep=coastWalk ? (b.cameraSweep ||= coastalCameraSweep(THREE,b.rayGrid,RAY_CELL)):null;
    const shoulder=M.ACTOR_SIZE*.33;
    const candidates=sweep ? sweep.along(boomAnchor,camera.position,shoulder):
      rayCandidates(b.rayGrid,boomAnchor.x,boomAnchor.z,camera.position.x,camera.position.z);
    for (const [shape, i] of candidates) {
      const coastCrag=lastView?.world?.harbour?.artStudy?.coastLiving &&
        (shape==='shoreCrag0'||shape==='shoreCrag1');
      if (!boomShapes.has(shape) && !coastCrag) continue;
      const it = b.inst[shape][i], mesh = b.meshes[shape];
      if (!mesh?.visible) continue;
      const testWidth=coastCrag||shape==='palmStem' || shape==='treeStem' || shape==='trunk' || shape==='trunk2' ||
        (lastView?.world?.harbour?.artStudy?.coastLiving &&
          (shape==='strandBoulder0'||shape==='strandBoulder1'||shape==='mound'||shape==='post'||shape==='log'||shape==='strandDrift'));
      if(sweep && !sweep.intersects(it,mesh.geometry,rc.ray,rc.far,testWidth?shoulder:0))continue;
      tmp.position.set(it.x,it.y,it.z); tmp.rotation.set(it.rx || 0,it.ry,it.rz || 0);
      tmp.scale.set(it.sx,it.sy,it.sz); tmp.updateMatrix();
      probe.geometry = mesh.geometry; probe.material = boomMaterial; probe.matrixWorld.copy(tmp.matrix);
      for(const offset of (testWidth ? trunkRayOffsets : centreRayOffset)){
        rc.ray.origin.set(boomAnchor.x+offset*shoulder*Math.cos(camera.rotation.y),
          boomAnchor.y,boomAnchor.z-offset*shoulder*Math.sin(camera.rotation.y));
        rayHits.length=0; probe.raycast(rc,rayHits);
        for(const hit of rayHits) rc.far=Math.min(rc.far,hit.distance);
      }
      rc.ray.origin.copy(boomAnchor);
    }
    // Reuse the ordinary opaque-foreground camera policy inside the rock
    // vault. The station bounds come from the same front/back arch sections.
    if(b.sc.userData.caveSections && Math.abs(player.z-7605)<length+200){
      for(const slab of b.sc.userData.caveSections){
        if(rc.ray.intersectBox(slab,cabinHit))rc.far=Math.min(rc.far,boomAnchor.distanceTo(cabinHit));
      }
    }
    const beacon=b.sc.userData.strandBeacon;
    if(beacon && Math.hypot(beacon.position.x-player.x,beacon.position.z+player.z)<length+95){
      const nearest=rc.intersectObject(beacon,false)[0];
      if(nearest)rc.far=Math.min(rc.far,nearest.distance);
    }
    const shed=b.coast?.pavilion;
    let frontageDepth=0;
    if(shed && Math.hypot(shed.position.x-player.x,shed.position.z+player.z)<length+230){
      localShip.copy(shed.matrixWorld).invert();
      cabinRay.copy(rc.ray).applyMatrix4(localShip);
      for(const solid of b.coast.pavilionSolids){
        if(cabinRay.intersectBox(solid,cabinHit))
          rc.far=Math.min(rc.far,boomAnchor.distanceTo(cabinHit.applyMatrix4(shed.matrixWorld)));
      }
      const roofSight=shed.userData.roofSight;
      if(roofSight){
        // The boom can lie above the ceiling and still pass through the pitched
        // tiles. Test the animal's shoulder width as well as the central ray.
        const shoulder=M.ACTOR_SIZE*.31;
        let crossing=false;
        for(const side of trunkRayOffsets){
          cabinRay.origin.set(boomAnchor.x+side*shoulder*Math.cos(camera.rotation.y),
            boomAnchor.y+M.ACTOR_SIZE*.18,boomAnchor.z-side*shoulder*Math.sin(camera.rotation.y));
          cabinRay.direction.subVectors(camera.position,cabinRay.origin).normalize();
          cabinRay.applyMatrix4(localShip);
          for(const [a,c,d] of roofSight){
            if(cabinRay.intersectTriangle(a,c,d,false,cabinHit)){
              const projected=cabinHit.applyMatrix4(shed.matrixWorld).sub(boomAnchor).dot(boomVector);
              if(projected>=0 && projected<length-camera.near){
                rc.far=Math.min(rc.far,projected);
                crossing=true;
              }
            }
          }
        }
        if(crossing && shed.userData.frontageBounds){
          // Clip past the obscuring bay as a whole. Cutting only to the
          // nearest slate left detached rafters crossing the animal's paws.
          const bounds=shed.userData.frontageBounds;
          const eye=cabinRay.origin.copy(camera.position).applyMatrix4(localShip);
          const dir=camera.getWorldDirection(cabinRay.direction).transformDirection(localShip);
          cabinHit.set(dir.x>0?bounds.max.x:bounds.min.x,
             dir.y>0?bounds.max.y:bounds.min.y,dir.z>0?bounds.max.z:bounds.min.z);
          frontageDepth=cabinHit.sub(eye).dot(dir)+3;
        }
      }
    }
    if(b.ferry) {
      const ship=b.ferry.root;
      ship.updateMatrixWorld();
      localShip.copy(ship.matrixWorld).invert();
      cabinRay.copy(rc.ray).applyMatrix4(localShip);
      if(cabinRay.intersectBox(cabinBounds,cabinHit)) {
        const hit=boomAnchor.distanceTo(cabinHit.applyMatrix4(ship.matrixWorld));
        rc.far=Math.min(rc.far,hit);
      }
    }
    const limit = rc.far < length ? Math.max(0, rc.far - camera.near * 1.5) : length;
    // Reserve space for the near plane when the boom grazes a corner or counter.
    let safeLength=limit;
    for(const {f,cameraBoxes} of b.roomRoofs){
      if(Math.abs(player.x-f.x)>f.width/2+length+30 || Math.abs(player.z-f.z)>f.depth/2+length+30) continue;
      for(const box of cameraBoxes){
        if(box.containsPoint(boomAnchor)){safeLength=0;break;}
        if(rc.ray.intersectBox(box,cabinHit)) safeLength=Math.min(safeLength,Math.max(0,boomAnchor.distanceTo(cabinHit)-camera.near));
      }
    }
    for(const parcel of b.sc.userData.cityCamera||[]){
      if(Math.abs(player.x-parcel.x)>length+parcel.r||Math.abs(player.z-parcel.z)>length+parcel.r)continue;
      for(const box of parcel.solids){
        if(box.containsPoint(boomAnchor)){safeLength=0;break;}
        if(rc.ray.intersectBox(box,cabinHit))safeLength=Math.min(safeLength,Math.max(0,boomAnchor.distanceTo(cabinHit)-camera.near));
      }
    }
    if(b.coast?.harborLife && lastView?.world?.harbour?.artStudy?.coastLiving){
      // In an open street the floor and entire silhouette of the next house
      // can lie between the walker and the desired eye. Set the lens on the
      // walker's side of that eave; the eye need never enter the neighbour.
      let available=length;
      const closeRock=rock<length && rock<M.ACTOR_SIZE*2.65;
      if(rock<length){
        available=Math.max(1,rock-24);
        safeLength=Math.min(safeLength,available);
      }
      for(const {f,loft} of b.roomRoofs){
        if(!loft || Math.abs(player.x-f.x)<f.width/2+53 && Math.abs(player.z-f.z)<f.depth/2+53)continue;
        if(Math.abs(player.x-f.x)>f.width/2+length+60 || Math.abs(player.z-f.z)>f.depth/2+length+60)continue;
        houseEnvelope.min.set(loft.min.x,-16,loft.min.z);
        houseEnvelope.max.copy(loft.max);
        if(rc.ray.intersectBox(houseEnvelope,cabinHit)){
          const border=boomAnchor.distanceTo(cabinHit);
          if(border>74)available=Math.min(available,border-35);
        }
      }
      if(available<length){
        const fraction=Math.max(.23,available/length);
        camera.position.copy(boomAnchor).addScaledVector(boomVector,length*fraction);
        // A shorter lens keeps the animal framed while preserving heading.
        const widen=Math.max(closeRock ? .46 : .69,fraction);
        camera.fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)/widen)*180/Math.PI;
        camera.getWorldDirection(cabinHit);
        const cosine=Math.max(0,-cabinHit.dot(boomVector)),newLength=length*fraction;
        const remaining=Math.max((newLength-safeLength)*cosine,frontageDepth-(length-newLength)*cosine);
        camera.near=Math.max(5,Math.min(newLength*cosine-M.ACTOR_SIZE*.68,remaining));
        b.foregroundNear=camera.near;
        b.boomLength=newLength;b.boomTime=now;
        return;
      }
    }
    const elapsed = Math.max(0, Math.min(.1, (now - (b.boomTime ?? now)) / 1000));
    // Clip foreground coverage without moving the camera toward the player.
    // Convert the hit distance along the ray to depth along the optical axis.
    camera.getWorldDirection(cabinHit);
    const cosine=Math.max(0,-cabinHit.dot(boomVector));
    const playerDepth=length*cosine;
    const target=Math.max(camera.near,Math.min(playerDepth-M.ACTOR_SIZE*.7,Math.max(frontageDepth,(length-safeLength)*cosine)));
    const previous=b.foregroundNear ?? camera.near;
    camera.near=Math.max(target,previous+(target-previous)*-Math.expm1(-12*elapsed));
    camera.near=Math.max(20,Math.min(camera.near,playerDepth-M.ACTOR_SIZE*.7));
    b.foregroundNear=camera.near;
    b.boomLength=length;
    b.boomTime=now;
  }

  const eyeInRoom={};
  const rockFrustum=new THREE.Frustum(),rockProjection=new THREE.Matrix4(),previousRockProjection=new THREE.Matrix4();
  function draw(view, now) {

    if (lost) throw new Error('webgl context lost');
    if(built?.passageCover===1)camera.layers.set(0);
    if (qa) view = { ...view, env: { ...view.env, ...qa.state } };
    lastView = view;
    const world = view.world;
    if (sceneOf !== world) {
      // Both shores use many identical shader variants. Let Three acquire the
      // incoming materials' programs before retiring their last old references.
      // Geometry, instance buffers and textures still retire with the old shore.
      const crossing = !o.home && flags.get('harborLife') === '1' && sceneOf?.harbour && world.harbour;
      const retiringMaterials = crossing && flags.get('coastPrograms') !== 'releaseFirst' ? new Set() : null;
      const passageClock=crossing && view.sailing?.passage ? built?.atmosphere?.clock.value : null;
      const shuttle=keepOppositeShore && crossing && !!view.sailing?.passage &&
        !!sceneOf.ferrySceneryKey && !!world.ferrySceneryKey;
      const returning=shuttle && oppositeShore?.key===world.ferrySceneryKey ? oppositeShore.built : null;
      if(oppositeShore && !returning)disposeScene(oppositeShore.built,retiringMaterials,true);
      oppositeShore=null;
      try {
        // An unfinished panorama/asset may still be attaching asynchronous
        // resources, so abort it normally rather than holding a partial port.
        if(shuttle && (!built.coast || built.coast.state==='ready' && built.coast.scenery)){
          suspendShore(built);
          oppositeShore={key:sceneOf.ferrySceneryKey,built};
        }else if (built) disposeScene(built, retiringMaterials);
        built = null;
        renderer.renderLists.dispose();
        if(returning){
          built=returning;
          shoreRestores++;
          if(renderer.shadowMap)renderer.shadowMap.enabled=built.sun.castShadow;
          built.sun.shadow.needsUpdate=true;
          built.camY=null;built.boomTime=null;built.foregroundNear=null;
          built.shadowPose=null;
          previousRockProjection.identity(); // reselect the visible rocks and plants for this shore
        }else built = buildWorldScene(world);
        if(passageClock!=null && built.atmosphere)built.atmosphere.clock.value=passageClock;
        scene = built.sc;
        if(!returning)renderer.compile(scene, camera);
        sceneOf = world;
      } finally {
        if (retiringMaterials) for (const material of retiringMaterials) material.dispose();
      }
      gapsA.length = 0;
      lastNow3 = 0;
    }
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const rodScene=built.travellingKit || built.coast;
    if(rodScene){
      const active=!view.sailing && !view.diving;
      if(rodScene.active!==active){
        rodScene.active=active;
        rodScene.setRodSceneActive?.(active);
      }
      if(active)built.travellingKit?.update?.(t0/1000,view.player,view.env);
    }
    if ((view.frame || 0) % 30 === 0) refreshGlyphs();
    if (charPresenter && charPresenter.scene !== built.sc) charPresenter.setScene(built.sc);
    if(built.ferry) {
      const {root,wake,foam,brow}=built.ferry, berth=world.harbour.berth;
      const motion=view.sailing, t=(now||0)*.001, speed=motion?.speed||0;
      if(built.ferry.pennant){
        const pennant=built.ferry.pennant;
        pennant.rotation.y=animLv ? .18*Math.sin(t*(1.6+.23*(built.air?.wind??1))):0;
        if(pennant.userData.cabinLight)pennant.userData.cabinLight.value=
          view.env?.time==='night'?1:view.env?.time==='evening'?.22:0;
      }
      const swell=animLv ? .45+Math.min(1.6,built.air?.wind ?? .5) : 0;
      root.position.set(motion?.x??berth.x,2.2+swell*Math.sin(t*1.14)*1.6,-(motion?.z??berth.z));
      root.rotation.set(swell*.004*Math.sin(t*.9),motion?.yaw??Math.PI/2,swell*.007*Math.sin(t*.72),'YXZ');
      brow.visible=!motion || speed===0; wake.visible=speed>.04;foam.opacity=speed*(.38+.06*Math.sin(t*4));
    }
    if(world.harbour?.capeViewTurn)world.harbour.capeViewTurn=0;
    let c=view.camera;
    const env=view.env||{},mood=view.mood||{};
    const resting=view.player.coastBedRest||view.player.coastBedRise?.rest;
    if(!resting && built.coast?.fishingFrame)c=built.coast.fishingFrame(c,view.player,now??performance.now());
    let roomAnchor=view.player;
    if(resting?.kind){
      // Follow the reclining body without taking the orbit gesture away from the player.
      const rising=view.player.coastBedRise,stamp=now??performance.now();
      const phase=coastRestProgress(resting,stamp,animLv===0,rising?.began);
      const weight=phase*phase*(3-2*phase),seat=resting.fixture;
      const inBed=resting.kind==='bed';
      const initialYaw=resting.viewYaw??c.yaw;
      // A three-quarter view of the blanket keeps the sunlit horizon and the resting face together.
      const targetYaw=inBed?1.69:resting.kind==='mat'?-Math.PI/2+(Math.cos(seat.yaw)<0?.63:-.63):initialYaw;
      const yawOffset=Math.atan2(Math.sin(targetYaw-initialYaw),Math.cos(targetYaw-initialYaw));
      const pitchOffset=inBed?.17-(resting.viewPitch??0):resting.kind==='mat'?-.13:-.035;
      c={...c,x:c.x+(seat.x-view.player.x)*weight,z:c.z+(seat.z-view.player.z)*weight,
        yaw:c.yaw+yawOffset*weight,pitch:Math.max(-1.1,Math.min(1.28,(c.pitch||0)+pitchOffset*weight))};
      if(inBed)roomAnchor={x:view.player.x+(seat.x-view.player.x)*weight,z:view.player.z+(seat.z-view.player.z)*weight,
        // Sight starts just above the reclining character, below the suspended bedside lamp.
        restEyeY:137-47*weight};
    }
    // Preserve portrait framing. Above 3:2 keep the vertical frustum instead of
    // narrowing it with W; wider canvases reveal more scenery on either side.
    // The existing off-axis horizon/feet anchors provide the box-garden view.
    // Do not add pitch: that pushes the horizon above a short landscape canvas.
    camera.near=20;
    const distance=o.home ? c.dist : c.fishDistance??M.CAM_PROFILES.default.dist;
    const height=o.home ? c.height : M.CAM_PROFILES.default.height;
    const coastalView = !o.home && (world.regionId === 'sea' || world.regionId === 'jungle');
    const waterProfile=view.diving ? 1-view.diving.depth/view.diving.span : coastalView?1:0;
    const F = Math.min(W, H * 1.5) * (.95+.08*waterProfile), HOR = Math.round(H * (HOR_BASE + 0.07 * ((height || 1) - 1)));
    const camH = (FEET_FRAC + (.76-FEET_FRAC)*waterProfile - HOR / H) * H * distance / F;
    const Hv = 2 * Math.max(HOR, H - HOR);
    camera.fov = (2 * Math.atan((Hv / 2) / F)) * 180 / Math.PI; camera.aspect = W / Hv;
    camera.setViewOffset(W, Hv, 0, Hv / 2 - HOR, W, H);
    const sinY = Math.sin(c.yaw), cosY = Math.cos(c.yaw);
    // Terrain v1: カメラは player の 足もとの 高さに ついていく(ゆっくり。段で カメラが はねない)
    const pyT = view.player.deckHeight ?? (built.terr ? built.terr.walkY(view.player.x, view.player.z) : 0);
    built.camY = built.camY == null || view.gondolaProgress!=null ? pyT : built.camY + (pyT - built.camY) * 0.15;
    camera.position.set(c.x - sinY * distance, camH + built.camY, -(c.z - cosY * distance)); camera.rotation.set(0, -c.yaw, 0);
    if(o.home)configureHomeCamera(camera,W,H,world.homeCamera);
    else {
      const pitch = c.pitch || 0, vertical = camH - M.ACTOR_SIZE * .5;
      const boom = distance * (1 + Math.max(0,pitch-.6)*1.5);
      const radius = Math.max(camera.near, boom * Math.cos(pitch) - vertical * Math.sin(pitch));
      camera.position.set(c.x - sinY * radius, built.camY + M.ACTOR_SIZE * .5 + vertical * Math.cos(pitch) + boom * Math.sin(pitch), -(c.z - cosY * radius));
      const inShaft=view.diving && view.diving.progress>=.16 && view.diving.progress<=.81;
      if (built.terr && !inShaft) camera.position.y = Math.max(camera.position.y, built.terr.walkY(camera.position.x, -camera.position.z) + camera.near);
      camera.rotation.set(-pitch, -c.yaw, 0, 'YXZ');
      const occupiedCoast=world.regionId==='sea' && world.harbour?.artStudy?.harborLife;
      let roomEye=null,roomId=null;
      if(occupiedCoast && !view.sailing && !view.diving){
        for(const {interior} of built.roomRoofs){
          if(!interior)continue;
          roomEye=coastalRoomEye(interior,roomAnchor,c.yaw,pitch,eyeInRoom,!!world.harbour.artStudy.coastLiving);
          if(roomEye){roomId=interior.spot;break;}
        }
        const court=world.harbour.artStudy.beaconCourt;
        if(!roomEye && court){
          roomEye=keeperRoomEye(court,built.terr.surfaceY(court.x,court.z),view.player,c.yaw,pitch,eyeInRoom);
          if(roomEye)roomId='keeper';
        }
        if(!roomEye && built.coast?.shedRoom){
          roomEye=coastalRoomEye(built.coast.shedRoom,view.player,c.yaw,pitch,eyeInRoom,!!world.harbour.artStudy.coastLiving);
          if(roomEye)roomId='auction';
        }
      }
      for(const {f,roof} of built.roomRoofs){
        const inside=Math.abs(view.player.x-f.x)<=f.width/2 && Math.abs(view.player.z-f.z)<=f.depth/2;
        roof.visible=occupiedCoast || !inside || camera.position.y+camera.near<roof.position.y-6;
      }
      built.coastRoom=roomId;
      if(roomEye){
        const t=roomEye.blend;
        camera.position.x+=(roomEye.x-camera.position.x)*t;
        camera.position.y+=(roomEye.y-camera.position.y)*t;
        camera.position.z+=(roomEye.z-camera.position.z)*t;
        camera.near+=(roomEye.near-camera.near)*t;
        // The wider indoor lens preserves a usable view of the counter and
        // character as the actual wall limits the available camera distance.
        const focal=F+(Math.min(W,H*1.5)*roomEye.focal-F)*t;
        camera.fov=2*Math.atan((Hv/2)/focal)*180/Math.PI;
        built.foregroundNear=null;
        built.boomLength=Math.hypot(view.player.x-camera.position.x,view.player.z+camera.position.z,
          camera.position.y-pyT-M.ACTOR_SIZE*.5);
      }else if(!inShaft)clipForeground(built,view.player,pyT,now ?? t0,c===view.camera);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(o.home)alignHomeGround(camera,W,H,view.homeGroundY);
    // ひかり(時間・天気・場所の きぶん)。2D の TIME_LIGHT / WEATHER_LIGHT を そのまま つかう
    const baseTL = M.TIME_LIGHT[env.time] || M.TIME_LIGHT.day, TL=o.home&&world.homeSky?{...baseTL,sky:world.homeSky}:baseTL, wl = M.WEATHER_LIGHT[env.weather] || 1;
    const light = Math.max(0.35, TL.light * wl * (mood.light || 1));
    built.hemi.intensity = 1.2 * light; built.sun.intensity = 1.55 * light * (env.weather === 'sunny' ? 1 : 0.6); built.amb.intensity = 0.22 * light;
    built.hemi.color.set(TL.sky[1]); built.sun.color.set(TL.tint);
    if (built.atmosphere) {
      if (world.landscapeWeight) world.biomeMix = world.landscapeWeight(view.player.x,view.player.z);
      const air = built.atmosphere.update(env, now || 0, camera, built.sun, animLv, qa?.state);
      built.air = air;
      built.wetland?.(air,built.atmosphere.clock.value,env,view.player,camera);
      built.ferry?.islandFringe?.(view.player,env,air,built.atmosphere.clock.value);
      const lakeSurface=built.water.lakeSurface?.userData;
      if(lakeSurface?.lakeClock){
        lakeSurface.lakeClock.value=built.atmosphere.clock.value;
        lakeSurface.lakeWind.value=air.wind;
      }
      built.coast?.update?.(air,built.atmosphere.clock.value,view.player,env);
      built.coast?.seatCompanions?.(view.player,view.party||[]);
      if(built.coast?.scenery){
        const coastSun=built.coast.scenery(air,built.atmosphere.clock.value,env,view.player,camera);
        built.hemi.color.set(env.time==='night'?'#839cc5':'#cfe5f3');
        built.hemi.groundColor.set('#bda88a');
        built.hemi.intensity*=.88;built.sun.intensity*=1.28;
        if(built.coast.harborLife && env.time==='evening'){
          // A warm, low key and cool overhead fill reach the shop, trees and pet together.
          const clear=1-Math.min(1,air.cover);
          built.hemi.color.lerp(TMPC.set('#b6c8e0'),clear);
          built.hemi.groundColor.lerp(TMPC.set('#f2bd91'),clear);
          built.hemi.intensity*=1-.05*clear;
          built.amb.intensity*=1-.14*clear;
          built.sun.color.lerp(TMPC.set('#ffda9f'),clear);
          built.sun.position.copy(coastSun);
          built.sun.intensity*=1+.40*clear;
        }
        if(built.sun.castShadow){
          const subject=built.sun.target.position;
          const snapX=Math.round(view.player.x/96)*96,snapZ=-Math.round(view.player.z/96)*96;
          if(subject.x!==snapX || subject.z!==snapZ || built.shadowTime!==env.time){
            built.sun.shadow.needsUpdate=true;built.shadowTime=env.time;
          }
          subject.set(snapX,pyT,snapZ);
          built.sun.position.multiplyScalar(2100).add(subject);
        }
      }
      built.leaves(view,built.terr,air,now,animLv,(mood.anim || built.motion?.[0]) === 'leaves' && env.season !== 'winter');
      built.roofSnow.value = roofSnowDepth(built.climate, env.season, air.layers.precipitation);
      built.sun.intensity *= 1 - 0.35 * air.cover;
    }
    // そら: 2D と おなじ 2 色の たてグラデーション。きり: 地平の いろに 場所の きぶんの いろ(mood.tint)を まぜる
    const skyKey = TL.sky[0] + TL.sky[1];
    if (built.skyKey !== skyKey && !(built.prof && built.prof.underwater)) { built.skyKey = skyKey; if (built.skyTex) built.skyTex.dispose(); built.skyTex = skyTexture(TL.sky[0], TL.sky[1]); if(o.home&&world.homeIsland){const c=doc.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.drawImage(built.skyTex.image,0,0,c.width,c.height);built.skyTex.image=c;g.fillStyle='#f5e9cb';for(let i=0;i<72;i++){g.globalAlpha=.3+hash01('home-star-a'+i)*.7;g.fillRect(hash01('home-star-x'+i)*c.width,hash01('home-star-y'+i)*c.height,1.2,1.2);}g.globalAlpha=1;built.skyTex.needsUpdate=true;} built.sc.background = built.skyTex; }
    const fogC = FOGC.set(TL.sky[1]);
    if (mood.tint) fogC.lerp(TMPC.setRGB(mood.tint[0] / 255, mood.tint[1] / 255, mood.tint[2] / 255), 0.35 + (mood.tintAmt || 0));
    fogC.multiplyScalar(Math.min(1, 0.6 + light * 0.4));
    built.sc.fog.color.copy(fogC);
    const fogK = env.weather === 'rain' || env.weather === 'snow' ? 0.6 : 1;
    // きり = 遠近感(いろが 地平の いろに ちかづく)。ちかくは かけない(1400 まで)。かたい 物の 透明度は きょりで かえない
    // corridor(v2 F3): きりは 出発 → 到着 の profile を すすみぐあい(world.progress)で まぜる。地面の いろは world.setProgress の もの
    let pf = built.prof || {}, fr = pf.fog || [1400, 3800 + 1400 * (world.view || 1)];
    if (world.corridor) {
      built.refreshGround();
      const A = (M.REGION3D && M.REGION3D[world.chartFrom]) || {}, B = (M.REGION3D && M.REGION3D[world.corridorTo]) || {}, t = world.progress || 0;
      const fa = A.fog || fr, fb = B.fog || fr;
      fr = [fa[0] + (fb[0] - fa[0]) * t, fa[1] + (fb[1] - fa[1]) * t];
      pf = t < 0.5 ? A : B;
    }
    if (pf.fogColor) fogC.lerp(TMPC.set(pf.fogColor), pf.underwater ? 0.85 : 0.5);
    if (built.atmosphere) fogC.lerp(TMPC.set(TL.sky[1]), 0.94);
    if(world.hinterland){
      const upland=world.hinterland.mask(view.player.x,view.player.z)*smoothT(290,730,camera.position.y);
      const horizon=env.time==='night'?'#222b3d':env.time==='evening'?'#dfa283':env.time==='morning'?'#cdafa0':'#b1b8c5';
      fogC.lerp(TMPC.set(horizon),upland*.88);
    }
    built.sc.fog.color.copy(fogC);
    // v2(F1): きりの 遠端は かならず player までの きょり + 900 より 遠く(雨 × 地区の mood.fog で 遠端が player の 手前に 来て、
    // player の まわりが きりの いろ 1 色に なって いた)。近端も player より 手前には しない
    const playerDist = Math.hypot(camera.position.x - view.player.x, camera.position.y, camera.position.z + view.player.z);
    built.sc.fog.near = Math.max(fr[0] * fogK, playerDist * 0.9); built.sc.fog.far = Math.max(fr[1] * fogK / (1 + (mood.fog || 0) * 3), playerDist + 900);
    if (pf.underwater) { if (!(built.sc.background && built.sc.background.isColor)) built.sc.background = new THREE.Color(); built.sc.background.copy(fogC); built.hemi.intensity *= 0.7; built.sun.intensity *= 0.4; built.amb.intensity *= 0.6; }
    // 季節: 広葉樹の 葉の いろ(大木の かんむり も)。Geometry pass(季節の 監査): 地域の seasons3d が ある ところ(山)は 季節で 地面の いろ を かえ、
    // 冬 / 雪の 日は 雪(地面・がけの 上・こけ・屋根・針葉樹 が 白く、花は かくす)
    // 2D の 正本(meguru.js の pinewall / peak): 針葉樹の 雪 = ゆき の 地域 か 冬、山の 頂の 雪 = ゆき の 地域 か 冬 か 雪の 日。
    // deepsea / star_stop は 地表の 季節 なし(2D の hasSurfaceSeasons)= 季節で かえない
    const rid = built.rid, surf = rid !== 'deepsea' && rid !== 'star_stop';
    const sk = surf ? env.season || 'summer' : 'summer', SS = built.prof && built.prof.seasons3d, snowy = !!(SS && (sk === 'winter' || env.weather === 'snow'));
    const coneSnow = rid === 'snow' || sk === 'winter', peakSnow = coneSnow || env.weather === 'snow';
    const snowyFloor = !!(built.atmosphere && built.roofSnow.value > 0);
    const skey = sk + (snowyFloor ? ':frost' : '') + (snowy ? ':snow' : '') + (coneSnow ? ':c' : '') + (peakSnow ? ':p' : '');
    if (built.seasonKey !== skey) {
      built.seasonKey = skey;
      if (built.meshes.winterBough) built.meshes.winterBough.visible = sk === 'winter' || sk === 'spring';
      if (built.meshes.snowcone) built.meshes.snowcone.visible = coneSnow;
      if (built.meshes.snowcap) built.meshes.snowcap.visible = peakSnow;
      for (const k of CROWN_SHAPES) {
        const m = built.meshes[k]; if (!m) continue;
        const cs = m.userData.colors, aut = sk === 'autumn' && cs;
        if (cs) { m.instanceColor.array.set(aut ? cs.autumn : cs.base); m.instanceColor.needsUpdate = true; }
        const crowns = built.inst[k];
        if (crowns) {
          const size = sk === 'winter' ? .012 : sk === 'spring' ? .68 : sk === 'autumn' ? .88 : 1;
          let changed = false;
          for (let i = 0; i < crowns.length; i++) {
            const it = crowns[i];
            if (!it.seasonalRadius || it.sx === size * it.seasonalRadius) continue;
            it.sx = it.sz = size * it.seasonalRadius;
            it.sy = size * it.seasonalHeight;
            // Keep an occluder's zero matrix until the existing fade transition restores it.
            m.getMatrixAt(i, tmp.matrix);
            if (tmp.matrix.elements[15] && tmp.matrix.determinant() !== 0) {
              tmp.position.set(it.x, it.y, it.z); tmp.rotation.set(0, it.ry, 0);
              tmp.scale.set(it.sx, it.sy, it.sz); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix);
              changed = true;
            }
          }
          if (changed) m.instanceMatrix.needsUpdate = true;
        }
        // 秋は instance の いろ(葉の palette の かんむり)= tint は かけない(ジャングル / 色つきの 木は 秋も もとの いろ)。春 / 冬は 葉の tint。小さな かんむりは tint なし
        m.material.color.set(sk === 'autumn' || k === 'crownSmall' ? SEASON_CROWN.summer : SEASON_CROWN[sk] || SEASON_CROWN.summer);
      }
      if (built.meshes.cone) built.meshes.cone.material.color.set(SEASON_CONIFER[sk] || SEASON_CONIFER.summer);   // 雪は 段の ぼうし(snowcone)で。段 そのものは みどりの まま(2D と おなじ)
      if (!SS && built.atmosphere && ['cool-wet', 'temperate'].includes(built.climate)) {
        const wooded = built.climate === 'cool-wet';
        const winterFloor = wooded ? ['#96947d', '#6a6858'] : null;
        const autumnFloor = wooded ? ['#a19c68', '#876c50'] : null;
        built.setGroundColors(snowyFloor ? ['#e6e9e5', '#c4d4da']
          : sk === 'winter' ? winterFloor : sk === 'autumn' ? autumnFloor : null);
      }
      const dormant = snowyFloor || snowy || (sk === 'winter' && ['temperate','cool-wet','alpine','subarctic'].includes(built.climate));
      for (const k of ['petal','flowerStem','flowerCenter']) if (built.meshes[k]) built.meshes[k].visible = !dormant;
      if (built.meshes.blade) built.meshes.blade.material.color.set(dormant ? '#a59e84' : '#5aa34c');
      if (SS) {
        built.setGroundColors(snowy ? SS.winter : SS[sk] || null);
        for (const k of ['cliff', 'mound']) if (built.meshes[k]) built.meshes[k].material.color.set(snowy ? '#eef2f6' : '#c4c1b8');
        if (built.meshes.moss) built.meshes.moss.material.color.set(snowy ? '#f6f9fc' : '#5f8c46');
        for (const k of ['roof4', 'roof6', 'gable']) if (built.meshes[k]) built.meshes[k].material.color.set(snowy ? '#f4f7fa' : '#ffffff');
        for (const k of ['blade']) if (built.meshes[k]) built.meshes[k].visible = !snowy;   // 雪の 上の 花 / 草の ほ は かくす
      }
    }
    // 立て看板は カメラの むきが かわった ときだけ むきなおす
    if (built.lastYaw === null || Math.abs(built.lastYaw - c.yaw) > 0.004) {
      built.lastYaw = c.yaw;
      for (const m of built.boards) {
        m.userData.list.forEach((it, i) => { tmp.position.set(it.x, (it.y || 0) - 0.02 * it.h, it.z); tmp.rotation.set(0, -c.yaw, 0); tmp.scale.set(it.w * m.userData.aspect / 1.04, it.h, 1); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
        m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
      }
    }
    // たきの 水: ながれ・あわ・しぶき(うごきを へらす 設定では とめる)
    if (animLv > 0) {
      const time = (now || 0) / 1000; built.anim.fall.offset.y = (time * 0.9) % 1; built.anim.foam.opacity = 0.6 + 0.1 * Math.sin(time * 3.1); built.anim.mist.opacity = 0.22 + 0.06 * Math.sin(time * 1.7); built.anim.spark.opacity = 0.7 + 0.25 * Math.sin(time * 2.6);
      const s = built.atmosphere?.flow ?? time;
      // Water v2: 川は ながれ(v を ずらす)、海は 岸へ よせる 波(u を ずらす)+ 岸の あわの 明滅。頂点の simulation は しない(かるい material の アニメ だけ)
      for (const a of built.waterAnim) { if (a.map) { a.map.offset.x = (s * a.dx) % 1; a.map.offset.y = (s * a.dy) % 1; } if (a.foam) a.foam.opacity = 0.42 + 0.2 * (built.atmosphere?.pulse.value ?? Math.sin(s * 1.9)); }
    }
    if(built.ferry?.updatePassage && built.air)built.ferry.updatePassage(view,camera,built.air,built);
    // キャラ
    for (const m of built.actors.values()) m.visible = false;
    built.shadows.count = 0;
    const charLight = Math.min(1, 0.45 + light * 0.6);
    const player = view.player;
    const gesture=world.harbour?.artStudy?.coastLiving && !view.sailing?.passage && !view.diving
      ? sampleCoastGesture(player,t0,animLv===0) : null;
    const farCull = 2600;
    actorFrame++;
    if (C3.on) loadChar3d();
    const cp = ensurePresenter(scene);
    const dt = cp ? cp.beginFrame(now || 0) : 0;
    const near3d = 1500;
    const ci = (a, isP) => {
      if(!cp)return null;
      try{
        const info=charInfo(a,isP,dt);
        if(info && isP && (a.coastBedRest || a.coastMealUntil)){
          applyCoastActivityPose(info,a,now||0);
        }
        if(info && isP && gesture)coastGestureExpression(info,gesture);
        if(info && view.diving && !view.diving.reduced && (isP || (view.party||[]).includes(a))){
          info.moving=true;info.dt*=.55; // The existing four-leg rig uses a slow paddling stroke.
        }
        return info;
      }catch(_){return null;}
    };
    for (const a of view.party || []) placeActor(built, actorMesh(built, a), a, 0, c.yaw, charLight, null, cp, ci(a, false));
    for (const a of view.residents || []) { const d = Math.hypot(a.x - player.x, a.z - player.z); if (d < farCull) placeActor(built, actorMesh(built, a), a, 0, c.yaw, charLight, null, cp, d < near3d ? ci(a, false) : null); }
    const pg = typeof o.playerGlyph === 'function' ? o.playerGlyph() : '🐣';
    if(player.coastMealUntil && player.coastMealUntil>(now||0) && player.coastMealUntil!==built.coastMealSeen && cp){
      cp.react(player,'hop');
      built.coastMealSeen=player.coastMealUntil;
    }
    const pm = actorMesh(built, player);
    placeActor(built, pm, player, 0, c.yaw, charLight, glyphTexture(pg, o.wrapCtx || null, 'p'), cp, ci(player, true),gesture);
    if(rodScene?.active)rodScene.fitRodGrip?.(cp?.instanceOf(player));
    if(cp && (built.coast?.harborLife && built.sun.castShadow || built.ferry?.updatePassage && view.sailing?.passage)){
      const holder=cp.instanceOf(player)?.holder;
      if(holder && !holder.userData.coastCasts){
        // The coast's raking light should graze the coat and ears. Preserve
        // the rig, vertex palette, face atlas and every home material.
        if(!built.coatMaterial && world.harbour?.artStudy?.coastLiving){
          built.subjectField=subjectLightField(THREE);built.pawContacts=walkingPawContacts(THREE);built.coatMaterial=built.subjectField.material;
          built.disposables.push(built.coatMaterial);
        }
        if(!built.coatMaterial){
          const coat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,side:THREE.DoubleSide});
          const coatSun={value:new THREE.Vector3()}, coatWarmth={value:0};
          built.coatSun=coatSun;built.coatWarmth=coatWarmth;
          coat.onBeforeCompile=shader=>{
            shader.uniforms.coatSun=coatSun;shader.uniforms.coatWarmth=coatWarmth;
            shader.fragmentShader='uniform vec3 coatSun; uniform float coatWarmth;\n'+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              #ifdef USE_COLOR
                float furEdge=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
                vec3 sunInView=normalize(mat3(viewMatrix)*coatSun);
                float wrapped=.5+.5*dot(normalize(vNormal),sunInView);
                // Backlight passes through the fringe; sandy ground bounces a little light into the shaded coat.
                totalEmissiveRadiance+=vColor.rgb*(.075+.12*furEdge+coatWarmth*vec3(.23,.16,.08)*(.32+wrapped));
                totalEmissiveRadiance+=vec3(.38,.16,.034)*coatWarmth*furEdge*wrapped;
              #endif`);
          };
          coat.customProgramCacheKey=()=>'coastal-coat-2';built.coatMaterial=coat;built.disposables.push(coat);
        }
        holder.traverse(node=>{
          if(!node.isMesh || node.material.transparent)return;
          node.castShadow=true;
          if(node.material.customProgramCacheKey?.()==='c3d-selflit' && !node.name.startsWith('face:') &&
              !node.material.map && node.material.emissive?.getHex()===0){
            node.material=built.coatMaterial;
            if(built.subjectField)node.receiveShadow=true;
          }
        });
        holder.userData.coastCasts=true;built.sun.shadow.needsUpdate=true;
      }
      // The dog, lantern posts and stall share one light direction. Reuse the
      // shadow map at rest and bound its refresh rate while walking.
      built.subjectField?.update(world.harbour?.facilities||[],player,env,built.air,built.sun);
      if(built.coatSun){
        built.coatSun.value.subVectors(built.sun.position,built.sun.target.position).normalize();
        built.coatWarmth.value=env.time==='evening'?1-Math.min(1,built.air.cover):0;
      }
      const last=built.shadowPose;
      if(holder && (!last || (t0-last.t>135 && (Math.hypot(player.x-last.x,player.z-last.z)>8 ||
          Math.cos((player.heading||0)-last.h)<.965)))){
        built.sun.shadow.needsUpdate=true;
        built.shadowPose={x:player.x,z:player.z,h:player.heading||0,t:t0};
      }
    }
    if(o.home){pm.visible=false;pm.userData.seen=actorFrame;built.shadows.count=0;}
    if (cp) cp.endFrame();
    if(built.passageCover===1 && flags.get('coastStreaming')!=='blocking'){
      // Land is beyond the opaque open-water horizon. Rendering the entire
      // newly loaded shore here wastes shader/instance uploads on that frame.
      camera.layers.set(1);
      for(const actor of [player,...(view.party||[])]){
        const sprite=built.actors.get(actor),holder=cp?.instanceOf(actor)?.holder;
        sprite?.layers.enable(1);
        if(holder && !holder.layers.isEnabled(1))holder.traverse(part=>part.layers.enable(1));
      }
    }
    // Independent cleanup for 2D fallback billboards and 3D presenter instances.
    for (const [a, m] of built.actors) if (m.userData.seen !== actorFrame) { built.sc.remove(m); m.material.dispose(); built.actors.delete(a); }
    built.shadows.instanceMatrix.needsUpdate = true;
    if (fade || built.hidden.size) fadeOccluders(built, camera.position.x, -camera.position.z, fade && !o.home ? player : null, camera.position.y - pyT, view.frame || 0);
    // player の 絵が この frame で 見えるか(F1)。座標に いる のに 描かれない なら perf 表示 と stats に 出る(frame ごとに 判定)
    playerVis = activeActorVisible(cp, player, pm, built.sc.fog.far, playerDist, camera);
    if(built.rockBatches.length){
      rockProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const moved=!rockProjection.equals(previousRockProjection);
      if(moved){rockFrustum.setFromProjectionMatrix(rockProjection);previousRockProjection.copy(rockProjection);}
      for(const group of built.rockBatches)if(moved || group.dirty())group.update(rockFrustum);
    }
    if (diagOn) collectDiag(view);
    if (!playerVis.ok) playerMiss++;
    if (diag.on && (view.frame || 0) % 4 === 0) { diag.ray = rayProbe(built, player); diag.rayChecks++; if (!diag.ray.seen) diag.occlFrames++; }
    adaptDpr(now || 0);
    diag.frames++; diag.lastPlayer = player;
    if(o.home){
      if(built.homeWindowMaterial)built.homeWindowMaterial.emissiveIntensity=env.time==='night'?.85:env.time==='evening'?.4:0;
      built.aquatic?.update(view.homeLife,animLv>0?(now||0)/1000:built.livingClock.value);
      built.livingClock.value=animLv>0?(now||0)/1000:built.livingClock.value;
      for(const m of built.water.meshes)if(m.name.includes('river')||m.name.includes('creek'))m.material.userData.livingWater=built.livingClock;
      const wheelAngle=built.livingClock.value*.32;
      wheelRotation.setFromAxisAngle(wheelAxis,wheelAngle);
      for(const rf of built.homeWheels){
        const it=rf.it,m=built.meshes[rf.shape];if(!m)continue;
        wheelAxis.set(Math.cos(rf.angle),0,Math.sin(rf.angle));wheelRotation.setFromAxisAngle(wheelAxis,wheelAngle);
        tmp.position.set(it.x-rf.pivot.x,it.y-rf.pivot.y,it.z-rf.pivot.z).applyQuaternion(wheelRotation).add(new THREE.Vector3(rf.pivot.x,rf.pivot.y,rf.pivot.z));
        tmp.rotation.set(it.rx||0,it.ry||0,it.rz||0);tmp.quaternion.premultiply(wheelRotation);tmp.scale.set(it.sx,it.sy,it.sz);tmp.updateMatrix();
        m.setMatrixAt(rf.i,tmp.matrix);m.instanceMatrix.needsUpdate=true;
      }
      const car=(view.homeLife||[]).find(a=>a.kind==='car');
      for(const rf of built.homeCars){
        const it=rf.it,m=built.meshes[rf.shape];if(!m)continue;
        const angle=(car?.direction||1)*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle),dx=it.x-rf.origin.x,dz=it.z+rf.origin.z;
        tmp.position.set((car?.x||0)+cs*dx+sn*dz,it.y,-rf.origin.z-sn*dx+cs*dz);
        tmp.rotation.set(it.rx||0,it.ry+angle,it.rz||0);tmp.scale.set(car?it.sx:0,it.sy,it.sz);tmp.updateMatrix();
        m.setMatrixAt(rf.i,tmp.matrix);m.instanceMatrix.needsUpdate=true;m.frustumCulled=false;
      }
    }
    const beforeSubmit=renderer.info.render.frame;
    if(view.diving && reefModule){
      reefPassage??=reefModule.createReefPassage(THREE);
      const d=view.diving;
      const swimmers=[player,...(view.party||[])].map(a=>cp?.instanceOf(a)?.holder||built.actors.get(a)).filter(a=>a?.visible);
      const anchor={x:player.x-d.dx*(1-d.progress),z:player.z-d.dz*(1-d.progress),y:pyT};
      reefPassage.draw(renderer,camera,scene,swimmers,d,anchor,env,now||0);
    }else if(frameProbe){
      const probe=frameProbe,prepared=performance.now();
      probe.before(prepared);
      const submit=performance.now();
      try{renderer.render(scene,camera);}
      finally{probe.after(prepared-t0,performance.now()-submit,renderer.info.render,renderer.getPixelRatio());}
    }else{
      renderer.render(scene, camera);
    }
    if (gesture?.action && renderer.info.render.frame!==beforeSubmit) markCoastGestureDrawn(gesture);
    if(takePhoto){
      const complete=takePhoto;takePhoto=null;
      try{
        const paper=doc.createElement('canvas'),ratio=Math.min(1,640/Math.max(gl.width,gl.height));
        paper.width=Math.max(1,Math.round(gl.width*ratio));paper.height=Math.max(1,Math.round(gl.height*ratio));
        paper.getContext('2d').drawImage(gl,0,0,paper.width,paper.height);
        complete({
          picture:paper.toDataURL('image/jpeg',.82), env, catchPortrait:built.coast?.catchPortrait,
          x:view.sailing?.x??player.x, z:view.sailing?.z??player.z,
          chart:view.sailing?null:world.regionId+(world.hinterland?'-watershed':''),
          yaw:c.yaw, pitch:c.pitch
        });
      }catch{complete(null);}
    }
    drawOverlay(view, now);
    if (t0) { frameMs.push(performance.now() - t0); if (frameMs.length > 240) frameMs.shift(); }
  }

  // ---- 実機の しらべ もの(表情 QA などが setDiag(true) した ときだけ。ふだんは なにも しない) ----
  // 住民 1 体ごとに: どの え を たのんで いるか / decode / texture が GPU に あがったか / どの fallback か / material と visible / 視錐台の なかか
  let diagOn = false, lastDiag = null;
  const frustum = new THREE.Frustum(), pmat = new THREE.Matrix4();
  let glInfo = null;
  function glInfoOf() {
    if (glInfo) return glInfo;
    let gpu = '';
    try { const g = renderer.getContext(), ext = g.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(g.getParameter(g.RENDERER)); } catch (_) { /* しらべられない */ }
    glInfo = { webgl2: !!renderer.capabilities.isWebGL2, maxTex: renderer.capabilities.maxTextureSize, gpu: gpu.slice(0, 60), dpr: renderer.getPixelRatio() };
    return glInfo;
  }
  function collectDiag(view) {
    pmat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pmat);
    const rows = []; let visible = 0, inFrustum = 0, ready = 0;
    for (const a of view.residents || []) {
      const m = built.actors.get(a), s = M.spriteFor(a, 'front') || {}, tx = m ? m.userData.tex : null;
      const using = !tx ? 'none' : tx.solid ? 'solid' : tx.emoji ? 'glyph' : tx.asset === s.asset ? 'asset' : tx.asset === s.base ? 'base' : 'other';
      const sa = pngState.get(s.asset), sb = pngState.get(s.base);
      const up = !!(tx && tx.tex && renderer.properties.get(tx.tex).__webglTexture);
      const vis = !!(m && m.visible), fr = vis && frustum.intersectsObject(m);
      if (vis) visible++; if (fr) inFrustum++; if (up) ready++;
      rows.push({ key: a.key, asset: s.asset || null, base: s.base || null, using, assetState: sa ? sa.state : 'none', baseState: sb ? sb.state : 'none', px: sa ? sa.px : null,
        err: (sa && sa.err) || (sb && sb.err) || null, textureReady: up, map: !!(m && m.material.map), visible: vis, inFrustum: fr,
        dist: m ? Math.round(m.position.distanceTo(camera.position)) : null });
    }
    const pm = built.actors.get(view.player), ptx = pm ? pm.userData.tex : null;
    const pup = !!(ptx && ptx.tex && renderer.properties.get(ptx.tex).__webglTexture);
    const pvis = !!(pm && pm.visible), pfr = pvis && frustum.intersectsObject(pm);
    const playerDiag = { using: !ptx ? 'none' : ptx.solid ? 'solid' : ptx.emoji ? 'glyph' : ptx.asset ? 'asset' : 'other',
      textureReady: pup, map: !!(pm && pm.material.map), visible: pvis, inFrustum: pfr,
      dist: pm ? Math.round(pm.position.distanceTo(camera.position)) : null };
    const rect = (el) => { try { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.top)]; } catch (_) { return null; } };
    lastDiag = { residents: rows.length, meshes: built.actors.size, visible, inFrustum, textureReady: ready, rows, player: playerDiag, gl: glInfoOf(),
      fog: [Math.round(built.sc.fog.near), Math.round(built.sc.fog.far)], textures: renderer.info.memory.textures, layout: { gl: rect(gl), c2d: rect(canvas2d) }, glDisplay: gl.style.display || '' };
  }

  // カメラと player の あいだの かたい 物は すかす(2D の「てまえの 物は すける」と おなじ やくわり)。
  // InstancedMesh の その 物だけ 大きさ 0 に して、半透明の ghost を かわりに おく
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  let fade = false, animLv = 2, playerVis = { ok: true, why: '' }, playerMiss = 0;
  // 実機 診断(&perf=1 の ときだけ。production の UI には 出さない): ray で player が ほんとうに 見えて いるか・長い frame・解像度
  const diag = { frames: 0, lastPlayer: null, on: false, ray: { seen: 3, of: 3, blk: '' }, occlFrames: 0, rayChecks: 0, uploads: 0, longFrames: 0, adaptive: true, dprSteps: [] };
  // Geometry pass(HQ-1 / HQ-3): ①かわった instance だけ GPU へ(addUpdateRange。以前は 形 ごとの instance 全部 = 数千 × 64 byte を
  // すかしが 出入り する たびに 送り なおして いた → iPhone で カクつき)②線分の ふちで 出たり 入ったり しない ように、
  // いちど すかした 物は 線分から はずれて FADE_HOLD frame(≒ 0.1 秒)は すかした まま(ちらつきが 残像に 見える の を ふせぐ)
  // Geometry pass(HQ-1): 候補(pickOccluders = 円の 判定)の うち、カメラ → player の ray(足 / むね / あたま × 左 / 中 / 右)に
  // ほんとうに あたる 物 だけ すかす。円の 判定 だけ では 道の 両がわの ビル ぜんぶ が すけて、画面が 半透明の 箱で おおわれて いた(city で 131 ghost)
  const fadeTargets = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function rayHitsOccluder(b, oc) {
    for (const rf of oc.refs) {
      const m = b.meshes[rf.shape]; if (!m?.visible) continue;
      tmp.position.set(rf.it.x, rf.it.y, rf.it.z); tmp.rotation.set(rf.it.rx || 0, rf.it.ry, rf.it.rz || 0); tmp.scale.set(rf.it.sx, rf.it.sy, rf.it.sz); tmp.updateMatrix();
      probe.geometry = m.geometry; probe.material = m.material; probe.matrixWorld.copy(tmp.matrix);
      for (const tg of fadeTargets) { rdir.subVectors(tg, camera.position); const dist = rdir.length(); rdir.divideScalar(dist); rc.set(camera.position, rdir); rc.near = 0; rc.far = Math.max(0, dist - M.ACTOR_SIZE * 0.3); rayHits.length = 0; probe.raycast(rc, rayHits); if (rayHits.length) return true; }
    }
    return false;
  }
  function fadeOccluders(b, ex, ez, player, camH, frame) {
    const cand = pickOccluders(b.occluders, ex, ez, player, M.ACTOR_SIZE, camH), want = new Set();
    if (player && cand.size) {
      const S = M.ACTOR_SIZE, rx = Math.cos(camera.rotation.y) * S * 0.3, rz = -Math.sin(camera.rotation.y) * S * 0.3;   // カメラの 右
      const gy = b.terr ? b.terr.walkY(player.x, player.z) : 0;
      fadeTargets[0].set(player.x, gy + S * 0.2, -player.z); fadeTargets[1].set(player.x, gy + S * 0.55, -player.z); fadeTargets[2].set(player.x, gy + S * 0.9, -player.z);
      fadeTargets[3].set(player.x - rx, gy + S * 0.55, -player.z - rz); fadeTargets[4].set(player.x + rx, gy + S * 0.55, -player.z + rz);
      for (const oc of cand) if (rayHitsOccluder(b, oc)) want.add(oc);
    }
    for (const oc of want) oc.lastWant = frame;
    if (player) for (const oc of b.hidden) if (!want.has(oc) && frame - (oc.lastWant || 0) <= FADE_HOLD) want.add(oc);
    const dirty = new Set();
    const mark = (m, i) => { m.instanceMatrix.addUpdateRange(i * 16, 16); dirty.add(m); };
    for (const oc of b.hidden) if (!want.has(oc)) { for (const rf of oc.refs) { const m = b.meshes[rf.shape]; tmp.position.set(rf.it.x, rf.it.y, rf.it.z); tmp.rotation.set(rf.it.rx || 0, rf.it.ry, rf.it.rz || 0); tmp.scale.set(rf.it.sx, rf.it.sy, rf.it.sz); tmp.updateMatrix(); m.setMatrixAt(rf.i, tmp.matrix); mark(m, rf.i); } b.hidden.delete(oc); }
    for (const oc of want) if (!b.hidden.has(oc)) { for (const rf of oc.refs) { const m = b.meshes[rf.shape]; m.setMatrixAt(rf.i, ZERO); mark(m, rf.i); } b.hidden.add(oc); }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
    diag.uploads = dirty.size ? diag.uploads + 1 : diag.uploads;
    // ghost: pool の 契約は ghostPoolStep(使った ものだけ visible・1 frame 使わなければ scene から はずす)
    const wanted = [], refOf = new Map(), ocOf = new Map();
    for (const oc of b.hidden) for (const rf of oc.refs) { if (!b.meshes[rf.shape].visible) continue; const key = oc.ob.id + ':' + rf.shape + ':' + rf.i; wanted.push(key); refOf.set(key, rf); ocOf.set(key, oc); }
    b.ghostStat = ghostPoolStep(b.ghostPool, wanted, frame, {
      attach: (g) => { if (!g.mesh) { g.mesh = new THREE.Mesh(b.ghostGeo('box'), b.ghostMat.wbox); g.mesh.renderOrder = 2; } b.sc.add(g.mesh); },
      detach: (g) => { if (g.mesh) b.sc.remove(g.mesh); },
      dispose: (g) => { g.mesh = null; },
      place: (g, key) => { const rf = refOf.get(key), oc = ocOf.get(key), m = g.mesh; m.geometry = b.ghostGeo(rf.shape); m.material = ghostMatFor(b, rf, oc && (oc.vr > 160 || oc.top > 380)); m.position.set(rf.it.x, rf.it.y, rf.it.z); m.rotation.set(rf.it.rx || 0, rf.it.ry, rf.it.rz || 0); m.scale.set(rf.it.sx, rf.it.sy, rf.it.sz); },
    });
    for (const g of b.ghostPool) if (g.mesh) g.mesh.visible = g.visible;
  }

  // Geometry pass(2026-10-02・Human QA AD v1 HQ-1「残像」): すかしの ghost は もとの 物と おなじ いろ(material の いろ × instance の いろ)。
  // AD v1 で 葉 / 家 / かべの material を 白 + instance color に した ため、ghost が 白い 半透明の かたち に なり 残像に 見えて いた
  // 大きな 物(家・がけ・遺跡 など)の ghost は うすく(大きな 半透明の 面が 画面を おおって 残像に 見えない ように)
  function ghostMatFor(b, rf, big) {
    const im = b.meshes[rf.shape], base = b.ghostMat[rf.shape];
    if (!im || !base) return base;
    if (im.instanceColor) im.getColorAt(rf.i, col); else col.setRGB(1, 1, 1);
    col.multiply(im.material.color);
    const key = rf.shape + ':' + col.getHexString() + (big ? ':b' : '');
    let m = b.ghostTint.get(key);
    if (!m) { m = base.clone(); m.color.copy(col); m.opacity = big ? GHOST_OPACITY_BIG : GHOST_OPACITY; b.ghostTint.set(key, m); }
    return m;
  }
  // ray 診断(&perf=1): カメラ → player の 足 / むね / あたま の 3 本。かたちの 三角形に あたれば その 本は 見えない。
  // stats の「player ok」(立て看板が 描かれる か)と ちがい、人の 目で 見える か を はかる(Human QA HQ-2: stats ok でも 見えない)
  const rc = new THREE.Raycaster(), probe = new THREE.Mesh(), rayHits = [], rv = new THREE.Vector3(), rdir = new THREE.Vector3();
  probe.matrixAutoUpdate = false;
  function rayProbe(b, player) {
    const S = M.ACTOR_SIZE, cp = camera.position, hidden = new Set();
    for (const oc of b.hidden) for (const rf of oc.refs) hidden.add(rf.shape + ':' + rf.i);
    let seen = 0, blk = '';
    const gy = b.terr ? b.terr.walkY(player.x, player.z) : 0;
    for (const k of [0.25, 0.55, 0.85]) {
      rv.set(player.x, gy + S * k, -player.z); rdir.subVectors(rv, cp); const dist = rdir.length(); rdir.divideScalar(dist);
      rc.set(cp, rdir); rc.near = 0; rc.far = Math.max(0, dist - S * 0.35);
      let hit = '';
      for (const [shape, i] of rayCandidates(b.rayGrid, cp.x, cp.z, rv.x, rv.z)) {
        if (hidden.has(shape + ':' + i)) continue;
        const m = b.meshes[shape], it = b.inst[shape] && b.inst[shape][i]; if (!m?.visible || !it) continue;
        tmp.position.set(it.x, it.y, it.z); tmp.rotation.set(it.rx || 0, it.ry, it.rz || 0); tmp.scale.set(it.sx, it.sy, it.sz); tmp.updateMatrix();
        probe.geometry = m.geometry; probe.material = m.material; probe.matrixWorld.copy(tmp.matrix);
        rayHits.length = 0; probe.raycast(rc, rayHits);
        if (rayHits.length) { hit = shape; break; }
      }
      if (hit) blk = hit; else seen++;
    }
    return { seen, of: 3, blk };
  }
  // 解像度の 自動調整(Human QA HQ-3 カクつき): 90 frame の 間かくの 中央値が 22ms を こえたら pixelRatio を 0.25 さげる(1.5 まで・上げなおさない)。
  // 透明 fade は つかわない。headless の しゃしんは setAdaptiveDpr(false) で 固定
  const gapsA = []; let lastNow3 = 0;
  function adaptDpr(now) {
    if (lastNow3) { const g = now - lastNow3; if (g > 50 && g < 1000) diag.longFrames++; if (diag.adaptive && g > 0 && g < (mobileBudget?1000:250)) gapsA.push(g); }
    lastNow3 = now;
    const harborLife=built?.coast?.harborLife;
    if (!diag.adaptive || gapsA.length < (mobileBudget ? 24 : harborLife ? 36 : 90)) return;
    const xs = gapsA.splice(0).sort((a, b) => a - b), med = xs[xs.length >> 1], dpr = renderer.getPixelRatio();
    const nd=walkPixelRatio(dpr,med,harborLife,mobileBudget);
    if(nd<dpr){renderer.setPixelRatio(nd);renderer.setSize(W,H,false);diag.dprSteps.push(nd);}
  }
  // うえの 2D canvas: 名まえ と ふきだし だけ(3D の いちを 画面に うつして えがく)
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, -z).project(camera); return v3.z > 1 ? null : { sx: (v3.x + 1) / 2 * W, sy: (1 - v3.y) / 2 * H }; }
  function drawOverlay(view, now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    // Geometry pass(天気の 監査): 3D でも 雨 / 雪 の つぶ を 画面に(2D では 2D の canvas が えがく。3D では なかった)。うごきを へらす 設定では 出さない
    const wx = built.air ? built.air.layers.precipitation : o.home && view.env && view.env.weather, under = built && built.prof && built.prof.underwater;
    if (!built.atmosphere && animLv > 0 && !under && (wx === 'rain' || wx === 'snow')) {
      const t = (now || 0) / 1000, n = wx === 'rain' ? 70 : 55;
      ctx.save();
      if (wx === 'rain') { ctx.strokeStyle = 'rgba(210,225,245,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < n; i++) { const x = (hash01('rx' + i) * W + t * 60) % W, y = (hash01('ry' + i) * H + t * 900) % H; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); } ctx.stroke(); }
      else { ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < n; i++) { const x = (hash01('sx' + i) * W + Math.sin(t * 0.8 + i) * 14) % W, y = (hash01('sy' + i) * H + t * (40 + hash01('sv' + i) * 40)) % H, r = 1.4 + hash01('sr' + i) * 1.8; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } }
      ctx.restore();
    }
    // 季節の はっぱ / はなびら(2026-10-02・2D の 正本 ambLayer 'leaves' と おなじ いろ と かず: 春 = もも、夏 = みどり、秋 = だいだい、冬 = かれ色)。
    // 地区の mood.anim(なければ 地域の motion の 1 つめ)が leaves の とき だけ(2D と おなじ: 段で かず だけ かわる)
    const amb = (view.mood && view.mood.anim) || (built && built.motion && built.motion[0]) || null;
    if (!built.leaves && !under && amb === 'leaves') {
      const sk = view.env && view.env.season, n = LEAF_N[animLv] || 0, t = (now || 0) * 0.001, nw = now || 0;
      ctx.save(); ctx.fillStyle = sk === 'autumn' ? 'rgba(226,150,70,1)' : sk === 'spring' ? 'rgba(255,200,215,1)' : sk === 'winter' ? 'rgba(198,202,180,1)' : 'rgba(150,196,110,1)';
      for (let i = 0; i < n; i++) {
        const y = ((i * 137 + nw * (0.10 + (i % 4) * 0.035) * 1.2) % (H + 60)) - 30, x = (((i * 211 + (built.atmosphere?.screenDrift || 0) * 18 + Math.sin(t * (0.7 + (i % 3) * 0.2) + i) * 34) % (W + 40)) + W + 40) % (W + 40) - 20, r = 3 + (i % 3);
        ctx.globalAlpha = 0.26 + 0.3 * ((i % 4) / 3); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, Math.sin(t * 2 + i) * 1.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // こな雪(2D の ambLayer 'snow': ゆき の 地区。かぜに ながされて よこへ すべる。かず = 2D の 2 倍の 組)
    if (!under && amb === 'snow' && wx !== 'snow') {
      const m2 = (LEAF_N[animLv] || 0) * 2, t = (now || 0) * 0.001, nw = now || 0, wrap = (v, sp) => ((v % sp) + sp) % sp;
      ctx.save(); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < m2; i++) { const y = wrap(i * 89 + nw * (0.03 + (i % 5) * 0.012), H + 30) - 15, x = wrap(i * 173 + Math.sin(t * 0.6 + i) * 26 + nw * 0.012, W + 30) - 15; ctx.globalAlpha = 0.22 + 0.4 * ((i % 3) / 2); ctx.beginPath(); ctx.arc(x, y, 1.2 + (i % 3) * 0.7, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if(o.home)drawProjectedLife(ctx,view.homeLife,toScreen,built.livingClock.value*1000);
    const p0 = view.player;
    for (const a of [...(view.party || []), ...(view.residents || [])]) {
      const d = Math.hypot(a.x - p0.x, a.z - p0.z);
      if (d > 700) continue;
      const s = toScreen(a.x, M.ACTOR_SIZE * 1.05, a.z);
      if (!s) continue;
      ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      if (a.say && a.sayFor > 0) {
        const tw = Math.min(W * 0.7, ctx.measureText(a.say).width + 16);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(s.sx - tw / 2, s.sy - 30, tw, 24, 10) : ctx.rect(s.sx - tw / 2, s.sy - 30, tw, 24); ctx.fill();
        ctx.fillStyle = '#333'; ctx.fillText(a.say, s.sx, s.sy - 11);
      } else if (a === view.nearest && a.label) {
        // 2D と おなじ:いちばん ちかい 住人に 名まえ・していること
        const text = a.label + (a.behavior && M.VERBS && M.VERBS[a.behavior] ? '・' + M.VERBS[a.behavior] : '');
        ctx.font = 'bold 13px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(text, s.sx, s.sy - 3);
        ctx.fillStyle = '#fff'; ctx.fillText(text, s.sx, s.sy - 3);
      }
    }
  }

  function suspendShore(b) {
    const rodScene=b.travellingKit || b.coast;
    if(rodScene){rodScene.active=false;rodScene.setRodSceneActive?.(false);}
    // These Three resources retain their CPU arrays and decoded images after
    // dispose(). Only visible meshes upload them again on a return visit.
    charPresenter?.reset();
    for(const m of b.actors.values()){b.sc.remove(m);m.material.dispose();}
    b.actors.clear();
    const geometry=new Set(), textures=new Set();
    b.sc.traverse(mesh=>{
      if(mesh.isInstancedMesh)mesh.dispose();
      if(mesh.geometry)geometry.add(mesh.geometry);
    });
    for(const x of b.disposables){
      if(x?.isBufferGeometry)geometry.add(x);
      if(x?.isTexture)textures.add(x);
    }
    if(b.skyTex)textures.add(b.skyTex);
    for(const g of geometry)g.dispose();
    for(const t of textures)t.dispose();
    if(b.sun.castShadow){
      b.sun.shadow.dispose();b.sun.shadow.map=null;b.sun.shadow.mapPass=null;
    }
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
  }

  function disposeScene(b, retiringMaterials, suspended=false) {
    if (!suspended && charPresenter) charPresenter.reset();
    function dispose(resource) {
      if (retiringMaterials && resource.isMaterial) retiringMaterials.add(resource);
      else resource.dispose();
    }
    if(b.ferry)b.ferry.root.userData.retired=true;
    b.travellingKit?.controller.abort();
    b.coast?.controller.abort();
    if(b.sun.castShadow && renderer.shadowMap){if(!suspended)renderer.shadowMap.enabled=false;b.sun.shadow.dispose();}
    for (const m of b.actors.values()) { b.sc.remove(m); dispose(m.material); }
    for (const g of b.ghostPool) if (g.mesh) b.sc.remove(g.mesh);
    b.ghostPool.length = 0; b.hidden.clear();
    for (const m of b.ghostTint.values()) dispose(m); b.ghostTint.clear();
    for (const m of Object.values(b.meshes)) m.dispose();
    for (const m of b.boards) m.dispose();
    for (const m of b.water.meshes) b.sc.remove(m);
    b.shadows.dispose();
    if (b.skyTex) b.skyTex.dispose();
    for (const x of b.disposables) if (x && x.dispose) dispose(x);
  }
  return {
    get reefPassageReady(){return !!reefModule;},
    get reefPassageDepth(){return reefModule?.REEF_DROP ?? 0;},
    draw,prepareFerryGround, ferryChart:()=>passageChart,
    soundscape() {
      if(lastView?.sailing && built?.air) {
        const air=built.air,passage=lastView.sailing.passage;
        const wind=passage ? air.wind + (passage.wind-air.wind)*(built.passageCover||0) : air.wind;
        return {env:{...lastView.env,...qa?.state,region:"sea"},air:{...air,wind,water:1,engine:lastView.sailing.speed,shore:null}};
      }
      if (o.home || !built || !lastView) return null;
      const { env, world, player } = lastView;
      const air = built.air;
      const islandShore = world.regionId === 'jungle' && world.harbour && player.x < M.shoreX(world,player.z)+260;
      const fen=world.expeditionWetland?.section(player.z);
      const riparian=fen && Math.abs(fen.x-player.x)<fen.w+290;
      const upland=world.expeditionWetland?.region(player.x,player.z);
      const inlet=world.hinterland, inland=inlet && inlet.mask(player.x,player.z)>.55;
      const brook=inland && inlet.distance(player.x,player.z);
      const inlandRegion=inland && (inlet.survey.expeditionWetland.region(player.x-inlet.dx,player.z-inlet.dz)||
        (brook.d<brook.w+140?'river_lake':player.x>inlet.dx+190?'countryside':'forest'));
      const onPlateau=inlet?.dry?.weight(player.x,player.z)>.53;
      const town=inlet?.city,cityRegion=town && town.weight(player.x,player.z)>.55 &&
        (Math.abs(player.x-town.riverX(player.z))<town.riverWidth(player.z)+130?'river_lake':'city');
      const village=inlet?.valley?.weight(player.x,player.z)>.52;
      const region = (village?'home':null) || (onPlateau?'desert':null) || cityRegion || inlandRegion || upland || (riparian ? 'river_lake' : islandShore ? 'sea' : air?.region || world.regionId);
      let water = 1, waterPan;
      if (region === 'sea') {
        const bank = M.shoreX(world, player.z);
        if (bank != null) {
          water = waterPresence(Math.abs(player.x - bank));
          waterPan = .72 * Math.sign(bank - player.x) * Math.cos(lastView.camera.yaw);
        }
        const spring=world.tidalGrotto;
        if(spring){
          const dx=spring.x-player.x,dz=spring.z-player.z,d=Math.hypot(dx,dz);
          const atSpring=waterPresence(Math.max(0,d-spring.r));
          if(atSpring>water){
            water=atSpring;
            waterPan=.65*(dx*Math.cos(lastView.camera.yaw)-dz*Math.sin(lastView.camera.yaw))/Math.max(1,d);
          }
        }
      } else if (region === 'river_lake') {
        const stream = M.streamDist3d(world, player.x, player.z);
        const bank = M.shoreX(world, player.z);
        let distance = Math.min(stream.d - stream.w, bank == null ? Infinity : Math.abs(bank - player.x));
        for (const spot of world.spots) {
          if (spot.kind === 'water') distance = Math.min(distance, Math.hypot(player.x - spot.x, player.z - spot.z) - spot.r);
        }
        if(cityRegion==='river_lake')distance=Math.min(distance,Math.abs(player.x-town.riverX(player.z))-town.riverWidth(player.z));
        water = waterPresence(distance);
        if(cityRegion==='river_lake')waterPan=.68*Math.sign(town.riverX(player.z)-player.x)*Math.cos(lastView.camera.yaw);
        else if(riparian || inland)waterPan=.68*Math.sign((riparian?fen:inlet.section(player.z)).x-player.x)*Math.cos(lastView.camera.yaw);
      }
      if(lastView.diving){
        const d=lastView.diving,depth=Math.min(1,d.depth/d.span),surface=(1-depth)*(1-depth);
        return {env:{...env,region:depth<.36?'sea':'deepsea'},
          air:{...air,wind:(air?.wind||0)*surface,rain:(air?.rain||0)*surface,water:1-.76*depth,
            waterPan:0,shore:surface,engine:0}};
      }
      if(lastView.gondolaProgress!=null){
        const climb=lastView.gondolaProgress;
        return {env:{...env,region:climb>.72?'star_stop':region},
          air:{at:0,...air,wind:Math.min(1,(air?.wind||0)+.24*climb),water:water*(1-climb),waterPan,shore:null}};
      }
      return { env: { ...env, region }, air: { at: 0, wind: 0, rain: 0, ...air,
        water, waterPan, ...(built.coast?.fireLevel ? {campfire:built.coast.fireLevel} : {}), shore: region === 'sea' && built.atmosphere ? .5 + .5 * built.atmosphere.pulse.value : null } };
    },
    homeOcclusion(point){
      if(!o.home||!built)return [];
      const instances=[];
      for(const [shape,i]of rayCandidates(built.rayGrid,camera.position.x,camera.position.z,point.x,-point.z)){
        const it=built.inst[shape]?.[i],m=built.meshes[shape];if(!it||!m)continue;
        tmp.position.set(it.x,it.y,it.z);tmp.rotation.set(it.rx||0,it.ry,it.rz||0);tmp.scale.set(it.sx,it.sy,it.sz);tmp.updateMatrix();
        instances.push({geometry:m.geometry,matrix:tmp.matrix.clone()});
      }
      return projectHomeOcclusion(camera,W,H,instances,point);
    },
    // 隠す まえに 1 かい 全面を けす(隠れた canvas に まえの frame を のこさない。v2 F2)
    show(on) { if (!on && !lost) { try { renderer.clear(true, true, true); } catch (_) { /* context が ない */ } } gl.style.display = on ? '' : 'none'; if (on) place(); },
    resize(n) { ctx = n.ctx || ctx; W = n.W || W; H = n.H || H; renderer.setSize(W, H, false); place(); },
    capturePhoto() {
      if(takePhoto)return Promise.resolve(null);
      return new Promise(resolve=>{
        const done=frame=>{clearTimeout(timeout);resolve(frame);};
        const timeout=setTimeout(()=>{if(takePhoto===done){takePhoto=null;resolve(null);}},4000);
        takePhoto=done;
      });
    },
    fieldNotes() { return built?.coast?.notes?.entries() || []; },
    reliefHeight(x,z) { return built?.terr?.walkY(x,z) ?? 0; },
    coastFind(player) { return built?.coast?.near?.(player); },
    collectCoast(player) { return built?.coast?.collect?.(player); },
    stats() {
      const info = renderer.info, xs = frameMs.slice().sort((a, b) => a - b), pick = (q) => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(xs.length * q))] : 0);
      return { mode:renderer.software?'canvas-3d':'webgl', calls: info.render.calls, triangles: info.render.triangles, textures: info.memory.textures, geometries: info.memory.geometries,
        objects: built ? built.objects : 0, actors: built ? built.actors.size : 0, drawMsAvg: xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0, drawMsP95: pick(0.95), pixelRatio: renderer.getPixelRatio(),
        char3d: charPresenter && C3.on ? charPresenter.stats() : null,
        ferryCache:keepOppositeShore?{suspended:oppositeShore?1:0,restored:shoreRestores}:null,
        panorama:!!built?.coast?.scenery,
        cameraDistance: built?.boomLength,
        ...(built?.coastRoom ? {coastRoom:built.coastRoom,roomEye:[camera.position.x,camera.position.y,camera.position.z,camera.near]} : {}),
        coastArt: built?.coast ? {variant:built.coast.variant,state:built.coast.state,found:built.coast.found,grotto:!!built.coast.grotto} : null,
        ghosts: built ? Object.assign({ hiddenObjects: built.hidden.size, owners: [...built.hidden].map((oc) => oc.ob.id) }, built.ghostStat) : null,
        water: built ? { kind: built.water.kind, meshes: built.water.meshes.map((m) => m.name), ponds: built.water.ponds || 0 } : null,
        player: o.home ? { mode:'dom', pixelVisibility:'DOM_QA_REQUIRED', applicable:false } : Object.assign({ missFrames: playerMiss }, playerVis),
        diag: { on: diag.on, ray: diag.ray, occlFrames: diag.occlFrames, rayChecks: diag.rayChecks, uploads: diag.uploads, longFrames: diag.longFrames, dprSteps: diag.dprSteps.slice() } };
    },
    char3dChanged() { if (charPresenter) { charPresenter.reset(); charPresenter.setFaceMode(C3.faceMode); charPresenter.setHooks(C3.hooks); } },
    char3dReact(kind) { let n = 0; if (charPresenter) for (const a of [...(lastView ? [lastView.player] : []), ...((lastView && lastView.party) || [])]) if (charPresenter.react(a, kind)) n++; return n; },
    get charPresenter() { return charPresenter; },
    loseContext() { const ext = renderer.getContext().getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); },
    setOccluderFade(on) { fade = !!on; },
    setAnimLevel(v) { animLv = v; if (charPresenter) charPresenter.setAnimLevel(v); },
    setDiag(on) { diag.on = !!on; diagOn = !!on; if (!diagOn) lastDiag = null; },
    diag() { return lastDiag; },
    char3dChanged() { if (charPresenter) { charPresenter.reset(); charPresenter.setFaceMode(C3.faceMode); charPresenter.setHooks(C3.hooks); } },
    char3dReact(kind) { let n = 0; if (charPresenter) for (const a of [...(lastView ? [lastView.player] : []), ...((lastView && lastView.party) || [])]) if (charPresenter.react(a, kind)) n++; return n; },
    get charPresenter() { return charPresenter; },
    // QA: いまの カメラ と player で すぐ ray を しらべる(headless の walk audit 用)。frames = 描いた frame の 数
    probeNow() { return built && diag.lastPlayer ? Object.assign({ frames: diag.frames, ghosts: built.ghostStat.visible, hidden: built.hidden.size }, rayProbe(built, diag.lastPlayer)) : null; },
    measureFrames(probe) {
      if(flags.get('scene')!=='device' || flags.get('harborLife')!=='1' || !qa || frameProbe || lost || released)return null;
      probe.connect(renderer.getContext());frameProbe=probe;
      return ()=>{if(frameProbe===probe)frameProbe=null;};
    },
    frames() { return diag.frames; },
    triBreakdown() { if (!built) return null; const out = {}; for (const [k, m] of Object.entries(built.meshes)) { const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; out[k] = { inst: m.count, tri: n, total: n * m.count }; } return out; },
    setAdaptiveDpr(on) { diag.adaptive = !!on; },
    destroy() {
      try {

      reefPassage?.dispose();reefPassage=null;
      shoreHeadlands=null;
      boomMaterial.dispose();
      if(oppositeShore){disposeScene(oppositeShore.built,null,true);oppositeShore=null;}
      if (built) disposeScene(built);
      charPresenter = null;
      for (const t of texCache.values()) if (t && t.tex) t.tex.dispose();
      for (const st of pngState.values()) if (st.t && st.t.tex) st.t.tex.dispose();
      pngState.clear(); if (solidTex) { solidTex.tex.dispose(); solidTex = null; }
      texCache.clear();
      } finally { releaseRenderer(); }
    },
  };
  } catch (err) {
    try { releaseRenderer(); } catch (_) { /* preserve original initialization error */ }
    throw err;
  }
}
