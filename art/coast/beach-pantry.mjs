// Only the private seaside walk opens this ledger. It has no dependency on the pet save.
import {fieldTools,specimens} from './shore-specimens.mjs';
export const pantryKey = 'meguru:private-coast:beach-life:v1';
export const tideInterval = 20 * 60 * 1000;
export const fish = {
  aji: {name:'アジ',icon:'🐟',price:1,cm:[12,32],note:'群れで泳ぐ。日中は桟橋の影で小さな餌を探す。',color:'#4b9586'},
  suzuki: {name:'スズキ',icon:'🐟',price:3,cm:[32,78],note:'細長い体で流れに乗る。雨の浅場や夕暮れの沖に現れる。',color:'#5a7987'},
  mebaru: {name:'メバル',icon:'🐠',price:2,cm:[13,29],note:'大きな目で岩の陰から餌を見上げる。冬には浅場にも集まる。',color:'#a15c40'},
  ika: {name:'アオリイカ',icon:'🦑',price:2,cm:[16,43],note:'透明なひれを波打たせて進む。夜の灯りに集まる小魚を追う。',color:'#bb8c79'},
  kisu: {name:'シロギス',icon:'🐟',price:1,cm:[12,29],note:'砂に鼻先を向けて小さな虫を探す。明るい浅瀬が好き。',color:'#b69e74'},
  hirame: {name:'ヒラメ',icon:'🐟',price:3,cm:[27,65],note:'平たい体を砂に隠す。朝夕に砂地から小魚を追う。',color:'#78704a'},
  kurodai: {name:'クロダイ',icon:'🐟',price:3,cm:[23,53],note:'太い尾でぐっと走る。岩と砂が出合う岸辺で貝を探す。',color:'#697b7d'},
  saba: {name:'マサバ',icon:'🐟',price:2,cm:[21,44],note:'背中の波模様が目印。深めの水を群れで素早く泳ぐ。',color:'#38878d'},
  kasago: {name:'カサゴ',icon:'🐠',price:2,cm:[13,32],note:'赤褐色のまだら模様。岩のすき間で餌が通るのを待つ。',color:'#b9684a'},
  iwashi:{name:'マイワシ',icon:'🐟',price:1,cm:[13,24],note:'わき腹に黒い点が並ぶ。港や釣り桟橋を群れで回る。',color:'#618b9b'},
  tachiuo:{name:'タチウオ',icon:'🐟',price:3,cm:[52,96],note:'夏と秋、夕暮れから夜の外港や沖の深みに寄る。長い銀の体が立つように光ったら近くにいるよ。',color:'#8fa9ba'},
  kawahagi: {name:'カワハギ',icon:'🐠',price:2,cm:[14,31],note:'夏と秋に岬の磯へやって来る。藻のそばで、とがった小さな口でえさをついばむよ。',color:'#a49360'}
};
export const finds = {
  sakura:{name:'サクラガイ',icon:'🐚',note:'薄い桃色の二枚貝。魚屋さんが浜券1枚と交換してくれる。'},
  takara:{name:'タカラガイ',icon:'🐚',note:'丸くつやのある貝。魚屋さんが浜券1枚と交換してくれる。'},
  hotate:{name:'ホタテガイ',icon:'🦪',note:'扇形の殻。魚屋さんが浜券1枚と交換してくれる。'},
  bottle:{name:'流れついた空きびん',icon:'🍾',note:'浜の魚屋さんに届けると浜券1枚。'},
  can:{name:'波に洗われた空き缶',icon:'🥫',note:'回収所のかごに届けると浜券1枚。'},
  spool:{name:'古い糸巻き',icon:'🧵',note:'砂に残った漁具。浜の魚屋さんに届けると浜券1枚。'}
};
export const litterIds=['bottle','spool','can'];
const recipes = {grill:'塩焼き',fillet:'おさしみ',broth:'浜汁',rice:'だし茶づけ'};
export const houseMenu=[
  {species:'aji',recipe:'grill',price:2,detail:'炭火で皮をこんがり。すだちと青菜を添えた定食。'},
  {species:'mebaru',recipe:'broth',price:3,detail:'岩場の魚と根菜を、みそ仕立てのあたたかいお椀に。'},
  {species:'saba',recipe:'rice',price:3,detail:'ほぐした焼き身と刻みのり。ごはんに熱いだしをかけたよ。'}
];
export const shellIds=['sakura','takara','hotate'];
export const fishingPlaces={reef:'岬の磯',pier:'魚市場の釣り桟橋',port:'外港の桟橋',sand:'浜の浅瀬',outer:'沖向きの浜',
  pierBeach:'釣り桟橋わきの浜',portBeach:'外港わきの浜'};
