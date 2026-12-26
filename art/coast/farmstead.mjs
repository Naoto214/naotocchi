// The coast-facing common is worked from three different buildings. All plans
// are in collider-local coordinates (long side X, public long frontage -Z).
const REED=0,CEDAR=1,STONE=2,SLATE=3,LIME=4,CLAY=5,WEAVE=6,PLAIN=7;
const pale='#fff7e7',ash='#a89073',wood='#996d4e',dark='#644a3f';

export function joinery(T){
  const points=[],colours=[],uv=[],glow=[],cloth=[],brush=new T.Color();
  function face(vertices,tex=PLAIN,tint='#fff',lamp=0,freeEdge){
    brush.set(tint);
    const xy=[[0,0],[1,0],[1,1],[0,1]],indices=vertices.length===3?[0,1,2]:[0,1,2,0,2,3];
    const u0=(tex%4*256+7)/1024,v0=(256-Math.floor(tex/4)*256+7)/512;
    for(const i of indices){
      points.push(...vertices[i]);colours.push(Math.round(255*brush.r),Math.round(255*brush.g),Math.round(255*brush.b));
      uv.push(u0+xy[i][0]*242/1024,v0+xy[i][1]*242/512);glow.push(lamp);cloth.push(freeEdge?.[i]??0);
    }
  }
  function block(x,y,z,w,h,d,tex=PLAIN,tint='#fff',lamp=0){
    const l=x-w/2,r=x+w/2,n=z-d/2,f=z+d/2,t=y+h;
    face([[r,y,n],[l,y,n],[l,t,n],[r,t,n]],tex,tint,lamp);
    face([[l,y,f],[r,y,f],[r,t,f],[l,t,f]],tex,tint,lamp);
    face([[l,y,n],[l,y,f],[l,t,f],[l,t,n]],tex,tint,lamp);
    face([[r,y,f],[r,y,n],[r,t,n],[r,t,f]],tex,tint,lamp);
    face([[l,t,f],[r,t,f],[r,t,n],[l,t,n]],tex,tint,lamp);
    face([[l,y,n],[r,y,n],[r,y,f],[l,y,f]],tex,tint,lamp);
  }
  function beam(a,b,rad,col,segments=5,tail=rad){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start).normalize();
    const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),v=new T.Vector3().crossVectors(axis,u);
    const p=(o,r,i)=>o.clone().addScaledVector(u,r*Math.cos(i*Math.PI*2/segments)).addScaledVector(v,r*Math.sin(i*Math.PI*2/segments)).toArray();
    for(let i=0;i<segments;i++)face([p(start,rad,i),p(start,rad,i+1),p(end,tail,i+1),p(end,tail,i)],PLAIN,col);
    for(let i=1;i<segments-1;i++)face([p(end,tail,0),p(end,tail,i+1),p(end,tail,i)],PLAIN,col);
  }
  function finish(){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geom.setAttribute('color',new T.Uint8BufferAttribute(colours,3,true));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geom.setAttribute('hearth',new T.Uint8BufferAttribute(glow,1,true));
    geom.setAttribute('freeHem',new T.Uint8BufferAttribute(cloth,1,true));
    geom.computeVertexNormals();
    const n=geom.attributes.normal.array;
    geom.setAttribute('normal',new T.Int16BufferAttribute(n.map(x=>Math.round(x*32767)),3,true));
    return geom;
  }
  return {face,block,beam,finish};
}

