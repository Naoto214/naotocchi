import {hitTile,showTileDetail} from './board-inspection.mjs';
import {inspectTile} from './tile-inspection.mjs';
import {animateJourney,journeyVehicle} from './journey-art.mjs';
import {evolutionPresentation,naturalGrowthGauge} from './evolution-v4.mjs';
import {stageFor,stages} from './stage-registry.mjs';
import {guardHomeReturn} from '../../game-home-return.js';
import {OFFICIAL_GUIDE} from './official-guide.mjs';
import {mountOfficialFrame} from './official-host-v4.js';
import {GAME_NAMES} from './tournament-v4.mjs';
import {tileIllustration} from './tile-art-v4.mjs';
import {branchPreview} from './branch-preview.mjs';
import {TILE_SCHEMA} from './tiles-v4.mjs';
import {EVENTS} from './events-v4.mjs';
import {NPCS} from './canonical.mjs';
const npcFor=id=>NPCS.find(n=>n.id===id);
import {terrainSvg,tileSvg} from './presentation-v4.mjs';
import {diceMarkup,itemMarkup,cpuDelay,followerPositions,followerMotion} from './presentation-v4.mjs';
import {bindRevision} from './actions.mjs';
import {assertCurrentSave,readWithBackup} from './storage.mjs';
import {ITEMS,REGION_NAMES,SAVE_KEY as JAPAN_SAVE_KEY,ALBUM_KEY as SHARED_ALBUM_KEY} from './data.mjs';
import {createGame,dispatch,cpuAction,rank,serialize,restore,album} from './engine-v4.mjs';
import {catalog,playerCatalog,importPet,imageFor,voice} from './adapter.mjs';
let stage=stageFor(stages.find(s=>s.id===new URLSearchParams(location.search).get('stage'))?.id);
const savePrefix=new URLSearchParams(location.search).has('trialQA')?'trial-qa-':'';
function saveKey(id){return savePrefix+JAPAN_SAVE_KEY+(id==='meguru-japan'?'':'-'+id);}
let BOARD=stage.board,SAVE_KEY=saveKey(stage.id);
const ALBUM_KEY=savePrefix+SHARED_ALBUM_KEY;
function restoreHere(raw){
 const saved=restore(raw);
 if(saved.stageId!==stage.id)throw Error('同じステージを選んで読み込んでください。');
 return saved;
}

