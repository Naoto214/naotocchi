import { shorelinePulse } from '../../world-atmosphere.mjs';

// n points up the beach, a along the strand. On the wading coast the crab
// shelters in the quieter wrack line round the bend from the fishing pier.
export function crabRefuge(bank,surfaceY,studyZ,wading=false) {
  const z=studyZ+(wading?459:141),x=bank(z)+(wading?3:-16);
  const dx = bank(z+8)-bank(z-8), length = Math.hypot(dx, 16);
  const inlandX = 16/length, inlandZ = -dx/length;
  const point = (n,a) => [x+n*inlandX-a*inlandZ, z+n*inlandZ+a*inlandX];
  function bed(n,a) {
    const [px,pz] = point(n,a);
    const lip = 5.3 + 1.1*Math.sin(a*.08+n*.035) + 1.8*Math.cos(n*.06);
    const apron = Math.max(0, Math.min(1, (66-n)/32));
    const sand = surfaceY(px,pz);
    return sand+apron*Math.min(wading?2.4:Infinity,Math.max(0,lip-sand));
  }
  return {x,z,point,bed,wading,yaw:Math.atan2(inlandZ,inlandX) };
}

export function roughCrabShore(env,air){
  return env.weather==='snow' || env.weather==='storm' || env.weather==='thunder' || env.weather==='rain' && (air?.wind??0)>1.38;
}

// An undisturbed individual is already feeding when a walker first sees it.
// Reversing an approach or a weather change continues from the same pose.
export function crabRoutine(habitat) {
  let progress = 1, phase = 'feed', quiet = 0, previous = null, steps = 0, foraging = 0;
  const pose = { x:0, z:0, y:0, stride:0, claw:0, phase, visible:true };
  // The surveyed bed is fixed for the lifetime of this coastal scene. Sample
  // it when placing the animal; an idle crab never resamples world terrain.
  const path=Array.from({length:17},(_,i)=>{
    const u=i/16,n=-11+66*u,a=4+7*Math.sin(u*Math.PI)+5*u;
    const [x,z]=habitat.point(n,a);return {x,z,y:habitat.bed(n,a)};
  });
  const food=path[path.length-1];
  function settle(){
    const u=progress*(path.length-1),i=Math.min(path.length-2,Math.floor(u));
    const a=path[i],b=path[i+1],t=u-i;
    pose.x=a.x+(b.x-a.x)*t;pose.z=a.z+(b.z-a.z)*t;pose.y=a.y+(b.y-a.y)*t;
    pose.phase=phase; pose.visible=phase!=='shelter';
  }
  settle();
  return (seconds,player,env,air) => {
    const dt = previous===null ? 0 : Math.min(.33,Math.max(0,seconds-previous));
    previous=seconds;
    const toCrab=Math.hypot(player.x-pose.x,player.z-pose.z);
    const toEntrance=Math.hypot(player.x-habitat.x,player.z-habitat.z);
    const rough=roughCrabShore(env,air);
    // A smaller release radius than flight radius would let a stationary
    // observer repeatedly flush the animal out of the very same crevice.
    if((phase==='feed'||phase==='emerge') && (rough || toCrab<48))phase='retreat';
    if(phase==='retreat'){
      progress=Math.max(0,progress-dt*.78);steps+=dt*15;
      if(progress===0){phase='shelter';quiet=0;}
    } else if(phase==='shelter'){
      const safe=toEntrance>81 && Math.hypot(player.x-food.x,player.z-food.z)>60;
      quiet=safe&&!rough ? quiet+dt : 0;
      if(quiet>2.8 && shorelinePulse(seconds)<-.025)phase='emerge';
    } else if(phase==='emerge'){
      progress=Math.min(1,progress+dt*.32);steps+=dt*8.6;
      if(progress===1)phase='feed';
    } else {
      // Balance in the incoming surf; pick at the mussel as it drains.
      const twilight=env.time==='evening'||env.time==='night';
      if(shorelinePulse(seconds)<(twilight?.47:.28))foraging+=dt*(env.season==='winter'?1.8:2.5);
    }
    const moving=phase==='retreat'||phase==='emerge';
    const relax=1-Math.exp(-dt*8);
    pose.stride+=((moving?Math.sin(steps):0)-pose.stride)*relax;
    pose.claw+=((phase==='feed'?.5-.5*Math.cos(foraging):.46)-pose.claw)*relax;
    settle();
    return pose;
  };
}