export function farmShell(T,style,far=false){
  const {face,block,beam,finish}=joinery(T);
  const house=style==='kitchen',dry=style==='drying',barn=style==='barn';
  const e=house?.58:dry?.56:.62,ridge=house?1.04:dry?.91:.96;
  const length=house?.46:.465,wallZ=house?.315:dry?.345:.335,base=.082;
  const coating=barn?CEDAR:LIME,roof=house?REED:dry?CLAY:SLATE;
  const post=house?'#7a5840':dry?'#795c49':'#855e47';
  block(0,-.17,0,length*2,base+.17,wallZ*2,STONE,'#eeeedc');
  block(0,base,0,length*2,e-base,wallZ*2,coating,barn?'#fff7e4':dry?'#e1b99a':pale);
  // Each projecting post, reveal and sill has a back and returns at the ends.
  for(const side of [-1,1]){
    for(const x of (far?[-length+.012,length-.012]:[-length+.012,-.155,.155,length-.012]))block(x,base,side*wallZ,.027,e-base,.028,PLAIN,post);
    for(const y of [base,e-.045])block(0,y,side*wallZ,length*2+.016,.036,.036,PLAIN,post);
    if(!far)for(const x of [-length,length]){
      block(x,base,side*(wallZ-.015),.035,e-base,.037,PLAIN,wood);
      block(x,.19,side*.13,.018,.024,.205,PLAIN,ash);
    }
  }
  // A trained pear grows along the cool end of the drying house. Wood rails
  // stand separate from the plaster; the fruit and folded leaves cast onto it.
  if(!far)for(const s of [-1,1]){
    const xx=s*(length+.007);
    if(house){
      block(xx,.292,.024,.025,.176,.206,PLAIN,dark);
      block(xx+s*.016,.31,.024,.018,.141,.176,PLAIN,'#9aa69b',198);
      for(const zz of [-.03,.039,.095])block(xx+s*.029,.31,zz,.018,.142,.008,PLAIN,post);
      block(xx+s*.024,.375,.024,.021,.009,.18,PLAIN,wood);
      block(xx+s*.016,.279,.024,.065,.022,.239,PLAIN,ash);
    }
    if(dry){
      for(const y of [.19,.30,.41])block(xx+s*.018,y,0,.016,.012,.53,PLAIN,'#ae9474');
      for(const z of [-.247,.247])block(xx+s*.026,.087,z,.025,.391,.018,CEDAR,'#e6cd9b');
      const stem=xx+s*.038;
      beam([stem,.08,-.055],[stem+s*.009,.41,.032],.012,'#705743',6,.007);
      for(const branch of [-1,1])for(let i=0;i<3;i++){
        const h=.18+i*.103,z=.014+(i-1)*.026;
        beam([stem,h,z],[stem,h+.04,z+branch*.20],.007,'#826044',5,.003);
        for(let k=0;k<6;k++){
          const zz=z+branch*(.032+k*.036),yy=h+.016+k*.0064;
          const mid=[stem+s*.02,yy+.025,zz+branch*.01],tip=[stem+s*.008,yy+.044,zz+branch*.034];
          face([[stem,yy,zz],[stem+s*.017,yy+.016,zz+branch*.04],mid],PLAIN,'#657b42');
          face([[stem+s*.017,yy+.016,zz+branch*.04],tip,mid],PLAIN,'#85944d');
          if((i+k)%3===0)beam([stem+s*.021,yy,zz],[stem+s*.02,yy-.027,zz],.009,'#c4a953',7,.014);
        }
      }
    }
  }
  function lightWindow(x,z,sign){
    const width=dry?.146:.166,h=.183,y=.268;
    block(x,y-.018,z,width+.045,h+.042,.028,PLAIN,dark);
    block(x,y,z+sign*.018,width,h,.016,PLAIN,house?'#93a7a0':'#899897',222);
    if(far)return;
    for(const offset of [-width/6,width/6])block(x+offset,y,z+sign*.036,.009,h,.016,PLAIN,wood);
    block(x,y+h*.48,z+sign*.034,width,.009,.018,PLAIN,wood);
    block(x,y-.03,z+sign*.025,width+.065,.026,.092,PLAIN,ash);
    if(house){
      for(const edge of [-1,1]){
        const cx=x+edge*(width*.5+.037);
        block(cx,y,z,.054,h,.026,CEDAR,'#72938c');
        for(const yy of [.04,.135])block(cx,y+yy,z+sign*.018,.052,.01,.01,PLAIN,'#6d837a');
      }
    }
  }
  function door(x){
    const z=-wallZ,wide=barn?.25:.173,top=barn?.493:.433;
    block(x,base,z,wide+.047,top-base+.037,.03,PLAIN,dark);
    block(x,base+.005,z-.016,wide,top-base,.028,CEDAR,barn?'#b69475':dry?'#8ba09a':'#c8af85');
    if(far)return;
    for(const yy of [base+.034,top-.046])block(x,yy,z-.036,wide,.018,.024,PLAIN,wood);
    if(barn)beam([x-wide*.46,base+.05,z-.052],[x+wide*.46,top-.04,z-.052],.01,ash,4);
    block(x+wide*.28,base+.142,z-.042,.015,.014,.015,PLAIN,'#343a35');
    for(let j=0;j<2;j++)block(x,.005+j*.035,z-.088+j*.026,wide+.095,.037,.096,STONE,'#e9e6d3');
  }
  door(barn?-.05:0);
  for(const sign of [-1,1]){
    const z=sign*wallZ;
    if(!barn){for(const x of sign<0?[-.303,.303]:[-.27,.22])lightWindow(x,z,sign);}
    else for(const x of [-.30,.30]){
      block(x,.31,z,.168,.178,.022,PLAIN,'#413f35');
      if(!far)for(let i=0;i<5;i++)block(x-.075+i*.037,.316,z+sign*.021,.018,.164,.018,PLAIN,'#a38b68');
    }
  }
  // A common ridge direction, three distinct roof constructions. The reed
  // planes curve progressively from a thick, dark thatch skirt to a short hip.
  const end=.54,span=house?.51:dry?.443:.493,hip=house?.22:0;
  const profile=house?[[1,e-.052],[.68,e+.115],[.34,e+.319],[0,ridge]]:[[1,e-.018],[.48,e+(ridge-e)*.51],[0,ridge]];
  for(const sign of [-1,1]){
    for(let j=0;j<profile.length-1;j++){
      const [v0,y0]=profile[j],[v1,y1]=profile[j+1],lo=end-(1-v0)*hip,hi=end-(1-v1)*hip;
      for(let i=0;i<4;i++){
        const l=-1+i*.5,r=l+.5;
        face([[l*lo,y0,sign*span*v0],[r*lo,y0,sign*span*v0],[r*hi,y1,sign*span*v1],[l*hi,y1,sign*span*v1]],roof,'#fff5dc');
      }
      if(hip)for(const k of [-1,1])face([[k*lo,y0,sign*span*v0],[k*lo,y0,0],[k*hi,y1,0],[k*hi,y1,sign*span*v1]],roof,'#f5ebd3');
    }
    block(0,e-.09,sign*span,end*2,.055,house?.046:.028,house?REED:CEDAR,house?'#dbc49b':'#b09b83');
    if(!far)for(let i=0;i<8;i++)block(-.46+i*.13,e-.092,sign*(span-.059),.026,.038,.09,PLAIN,post);
  }
  if(!hip){
    for(const s of [-1,1]){
      face([[s*length,e-.018,-wallZ],[s*length,e-.018,wallZ],[s*length,ridge-.045,0]],CEDAR,barn?'#c3ad8d':'#f1d4b0');
      for(const zz of [-1,1])beam([s*end,e-.022,zz*span],[s*end,ridge,0],.016,wood,4);
      block(s*(length+.002),e+.026,0,.025,.094,.153,PLAIN,dark);
      if(!far)for(let i=0;i<3;i++)block(s*(length+.021),e+.032+i*.031,0,.029,.012,.156,PLAIN,ash);
    }
  }
  beam([-end+hip,ridge+.002,0],[end-hip,ridge+.002,0],house?.034:.020,house?'#aa8d5a':wood,8);
  if(house){
    // The stone bread oven sits against the rear wall, with a capped flue
    // emerging through the roof. Split firewood is stacked under its hood.
    block(-.21,base,.35,.27,.24,.176,STONE,'#d8c4a5');
    block(-.225,.293,.351,.118,.553,.118,STONE,'#d1c0ac');
    block(-.225,.836,.351,.152,.033,.15,PLAIN,'#896c54');
    block(-.225,.866,.351,.125,.043,.12,PLAIN,'#b8a18b');
    if(!far)for(let row=0;row<3;row++)for(let i=0;i<5-row;i++){
      const x=.075+(i+row*.5)*.053;
      beam([x,.099+row*.036,.34],[x,.104+row*.036,.45+.012*Math.sin(i)],.025,'#886747',6,.021);
    }
    // A short, split indigo entrance curtain hangs from the porch lintel.
    // The sleeves share the atlas draw and shade as solid, folded cotton.
    beam([-.162,.449,-.413],[.162,.449,-.413],.006,'#887458',6);
    for(let j=0;j<3;j++){
      const left=-.143+j*.099;
      for(let k=0;k<3;k++){
        const x0=left+k*.031,x1=x0+.031;
        const p=(x,t,fold)=>[x,.445-t*(.111+.012*Math.sin(j*3)), -.412-.014*t-.011*Math.sin(j*2+fold*2.3)];
        const band=(top,bottom,col)=>face([p(x0,bottom,k),p(x1,bottom,k+1),p(x1,top,k+1),p(x0,top,k)],PLAIN,col,0,
          [bottom,bottom,top,top].map(v=>Math.round(v*255)));
        band(0,.66,['#517d84','#688d8c','#5e8589'][k]);band(.66,.74,'#d4c4a2');band(.74,1,['#547d82','#658d8f','#5e8785'][k]);
      }
    }
    if(!far)for(let i=0;i<5;i++)beam([-.43+i*.20,.456,-.465],[-.43+i*.20,.546,-.34],.009,wood,5);
    block(0,.454,-.392,.88,.018,.149,CEDAR,'#d7bd99');
    for(const x of [-.425,.425])block(x,base,-.448,.025,.375,.032,PLAIN,post);
  }else if(dry){
    // The woven drying screens hang free of the wall between timber braces.
    for(const x of [-.38,-.20,.20,.38])block(x,.123,.385,.145,.245,.014,WEAVE,'#e2cea5');
    for(const x of [-.463,0,.463])block(x,base,.425,.028,.36,.028,PLAIN,post);
    block(0,.429,.401,.96,.024,.118,CEDAR,'#b4a387');
    if(!far)for(const x of [-.315,-.17,.14,.29])for(let k=0;k<3;k++)
      beam([x+k*.024,.42,.434],[x+k*.024-.008,.36-.02*Math.cos(k),.44],.007,'#ceae67',5,.013);
  }else{
    for(const x of [-.39,.39]){
      block(x,base,-.446,.031,.419,.031,PLAIN,post);
      beam([x,.374,-.448],[x+(x>0?-.10:.10),.496,-.445],.015,wood,4);
    }
    face([[-.445,.493,-.346],[.445,.493,-.346],[.445,.428,-.661],[-.445,.428,-.661]],SLATE,'#eedbc0');
    block(0,.405,-.646,.897,.029,.029,PLAIN,wood);
    if(!far)for(const x of [-.387,.387])beam([x,.35,-.446],[x,.421,-.632],.014,wood,5);
    beam([.214,.43,-.59],[.214,.366,-.59],.004,dark,6);
    block(.214,.305,-.59,.043,.064,.041,PLAIN,'#f0c18b',255);
    for(const y of [.301,.367])block(.214,y,-.59,.053,.009,.051,PLAIN,dark);
    for(const x of [.19,.238])block(x,.31,-.613,.006,.054,.006,PLAIN,wood);
    if(!far)for(let i=0;i<4;i++)block(-.32+i*.19,.117,.384,.16,.13,.077,WEAVE,'#cfad7a');
    for(const s of [-1,1])beam([s*length,.109,-wallZ*.84],[s*length,.58,wallZ*.84],.017,'#a98a66',4);
  }
  return finish();
}

