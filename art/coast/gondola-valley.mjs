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
  block(181,47,20,4,32,58,PLAIN,'#36524e');
  for(const z of [-9,20,49])block(178,42,z,4,44,4,CEDAR,timber);
  for(const z of [-66,48]){
    block(119,5,z,6,22,8,CEDAR,dark);block(139,5,z,6,22,8,CEDAR,dark);
  }
  block(128,26,-8,26,6,135,CEDAR,'#ba8b59');block(142,33,-8,5,19,132,CEDAR,'#a57c50');
  for(const z of [-96,95]){block(111,136,z,3,13,3,PLAIN,iron);block(111,119,z,11,17,11,LIME,'#ffdf9d',1);}
}
function carriage(frame) {
  const {block,beam,face}=frame;
  // Open lookout windows retain the player's silhouette from the usual orbit.
  block(0,-8,0,136,8,121,CEDAR,'#a58d6c');
  for(const x of [-64,64])for(const z of [-55,55]){
    block(x,0,z,6,134,6,PLAIN,'#4c655f');
    block(x,127,z,9,9,9,CLAY,'#c99b67');
  }
  for(const z of [-58,58]){
    block(0,0,z,135,35,6,CLAY,'#8f5a46');block(0,35,z,138,5,8,CEDAR,warm);
    block(0,126,z,137,9,7,PLAIN,green);
  }
  // The lower-station doorway is flush with the west side of the gravel apron.
  for(const x of [-66,66])for(const z of [-42,42])block(x,0,z,6,34,27,CLAY,'#9d6450');
  for(const x of [-72,72])face([[x,135,-66],[x,135,66],[0,149,66],[0,149,-66]],SLATE,green);
  for(const x of [-26,26])beam([x,143,0],[0,177,0],3.3,iron,5);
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
function cloudShelf(frame,line){
  const {face}=frame,{x, z, height}=line.summit;
  function shelf(cx,cy,cz,rx,rz,seed,cloud){
    const n=cloud?32:49,levels=cloud?[[-.72,.35],[-.25,.83],[.06,1],[.48,.82],[.87,.38]]:
      [[-3.7,.30],[-2.4,.51],[-1.5,.82],[-1.36,.86],[-1.21,.82],[-.80,.94],[-.68,.97],[-.63,.91],[-.23,1],[0,.95]];
    const palettes=cloud?['#c1c4d6','#ced0dd','#e5d6dc','#f1dad3','#ffead9']:
      ['#4a555b','#52656b','#8a8691','#62767a','#839099','#777e87','#a79f9e','#7b8587','#9d9297','#bcafaa'];
    let previous=null;
    for(let j=0;j<levels.length;j++){
      const ring=[],[v,r]=levels[j];
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n,k=1+.11*Math.sin(3*a+seed)+.057*Math.sin(8*a+seed*.7)+.025*Math.cos(19*a+v);
        const ripple=(cloud?23:15)*Math.sin(a*6+seed)+8*Math.cos(9*a+v);
        ring.push([cx+rx*r*k*Math.cos(a),cy+(cloud?rz*.29:140)*v+ripple,-cz+rz*r*k*Math.sin(a)]);
      }
      if(previous)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        face([previous[i],ring[i],ring[k],previous[k]],cloud?LIME:STONE,palettes[j]);
      }
      previous=ring;
    }
    for(let i=0;i<n;i++)face([previous[i],previous[(i+1)%n],[cx,cy+(cloud?rz*.31:1),-cz]],cloud?LIME:STONE,palettes.at(-1));
  }
  shelf(x+68,height-14,z+33,410,311,2,false);
  for(let i=0;i<11;i++){
    const a=i*2.4,d=1100+420*Math.sin(i*2.1);
    shelf(x+d*Math.cos(a),height-270-85*(i%3),z+d*Math.sin(a),430+(i%4)*115,320+(i%3)*108,i+3,true);
  }
}
function cedarStand(T,near,points,terr,keep){
  const foliage=woodlandMaterial(T,keep),matrix=new T.Object3D();
  const batches=[false,true].map(detail=>{
    const mesh=keep(new T.InstancedMesh(keep(woodlandCrown(T,2,detail)),foliage.material,points.length));
    mesh.name=detail?'lift:cedar-near':'lift:cedar-ridge';mesh.count=0;mesh.frustumCulled=false;near.add(mesh);return mesh;
  });
  const locations=points.map(p=>({...p,y:terr.walkY(p.x,p.z)}));
  let lastX=-1e5,lastZ=-1e5,lastY=-1e5;
  return (player,env,air,seconds)=>{
    foliage.update(env,air,seconds);
    const altitude=player.deckHeight ?? terr.walkY(player.x,player.z);
    if(Math.hypot(player.x-lastX,player.z-lastZ,altitude-lastY)<72)return;
    lastX=player.x;lastZ=player.z;lastY=altitude;for(const mesh of batches)mesh.count=0;
    for(const p of locations){
      const distance=Math.hypot(p.x-player.x,p.z-player.z,Math.max(0,altitude-p.y-.60*p.size));
      if(distance>1600)continue;
      const mesh=batches[distance<345?1:0];
      matrix.position.set(p.x,p.y,-p.z);matrix.rotation.y=p.yaw;
      matrix.scale.set(p.size*.75,p.size*1.09,p.size*.76);matrix.updateMatrix();mesh.setMatrixAt(mesh.count++,matrix.matrix);
    }
    for(const mesh of batches)mesh.instanceMatrix.needsUpdate=true;
  };
}

export function addGondolaValley(T,scene,line,terr,keep,atlas) {
  const near=new T.Group();near.name='lift:foothill-station';scene.add(near);
  let wires=null,cabin=null,cedars=null;
  function construct(){
    const stationCraft=joinery(T);station(stationCraft,false);
    mount(T,near,stationCraft,atlas,keep,'lift:lower-ticket-hall',line.platform.x,line.floor,line.platform.z);
    const trees=joinery(T);grove(trees,line,terr);mount(T,near,trees,atlas,keep,'lift:old-torii');
    cedars=cedarStand(T,near,line.cedars,terr,keep);
    const track=joinery(T);
    for(let i=1;i<line.cable.length-1;i++)trellis(track,line.cable[i],terr.walkY(line.cable[i].x,line.cable[i].z),i);
    const rocks=joinery(T);cloudShelf(rocks,line);mount(T,scene,rocks,atlas,keep,'lift:upper-cloud-shelf');
    const top=joinery(T);station(top,true);mount(T,scene,top,atlas,keep,'lift:star-platform',line.summit.x,line.summit.height,line.summit.z);
    let prev=line.carAt(0);
    for(let i=1;i<=96;i++){
      const next=line.carAt(i/96);
      track.beam([prev.x,prev.height+196,-prev.z],[next.x,next.height+196,-next.z],3.4,'#55625c',4);
      prev=next;
    }
    wires=mount(T,scene,track,atlas,keep,'lift:cable-and-trestles');
    const box=joinery(T);carriage(box);cabin=mount(T,scene,box,atlas,keep,'lift:running-cabin');
  }
  return (player,env,air,seconds)=>{
    const distance=Math.hypot(player.x-line.platform.x,player.z-line.platform.z);
    if(!cabin && (distance<2200 || line.progress>0))construct();
    if(!cabin)return;
    near.visible=distance<2400;wires.visible=distance<4700 || line.progress>0;
    if(near.visible)cedars(player,env,air,seconds);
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