function geometry(T,keep,animate=false){
  const pos=[],col=[],ix=[],legs=[],claws=[],tint=new T.Color();
  function vertex(x,y,z,color,leg,claw){
    pos.push(x,y,z);tint.set(color);
    col.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255));
    if(animate){legs.push(...(leg||[0,0,0]));claws.push(...(claw||[0,0,0]));}
    return pos.length/3-1;
  }
  function strip(rows) {
    for(let i=1;i<rows.length;i++)for(let j=0;j<rows[i].length;j++){
      const a=rows[i-1],b=rows[i],k=(j+1)%a.length;
      ix.push(a[j],b[j],a[k],a[k],b[j],b[k]);
    }
  }
  function finish(){
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(col,3,true));
    g.setIndex(ix);g.computeVertexNormals();
    const normals=Int16Array.from(g.getAttribute('normal').array,v=>Math.round(32767*v));
    g.setAttribute('normal',new T.Int16BufferAttribute(normals,3,true));
    if(animate){
      g.morphTargetsRelative=true;
      // A claw travels less than four units. Binary16 retains these small
      // relative offsets and Three unpacks them into the WebGL morph atlas.
      g.morphAttributes.position=[legs,claws].map(values=>new T.Float16BufferAttribute(
        Uint16Array.from(values,v=>T.DataUtils.toHalfFloat(v)),3));
    }
    g.computeBoundingSphere();return g;
  }
  return {vertex,strip,ix,finish};
}
const tau = Math.PI*2;

function crabBody(T,keep){
  const b=geometry(T,keep,true), ring=(count,fn)=>Array.from({length:count},(_,i)=>fn(i*tau/count,i));
  function shellPoint(x,y,z,c,leg,claw){
    // One pincer brings food to the mouth while the other probes the bed.
    if(claw && x>0)return b.vertex(x+claw[0],y+claw[1],z+claw[2],c,leg,claw.map(v=>-v));
    return b.vertex(x,y,z,c,leg,claw);
  }
  function oval(x,y,z,rx,ry,rz,c,move){
    b.strip([-1,-.68,0,.72,1].map(u=>ring(8,a=>{
      const width=Math.sqrt(1-u*u);
      return shellPoint(x+rx*width*Math.cos(a),y+ry*u,z+rz*width*Math.sin(a),c,null,move);
    })));
  }
  function limb(points,radii,colors,delta,claw=false){
    // Legs extend mainly along x; the last thin segment sits on the sand.
    b.strip(points.map(([x,y,z],j)=>ring(5,a=>shellPoint(x,y+Math.cos(a)*radii[j],z+Math.sin(a)*radii[j],colors[j],
      claw?null:delta[j],claw?delta[j]:null))));
  }
  const shell=[[-.5,8,5,'#8d5843'],[0,11.6,7.3,'#b66e4f'],[2.1,11,7.1,'#86513f'],[4.25,7.4,5.7,'#a16a47'],[5.3,.7,.8,'#b27d55']];
  b.strip(shell.map(([y,rx,rz,c],j)=>ring(14,(a,k)=>{
    const knuckle=1+(k%2===0?.055:-.035);
    return b.vertex(rx*Math.cos(a)*knuckle,5+y,rz*Math.sin(a)*knuckle,j===2&&k%3===0?'#bd8261':c);
  })));
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const z=5.8-i*3.35, spread=3.2-i*2.1, gait=(i%2===0?1:-1)*side;
      limb([[side*6,5.2,z],[side*(12.2+i*.42),6.2,z+spread],[side*(16.4+i*.28),3.8,z+spread*1.6],[side*(18.3-i*.33),.45,z+spread*2]],
        [1.65,1.65,1.05,.32],['#965a43','#b17b5a','#a97052','#d3ad7a'],
        [[0,0,0],[gait*.50,0,0],[gait*1.8,.38,0],[gait*2.7,.62,0]]);
    }
    limb([[side*5.4,5.2,-4.2],[side*10.3,5.6,-8.3],[side*10.8,6.6,-10]],
      [2.2,2.1,1.6],['#995e40','#ac6e47','#b28158'],[[0,0,0],[-side*1.7,.4,.6],[-side*3.6,1.8,1.2]],true);
    const lift=[-side*3.6,1.8,1.2];
    oval(side*9.6,6.7,-10.8,3.7,2.65,2.1,'#cf9360',lift);
    for(const high of [false,true])limb([[side*9,6.7,-11],[side*7,high?8.35:6,-12],[side*5.9,high?8.15:6.7,-12.35]],
      [1.4,.85,.25],['#d09b6a','#e3bd8c','#f4dbac'],[lift,lift,lift],true);
    oval(side*4.8,8.9,-5.5,1.4,1.9,1.3,'#af7a50');
    oval(side*4.9,10.5,-6,1.2,1.35,1.14,'#332e26');
  }
  return b.finish();
}