export const fishHabitats={reef:'岩と海藻のある水',pier:'釣り桟橋周りの水',port:'外港の水路',sand:'砂地の浅瀬',outer:'沖向きの深場'};
export const sourceName = {caught:'釣った',bought:'市場で買った'};
const sep = '|';
export const rawId=(origin,species)=>[origin,species].join(sep);
export const dishId=(recipe,species)=>[recipe,species].join(sep);
export function item(id){
  if(Object.hasOwn(finds,id))return finds[id];
  if(Object.hasOwn(specimens,id))return specimens[id];
  const [type,idFish]=id.split(sep),species=fish[idFish];
  if(!Object.hasOwn(fish,idFish))return null;
  if(Object.hasOwn(sourceName,type))return {name:species.name,icon:species.icon,source:sourceName[type],note:'焚き火で焼くか、市場でさばけるよ。'+(type==='caught'?'食堂で料理してもらう、魚屋さんと浜券を交換する、水辺で逃がすこともできるよ。':'')};
  if(Object.hasOwn(recipes,type))return {name:species.name+'の'+recipes[type],icon:({grill:'🍢',fillet:'🍣',broth:'🥣',rice:'🍚'})[type],edible:true,note:'もちものから選んで、好きな場所で食べられる。'};
  return null;
}
const int=n=>Number.isSafeInteger(n)&&n>=0;
const blank=()=>({v:1,tickets:2,welcomed:false,rod:false,rodEquipped:false,fieldTool:null,fieldBook:{},items:{},dex:{},picked:{},discovered:{},operations:[]});
function readLedger(serial){
  if(!serial)return blank();
  const data=JSON.parse(serial);
  if(data?.v!==1 || !int(data.tickets) || !data.items || !data.dex || !data.picked || !data.discovered ||
    !Array.isArray(data.operations) || typeof data.rod!=='boolean')throw Error('書き込み前に、浜の記録を読み直してください。');
  // Earlier loans were kept in the bag between fishing sessions.
  data.rodEquipped=data.rod && data.rodEquipped===true;
  data.fieldTool=!data.rodEquipped && Object.hasOwn(fieldTools,data.fieldTool)?data.fieldTool:null;
  data.fieldBook??={};
  if(typeof data.fieldBook!=='object'||Array.isArray(data.fieldBook))throw Error('浜の採集記録を読み直してね。');
  return data;
}
function adjustment(bag,id,n){
  if(!item(id))throw Error('品物を選び直してね。');
  const count=(bag.items[id]||0)+n;
  if(!int(count))throw Error('その品物はもちものにないよ。');
  if(count)bag.items[id]=count;else delete bag.items[id];
}
function spend(bag,n){
  if(bag.tickets<n)throw Error('浜券が足りないよ。魚屋さんとじゃんけん、貝や漂着物のお届けは無料だよ。');
  bag.tickets-=n;
}
export function catchSpecies(env,zone){
  if(env.weather==='rain')return 'suzuki';
  if(env.time==='night')return 'ika';
  if(env.season==='winter'||zone==='reef')return 'mebaru';
  if(zone==='outer' && env.time==='evening')return 'suzuki';
  return 'aji';
}
export function trade(bag,op,now){
  const {kind,id,species,recipe}=op;
  if(['buy','order','catch'].includes(kind) && !Object.hasOwn(fish,species))throw Error('魚を選び直してね。');
  switch(kind){
    case 'import-notes':{
      if(!bag.oldFishImported && !Object.keys(bag.dex).length){
        for(const [species,count] of Object.entries(op.counts||{})){
          if(!Object.hasOwn(fish,species)||!int(count)||!count)continue;
          // Older field notes stored a catch count, but no dates or lengths.
          bag.dex[species]={count,best:0,first:null,place:'魚市場の釣り桟橋',season:null,time:null};
        }
      }
      bag.oldFishImported=true;return '以前の浜の手帳を読み合わせたよ。';
    }
    case 'welcome':bag.welcomed=true;return '浜券は海辺だけで使えるよ。最初の浜券は2枚。';
    case 'rod':
      bag.rod=!!op.borrow;
      if(!bag.rod)bag.rodEquipped=false;
      return bag.rod?'釣り竿を無料で借りたよ。もちものから取り出せるよ。':'釣り竿を返したよ。';
    case 'equip-rod':
      if(!bag.rod||typeof op.equipped!=='boolean')throw Error('まずはしおかぜ釣具店で竿を借りてね。');
      bag.rodEquipped=op.equipped;
      if(op.equipped)bag.fieldTool=null;
      return bag.rodEquipped?'釣り竿を取り出したよ。持ったまま歩けるよ。':'釣り竿をもちものにしまったよ。';
    case 'equip-field':{
      if(op.tool!==null && !Object.hasOwn(fieldTools,op.tool))throw Error('道具を選び直してね。');
      if(op.tool)bag.rodEquipped=false;
      bag.fieldTool=op.tool;
      return op.tool?fieldTools[op.tool].name+'を取り出したよ。':'道具をしまったよ。';
    }
    case 'collect-field':{
      const sp=Object.hasOwn(specimens,id)?specimens[id]:null;
      if(!sp || typeof op.spot!=='string')throw Error('もう一度、近くをさがしてね。');
      const [prefix,siteId,index,...extra]=op.spot.split(':');
      if(prefix!=='field'||siteId!==id||!/^\d{1,9}$/.test(index)||extra.length)throw Error('見つけた場所を確かめてね。');
      if(bag.fieldTool!==(sp.kind==='insect'?'net':'shovel'))throw Error('もちものから道具を持ってみよう。');
      if(bag.picked[op.spot]!==undefined && now-bag.picked[op.spot]<tideInterval)throw Error('ここではもう見つけたよ。ほかの場所も歩いてみよう。');
      const date=new Date(now).toISOString();
      const first=!Object.hasOwn(bag.fieldBook,id);
      adjustment(bag,id,1);
      const entry=bag.fieldBook[id]??={count:0,first:date,place:typeof op.place==='string'&&op.place.length<=40&&op.place?op.place:'海辺'};
      entry.count++;entry.last=date;bag.picked[op.spot]=now;
      const verb=sp.kind==='insect'?'をつかまえた！':'を掘り出した！';
      return sp.name+verb+(first?(sp.kind==='insect'?' むし図鑑':' 化石図鑑')+'に初めて記録したよ。':'');
    }
    case 'buy':spend(bag,fish[species].price);adjustment(bag,rawId('bought',species),1);return fish[species].name+'を1尾、もちものに入れたよ。';
    case 'order':{
      const method=recipe??'grill',course=houseMenu.find(c=>c.species===species&&c.recipe===method);
      if(method!=='grill'&&!course)throw Error('献立から料理を選んでね。');
      spend(bag,course?.price??fish[species].price+1);
      if(!op.eatHere)adjustment(bag,dishId(method,species),1);
      return item(dishId(method,species)).name+(op.eatHere?'を席でいただいたよ。':'を一食、包んでもらったよ。');
    }
    case 'catch':{
      if(!bag.rod)throw Error('港のしおかぜ釣具店で竿を借りてね。無料だよ。');
      if(!Number.isFinite(op.cm)||op.cm<fish[species].cm[0]||op.cm>fish[species].cm[1])throw Error('魚の長さを確認してね。');
      adjustment(bag,rawId('caught',species),1);
      const entry=bag.dex[species]??={count:0,best:0,first:new Date(now).toISOString(),place:Object.values(fishingPlaces).includes(op.place)?op.place:fishingPlaces.pier,
        ...(Object.hasOwn(fishHabitats,op.habitat)?{habitat:op.habitat}:{}),season:op.season,time:op.time,...(typeof op.weather==='string'?{weather:op.weather}:{})};
      const date=new Date(now).toISOString();
      if(op.cm>entry.best)entry.bestDate=date;
      entry.last=date;
      entry.count++;entry.best=Math.max(entry.best,op.cm);
      return fish[species].name+'が釣れた！ '+op.cm+'cm。'+(entry.count===1?'魚図鑑に初めて記録したよ。':'もちものに入れたよ。');
    }
    case 'release':
      if(!Object.hasOwn(fish,species))throw Error('逃がす魚を選んでね。');
      adjustment(bag,rawId('caught',species),-1);
      return fish[species].name+'が海へ泳いでいったよ。魚図鑑の記録は残るよ。';
    case 'bring-catch':
      if(!Object.hasOwn(fish,species)||!['grill','broth','rice'].includes(recipe))throw Error('食堂にたのむ魚と料理を選んでね。');
      adjustment(bag,rawId('caught',species),-1);
      if(!op.eatHere)adjustment(bag,dishId(recipe,species),1);
      return item(dishId(recipe,species)).name+(op.eatHere?'ができたよ。窓辺の席でいただこう。':'を一食、包んでもらったよ。');
    case 'gather':{
      if(!Object.hasOwn(finds,id)||!/^strand-[a-z0-9-]+$/.test(op.spot))throw Error('拾う場所を選び直してね。');
      if(bag.picked[op.spot]!==undefined && now-bag.picked[op.spot]<tideInterval)throw Error('ここはもうきれいになったよ。');
      adjustment(bag,id,1);bag.picked[op.spot]=now;bag.discovered[id]=(bag.discovered[id]||0)+1;
      return finds[id].name+'をひとつ拾ったよ。';
    }
    case 'deliver':{
      const [origin,s]=id.split(sep),reward=Object.hasOwn(finds,id)?1:origin==='caught'&&Object.hasOwn(fish,s)?fish[s].price:0;
      if(!reward)throw Error('魚屋さんに届けるものを選んでね。');
      adjustment(bag,id,-1);bag.tickets+=reward;return item(id).name+'を届けたよ。浜券 ＋'+reward+'枚。';
    }
    case 'cleanup':{
      if(!Array.isArray(op.quantities)||op.quantities.length!==litterIds.length)throw Error('かごの中を確かめてね。');
      let count=0;
      for(let i=0;i<litterIds.length;i++){
        const n=op.quantities[i];
        if(!int(n)||n>(bag.items[litterIds[i]]||0))throw Error('もちものが変わったよ。かごの中を見直してね。');
        count+=n;
      }
      if(!count)throw Error('浜辺で拾ったごみを持ってきてね。');
      litterIds.forEach((id,i)=>{if(op.quantities[i])adjustment(bag,id,-op.quantities[i]);});
      bag.tickets+=count;
      return count+'個を仕分けたよ。浜をきれいにしてくれてありがとう！ 浜券 ＋'+count+'枚。';
    }
    case 'cook':{
      const [origin,s]=id.split(sep);
      if(!Object.hasOwn(sourceName,origin)||!['grill','fillet'].includes(recipe))throw Error('調理する生魚を選んでね。');
      adjustment(bag,id,-1);adjustment(bag,dishId(recipe,s),1);return fish[s].name+'の'+recipes[recipe]+'ができたよ。';
    }
    case 'eat':if(!Object.hasOwn(recipes,id.split(sep)[0]))throw Error('食べたい料理を選んでね。');
      adjustment(bag,id,-1);return 'いただきます！ '+item(id).name+'を食べたよ。';
    case 'rps':{
      if(![0,1,2].includes(op.hand)||![0,1,2].includes(op.opponent))throw Error('手を選び直してね。');
      const hand=['グー','チョキ','パー'][op.opponent];
      if(op.hand===op.opponent)return '魚屋さんは'+hand+'。あいこ！';
      if((op.hand+1)%3===op.opponent){bag.tickets++;return '魚屋さんは'+hand+'。勝ったね！ 浜券 ＋1枚。';}
      return '魚屋さんは'+hand+'。今回は魚屋さんの勝ち。もう一度遊べるよ。';
    }
    default:throw Error('もう一度、選んでね。');
  }
}
export function makePantry(storage,locks,clock=Date.now){
  let cached=blank(),fault=null;
  function refresh(){
    try{if(!storage)throw Error();cached=readLedger(storage.getItem(pantryKey));fault=null;}
    catch{fault='浜の記録を保存できないよ。このブラウザの保存設定を確認してね。';}
    return cached;
  }
  refresh();
  return {get current(){return cached;},get fault(){return fault;},refresh,
    async commit(op,token){
      function write(){
        const before=refresh();
        if(fault)return {ok:false,message:fault};
        if(!token||before.operations.includes(token))return {ok:false,message:'この操作は受け付け済みだよ。'};
        try{
          const next=JSON.parse(JSON.stringify(before)),message=trade(next,op,clock());
          const delta=next.tickets-before.tickets;
          if(delta){
            const label={buy:'魚市場',order:'浜の食堂',rps:'じゃんけん',deliver:'魚屋さんにお届け',cleanup:'浜そうじ'}[op.kind];
            next.purse=[...(Array.isArray(next.purse)?next.purse:[]).slice(-3),{label,delta}];
          }
          next.operations=[...next.operations.slice(-95),token];
          storage.setItem(pantryKey,JSON.stringify(next));cached=next;
          if(op.kind==='collect-field')return {ok:true,message,firstFind:!before.fieldBook[op.id],count:next.fieldBook[op.id].count};
          if(op.kind==='catch'){
            const previous=before.dex[op.species],entry=next.dex[op.species],previousBest=previous?.best||0;
            return {ok:true,message,firstCatch:!previous?.count,newBest:op.cm>previousBest,
              previousBest,best:entry.best,count:entry.count,date:entry.last};
          }
          return {ok:true,message};
        }catch(error){return {ok:false,message:error.name==='QuotaExceededError'?'浜の記録がいっぱい。保存できなかったよ。':error.message};}
      }
      try{return locks?await locks.request(pantryKey,write):write();}
      catch{return {ok:false,message:'浜の記録を開けなかったよ。もう一度試してね。'};}
    }};
}
export function operationId(){return globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
let shared;
export function privatePantry(){
  if(!shared){
    let storage,locks;
    try{storage=globalThis.localStorage;locks=globalThis.navigator?.locks;}catch{/* See makePantry's persistence notice. */}
    shared=makePantry(storage,locks);
  }
  return shared;
}
