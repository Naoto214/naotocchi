// Mountain railway carpentry shares the farm's wood, plaster, stone and slate atlas.
// World +z is rendered along Three's -z throughout the shore.
import { joinery, farmMaterial } from './farmstead.mjs';
import { woodlandCrown, woodlandMaterial } from './woodland-crowns.mjs';

const CEDAR=1, STONE=2, SLATE=3, LIME=4, CLAY=5, PLAIN=7;
const timber='#826348', dark='#574d44', green='#3e726b', iron='#53605e', warm='#cba773';
function mount(T, scene, craft, atlas, keep, name, x=0,y=0,z=0) {
  const mesh=new T.Mesh(keep(craft.finish()),atlas.mat);
  mesh.name=name;mesh.position.set(x,y,-z);scene.add(mesh);return mesh;
}
function station(frame, upper) {
  const {face,block,beam}=frame,roof=upper?'#50727c':'#657276';
  block(8,-9,0,104,10,102,STONE,'#ae9e86');
  block(152,-12,0,205,13,226,STONE,'#afa18a');
  for(let i=-6;i<=6;i++)block(154,1,i*16,195,3,15.4,CEDAR,i%3?'#c8aa7b':'#b5946c');
  for(const x of [85,222])for(const z of [-82,82]){
    block(x,4,z,22,18,22,STONE,'#858878');block(x,22,z,14,121,14,CEDAR,timber);
    beam([x,95,z],[x+(x===85?43:-43),141,z],5.5,timber,5);
  }
  for(const z of [-86,86])block(154,139,z,175,14,10,CEDAR,dark);
  for(const x of [61,153,245])block(x,138,0,8,12,211,CEDAR,dark);
  const eave=144,ridge=201;
  for(const [edge,center] of [[46,152],[263,152]]){
    face([[edge,eave,-124],[edge,eave,124],[center,ridge,124],[center,ridge,-124]],SLATE,roof);
    for(let z=-118;z<=118;z+=18)beam([edge,eave+2,z],[center,ridge+3,z],1.5,'#77817c',4);
    block(edge,eave-7,0,9,9,250,CEDAR,'#8c7259');
  }
  block(152,ridge-2,0,12,9,255,SLATE,'#4f6868');
  // A private little ticket window and a waiting bench sit under the side bay.
  block(211,4,21,57,86,90,LIME,'#e4cfac');block(180,35,18,9,8,68,CEDAR,warm);
  block(181,47,20,4,32,58,PLAIN,'#687d73',105);
  for(const z of [-9,20,49])block(178,42,z,4,44,4,CEDAR,timber);
  for(const z of [-66,48]){
    block(119,5,z,6,22,8,CEDAR,dark);block(139,5,z,6,22,8,CEDAR,dark);
  }
  block(128,26,-8,26,6,135,CEDAR,'#ba8b59');block(142,33,-8,5,19,132,CEDAR,'#a57c50');
  for(const z of [-96,95]){block(111,136,z,3,13,3,PLAIN,iron);block(111,119,z,11,17,11,LIME,'#ffdf9d',214);}
}
function carriage(frame) {
  const {block,beam,face}=frame;
  // Open lookout windows retain the player's silhouette from the usual orbit.
  block(0,-8,0,136,8,121,CEDAR,'#a58d6c');
  for(const x of [-64,64])for(const z of [-55,55]){
    block(x,0,z,6,150,6,PLAIN,'#4c655f');
    block(x,143,z,9,9,9,CLAY,'#c99b67');
  }
  for(const z of [-58,58]){
    block(0,0,z,135,35,6,CLAY,'#ba8163');block(0,35,z,138,5,8,CEDAR,warm);
    block(0,10,z,132,4,7.5,PLAIN,'#d9c395');
    block(0,142,z,137,9,7,PLAIN,green);
  }
  // The lower-station doorway is flush with the west side of the gravel apron.
  for(const x of [-66,66])for(const z of [-42,42])block(x,0,z,6,34,27,CLAY,'#9d6450');
  // Two short weather hoods shelter the end benches. The middle viewing bay
  // stays open all the way to its narrow hanger arch, including at the platform.
  for(const x of [-69,69]){
    for(const [a,b] of [[-66,-37],[37,66]]){
      face([[x,152,a],[x,152,b],[0,166,b],[0,166,a]],SLATE,'#88a9a0');
      block(x,148,(a+b)/2,5,5,b-a,PLAIN,'#7a988a');
    }
    beam([x,151,-56],[x,151,56],2.6,'#829a86',5);
  }
  for(const z of [-65,-37,37,65]){
    beam([-68,152,z],[0,166,z],2.4,'#a3ad98',5);beam([0,166,z],[68,152,z],2.4,'#a3ad98',5);
  }
  for(const x of [-64,64]){
    beam([x,150,0],[0,177,0],3.4,iron,5);
  }
  block(0,174,0,9,22,12,PLAIN,iron);block(0,194,0,16,6,22,PLAIN,dark);
}
function trellis(frame,q,ground,index) {
  const {beam,block}=frame,top=q.height+193,h=top-ground,base=Math.min(90,25+q.height*.077);
  function at(t,s,j){const wide=base+(12-base)*t;return [q.x+164+s*wide,ground+t*h,-q.z+j*wide*.58];}
  for(const s of [-1,1])for(const j of [-1,1]){
    const p=at(0,s,j);block(p[0],p[1]-6,p[2],19,14,19,STONE,'#a29886');
    beam(at(0,s,j),at(1,s,j),6.4,iron,5,3.2);
  }
  const trusses=4+index;
  for(let j=0;j<trusses;j++){const a=j/trusses,b=(j+1)/trusses;
    for(const s of [-1,1]){
      beam(at(a,s,-1),at(b,s,1),2.4,'#65746a',4);
      beam(at(a,s,1),at(b,s,-1),2.4,'#65746a',4);
      beam(at(a,1,s),at(b,-1,s),2.5,'#737c70',4);
    }
  }
  block(q.x+82,top-6,-q.z,187,10,25,PLAIN,'#4a645c');
  beam([q.x+145,top-73,-q.z],[q.x+12,top-4,-q.z],4,iron,5);
  for(const dx of [-5,6])beam([q.x+dx,top-1,-q.z-9],[q.x+dx,top-1,-q.z+9],8,iron,8);
}
function grove(frame,line,terr) {
  const {block,beam}=frame;
  const {x,z}=line.gate,y=terr.walkY(x,z);
  for(const s of [-1,1]){
    block(x+91*s,y-4,-z,34,13,34,STONE,'#b0aaa0');
    beam([x+91*s,y+7,-z],[x+85*s,y+163,-z],12,'#975f48',9,9);
  }
  block(x,y+118,-z,208,11,13,CEDAR,'#965c43');
  block(x,y+151,-z,217,16,20,CLAY,'#a16b51');
  for(let i=-4;i<4;i++){
    const a=i*30,b=(i+1)*30;
    beam([x+a,y+171+6*(a/120)**2,-z],[x+b,y+171+6*(b/120)**2,-z],8,'#55574e',6);
  }
}
// A weathered shelf and the cloud sea around it give the upper platform a
// physical edge long before the player opens its door into the native sky region.
function summitRock(frame, line) {
  const {x,z,height}=line.summit, n=49;
  const beds=[[-3.7,.30,'#4a555b'],[-2.4,.51,'#52656b'],[-1.5,.82,'#8a8691'],
    [-1.36,.86,'#62767a'],[-1.21,.82,'#839099'],[-.80,.94,'#777e87'],[-.68,.97,'#a79f9e'],
    [-.63,.91,'#7b8587'],[-.23,1,'#b0a2a5'],[0,.95,'#d5c8bd']];
  let previous;
  for(const [v,r,tint] of beds){
    const ring=[];
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,edge=1+.11*Math.sin(3*a+2)+.057*Math.sin(8*a+1.4)+.025*Math.cos(19*a+v);
      const ripple=15*Math.sin(a*6+2)+8*Math.cos(9*a+v);
      ring.push([x+68+410*r*edge*Math.cos(a),height-14+140*v+(v===0?.26:1)*ripple,-z-33+311*r*edge*Math.sin(a)]);
    }
    if(previous)for(let i=0;i<n;i++){
      const k=(i+1)%n;frame.face([previous[i],ring[i],ring[k],previous[k]],STONE,tint);
    }
    previous=ring;
  }
  for(let i=0;i<n;i++)frame.face([previous[i],previous[(i+1)%n],[x+68,height-17,-z-33]],STONE,beds.at(-1)[2]);
}
// Project mineral grain at a fixed world scale over the rock's top and sides.
function mountSummitRock(T,scene,line,keep,grain){
  const shell=joinery(T);summitRock(shell,line);
  const g=keep(shell.finish()),pos=g.attributes.position,n=g.attributes.normal,uv=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    uv.push((nx>ny && nx>nz?z:x)/165,(ny>nx && ny>nz?z:y)/165);
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=keep(new T.MeshLambertMaterial({map:grain,vertexColors:true,side:T.DoubleSide}));
  const shelf=new T.Mesh(g,mat);shelf.name='lift:upper-cloud-shelf';scene.add(shelf);
}
// Individual lobes share a height field and continuous normals within each bank.
function* cloudSea(T,scene,line,keep){
  const xyz=[],colors=[],indices=[],n=32,rings=9,tau=2*Math.PI;
  const cool=new T.Color('#c1bad0'),warm=new T.Color('#fff0da'),tone=new T.Color();
  function vertex(x,y,z,light){
    xyz.push(x,y,z);tone.copy(cool).lerp(warm,light);colors.push(tone.r,tone.g,tone.b);
    return xyz.length/3-1;
  }
  for(let i=0;i<11;i++){
    const a=i*2.4,d=1290+460*Math.sin(i*2.1),rx=430+(i%4)*115,rz=320+(i%3)*108;
    const cx=line.summit.x+d*Math.cos(a),cz=-line.summit.z-d*Math.sin(a);
    const cy=line.summit.height-340-83*(i%3),lobes=[];
    for(let j=0;j<6;j++){
      const b=j*2.4+i*.39,spread=.23+.10*(j%3);
      lobes.push([spread*Math.cos(b),spread*Math.sin(b),5.4+(j%3)*2.8,.44+.26*Math.sin(j+i*.3)**2]);
    }
    function crest(u,v){
      let sum=0;
      for(const [ax,az,k,amp] of lobes)sum+=amp*Math.exp(-k*((u-ax)**2+(v-az)**2));
      return .20+sum*.45;
    }
    const top=vertex(cx,cy+rz*.28*crest(0,0),cz,.94),rows=[];
    for(let j=1;j<=rings;j++){
      const t=j/rings,row=[];
      for(let k=0;k<n;k++){
        const phi=k*tau/n,edge=1+.13*Math.sin(phi*3+i)+.081*Math.cos(phi*7+i*.6)+.052*Math.sin(phi*11+.2*i);
        const u=t*edge*Math.cos(phi),v=t*edge*Math.sin(phi);
        const height=rz*.28*(Math.sqrt(1-t*t)*crest(u,v)-.31*t*t);
        row.push(vertex(cx+rx*u,cy+height,cz+rz*v,Math.max(.18,.94-.45*t*t+.045*Math.sin(u*8.+v*4.))));
      }
      for(let k=0;k<n;k++){
        const l=(k+1)%n;
        if(j===1)indices.push(top,row[l],row[k]);
        else{
          const prev=rows.at(-1);indices.push(prev[k],row[l],row[k],prev[k],prev[l],row[l]);
        }
      }
      rows.push(row);
    }
    const base=vertex(cx,cy-rz*.33,cz,.06),rim=rows.at(-1);
    for(let k=0;k<n;k++)indices.push(rim[k],rim[(k+1)%n],base);
    if(i%3===2)yield;
  }
  const geometry=keep(new T.BufferGeometry());
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#a29eb4',emissiveIntensity:.18}));
  const mesh=new T.Mesh(geometry,mat);mesh.name='lift:cloud-sea';scene.add(mesh);
}
function cedarStand(T,near,points,terr,keep,shared){
  const foliage=shared?.foliage || woodlandMaterial(T,keep),matrix=new T.Object3D();
  const batches=[];
  function addDetail(detail){
    const shape=shared?.[detail?'near':'far'] || keep(woodlandCrown(T,2,detail));
    const mesh=keep(new T.InstancedMesh(shape,foliage.material,points.length));
    mesh.name=detail?'lift:cedar-near':'lift:cedar-ridge';mesh.count=0;mesh.frustumCulled=false;near.add(mesh);batches.push(mesh);
  }
  addDetail(false);
  const locations=points.map(p=>({...p,y:terr.walkY(p.x,p.z)}));
  let lastX=-1e5,lastZ=-1e5,lastY=-1e5;
  function update(player,env,air,seconds){
    if(!shared)foliage.update(env,air,seconds);
    const altitude=player.deckHeight ?? terr.walkY(player.x,player.z);
    if(Math.hypot(player.x-lastX,player.z-lastZ,altitude-lastY)<72)return;
    lastX=player.x;lastZ=player.z;lastY=altitude;for(const mesh of batches)mesh.count=0;
    for(const p of locations){
      const distance=Math.hypot(p.x-player.x,p.z-player.z,Math.max(0,altitude-p.y-.60*p.size));
      if(distance>1600)continue;
      const mesh=batches[distance<345 && batches.length>1?1:0];
      matrix.position.set(p.x,p.y,-p.z);matrix.rotation.y=p.yaw;
      matrix.scale.set(p.size*.75,p.size*1.09,p.size*.76);matrix.updateMatrix();mesh.setMatrixAt(mesh.count++,matrix.matrix);
    }
    for(const mesh of batches)mesh.instanceMatrix.needsUpdate=true;
  }
  return {update,fillNear(){addDetail(true);lastX=-1e5;}};
}