function crabStone(T,keep,h){
  const b=geometry(T,keep),ring=(count,fn)=>Array.from({length:count},(_,i)=>fn(i*tau/count,i));
  function vertex(n,a,y,c){const [x,z]=h.point(n,a);return b.vertex(x-h.x,y,-(z-h.z),c);}
  // The low base has a lip in the water and a sand-covered edge on the beach.
  const baseN=12,baseA=4;
  b.strip([[1,-13,'#485650'],[1,.05,'#64756c'],[.80,.15,'#7d8370'],[.36,.25,'#89917a'],[0,.34,'#848c73']].map(([r,d,c])=>ring(18,(angle,i)=>{
    const n=baseN+r*(46+2*Math.sin(3*angle))*Math.cos(angle);
    const a=baseA+r*(23+3*Math.sin(5*angle))*Math.sin(angle);
    return vertex(n,a,h.bed(n,a)+d,c);
  })));
  // Two side cheeks and a slanted cap leave a real open slot above the bed.
  function block(cn,ca,rn,ra,bottom,top,light){
    const strata=[[0,0],[.88,0],[1,.13],[.97,.38],[.94,.41],[.96,.57],[.91,.76],[.74,.96],[.10,1],[0,1]];
    b.strip(strata.map(([r,v],j)=>ring(13,(angle,i)=>{
      // Bedding planes project over their weathered joint. Flatten the wide
      // faces on the landward edge, where the crab disappears under the lip.
      const irregular=1+.095*Math.sin(angle*3+ca)+.055*Math.cos(angle*2+cn);
      const cx=Math.cos(angle),cz=Math.sin(angle);
      const n=cn+rn*r*irregular*Math.sign(cx)*Math.pow(Math.abs(cx),.79);
      const a=ca+ra*r*irregular*Math.sign(cz)*Math.pow(Math.abs(cz),.76);
      const vein=j===5 && i>=2 && i<8;
      const c=j<3?'#414d4a':j<5?'#647267':vein?'#b7ad91':j<7?'#8d8b75':i%5===0?'#bcbaa2':light;
      return vertex(n,a,h.bed(n,a)+bottom+(top-bottom)*v-.092*n+.64*Math.sin(a*.22+n*.15),c);
    })));
  }
  for(const a of [-13.3,21])block(-13,a,h.wading?21:17,6,-2.8,h.wading?11:15,'#aca58c');
  block(-16,4,h.wading?35:28.5,22,h.wading?10:13.9,h.wading?14.5:22.2,'#c1b397');
  // Small closed mussels grow together in a band on the wetter, sheltered edge.
  for(let i=0;i<22;i++){
    const n=41+13*Math.sin(i*12.45+i*.31),a=8+8*Math.cos(i*1.73);
    // Two valves meet in a narrow dark seam. The common hinge and pointed
    // tip replace rings of coincident vertices on these tiny shells.
    const len=2.1+.9*Math.sin(i),base=h.bed(n,a)+.35;
    const tip=vertex(n,a-len,base+.27,'#414e4b'),hinge=vertex(n,a+len,base+.56,'#626f65');
    const rows=[-.22,.43].map((along,j)=>[-1,-.34,0,.34,1].map((across,k)=>vertex(
      n+across*(j?1.30:1.68),a+along*len,base+[.15,2.40,2.21,2.63,.10][k],
      ['#384a4a','#587986','#3e5156','#6a8b90','#3b4d4d'][k])));
    for(let k=0;k<4;k++){
      const [lower,upper]=rows;
      b.ix.push(tip,lower[k],lower[k+1],lower[k],upper[k],lower[k+1],
        lower[k+1],upper[k],upper[k+1],upper[k],hinge,upper[k+1]);
    }
  }
  return b.finish();
}

