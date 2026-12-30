import {mountFieldCollecting} from './field-collecting.mjs';
import {mountShoreAngling} from './shore-angling.mjs';
import {sitAtFire,campCompany} from './beach-hearth.mjs';
import {fish,finds,shellIds,privatePantry,operationId,tideInterval} from './beach-pantry.mjs';
import {startCoastGesture,presentedCoastGestureAge} from './action-pose.mjs';
import {openBeachSheet} from './beach-bag.mjs';
import {lifeLayout,addBeachProps} from './beach-props.mjs';
export {lifeLayout};
const near=(a,b,d)=>Math.hypot(a.x-b.x,a.z-b.z)<d;
const result=(beach,label,hint,extra={})=>({beach,label,hint,...extra});
const sheetHint={
  cleanup:['浜そうじのかごをみる','びん・空き缶・古い糸巻きを届けると、ひとつ浜券1枚だよ。'],
  seller:['魚屋さんとじゃんけん・お届け','魚市場の競り場にいる魚屋さん。じゃんけんは無料で、勝つと浜券1枚だよ。'],
  market:['魚を選ぶ','魚の名前と値段を見てから、1尾ずつ買えるよ。'],
  fillet:['魚をさばく','まな板と包丁がある。釣った魚も買った魚も使えるよ。'],
  dining:['食堂の献立をみる','定食をここで食べるか、持ち帰るか選べるよ。'],
  grill:['焚き火で座る・魚を焼く','火を囲む腰掛けがある。空いている席で休んだり、木串で魚を焼けるよ。'],
  rod:['釣具店で竿を借りる','青いひさしのしおかぜ釣具店。貸し竿は無料だよ。']
};
function banner(text){
  const line=globalThis.document?.querySelector('#mgrBanner');
  if(!line || !text)return;
  line.textContent=text;line.classList.remove('hidden');
  setTimeout(()=>{if(line.textContent===text)line.classList.add('hidden');},3700);
}
// Keep the bearing on the walkable side of the wall, including when the
// walker leaves a different house or chooses to circle the building.
export function beachDoorBearing(rooms,goal,player,radius){
  const inside=rooms.find(f=>Math.abs(player.x-f.x)<f.width/2 && Math.abs(player.z-f.z)<f.depth/2);
  if(inside===goal)return null;
  const door=inside||goal;
  if(!door)return null;
  const front=door.z-door.depth/2,back=door.z+door.depth/2,clear=radius+30;
  const offset=player.x-door.x,side=offset<0?-1:1,outX=door.x+side*(door.width/2+clear);
  const aligned=Math.abs(player.x-door.doorX)<door.opening/2-radius;
  if(inside)return {x:door.doorX,z:front+(aligned?-clear:clear),label:door.label+'の出口'};
  if(player.z>back+3 && Math.abs(offset)<door.width/2+clear-6)
    return {x:outX,z:back+clear,label:door.label+'の横へ'};
  if(player.z>front-clear+12 && (Math.abs(offset)>door.width/2-4 || player.z>back))
    return {x:outX,z:front-clear,label:door.label+'の表へ'};
  return {x:door.doorX,z:front+(aligned?clear:-clear),label:door.label+'の戸口'};
}
export function mountBeachLife(T,scene,terr,keep,world,layout,pieces,trial,legacy,signal,M){
  const pantry=privatePantry(),props=addBeachProps(T,scene,terr,keep,layout,trial.packShoreFinds);
  const angler=mountShoreAngling(T,scene,world,M,terr,keep,trial,pantry,signal,banner,name=>legacy.notes.record(name));
  const field=mountFieldCollecting(T,scene,terr,keep,world,trial,pantry,signal,M,banner);
  const pickups=[...props.debris,...props.shells];
  // A collected item is already in the ledger. Leave its one mesh on the sand
  // until the paw or beak reaches it, but never offer it for collection again.
  let reaching=null,lastBite=null;
  const available=point=>point.mesh.visible && point!==reaching?.point;
  const company=campCompany(T,layout.camp,props.mats);
  trial.seatCompanions=company.update;
  const stall=world.harbour.artStudy.tackleShop;
  // Use only visible, currently harvestable shells for a bearing from the bag.
  world.harbour.artStudy.shoreDirections=player=>{
    function nearest(points){
      let best=null,distance=Infinity;
      for(const point of points){
        const d=Math.hypot(point.x-player.x,point.z-player.z);
        if(available(point) && d<distance){best=point;distance=d;}
      }
      return best;
    }
    const shell=nearest(props.shells),litter=nearest(props.debris);
    const landmark=(point,label,action,extra={})=>({x:point.x,z:point.z,label,...extra,
      bearing:p=>beachDoorBearing(world.harbour.facilities,extra.room,p,M.RULES.bodyRadius),
      arrived(p){
        if(!near(p,point,165))return false;
        const available=here(p);
        return available?.beach===action && (action!=='gather'||available.point===point);
      }});
    const pickup=(point,label)=>landmark(point,label,'gather',{available:()=>available(point)});
    const dining=facilities.find(f=>f.spot==='hut');
    return [
      ...(layout.supper?[landmark(layout.supper.table,'海の家の波音食堂','dining',{room:dining})]:[]),
      ...(litter?[pickup(litter,'漂着物のある波打ち際')]:[]),
      ...(layout.cleanup?[landmark(layout.cleanup,'浜そうじ回収所','cleanup')]:[]),
      landmark(layout.gameFlag,'魚屋さんのじゃんけん旗','seller'),
      ...(shell?[pickup(shell,'貝の寄る波打ち際')]:[]),
      landmark({x:stall.x,z:stall.z+stall.depth/2+32},'しおかぜ釣具店','rod'),
      landmark(layout.camp,'外港の焚き火','grill'),
      ...field.directions(player)
    ];
  };
  const facilities=world.harbour.facilities.filter(f=>f.use==='fish'||f.spot==='hut');
  let env={},lastPlayer,lastStock=0,pending=false;
  const clock=()=>Date.now();
  function displayStock(){
    const bag=pantry.current,now=clock();
    for(const point of pickups)point.mesh.visible=point===reaching?.point || bag.picked[point.spot]===undefined || now-bag.picked[point.spot]>=tideInterval;
    trial.found=shellIds.filter(id=>bag.discovered[id]).length;
  }
  function refresh(){pantry.refresh();displayStock();}
  refresh();
  if(!pantry.current.oldFishImported){
    const notes=legacy.notes.entries(),counts={};
    for(const [id,sp] of Object.entries(fish)){
      const entry=notes.find(e=>e.name===sp.name);
      if(entry)counts[id]=entry.count;
    }
    pantry.commit({kind:'import-notes',counts},'first-note-import');
  }
  globalThis.addEventListener?.('storage',refresh,{signal});
  function nextToShelf(player){
    for(const room of facilities){
      if(Math.abs(player.x-room.x)>=room.width/2 || Math.abs(player.z-room.z)>=room.depth/2)continue;
      // Use distance to the actual counter surface instead of its centre.
      let best=-1,min=77;
      room.fixtures.forEach((f,i)=>{
        const d=Math.hypot(Math.max(0,Math.abs(player.x-f.x)-f.width/2),Math.max(0,Math.abs(player.z-f.z)-f.depth/2));
        if(d<min){best=i;min=d;}
      });
      if(best>=0)return room.spot==='hut'?'dining':best===0?'market':'fillet';
    }
    return null;
  }
  function inDiningRoom(player){
    const r=facilities.find(f=>f.spot==='hut');
    return r&&Math.abs(player.x-r.x)<r.width/2-4&&Math.abs(player.z-r.z)<r.depth/2-4;
  }
  function eat(player){
    startCoastGesture(player,'eat');
  }
  function leaveTable(player){lastBite=null;delete player.coastDiningSeat;scene.userData.hotSupper=false;props.supper?.clear();}
  world.harbour.artStudy.eatBeachMeal=(player,message)=>{
    if(signal.aborted)return false;
    eat(player);
    const rest=player.coastBedRest;
    if(rest && rest.kind!=='bench' && rest.kind!=='chair'){
      player.coastBedRise={rest,began:player.coastGesture.began};
      delete player.coastBedRest;
      player.coastGesture.began+=360;
    }
    banner(message);
    return true;
  };
  function serviceAction(id){
    return result(id,sheetHint[id][0],scene.userData.quayService?.[id] || sheetHint[id][1]);
  }
  function here(player){
    if(!player||player.coastBedRest)return null;
    const fishing=angler.near(player,true);if(fishing)return fishing;
    if(player.coastDiningSeat)return result('dining',props.supper?.served&&!lastBite?'食堂でゆっくり食べる・席を立つ':'食堂の席を立つ・献立をみる','海の音を聞きながら、好きなだけ休めるよ。');
    if(layout.cleanup&&near(player,layout.cleanup,83))return result('cleanup',...sheetHint.cleanup);
    if(layout.supper&&inDiningRoom(player)&&near(player,layout.supper.table,99))return serviceAction('dining');
    if(player.coastFireSeat)return result('grill','焚き火で焼く・立ち上がる','木串で魚を焼けるよ。歩き出すと席を立つよ。');
    let nearest=null,range=69;
    for(const point of pickups){
      if(!available(point))continue;
      const d=Math.hypot(player.x-point.x,player.z-point.z);
      if(d<range){range=d;nearest=point;}
    }
    if(nearest)return result('gather',finds[nearest.id].name+'を拾う',finds[nearest.id].note,{point:nearest});
    const shelf=nextToShelf(player);
    if(shelf)return serviceAction(shelf);
    const sellerDist=Math.hypot(player.x-layout.seller.x,player.z-layout.seller.z);
    const marketDist=Math.hypot(player.x-layout.market.x,player.z-layout.market.z);
    if(near(player,layout.gameFlag,63) || sellerDist<83 && (marketDist>=78 || sellerDist<marketDist))return result('seller',...sheetHint.seller);
    if(marketDist<83)return serviceAction('market');
    if(near(player,layout.camp,147))return result('grill',...sheetHint.grill);
    const specimen=field.near(player),line=angler.near(player);
    if(specimen?.equipped)return specimen;
    // A hint to get out a different tool must leave the counter usable.
    // Likewise an angler already carrying a rod can cast at the water here.
    if(line?.beach==='rod' || (line?.beach==='line-aim' && pantry.current.rodEquipped))return line;
    return specimen || line;
  }
  async function gather(p,player){
    if(pending||!available(p)||!near(player,p,69))return;
    pending=true;
    const op=await pantry.commit({kind:'gather',id:p.id,spot:p.spot},operationId());
    pending=false;if(signal.aborted)return;
    if(op.ok){
      const dx=p.x-player.x,dz=p.z-player.z;
      const heading=Math.hypot(dx,dz)>1?Math.atan2(dx,dz):player.heading;
      startCoastGesture(player,'pickup',heading);
      reaching={point:p,gesture:player.coastGesture};
      if(shellIds.includes(p.id))legacy.notes.record(finds[p.id].name);
    }
    displayStock();
    banner(op.message);
  }
  function act(found,player){
    if(found.beach==='field-use')return field.act(found,player);
    if(found.beach==='gather'){gather(found.point,player);return;}
    if(found.beach.startsWith('line-'))return angler.act(found.beach);

    const marketRoom=facilities.find(f=>f.use==='fish'),counter=marketRoom?.fixtures[0];
    const tray=counter&&Math.abs(player.x-marketRoom.x)<marketRoom.width/2&&Math.abs(player.z-marketRoom.z)<marketRoom.depth/2
      ? Math.max(0,Math.min(3,Math.floor((counter.z-player.z)/counter.depth*4+2))) : -1;
    openBeachSheet(found.beach,{pantry,signal,featured:['aji','mebaru','ika','suzuki'][tray],
      atTable:!!player.coastDiningSeat,recommendation:scene.userData.quayService?.menu,
      served:!!props.supper?.served&&!lastBite,
      finishMeal(){
        if(!player.coastDiningSeat||!props.supper?.served||lastBite)return;
        eat(player);lastBite=player.coastGesture;
        banner('ごちそうさま。湯のみを手に、海風でひと休み。');
      },
      nearTable:!!props.supper && near(player,props.supper.seat,109),
      leaveTable:()=>leaveTable(player),
      onDine(recipe,species){
        sitAtFire(T,player,layout.supper.table,[props.supper.seat],'coastDiningSeat');
        lastBite=null;props.supper.serve(recipe,species);scene.userData.hotSupper=recipe==='broth'||recipe==='rice';eat(player);banner(fish[species].name+'の料理ができたよ。いただきます！');
      },
      seated:!!player.coastFireSeat,campWet:env.weather==='rain'||env.weather==='snow',
      sit(){sitAtFire(T,player,layout.camp,props.seats);},
      stand(){delete player.coastFireSeat;},
      turnSkewer:()=>scene.userData.coastKitchen?.turn(),
      slice:()=>scene.userData.coastKitchen?.cut(),
      onPrepare(recipe,species){
        if(recipe==='grill'){
          sitAtFire(T,player,layout.camp,props.seats);
          const pt=props.spit;scene.userData.coastKitchen?.place(recipe,species,pt.x,pt.y,pt.z);
        }else{
          const rack=facilities.find(f=>f.use==='fish').fixtures[1];
          scene.userData.coastKitchen?.place(recipe,species,rack.x-9,122.5,rack.z-10);
        }
      },
      onServe:()=>scene.userData.coastKitchen?.serve(),
      onClear:()=>scene.userData.coastKitchen?.clear(),story:()=>legacy.act('fishmonger'),
      canAct:()=>!signal.aborted && here(lastPlayer||player)?.beach===found.beach &&
        (found.beach!=='grill'||(env.weather!=='rain'&&env.weather!=='snow')),

    });
  }
  function update(t,player,environment,air){
    // These two mesh changes follow a pose that reached a rendered frame.
    // A delayed first frame must still show the shell or the meal at contact.
    if(reaching && (player.coastGesture!==reaching.gesture || presentedCoastGestureAge(reaching.gesture)>=380)){
      reaching.point.mesh.visible=false;reaching=null;
    }
    if(lastBite && (player.coastGesture!==lastBite || presentedCoastGestureAge(lastBite)>=390)){
      props.supper.finish();scene.userData.hotSupper=false;lastBite=null;
    }
    if(player.coastDiningSeat && !near(player,player.coastDiningSeat.from,3))leaveTable(player);
    const seat=player.coastFireSeat;
    if(seat && !near(player,seat.from,3))delete player.coastFireSeat;
    lastPlayer=player;env=environment;props.update(t,player,env,air);scene.userData.coastKitchen?.update();
    const distance=Math.hypot(layout.camp.x-player.x,layout.camp.z-player.z);
    trial.fireLevel=env.weather==='rain'||env.weather==='snow'?0:Math.max(0,1-distance/280)**2;
    angler.update(t,player,env);field.update(t,player,env);
    if(performance.now()-lastStock>2500){lastStock=performance.now();displayStock();}
  }
  signal.addEventListener('abort',()=>{
    company.clear();delete trial.seatCompanions;
    if(lastPlayer){delete lastPlayer.coastFireSeat;leaveTable(lastPlayer);}
    delete world.harbour.artStudy.shoreDirections;delete world.harbour.artStudy.eatBeachMeal;
  },{once:true});
  return {near:here,act,update};
}
