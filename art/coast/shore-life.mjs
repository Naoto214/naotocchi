// Trial-only market tickets and catch belong to this walk. Moving between
// the mainland and island keeps the basket, but never writes a pet save.
import {makeFieldNotes,shoreCatch,fishmongerStory} from './field-notes.mjs';
import {addStrandPlovers, ploverPatches} from './strand-plovers.mjs';
import {makeFlightWatch} from './reedbed-watch.mjs';
import {addMarshFireflies} from './marsh-fireflies.mjs';
import {pierVisitor} from './pier-visitor.mjs';
import {addPierShoal} from './pier-shoal.mjs';

export function addShoreLife(T,scene,world,M,terr,keep,trial){
  const study=world.harbour.artStudy, visit=trial.marketVisit;
  const counter=study.counterFront, pier=study.fishing;
  const stall=study.marketStall, seller=stall?.seller;
  const sellerSpot=seller && {
    x:stall.x+seller.across*Math.cos(stall.yaw)+seller.depth*Math.sin(stall.yaw),
    z:stall.z+seller.across*Math.sin(stall.yaw)-seller.depth*Math.cos(stall.yaw)
  };
  const visitor=world.hinterland && new URLSearchParams(globalThis.location?.search).get('coastFishing')==='shoal' &&
    pierVisitor(T,scene,keep,pier,world.harbour.dock.height);
  const updateShoal=addPierShoal(T,scene,keep,pier);
  const watchFlight=trial.wetlandFlight && makeFlightWatch(T,trial.wetlandFlight);
  const fireflies=world.hinterland && addMarshFireflies(T,scene,keep,world.hinterland,
    (x,z)=>terr.surfaceY(x,z),trial.wetlandFlight?.camera);
  const patches=ploverPatches(z=>M.shoreX(world,z));
  const plovers=addStrandPlovers(T,scene,keep,patches,(x,z)=>terr.surfaceY(x,z));
  const rod=new T.Group(), crab=new T.Group();
  const shell=keep(new T.SphereGeometry(1,10,6)), limb=keep(new T.CylinderGeometry(.75,1,1,6));
  const paint=color=>keep(new T.MeshStandardMaterial({color,roughness:.67}));
  const bamboo=paint('#ac8053'), red=paint('#ac5536'), ivory=paint('#fff1be'), black=paint('#292a24');
  function oval(parent,material,x,y,z,a,b,c){
    const mesh=new T.Mesh(shell,material);mesh.position.set(x,y,z);mesh.scale.set(a,b,c);parent.add(mesh);return mesh;
  }
  function stick(parent,material,start,end,r){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),dir=b.clone().sub(a);
    const mesh=new T.Mesh(limb,material);mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(r,dir.length(),r);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());parent.add(mesh);
    return mesh;
  }
  rod.position.set(pier.x,world.harbour.dock.height,-pier.z);
  stick(rod,bamboo,[0,0,0],[0,52,8],3);stick(rod,bamboo,[0,44,5],[0,83,84],2);
  const float=oval(rod,red,0,-52,103,3,4,3);
  oval(float,ivory,0,.7,0,.45,.65,.45);
  const line=keep(new T.BufferGeometry().setFromPoints([new T.Vector3(0,83,84),new T.Vector3(0,-50,103)]));
  const thread=new T.Line(line,keep(new T.LineBasicMaterial({color:'#bcbda9'})));rod.add(thread);scene.add(rod);
  oval(crab,red,0,5,0,10,4.5,7);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      stick(crab,red,[side*6,4,i*4-4],[side*(14-i),.8,i*5-6],1.2);
    }
    oval(crab,red,side*11,5,-7,4,2.8,3);oval(crab,black,side*4,8,-4,1.4,1.5,1.4);
  }
  // The animal moves as a whole. Bake its rigid carapace, eyes and legs into
  // one coloured mesh. Keep normals under the ellipsoids' nonuniform scales.
  const vertices=[],normals=[],colors=[],indices=[];
  const point=new T.Vector3(),normalMatrix=new T.Matrix3();
  for(const part of crab.children){
    part.updateMatrix();normalMatrix.getNormalMatrix(part.matrix);
    const source=part.geometry,position=source.attributes.position,normal=source.attributes.normal;
    const base=vertices.length/3,tint=part.material.color;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(part.matrix);
      vertices.push(point.x,point.y,point.z);
      point.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
      normals.push(point.x,point.y,point.z);colors.push(tint.r,tint.g,tint.b);
    }
    for(const i of source.index.array)indices.push(base+i);
  }
  const body=keep(new T.BufferGeometry());
  body.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  body.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  body.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  body.setIndex(indices);
  crab.clear();crab.name='life:shore-crab';
  crab.add(new T.Mesh(body,keep(new T.MeshStandardMaterial({vertexColors:true,roughness:red.roughness}))));
  scene.add(crab);
  const crabZ=study.z+116,crabX=Math.max(study.x-76,M.shoreX(world,crabZ)+46);
  let storage;
  try{storage=globalThis.localStorage;}catch{/* Use in-memory notes when storage is disabled. */}
  const notes=visit.notes ??= makeFieldNotes(storage);
  let castAt=null,environment={},castSpecies='アジ';
  const hasBite=()=>visitor?visitor.bite:performance.now()-castAt>=2500;
  function update(seconds,player,env,air){
    environment=env||{};
    fireflies?.update(seconds,player,environment,air);
    plovers.update(seconds,player,environment);
    const x=crabX+Math.sin(seconds*.54)*27, z=crabZ+Math.cos(seconds*.29)*10;
    crab.position.set(x,terr.surfaceY(x,z)+.6,-z);crab.rotation.y=Math.sin(seconds*.29)*.42;
    crab.visible=Math.hypot(player.x-x,player.z-z)<410;
    const nearRod=Math.hypot(player.x-pier.x,player.z-pier.z)<720;
    rod.visible=nearRod;
    if(!nearRod || Math.hypot(player.x-pier.x,player.z-pier.z)>106)castAt=null;
    const active=castAt!==null;
    if(visitor){
      if(!active)visitor.reset();
      const castSeconds=active?(performance.now()-castAt)/1000:0;
      visitor.update(seconds,nearRod,castSeconds);
    }
    updateShoal(seconds,nearRod,active,environment);
    float.visible=thread.visible=active;
    if(active){
      float.position.y=-52+Math.sin(seconds*3)*1.2-(hasBite()?4+3*Math.sin(seconds*10):visitor?.nibble?2*Math.sin(seconds*6):0);
      line.attributes.position.setY(1,float.position.y+2);line.attributes.position.needsUpdate=true;
    }
  }
  function near(p){
    const shelf=study.reefWalk;
    if(shelf && Math.abs(p.z-shelf.z)<shelf.half && p.x<M.shoreX(world,p.z)-215 && p.x>M.shoreX(world,p.z)-440)
      return {life:'cave',label:'岩の壁をしらべる',hint:'岩棚の北側に扇の形をした化石が見える。'};
    if(Math.hypot(p.x-pier.x,p.z-pier.z)<84){
      let label='釣り糸をたらす',hint='小魚が光る水面のそばで、桟橋の竿を借りられる。';
      if(castAt!==null){
        const bite=hasBite();
        label=bite?'魚を引き上げる':'糸を巻き戻す';
        hint=bite?'浮きが沈んだ！':visitor?.nibble?'浮きが細かく震えた。水面の魚が向きを変える。':'赤い浮きが沈むまで待とう。';
      }
      return {life:'fish',label,hint};
    }
    if(Math.hypot(p.x-counter.x,p.z-counter.z)<83){
      return {life:'market',label:visit.tickets?'焼き魚を買う（浜券1枚）':visit.caught?'釣った魚を浜券に交換':'今日の焼き魚をみる',
        hint:'浜券 '+visit.tickets+'枚・焼き魚 '+visit.meals+'食・釣った魚 '+visit.caught+'尾。桟橋の魚は浜券と交換できる。'};
    }
    if(sellerSpot && Math.hypot(p.x-sellerSpot.x,p.z-sellerSpot.z)<85)
      return {life:'fishmonger',label:'魚屋さんに浜の話を聞く',hint:'魚を並べていた店主が手を止め、浜の方を指さした。'};
    if(crab.visible && Math.hypot(p.x-crab.position.x,p.z+crab.position.z)<83)
      return {life:'crab',label:visit.crabSeen?'カニを観察する':'磯のカニを見つける',hint:'石のきわを小さな赤いカニが横歩きしている。'};
    if(plovers.atTracks(p))return {life:'tracks',label:'砂の足あとをたどる',hint:'三つ指の小さな跡が水際へ続いている。'};
    if(plovers.watchable(p))return {life:'plover',label:'浜の小鳥を観察する',hint:'波のあとを走る小鳥が足を止めた。少し離れると、くちばしで砂を探る様子が見える。'};
    if(fireflies?.watchable())return {life:'fireflies',label:'ホタルの光を見守る',hint:'先に光った草むらから少し遅れて、川下の一群が灯った。'};
    if(watchFlight?.(p))return {life:'dragonfly',label:'水辺のトンボを観察する',hint:'青緑の細い体が、水の上でふっと向きを変えた。'};
    return null;
  }
  function act(action){
    if(action==='fireflies'){
      if(!visit.firefliesSeen)notes.record('川辺のホタル');
      visit.firefliesSeen=true;
      return '水際を低く飛ぶ小さな光。しばらく待つと向こうの岸辺にも、呼び交わすように灯った。';
    }
    if(action==='dragonfly'){
      if(visit.dragonflySeen)return '水面すれすれを飛んでは、また同じ流れに戻ってくる。四枚の翅がちらりと光った。';
      visit.dragonflySeen=true;notes.record('水辺のトンボ');
      return '青緑のトンボ。細い体を水平にして流れを横切る。旅の手帳に記録した。';
    }
    if(action==='fishmonger')return fishmongerStory(notes.entries(),environment);
    if(action==='tracks')return environment.time==='night'?'三つ指の跡が二列。鳥は休みに行ったようだ。明るいうちに、波打ち際を見てみよう。':'三つ指の跡が波打ち際へ続く。少し離れて足を止めると、砂色の背中が動いた。';
    if(action==='plover'){
      if(!visit.ploverSeen)notes.record('シロチドリ');
      visit.ploverSeen=true;
      return 'シロチドリ。砂にまぎれる背中と、白い首の輪。波の引き跡で小さな餌を探している。磯の手帳に記録した。';
    }
    if(action==='cave'){
      if(!visit.caveSeen)notes.record('海食洞の貝層');visit.caveSeen=true;
      return '波の上に昔の海底が残っている。貝の層を磯の手帳に記録した。';
    }
    if(action==='market'){
      if(visit.tickets>0){visit.tickets--;visit.meals++;return '焼き魚を一包み受け取った。浜券は残り'+visit.tickets+'枚。';}
      if(visit.caught){visit.caught--;visit.tickets++;return '釣った魚1尾と浜券1枚を交換した。';}
      return '焼きたての魚の香り。桟橋で釣れた魚を持ってくると、浜券と交換できるよ。';
    }
    if(action==='crab'){if(!visit.crabSeen)notes.record('イソガニ');visit.crabSeen=true;return '磯の観察記録：イソガニ。石の色にまぎれ、小さなはさみを動かしている。';}
    if(castAt===null){castSpecies=shoreCatch(environment);castAt=performance.now();if(visitor)visitor.cast(castSpecies,visitor.time);return '糸をたらした。赤い浮きに注目しよう。';}
    const bite=hasBite();castAt=null;if(visitor)visitor.reset();
    if(!bite)return 'そっと糸を巻き戻した。';
    visit.caught++;notes.record(castSpecies);return castSpecies+'が釣れた！　魚かごに'+visit.caught+'尾。魚市場へ持っていこう。';
  }
  return {near,act,update,notes};
}