const master=window.NAOTOCCHI_CHARACTER_WORLD_MASTER_V1,characters=[...catalog(master),...NPCS.filter(c=>c.kind==='special')],playable=playerCatalog(master),root=document.querySelector('#app');
const audioSettings={stage:'alive',lifetime:{soundSfx:true,soundBgm:false,quickVoice:'tts'}};
const officialAudio=window.installNaotocchiAudio?.({nativeSetTimeout:setTimeout,getState:()=>audioSettings,STAGE:{DEAD:'dead',FAREWELL:'farewell'},el:{},isGameActive:()=>true,getActiveMinigame:()=>null,isDateOpen:()=>false});
const colors=['#e19762','#74a88a','#8c9fc7','#bd88a9'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='../../';const asset=(c,stage=1,emotion='normal')=>{const original=imageFor(c,stage);return base+(window.NaotocchiResidentExpression?.resolve({kind:c.kind,id:c.id,asset:original},emotion)?.asset||original);};
const pet=(c,n=1,cls='',emotion='normal')=>`<img class="portrait ${cls}" src="${esc(asset(c,n,emotion))}" alt="${esc(c.label)} 第${n}段階">`;
let state=null,screen='title',humans=1,seatCount=4,rounds=15,difficulty='normal',seats=['dog','cat','penguin','frog'].map(id=>characters.find(c=>c.id===id)),selectedSeat=0,query='',group='all',page=0,imported=null,showInventory=false,showShop=false,showPlayers=false,lastSaved=null,saveError='',cpuTimer=null,miniTimer=null,miniStart=0,signalAt=0,miniStamp=0,transition=null,albumView=null;
let officialStarted=false,officialSkipQueued=false;
let officialHost=null,officialMount=0,officialLaunch=null,officialIdentity=null;
let animatedMove='', diceWait=false, journeyBusy=false, cpuSpeed='normal',playbackEpoch=0,actionNotice='',actionItem='',paused=false;
let camera={x:0,y:0,scale:.85},follow=false,overview=true,initialOverview=true,drag=null,pointers=new Map(),pinch=null;
const on=(id,event,fn)=>{const el=document.getElementById(id);if(el)el.addEventListener(event,bindRevision(()=>state,(_,e)=>{if(!el.disabled)fn(e);}));};
const button=(id,text,cls='')=>`<button id="${id}" class="${cls}">${text}</button>`;
function toast(text){document.querySelector('#notice').textContent=text;setTimeout(()=>document.querySelector('#notice').textContent='',3500);}
guardHomeReturn(() => screen === 'game' &&
  (saveError.startsWith('保存できません') || localStorage.getItem(SAVE_KEY) !== lastSaved));
function loadSaved(){const found=readWithBackup(localStorage,SAVE_KEY,restoreHere);if(found.recovered)saveError='前回の保存から復元しました。対戦コードも保管してください。';return found.value;}
function persist(){try{const raw=serialize(state),existing=localStorage.getItem(SAVE_KEY);if(lastSaved!==null&&existing!==lastSaved)throw Error('別のタブで対戦が更新されています。このタブを再読み込みしてください。');if(existing){try{restore(existing);localStorage.setItem(SAVE_KEY+'-backup',existing);}catch{}}localStorage.setItem(SAVE_KEY,raw);lastSaved=raw;saveError='';if(state.phase==='done'){let a=[];try{a=JSON.parse(localStorage.getItem(ALBUM_KEY)||'[]');}catch{}if(!a.some(x=>x.id===state.id)){a.unshift(album(state));localStorage.setItem(ALBUM_KEY,JSON.stringify(a.slice(0,20)));}}}catch(e){saveError=`保存できませんでした：${e.message}。対戦コードを書き出して保管してください。`;}}
function go(command,animated=false){if(!command||document.hidden||paused||screen!=='game'||(command.revision!==undefined&&command.revision!==state.revision))return;if(command.type==='skip-cpu'&&state.phase==='official'){if(officialStarted)officialHost?.speed(60);else officialSkipQueued=true;return;}if(command.type==='skip-cpu'){cancelPlayback();transition=null;diceWait=false;}if(paused||transition||journeyBusy)return;if(command.type==='roll')command={type:'dice-start',now:Date.now()};if(command.type==='dice-stop')command={...command,now:Date.now()};if(!animated&&command.type==='branch'&&state.pending?.staged){animateStep(command.to,{type:'branch',to:command.to});return;}try{assertCurrentSave(localStorage,SAVE_KEY,lastSaved);const before=state;state=dispatch(state,{revision:state.revision,...command});if(command.type==='dice-start'){diceWait=false;follow=true;overview=false;camera.scale=.75;}if(before.pending?.staged&&state.lastMove&&state.lastMove!==before.lastMove&&state.phase!=='branch'&&state.phase!=='moving')animatedMove=state.round+':'+state.lastMove.player+':'+state.lastMove.path.join(',');const p=before.players[before.active],after=state.players[p.id];transition=evolutionPresentation(before,state,command);actionItem=['buy','item'].includes(command.type)?command.id:'';actionNotice=command.type==='buy'||command.type==='item'?`${p.id+1}P ${ITEMS[command.id].name}を${command.type==='buy'?'買いました':'使いました'}。${deltaLabel({sodachi:after.sodachi-p.sodachi,money:after.money-p.money})}`:'';persist();render();}catch(e){console.error('Board command failed',{type:command.type,phase:state.phase,revision:state.revision},e);toast(e.code==='UNKNOWN_BOARD_ACTION'?'画面のボタンから、もう一度操作してください。':e.message);}}
function animateStep(to,command){
 if(journeyBusy||!state||screen!=='game')return;
 journeyBusy=true;const epoch=playbackEpoch,revision=state.revision,p=state.players[state.active],from=BOARD[p.pos],next=BOARD[to],pawn=document.querySelector('#pawn-'+p.id);
 root.querySelectorAll('button:not(#cpu-skip)').forEach(b=>b.disabled=true);
 const transfer=stage.transfers?.[from.id+'-'+to];
 const duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?60:transfer&&p.human?1500:p.human && stage.journey?Math.min(1800,Math.max(480,stage.route(from.id,to).length*18)):p.human?350:cpuSpeed==='normal'?520:180;
 if(stage.transport){
  const ride=stage.transport(from.id,to);
  document.querySelector('.map-location').textContent=ride.label+' · '+(transfer||next.label+'へ');
  const shadow=pawn?.querySelector('ellipse');
  if(shadow && stage.journey){
   animateJourney(pawn,stage.journey(from.id,to),shadow.cx.baseVal.value,shadow.cy.baseVal.value,duration);
  }else if(shadow)pawn.insertAdjacentHTML('beforeend',journeyVehicle(ride.mode,shadow.cx.baseVal.value,shadow.cy.baseVal.value));
 }

 document.querySelector('#tile-'+to)?.classList.add('next-step');
 if(follow&&stage.route){
  const box=document.querySelector('#board-wrap');
  const frames=stage.route(from.id,to).map(point=>({transform:`translate(${box.clientWidth/2-point.x*camera.scale}px,${focusHeight(box)-point.y*camera.scale}px) scale(${camera.scale})`}));
  document.querySelector('#board-svg')?.animate(frames,{duration,easing:'linear',fill:'forwards'});
 }else if(follow){const b=document.querySelector('#board-wrap');camera.x=b.clientWidth/2-next.x*camera.scale;camera.y=b.clientHeight/2-next.y*camera.scale+10;moveCamera(true);}
 pawn?.animate?.(stage.route?stage.route(from.id,to).map(point=>({transform:`translate(${point.x-from.x}px,${point.y-from.y}px)`})):[{transform:'translate(0px,0px)'},{transform:`translate(${(next.x-from.x)/2}px,${(next.y-from.y)/2-12}px)`},{transform:`translate(${next.x-from.x}px,${next.y-from.y}px)`}],{duration,easing:stage.route?'linear':'ease-in-out',fill:'forwards'});
 for(const f of followerMotion(p,BOARD,to,stage.route))document.querySelector(`#follower-${p.id}-${f.slot}`)?.animate?.(f.frames,{duration,easing:'linear',fill:'forwards'});
 cpuTimer=setTimeout(()=>{journeyBusy=false;if(epoch===playbackEpoch&&state?.revision===revision&&screen==='game')go(command,true);},duration);
}
function runCpu(){
 if(state?.phase==='official')return;if(!state||screen!=='game'||state.phase==='done'||transition||document.hidden||paused||saveError)return;
 if(state.phase==='dice'){const rolling=state.pending.presentation==='rolling';const human=state.players[state.active].human;const delay=rolling?(human?Math.max(1,state.pending.deadline-Date.now()):cpuSpeed==='normal'?1800:600):Math.min(1100,Math.max(1,state.pending.deadline-Date.now()));cpuTimer=setTimeout(bindRevision(()=>state,()=>go({type:rolling?'dice-stop':'dice-settle'})),delay);return;}
 if(diceWait){cpuTimer=setTimeout(()=>{diceWait=false;render();},diceDelay());return;}
 if(state.phase==='moving'){cpuTimer=setTimeout(()=>animateStep(BOARD[state.players[state.active].pos].next[0],{type:'step'}),80);return;}
 const automatic=state.phase==='official-result'||!state.players[state.active].human;
 if(automatic&&cpuAction(state))cpuTimer=setTimeout(bindRevision(()=>state,()=>go(cpuAction(state))),cpuDelay(state.phase,cpuSpeed,state.pending?.text||(state.phase==='event'?(stage.events||EVENTS).find(e=>e.id===state.pending.eventId)?.text||'':state.phase==='v4-choice'?'3候補から選びます':'')));
}
// Keep the same vector ground between turns, including when the match briefly opens
// a modal or minigame. Only markers, pawns and state-dependent overlays are rebuilt.
let cachedGround=null, groundStage=null;
function mountScenery(){
 const slot=document.getElementById('board-scenery');
 if(!slot)return;
 if(!cachedGround || groundStage!==stage){
  slot.innerHTML=stage.landscape?stage.landscape():terrainSvg();
  cachedGround=slot;
  groundStage=stage;
 }else if(slot!==cachedGround){
  slot.replaceWith(cachedGround);
 }
}
function shell(content){root.innerHTML=`<div class="shell">${content}</div>`;mountScenery();root.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{if(img.dataset.fallback)return;img.dataset.fallback='1';img.src=img.src.replace(/\/expressions\/([^/]+)\/(0[1-8])-[^/]+\.png$/,'/$1/$2.png');}));}
function isDebug(){return new URLSearchParams(location.search).get('debug')==='1';}