export function placeFarmShell(mesh,ob,groundY){
  mesh.position.set(ob.x,groundY,-ob.z);
  // Simulation boxes use game-space bearing (sin a, cos a) for their long
  // axis; rendering flips world Z. This aligns all four walls to their bounds.
  mesh.rotation.y=Math.PI/2-ob.collision.ang;
  mesh.scale.set(ob.collision.hw*2,Math.max(245,ob.height*.85),ob.collision.hd*2);
}

export function farmMaterial(T,keep){
  const map=keep(new T.TextureLoader().load(new URL('./surfaces/farm-craft.webp',import.meta.url).href));
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
  const mat=keep(new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}));
  const evening={value:0},phase={value:0},breeze={value:0};
  mat.onBeforeCompile=s=>{
    s.uniforms.farmEvening=evening;s.uniforms.farmPhase=phase;s.uniforms.farmBreeze=breeze;
    s.vertexShader='attribute float hearth,freeHem;uniform float farmPhase,farmBreeze;varying float vHearth;\n'+s.vertexShader
      .replace('#include <color_vertex>','#include <color_vertex>\nvHearth=hearth;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z-=freeHem*farmBreeze*(.013+.010*sin(farmPhase+position.x*29.));');
    s.fragmentShader='uniform float farmEvening; varying float vHearth;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.0,.43,.10)*farmEvening*vHearth;');
  };
  return {mat,evening,phase,breeze};
}

