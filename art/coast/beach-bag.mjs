import {fishSketch as fishPortrait,renderFishBook} from './fish-journal.mjs';
import {houseMenu,litterIds,fish,finds,item,dishId,sourceName,privatePantry,operationId,fishHabitats} from './beach-pantry.mjs';

import {fieldTools,specimens,specimenPortrait,renderSpecimenBook} from './shore-specimens.mjs';

const titles={insects:'浜のむし図鑑',fossils:'浜の化石図鑑',wallet:'浜券のさいふ',cleanup:'浜そうじ回収所',bag:'もちもの',dex:'浜の魚図鑑',market:'魚市場',seller:'浜の魚屋さん',exchange:'浜のおとどけ',rps:'魚屋さんとじゃんけん',fillet:'魚市場の調理台',grill:'浜の焚き火',dining:'海の家の食堂',rod:'しおかぜ釣具店'};
const instructions='浜券は海辺のお金。魚市場の外、競り場の「じゃんけん」の旗が魚屋さんの目印だよ。勝つと1枚。貝や漂着物も届けられるよ。';
const css=`
.fish-book-filters{display:flex;gap:5px}.fish-book-filters button{flex:1}.beach-sheet .fish-book-filters [aria-pressed=true]{background:#315954;color:white}
.fish-book-list details{border-bottom:1px solid #cfc6ae}.fish-book-list summary{display:flex;align-items:center;gap:9px;padding:8px 3px;min-height:46px;cursor:pointer}.fish-book-list summary::after{content:'⌄';margin-left:auto;color:#526b61}.fish-book-list details[open] summary::after{content:'⌃'}
.fish-book-list summary strong,.fish-book-list summary small{display:block}.fish-book-list summary small{font-size:12px;color:#596a60;font-weight:400}.fish-book-page{background:#edeedc;border-radius:8px;margin-bottom:8px;padding:10px;font-size:14px}.fish-book-page canvas{margin:auto}.fish-book-page p+p{margin-top:6px}

dialog.beach-sheet{color:#313d37;background:#fff9ec;border:1px solid #d4c5a8;border-radius:18px;padding:0;width:min(88vw,390px);max-height:min(78dvh,620px);box-shadow:0 14px 56px #152d3c44;font:inherit;overscroll-behavior:contain}
dialog.beach-sheet.beach-cooking{inset:auto 0 max(10px,env(safe-area-inset-bottom)) 0;margin:0 auto;max-height:43dvh}
dialog.beach-cooking::backdrop{background:#12291e08}
.beach-sheet::backdrop{background:#132c344f}
.beach-sheet>header{position:sticky;z-index:1;top:0;display:flex;align-items:center;gap:8px;background:#f8efd9;border-bottom:1px solid #dcd2b8;padding:10px 14px;color:#294947}
.beach-sheet h2,.beach-sheet p{margin:0}
.beach-sheet h2{font-size:18px;flex:1}.beach-sheet small{font-weight:600;white-space:nowrap}
.beach-sheet main{padding:12px 14px;display:grid;gap:8px;line-height:1.55}
.beach-sheet button{min-height:44px;border-radius:10px;font:inherit;color:#284941;touch-action:manipulation}
.beach-sheet header button{background:none;border:0;padding:4px;min-width:44px}
.beach-sheet main button{padding:7px 10px;border:1px solid #cfbea0;background:#fffdf6;text-align:left;font-weight:600}
.beach-sheet main button:focus-visible{outline:2px solid #008877}
.beach-sheet main button:disabled{opacity:.55}
.beach-sheet .beach-row{display:grid;grid-template-columns:48px 1fr;gap:9px;align-items:center;border-bottom:1px solid #e9decc;padding:6px 0}
.beach-sheet .beach-row i{font-style:normal;font-size:28px;text-align:center}
.beach-sheet .beach-note{font-size:13px;color:#52645c;display:block}
.beach-sheet .beach-receipt{background:#dfecdd;padding:8px;border-radius:8px}
.beach-hands{display:grid;grid-template-columns:1fr 1fr;gap:8px}.beach-hands>div{background:#e5eddf;padding:5px 8px;border-radius:10px;text-align:center}.beach-hands>div+div{background:#f5e5ca}.beach-hands small,.beach-hands strong{display:block}.beach-hands strong{font-size:1.2em}
.beach-sheet .beach-choices{display:flex;gap:5px;flex-wrap:wrap}
`;
const hands=['✊ グー','✌️ チョキ','✋ パー'];
let activeSheet=null;
function element(tag,text,className){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(className)el.className=className;
  return el;
}
// The beach notebook uses the outlines that the player saw on the strand:
// the pink hinge, the polished cowrie slit and the scallop's fan of ribs.
function findPortrait(id){
  const canvas=element('canvas');
  canvas.width=100;canvas.height=66;canvas.style.width='48px';canvas.style.height='32px';
  const g=canvas.getContext('2d');
  if(!g)return element('i',finds[id].icon);
  g.translate(50,34);g.rotate(id==='takara'?-.32:.1);
  g.strokeStyle='#866449';g.lineWidth=1.8;g.lineJoin='round';g.lineCap='round';
  if(id==='takara'){
    g.fillStyle='#ddae75';g.beginPath();g.ellipse(0,0,30,18,0,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle='#795c45';
    for(const [x,y,r] of [[-18,-7,2],[12,-10,2.5],[20,4,2.7],[-9,10,2],[3,8,1.6]]){
      g.beginPath();g.ellipse(x,y,r,r*.75,0,0,Math.PI*2);g.fill();
    }
    g.strokeStyle='#513e35';g.beginPath();g.moveTo(-25,0);g.bezierCurveTo(-7,-7,9,6,25,1);g.stroke();
    for(let x=-19;x<22;x+=5){
      const y=Math.sin(x*.13)*2;g.beginPath();g.moveTo(x-1,y-3);g.lineTo(x,y+2);g.stroke();
    }
  }else{
    const scallop=id==='hotate',spread=scallop?32:29;
    g.fillStyle=scallop?'#e4b986':'#edc1c1';g.strokeStyle=scallop?'#9d714c':'#ae7c7b';
    g.beginPath();g.moveTo(-5,18);g.quadraticCurveTo(-spread,6,-spread,-7);
    g.bezierCurveTo(-spread,-28,spread,-28,spread,-7);g.quadraticCurveTo(spread,6,5,18);g.closePath();g.fill();g.stroke();
    if(scallop){
      for(let i=-4;i<=4;i++){
        const t=i/4;g.beginPath();g.moveTo(t*4,15);g.quadraticCurveTo(t*17,0,t*30,-18+10*t*t);g.stroke();
      }
    }else{
      g.strokeStyle='#cf9698';
      for(let y=-8;y<9;y+=6){g.beginPath();g.moveTo(-22+y*.36,y);g.quadraticCurveTo(-2,y+13,22-y*.36,y-1);g.stroke();}
    }
  }
  return canvas;
}
export function closeBeachSheet(){activeSheet?.close();}
export function openBeachSheet(start,options={}){
  if(typeof document==='undefined')return;
  closeBeachSheet();
  globalThis.dispatchEvent?.(new Event('meguru-beach-open-sheet'));
  const pantry=options.pantry||privatePantry(),previous=document.activeElement;
  let page=start,notice='',round=null,busy=false,closed=false,revision=0,chefFish=null;
  const dialog=element('dialog',null,'beach-sheet'),style=element('style',css),header=element('header');
  const title=element('h2'),balance=element('small'),close=element('button','閉じる'),main=element('main');
  title.id='beach-sheet-heading';dialog.setAttribute('aria-labelledby',title.id);
  close.type='button';header.append(title,balance,close);dialog.append(style,header,main);
  document.body.append(dialog);
  function finish(){
    if(closed)return;
    closed=true;revision++;options.signal?.removeEventListener('abort',abort);dialog.remove();if(activeSheet===dialog)activeSheet=null;
    options.onClear?.();options.onClose?.();if(previous?.isConnected)previous.focus({preventScroll:true});
  }
  close.onclick=()=>dialog.close();dialog.addEventListener('close',finish,{once:true});
  const abort=()=>dialog.close();
  options.signal?.addEventListener('abort',abort,{once:true});
  if(options.signal?.aborted){finish();return;}
  function msg(t){main.append(element('p',t,'beach-note'));}
  function action(label,fn,parent=main){
    const button=element('button',label);button.type='button';parent.append(button);
    button.onclick=()=>{if(!busy&&!closed)fn();};return button;
  }
  function navigate(next){options.onClear?.();dialog.classList.remove('beach-cooking');notice='';page=next;render();}
  function row(image,name,detail){
    const el=element('div',null,'beach-row'),body=element('div');
    body.append(element('b',name),element('span',detail,'beach-note'));
    el.append(typeof image==='string'?element('i',image):image,body);main.append(el);
  }
  function change(op,done,available){
    const token=operationId();
    return async()=>{
      if(busy||closed)return;
      if(options.canAct && !options.canAct()){dialog.close();return;}
      if(available&&!available()){
        notice='海へ逃がすときは、水面に届く岸辺に立ってね。';page='receipt';render();return;
      }
      busy=true;
      const receipt=await pantry.commit(op,token);
      busy=false;
      if(closed||!dialog.open||options.signal?.aborted)return;
      if(receipt.ok)done?.(receipt);
      if(!dialog.open)return;
      notice=receipt.message;
      if(op.kind==='rps'&&receipt.ok){round={player:op.hand,seller:op.opponent};page='rps-result';}
      else page='receipt';
      render();
    };
  }
  function confirm(label,op,done,ticketChange=0,available){
    const back=page;page='confirm';
    revision++;main.replaceChildren();title.textContent='たしかめる';
    msg(label);
    if(ticketChange){
      const now=pantry.refresh().tickets,next=now+ticketChange;
      if(next<0){
        msg('あと'+(-next)+'枚。貝や漂着物を届けると、ひとつ浜券1枚だよ。');
        action('やめて戻る',()=>navigate(back));return;
      }
      msg('いま '+now+'枚　→　'+(ticketChange>0?'受け取り後 ':'支払い後 ')+next+'枚');
    }
    action('はい、'+label,change(op,done,available));
    action('やめて戻る',()=>navigate(back));
  }
  function render(){
    revision++;main.replaceChildren();
    const bag=pantry.refresh();
    title.textContent=titles[page]||titles[start];balance.textContent='浜券 '+bag.tickets+'枚';
    if(pantry.fault){msg(pantry.fault);}
    if(!bag.welcomed){msg(instructions);if(!pantry.fault)pantry.commit({kind:'welcome'},'welcome');}
    if(page==='receipt'){
      const message=element('p',notice,'beach-receipt');message.setAttribute('role','status');main.append(message);
      action('つづける',()=>navigate(start));action('散歩にもどる',()=>dialog.close());return;
    }
    if(page==='directions'){
      title.textContent='浜の案内';
      msg('行きたいところを選ぶと、散歩画面に方角が出るよ。案内はタップで消せるよ。');
      for(const place of options.landmarks||[])action(place.label,()=>{dialog.close();options.guide(place);});
      action('もちものに戻る',()=>navigate('bag'));return;
    }
    if(page==='bag'){
      msg('この端末の試遊室に保存される、海辺のもちもの。');
      const shore={};
      window.dispatchEvent(new CustomEvent('meguru-beach-ready-rod',{detail:shore}));
      const books=element('div',null,'beach-choices');main.append(books);
      action('📖 魚図鑑をひらく',()=>navigate('dex'),books);
      action('むし図鑑をひらく',()=>navigate('insects'),books);
      action('化石図鑑をひらく',()=>navigate('fossils'),books);
      const tools=element('div',null,'beach-choices');main.append(tools);
      for(const [key,tool] of Object.entries(fieldTools)){
        const held=bag.fieldTool===key;
        action(held?tool.name+'をしまう':tool.verb,change({kind:'equip-field',tool:held?null:key},()=>dialog.close()),tools);
        if(held)msg(tool.name+'を持っているよ。'+tool.hint);
      }
      if(options.landmarks?.length && options.guide)action('浜の案内をひらく',()=>navigate('directions'));
      action('浜券の使い方・出入りをみる',()=>navigate('wallet'));
      row('🎟️','浜券 × '+bag.tickets,'魚市場と海の家で使えるよ。市場の海側、競り場の「じゃんけん」の旗にいる魚屋さんに、貝や釣った魚を届けてね。');
      if(bag.rod){
        row('🎣','貸し竿 × 1',bag.rodEquipped?'いま持っているよ。歩いて魚を探そう。返すときは釣具店へ。':'もちものに入っているよ。好きなところで取り出して歩けるよ。');
        action(bag.rodEquipped?'竿をしまう':'竿を持って歩く',async()=>{
          busy=true;
          try{
            const select=bag.rodEquipped?shore.stow:shore.equip;
            const receipt=select?await select():await pantry.commit({kind:'equip-rod',equipped:!bag.rodEquipped},operationId());
            if(closed||!dialog.open)return;
            if(receipt?.ok===false){notice=receipt.message;page='receipt';render();}
            else dialog.close();
          }finally{busy=false;}
        });
        if(shore.use)action('ここで竿を使う',()=>{dialog.close();shore.use();});
      }
      for(const [id,n] of Object.entries(bag.items)){
        const it=item(id);if(!it)continue;
        const species=id.split('|')[1],raw=!!it.source;
        const icon=Object.hasOwn(specimens,id)?specimenPortrait(id):raw?fishPortrait(species):['takara','sakura','hotate'].includes(id)?findPortrait(id):it.icon;
        row(icon,it.name+' × '+n,(it.source?it.source+'魚。':'')+it.note);
        if(id.startsWith('caught|')&&shore.canRelease?.()){
          action(it.name+'を海へ逃がす',()=>confirm(it.name+'を1尾、海へ逃がす',
            {kind:'release',species},()=>shore.released?.(species),0,shore.canRelease));
        }
        if(it.edible){
          const prefix=options.resting?'起きて':'';
          action(prefix+it.name+'を食べる',()=>confirm(prefix+it.name+'を1食たべる',{kind:'eat',id},receipt=>{
            if(options.onEat?.(receipt.message))dialog.close();
          }));
        }
      }
      return;
    }
    if(page==='insects'||page==='fossils'){
      renderSpecimenBook(main,bag.fieldBook,page==='insects'?'insect':'fossil');
      action('もちものに戻る',()=>navigate('bag'));return;
    }
    if(page==='dex'){
      renderFishBook(main,bag,fish,fishHabitats,options.environment,()=>action('もちものに戻る',()=>navigate('bag')));return;
    }
    if(page==='wallet'){
      row('🎟️','浜券 '+bag.tickets+'枚','はじめは2枚。海辺の魚市場と食堂で使うよ。');
      msg('魚は1〜3枚。塩焼きは2枚から。魚をさばく、焚き火で焼く、竿を借りるのは無料だよ。');
      msg('0枚でも大丈夫。浜そうじのごみと貝はひとつ1枚。じゃんけんは勝つと1枚。釣った魚は魚屋さんで1〜3枚になるよ。');
      if(bag.purse?.length){
        main.append(element('b','さいきんの出入り'));
        for(const entry of [...bag.purse].reverse())msg(entry.label+'　'+(entry.delta>0?'＋':'−')+Math.abs(entry.delta)+'枚');
      }
      if(options.guide && options.landmarks?.length)action('浜の案内をひらく',()=>navigate('directions'));
      action('もちものに戻る',()=>navigate('bag'));return;
    }
    if(page==='cleanup'){
      const quantities=litterIds.map(id=>bag.items[id]||0),total=quantities.reduce((a,b)=>a+b,0);
      msg('浜辺に流れついたものを仕分けてね。びん・糸巻き・空き缶はひとつ浜券1枚。貝は持って帰れるよ。');
      for(const [i,id] of litterIds.entries())row(finds[id].icon,finds[id].name+' × '+quantities[i],['ガラスのかご','漁具のかご','金物のかご'][i]);
      if(total)action('まとめて '+total+'個 届ける',()=>confirm(total+'個を届けて浜券'+total+'枚を受け取る',{kind:'cleanup',quantities},undefined,total));
      else msg('今は空っぽ。波打ち際でびんや空き缶を探してみよう。もちものの「浜の案内」から方角がわかるよ。');
      return;
    }
    if(page==='market'){
      msg('氷の上の魚を選んでね。持ち帰って料理できるよ。');
      if(bag.tickets<3)msg('浜券は貝や漂着物を届けると、ひとつ1枚。魚屋さんとのじゃんけんでも集められるよ。');
      const nearest=options.featured,order=nearest?[nearest,...Object.keys(fish).filter(id=>id!==nearest)]:Object.keys(fish);
      for(const id of order){
        const sp=fish[id],detail=id===nearest?'目の前の木箱にいるよ。'+sp.note:sp.note;
        row(fishPortrait(id),sp.name+'　浜券 '+sp.price+'枚',detail);
        if(bag.tickets<sp.price)msg('あと'+(sp.price-bag.tickets)+'枚で買えるよ。');
        else action(sp.name+'を選ぶ',()=>confirm(sp.name+'を浜券'+sp.price+'枚で買う',{kind:'buy',species:id},undefined,-sp.price));
      }
      return;
    }
    if(page==='dining'||page==='grilled-menu'||page==='chef-fish'||page==='chef-menu'){
      if(page==='chef-fish'){
        title.textContent='釣った魚の持ち込み';
        msg('今日の釣果を一尾預けてね。料理代は無料だよ。');
        for(const [id,n] of Object.entries(bag.items).filter(([id])=>id.startsWith('caught|'))){
          const species=id.split('|')[1];
          row(fishPortrait(species),fish[species].name+' × '+n,'一尾で一食。浜券は使わないよ。');
          action(fish[species].name+'を料理してもらう',()=>{chefFish=species;navigate('chef-menu');});
        }
        action('食堂の献立に戻る',()=>navigate('dining'));return;
      }
      if(page==='chef-menu'){
        title.textContent=fish[chefFish].name+'をどう食べる？';
        for(const [recipe,note] of [['grill','炭で香ばしく、皮まで焼くよ。'],['broth','魚と根菜を煮て、みそをとくよ。'],['rice','ほぐした身に、あついだしをかけるよ。']]){
          const dish=item(dishId(recipe,chefFish));
          row(dish.icon,dish.name,note);
          const choices=element('div',null,'beach-choices');main.append(choices);
          for(const eatHere of options.nearTable===false&&!options.atTable?[false]:[true,false]){
            const where=eatHere?'席で食べる':'持ち帰る';
            action(where,()=>confirm('釣った'+fish[chefFish].name+'1尾を'+dish.name+'にして'+where,
              {kind:'bring-catch',species:chefFish,recipe,eatHere},
              eatHere?()=>{options.onDine?.(recipe,chefFish);dialog.close();}:undefined),choices);
          }
        }
        action('魚を選び直す',()=>navigate('chef-fish'));return;
      }
      if(options.atTable && options.served)action('最後のひとくちを味わう',()=>{options.finishMeal?.();dialog.close();});
      if(options.atTable)action('ごちそうさま・席を立つ',()=>{options.leaveTable?.();dialog.close();});
      function offer(species,recipe,price,detail){
        const dish=item(recipe+'|'+species);
        row(dish.icon,dish.name+'　浜券 '+price+'枚',detail);
        const choices=element('div',null,'beach-choices');main.append(choices);
        if(bag.tickets<price){msg('あと'+(price-bag.tickets)+'枚。浜そうじやじゃんけんで集められるよ。');return;}
        for(const eatHere of (options.nearTable===false&&!options.atTable?[false]:[true,false])){
          const where=eatHere?'席で食べる':'持ち帰る';
          action(where,()=>confirm(dish.name+'を浜券'+price+'枚で'+where,{kind:'order',species,recipe,eatHere},
            eatHere?()=>{if(options.onDine){options.onDine(recipe,species);dialog.close();}else options.onEat?.();}:undefined,-price),choices);
        }
      }
      if(page==='dining'){
        msg(options.nearTable===false&&!options.atTable?'こちらはお弁当のお渡し口。中で食べるなら、窓辺の丸いテーブルへどうぞ。':'波音食堂　おしながき。窓辺の席でいただく？　お弁当にする？');
        if(Object.keys(bag.items).some(id=>id.startsWith('caught|')))action('釣った魚を料理してもらう（無料）',()=>navigate('chef-fish'));
        const first=houseMenu.find(course=>course.recipe===options.recommendation);
        if(first)offer(first.species,first.recipe,first.price,'今のおすすめ。'+first.detail);
        for(const course of houseMenu)if(course!==first)offer(course.species,course.recipe,course.price,course.detail);
        action('ほかの魚の塩焼きをみる',()=>navigate('grilled-menu'));
      }else{
        for(const [id,sp] of Object.entries(fish))offer(id,'grill',sp.price+1,sp.note);
        action('食堂の献立に戻る',()=>navigate('dining'));
      }
      return;
    }
    if(page==='seller'){
      if(options.story)msg(options.story());
      msg('魚屋さん「ここでじゃんけんしよう。勝ったら浜券1枚だよ」');
      action('✊ じゃんけんで遊ぶ',()=>navigate('rps'));
      action('🧺 魚・貝・ごみを届ける',()=>navigate('exchange'));return;
    }
    if(page==='exchange'){
      msg('貝や漂着物はひとつ1枚。自分で釣った魚も交換できるよ。');
      const available=Object.entries(bag.items).filter(([id])=>Object.hasOwn(finds,id)||id.startsWith('caught|'));
      if(!available.length)msg('届けるものはまだないよ。桟橋の左右の浜で、砂に残ったものを探してみてね。');
      for(const [id,n] of available){
        const it=item(id),reward=Object.hasOwn(finds,id)?1:fish[id.split('|')[1]].price;
        action(it.icon+' '+it.name+' × '+n+' → 浜券'+reward+'枚',()=>confirm(it.name+'を1つ、浜券'+reward+'枚に交換する',{kind:'deliver',id},undefined,reward));
      }
      action('魚屋さんに戻る',()=>navigate('seller'));return;
    }
    if(page==='rps-result'){
      dialog.classList.add('beach-cooking');title.textContent='じゃんけん、ぽん！';
      const comparison=element('div',null,'beach-hands');main.append(comparison);
      for(const [who,hand] of [['あなた',round.player],['魚屋さん',round.seller]]){
        const side=element('div');side.append(element('small',who),element('strong',hands[hand]));comparison.append(side);
      }
      const result=element('p',notice,'beach-receipt');result.setAttribute('role','status');main.append(result);
      const choices=element('div',null,'beach-choices');main.append(choices);
      action('もう一回遊ぶ',()=>navigate('rps'),choices);action('散歩にもどる',()=>dialog.close(),choices);return;
    }
    if(page==='rps'){
      dialog.classList.add('beach-cooking');
      msg('魚屋さん「じゃん、けん……」。勝ったら浜券1枚。負けても減らないよ。');
      const opponent=Math.floor(Math.random()*3),choices=element('div',null,'beach-choices');main.append(choices);
      hands.forEach((label,hand)=>action(label,change({kind:'rps',hand,opponent}),choices));return;
    }
    if(page==='grill'||page==='fillet'){
      const recipe=page,available=Object.entries(bag.items).filter(([id])=>Object.hasOwn(sourceName,id.split('|')[0]));
      if(recipe==='grill'){
        dialog.classList.add('beach-cooking');
        if(options.seated)action('席を立って散歩にもどる',()=>{options.stand?.();dialog.close();});
        else action('空いている席に座る',()=>{options.sit?.();dialog.close();});
        if(options.campWet){msg('薪がぬれて今日は火がお休み。魚市場の屋根の下で調理できるよ。');return;}
      }
      msg(recipe==='grill'?'火を囲んで、木串に刺す魚を選んでね。':'まな板にのせる魚を選んでね。');
      if(!available.length)msg('生魚がないよ。魚市場で買うか、桟橋で釣ってみよう。');
      for(const [id,n] of available){
        const it=item(id);
        action(it.source+it.name+' × '+n,()=>{
          const stamp=++revision;page='prepare';main.replaceChildren();
          options.onPrepare?.(recipe,id.split('|')[1]);dialog.classList.add('beach-cooking');
          msg(recipe==='grill'?'魚に木串を通したよ。片面が色づいたら、串を回してね。':'うろこを落としてまな板の上へ。身に沿って包丁を入れよう。');
          let button;
          if(recipe==='grill'){
            options.seated=true;
            button=action('木串をくるっと回す',()=>{
              if(options.canAct&&!options.canAct()){dialog.close();return;}
              options.turnSkewer?.();button.disabled=true;button.textContent='裏側をあぶっているよ';
              const done=change({kind:'cook',id,recipe},options.onServe);
              setTimeout(()=>{
                if(closed||revision!==stamp)return;
                button.textContent='焼けた魚を受け取る';button.disabled=false;button.onclick=done;
              },850);
            });
          }else button=action('身を切り分ける',()=>{
            if(options.canAct&&!options.canAct()){dialog.close();return;}
            button.disabled=true;button.textContent='まな板の上で切り分けているよ';
            options.slice?.();
            const done=change({kind:'cook',id,recipe},options.onServe);
            setTimeout(()=>{if(!closed&&revision===stamp)done();},780);
          });
          button.disabled=true;setTimeout(()=>{if(!closed&&revision===stamp)button.disabled=false;},650);
          action('調理をやめる',()=>navigate(recipe));
        });
      }
      return;
    }
    if(page==='rod'){
      if(!bag.rod){msg('竿は無料で貸すよ。もちものから取り出すと、そのまま散歩できるよ。返すときはこのお店へ。');action('🎣 釣り竿を借りる（無料）',change({kind:'rod',borrow:true}));}
      else{
        msg('水辺で魚影を見つけたら「水面に糸を垂らす」を選ぼう。浮きがぐっと沈んだら引いてね。');
        action('竿を返す',()=>confirm('釣具店に貸し竿を返す',{kind:'rod',borrow:false}));
      }
    }
  }
  activeSheet=dialog;render();dialog.showModal();close.focus({preventScroll:true});return dialog;
}