function followersMarkup(){return [...state.players].sort((a,b)=>(a.id===state.active)-(b.id===state.active)).map(p=>followerPositions(p,BOARD,stage.route).map(f=>{const c=npcFor(f.id),off=partyOffset(p);return `<g id="follower-${p.id}-${f.slot}" class="follower ${p.id===state.active?'active-party':''}" aria-label="${p.id+1}Pの${f.slot==='partner'?(p.married?'配偶者':'恋人'):'仲間'} ${esc(c.label)}"><ellipse cx="${f.x+off}" cy="${f.y-5}" rx="11" ry="4" fill="${colors[p.id]}"/><image href="${asset(c,1)}" x="${f.x-17+off}" y="${f.y-39}" width="34" height="34"/>${f.marker?`<text x="${f.x+13+off}" y="${f.y-34}" font-size="13" fill="#af597e" stroke="white" stroke-width=".5">${f.marker}</text>`:''}</g>`;}).join('')).join('');}
function partyOffset(p){const same=state.players.filter(q=>q.pos===p.pos);return (same.findIndex(q=>q.id===p.id)-(same.length-1)/2)*25;}
function relationshipList(p){return `<div class="relationships">${p.friends.map(id=>`<div class="relation-row">${pet(npcFor(id),1,'tiny')}<span>${esc(npcFor(id).label)}<small>仲間 · 同行中</small></span></div>`).join('')}${p.partner?`<div class="relation-row">${pet(npcFor(p.partner),1,'tiny')}<span>${esc(npcFor(p.partner).label)}<small>${p.married?'💍 結婚 · そだち−5を何度でも防御':`♥ 恋人 · 防御 あと${p.partnerShield}回`}</small></span></div>`:''}<small>仲間 ${p.friends.length}/3 · 振り直し あと${p.rerolls}回</small></div>`;}
function stageUrl(id){
 const params=new URLSearchParams(location.search);
 params.set('stage',id);
 return '?'+params.toString();
}
function regionSelection(saved){
 const regions=stages.filter(region=>region.countryId===stage.id&&!region.archived);
 const pins=regions.map(region=>`<a class="region-pin" style="left:${region.mapPin[0]}%;top:${region.mapPin[1]}%" href="${stageUrl(region.id)}">${esc(region.name)}</a>`).join('');
 const cards=regions.map(region=>`<a class="region-card" href="${stageUrl(region.id)}"><img src="${esc(region.thumbnail)}" alt=""><span><strong>${esc(region.name)}</strong><small>${esc(region.intro)}</small></span></a>`).join('');
 shell(`<div class="hero"><span class="tag">スイス編</span><h1>地方をえらぶ</h1>
 <div class="region-map"><img src="./swiss/relief.webp" alt="スイス全土の地形図"><span class="region-city" style="left:56%;top:23%">チューリッヒ</span><span class="region-city" style="left:33%;top:43%">ベルン</span><span class="region-city" style="left:6%;top:80%">ジュネーブ</span><span class="region-city" style="left:65%;top:89%">ルガーノ</span>${pins}</div>
 <p class="caption">地図 © swisstopo</p></div>
 ${cards}
 <div class="toolbar"><a href="${stageUrl('meguru-japan')}">日本編へ</a>${button('past','人生アルバム')}${button('code','対戦コードを読み込む')}${saved?button('resume','旧スイス全国編のつづきから'):''}</div>`);
 on('past','click',pastAlbums);on('code','click',()=>codeModal(true));if(saved)on('resume','click',()=>resumeSave(saved));
}
function resumeSave(saved){
 if(saved.rulesVersion!==4){location.href='legacy.html';return;}
 state=saved;lastSaved=localStorage.getItem(SAVE_KEY);screen='game';resetPresentation();render();
}
function title(){const saved=loadSaved();if(stage.archived){regionSelection(saved);return;}shell(`<div class="hero"><div class="eyebrow">NAOKORO · FIRST START · VERSION 6</div><span class="tag">${stage.title}</span><h1 style="margin-top:16px">なおころ。</h1><p>おおきくなって。ちいさくなって。<br>あの日とは、ちがう道へ。</p><nav aria-label="ステージ選択" class="stage-list"><a href="${stageUrl('meguru-japan')}" aria-current="${stage.id==='meguru-japan'}"><img src="./japan-thumbnail.webp" alt=""><strong>日本編</strong><small>里山から町を抜けて海へ</small></a><a href="${stageUrl('swiss')}" aria-current="${stage.id==='jungfrau'}"><img src="./swiss/thumbnail.webp" alt=""><strong>スイス編</strong><small>全国地図から地方をえらぶ</small></a></nav><div class="island"><span class="tree">🌳</span><div class="hero-clock">◷</div><img class="hero-pet" style="left:19%;bottom:24px" src="${asset(characters[0],2)}" alt="小さななおとっち"><img class="hero-pet" style="left:43%;bottom:38px;width:125px;height:125px" src="${asset(characters[1],6)}" alt="成長したなおとっち"><img class="hero-pet" style="right:5%;bottom:12px;width:85px;height:85px" src="${asset(characters[4],1)}" alt="第1段階のなおとっち"></div></div><div class="card stack"><div class="formgrid"><label>対戦人数<select id="seat-count">${[2,3,4].map(n=>`<option value="${n}" ${seatCount===n?'selected':''}>${n}人対戦</option>`).join('')}</select></label><label>いっしょに遊ぶ人<select id="humans">${Array.from({length:seatCount},(_,i)=>i+1).map(n=>`<option value="${n}" ${humans===n?'selected':''}>${n}人 ＋ CPU ${seatCount-n}人</option>`).join('')}</select></label><label>ラウンド数<select id="rounds">${[10,15,20].map(n=>`<option ${rounds===n?'selected':''} value="${n}">${n}ラウンド${n===15?'・標準':''}</option>`).join('')}</select></label></div><label>CPUの強さ<select id="difficulty"><option value="easy" ${difficulty==='easy'?'selected':''}>初級・のんびり</option><option value="normal" ${difficulty==='normal'?'selected':''}>中級・考えて選ぶ</option></select></label>${button('new','キャラクターをえらぶ','primary full')}${saved?button('resume',`つづきから · ${saved.round} / ${saved.rounds}ラウンド`,'full'):''}<small>1ターン＝ひとり1回の行動。全員が動くと1ラウンド。<br>そだちが高い人の勝ち。同じなら、お金でくらべます。</small></div><div class="toolbar">${button('past','人生アルバム')}${button('code','対戦コードを読み込む')}<a href="legacy.html">旧バージョン（V2・V3）の対戦を続ける</a></div><details class="card details"><summary>はじめての遊び方</summary><p>出発前にアイテムを1個使えます。サイコロを振り、分かれ道では好きな道へ。止まった場所で、あなただけの出来事を選びましょう。</p><p>クイック・ゲームのマスに止まったら、全員で正式ミニゲーム。同じ端末を順番に渡して遊びます。</p><p>出発時のもちものは空です。旅の途中でアイテムを集められます。</p><p>途中経過はこのブラウザに自動保存します。本編には影響しません。</p></details><p class="footer">${BOARD.length}のマス、${(stage.events||EVENTS).length}のできごと。<br>毎回、まだ知らない人生へ。</p>`);
 on('seat-count','change',e=>{seatCount=+e.target.value;humans=Math.min(humans,seatCount);selectedSeat=Math.min(selectedSeat,seatCount-1);render();});on('humans','change',e=>humans=+e.target.value);on('rounds','change',e=>rounds=+e.target.value);on('difficulty','change',e=>difficulty=e.target.value);on('new','click',()=>{screen='select';render();});if(saved)on('resume','click',()=>resumeSave(saved));on('past','click',pastAlbums);on('code','click',()=>codeModal(true));}
