import {stockTray} from './market-stock.mjs';
import { coastGrain } from './groves.mjs';

// Both work surfaces are on the existing sales counter. Its public side stays
// available for buying meals and for the fishmonger's stories throughout the day.
export const quayCookPlace=Object.freeze({across:97,depth:-114});

// All stations are on the dry, public side of the rear sill. A visitor
// can stop the cook on the way, or walk through the station she has left.
export function quayCookShift(){
  const state={x:quayCookPlace.across,z:quayCookPlace.depth,heading:0,step:0,walk:0,
    duty:'籠の取っ手を確かめる',resting:false,attending:false,loaded:false};
  let previous=null,workTime=0,received=false;
  return (seconds,env,round,visitorX=Infinity,visitorZ=Infinity)=>{
    const dt=previous===null?0:Math.min(.5,Math.max(0,seconds-previous));previous=seconds;
    const distance=Math.hypot(visitorX-state.x,visitorZ-state.z);
    state.attending=visitorZ<-92 && distance<(state.attending?78:64);
    if(!state.attending)workTime+=dt;
    const wet=['rain','storm','snow'].includes(env?.weather);
    const shelter=wet||env?.time==='night',landing=round?.phase==='landing',returning=round?.phase==='returning';
    let targetX=97,targetZ=-114;
    if(!landing)received=false;
    state.resting=false;
    if(state.loaded&&!landing){
      targetX=97;targetZ=-114;state.duty='魚を仕込み台へ届ける';
    }else if(landing||returning){
      targetX=51;targetZ=-113;state.duty=landing?'水揚げに籠を差し出す':'沖から帰ってくる漁船を見守る';
    }else if(shelter){
      targetX=7;targetZ=-113;state.duty=env?.time==='night'?'軒の明かりで手を休める':'雨宿りして籠の水を切る';state.resting=env?.time==='night';
    }else if(workTime%(env?.season==='winter'?52:41)<16){
      targetX=-5;targetZ=-114;state.duty='荷受け口で籠の水を切る';
    }else if(workTime%(env?.season==='winter'?52:41)>(env?.season==='winter'?43:32)){
      targetX=55;targetZ=-122;state.duty='ひと息ついて浜を見る';state.resting=true;
    }else state.duty=env?.time==='morning'?'朝のだし用に魚を選ぶ':'魚籠を仕込み台へ運ぶ';
    const dx=targetX-state.x,dz=targetZ-state.z,d=Math.hypot(dx,dz);
    const stride=state.attending?0:Math.min(d,dt*(wet?15:21));
    if(stride>.0001){
      state.x+=dx/d*stride;state.z+=dz/d*stride;state.step+=stride*.118;
      state.heading=Math.atan2(dx,dz);
    }
    if(landing&&!received&&round.delivery>=.42&&Math.hypot(state.x-51,state.z+113)<4){
      state.loaded=true;received=true;
    }else if(state.loaded&&!landing&&d<2&&!state.attending)state.loaded=false;
    state.walk+=(Number(stride>.0001)-state.walk)*(1-Math.exp(-dt*9));
    return state;
  };
}

const breamPlaces={
  basket:[4,85.6,39],  // the rim sits above the sloping ice bed
  tray:[-13,73.3,62]
};

export function fishmongerShift(T,seller){
  const fish=new T.Vector3().fromArray(breamPlaces.basket),hand=fish.clone(),target=new T.Vector3(),source=new T.Vector3(),reachFrom=new T.Vector3();
  const state={fish,hand,action:'入荷かごを整える',lookX:fish.x,lookZ:fish.z,serving:false,lift:0};
  let load='basket',job=null,started=0,previous=null,attending=false;
  return (time,environment,nearX,nearZ,round)=>{
    const hour=environment?.time||'day',inside=environment?.weather==='rain'||environment?.weather==='storm';
    const closing=inside||hour==='night'||hour==='evening';
    const unloading=round?.phase==='landing';
    const desired=unloading?'tray':closing?'basket':'tray';
    const atSeller=Math.hypot(nearX-seller.across,nearZ-seller.depth);
    const atCounter=Math.hypot(nearX+63,nearZ-104);
    const distance=Math.min(atSeller,atCounter);
    attending=distance<(attending?92:82);
    if(previous===null){started=time;previous=time;}
    const dt=Math.max(0,Math.min(.4,time-previous));previous=time;
    if(!job && !attending && load!==desired){
      job=desired;started=time;
      reachFrom.copy(hand);source.fromArray(breamPlaces[load]);target.fromArray(breamPlaces[job]);
    }
    state.serving=attending&&!job;
    state.lift=0;
    if(job){
      const sec=Math.max(0,time-started);
      // First the fingers meet the stock. Only then does the fish leave its support.
      const t=T.MathUtils.clamp((sec-1.0)/2.4,0,1),mix=t*t*(3-2*t),arc=Math.sin(Math.PI*t);
      fish.lerpVectors(source,target,mix);fish.y+=13*arc;
      hand.copy(fish);hand.y+=3.65;
      if(sec<1)hand.lerp(reachFrom,1-T.MathUtils.smoothstep(sec,0,1));
      state.action=job==='tray'?'タイを氷台に並べる':'タイをかごに戻す';
      state.lookX=fish.x;state.lookZ=fish.z;state.lift=arc;
      if(sec>=3.5){load=job;job=null;started=time;}
    }else{
      fish.fromArray(breamPlaces[load]);
      if(attending){
        // Leave the fish resting on the stall and show the customer an empty hand.
        const angle=Math.atan2(nearX-seller.across,nearZ-seller.depth);
        const wave=.5+.5*Math.sin((time-started)*1.8);
        target.set(seller.across+26*Math.sin(angle+.16),80+wave*6,
          seller.depth+26*Math.cos(angle+.16));
        state.action='お客に応じる';state.lookX=nearX;state.lookZ=nearZ;
      }else{
        const t=.5+.5*Math.sin((time-started)*(closing?.82:1.13));
        target.set(fish.x+4+5*t,fish.y+5+3*Math.sin(t*Math.PI),fish.z-3+6*t);
        state.action=unloading?'水揚げに合わせて氷台をならす':closing?'入荷かごを整える':'氷台の魚を整える';state.lookX=target.x;state.lookZ=target.z;
      }
      hand.lerp(target,1-Math.exp(-dt*5.5));
    }
    return state;
  };
}