// Index the rendered triangles once. Only walkers in this small intertidal
// patch look up an exact supporting face; the rest of the coast costs one box test.
function stoneHeight(geometry,h){
  const pos=geometry.attributes.position,index=geometry.index;
  geometry.computeBoundingBox();const {min,max}=geometry.boundingBox;
  const cell=12,cols=1+Math.floor((max.x-min.x)/cell),rows=1+Math.floor((max.z-min.z)/cell);
  const bins=Array.from({length:cols*rows},()=>[]);
  const column=x=>Math.floor((x-min.x)/cell),row=z=>Math.floor((z-min.z)/cell);
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const x=pos.getX(a),z=pos.getZ(a),y=pos.getY(a);
    const ux=pos.getX(b)-x,uz=pos.getZ(b)-z,vx=pos.getX(c)-x,vz=pos.getZ(c)-z,det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-6)continue;
    const face={x,z,y,ux,uz,vx,vz,det,uy:pos.getY(b)-y,vy:pos.getY(c)-y};
    const endX=column(x+Math.max(0,ux,vx)),endZ=row(z+Math.max(0,uz,vz));
    for(let iz=row(z+Math.min(0,uz,vz));iz<=endZ;iz++){
      for(let ix=column(x+Math.min(0,ux,vx));ix<=endX;ix++)bins[iz*cols+ix].push(face);
    }
  }
  return (px,pz)=>{
    const x=px-h.x,z=h.z-pz;
    if(x<min.x||x>max.x||z<min.z||z>max.z)return null;
    let top=-Infinity;
    for(const f of bins[row(z)*cols+column(x)]){
      const dx=x-f.x,dz=z-f.z,u=(dx*f.vz-dz*f.vx)/f.det,v=(dz*f.ux-dx*f.uz)/f.det;
      if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,f.y+u*f.uy+v*f.vy);
    }
    return Number.isFinite(top)?top:null;
  };
}
export function addRockpoolCrab(T,scene,keep,studyZ,bank,surfaceY,wading=false){
  const h=crabRefuge(bank,surfaceY,studyZ,wading),step=crabRoutine(h);
  const surface=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const reef=new T.Mesh(crabStone(T,keep,h),surface);
  reef.name='life:crab-crevice';reef.position.set(h.x,0,-h.z);scene.add(reef);
  const crab=new T.Mesh(crabBody(T,keep),surface);
  crab.name='life:shore-crab';crab.rotation.y=h.yaw;scene.add(crab);
  crab.visible=reef.visible=false;
  let pose=null;
  function update(t,player,env,air){
    reef.visible=Math.hypot(player.x-h.x,player.z-h.z)<820;
    if(!reef.visible){crab.visible=false;return;}
    pose=step(t,player,env,air);
    crab.visible=pose.visible;crab.position.set(pose.x,pose.y+.46,-pose.z);
    crab.morphTargetInfluences[0]=pose.stride;crab.morphTargetInfluences[1]=pose.claw;
  }
  function near(p){
    if(!reef.visible || !pose)return null;
    if(pose.phase==='feed' && Math.hypot(p.x-pose.x,p.z-pose.z)<108)
      return 'crab';
    if(pose.phase!=='feed' && Math.hypot(p.x-h.x,p.z-h.z)<115)return 'crevice';
    return null;
  }
  return {near,update,walkHeight:wading?stoneHeight(reef.geometry,h):null};
}
