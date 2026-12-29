// Trial-only market tickets and catch belong to this walk. Moving between
// the mainland and island keeps the basket, but never writes a pet save.
import {makeFieldNotes,shoreCatch,fishmongerStory,quayCookStory} from './field-notes.mjs';
import {addStrandPlovers, ploverPatches} from './strand-plovers.mjs';
import {makeFlightWatch} from './reedbed-watch.mjs';
import {addMarshFireflies} from './marsh-fireflies.mjs';
import {pierVisitor} from './pier-visitor.mjs';
import {addPierShoal} from './pier-shoal.mjs';
import {quayCookPlace} from './market-pavilion.mjs';
import {addRockpoolCrab,roughCrabShore} from './rockpool-crab.mjs';

function fixedJettyGear(T,scene,keep,study,pier,deckHeight){
  const rod=new T.Group();
  const shell=keep(new T.SphereGeometry(1,10,6)), limb=keep(new T.CylinderGeometry(.75,1,1,6));
  const paint=color=>keep(new T.MeshStandardMaterial({color,roughness:.67}));
  const bamboo=paint('#ac8053'), red=paint('#ac5536'), ivory=paint('#fff1be');
  function oval(parent,material,x,y,z,a,b,c){
    const mesh=new T.Mesh(shell,material);mesh.position.set(x,y,z);mesh.scale.set(a,b,c);parent.add(mesh);return mesh;
  }
  function stick(parent,material,start,end,r){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),dir=b.clone().sub(a);
    const mesh=new T.Mesh(limb,material);mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(r,dir.length(),r);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());parent.add(mesh);
    return mesh;
  }
  rod.position.set(pier.x,deckHeight,-pier.z);
  if(study.coastLiving){
    // A rod in a bolted deck socket. Keep the tip at the actual line origin.
    const brass=paint('#bda870'), iron=paint('#455451'), grip=paint('#6c5144');
    oval(rod,iron,0,1,0,11,3,9);
    for(const x of [-6,6])oval(rod,brass,x,3,0,1.7,1.4,1.7);
    stick(rod,iron,[0,2,0],[0,22,7],5);
    stick(rod,brass,[0,19,6],[0,22,7],5.2);
    stick(rod,grip,[0,18,5],[0,39,19],3.8);
    stick(rod,bamboo,[0,39,19],[0,65,46],2.1);
    stick(rod,bamboo,[0,65,46],[0,79,68],1.35);
    stick(rod,bamboo,[0,79,68],[0,83,84],.83);
    stick(rod,iron,[0,36,18],[0,31,24],1.6);
    oval(rod,iron,0,31,25,4.4,5.4,5.1);
    oval(rod,brass,3.2,31,25,1.5,4.3,4.2);
    stick(rod,iron,[5,31,25],[7,28,28],.9);
    oval(rod,grip,8,28,28,2.2,1.55,1.55);
  }else{
    stick(rod,bamboo,[0,0,0],[0,52,8],3);stick(rod,bamboo,[0,44,5],[0,83,84],2);
  }
  const float=oval(rod,red,0,-52,103,3,4,3);
  oval(float,ivory,0,.7,0,.45,.65,.45);
  const line=keep(new T.BufferGeometry().setFromPoints([new T.Vector3(0,83,84),new T.Vector3(0,-50,103)]));
  const thread=new T.Line(line,keep(new T.LineBasicMaterial({color:'#bcbda9'})));rod.add(thread);scene.add(rod);
  return {rod,float,line,thread};
}