function selection(){const list=[...(imported?[imported]:[]),...playable].filter(c=>(group==='all'||c.group===group||group==='main'&&c.source==='main')&&c.label.includes(query));const start=page*12,shown=list.slice(start,start+12);shell(`<div class="row between"><div class="eyebrow">CHOOSE YOUR LIFE</div>${button('back','もどる','small')}</div><h2 class="screen-title">だれの人生にする？</h2><div class="stack">${seats.slice(0,seatCount).map((c,i)=>`<button class="seat row ${selectedSeat===i?'selected':''}" data-seat="${i}">${pet(c,1)}<span class="grow"><span class="bookmark">${i+1}P · ${i<humans?'あなた':'CPU '+(difficulty==='easy'?'初級':'中級')}</span><br><span class="char-name">${esc(c.label)}</span></span><span style="color:${colors[i]}">●</span></button>`).join('')}</div><details class="card details"><summary>本編で育てた子を読み込む</summary><p class="muted">本編の「つうしん」で作ったあいてコード、またはバックアップのセーブコードを貼り付けてください。外見と性格だけを読み込みます。</p><textarea id="pet-code" aria-label="本編キャラクターのコード" placeholder="NAOTOCCHI2:… / NTS1.…"></textarea>${button('import-pet','この子を読み込む','full')}<div id="import-error"></div></details><div class="formgrid details"><input id="search" aria-label="キャラクター検索" placeholder="なまえで検索" value="${esc(query)}"><select id="group" aria-label="キャラクターの種類">${[['all','みんな'],['normal','通常の育成キャラ'],['rare','レア育成キャラ'],['secret','シークレット'],['main','本編の子']].map(([k,v])=>`<option value="${k}" ${group===k?'selected':''}>${v}</option>`).join('')}</select></div><p class="caption">${selectedSeat+1}Pのキャラクターをえらんでね · ${list.length}人</p><div class="grid">${shown.map((c,i)=>`<button class="char ${c.id===seats[selectedSeat].id?'active':''}" data-char="${i}">${pet(c,1)}${esc(c.label)}<br><small>${c.kind==='form'?'8段階のすがた':'共通の成長演出'}</small></button>`).join('')}</div><div class="btns details">${button('prev','前へ')}${button('next','次へ')}</div><p class="caption">全員 第1段階・そだち20・お金20から。<br>性格やレア度による強さの差はありません。</p><details class="card details"><summary>この子の8段階のすがた</summary><div class="stage-preview">${seats[selectedSeat].stages.map((name,i)=>`<figure>${pet(seats[selectedSeat],i+1,'tiny')}<figcaption>${i+1} · ${esc(name)}</figcaption></figure>`).join('')}</div></details>${button('start',`この${seatCount}人で、出発！`,'primary full')}<p class="footer">進行中の対戦がある場合、新しい対戦に入れ替わります。</p>`);
 on('back','click',()=>{screen='title';render();});root.querySelectorAll('[data-seat]').forEach(b=>b.onclick=()=>{selectedSeat=+b.dataset.seat;render();});root.querySelectorAll('[data-char]').forEach(b=>b.onclick=()=>{seats[selectedSeat]=shown[+b.dataset.char];render();});on('search','change',e=>{query=e.target.value;page=0;render();});on('group','change',e=>{group=e.target.value;page=0;render();});on('prev','click',()=>{page=Math.max(0,page-1);render();});on('next','click',()=>{page=Math.min(Math.max(0,Math.ceil(list.length/12)-1),page+1);render();});on('import-pet','click',()=>{try{imported=importPet(document.querySelector('#pet-code').value,master);seats[selectedSeat]=imported;render();toast('本編の子を読み込みました。対戦能力はみんなと同じです。');}catch(e){document.querySelector('#import-error').textContent=e.message;}});on('start','click',()=>{const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;state=createGame({stageId:stage.id,seed,rounds,players:seats.slice(0,seatCount).map((character,i)=>({character,human:i<humans,difficulty}))});lastSaved=localStorage.getItem(SAVE_KEY);screen='game';resetPresentation();persist();render();});}