export function addGondolaValley(T,scene,line,terr,keep,atlas,stoneGrain=null) {
  const near=new T.Group();near.name='lift:foothill-station';scene.add(near);
  let wires=null,cabin=null,cedars=null,lower=null,upper=null,shelf=false;
  let wireOutline=null;
  function removeOutline(){
    if(!wireOutline)return;
    scene.remove(wireOutline);wireOutline.geometry.dispose();wireOutline.material.dispose();wireOutline=null;
  }
  function firstCable(){
    const points=[];
    for(let i=0;i<=96;i++){
      const p=line.carAt(i/96);points.push(p.x,p.height+196,-p.z);
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    wireOutline=new T.Line(geometry,new T.LineBasicMaterial({color:'#55625c'}));
    wireOutline.name='lift:temporary-wire';scene.add(wireOutline);keep({dispose:removeOutline});
  }
  function lowerStation(){
    if(lower)return;
    const shell=joinery(T);station(shell,false);
    lower=mount(T,near,shell,atlas,keep,'lift:lower-ticket-hall',line.platform.x,line.floor,line.platform.z);
  }
  function upperStation(){
    if(upper)return;
    const shell=joinery(T);station(shell,true);
    upper=mount(T,scene,shell,atlas,keep,'lift:star-platform',line.summit.x,line.summit.height,line.summit.z);
  }
  function upperShelf(){
    if(shelf)return;
    mountSummitRock(T,scene,line,keep,stoneGrain);shelf=true;
  }
  function* furnish(){
    lowerStation();
    const gate=joinery(T);grove(gate,line,terr);mount(T,near,gate,atlas,keep,'lift:old-torii');
    yield;
    cedars=cedarStand(T,near,line.cedars,terr,keep,scene.userData.railwayCedars);
    yield;
    const track=joinery(T);
    for(let i=1;i<line.cable.length-1;i++){
      const q=line.cable[i];trellis(track,q,terr.walkY(q.x,q.z),i);
      yield;
    }
    let prev=line.carAt(0);
    for(let i=1;i<=96;i++){
      const next=line.carAt(i/96);
      track.beam([prev.x,prev.height+196,-prev.z],[next.x,next.height+196,-next.z],3.4,'#55625c',4);
      prev=next;
    }
    wires=mount(T,scene,track,atlas,keep,'lift:cable-and-trestles');removeOutline();
    yield;
    cedars.fillNear();
    yield;
    upperShelf();
    yield;
    upperStation();
    yield;
    yield* cloudSea(T,scene,line,keep);
  }
  let building=furnish();
  return (player,env,air,seconds)=>{
    const distance=Math.hypot(player.x-line.platform.x,player.z-line.platform.z);
    const approaching=distance<2900 || line.progress>0;
    if(!cabin){
      if(!approaching)return;
      firstCable();
      const shell=joinery(T);carriage(shell);cabin=mount(T,scene,shell,atlas,keep,'lift:running-cabin');
      if(line.progress>.68){upperShelf();upperStation();}
      else lowerStation();
    }else if(line.progress>.68 && !upper){
      // Even a skip on the first frame must meet a solid floor and the upper shelter.
      upperShelf();upperStation();
    }else if(approaching && building && building.next().done)building=null;
    near.visible=distance<2400;
    if(wires)wires.visible=distance<4700 || line.progress>0;
    if(near.visible)cedars?.update(player,env,air,seconds);
    const p=line.carAt(line.progress);cabin.position.set(p.x,p.height,-p.z);
  };
}

export function addUpperGondola(T,scene,spot,terr,keep) {
  const atlas=farmMaterial(T,keep);atlas.evening.value=.8;
  const platform=joinery(T),box=joinery(T);station(platform,true);carriage(box);
  const y=terr?.walkY(spot.x,spot.z)||0;
  mount(T,scene,platform,atlas,keep,'lift:native-star-hall',spot.x,y,spot.z);
  mount(T,scene,box,atlas,keep,'lift:native-star-cabin',spot.x-98,y,spot.z);
}
