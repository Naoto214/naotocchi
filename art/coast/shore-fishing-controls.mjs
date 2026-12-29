import {tackle} from './fish-journal.mjs';

const panelStyle='box-sizing:border-box;width:100%;color:#233f41;background:#f7f3e8;border:1px solid #b5c6b8;border-radius:13px;padding:7px 9px;font:600 13px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 2px 7px #213a3320';
const buttonStyle='min-width:0;min-height:44px;border-radius:9px;border:1px solid #b0c0b4;border-bottom:3px solid #97aca2;background:#fffdf6;color:#294844;font:inherit;touch-action:manipulation;padding:4px 6px';
function fieldPanel(wrap,name){
  const layer=document.createElement('div');layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:5';wrap.append(layer);
  const panel=document.createElement('div');panel.style.cssText=panelStyle;
  panel.setAttribute('role','group');panel.setAttribute('aria-label',name);
  // A shadow can swim under the map, album or bag button. During an encounter
  // the whole water view belongs to aiming; the pad below owns the controls.
  const exploration=Array.from(wrap.querySelectorAll?.(':scope > button')||[],element=>({element,visibility:element.style.visibility,inert:element.inert}));
  for(const {element} of exploration){element.style.visibility='hidden';element.inert=true;}
  const row=wrap.parentElement?.querySelector('.mg-pad-row');
  const position=row?.style.position,minHeight=row?.style.minHeight;
  const padChildren=row?Array.from(row.children,element=>({element,hidden:element.style.visibility,inert:element.inert})):[];
  if(row){
    // Keep the actual walking pad in layout. Collapsing it between cast, bite and
    // fight makes the next button move under a thumb and changes the canvas framing.
    row.style.position='relative';row.style.minHeight='134px';
    for(const {element} of padChildren){element.style.visibility='hidden';element.inert=true;}
    panel.style.cssText+=';position:absolute;inset:0;z-index:6;pointer-events:auto;align-content:center';
    row.append(panel);
  }else{panel.style.cssText+=';position:absolute;bottom:0;left:0;pointer-events:auto';layer.append(panel);}
  const status=document.createElement('div');status.setAttribute('role','status');status.style.minHeight='1.4em';panel.append(status);
  const keys=document.createElement('div');keys.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(82px,44%),1fr));gap:5px;margin-top:5px';panel.append(keys);
  function button(label,run){
    const el=document.createElement('button');el.type='button';el.textContent=label;el.style.cssText=buttonStyle;
    el.onclick=e=>{e.stopPropagation();run();};keys.append(el);return el;
  }
  let closed=false;
  function close(){
    if(closed)return;closed=true;
    panel.remove();layer.remove();
    if(row){row.style.position=position;row.style.minHeight=minHeight;}
    for(const {element,visibility,inert} of exploration){element.style.visibility=visibility;element.inert=inert;}
    for(const {element,hidden,inert} of padChildren){element.style.visibility=hidden;element.inert=inert;}

  }
  return {layer,panel,status,keys,button,close};
}
function bindLifetime(ui,signal,cancel){
  const events=new AbortController();
  function close(){events.abort();ui.close();signal.removeEventListener('abort',close);}
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('section[aria-label="浜の写真帳"]'))cancel();},{signal:events.signal});
  signal.addEventListener('abort',close,{once:true});
  return {events:events.signal,close};
}
export function walkingTool(wrap,stow,start){
  const row=wrap?.parentElement?.querySelector('.mg-pad-actions');
  if(!row)return null;
  const btn=document.createElement('button');btn.type='button';btn.className='mg-tap-btn';btn.textContent='竿をしまう';
  btn.style.cssText='min-height:44px;color:#244e49';btn.onclick=stow;
  row.prepend(btn);
  let cast=null;
  if(start){
    cast=document.createElement('button');cast.type='button';cast.textContent='釣りをする';cast.hidden=true;
    cast.style.cssText='position:absolute;left:50%;bottom:8px;transform:translateX(-50%);z-index:4;min-height:44px;padding:3px 10px;border:1px solid #b7cec3;border-radius:16px;color:#fff9e9;background:#28595b';
    cast.onclick=start;wrap.append(cast);
  }
  const context=row.querySelector('#mgrTalk');
  return {shore(available){
    // A nearby shell, resident or counter keeps its ordinary contextual action.
    // The rod can still cast there without opening the bag a second time.
    if(cast)cast.hidden=!available||context?.textContent==='水面に糸を垂らす';
  },close(){btn.remove();cast?.remove();}};
}
export function aimLine(T,wrap,camera,waterAt,visibleShadow,drop,cancel,signal,options){
  const ui=fieldPanel(wrap,'水面をねらう'),life=bindLifetime(ui,signal,cancel);
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-2.2);
  const ndc=new T.Vector2(),hit=new T.Vector3(),project=new T.Vector3();
  let touch=null,selected=null,lastTrack=0;
  const marker=document.createElement('span');marker.hidden=true;marker.setAttribute('aria-hidden','true');
  marker.style.cssText='position:absolute;pointer-events:none;width:29px;height:17px;border:2px solid #fff0b5;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 2px #124b56bd,0 0 0 6px #fff1c42b';
  ui.layer.prepend(marker);
  function waterOnScreen(x,y){
    ray.setFromCamera(ndc.set(x,y),camera);
    return ray.ray.intersectPlane(plane,hit)?waterAt(hit.x,-hit.z):{error:'沖の水面を見てみよう。'};
  }
  function mark(target){
    selected=target;marker.hidden=!target;
    if(!target)return;
    project.set(target.x,2.2,-target.z).project(camera);
    marker.hidden=Math.abs(project.x)>.98||Math.abs(project.y)>.98||project.z<0||project.z>1;
    marker.style.left=(50+project.x*50)+'%';marker.style.top=(50-project.y*50)+'%';
  }
  function choose(target){
    if(target.error){ui.status.textContent=target.error;return;}
    mark(target);ui.status.textContent=target.key?'この魚影をねらうよ。「なげる」で糸を届けよう。':'この水面をねらうよ。よければ「なげる」。';
  }
  function find(){
    const f=visibleShadow();
    if(f){const target=waterAt(f.x,f.z);if(!target.error)target.key=f.key;choose(target);return;}
    const candidate=waterOnScreen(0,-.22);
    if(candidate.error){ui.status.textContent='魚影が見えないよ。景色をなぞって沖を向いてね。';return;}
    choose(candidate);
  }
  ui.status.textContent='魚影の少し先をタップして、「なげる」。';
  ui.button('なげる',()=>{
    if(!selected){find();if(!selected)return;}
    let target=selected;
    if(selected.key){const f=visibleShadow(selected.key);if(f){const fresh=waterAt(f.x,f.z);if(!fresh.error)target=fresh;}}
    drop(target);
  });
  ui.button('魚影をさがす',find);
  const assist=ui.button('',()=>{options.assisted=!options.assisted;refreshHelp();});
  function refreshHelp(){
    assist.textContent='おたすけ '+(options.assisted?'入':'切');assist.setAttribute('aria-pressed',String(options.assisted));
    assist.title=options.assisted?'広い合わせ時間。ボタンは一回押して切り替えるよ。':'魚に合わせてボタンを押すあいだ巻くよ。';
  }
  refreshHelp();ui.button('釣りをやめる',cancel);
  wrap.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||ui.panel.contains(e.target))return;
    touch=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },{capture:true,signal:life.events});
  wrap.addEventListener('pointercancel',()=>{touch=null;},{capture:true,signal:life.events});
  wrap.addEventListener('pointerup',e=>{
    const start=touch;touch=null;
    if(!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;
    const r=wrap.getBoundingClientRect();choose(waterOnScreen(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height));
  },{capture:true,signal:life.events});
  return {close:life.close,follow(now){
    if(!selected||now-lastTrack<90)return;lastTrack=now;
    const f=selected.key&&visibleShadow(selected.key);
    if(f){selected.x=f.x;selected.z=f.z;}
    mark(selected);
  }};
}
export function watchFloat(wrap,hook,cancel,signal){
  const ui=fieldPanel(wrap,'浮きを見る'),life=bindLifetime(ui,signal,cancel);
  const lift=ui.button('ひく・巻く',hook);ui.button('釣りをやめる',cancel);
  return {close:life.close,update(phase,nibble){
    const bite=phase==='bite';
    const cue=bite?'浮きが沈んだ！　いま、ひく！':nibble||
      (phase==='approach'?'魚が近づいた。浮きが沈むまで待とう。':'浮きを見よう。あわてず待ってね。');
    if(ui.status.textContent!==cue){ui.status.textContent=cue;lift.style.background=bite?'#ffe19a':'#fffdf6';}
  }};
}
export function playLine(wrap,action,cancel,signal,assisted){
  const ui=fieldPanel(wrap,'魚とのやりとり'),life=bindLifetime(ui,signal,cancel);
  const tension=document.createElement('div'),filled=document.createElement('span'),read=document.createElement('span');
  tension.style.cssText='height:6px;background:#c3d2c9;border-radius:4px;overflow:hidden;margin:4px 2px';
  filled.style.cssText='display:block;height:100%;background:#478980;transform-origin:left;transition:transform .1s linear';
  read.style.cssText='font-size:12px;color:#455c57;font-variant-numeric:tabular-nums';
  tension.append(filled);ui.panel.insertBefore(tension,ui.keys);ui.panel.insertBefore(read,ui.keys);
  function control(label,kind){
    const button=ui.button(label,()=>action(kind,'tap'));let pointer=null,skipClick=false;
    button.onclick=e=>{e.stopPropagation();if(!skipClick||e.detail===0)action(kind,'tap');skipClick=false;};
    button.onpointerdown=e=>{
      if(!e.isPrimary)return;pointer=e.pointerId;skipClick=true;
      button.setPointerCapture?.(e.pointerId);action(kind,'down');
    };
    function end(e){if(pointer===e.pointerId){pointer=null;action(kind,'up');}}
    button.onpointerup=end;button.onpointercancel=end;button.onlostpointercapture=end;return button;
  }
  const wind=control('ひく・巻く','wind'),ease=control('糸をゆるめる','ease');ui.button('釣りをやめる',cancel);
  let lastHint='',lastControl='';
  return {close:life.close,update(fight){
    const tight=fight.tension>.76,loose=fight.tension<.27;
    const hint=fight.running?tackle[fight.id].run+'！　糸をゆるめよう。':
      loose?'糸がたるんだよ。巻いて近づけよう。':'魚がひと休み。いま巻こう。';
    if(lastHint!==hint){ui.status.textContent=hint;lastHint=hint;}
    const fraction=Math.min(99,Math.floor(fight.progress*100)),strain=Math.round(fight.tension*100);
    const text='糸の張り '+strain+'％　岸まで あと'+(100-fraction)+'％'+(assisted?'　押すと切り替え':'　押している間 巻く');
    if(read.textContent!==text){read.textContent=text;filled.style.transform='scaleX('+fight.tension+')';filled.style.background=tight?'#b44d3d':loose?'#6a80ab':'#478980';}
    if(lastControl===fight.control)return;lastControl=fight.control;
    for(const [b,k] of [[wind,'wind'],[ease,'ease']]){
      const on=fight.control===k;
      b.style.background=on?'#205f5d':'#fffdf6';b.style.color=on?'#fff9e9':'#294844';b.setAttribute('aria-pressed',String(on));
    }
  }};
}
export function landingNotice(wrap,cancel,signal){
  const ui=fieldPanel(wrap,'魚を引き上げる'),life=bindLifetime(ui,signal,cancel);
  ui.status.textContent='釣れた！　魚を引き上げているよ。';
  ui.button('散歩をつづける',cancel);
  return {close:life.close};
}
export function showCatch(wrap,name,cm,receipt,again,walk,photo,signal){
  const ui=fieldPanel(wrap,'釣った魚'),life=bindLifetime(ui,signal,walk);
  const record=receipt.firstCatch?'初めての一尾！':receipt.newBest?'自己最高を更新！':'また会えたね';
  ui.status.textContent=record+'　'+name+'　'+cm+' cm';
  ui.status.style.cssText+=';font-size:17px;color:#255951';
  const entry=document.createElement('div');entry.style.cssText='font-size:12px;color:#45615c';
  entry.textContent='魚図鑑 '+(receipt.firstCatch?'新しく登録':'記録ずみ')+'　'+(receipt.count??1)+'尾目　自己最高 '+(receipt.best??cm)+' cm';
  ui.panel.insertBefore(entry,ui.keys);
  ui.button('写真に残す',photo);ui.button('もう一度なげる',again);ui.button('散歩をつづける',walk);
  return {close:life.close};
}