export function addShoreLife(T,scene,world,M,terr,keep,trial){
  const study=world.harbour.artStudy, visit=trial.marketVisit;
  const counter=study.counterFront, pier=study.fishing;
  const stall=study.marketStall, seller=stall?.seller;
  const marketSpot=(across,depth)=>({
    x:stall.x+across*Math.cos(stall.yaw)+depth*Math.sin(stall.yaw),
    z:stall.z+across*Math.sin(stall.yaw)-depth*Math.cos(stall.yaw)
  });
  const sellerSpot=seller && marketSpot(seller.across,seller.depth);
  const cookSpot=stall && marketSpot(quayCookPlace.across,quayCookPlace.depth);
  let cook;
  const visitor=!trial.beachLife && world.hinterland && new URLSearchParams(globalThis.location?.search).get('coastFishing')==='shoal' &&
    pierVisitor(T,scene,keep,pier,world.harbour.dock.height);
  const updateShoal=!trial.beachLife && addPierShoal(T,scene,keep,pier);
  const watchFlight=trial.wetlandFlight && makeFlightWatch(T,trial.wetlandFlight);
  const fireflies=world.hinterland && addMarshFireflies(T,scene,keep,world.hinterland,
    (x,z)=>terr.surfaceY(x,z),trial.wetlandFlight?.camera);
  const patches=ploverPatches(z=>M.shoreX(world,z),!!study.coastLiving);
  const plovers=addStrandPlovers(T,scene,keep,patches,(x,z)=>terr.surfaceY(x,z),!!study.coastLiving);
  const crab=addRockpoolCrab(T,scene,keep,study.z,z=>M.shoreX(world,z),(x,z)=>terr.surfaceY(x,z),!!study.coastLiving);
  if(crab.walkHeight)world.harbour.crabSurface=crab.walkHeight;
  const gear=trial.beachLife?null:fixedJettyGear(T,scene,keep,study,pier,world.harbour.dock.height);
  let storage;
  try{storage=globalThis.localStorage;}catch{/* Use in-memory notes when storage is disabled. */}
  const notes=visit.notes ??= makeFieldNotes(storage);
  let castAt=null,environment={},windAtShore=null,castSpecies='アジ';
  const hasBite=()=>visitor?visitor.bite:performance.now()-castAt>=2500;
  function update(seconds,player,env,air){
    environment=env||{};windAtShore=air;
    fireflies?.update(seconds,player,environment,air);
    plovers.update(seconds,player,environment);
    crab.update(seconds,player,environment,air);
    if(!gear)return;
    const {rod,float,line,thread}=gear;
    const nearRod=Math.hypot(player.x-pier.x,player.z-pier.z)<720;
    rod.visible=nearRod;
    if(!nearRod || Math.hypot(player.x-pier.x,player.z-pier.z)>106)castAt=null;
    const active=castAt!==null;
    if(visitor){
      if(!active&&!visitor.reeling)visitor.reset();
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
    if(!trial.beachLife && Math.hypot(p.x-pier.x,p.z-pier.z)<84){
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
    const bearer=stall?.cookBody||cookSpot;
    if(bearer && Math.hypot(p.x-bearer.x,p.z-bearer.z)<79){
      const depth=(p.x-stall.x)*Math.sin(stall.yaw)-(p.z-stall.z)*Math.cos(stall.yaw);
      if(depth<-92){
        // The scenery and field journal load independently. Resolve the
        // speaker when approached, once the actual rear hatch is present.
        cook??=scene.getObjectByName('market:quay-cook');
        if(cook)return {life:'cook',label:'浜の料理人と話す',hint:cook.userData.duty?'料理人が歩みを止めて、こちらに会釈した。':'荷受け口で、魚籠を抱えた料理人がこちらを向いた。'};
      }
    }
    const atCrab=crab.near(p);
    if(atCrab==='crab')return {life:'crab',label:visit.crabSeen?'カニを観察する':'磯のカニを見つける',hint:'平たい石の先で、赤茶色のはさみが二枚貝に伸びている。'};
    if(atCrab==='crevice')return {life:'crevice',label:'岩のすき間をのぞく',hint:'潮が引くと、石の下に暗いすき間がのぞく。'};
    if(plovers.atTracks(p))return {life:'tracks',label:'砂の足あとをたどる',hint:'三つ指の小さな跡が水際へ続いている。'};
    if(plovers.watchable(p))return {life:'plover',label:'浜の小鳥を観察する',hint:'波のあとを走る小鳥が足を止めた。少し離れると、くちばしで砂を探る様子が見える。'};
    if(fireflies?.watchable())return {life:'fireflies',label:'ホタルの光を見守る',hint:'先に光った草むらから少し遅れて、川下の一群が灯った。'};
    if(scene.userData.butterflyNearby?.(p))return {life:'butterfly',label:'花のチョウをみる',hint:'ハマヒルガオの花のそばで、だいだい色のはねがゆれている。'};
    if(watchFlight?.(p))return {life:'dragonfly',label:'水辺のトンボを観察する',hint:'青緑の細い体が、水の上でふっと向きを変えた。'};
    return null;
  }
  function act(action){
    if(action==='fireflies'){
      if(!visit.firefliesSeen)notes.record('川辺のホタル');
      visit.firefliesSeen=true;
      return '水際を低く飛ぶ小さな光。しばらく待つと向こうの岸辺にも、呼び交わすように灯った。';
    }
    if(action==='butterfly'){
      if(!visit.butterflySeen)notes.record('ベニシジミ');
      visit.butterflySeen=true;
      return 'ベニシジミ。花の奥へ細い口をのばし、はねをそっと閉じた。';
    }
    if(action==='dragonfly'){
      if(visit.dragonflySeen)return '水面すれすれを飛んでは、また同じ流れに戻ってくる。四枚の翅がちらりと光った。';
      visit.dragonflySeen=true;notes.record('水辺のトンボ');
      return '青緑のトンボ。細い体を水平にして流れを横切る。旅の手帳に記録した。';
    }
    if(action==='cook'){
      if(cook)cook.userData.greet=true;
      return quayCookStory(notes.entries(),roughCrabShore(environment,windAtShore),cook?.userData.duty);
    }
    if(action==='crevice')return roughCrabShore(environment,windAtShore) ?
      '波が岩の継ぎ目を洗っている。穏やかな日に、もう一度のぞいてみよう。' :
      '小さなはさみが岩の下へ引っ込んだ。砂浜側へ数歩さがり、寄せた波が引くまで待ってみよう。';
    if(action==='fishmonger')return fishmongerStory(notes.entries(),environment,scene.userData.quayService?.watch);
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
    if(action==='crab'){if(!visit.crabSeen)notes.record('イソガニ');visit.crabSeen=true;return 'イソガニ。波が引くと、二枚貝にはさみを当てて口もとへ運ぶ。岩の陰で見た姿を手帳に記した。';}
    if(castAt===null){castSpecies=shoreCatch(environment);castAt=performance.now();if(visitor)visitor.cast(castSpecies,visitor.time);return '糸をたらした。赤い浮きに注目しよう。';}
    const bite=hasBite();castAt=null;if(visitor)visitor.reset();
    if(!bite)return 'そっと糸を巻き戻した。';
    visit.caught++;notes.record(castSpecies);return castSpecies+'が釣れた！　魚かごに'+visit.caught+'尾。魚市場へ持っていこう。';
  }
  return {near,act,update,notes};
}