const tileFill=Object.fromEntries(Object.entries(TILE_SCHEMA).map(([k,v])=>[k,v.fill]));
function locationPanorama(id){
 const view=stage.panoramas?.[id];
 return view?`<figure class="travel-panorama"><img src="${esc(view.src)}" alt=""><figcaption>${esc(view.label)}</figcaption></figure>`:'';
}
function focusHeight(box){
 const panorama=box.querySelector('.travel-panorama');
 return box.clientHeight/2+(panorama&&follow?box.clientHeight*.17:0)+10;
}
function board(){const p=state.players[state.active],path=state.pending?.staged?state.pending.path:[],forks=state.phase==='branch'?BOARD[p.pos].next:[];return `<p class="map-location">${BOARD[p.pos].label}${isDebug()?` · ${p.pos+1}番マス`:''}</p><div class="board-wrap${stage.route?' swiss-board':''}" id="board-wrap" style="--board-aspect:${stage.width} / ${stage.height}" aria-label="${BOARD.length}マスの人生すごろく盤面。全体・現在地ボタンで切替。ドラッグとピンチで移動"><svg class="board-svg" id="board-svg" style="width:${stage.width}px;height:${stage.height}px" viewBox="0 0 ${stage.width} ${stage.height}" xmlns="http://www.w3.org/2000/svg"><g id="board-scenery"></g>${path.length>1?`<path class="trail-mark" d="${(stage.route?path.slice(1).flatMap((id,i)=>stage.route(path[i],id)):path.map(id=>BOARD[id])).map((point,i)=>`${i?'L':'M'}${point.x} ${point.y}`).join(' ')}"/>`:''}${BOARD.map(n=>tileSvg(n,tileFill[n.type],undefined,{active:n.id===p.pos,visited:path.includes(n.id),fork:forks.includes(n.id),debug:isDebug(),style:stage.tileStyle})).join('')}${followersMarkup()}${[...state.players].sort((a,b)=>(a.id===state.active)-(b.id===state.active)).map(q=>{const i=q.id,n=BOARD[q.pos],same=state.players.filter(r=>r.pos===q.pos),j=same.findIndex(r=>r.id===i),off=(j-(same.length-1)/2)*25,groundY=n.y+(stage.tileStyle==='waystone'?12:0),py=Math.max(70,groundY);return `<g id="pawn-${i}"><ellipse cx="${n.x+off}" cy="${groundY-14}" rx="16" ry="6" fill="${colors[i]}"/><image href="${asset(q.character,q.stage)}" x="${n.x-27+off}" y="${py-67}" width="54" height="56"/><circle cx="${n.x+off+21}" cy="${py-52}" r="10" fill="${colors[i]}" stroke="white" stroke-width="2"/><text x="${n.x+off+21}" y="${py-48}" fill="white" text-anchor="middle" font-size="11">${i+1}</text></g>`;}).join('')}</svg>${locationPanorama(p.pos)}<div class="board-controls">${button('zoomout','−')}${button('zoomin','＋')}${button('follow','現在地')}${button('overview','全体')}</div></div><div id="board-inspection" class="tile-inspection" role="status" aria-live="polite" hidden></div>${stage.archived?'<small>地図 © swisstopo · 赤線は乗換を含む旅程の略図</small>':''}<details class="legend-details"><summary>マスの見かた</summary><p class="caption">マスをタップすると、その場所で止まったときの効果を確認できます。お店は停止時のみ利用できます。</p><div class="legend">${Object.entries(TILE_SCHEMA).map(([type,t])=>`<span>${tileIllustration(type)} ${esc(t.label)}：${esc(t.description)}</span>`).join('')}</div></details>`;}
function moveCamera(smooth=false){const svg=document.querySelector('#board-svg');if(svg){svg.parentElement.dataset.follow=String(follow&&!overview);const summary=svg.querySelector('.swiss-overview');if(summary)summary.style.display=camera.scale<.24?'':'none';if(stage.route)svg.parentElement.dataset.overview=String(overview);svg.style.transition=smooth?'transform 350ms ease-in-out':'none';svg.style.transform=`translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`;}}
function center(){const box=document.querySelector('#board-wrap');if(!box)return;const n=BOARD[state.players[state.active].pos];camera.x=box.clientWidth/2-n.x*camera.scale;camera.y=focusHeight(box)-n.y*camera.scale;moveCamera();}
function zoom(factor){const b=document.querySelector('#board-wrap'),old=camera.scale;camera.scale=Math.max(stage.route ? .05 : .3,Math.min(1.8,old*factor));camera.x=b.clientWidth/2-(b.clientWidth/2-camera.x)*camera.scale/old;camera.y=b.clientHeight/2-(b.clientHeight/2-camera.y)*camera.scale/old;moveCamera();}
function fitOverview(b){overview=true;if(stage.route)b.dataset.overview='true';camera.scale=Math.min((b.clientWidth-16)/stage.width,(b.clientHeight-50)/stage.height);camera.x=(b.clientWidth-stage.width*camera.scale)/2;camera.y=6;moveCamera();}
function refreshCamera(){const b=document.querySelector('#board-wrap');if(!b)return;if(overview)fitOverview(b);else if(follow)center();else moveCamera();}
window.addEventListener('resize',refreshCamera);
function bindBoard(){
 const b=document.querySelector('#board-wrap');
 if(!b)return;
 pointers.clear();drag=null;pinch=null;
 if(initialOverview){
  initialOverview=false;follow=stage.startView==='local';overview=!follow;
  if(follow)camera.scale=.75;
 }
 refreshCamera();
 on('zoomin','click',()=>{overview=false;follow=false;zoom(1.25);});
 on('zoomout','click',()=>{overview=false;follow=false;zoom(.8);});
 on('follow','click',()=>{overview=false;follow=true;camera.scale=.75;center();});
 on('overview','click',()=>{follow=false;fitOverview(b);});
 const inspect=id=>{
  if(BOARD[id])showTileDetail(document.getElementById('board-inspection'),inspectTile(BOARD[id],state));
 };
 let tap=null;
 b.onpointerdown=e=>{
  if(e.target.closest('button') || e.button!==0)return;
  b.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  drag={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y};
  if(pointers.size===1){
   tap={id:hitTile(e,document.getElementById('board-svg'),BOARD),x:e.clientX,y:e.clientY};
  }else{
   tap=null;
   const [a,c]=pointers.values();
   pinch={distance:Math.max(1,Math.hypot(a.x-c.x,a.y-c.y)),scale:camera.scale};
  }
 };
 b.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(tap && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=7)return;
  tap=null;follow=false;overview=false;
  if(pointers.size===2&&pinch){
   const [a,c]=pointers.values();
   zoom(pinch.scale*Math.hypot(a.x-c.x,a.y-c.y)/pinch.distance/camera.scale);
  }else if(drag){
   camera.x=drag.cx+e.clientX-drag.x;camera.y=drag.cy+e.clientY-drag.y;moveCamera();
  }
 };
 const finish=(e,cancelled)=>{
  if(!pointers.delete(e.pointerId))return;
  if(!cancelled&&tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=7&&tap.id!==null)inspect(tap.id);
  tap=null;pinch=null;
  const remaining=pointers.values().next().value;
  drag=remaining?{...remaining,cx:camera.x,cy:camera.y}:null;
 };
 b.onpointerup=e=>finish(e,false);
 b.onpointercancel=e=>finish(e,true);
 b.onkeydown=e=>{
  const tile=e.target.closest('[data-node]');
  if(tile && (e.key==='Enter'||e.key===' ')){e.preventDefault();inspect(Number(tile.dataset.node));}
 };
 b.onclick=e=>{
  const tile=e.target.closest('[data-node]');
  if(tile && e.detail===0)inspect(Number(tile.dataset.node));
 };
}
function cpuIntent(){const c=cpuAction(state)||{};return `<p class="cpu-intent">${c.id?itemMarkup(c.id):''}${c.type==='buy'?`${ITEMS[c.id].name}を買います`:c.type==='item'?`${ITEMS[c.id].name}を使います`:'サイコロをふります'}</p>`;}
function stats(p){return `<div class="stats"><span>そだち <b>${p.sodachi}</b></span><span>お金 <b>${p.money}</b></span><span>第${p.stage}段階</span></div>`;}
function diceDuration(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:state.players[state.active].human||cpuSpeed==='normal'?1050:450;}
function diceDelay(){return diceDuration()+120;}
function controls(){const p=state.players[state.active],m=state.pending,human=p.human;
 if(state.phase==='reroll')return `<div class="speech"><h2>この出目で進む？</h2><div class="dice-tray">${m.dice.map(diceMarkup).join('')}</div><p>仲間の振り直し あと${p.rerolls}回</p>${button('accept-dice','この出目で進む','primary full')}${button('reroll','もう一度ふる（1回使う）','full')}</div>`;
 if(state.phase==='v4-choice'){const transform=m.type==='transform';return `<div class="speech"><h2>${tileIllustration(m.type)} ${transform?'次は、どんな自分へ？':m.type==='friend'?'いっしょに歩く仲間':'ときめく出会い'}</h2><p>${transform?'今の段階のまま、新しい姿へ。': '3人の中から、ひとり選んでね。'}</p><div class="v4-candidates">${m.candidates.map((id,i)=>{const c=transform?playable.find(c=>c.id===id):npcFor(id);return `<button data-select="${i}" class="choice">${pet(c,transform?p.stage:1)}<span>${esc(c.label)}</span></button>`;}).join('')}</div></div>`;}
 if(state.phase==='shop')return `<div class="speech"><h2>${tileIllustration('shop')} いらっしゃい、旅の商店へ。</h2><p>止まったときだけ、ひとつお買い物できます。</p><div class="inventory">${Object.entries(ITEMS).map(([id,v])=>`<button data-buy="${id}" ${p.items.length>=3||p.money<v.price?'disabled':''}>${itemMarkup(id)}<strong class="item-name">${esc(v.name)}</strong><span class="item-price">お金 ${v.price}</span><small>${esc(v.desc)}</small></button>`).join('')}</div>${button('leave-shop','買わずに進む','full')}</div>`;
 if(state.phase==='official')return officialUI();
 if(state.phase==='official-result')return `<div class="speech"><h2>${tileIllustration(m.pool==='quick'?'quick':'game')} ${esc(GAME_NAMES[m.gameId])}の結果</h2>${m.results.map(r=>`<div class="row"><strong>${r.rank}位</strong>${pet(state.players[r.id].character,state.players[r.id].stage,'tiny')}<span>${r.id+1}P · ${r.score}点<br>${m.pool==='quick'?'お金':'そだち'}＋${r.reward}</span></div>`).join('')}${button('continue','旅の続きへ','primary full')}</div>`;
if(state.phase==='dice'){const rolling=m.presentation==='rolling';return `<div class="dice-show ${rolling?'waiting':'settling'}" aria-live="polite"><span>${rolling?(human?'タップでとめる':'CPUがサイコロをふっています'):'出目が決まりました'}</span><div class="dice-tray" style="--dice-duration:${diceDuration()}ms">${m.dice.map(diceMarkup).join('')}</div>${rolling?(human?button('dice-stop','タップでとめる','primary full'):''): `<strong>${m.dice.join(' ＋ ')}</strong>`}</div>`;}if(diceWait){return `<div class="dice-show" aria-live="polite"><span>サイコロ</span><div class="dice-tray" style="--dice-duration:${diceDuration()}ms">${m.dice.map(diceMarkup).join('')}</div><strong>${m.dice.join(' ＋ ')}</strong></div>`;}if(state.phase==='moving')return `<div class="speech journey-status">サイコロ ${m.dice.join('＋')} · あと ${m.remaining}マス</div>`;if(state.phase==='turn')return `${!human?cpuIntent():''}${button('roll',`<span class="dice">⚄</span>${human?'サイコロをふる':'CPUが考えています…'}`,'primary roll')}<p class="caption">${p.dieMode==='double'?'2個で進む':p.dieMode==='slow'?'1〜3マスで進む':'1〜6マスで進む'}${p.youth?' · 若返りの発見 あと'+p.youth+'回':''}</p>`;
 if(state.phase==='branch')return branchPreview(stage,p.pos,m);
 if(state.phase==='event'){const e=(stage.events||EVENTS).find(e=>e.id===m.eventId),npc=characters.find(c=>c.id===e.npc);return `<div class="speech"><div class="eyebrow">${e.category==='fate'?'TIME & DESTINY':'LIFE EVENT'}</div><h2>${tileIllustration('event')} ${esc(e.title)}</h2>${npc?`<div class="row">${pet(npc,1)}<span class="char-name">${esc(npc.label)}</span></div>`:''}<p>${esc(e.text)}</p><p class="muted">${esc(voice(p.character))}</p>${e.choices.map((c,i)=>`<button class="choice" data-choice="${i}">${esc(c.label)}</button>`).join('')}</div>`;}
 if(state.phase==='result')return `<div class="speech"><h2>${tileIllustration(BOARD[p.pos].type)} ${esc(m.title)}</h2>${m.protectedBy===p.partner&&p.partner?pet(npcFor(p.partner),1):pet(p.character,p.stage,'',m.delta?.sodachi<0?'strained':'positive')}<p>${esc(m.text)}</p><p class="delta">${deltaLabel(m.delta)}</p>${button('continue',human?'この一日をしまう':'CPUの一日を記録しています…','primary full')}</div>`;
 return ''; }