// Rigidly weighted cloth, limbs and basket form one skinned draw. Animation
// pivots at the joints and leaves the woven basket level as the worker walks.
function makeGrower(T,keep){
  const g=joinery(T),ids=[],bones=[];
  function part(name,parent,pivot,draw){
    const bone=new T.Bone();bone.name=name;bone.position.set(...pivot);
    if(parent)parent.add(bone);
    bones.push(bone);bone.updateWorldMatrix(true,false);
    const center=bone.getWorldPosition(new T.Vector3());
    function ring(levels,colors,sides=10,dx=0,dz=0){
      const p=(level,i)=>[center.x+dx+Math.cos(i/sides*2*Math.PI)*level[1],center.y+level[0],center.z+dz+Math.sin(i/sides*2*Math.PI)*level[2]];
      for(let j=1;j<levels.length;j++)for(let i=0;i<sides;i++){
        g.face([p(levels[j-1],i),p(levels[j],i),p(levels[j],i+1),p(levels[j-1],i+1)],PLAIN,colors[j-1]||colors[0]);
        ids.push(...Array(6).fill(bones.length-1));
      }
    }
    function box(x,y,z,w,h,d,col,lamp=0){
      g.block(center.x+x,center.y+y,center.z+z,w,h,d,PLAIN,col,lamp);
      ids.push(...Array(36).fill(bones.length-1));
    }
    function beam(a,b,r,c){
      g.beam(a.map((v,i)=>v+center.getComponent(i)),b.map((v,i)=>v+center.getComponent(i)),r,c,6);
      ids.push(...Array(48).fill(bones.length-1));
    }
    draw({ring,box,beam});return bone;
  }
  const root=part('root',null,[0,0,0],()=>{});
  const torso=part('jacket',root,[0,36,0],({ring,box})=>{
    ring([[-3,12,9],[2,16,12],[11,15.5,11.5],[26,18,12],[31,8,7]],['#3c5055','#486974','#587e82','#64898b']);
    box(0,-2,8.1,20,23,4,'#c7aa83');box(0,15,10.6,21,2.4,3,'#937c58');
    box(0,25,8.2,10,5,3,'#d7c7a7');
  });
  const head=part('head',torso,[0,31,0],({ring,box})=>{
    ring([[0,6,5],[4,11,9],[14,12,11],[22,9,9],[23,3,3]],['#ac8264','#c29471','#cca281','#55463a']);
    box(-4,12,9.6,1.7,2.1,1.1,'#4c4036');box(4,12,9.6,1.7,2.1,1.1,'#4c4036');box(0,8.8,10.5,3.2,3.2,2.2,'#ac7b5f');
    ring([[16,10,9],[15,21,18],[18,20,17],[21,12,10],[28,9,8],[29,4,3]],['#886c49','#b4935c','#d9bd81','#ad8e58','#d0b57c'],14);
    ring([[20.8,12.2,10.2],[23.2,11.3,9.3]],['#76634d'],14);
  });
  const arms=[],legs=[];
  for(const k of [-1,1]){
    const arm=part('sleeve'+k,torso,[k*14,24,0],({ring})=>{
      ring([[-23,3.1,3.4],[-20,4.8,4.4],[-13,4.9,5.3],[-10,7,6.3],[0,7.6,6.8],[2,3,3]],['#bf9877','#d2a684','#c5bca5','#537b80','#64868a'],8);
    });arms.push(arm);
    const leg=part('gaiter'+k,root,[k*6.8,34,0],({ring,box})=>{
      ring([[-31,4.4,4.7],[-25,5,5],[-16,5.7,6],[-12,6.9,6.8],[0,7.6,7.4]],['#574f43','#847d65','#504e45','#656453'],8);
      box(0,-34,2.3,10.2,4.8,16,'#4c473c');
    });legs.push(leg);
  }
  const basket=part('basket',root,[0,27,17],({ring,beam})=>{
    ring([[0,9,5],[2,12,7],[13,14.7,8.8],[14.5,14.6,8.7],[14.5,12.5,6.7],[11.8,11,5.8]],['#92744a','#b2915f','#d0b279','#ad8956','#796e48'],12);
    for(let y=4;y<=10;y+=3)ring([[y,12+y*.20,7+y*.10],[y+1,12.4+y*.20,7.3+y*.10]],['#c0a16b'],12);
    for(let i=0;i<5;i++)beam([-10+i*4.5,11,1],[-10+i*4.5,16+i%3,2+i%2],1.7,'#7d8b53');
  });
  const geom=keep(g.finish());
  const count=geom.attributes.position.count;
  if(ids.length!==count)throw Error('Watershed grower bone layout mismatch');
  const index=new Uint8Array(count*4),weight=new Uint8Array(count*4);
  for(let i=0;i<count;i++){index[i*4]=ids[i];weight[i*4]=255;}
  geom.setAttribute('skinIndex',new T.Uint8BufferAttribute(index,4));geom.setAttribute('skinWeight',new T.Uint8BufferAttribute(weight,4,true));
  const material=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const mesh=new T.SkinnedMesh(geom,material);mesh.name='farm:grower';mesh.add(root);
  const skeleton=keep(new T.Skeleton(bones));mesh.bind(skeleton);geom.computeBoundingSphere();
  mesh.boundingSphere=geom.boundingSphere.clone();mesh.boundingSphere.radius+=20;mesh.castShadow=true;
  return {mesh,torso,head,arms,legs,basket};
}