// The fish hall across the lane is a separate, walkable shop. Dress the
// inside faces of its existing walls and both registered counters, leaving
// the actual doorway and the through-view of the rear hatches unobstructed.
export function fitMarketHall(T,scene,batch,keep,f,living=false){
  if(f.use!=='fish'||f.fixtures?.length<2)return null;
  const grain=coastGrain(T,scene,keep),sun={value:new T.Vector3()},strength={value:0};
  const light=scene.children.find(o=>o.isDirectionalLight);
  const surface=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const room=new T.Vector4(f.x,-f.z,f.width/2,f.depth/2);
  // With an eye inside the room the floor and beach use their normal depth:
  // the near plane never slices the ground between the actor and the camera.
  surface.customProgramCacheKey=()=>'market-hall-joinery-local-eye';
  surface.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{hallWood:{value:grain},hallSun:sun,hallWarmth:strength,
      hallBounds:{value:room},hallDoor:{value:new T.Vector2(f.doorX-f.x,f.opening*.5)}});
    shader.vertexShader='varying vec3 hallPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nhallPoint=position;');
    shader.fragmentShader='uniform sampler2D hallWood;uniform vec3 hallSun;uniform vec4 hallBounds;uniform vec2 hallDoor;uniform float hallWarmth;varying vec3 hallPoint;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=hallPoint;p.xz-=hallBounds.xy;
        bool floorFace=p.y<3.;
        vec2 uv=floorFace?p.xz*vec2(.018,.0023):vec2((p.x+p.z)*.012,p.y*.0038);
        float fibre=texture2D(hallWood,uv).r;
        diffuseColor.rgb*=.69+.62*fibre;
        // Only the clear width and height of the two rear shutters, or the
        // real front doorway, can admit this patch of warm, direct sunlight.
        vec2 rim=hallBounds.zw-abs(p.xz);
        float contact=1.-smoothstep(2.,44.,min(rim.x,rim.y));
        float h=hallSun.z>0.?hallBounds.w:-hallBounds.w;
        float ray=(h-p.z)/(abs(hallSun.z)>.001?hallSun.z:.001);
        vec2 opening=p.xy+ray*hallSun.xy;
        float sideLight=smoothstep(.04,.26,abs(hallSun.z))*step(0.,ray);
        float door=(1.-smoothstep(hallDoor.y-3.,hallDoor.y+3.,abs(opening.x-hallDoor.x)))*(1.-smoothstep(155.,166.,opening.y));
        float sash=(1.-smoothstep(68.,76.,abs(abs(opening.x)-hallBounds.z*.46)))*smoothstep(65.,77.,opening.y)*(1.-smoothstep(150.,161.,opening.y));
        float sunPatch=sideLight*(hallSun.z>0.?door:sash)*hallWarmth;
        diffuseColor.rgb*=(1.-.24*contact)*(vec3(1.)+sunPatch*vec3(.92,.54,.20));`);
  };
  const layer=batch('market-hall-timber',scene,surface);
  const x=f.x,z=-f.z,w=f.width,d=f.depth,front=z+d/2,back=z-d/2,cap=f.eaveHeight;
  const cedar='#ad8157',dark='#704d36',pale='#ceaa77';
  for(const s of [-1,1]){
    const side=x+s*(w/2-7);
    for(let j=0;j<7;j++){
      const y=6+j*8.4;
      layer.quad([side,y,back+6],[side,y,front-6],[side-s*1.4,y+8,front-6],[side-s*1.4,y+8,back+6],
        ['#a88462','#997451','#ad8968'][j%3]);
    }
    layer.box(side,70,z,5,5,d-12,cedar);
    for(const k of [-.45,0,.45]){
      const cz=z+k*d;
      layer.box(side-s*3,cap/2,cz,8,cap-6,9,dark);
      layer.rod([side-s*4,cap-37,cz],[side-s*4,cap-5,cz+(k>0?-1:1)*34],3,cedar,4);
    }
    // Slatted blinds are tied up above the opaque stock windows. Their
    // wrapped ends cast a real silhouette rather than a flat painted stripe.
    layer.rod([side-s*7,150,z-57],[side-s*7,150,z+57],4,'#b49c74',8);
    for(const t of [-36,36])layer.rod([side-s*10,148,z+t],[side-s*10,155,z+t],1.2,'#745640',4);
  }
  // A dark rebate singles out the doorway in a bright, limewashed wall;
  // its lintel is above the established 161-unit clear height.
  for(const s of [-1,1])layer.box(f.doorX+s*(f.opening/2+4),85,front-6.5,7,163,6,cedar);
  layer.box(f.doorX,169,front-7.5,f.opening+17,11,8,'#ad825b');
  layer.box(x,cap-16,back+6,w-11,10,11,cedar);
  for(const k of [-.39,.38]){
    layer.box(x+w*k,cap-27,z,9,11,d-9,'#846048');
    layer.box(x+w*k,cap-27,back+8,13,16,14,pale);
  }
  // Incoming boxed supplies are behind the sill, on the footprint of the
  // original back shelf. Open cubbies have a true back and recessed shadow.
  const rack=f.fixtures[1],rz=-rack.z,left=rack.x-rack.width/2,right=rack.x+rack.width/2;
  for(const xx of [left+3,right-3])layer.box(xx,84,rz,5,59,rack.depth-7,dark);
  layer.box(rack.x,84,rz-rack.depth*.38,rack.width-10,52,3,'#745c44');
  layer.box(rack.x,115,rz,rack.width-1,4,rack.depth-3,'#c4a075');
  const piece=rack.width/4;
  for(let i=1;i<4;i++)layer.box(left+i*piece,88,rz,3,50,rack.depth-10,cedar);
  for(let j=0;j<4;j++){
    const middle=left+(j+.5)*piece;
    layer.box(middle,66,rz+rack.depth*.34,piece-5,11,3,pale);
    layer.box(middle,69,rz+rack.depth*.34+2,8,2.5,2,'#575e56');
  }
  // Each icy tray exposes the existing small fish instead of hiding them.
  const counter=f.fixtures[0],cx=counter.x,cz=-counter.z;
  for(let j=0;j<4;j++){
    const middle=cz+(j-1.5)*counter.depth/4;
    const half=living?stockTray(counter,j).halfDepth+1.3:14.7;
    for(const s of [-1,1]){
      layer.box(cx+s*26,65,middle,2.6,5,2*half+1.6,'#c8a377');
      layer.box(cx,65,middle+s*half,54,5,2.6,cedar);
    }
    layer.box(cx-31.7,37,middle,3.2,20,counter.depth/4-5,'#a38364');
    layer.box(cx-33.7,40,middle,2.5,3,13,'#6a5b48');
  }
  // Staggered lengths of oiled floorboards stop inside the original threshold.
  const planks=18,colors=['#bf9b77','#b99470','#c4a180','#b69877','#c8a681'];
  layer.quad([x-w/2+4,1.9,back+4],[x-w/2+4,1.9,front-4],
    [x+w/2-4,1.9,front-4],[x+w/2-4,1.9,back+4],'#886e54');
  for(let i=0;i<planks;i++){
    const l=x-w/2+7+i*(w-14)/planks,r=l+(w-14)/planks-1;
    const joint=back+d*(.28+((i*7)%9)*.05);
    for(const [lo,hi] of [[back+7,joint-.6],[joint+.6,front-7]])
      layer.quad([l,2.3,lo],[l,2.3,hi],[r,2.3,hi],[r,2.3,lo],colors[(i*3+(lo<joint?0:1))%colors.length]);
  }
  const mesh=layer.finish();
  return (env,player)=>{
    if(!player)return;
    const dx=Math.abs(player.x-f.x),dz=Math.abs(player.z-f.z);
    mesh.visible=dx<2400 && dz<2400;
    strength.value=env?.time==='night'?0:(env?.weather==='sunny'?1:.16)*(env?.time==='evening'?1:.67);
    if(light && mesh.visible)sun.value.copy(light.position).sub(light.target.position).normalize();
  };
}

// Fish auction shed. Coordinates are local to a post-and-beam bay; +Z is the
// waterfront counter. Its walk-through aisle is open from front to back-right.
export function addMarketPavilion(T,scene,world,terr,keep,batch,light) {
  const site=world.harbour.artStudy.marketStall;
  if(!site)return ()=>{};
  const root=new T.Group();root.name='coast:fish-auction-shed';
  root.position.set(site.x,terr.surfaceY(site.x,site.z),-site.z);
  root.rotation.y=site.yaw;scene.add(root);
  const timber=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // A grain field shared by all the joinery. Local coordinates keep the fibres
  // fixed to the moving shed's frame, without texture atlases or repeating seams.
  const grainMap=coastGrain(T,scene,keep);
  const localSun={value:new T.Vector3(-.65,.32,.72)},warmExposure={value:0};
  const daylight=scene.children.find(o=>o.isDirectionalLight),rainOnBoards={value:0},hatchLight={value:0};
  const edgeA=new T.Vector3(),edgeB=new T.Vector3(),across=new T.Vector3(),along=new T.Vector3();
  function mapSawnFace(points,uv){
    const origin=points[0],a=points[1],b=points[points.length-1];
    edgeA.set(a[0]-origin[0],a[1]-origin[1],a[2]-origin[2]);
    edgeB.set(b[0]-origin[0],b[1]-origin[1],b[2]-origin[2]);
    // Raking braces, long floorboards and upright posts each have their own
    // grain. Choose the longest actual edge of the face before it is batched.
    along.copy(edgeA.lengthSq()>edgeB.lengthSq()?edgeA:edgeB).normalize();
    across.crossVectors(edgeA,edgeB).cross(along).normalize();
    const cut=origin[0]*across.x+origin[1]*across.y+origin[2]*across.z;
    const plankOffset=.17*Math.sin(cut*.7);
    for(const [x,y,z] of points)uv.push((x*across.x+y*across.y+z*across.z)*.012+plankOffset,
      (x*along.x+y*along.y+z*along.z)*.0048);
  }
  timber.customProgramCacheKey=()=>'cedar-auction-shed-sawn';
  timber.onBeforeCompile=shader=>{
    shader.uniforms.cedarGrain={value:grainMap};shader.uniforms.marketSun=localSun;shader.uniforms.marketGold=warmExposure;
    shader.uniforms.marketRain=rainOnBoards;shader.uniforms.hatchLight=hatchLight;
    shader.vertexShader='varying vec3 woodPoint;varying vec2 cutGrain;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwoodPoint=position;cutGrain=uv;');
    shader.fragmentShader='uniform float hatchLight;uniform sampler2D cedarGrain;uniform vec3 marketSun;uniform float marketGold;uniform float marketRain;varying vec3 woodPoint;varying vec2 cutGrain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=woodPoint;
      float fibre=texture2D(cedarGrain,cutGrain).r;
      float exposed=smoothstep(68.,95.,max(abs(p.z),abs(p.x)-65.));
      float wet=marketRain*exposed*(.05+.13*(1.-smoothstep(8.,49.,p.y)));
      diffuseColor.rgb*=(.60+.78*fibre)*(1.-wet);
      // Test the sunlight ray against the overhanging roof and loading doors.
      // The resulting patch stays on its real floor and faces as the sun moves.
      vec2 roofHit=p.xz+marketSun.xz*max(0.,184.-p.y)/max(.09,marketSun.y);
      float through=1.-(1.-smoothstep(163.,180.,abs(roofHit.x)))*(1.-smoothstep(90.,109.,abs(roofHit.y)));
      float openSide=smoothstep(-19.,49.,p.z+38.*marketSun.z);
      float warm=through*openSide*marketGold;
      diffuseColor.rgb*=vec3(1.+.44*warm,1.+.25*warm,1.+.07*warm);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float lampFalloff=1.-smoothstep(11.,90.,distance(woodPoint,vec3(8.,124.,-112.)));
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.62,.38,.16)*lampFalloff*hatchLight;`);
  };
  const frame=batch('market-cedar',root,timber,mapSawnFace), detail=batch('market-fittings',root);
  const glow=batch('market-lanterns',root,light);
  const roof=batch('market-slate',root);
  const canopy=new T.Group();root.add(canopy);
  const linen=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const sailWeather={value:new T.Vector2()};
  const stamp=globalThis.document?.createElement('canvas');
  if(stamp){
    stamp.width=256;stamp.height=128;
    const ink=stamp.getContext('2d');ink.save();ink.translate(77,34);ink.scale(.46,.46);
    // One original woodblock. Negative marks within the ink describe a gill,
    // three mackerel stripes and an eye. The opaque albedo and standard UVs
    // can also be carried straight into a glTF material.
    ink.fillStyle='#546c69';
    ink.beginPath();ink.moveTo(45,64);ink.bezierCurveTo(67,55,87,36,124,39);
    ink.quadraticCurveTo(143,25,165,30);ink.lineTo(155,40);
    ink.bezierCurveTo(177,43,198,53,209,63);ink.quadraticCurveTo(188,81,151,84);
    ink.quadraticCurveTo(133,85,123,80);ink.lineTo(105,91);ink.lineTo(108,79);
    ink.quadraticCurveTo(76,80,46,69);ink.lineTo(25,84);ink.lineTo(31,65);
    ink.lineTo(23,47);ink.closePath();ink.fill();
    ink.globalCompositeOperation='destination-out';ink.lineCap='round';ink.strokeStyle='white';
    ink.lineWidth=3;ink.beginPath();ink.moveTo(177,52);ink.quadraticCurveTo(163,64,175,75);ink.stroke();
    ink.beginPath();ink.ellipse(190,59,3,2.4,0,0,2*Math.PI);ink.fill();
    for(const [x,y] of [[91,45],[110,41],[129,40]]){
      ink.beginPath();ink.moveTo(x,y);ink.quadraticCurveTo(x-2,y+9,x+9,y+16);ink.stroke();
    }
    ink.restore();ink.globalCompositeOperation='destination-over';
    ink.fillStyle='#fcf2df';ink.fillRect(0,0,256,128);
    ink.globalCompositeOperation='source-over';
    for(let i=0;i<128;i+=2){ink.fillStyle='rgba(131,107,79,.075)';ink.fillRect(0,i,256,1);}
    for(let i=0;i<256;i+=3){ink.fillStyle='rgba(141,107,81,.06)';ink.fillRect(i,0,1,128);}
    ink.fillStyle='#667d79';ink.fillRect(0,115,256,4);ink.fillRect(0,122,256,1);
    const print=keep(new T.CanvasTexture(stamp));print.colorSpace=T.SRGBColorSpace;
    print.flipY=false;print.anisotropy=2;linen.map=print;
  }
  // The ridge is stitched to the timber; only the belly and free hem move.
  // All four outer corners remain tied to their actual eyes on both sides.
  linen.onBeforeCompile=shader=>{
    shader.uniforms.sailWeather=sailWeather;
    shader.vertexShader='uniform vec2 sailWeather;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float across=position.x<0.?(position.x+151.)/137.:(position.x-9.)/134.;
      float depth=clamp((position.z-95.)/54.,0.,1.);
      float slack=sin(3.14159*clamp(across,0.,1.))*depth*depth;
      float billow=(sin(across*9.-sailWeather.x)+.34*sin(across*16.+depth*4.-sailWeather.x*1.68))*slack*sailWeather.y;
      transformed.z+=billow;
      transformed.y+=billow*.64;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float transmission=.31*max(0.,-dot(geometryNormal,directionalLights[0].direction));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*transmission;
      #endif`);
  };
  linen.customProgramCacheKey=()=>'harbor-tied-sailcloth-v2';
  const awning=batch('market-noren',canopy,linen);
  const vendor=new T.Group();vendor.position.set(site.seller?.across??31,7,site.seller?.depth??51);vendor.rotation.y=-1.27;vendor.scale.setScalar(1.12);root.add(vendor);
  vendor.name='market:seller';
  const clerk=batch('market-fishmonger',vendor);
  const armPivot=new T.Group();armPivot.position.set(5,71,6);vendor.add(armPivot);
  const arm=batch('market-serving-hand',armPivot);
  const tau=Math.PI*2;
  const wood='#875c3e', warm='#aa8055', end='#c69765', dark='#533d30', ivory='#f1dec1', indigo='#425b68';
  function ellipse(layer,x,y,z,rx,ry,rz,paint,n=12,rows=6) {
    const pts=[];
    for(let i=0;i<=rows;i++){
      const lat=-Math.PI/2+Math.PI*i/rows;
      pts.push(Array.from({length:n},(_,j)=>[x+rx*Math.cos(lat)*Math.cos(j*tau/n),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(j*tau/n)]));
    }
    for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      if(i>0)layer.tri(pts[i][j],pts[i+1][j],pts[i][k],paint);
      if(i<rows-1)layer.tri(pts[i][k],pts[i+1][j],pts[i+1][k],paint);
    }
  }
  // The market sits on worn local beach stone. A shallow apron follows the
  // actual sand at each corner, so the stepping stones meet the shore and
  // the floor even when approached from the side. All walking surfaces sit
  // within two world units of the existing ground.
  const yawCos=Math.cos(site.yaw),yawSin=Math.sin(site.yaw);
  function grade(x,z){
    const wx=site.x+yawCos*x+yawSin*z,wz=site.z+yawSin*x-yawCos*z;
    return terr.surfaceY(wx,wz)-root.position.y;
  }
  const flags=['#b7ae93','#bbad95','#c6b8a0','#a59e87','#b2a990','#bcb397'];
  let order=0;
  for(let row=0;row<3;row++){
    const start=-152+row*7,last=149-row*34;
    for(let x=start;x<last-5;){
      const run=Math.min(last-x,21+11*(.5+.5*Math.sin((order+1)*37.1)));
      const a=x+.72,b=x+run-.72,near=85+row*13+(row?1.2*Math.sin(x*.52):0);
      const end=near+12+1.2*Math.sin(b*.79),chip=2+1.5*Math.cos(b);
      const corners=[[a+chip,near],[b-2,near-.4],[b,near+3],[b+.6,end-1.8],[b-3,end+.3],[a+2,end],[a-.4,end-3],[a,near+2.1]];
      const center=[(a+b)/2,0,(near+end)/2];center[1]=grade(center[0],center[2])+2;
      const contour=corners.map(([xx,zz])=>[xx,grade(xx,zz)+1.16,zz]);
      for(let j=0;j<8;j++){
        const c=contour[j],d=contour[(j+1)%8];
        detail.tri(center,d,c,flags[order%flags.length]);
      }
      order++;x+=run;
    }
  }
  // Footings under the two front posts: wide, split blocks and small packed
  // stones spread the load. No column protrudes into the selling aisle.
  for(const x of [-145,145]){
    for(const side of [-1,1]){
      const l=x+side*9;
      detail.box(l,4.7,78,17,6.5,23,side===-1?'#a89c83':'#b2a18a');
      detail.rod([l-6,6,66.4],[l+5,4,66.4],.6,'#766e5c',3);
    }
  }
  // Floor boards have a dark joint beneath rather than a luminous slit through to sand.
  frame.box(0,1,-1,303,6,174,'#795c46');
  for(let j=0;j<13;j++)frame.box(0,4.5,-81+j*13.5,301,2,13.1,j%3===0?'#b99d76':'#ad8d6a');
  for(const x of [-145,145]){
    for(const z of [-87,77]){
      frame.box(x,6,z,18,13,19,'#b2a58e');
      frame.box(x,96,z,12,178,12,wood);
      frame.box(x,14,z,13,9,13,dark);
      frame.box(x,172,z,16,7,16,end);
      frame.rod([x,142,z],[x-Math.sign(x)*37,179,z],3.6,wood,4);
      frame.rod([x,139,z],[x,177,z-Math.sign(z)*37],3.5,wood,4);
    }
    frame.box(x,180,-4,13,14,185,dark);
  }
  // A boat shed converted to a market keeps a solid storm sill but throws
  // its rear hatches open for selling. Each view continues into the actual
  // neighbourhood. The continuous sill occupies the original wall.
  const sill=80,head=149,back=-88;
  frame.box(0,sill/2,back,304,sill,9,'#835c41');
  frame.box(0,(head+177)/2,back,304,177-head,9,'#996c4d');
  for(let j=-9;j<=9;j++){
    const x=j*16,col=j%4===0?'#bd966c':'#a27d58';
    frame.box(x,sill/2+2,-82.3,15.1,sill-4,3,col);
    frame.box(x,(head+174)/2,-82.3,15.1,174-head,3,col);
  }
  for(const [x,width] of [[-140,23],[-42,25],[55,24],[141,23]]){
    frame.box(x,(sill+head)/2,back,width,head-sill,9,wood);
    frame.box(x,(sill+head)/2,-82,width+3,head-sill+3,4,warm);
  }
  frame.box(0,head+2,-86,305,7,15,dark);
  frame.box(0,sill+1,-83,305,7,21,end);
  // The outer shutters lift up like hoods, rather than covering the glazing
  // with a painted square. Keep all supports above the solid storm sill.
  for(const x of [-91,6,99]){
    const width=70;
    for(let j=0;j<5;j++){
      const h=j/5,k=(j+1)/5;
      frame.quad([x-width/2,144+h*9,-94-h*35],[x+width/2,144+h*9,-94-h*35],
        [x+width/2,144+k*9,-94-k*35],[x-width/2,144+k*9,-94-k*35],j%2?warm:wood);
    }
    frame.rod([x-width*.42,119,-94],[x-width*.42,151,-125],1.5,dark,5);
    frame.rod([x+width*.42,119,-94],[x+width*.42,151,-125],1.5,dark,5);
  }
  // A glazed repair bench occupies the left rear window. The other
  // two bays stay open to the quay and the right-hand aisle stays walkable.
  for(const x of [-108,-83]){
    detail.box(x,113,-90,23,51,2,'#697b79');
    detail.quad([x-10,100,-91.3],[x+10,109,-91.3],[x+10,133,-91.3],[x-10,133,-91.3],'#99aaa1');
  }
  frame.box(-96,112,-86,4,66,7,warm);frame.box(-96,113,-87,67,4,8,end);
  // A waist-height sorting shelf and three trays are fastened to the
  // back sill. Their overhang is inside the existing supply-box footprint.
  frame.box(-88,66,-66,102,5,31,'#ad8258');
  for(const x of [-126,-54])frame.rod([x,42,-79],[x,63,-53],3,'#77573d',4);
  for(const [i,x] of [-122,-91,-60].entries()){
    frame.box(x,70,-69,27,3,18,'#806445');
    frame.box(x,74,-77,26,7,2,'#c3a36e');
    for(const side of [-1,1])frame.box(x+side*12,73,-69,2,6,17,'#b99b6c');
    detail.box(x,72,-66,18,2,8,i===0?'#687d76':i===1?'#98765b':'#a49b71');
  }
  frame.box(0,177,78,313,15,15,dark);
  if(site.cookBody){
    // Two narrow sills above shoulder height from the sand. Wet cloths
    // hang over one lip, the morning strainer and packing leaves on the other.
    for(const x of [-3,98]){
      frame.box(x,70,-94.5,40,3.4,12,'#987957');
      for(const dir of [-1,1])frame.rod([x+dir*13,60,-90],[x+dir*13,69,-99],1.5,'#785d42',5);
    }
    // A guarded hurricane lantern hangs under the centre rain shutter.
    // Its bail and chimney meet the lintel and cast iron frame.
    frame.rod([8,146,-112],[8,137,-112],.73,'#635e4f',5);
    for(const side of [-1,1]){
      detail.rod([8,137,-112],[8+side*5.4,132,-112],.62,'#706d5a',5);
      detail.rod([8+side*5.4,132,-112],[8+side*5.4,118,-112],.77,'#685e4f',5);
    }
    detail.rod([8,115,-112],[8,118,-112],5.7,'#597575',10);
    glow.rod([8,118,-112],[8,129,-112],4.1,'#e6c490',10);
    detail.rod([8,129,-112],[8,131,-112],5,'#486668',10);
    for(const side of [-1,1])detail.rod([8+side*3.6,117,-115],[8-side*3.4,130,-114.9],.40,'#778275',4);
    const cloth=(x,w,drop,tone)=>{
      for(let i=0;i<7;i++){
        const u=x+i*w/7,v=u+w/7;
        const hem=t=>59-drop+1.35*Math.sin(t*.57);
        detail.quad([u,72,-92],[v,72,-92],[v,72,-99.4],[u,72,-99.4],tone);
        detail.quad([u,72,-99.4],[v,72,-99.4],[v,hem(v),-100-.53*Math.sin(v*.55)],[u,hem(u),-100-.53*Math.sin(u*.55)],tone);
        detail.quad([u,hem(u)+3,-100.67],[v,hem(v)+3,-100.67],[v,hem(v)+4.5,-100.69],[u,hem(u)+4.5,-100.69],'#8aa19a');
      }
    };
    cloth(-15,13,1,'#c8c4a3');cloth(2,9,0,'#63817e');
    for(let j=0;j<12;j++){
      const a=j*tau/12,b=(j+1)*tau/12,at=(k,r,h)=>[98+r*Math.cos(k),h,-94+r*.57*Math.sin(k)];
      detail.quad(at(a,5,72),at(b,5,72),at(b,9,75.5),at(a,9,75.5),j%2?'#b29b6e':'#937952');
      detail.rod(at(a,9,75.5),at(b,9,75.5),.67,'#685c40',4);
      if(j%3===0)detail.rod(at(a,7,74),at(Math.PI-a,7,74),.35,'#ceae7c',4);
    }
  }
  // The loading floor is the original clear opening. Above the heads of
  // visitors, the two queen-post trusses carry an exposed ridge and purlins.
  // Darker lower edges give the sawn timbers a shoulder in raking light.
  const eave=188,peak=302,halfRoof=179;
  const slope=t=>eave-3+(peak-eave+3)*t-7*Math.sin(t*Math.PI);
  if(world.harbour.artStudy.coastLiving){
    // A light sight-line hull follows the same ridge, lap courses and
    // end gables as the drawn roof. Keep the open trading floor beneath it.
    // Vertices live in the pavilion frame, so the rotating, two-sided shed
    // needs no world-space hierarchy traversal or slate-triangle raycast.
    const hull=[];
    const vertex=(x,y,z)=>new T.Vector3(x,y,z);
    for(const side of [-1,1]){
      for(let row=0;row<9;row++){
        const t=row/9,u=(row+1)/9;
        const x=side*halfRoof*(1-t),next=side*halfRoof*(1-u);
        const a=vertex(x,slope(t)-3,-113),b=vertex(x,slope(t)-3,113);
        const c=vertex(next,slope(u)-3,113),d=vertex(next,slope(u)-3,-113);
        hull.push([a,b,c],[a,c,d]);
      }
      const z=side*90;
      hull.push([vertex(-153,eave-4,z),vertex(0,peak+4,z),vertex(153,eave-4,z)]);
    }
    root.userData.roofSight=hull;
    // The rear shutter hoods and the rope ends of the waterfront awning
    // project beyond the slate. Include them when a roof crosses the lens.
    root.userData.frontageBounds=new T.Box3(vertex(-halfRoof-7,0,-132),vertex(halfRoof+7,peak+8,158));
  }
  for(const z of [-84,-30,32,85]){
    roof.box(0,eave,z,310,12,8,'#805436');
    roof.box(0,eave-5,z,307,3.1,9,'#583e2c');
    for(const side of [-1,1]){
      const foot=[side*149,eave+2,z],joint=[side*64,peak-41,z],crest=[0,peak-3,z];
      roof.rod(foot,joint,4.8,'#a5794f',4);roof.rod(joint,crest,4.5,'#a5794f',4);
      roof.box(side*64,eave+36,z,6.3,68,6.3,'#b58c60');
      roof.rod([side*53,eave+5,z],[side*125,eave+21,z],2.9,'#b38b63',4);

    }
    roof.box(0,peak-43,z,133,5,7,'#936d4d');
  }
  for(const side of [-1,1])for(const z of [-87,77])frame.box(side*145,167,z,15,5,16,'#be9261');
  // Purlins are visible through the trading bay and at the open side.
  for(const side of [-1,1])for(const t of [.25,.58,.86])roof.box(side*halfRoof*(1-t),slope(t)-6,-1,7,8,215,'#715039');
  for(const side of [-1,1]){
    const endZ=side*88;
    const front=side===1;
    // Rows of real lap boards run under the roof pitches. A full-height
    // vent, set well back inside its framing, crowns either gable.
    roof.tri([-151,eave,endZ],[0,peak-2,endZ],[151,eave,endZ],front?'#af835d':'#9a7552');
    const bays=14;
    for(let j=0;j<bays;j++){
      const l=-148+j*296/bays,r=l+296/bays-.8;
      const high=x=>eave+Math.max(1,(peak-5-eave)*(1-Math.abs(x)/151));
      roof.quad([l,eave,endZ+side],[r,eave,endZ+side],[r,high(r),endZ+side],[l,high(l),endZ+side],['#b48964','#c0946b','#c59a73','#ac815d'][j%4]);
    }
    roof.box(0,eave+9,endZ+side*4,294,15,8,'#694b34');
    const louvreZ=endZ+side*4;
    roof.box(0,258,louvreZ,61,36,7,'#3d3732');
    for(let h=0;h<5;h++){
      const y=243+h*7;
      roof.quad([-29,y,louvreZ+side*5],[29,y,louvreZ+side*5],[29,y+3,louvreZ+side*2],[-29,y+3,louvreZ+side*2],'#a17f5c');
    }
    for(const sign of [-1,1]){
      roof.rod([sign*149,eave+3,endZ+side*5],[sign*20,peak-16,endZ+side*5],4.2,'#654731',4);
      roof.box(sign*34,258,endZ+side*6,5,43,6,'#694c36');
      roof.rod([sign*98,eave+12,endZ+side*6],[sign*48,peak-44,endZ+side*6],3.1,'#8d6c4d',4);
    }
  }
  for(const side of [-1,1]){
    const pt=(t,z,offset=0)=>[side*halfRoof*(1-t),slope(t)+offset,z];
    // The undersides follow the pitch. The old flat ceiling hid the entire
    // truss system and made the roof look like a lid from the selling floor.
    const rows=9,cols=14,ink=['#4d5959','#56615e','#65706d','#586564','#5d6661'];
    for(let r=0;r<rows;r++){
      const t=r/rows,u=(r+1)/rows;
      roof.quad(pt(t,105,-2),pt(t,-106,-2),pt(u,-106,-2),pt(u,105,-2),r%2?'#a17d57':'#96734f');
      for(let j=-1;j<cols;j++){
        const a=Math.max(-111,-111+(j+(r%2)*.5)*222/cols),b=Math.min(111,-111+(j+1+(r%2)*.5)*222/cols);
        if(b<=a)continue;
        roof.quad(pt(t,a,1.8),pt(t,b,1.8),pt(u,b),pt(u,a),ink[(j+cols+r*7+(r*j)%3)%ink.length]);
      }
      roof.quad(pt(t,111,1.8),pt(t,-111,1.8),pt(t,-111,-1),pt(t,111,-1),'#4c5553');
    }
    for(const z of [-111,111])roof.rod(pt(0,z),pt(1,z),4.1,'#70543a',5);
    roof.box(side*halfRoof,eave-2,0,7.5,9,226,'#795b41');
  }
  roof.rod([0,peak+2,-114],[0,peak+2,114],4.7,'#68716c',8);

  // Two spans of sailcloth project from the selling floor. The ridge is tied
  // to the beam, the lower edge sags between brackets, and the parted centre
  // frames the vendor. All faces stay opaque even when seen from underneath.
  frame.rod([-157,193,95],[157,193,95],2.4,wood,7);
  const fairleads=[[-148,155,150],[-7,161,144],[5,176,140],[144,156,151]];
  // Individual triangular brackets share the load at the open centre.
  // There is no solid beam cutting across the silhouettes of the two hems.
  for(const [x,y,z] of [fairleads[0],[0,168,141],fairleads[3]]){
    frame.rod([x,154,79],[x,y,z],2.1,warm,6);
    frame.rod([x,181,79],[x,y,z],1.45,dark,5);
  }
  for(let panel=0;panel<2;panel++){
    const left=panel===0?-151:9, width=panel===0?137:134;
    const anchorL=fairleads[2*panel],anchorR=fairleads[2*panel+1];
    function cloth(u,v){
      const bow=Math.sin(Math.PI*u);
      const slope=Math.sin(Math.PI*v);
      // Each sheet sags between the corner ropes and is taut at its ridge.
      // Diagonal creases open from the higher tie of the leeward panel.
      const folds=bow*(3.3*Math.cos(11*u+v*(panel?3.6:-2.7))+
        1.5*Math.cos(23*u-v*1.9));
      const foot=anchorL[1]*(1-u)+anchorR[1]*u-(panel?15:12)*bow;
      const reach=anchorL[2]*(1-u)+anchorR[2]*u+2*bow;
      return [left+width*u,193+(foot-193)*v-4.1*slope+folds*v,
        95+(reach-95)*v+4.5*slope+folds*v*.35];
    }
    if(root.userData.roofSight){
      // The visitor's camera can pass above the eaves while still looking
      // through a hanging curtain. Include the cloth and its lowest valance.
      const hull=root.userData.roofSight;
      for(let k=0;k<6;k++){
        const a=k/6,b=(k+1)/6,topA=cloth(a,0),topB=cloth(b,0),lowA=cloth(a,1),lowB=cloth(b,1);
        const vertex=p=>new T.Vector3(...p),p=vertex(topA),q=vertex(topB),r=vertex(lowB),u=vertex(lowA);
        const rb=r.clone(),ub=u.clone();rb.y-=13;ub.y-=13;
        hull.push([p,q,r],[p,r,u],[u,r,rb],[u,rb,ub]);
      }
    }
    for(let j=0;j<18;j++){
      const a=j/18,b=(j+1)/18;
      // Light follows the actual folded normals, with only a small undyed
      // warp variation. Keep the hand-printed indigo design in the albedo.
      const fabric=j<6?'#f1e4c8':j<12?'#f6ead2':'#f3e5cb';
      for(let k=0;k<4;k++)awning.quad(cloth(a,k/4),cloth(b,k/4),cloth(b,(k+1)/4),cloth(a,(k+1)/4),fabric);
      const hem=(u,drop,offset=0)=>{
        const p=cloth(u,1),bow=Math.sin(Math.PI*u);
        return [p[0],p[1]-drop*(3.6+bow*(panel?9.1:7.8)),p[2]+drop*(1.2+bow*1.6)+offset];
      };
      awning.quad(hem(a,0),hem(b,0),hem(b,1),hem(a,1),fabric);
      awning.quad(hem(a,.65,.30),hem(b,.65,.30),hem(b,.77,.30),hem(a,.77,.30),'#6e817b');
    }
    for(const [u,tie] of [[0,anchorL],[1,anchorR]]){
      const corner=cloth(u,1),outer=[tie[0]+(panel?3:-3),tie[1]+.6,tie[2]+2];
      frame.rod(corner,outer,.77,'#a18a66',4);
      if(Math.abs(outer[0])<15)frame.rod(outer,[0,168,141],.74,'#8a7859',4);
    }
  }

  function lantern(x,z){
    const y=143;
    detail.rod([x,y+21,z],[x,167,z],1.5,dark);
    // Folded mulberry paper, squat brass collar and rain hood. Nested rings
    // taper at both ends and the thin ribs cast real silhouettes against the glow.
    const shell=[[-15,6.2],[-12,9.0],[0,10.4],[12,9.0],[15,6.3]];
    for(let row=1;row<shell.length;row++)for(let j=0;j<10;j++){
      const pt=(k,j)=>{
        const [h,r]=shell[k],a=j*tau/10;
        return [x+r*Math.cos(a),y+h,z+r*Math.sin(a)];
      };
      glow.quad(pt(row-1,j),pt(row,j),pt(row,j+1),pt(row-1,j+1),
        row===1?'#dc9142':j%4===0?'#ffd185':'#ffe1a0');
    }
    detail.box(x,y+16.2,z,15,3.2,15,'#786143');
    detail.box(x,y+18.8,z,20,2,20,'#665644');
    detail.box(x,y-16,z,14,3,14,'#886a47');
    for(const sy of [-1,1]){
      detail.box(x,y+sy*13,z,18,4.5,18,dark);
      for(const sx of [-1,1])detail.box(x+sx*6.3,y,z+sy*6.3,1.5,25,1.5,'#735237');
    }
    detail.box(x,y+3,z,15,1.5,15,wood);
  }
  lantern(-118,102);lantern(124,69);

  // Sales counter sits on its existing collision footprint. Stock stays within
  // its frame; the opposite half of the entrance is full character width.
  const counterX=-63, counterZ=51, counterW=156, depth=45;
  frame.box(counterX,32,counterZ,counterW,54,depth,'#8e6746');
  for(let j=0;j<12;j++)frame.box(counterX-counterW/2+(j+.5)*counterW/12,33,counterZ+depth/2,12,48,3,j%3===0?'#ae865e':'#ba946b');
  // Mortised paired legs and small iron nailheads break up the long facade.
  for(let j=0;j<6;j++){
    const bx=counterX-counterW*.45+j*counterW*.18;
    for(const y of [13,52])detail.box(bx,y,counterZ+depth/2+3.2,1.9,1.8,1,'#5a5548');
  }
  for(const y of [12,51])frame.box(counterX,y,counterZ+depth/2+1,counterW+2,6,4,wood);
  for(const x of [-1,1])frame.box(counterX+x*(counterW/2-4),34,counterZ+depth/2+2,7,49,4,end);
  frame.box(counterX,60,counterZ,counterW+4,6,depth+3,'#b99a70');
  function crate(x,y,z,w,d,h){
    frame.box(x,y+2,z,w,4,d,'#9d805a');
    for(const side of [-1,1]){
      for(let row=0;row<2;row++){
        frame.box(x,y+4+(row+.5)*(h-4)/2,z+side*d/2,w+1,(h-5)/2,2.5,row?end:warm);
        frame.box(x+side*w/2,y+4+(row+.5)*(h-4)/2,z,2.5,(h-5)/2,d,row?end:warm);
      }
    }
  }
  const stock=batch('market-catch',root,keep(new T.MeshStandardMaterial({
    vertexColors:true,roughness:.31,metalness:.025,side:T.DoubleSide
  })));
  const scales={
    mackerel:['#496579','#82a1b0','#becbc4','#e4e3cb','#9bb8b8','#547a8c'],
    grunt:['#7e8267','#a6aa8a','#d7d2b7','#eae2c7','#aaae99','#7c8a7a'],
    bream:['#bf6a58','#d99c84','#f0c8a3','#f2d1ad','#c87b65','#b15f4c']
  };
  function fish(layer,x,y,z,size,angle,species,slope=0){
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const pt=(u,h,v)=>{
      const dz=size*(u*sa+v*ca);
      return [x+size*(u*ca-v*sa),y+h*size+slope*dz,z+dz];
    };
    const rings=[[-12,.4],[-8,2],[-4,3.2],[2,3.8],[7,3.1],[10,2.4],[12,.55]];
    const pattern=scales[species];
    const hoop=(i,j)=>{
      const [u,r]=rings[i],a=tau*j/6;
      return pt(u,r*(.68+.64*Math.sin(a)),r*1.23*Math.cos(a));
    };
    for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++)layer.quad(hoop(i-1,j),hoop(i,j),hoop(i,j+1),hoop(i-1,j+1),pattern[j]);
    layer.tri(pt(-10,.5,0),pt(-16,2.2,-4.5),pt(-15,.9,0),pattern[0]);
    layer.tri(pt(-10,.5,0),pt(-15,.9,0),pt(-16,1.7,4.5),pattern[0]);
    layer.tri(pt(2,4.1,0),pt(-4,6.2,0),pt(-6,4.1,0),pattern[1]);
    // Three slim dorsal markings hug the back. The gill plate separates the
    // rounded snout from the body, and each fish catches one line of sky light.
    for(const u of [-4,0,4]){
      layer.tri(pt(u,4.1,-1.8),pt(u+.8,4.6,.2),pt(u+2.15,4.0,2.7),species==='bream'?'#aa6155':'#586f73');
    }
    layer.quad(pt(4,4.0,.9),pt(4.6,3.75,2.1),pt(6,2.8,3.25),pt(5.9,3.1,2.8),'#d0c8a9');
    layer.tri(pt(-6.4,2.8,-.3),pt(.8,4.82,.15),pt(3.8,4.48,.45),'#e7dfc4');
    const eye=pt(8,3.1,1.7);ellipse(layer,...eye,1.0,.55,1,'#252e30',6,3);
  }
  // Tilt the fish into the daylight on crushed ice. The bins and their
  // cleats stay within the existing counter footprint (including at the rear).
  const iceAt=z=>67+(70-z)*.43;
  const ice=['#bcc8c0','#d0d8cc','#d9dfd4','#becfc9','#e1e6d8'];
  for(let j=0;j<3;j++){
    const x=-113+j*51, left=x-22, right=x+22;
    for(const edge of [left,right]){
      frame.quad([edge,62,31],[edge,62,70],[edge,iceAt(70)+2.5,70],[edge,iceAt(31)+3,31],warm);
      frame.rod([edge,iceAt(31)+3,31],[edge,iceAt(70)+2.5,70],1.4,end,4);
    }
    frame.box(x,66,70,46,7,2.4,end);
    frame.box(x,73.5,31,46,22,2.6,wood);
    for(let m=0;m<4;m++)for(let n=0;n<3;n++){
      const xx=left+1.5+m*10.25,zz=32+n*12.1;
      const v=(u,z)=>[u,iceAt(z),z];
      const a=v(xx,zz),b=v(xx+10.3,zz),c=v(xx+10.3,zz+12.2),d=v(xx,zz+12.2);
      const top=[xx+5,iceAt(zz+6)+2.4,zz+6];
      const idx=m*3+n+j;
      stock.tri(a,top,b,ice[idx%5]);stock.tri(b,top,c,ice[(idx+2)%5]);
      stock.tri(c,top,d,ice[(idx+3)%5]);stock.tri(d,top,a,ice[(idx+1)%5]);
    }
    for(let k=0;k<3;k++){
      if(j===2 && k===2)continue; // The seller transfers this bream between basket and tray.
      const zz=39+11*k, xx=x+(j===2&&k===0?-9:k%2===0?-3:3);
      const angle=.23+.1*((j+k)%3);
      fish(stock,xx,iceAt(zz)+2,zz,(k%2===0?.94:1.12),angle,['mackerel','grunt','bream'][j],-.43);
    }
  }
  // Splint basket on a small level cedar foot beside the tilted catch trays.
  // Every slat shares the existing fittings batch, including the crossed rim ties.
  const [bx,by,bz]=breamPlaces.basket;
  frame.box(bx,by-1.6,bz,19,2,13,'#a28356');
  const rim=(j,level)=>{
    const a=tau*j/12,r=level/5.5;
    return [bx+(8+2*r)*Math.cos(a),by+level,bz+(5+1.6*r)*Math.sin(a)];
  };
  for(let j=0;j<12;j++){
    detail.rod(rim(j,-.3),rim(j,5.5),.62,'#b3925b',4);
    for(const y of [1.2,3.6,5.4])detail.rod(rim(j,y),rim(j+1,y),y===5.4?.89:.53,j%2?'#c2a36c':'#987744',4);
  }
  // The outer tressels support the sloped trays. A recessed kickboard and
  // the narrow black gaps between cedar faces read even from the beach.
  for(const xx of [-136,-70,-7]){
    frame.box(xx,32,78,5,53,6,'#67503b');
    frame.rod([xx-12,11,77.5],[xx+14,47,77.5],2.3,'#a18158',4);
  }
  frame.box(-69,56,78,146,5,5,'#cca674');
  // Stacked supply boxes and rope reel, entirely behind the selling counter.
  crate(-112,6,-42,42,44,22);crate(-112,29,-42,40,41,20);
  crate(-66,6,-45,38,34,20);
  for(let i=0;i<3;i++){
    const points=[];
    for(let j=0;j<=12;j++){
      const a=j*tau/12,r=12+i*.25;
      points.push([-114+r*Math.cos(a),51+i*1.5,-43+r*.8*Math.sin(a)]);
    }
    for(let j=1;j<points.length;j++)detail.rod(points[j-1],points[j],.8,'#a58c5d',4);
  }

  // The seller leans toward the catch. Sleeves, scarf, apron and hand are
  // individually modelled so only the sorting arm moves during the idle loop.
  const coat='#557287',apron='#d1b286',skin='#dfa178';
  // Rolled sleeves and a tipped cap make the sorting posture visible in
  // silhouette from the beach; the merchant reaches across the real crates.
  const shirt=[[36,11,7,-1],[44,13,8,0],[58,15,10,3],[68,17,10,6],[74,14,8,8],[78,6,5,11]];
  const shirtEdge=(index,j)=>{
    const [y,rx,rz,reach]=shirt[index],a=j*tau/12;
    return [rx*Math.cos(a),y,reach+rz*Math.sin(a)];
  };
  for(let i=1;i<shirt.length;i++)for(let j=0;j<12;j++)
    clerk.quad(shirtEdge(i-1,j),shirtEdge(i,j),shirtEdge(i,j+1),shirtEdge(i-1,j+1),coat);
  ellipse(clerk,-1,78,11,7,6,7,'#c58b67');
  clerk.quad([-11,56,13],[11,56,13],[12,27,9],[-12,28,9],apron);
  clerk.quad([-11,56,13],[-12,28,9],[-13,30,5],[-12,54,7],'#b29c7d');
  clerk.box(0,55,8,20,4,6,'#81694d');
  clerk.quad([-8,79,5],[-4,80,7],[8,57,10],[5,55,10],'#798488');
  clerk.quad([8,78,5],[10,76,5],[-5,58,10],[-7,59,10],'#394f58');
  clerk.quad([-5,47,10.4],[4,47,10.4],[4,41,10.4],[-5,41,10.4],'#af916a');
  for(const side of [-1,1]){
    clerk.rod([side*6,39,0],[side*7,3,1],5.5,'#4c5656',8);
    ellipse(clerk,side*7,2,3,6,4,8,'#56483c',8,4);
  }
  ellipse(clerk,-1,86,12,10.3,12.4,10.3,skin);
  ellipse(clerk,0,85,20.5,2.7,3.3,3.9,skin,8,4);
  for(const x of [-4,4])ellipse(clerk,x,88,20.6,1.15,.95,.7,'#493a30',6,4);
  ellipse(clerk,-1,95,11.5,12,7,11.8,'#d6caae',12,5);
  clerk.box(-1,93,19.5,23,2.8,12,'#e9d7b5');
  clerk.tri([-9,93,7],[-14,89,4],[-10,83,3],'#c0c7ba');
  clerk.tri([-8,93,6],[-12,91,1],[-15,88,-2],'#aea996');
  clerk.rod([-10,70,1],[-18,55,7],5.8,coat,8);
  clerk.rod([-18,55,7],[-12,54,18],4,skin,8);
  arm.rod([2,0,0],[12,-9,7],6,coat,8);
  arm.rod([12,-9,7],[4,-13,21],3.9,skin,8);
  ellipse(arm,4,-13,21,4,3.5,5.1,skin,9,4);
  // One physical fish follows the wrist between the basket and its own tray.
  const working=batch('market-working-bream',root);
  fish(working,0,0,0,.69,.22,'bream');
  arm.rod([0,-13.4,19],[1.4,-16.6,23],1.75,skin,6);

  // A cook from the quay waits outside the receiving hatch with her creel.
  // The fish and cooking pots occupy different sides of this sill. The
  // bearer walks along its outer edge, leaving the public counter free.
  const buyerSpot=new T.Group();buyerSpot.name='market:quay-cook';root.add(buyerSpot);
  const {across:cookX,depth:cookZ}=quayCookPlace;
  buyerSpot.position.set(cookX,grade(cookX,cookZ),cookZ);
  // Only the cook's clothing near the rear lamp gets its warm bounce;
  // one shared uniform follows the basket as both move along the sill.
  const apronLight={value:0};
  const workwear=site.cookBody?keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})):undefined;
  if(workwear){
    workwear.customProgramCacheKey=()=>'coast-hatch-lantern';
    workwear.onBeforeCompile=shader=>{
      shader.uniforms.apronLight=apronLight;
      shader.vertexShader='varying float apronH;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\napronH=position.y;');
      shader.fragmentShader='uniform float apronLight;varying float apronH;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.86,.52,.23)*apronLight*(.18+.82*smoothstep(14.,99.,apronH));');
    };
  }
  const cook=batch('market-quay-cook',buyerSpot,workwear);
  for(const side of [-1,1]){
    cook.rod([side*5.5,39,0],[side*6,5,1],4.5,'#424e4d',7);
    ellipse(cook,side*6,3,2,5.1,3.2,8.2,'#5f5341',8,3);
  }
  const layers=[[27,13,9,0],[43,12,8,0],[64,14,8.8,1.2],[75,16,8.2,1.8],[81,7,4.8,2.3]];
  const coatEdge=(i,j)=>{
    const [y,rx,rz,dz]=layers[i],a=j*tau/10;
    return [rx*Math.cos(a),y,dz+rz*Math.sin(a)];
  };
  for(let i=1;i<layers.length;i++)for(let j=0;j<10;j++)
    cook.quad(coatEdge(i-1,j),coatEdge(i,j),coatEdge(i,j+1),coatEdge(i-1,j+1),i<3?'#965a43':'#b97750');
  cook.quad([-8,72,9],[-2,75,10],[9,60,9],[5,57,10],'#e1c39a');
  cook.quad([-9,54,8],[10,54,8],[13,27,7],[-11,27,7],'#728781');
  cook.box(0,55,1,25,5,15,'#4e6662');
  ellipse(cook,0,88,2,9.8,11.2,9.1,'#dcaa7f',11,6);
  ellipse(cook,0,94,0,10.1,8.4,9.1,'#5b4b40',10,4);
  ellipse(cook,0,93,-9,5.9,5.5,4.6,'#6a594b',8,4);
  ellipse(cook,0,87,10.3,2.1,2.9,2.6,'#d09b73',7,4);
  for(const side of [-1,1]){
    ellipse(cook,side*3.8,89,9.8,.8,.6,.65,'#494438',6,3);
    cook.rod([side*12.5,74,1],[side*17,62,6],4.9,'#b57652',8);
    cook.rod([side*17,62,6],[side*13.4,65.5,15],3.4,'#d9a57e',7);
    ellipse(cook,side*13,65.5,15.5,3,2.8,3.1,'#d8a47e',7,3);
  }
  // A tied indigo kerchief and flattened woven brim keep a distinct silhouette.
  ellipse(cook,0,98,1,14.6,1.8,12.4,'#b7a47c',12,3);
  ellipse(cook,0,100,1,9.3,4.2,8.7,'#af9a70',12,4);
  cook.box(0,98,1,17.4,2.2,14.3,'#64766d');
  const creel=(j,t)=>{
    const a=tau*j/12;
    return [(10+4*t)*Math.cos(a),39+18*t,13+(4.5+2.3*t)*Math.sin(a)];
  };
  for(let j=0;j<12;j++){
    cook.quad(creel(j,0),creel(j+1,0),creel(j+1,1),creel(j,1),j%2?'#b39765':'#a58a58');
    for(const level of [.24,.56,1])cook.rod(creel(j,level),creel(j+1,level),level===1?.9:.55,'#d3b782',4);
  }
  for(const side of [-1,1]){
    cook.rod([side*13,56,13],[side*13,66,15],1.3,'#c0a171',5);
    cook.rod([side*13,66,15],[side*6,67,15.5],1.1,'#c0a171',5);
  }
  const cookMesh=cook.finish(),walkShift=site.cookBody && quayCookShift();
  const cookBase=cookMesh.geometry.attributes.position,cookPose=new Float32Array(cookBase.count*3);
  for(let i=0;i<cookBase.count;i++){
    const y=cookBase.getY(i),rise=Math.max(0,(y-51)/55);
    // Bend the back, then lower the chin to look into the basket under the hatch.
    cookPose[i*3]=cookBase.getX(i);
    cookPose[i*3+1]=y-5.2*rise*rise;
    cookPose[i*3+2]=cookBase.getZ(i)+7.4*rise*rise;
  }
  const poses=[new T.Float32BufferAttribute(cookPose,3)];
  if(walkShift)for(const leading of [-1,1]){
    const vertices=new Float32Array(cookBase.array);
    for(let i=0;i<cookBase.count;i++){
      const y=cookBase.getY(i),leg=Math.max(0,1-y/39),dir=Math.sign(cookBase.getX(i))*leading;
      vertices[i*3+2]+=dir*12*leg;
      if(dir>0)vertices[i*3+1]+=3.6*leg*leg;
    }
    poses.push(new T.Float32BufferAttribute(vertices,3));
  }
  cookMesh.geometry.morphAttributes.position=poses;
  cookMesh.updateMorphTargets();
  let basketFish;
  if(walkShift){
    const goods=batch('quay-cooks-catch',buyerSpot,workwear);
    fish(goods,-.4,54.7,13.2,.76,-.12,'bream');
    fish(goods,1.8,54.1,15.7,.6,.29,'mackerel');
    basketFish=goods.finish();basketFish.visible=false;
  }

  // Painted cedar board spans the two center bays. Artwork is original, stays
  // legible at phone resolution, and never introduces a transparent surface.
  const canvas=globalThis.document?.createElement('canvas');
  if(canvas){
    // The signwriter repeats one indigo shop seal at the street and receiving
    // doors. Both painted faces share one atlas, one submission and real timber backs.
    canvas.width=512;canvas.height=256;
    const g=canvas.getContext('2d'),pos=[],uv=[],ix=[];
    const labels=[
      {text:'海辺の魚市',x:17,y:217,z:102,w:161,h:32,facing:1},
      {text:'荷 受',x:52,y:162,z:-100,w:78,h:19,facing:-1}
    ];
    for(const [i,b] of labels.entries()){
      const top=i*128;
      g.fillStyle=i?'#284449':'#e7c995';g.fillRect(0,top,512,128);
      for(let j=0;j<45;j++){
        const xx=(j*157)%495,yy=top+(j*53)%128;
        g.fillStyle=i?'rgba(221,219,173,.08)':'rgba(119,78,45,.16)';
        g.fillRect(xx,yy,29+(j*31)%130,1);
      }
      g.strokeStyle=i?'#d6b685':'#815b3d';g.lineWidth=4;g.strokeRect(8,top+8,496,112);
      if(!i){
        g.fillStyle='#355956';g.beginPath();g.arc(62,top+64,37,0,tau);g.fill();
        g.strokeStyle='#ebcda0';g.lineWidth=5;g.beginPath();g.moveTo(35,top+62);
        g.bezierCurveTo(49,top+42,73,top+42,87,top+61);g.bezierCurveTo(69,top+76,52,top+76,35,top+62);g.stroke();
        g.fillStyle='#ebcda0';g.beginPath();g.arc(75,top+59,3.4,0,tau);g.fill();
      }
      g.fillStyle=i?'#efd6a6':'#45372c';g.textAlign='center';g.textBaseline='middle';g.font='bold 79px serif';
      g.fillText(b.text,i?256:297,top+66,i?345:361);
      roof.box(b.x,b.y,b.z-b.facing*3.7,b.w+7,b.h+6,6,'#74543c');
      for(const t of [-.38,.38])roof.rod([b.x+b.w*t,b.y+b.h*.48,b.z-b.facing*3],
        [b.x+b.w*t,b.y+b.h*.48+8,b.z-b.facing*8],1.6,'#6e6559',5);
      const k=pos.length/3;
      for(const [x,y,u,v] of [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]]){
        pos.push(b.x+b.facing*x*b.w/2,b.y+y*b.h/2,b.z);uv.push(u,1-(i+1-v)/2);
      }
      ix.push(k,k+1,k+2,k,k+2,k+3);
    }
    const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
    const nameboard=new T.Mesh(geo,keep(new T.MeshLambertMaterial({map})));
    nameboard.name='coast:market-signwritten-boards';root.add(nameboard);
  }
  frame.finish();detail.finish();stock.finish();roof.finish();
  const canopyMesh=awning.finish(), points=canopyMesh.geometry.attributes.position;
  const clothUV=new Float32Array(points.count*2);
  for(let i=0;i<points.count;i++){
    const x=points.getX(i);
    clothUV[i*2]=x<0 ? (x+151)/137 : 1-(x-9)/134;
    clothUV[i*2+1]=(points.getZ(i)-95)/54;
  }
  canopyMesh.geometry.setAttribute('uv',new T.BufferAttribute(clothUV,2));
  const lightGlass=glow.finish(),sellerMesh=clerk.finish();arm.finish();
  // When sorting, the merchant looks down at his own wrist before looking
  // back to the visitor. The cap, nose and eyes turn together about the neck.
  // Lower cloth and the separate working arm retain their working positions.
  if(walkShift){
    const rest=sellerMesh.geometry.getAttribute('position'),studying=new Float32Array(rest.array);
    for(let i=0;i<rest.count;i++){
      const y=rest.getY(i),weight=T.MathUtils.smoothstep(y,73,81);
      if(!weight)continue;
      const pitch=.235*weight,turn=.23*weight;
      const x=rest.getX(i)+1,z=rest.getZ(i)-10,dy=y-76;
      const zx=z*Math.cos(pitch)+dy*Math.sin(pitch);
      studying[i*3]=x*Math.cos(turn)+zx*Math.sin(turn)-1;
      studying[i*3+1]=76+dy*Math.cos(pitch)-z*Math.sin(pitch);
      studying[i*3+2]=10+zx*Math.cos(turn)-x*Math.sin(turn);
    }
    sellerMesh.geometry.morphAttributes.position=[new T.Float32BufferAttribute(studying,3)];
    sellerMesh.updateMorphTargets();
  }
  const bream=working.finish();bream.position.fromArray(breamPlaces.basket);
  const seller=site.seller||{across:31,depth:51},shift=fishmongerShift(T,seller);
  const shoulder=new T.Vector3(5,71,6),wrist=new T.Vector3(4,-13,21),wristLength=wrist.length();
  const neutral=wrist.clone().normalize(),direction=new T.Vector3(),up=new T.Vector3(0,1,0);
  let lastMove=null,stance=0,cookGreeting=0;
  const tag=buyerSpot.userData;
  if(walkShift)tag.collider=site.cookBody;
  // Bake the common overhang's skylight, corner occlusion and lantern bounce
  // into the existing vertex colours. This costs no draws or per-frame rays.
  // Local coordinates also shade the seller and wares inside the same room.
  root.updateMatrixWorld(true);
  const fromWorld=root.matrixWorld.clone().invert(), p=new T.Vector3(), normal=new T.Vector3();
  const matrix=new T.Matrix4(),normalMatrix=new T.Matrix3();
  root.traverse(mesh=>{
    if(!mesh.isMesh || mesh===lightGlass || !mesh.material.vertexColors)return;
    const g=mesh.geometry,pos=g.attributes.position,col=g.attributes.color,norm=g.attributes.normal;
    if(!col)return;
    matrix.multiplyMatrices(fromWorld,mesh.matrixWorld);normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(norm,i).applyMatrix3(normalMatrix).normalize();
      const covered=p.y<185 && Math.abs(p.x)<155;
      const depth=T.MathUtils.smoothstep(101-p.z,9,160);
      const belowEave=T.MathUtils.smoothstep(p.y,122,182);
      const overhang=covered?(1-T.MathUtils.smoothstep(p.z,55,126))*(.35+.65*belowEave):0;
      const corner=covered?1-(.07+.25*depth+.20*depth*belowEave):1;
      const up=.89+.11*Math.max(0,normal.y),sky=corner*up*(1-.19*overhang);
      const glowDistance=Math.min(Math.hypot(p.x+118,p.y-143,p.z-102),Math.hypot(p.x-124,p.y-143,p.z-69));
      const lanternBounce=covered?.40*Math.max(0,1-glowDistance/118):0;
      // A real open frontage admits diffuse sky onto the bright ice and the
      // fishmonger's head, while preserving the deep shade near the back.
      const frontSky=covered && p.y>55 && p.y<123 ?.28*T.MathUtils.smoothstep(p.z,12,65):0;
      const floorBounce=covered?.055*Math.max(0,1-p.y/98)*Math.max(0,1-depth):0;
      const red=col.getX(i)*(sky+frontSky+lanternBounce+floorBounce);
      const green=col.getY(i)*(sky+frontSky+.50*lanternBounce);
      const blue=col.getZ(i)*(sky+frontSky*.91)*(1+.09*overhang);
      // Normalized byte attributes wrap above 1. Preserve hue when the base
      // colour and baked light together exceed the available white point.
      const peak=Math.max(1,red,green,blue);
      col.setXYZ(i,red/peak,green/peak,blue/peak);
    }
    col.needsUpdate=true;
  });
  const cos=Math.cos(site.yaw),sin=Math.sin(site.yaw);
  return (air,seconds,player,camera,env,round)=>{
    const sunny=env?.weather==='sunny';
    rainOnBoards.value=env?.weather==='rain'||env?.weather==='storm'?1:0;
    warmExposure.value=(!env || env.time==='night')?0:(sunny?1:.22)*(env.time==='evening'?1:.62);
    if(daylight)localSun.value.copy(daylight.position).sub(daylight.target.position).applyAxisAngle(up,-site.yaw).normalize();
    if(player){
      const dx=player.x-site.x,dz=site.z-player.z;
      const localX=dx*cos-dz*sin,localZ=dx*sin+dz*cos;
      const duty=walkShift?.(seconds,env,round,localX,localZ);
      if(duty){
        if(buyerSpot.position.x!==duty.x||buyerSpot.position.z!==duty.z)
          buyerSpot.position.set(duty.x,grade(duty.x,duty.z),duty.z);
        site.cookBody.x=site.x+duty.x*cos+duty.z*sin;
        site.cookBody.z=site.z+duty.x*sin-duty.z*cos;
        tag.duty=duty.duty;tag.hasCatch=duty.loaded;
        hatchLight.value=env.time==='night'?1:env.time==='evening'?.62:rainOnBoards.value*.28;
        apronLight.value=hatchLight.value*(1-T.MathUtils.smoothstep(Math.abs(8-duty.x),6,85));
        const foot=Math.sin(duty.step)*duty.walk;
        cookMesh.morphTargetInfluences[1]=Math.max(0,-foot);
        cookMesh.morphTargetInfluences[2]=Math.max(0,foot);
        basketFish.visible=duty.loaded && Math.abs(localX)<550 && Math.abs(localZ)<550;
      }
      if(Math.abs(localX)<900 && Math.abs(localZ)<900){
        const work=shift(seconds,env,localX,localZ,round);
        const dt=lastMove===null?.2:Math.min(.4,Math.max(0,seconds-lastMove));
        lastMove=seconds;vendor.userData.activity=work.action;
        const shelter=env?.weather==='storm'||env?.weather==='rain',late=env?.time==='night';
        const checking=.5+.5*Math.sin(seconds*(late?.37:.64)+1.8);
        const cx=buyerSpot.position.x,cz=buyerSpot.position.z;
        const curious=duty?duty.attending:localZ<-92 && Math.hypot(localX-cx,localZ-cz)<106;
        // Lower the basket and bow once when the traveller actually speaks.
        if(buyerSpot.userData.greet){cookGreeting=1.6;buyerSpot.userData.greet=false;}
        cookGreeting=Math.max(0,cookGreeting-dt);
        const bow=cookGreeting>0 ? Math.sin(Math.PI*cookGreeting/1.6)**2 : 0;
        const receiving=round?.phase==='landing' ? .24+.68*Math.sin(Math.PI*round.delivery)**2 : 0;
        cookMesh.morphTargetInfluences[0]=Math.max(bow,curious ? .14 : duty?.resting ? .22 : Math.max(receiving,checking*(shelter ? .84 : .65)));
        // Her creel normally faces the loading sill. A walker arrives from the
        // opposite side: turn to meet them instead of bowing into the wall.
        let cookBearing=-.23+.14*Math.sin(seconds*.42);
        if(round?.phase==='returning'||round?.phase==='landing'){
          const bx=round.position.x-site.x,bz=round.position.z+site.z;
          cookBearing=Math.atan2(bx*cos-bz*sin-cx,bx*sin+bz*cos-cz);
        }
        if(duty?.resting)cookBearing=2.76+.09*checking;
        if(duty?.walk>.12)cookBearing=duty.heading;
        if(curious)cookBearing=Math.atan2(localX-cx,localZ-cz);
        const cookTurn=Math.atan2(Math.sin(cookBearing-buyerSpot.rotation.y),Math.cos(cookBearing-buyerSpot.rotation.y));
        buyerSpot.rotation.y+=T.MathUtils.clamp(cookTurn,-2.65*dt,2.65*dt);
        buyerSpot.userData.activity=cookGreeting>0?'浜の食卓の話をする':curious?'籠を抱いて会釈する':round?.phase==='landing'?'水揚げに籠を差し出す':round?.phase==='returning'?'沖から帰ってくる漁船を見守る':late?'荷受け口で明日の仕込みを待つ':'荷受け口で魚籠を確かめる';
        if(duty && !curious && !cookGreeting)tag.activity=duty.walk>.2?'魚籠を抱えて歩く':duty.duty;
        bream.position.copy(work.fish);bream.rotation.z=.13*work.lift;
        if(walkShift){
          const inspecting=work.serving?.04:work.lift>.02?.92:.46+.29*Math.sin(seconds*.53);
          sellerMesh.morphTargetInfluences[0]+=(inspecting-sellerMesh.morphTargetInfluences[0])*(1-Math.exp(-dt*3));
        }
        const bearing=Math.atan2(work.lookX-seller.across,work.lookZ-seller.depth);
        const delta=Math.atan2(Math.sin(bearing-vendor.rotation.y),Math.cos(bearing-vendor.rotation.y));
        vendor.rotation.y+=delta*(1-Math.exp(-dt*4));
        // A half-step fits inside the original seller collider. Keep the shoulder
        // and wrist attached while the same individual bream crosses the counter.
        stance+=((work.serving?1.4:5.8)-stance)*(1-Math.exp(-dt*4));
        vendor.position.x=seller.across+Math.sin(vendor.rotation.y)*stance;
        vendor.position.z=seller.depth+Math.cos(vendor.rotation.y)*stance;
        direction.copy(work.hand).sub(vendor.position).applyAxisAngle(up,-vendor.rotation.y)
          .multiplyScalar(1/vendor.scale.x).sub(shoulder);
        armPivot.scale.setScalar(T.MathUtils.clamp(direction.length()/wristLength,.66,1.23));
        armPivot.quaternion.setFromUnitVectors(neutral,direction.normalize());
      }
    }
    sailWeather.value.set(seconds*(1.1+.08*(air?.wind??0)),Math.min(2.8,(air?.wind??0)*.58));
  };
}