function deltaLabel(d){if(!d)return '';return `そだち ${d.sodachi>=0?'+':''}${d.sodachi}　お金 ${d.money>=0?'+':''}${d.money}`;}
function skippedActions(){
 const summary=state.cpuPresentation;
 if(!summary?.skipped||!summary.text)return '';
 const seat=Number.isInteger(summary.player)?summary.player+1:state.active+1;
 return `<details class="card"><summary>${seat}P · スキップした行動の記録</summary><p>${esc(summary.text)}</p></details>`;
}
function game(){if(state.phase==='done'){results(album(state));if(transition)evolutionModal();return;}const p=state.players[state.phase==='official'?state.pending.seat:state.active];shell(`${state.rulesVersion===2?'<p class="card caption">VERSION 2の続きです。選んだキャラクター・報酬ルール・ミニゲームを保護して再開しています。VERSION 3の関係性と新ミニゲームは、新しい対戦で遊べます。</p>':''}<header class="game-head row between"><h1>なおころ。</h1><span class="tag">${state.round} / ${state.rounds}ラウンド</span></header><div class="card player-card row">${pet(p.character,p.stage)}<div class="grow"><small><span class="player-dot" style="background:${colors[p.id]}"></span> ${p.id+1}P · ${p.human?'あなたの番':'CPUの番'}</small><div class="char-name">${esc(p.character.label)}</div>${stats(p)}<div class="stage-label">${esc(p.character.stages?.[p.stage-1]||'同じ姿で、違う人生')}</div>${naturalGrowthGauge(p,state.rounds)}</div></div>${!state.phase.startsWith('official')?board():''}${state.lastMove?.player===state.active&&['result','event','redo'].includes(state.phase)?`<p class="caption">サイコロ ${state.lastMove.dice.join('＋')} · ${state.lastMove.path.length-1}マス進んだよ</p>`:''}${!p.human?`<div class="cpu-banner row between"><span>${p.id+1}P ${esc(p.character.label)}の番</span>${button('cpu-skip','このCPUをスキップ','small')}</div>`:''}${skippedActions()}<div class="actions">${actionNotice?`<p class="action-notice" role="status">${itemMarkup(actionItem)}${esc(actionNotice)}</p>`:''}${controls()}</div>${saveError?`<div class="error">${esc(saveError)}${button('export-save','対戦コードを書き出す')}</div>`:''}<div class="toolbar">${button('inventory',`もちもの ${p.items.length}/3`)}${button('players','みんな')}${button('speed',`CPU ${cpuSpeed==='normal'?'標準':'はやい'}`)}${button('sound',audioSettings.lifetime.soundSfx?'音 ON':'音 OFF')}${button('menu','保存・休憩')}</div>${showInventory?inventory(p):''}${showPlayers?`<div class="card details">${state.players.map(q=>`<div class="row" style="margin-bottom:12px">${pet(q.character,q.stage,'tiny')}<div class="grow">${q.id+1}P ${esc(q.character.label)}${stats(q)}${relationshipList(q)}</div></div>`).join('')}</div>`:''}<p class="caption">${saveError?'保存に問題があります':'自動保存済み'} · ゲームマスで全員参加</p>`);
 bindBoard();
 root.querySelectorAll('button[data-inspect-node]').forEach(button=>{
  button.onclick=()=>{
   const card=button.closest('[data-inspect-scope]');
   const node=BOARD[Number(button.dataset.inspectNode)];
   if(!card||!node)return;
   card.querySelectorAll('[data-inspect-node]').forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
   showTileDetail(card.querySelector('[data-inspect-panel]'),inspectTile(node,state));
  };
 });
 on('reroll','click',()=>go({type:'reroll',now:Date.now()}));on('accept-dice','click',()=>go({type:'accept-dice'}));on('leave-shop','click',()=>go({type:'leave-shop'}));root.querySelectorAll('[data-select]').forEach(b=>b.onclick=bindRevision(()=>state,({revision})=>go({type:'select',index:+b.dataset.select,revision})));on('dice-stop','click',()=>go({type:'dice-stop'}));on('cpu-skip','click',()=>go({type:'skip-cpu'}));on('roll','click',()=>go({type:'roll'}));on('continue','click',()=>go({type:'continue'}));root.querySelectorAll('[data-choice]').forEach(b=>b.onclick=bindRevision(()=>state,({revision})=>go({...{type:'choose',index:+b.dataset.choice},revision})));root.querySelectorAll('[data-path]').forEach(b=>b.onclick=bindRevision(()=>state,({revision})=>go({...{type:'branch',to:+b.dataset.path},revision})));if(state.phase==='official'){document.getElementById('inventory').onclick=()=>officialInfo('inventory');document.getElementById('players').onclick=()=>officialInfo('players');}else{on('inventory','click',()=>{showInventory=!showInventory;render();});on('players','click',()=>{showPlayers=!showPlayers;render();});}on('speed','click',()=>{cpuSpeed=cpuSpeed==='normal'?'fast':'normal';render();});on('shop','click',()=>{showShop=!showShop;render();});root.querySelectorAll('button[data-item]:enabled').forEach(b=>b.onclick=bindRevision(()=>state,({revision})=>{if(!b.disabled)go({type:'item',id:b.dataset.item,revision});}));root.querySelectorAll('button[data-buy]:enabled').forEach(b=>b.onclick=bindRevision(()=>state,({revision})=>{if(!b.disabled)go({type:'buy',id:b.dataset.buy,revision});}));on('sound','click',()=>{audioSettings.lifetime.soundSfx=!audioSettings.lifetime.soundSfx;officialAudio?.settingsChanged();document.querySelector('#sound').textContent=audioSettings.lifetime.soundSfx?'音 ON':'音 OFF';});on('menu','click',pauseMenu);on('export-save','click',()=>codeModal(false));if(!p.human)root.querySelectorAll('#roll,#reroll,#accept-dice,#leave-shop,[data-select],[data-choice],[data-path],[data-item],[data-buy]').forEach(b=>b.disabled=true);
 if(diceWait||state.phase==='moving'||state.phase==='dice')root.querySelectorAll('.actions button:not(#dice-stop),.toolbar button').forEach(b=>b.disabled=true);if(state.phase==='official'){bindOfficial();return;}if(transition)evolutionModal();else runCpu();}