// Local foot routes stay on the public side of the actual collision envelopes.
// The worker walks between jobs even when a new weather/time override arrives.
export function farmerDay(T,scene,terrain,keep,farm,collides=()=>false){
  const {mesh,torso,head,arms,legs,basket}=makeGrower(T,keep);
  scene.add(mesh);
  const pt=(x,z)=>({x:farm.x+x,z:farm.z+z});
  const route=[pt(-25,243),pt(-35,142),pt(12,62),pt(85,62),pt(103,11),pt(157,-23),pt(209,-91)];
  const field=0,table=2,barn=route.length-1;
  let index=table,x=route[table].x,z=route[table].z,direction=-1,dwell=3,last=null,gait=0,yaw=.37;
  return function update(player,env,seconds){
    const dt=Math.min(.25,Math.max(0,last===null?0:seconds-last));last=seconds;
    const early=env.time==='morning',late=env.time==='evening'||env.time==='night';
    const wet=env.weather==='rain'||env.weather==='storm'||env.weather==='snow';
    const desired=wet||env.time==='night'?'shelter':late||env.season==='winter'?'store':'harvest';
    if(desired!=='harvest' && direction<0){
      if(Math.hypot(route[index].x-x,route[index].z-z)>.2)index=Math.min(barn,index+1);
      direction=1;dwell=0;
    }
    mesh.visible=Math.hypot(player.x-farm.x,player.z-farm.z)<1900;
    const dest=route[index],dx=dest.x-x,dz=dest.z-z,dist=Math.hypot(dx,dz),moving=dist>.2;
    if(moving){
      const step=Math.min(dist,(wet?58:early?49:41)*dt);
      x+=dx/dist*step;z+=dz/dist*step;
      const target=Math.atan2(dx,-dz),turn=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
      yaw+=turn*Math.min(1,dt*6);gait+=step*.087;
    }else{
      const parked=(desired==='shelter'||desired==='store')&&index===barn;
      if(!parked && (dwell-=dt)<=0){
        if(index===field)direction=1;
        if(index===barn)direction=-1;
        index+=direction;dwell=index===table||index===field?6:index===barn?4:0;
      }else{
        const face=parked?Math.PI/2:index===table?.37:index===field?Math.PI:yaw;
        yaw+=Math.atan2(Math.sin(face-yaw),Math.cos(face-yaw))*Math.min(1,dt*2);
      }
    }
    if(!mesh.visible)return;
    // Yield at arm's length. Keep the player in control and respect both the
    // authoritative world colliders and the pre-existing worktable surface.
    let px=x,pz=z;
    const dxP=x-player.x,dzP=z-player.z;
    if(dxP*dxP+dzP*dzP<39*39){
      const away=Math.atan2(dzP,dxP);
      for(const angle of [0,.55,-.55,1.1,-1.1,1.8,-1.8,Math.PI]){
        const sx=player.x+Math.cos(away+angle)*39,sz=player.z+Math.sin(away+angle)*39;
        const nearTable=Math.abs(sx-farm.x-29)<56 && Math.abs(sz-farm.z-18)<34;
        if(!nearTable && !collides(sx,sz,13)){px=sx;pz=sz;break;}
      }
    }
    const sway=Math.sin(gait),work=moving?0:index===barn?(1+Math.sin(seconds*.9))*.42:(1+Math.sin(seconds*2))*.5;
    mesh.position.set(px,terrain.surfaceY(px,pz)+(moving?1.3*Math.abs(sway):0),-pz);mesh.rotation.y=yaw;
    torso.rotation.x=work*.20;head.rotation.x=work*.23;head.rotation.y=.11*Math.sin(seconds*.8);
    legs[0].rotation.x=moving?sway*.38:0;legs[1].rotation.x=-legs[0].rotation.x;
    arms[0].rotation.x=-.39-work*.64+(moving?sway*.11:0);
    arms[1].rotation.x=-.56-work*.32-(moving?sway*.12:0);
    arms[0].rotation.z=.05;arms[1].rotation.z=-.05;
    basket.position.y=27+work*3;basket.rotation.x=(index===barn?.39:-.14)*work;
    mesh.userData.activity=desired==='shelter'?(index===barn && !moving?'軒下で籠を手入れする':'軒下に籠を運ぶ'):
      desired==='store'?'納屋に収める':index===field?'畑の葉を選る':moving?'収穫を運ぶ':'野菜を仕分ける';
  };
}

// The valley houses share the coast's cedar, limewash and fired-clay atlas.
export {joinery as settlementJoinery,CEDAR,STONE,SLATE,LIME,CLAY,WEAVE,PLAIN};
