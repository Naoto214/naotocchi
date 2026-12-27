import {fish,finds,item,sourceName,privatePantry,operationId,fishHabitats} from './beach-pantry.mjs';

const titles={bag:'もちもの',dex:'浜の魚図鑑',market:'魚市場',seller:'浜の魚屋さん',exchange:'浜のおとどけ',rps:'魚屋さんとじゃんけん',fillet:'魚市場の調理台',grill:'浜の焚き火',dining:'海の家の食堂',rod:'しおかぜ釣具店'};
const seasons={spring:'春',summer:'夏',autumn:'秋',fall:'秋',winter:'冬'},times={day:'昼',morning:'朝',evening:'夕方',night:'夜'};
const instructions='浜券は海辺のお金。魚市場の外、競り場の「じゃんけん」の旗が魚屋さんの目印だよ。勝つと1枚。貝や漂着物も届けられるよ。';
const css=`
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
.beach-sheet .beach-choices{display:flex;gap:5px;flex-wrap:wrap}
`;
let activeSheet=null;
function element(tag,text,className){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(className)el.className=className;
  return el;
}
function fishPortrait(id){
  const c=element('canvas');c.width=100;c.height=66;c.style.width='48px';c.style.height='32px';
  const g=c.getContext('2d');
  if(!g)return element('i',fish[id].icon);
  const depth=({suzuki:8,kisu:6,hirame:9,mebaru:16,kasago:16,kawahagi:18,kurodai:15})[id]||11;
  g.fillStyle=fish[id].color;
  const poly=(p)=>{g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.closePath();g.fill();};
  if(id==='ika'){
    g.beginPath();g.moveTo(8,33);g.quadraticCurveTo(27,8,62,23);g.quadraticCurveTo(80,32,60,44);g.quadraticCurveTo(27,55,8,33);g.fill();
    poly([[19,31],[26,11],[51,22]]);poly([[20,34],[28,54],[53,43]]);
    g.strokeStyle=fish[id].color;g.lineWidth=3;
    for(let i=0;i<6;i++){g.beginPath();g.moveTo(56,27+i*2);g.quadraticCurveTo(73,23+i*4,86+(i%2)*5,25+i*3);g.stroke();}
  }else{
    poly([[30,32],[7,18],[14,32],[7,47]]);g.beginPath();g.ellipse(53,33,33,depth,0,0,Math.PI*2);g.fill();
    poly([[35,34-depth],[45,16-depth*.45],[65,33-depth]]);
    if(['saba','kurodai','kasago','hirame'].includes(id)){
      g.fillStyle=id==='kasago'?'#e6ad7f':'#485f56';
      for(let i=0;i<6;i++){g.beginPath();g.ellipse(35+i*5,32-depth*.43+(i%2)*2,id==='hirame'?1.6:1.1,id==='hirame'?1.5:3.2,-.47,0,Math.PI*2);g.fill();}
      g.fillStyle=fish[id].color;
    }
    if(id==='mebaru'||id==='kasago')for(let i=0;i<6;i++)poly([[34+i*4,22],[36+i*4,11+i%2*2],[41+i*4,22]]);
    g.strokeStyle='#d7d5a9';g.lineWidth=2;g.beginPath();g.moveTo(28,34);g.quadraticCurveTo(51,39,78,35);g.stroke();
  }
  g.fillStyle='#efddaa';g.beginPath();g.arc(id==='ika'?62:75,29,id==='mebaru'?5:3.8,0,7);g.fill();
  g.fillStyle='#25362e';g.beginPath();g.arc(id==='ika'?63:76,29,2.4,0,7);g.fill();return c;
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
  const pantry=options.pantry||privatePantry(),previous=document.activeElement;
  let page=start,notice='',busy=false,closed=false,revision=0;
  const dialog=element('dialog',null,'beach-sheet'),style=element('style',css),header=element('header');
  const title=element('h2'),balance=element('small'),close=element('button','閉じる'),main=element('main');
  dialog.setAttribute('aria-label',titles[start]||'浜辺');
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
  function change(op,done){
    const token=operationId();
    return async()=>{
      if(busy||closed)return;
      if(options.canAct && !options.canAct()){dialog.close();return;}
      busy=true;
      const receipt=await pantry.commit(op,token);
      busy=false;
      if(receipt.ok)done?.();
      if(closed)return;
      notice=receipt.message;
      page='receipt';render();
    };
  }
  function confirm(label,op,done){
    const back=page;page='confirm';
    revision++;main.replaceChildren();title.textContent='たしかめる';
    msg(label);action('はい、'+label,change(op,done));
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
      action('📖 魚図鑑をひらく',()=>navigate('dex'));
      if(options.landmarks?.length && options.guide)action('浜の案内をひらく',()=>navigate('directions'));
      row('🎟️','浜券 × '+bag.tickets,'魚市場と海の家で使えるよ。市場の海側、競り場の「じゃんけん」の旗にいる魚屋さんに、貝や釣った魚を届けてね。');
      if(bag.rod){
        row('🎣','貸し竿 × 1','魚影の見える砂浜・磯・桟橋へ持って行こう。返却は、浜辺の家と桟橋の間のしおかぜ釣具店へ。');
        const shore={};
        window.dispatchEvent(new CustomEvent('meguru-beach-ready-rod',{detail:shore}));
        if(shore.use)action('ここで竿を使う',()=>{dialog.close();shore.use();});
      }
      for(const [id,n] of Object.entries(bag.items)){
        const it=item(id);if(!it)continue;
        const species=id.split('|')[1],raw=!!it.source;
        const icon=raw?fishPortrait(species):['takara','sakura','hotate'].includes(id)?findPortrait(id):it.icon;
        row(icon,it.name+' × '+n,(it.source?it.source+'魚。':'')+it.note);
        if(/^(grill|fillet)\|/.test(id))action(it.name+'を食べる',()=>confirm(it.name+'を1食たべる',{kind:'eat',id},options.onEat));
      }
      return;
    }
    if(page==='dex'){
      const count=Object.keys(bag.dex).length;
      msg('釣った魚 '+count+' / '+Object.keys(fish).length+' 種。食べたり交換したあとも、ここに残るよ。');
      for(const [id,sp] of Object.entries(fish)){
        const e=bag.dex[id];
        if(!e){row('〰️','まだ釣っていない魚',sp.note);continue;}
        const first=e.first?'初めて '+new Date(e.first).toLocaleDateString('ja-JP')+'、'+e.place+'（'+(seasons[e.season]||'季節不明')+'・'+(times[e.time]||'時刻不明')+'）。':'以前の浜の手帳に記録あり。初めての日付は未記録。';
        row(fishPortrait(id),sp.name+'　'+e.count+'回'+(e.best?'・最大 '+e.best+'cm':'・長さは未記録'),first+(fishHabitats[e.habitat]?'魚がいた場所は'+fishHabitats[e.habitat]+'。':'')+sp.note);
      }
      action('もちものに戻る',()=>navigate('bag'));return;
    }
    if(page==='market'||page==='dining'){
      msg(page==='market'?'氷の上の魚を選んでね。持ち帰って料理できるよ。':'浜の塩焼き定食。食べていくか、包んでもらうか選べるよ。');
      for(const [id,sp] of Object.entries(fish)){
        const price=page==='market'?sp.price:sp.price+1;
        row(fishPortrait(id),sp.name+(page==='dining'?'の塩焼き':'')+'　浜券 '+price+'枚',sp.note);
        if(page==='market')action(sp.name+'を選ぶ',()=>confirm(sp.name+'を浜券'+price+'枚で買う',{kind:'buy',species:id}));
        else{
          const choices=element('div',null,'beach-choices');main.append(choices);
          for(const eatHere of [true,false])action(eatHere?'ここで食べる':'持ち帰る',()=>confirm(sp.name+'の塩焼きを浜券'+price+'枚で'+(eatHere?'食べる':'持ち帰る'),{kind:'order',species:id,eatHere},eatHere?options.onEat:null),choices);
        }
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
        action(it.icon+' '+it.name+' × '+n+' → 浜券'+reward+'枚',()=>confirm(it.name+'を1つ、浜券'+reward+'枚に交換する',{kind:'deliver',id}));
      }
      action('魚屋さんに戻る',()=>navigate('seller'));return;
    }
    if(page==='rps'){
      msg('魚屋さん「じゃん、けん……」。勝ったら浜券1枚。負けても減らないよ。');
      const opponent=Math.floor(Math.random()*3),choices=element('div',null,'beach-choices');main.append(choices);
      ['✊ グー','✌️ チョキ','✋ パー'].forEach((label,hand)=>action(label,change({kind:'rps',hand,opponent}),choices));return;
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
          }else button=action('身を切り分ける',change({kind:'cook',id,recipe},options.onServe));
          button.disabled=true;setTimeout(()=>{if(!closed&&revision===stamp)button.disabled=false;},650);
          action('調理をやめる',()=>navigate(recipe));
        });
      }
      return;
    }
    if(page==='rod'){
      if(!bag.rod){msg('ここで借りた竿は、砂浜・岬の磯・桟橋へ持って行けるよ。返すときはこのお店へ。');action('🎣 釣り竿を借りる（無料）',change({kind:'rod',borrow:true}));}
      else{
        msg('竿を持っているよ。魚影の見える水辺に立って「水面に糸を垂らす」を選ぼう。');
        action('竿を返す',()=>confirm('釣具店に貸し竿を返す',{kind:'rod',borrow:false}));
      }
    }
  }
  activeSheet=dialog;render();dialog.showModal();close.focus({preventScroll:true});return dialog;
}