function inventory(p){return `<section class="card details"><h3>${p.id+1}Pのもちもの</h3><p class="muted">出発時のもちものは空です。使用は1ターンに1個。買い物はお店マスで。</p><div class="inventory">${p.items.map(id=>`<button data-item="${id}" ${state.phase!=='turn'||p.used||id==='charm'&&p.charm?'disabled':''}>${itemMarkup(id)}<strong class="item-name">${esc(ITEMS[id].name)}</strong><small>${id==='seed'&&state.rounds===20?'そだち＋2（長編）':ITEMS[id].desc}</small></button>`).join('')||'<p>もちものは空っぽです。</p>'}</div></section>`;}




function modal(html){const el=document.createElement('div');el.className='modal';el.innerHTML=`<div class="modal-panel" role="dialog" aria-modal="true">${html}</div>`;document.body.append(el);return el;}
function evolutionModal(){document.querySelectorAll('.modal').forEach(x=>x.remove());const t=transition;const figure=(form,label)=>`<figure><figcaption>${label}・第${form.stage}段階</figcaption><img src="${esc(base+form.image)}" alt="${esc(form.name)}"><strong>${esc(form.name)}</strong></figure>`;const el=modal(`<h2>${t.seat}Pの${t.title}</h2><p>${esc(t.reason)}</p><div class="evolve-art ${t.rewind?'rewinding':'growing'}">${figure(t.before,'変化前')}<span aria-hidden="true">→</span>${figure(t.after,'変化後')}</div>${button('evolution-next',t.human?'つづける':'演出をとばす','primary full')}`);document.querySelector('#evolution-next').onclick=()=>{transition=null;el.remove();render();};if(!t.human)cpuTimer=setTimeout(()=>document.querySelector('#evolution-next')?.click(),cpuSpeed==='normal'?3300:900);}
function resumeOfficial(){if(document.hidden||paused)return;if(officialIdentity&&(state?.phase!=='official'||state.pending.requestId!==officialIdentity.requestId||state.pending.seat!==officialIdentity.seat)){render();return;}if(officialLaunch){const launch=officialLaunch;officialLaunch=null;launch();}else officialHost?.resume();}
function officialInfo(kind){if(paused||state?.phase!=='official')return;paused=true;officialHost?.pause();officialHost?.snapshot();const p=state.players[state.pending.seat];const el=modal(`${kind==='inventory'?inventory(p):`<h2>みんな</h2>${state.players.map(q=>`<div class="row">${pet(q.character,q.stage,'tiny')}<div>${q.id+1}P ${esc(q.character.label)}${stats(q)}${relationshipList(q)}</div></div>`).join('')}`}${button('close-official-info','ゲームにもどる','primary full')}`);document.querySelector('#close-official-info').onclick=()=>{el.remove();paused=false;resumeOfficial();};}
function pauseMenu(){paused=true;officialHost?.pause();officialHost?.snapshot();cancelPlayback();clearTimeout(miniTimer);const el=modal(`<h2>ここで、ひとやすみ。</h2><p>進行中の出来事も保存しています。</p><div class="stack">${button('unpause','人生にもどる','primary')}${button('save-code','対戦コードを書き出す')}${button('to-title','タイトルへ')}</div>`);document.querySelector('#unpause').onclick=()=>{paused=false;el.remove();if(state?.phase==='official')resumeOfficial();else render();};document.querySelector('#save-code').onclick=()=>{el.remove();codeModal(false);};document.querySelector('#to-title').onclick=()=>{el.remove();resetPresentation();screen='title';render();};}
function codeModal(input){paused=true;cancelPlayback();clearTimeout(miniTimer);const el=modal(`<h2>${input?'対戦コードを読み込む':'対戦コード'}</h2><p class="muted">${input?'このゲームから書き出したコードを貼り付けてください。現在の対戦は入れ替わります。':'全体をコピーして保管すると、別のブラウザでも再開できます。'}</p><textarea id="match-code" aria-label="対戦コード">${input?'':esc(serialize(state))}</textarea><div id="code-error"></div><div class="btns">${button('close-code','とじる')}${button('apply-code',input?'読み込む':'コピー','primary')}</div>`);document.querySelector('#close-code').onclick=()=>{paused=false;el.remove();if(state?.phase==='official')resumeOfficial();else render();};document.querySelector('#apply-code').onclick=async()=>{try{if(input){const restored=restore(document.querySelector('#match-code').value);if(restored.rulesVersion!==4)throw Error('旧対戦は、旧版の入口から読み込んで続けてください。');for(const p of restored.players){const canonical=characters.find(c=>c.id===p.character.id);if(!canonical)throw Error('キャラクターを確認できません');p.character={...canonical,...Object.fromEntries(['gender','orientationId','attractedTo','individuality','source'].filter(k=>p.character[k]!==undefined).map(k=>[k,p.character[k]]))};}if(restored.stageId!==stage.id){stage=stageFor(restored.stageId);BOARD=stage.board;SAVE_KEY=saveKey(stage.id);history.replaceState(null,'',stageUrl(stage.id));}state=restored;lastSaved=localStorage.getItem(SAVE_KEY);persist();screen='game';resetPresentation();el.remove();render();}else{document.querySelector('#match-code').select();await navigator.clipboard.writeText(document.querySelector('#match-code').value);toast('コピーしました');}}catch(e){document.querySelector('#code-error').textContent=e.message;}};}
function results(a){const chosen=albumView===null?null:a.players.find(p=>p.id===albumView);shell(`<div class="eyebrow">YOUR LIFE ALBUM</div><h1 class="screen-title">こんな人生に、<br>なりました。</h1><p class="muted">${esc(stageFor(a.stageId).title)} · ${a.rounds}ラウンドの旅 · そだち → お金の順</p>${a.players.map(p=>`<button class="card rank-card row full" data-album="${p.id}" style="text-align:left"><span class="rank-number">${p.rank}<small>位</small></span>${pet(p.character,p.stage)}<span class="grow"><span class="char-name">${esc(p.character.label)}</span>${stats(p)}<small>${esc(p.title)}</small></span></button>`).join('')}${chosen?`<section class="card details"><h2>${esc(chosen.character.label)}のアルバム</h2><p class="muted">実際に起きたことだけを、一冊に。</p><div class="timeline">${chosen.history.filter(h=>h.type!=='day').map(h=>`<article><small>${h.round}ラウンド · 第${h.stage}段階</small><p>${esc(h.title||'')}</p><p>${esc(h.text)}</p>${h.delta?`<small>${deltaLabel(h.delta)}</small>`:''}</article>`).join('')}</div></section>`:'<p class="caption">キャラクターをタップして、人生をふりかえろう。</p>'}<div class="btns details">${button('again','タイトルへ','primary')}${button('albums','過去のアルバム')}</div>${saveError?`<div class="error">${esc(saveError)}</div>`:''}<p class="footer">うまくいった日も、寄り道した日も。</p>`);root.querySelectorAll('[data-album]').forEach(b=>b.onclick=()=>{albumView=+b.dataset.album;results(a);});on('again','click',()=>{screen='title';albumView=null;render();});on('albums','click',pastAlbums);}
function pastAlbums(){let list=[];try{list=JSON.parse(localStorage.getItem(ALBUM_KEY)||'[]');}catch{}shell(`<div class="eyebrow">PAST JOURNEYS</div><h2>人生アルバム</h2><div class="stack">${list.length?list.map((a,i)=>`<button data-past="${i}">${esc(stageFor(a.stageId).title)} · ${a.rounds}ラウンドの人生<br><small>${a.players.map(p=>esc(p.character.label)).join(' · ')}</small></button>`).join(''):'<p>最後まで遊ぶと、ここに人生が残ります。</p>'}${button('back','タイトルへ')}</div>`);root.querySelectorAll('[data-past]').forEach(b=>b.onclick=()=>{albumView=null;results(list[+b.dataset.past]);});on('back','click',()=>{screen='title';render();});}
function cancelPlayback(){playbackEpoch++;clearTimeout(cpuTimer);journeyBusy=false;root.getAnimations?.({subtree:true}).forEach(a=>a.cancel());}
function resetPresentation(){cancelPlayback();paused=false;transition=null;diceWait=false;actionNotice='';actionItem='';follow=false;overview=true;initialOverview=true;showInventory=false;showShop=false;showPlayers=false;pointers.clear();drag=null;pinch=null;}
function render(){if(paused)return;disposeOfficial();cancelPlayback();clearTimeout(miniTimer);document.querySelectorAll('.modal').forEach(x=>x.remove());if(screen==='title')title();else if(screen==='select')selection();else game();if(new URLSearchParams(location.search).get('debug')==='1')debugPanel();}
window.addEventListener('storage',e=>{if(e.key===SAVE_KEY&&state&&e.newValue!==lastSaved){cancelPlayback();toast('別タブで保存が変わりました。再読み込みして再開してください。');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){officialHost?.pause();officialHost?.snapshot();cancelPlayback();clearTimeout(miniTimer);diceWait=false;}else if(screen==='game'&&!paused){if(state?.phase==='official'&&(officialHost||officialLaunch))resumeOfficial();else render();}});
function debugPanel(){}
if(isDebug()||new URLSearchParams(location.search).get('qa')==='1'){window.lifeDebug={getState:()=>structuredClone(state),setState:s=>{state=restoreHere(JSON.stringify(s));lastSaved=localStorage.getItem(SAVE_KEY);screen='game';resetPresentation();persist();render();},get events(){return stage.events||EVENTS;},get board(){return BOARD;}};}
render();

