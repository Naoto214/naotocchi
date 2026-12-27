import {fish,finds,shellIds,privatePantry,operationId,tideInterval,catchSpecies} from './beach-pantry.mjs';
import {openBeachSheet} from './beach-bag.mjs';
import {lifeLayout,addBeachProps} from './beach-props.mjs';
export {lifeLayout};
const meal=()=>globalThis.dispatchEvent?.(new Event('meguru-beach-meal'));
const near=(a,b,d)=>Math.hypot(a.x-b.x,a.z-b.z)<d;
const result=(beach,label,hint,extra={})=>({beach,label,hint,...extra});
const sheetHint={
  seller:['魚屋さんとはなす','「浜のもの、届けてくれる？ じゃんけんでも遊べるよ」'],
  market:['魚を選ぶ','魚の名前と値段を見てから、1尾ずつ買えるよ。'],
  fillet:['魚をさばく','まな板と包丁がある。釣った魚も買った魚も使えるよ。'],
  dining:['食堂の献立をみる','定食をここで食べるか、持ち帰るか選べるよ。'],
  grill:['焚き火で魚を焼く','木の煙と塩の香り。生魚があれば、焼き網を借りられるよ。'],
  rod:['釣り竿をみる','桟橋の竿は無料。魚影をねらって、糸を投げよう。']
};
function banner(text){
  const line=globalThis.document?.querySelector('#mgrBanner');
  if(!line || !text)return;
  line.textContent=text;line.classList.remove('hidden');
  setTimeout(()=>{if(line.textContent===text)line.classList.add('hidden');},3700);
}
// Draw the aiming surface over the actual world viewport. A touch ray lands on the
// original water plane. Named ranges also let a player cast when facing inland.
function aim(T,wrap,camera,pier,onCast,onCancel,signal){
  if(!wrap || !camera)return;
  const layer=document.createElement('div');layer.setAttribute('role','dialog');layer.setAttribute('aria-label','水面をねらう');
  layer.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;color:#fff;display:flex;align-items:flex-start;justify-content:center';
  const panel=document.createElement('div');panel.style.cssText='background:#173930e8;border-radius:12px;padding:8px;margin:6px;font-size:12px;line-height:1.4;text-align:center;pointer-events:auto';
  const hint=document.createElement('div');hint.textContent='なぞって見回す。水面の魚の近くをタップしてね。';panel.append(hint);layer.append(panel);wrap.append(layer);
  const ray=new T.Raycaster(),ndc=new T.Vector2(),sea=new T.Plane(new T.Vector3(0,1,0),-2),hit=new T.Vector3();
  let ended=false,touch=null;
  const scope=new AbortController();
  function close(){if(ended)return;ended=true;layer.remove();scope.abort();signal.removeEventListener('abort',cancel);window.removeEventListener('keydown',esc);}
  function cancel(){close();onCancel();}
  function esc(e){if(e.key==='Escape')cancel();}
  function cast(x,z,zone){if(ended)return;close();onCast({x,z},zone);}
  function button(text,fn){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    b.style.cssText='border:0;border-radius:7px;background:#fff6dd;color:#2d493f;padding:3px 8px;min-height:40px;margin:3px 2px 0;font:inherit';
    b.onclick=e=>{e.stopPropagation();fn();};panel.append(b);
  }
  button('桟橋の影',()=>cast(pier.x,pier.z-101,'pier'));
  button('岩寄り',()=>cast(pier.x+72,pier.z-78,'reef'));
  button('沖寄り',()=>cast(pier.x-72,pier.z-179,'outer'));button('やめる',cancel);
  // Let the existing world camera receive drags. A short tap on the viewport
  // casts, while a swipe or a multi-touch camera gesture never spends a cast.
  wrap.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||panel.contains(e.target))return;
    touch=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },{capture:true,signal:scope.signal});
  wrap.addEventListener('pointercancel',()=>{touch=null;},{capture:true,signal:scope.signal});
  wrap.addEventListener('pointerup',e=>{
    const start=touch;touch=null;
    if(ended||!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;
    const rect=layer.getBoundingClientRect();ndc.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(ndc,camera);
    if(!ray.ray.intersectPlane(sea,hit)){hint.textContent='水面をタップしてね。';return;}
    const x=hit.x,z=-hit.z,dx=x-pier.x,dz=pier.z-z;
    if(Math.abs(dx)>155||dz<42||dz>248){hint.textContent='竿が届くのは桟橋のすぐ先。近くの魚影を選んでね。';return;}
    cast(x,z,dz>151?'outer':dx>38?'reef':'pier');
  },{capture:true,signal:scope.signal});
  signal.addEventListener('abort',cancel,{once:true});window.addEventListener('keydown',esc);return cancel;
}
export function mountBeachLife(T,scene,terr,keep,world,layout,pieces,trial,legacy,signal){
  const pantry=privatePantry(),props=addBeachProps(T,scene,terr,keep,layout);
  const pickups=[...props.debris,...pieces.map(p=>({x:p.x,z:p.z,mesh:p.shell,spot:'strand-shell-'+p.id,id:shellIds[p.id]}))];
  const facilities=world.harbour.facilities.filter(f=>f.use==='fish'||f.spot==='hut');
  let env={},lastPlayer,aimCancel,cast=null,lastStock=0,pending=false;
  const clock=()=>Date.now();
  function displayStock(){
    const bag=pantry.current,now=clock();
    for(const point of pickups)point.mesh.visible=bag.picked[point.spot]===undefined || now-bag.picked[point.spot]>=tideInterval;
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
  function here(player){
    if(!player||player.coastBedRest)return null;
    let nearest=null,range=61;
    for(const point of pickups){
      if(!point.mesh.visible)continue;
      const d=Math.hypot(player.x-point.x,player.z-point.z);
      if(d<range){range=d;nearest=point;}
    }
    if(nearest)return result('gather',finds[nearest.id].name+'を拾う',finds[nearest.id].note,{point:nearest});
    if(near(player,layout.pier,84)){
      if(aimCancel)return result('cancel-aim','ねらいをやめる','なぞって水面を見回そう。');
      if(cast && trial.fishingRig?.active){
        if(trial.fishingRig.bite)return result('reel','魚を引き上げる','浮きが沈んだ！ 竿を上げよう。');
        return result('cancel-cast','糸を巻き戻す',trial.fishingRig.nibble?'魚が近づいた。浮きがゆれているよ。':'浮きが沈むのを待とう。糸はいつでも巻き戻せるよ。');
      }
      return result('rod',pantry.current.rod?'釣りをする・竿を返す':'釣り竿を借りる',sheetHint.rod[1]);
    }
    const shelf=nextToShelf(player);
    if(shelf)return result(shelf,...sheetHint[shelf]);
    const sellerDist=Math.hypot(player.x-layout.seller.x,player.z-layout.seller.z);
    const marketDist=Math.hypot(player.x-layout.market.x,player.z-layout.market.z);
    if(sellerDist<83 && (marketDist>=78 || sellerDist<marketDist))return result('seller',...sheetHint.seller);
    if(marketDist<83)return result('market',...sheetHint.market);
    if(near(player,layout.camp,100))return result('grill',...sheetHint.grill);
    return null;
  }
  function abortCast(){cast=null;trial.fishingRig?.cancel();aimCancel?.();aimCancel=null;}
  signal.addEventListener('abort',abortCast,{once:true});
  async function gather(p){
    if(pending)return;
    pending=true;
    const op=await pantry.commit({kind:'gather',id:p.id,spot:p.spot},operationId());
    pending=false;if(signal.aborted)return;
    displayStock();
    if(op.ok && shellIds.includes(p.id))legacy.notes.record(finds[p.id].name);
    banner(op.message);
  }
  async function reel(){
    if(pending || !cast||!trial.fishingRig.bite)return;
    const hooked=cast;pending=true;
    const op=await pantry.commit({kind:'catch',species:hooked.species,cm:hooked.cm,season:hooked.season,time:hooked.time},hooked.token);
    pending=false;if(signal.aborted)return;
    if(op.ok){
      legacy.notes.record(fish[hooked.species].name);
      if(cast===hooked){cast=null;trial.fishingRig.lift(lastPlayer);}
    }else{abortCast();}
    banner(op.message);
  }
  function act(found,player){
    if(found.beach==='gather'){gather(found.point);return;}
    if(found.beach==='reel'){reel();return;}
    if(found.beach==='cancel-aim'){abortCast();return '竿を置いたよ。';}
    if(found.beach==='cancel-cast'){abortCast();return 'そっと糸を巻き戻した。';}
    if(found.beach==='grill' && (env.weather==='rain'||env.weather==='snow'))return '今日は網がぬれているよ。魚市場の調理台を借りよう。';
    openBeachSheet(found.beach,{pantry,signal,onEat:meal,
      onPrepare(recipe,species){
        if(recipe==='grill'){
          const pt=layout.camp;scene.userData.coastKitchen?.place(recipe,species,pt.x,terr.surfaceY(pt.x,pt.z)+33,pt.z);
        }else{
          const rack=facilities.find(f=>f.use==='fish').fixtures[1];
          scene.userData.coastKitchen?.place(recipe,species,rack.x-9,122.5,rack.z-10);
        }
      },
      onServe:()=>scene.userData.coastKitchen?.serve(),
      onClear:()=>scene.userData.coastKitchen?.clear(),story:()=>legacy.act('fishmonger'),
      canAct:()=>!signal.aborted && here(lastPlayer||player)?.beach===found.beach,
      startCast:()=>{
        if(signal.aborted||!near(lastPlayer||player,layout.pier,84)||!pantry.refresh().rod)return;
        aimCancel=aim(T,document.querySelector('.mgr-wrap'),trial.camera,layout.pier,(target,zone)=>{
          aimCancel=null;
          if(signal.aborted||!near(lastPlayer||player,layout.pier,84)||!pantry.refresh().rod)return;
          const species=catchSpecies(env,zone),[low,high]=fish[species].cm;
          cast={species,cm:Math.round(low+(high-low)*Math.random()),season:env.season,time:env.time,token:operationId()};
          trial.fishingRig.cast(target,fish[species].name,cast.cm/((low+high)*.5));banner('糸を投げたよ。浮きが沈んだら引き上げよう。');
        },()=>{aimCancel=null;},signal);
      }
    });
  }
  function update(t,player,environment,air){
    lastPlayer=player;env=environment;props.update(t,player,env,air);scene.userData.coastKitchen?.update();
    const distance=Math.hypot(layout.camp.x-player.x,layout.camp.z-player.z);
    trial.fireLevel=env.weather==='rain'||env.weather==='snow'?0:Math.max(0,1-distance/280)**2;
    if((aimCancel||cast) && (!near(player,layout.pier,104)||player.coastBedRest))abortCast();
    if(cast&&!trial.fishingRig.active)cast=null;
    if(performance.now()-lastStock>2500){lastStock=performance.now();displayStock();}
  }
  return {near:here,act,update};
}