function disposeOfficial(){officialStarted=false;officialSkipQueued=false;officialIdentity=null;officialLaunch=null;officialMount++;officialHost?.destroy();officialHost=null;}
function officialUI(){const m=state.pending,p=state.players[m.seat];return `<div class="speech official-panel"><div class="eyebrow">全員参加 · ${m.seat+1} / ${state.players.length}人</div><h2>${esc(GAME_NAMES[m.gameId])}</h2><p>${p.id+1}P ${esc(p.character.label)}の挑戦</p><p class="caption">${m.pool==='quick'?'お金':'そだち'}のごほうび。全員が同じ条件で遊びます。</p><p class="official-guide">${m.pool==='quick'&&['flee','find'].includes(m.gameId)?'<img src="../../assets/characters/phoenix/02.png" alt="ひな" width="40" height="40" style="vertical-align:middle">':''}${esc(OFFICIAL_GUIDE[m.gameId])}</p><div id="official-frame"></div><div id="official-error" role="alert"></div>${p.human?button('official-start',m.attempt?'プレイを再開':'準備OK、はじめる','primary full'):'<p id="official-loading">ゲームを準備しています…</p>'}</div>`;}
function bindOfficial(){
 const m=state.pending,p=state.players[m.seat],requestId=m.requestId,seat=m.seat;
 const start=async()=>{
  const token=++officialMount;officialIdentity={requestId,seat};
  const startButton=document.querySelector('#official-start');
  if(startButton){startButton.disabled=true;startButton.id='official-loading';startButton.textContent='ゲームを準備しています…';}
  try{
   const host=await mountOfficialFrame(document.querySelector('#official-frame'),{
    onSound:name=>{if(!paused&&(p.human||cpuSpeed==='normal'))officialAudio?.play(name);},
    onVoice:(text,options)=>!paused&&(p.human||cpuSpeed==='normal')?officialAudio?.voice(text,options):false,
    onError:error=>{document.querySelector('#official-error').textContent='ゲームを続けられませんでした。保存から再開できます。 '+error;},
    onSnapshot:snapshot=>{
     if(token!==officialMount||state.phase!=='official'||state.pending.requestId!==requestId||state.pending.seat!==seat)return;
     try{assertCurrentSave(localStorage,SAVE_KEY,lastSaved);state=dispatch(state,{type:'official-checkpoint',revision:state.revision,requestId,seat,snapshot});persist();
      if(snapshot.done){render();return;}
      // Save revisions change while the iframe stays mounted. Refresh only the
      // surrounding controls; never rebuild or restart the running game.
      const sound=document.querySelector('#sound');if(sound)sound.onclick=()=>{audioSettings.lifetime.soundSfx=!audioSettings.lifetime.soundSfx;officialAudio?.settingsChanged();sound.textContent=audioSettings.lifetime.soundSfx?'音 ON':'音 OFF';};
      const menu=document.querySelector('#menu');if(menu)menu.onclick=pauseMenu;
      const speed=document.querySelector('#speed');if(speed)speed.onclick=()=>{cpuSpeed=cpuSpeed==='normal'?'fast':'normal';if(!p.human)host.speed(cpuSpeed==='fast'?8:1);speed.textContent=`CPU ${cpuSpeed==='normal'?'標準':'はやい'}`;};
      const skip=document.querySelector('#cpu-skip');if(skip)skip.onclick=()=>host.speed(60);
     }catch(e){host.pause();document.querySelector('#official-error').textContent=e.message;}
    }
   });
   if(token!==officialMount){host.destroy();return;}officialHost=host;
   // Readiness can resolve after a pause or a visibility change. Defer the
   // first start, preserving this host, until the surrounding UI resumes it.
   await host.ready;
   if(token!==officialMount)return;
   const launch=async()=>{
    if(token!==officialMount)return;
    if(paused||document.hidden){officialLaunch=launch;return;}
    // An offscreen sandboxed iframe can lose its animation frames in Chromium.
    // Bring the active game below the home bar once, when this seat starts.
    const bounds = host.frame.getBoundingClientRect();
    const barBottom = document.querySelector('.game-home-bar')?.getBoundingClientRect().bottom ?? 0;
    if (bounds.top >= window.innerHeight || bounds.bottom <= barBottom) {
      window.scrollBy(0, bounds.top - barBottom);
    }
    await host.start(m.attempt||{gameId:m.gameId,seed:m.seed,cpuSeed:(m.seed^Math.imul(seat+1,2654435761))>>>0,difficulty:p.difficulty,cpu:!p.human});
    if(token!==officialMount)return;
    if(paused||document.hidden)host.pause();
    officialStarted=true;if(!p.human)host.speed(officialSkipQueued?60:cpuSpeed==='fast'?8:1);officialSkipQueued=false;document.querySelector('#official-loading')?.remove();
   };
   await launch();
  }catch(e){const el=document.querySelector('#official-error');if(el)el.textContent='正式ゲームを読み込めませんでした。 '+e.message;}
 };
 on('official-start','click',start);if(!p.human)start();
}
