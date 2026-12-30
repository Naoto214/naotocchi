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
// The palm-side arrow draws the fish toward shore; the seaward arrow pays out
// line. Keep both targets at the same location from the first bite to landing.
function arrangeReel(ui){
  ui.panel.style.cssText+=';display:grid;grid-template-rows:minmax(1.4em,1fr) auto auto;gap:5px;align-content:stretch';
  ui.status.style.cssText='align-self:center;font-size:15px;line-height:1.25';
  ui.keys.style.cssText='display:grid;grid-template-columns:1fr 1fr auto;gap:7px;align-items:stretch';
}
function reelArrow(ui,arrow,label,activate){
  const button=ui.button(arrow,activate);
  button.setAttribute('aria-label',label);button.title=label;
  button.style.cssText+=';min-height:49px;font:700 32px/1 system-ui,sans-serif;padding:2px 8px;touch-action:none';
  return button;
}
function markArrow(button,recommended){
  button.setAttribute('data-recommended',String(recommended));
  button.style.background=recommended?'#155759':button.disabled?'#e3e9e3':'#fffdf6';
  button.style.color=recommended?'white':button.disabled?'#64736e':'#294844';
  button.style.border=recommended?'3px solid #0b3f44':'1px solid #8b9f95';
}
function stopReeling(ui,cancel){
  const stop=ui.button('やめる',cancel);
  stop.setAttribute('aria-label','釣りをやめる');stop.style.cssText+=';min-width:48px;padding:2px 8px';
}
// This label is anchored to the same projected water point as the live fish.
// It does not receive input. The lower arrows remain the only reel controls.
function waterCue(layer,events){
  const anchor=document.createElement('div'),tag=document.createElement('span');
  anchor.className='shore-water-cue';anchor.hidden=true;anchor.setAttribute('aria-hidden','true');
  anchor.style.cssText='position:absolute;left:0;top:0;width:0;height:0;pointer-events:none';
  tag.style.cssText='position:absolute;display:grid;grid-template-columns:auto auto;align-items:center;column-gap:3px;white-space:nowrap;padding:2px 6px 3px;border:1.5px solid #fff5dc;border-radius:9px;color:#fff9df;background:#153a41;font:700 12px/1.2 system-ui,sans-serif;box-shadow:0 1px 3px #172e32a6';
  const arrow=document.createElement('b'),caption=document.createElement('span');
  arrow.style.cssText='grid-row:span 2;font:700 21px/1 system-ui,sans-serif';
  const ns='http://www.w3.org/2000/svg';
  const line=document.createElementNS(ns,'svg'),strand=document.createElementNS(ns,'path');
  line.setAttribute('viewBox','0 0 32 9');line.setAttribute('height','8');line.setAttribute('width','32');
  line.style.cssText='justify-self:center';
  strand.setAttribute('fill','none');strand.setAttribute('stroke','#c8efdf');strand.setAttribute('stroke-width','2.1');strand.setAttribute('stroke-linecap','round');
  line.append(strand);tag.append(arrow,caption,line);anchor.append(tag);layer.prepend(anchor);
  let lastAction='',lastCaption='',bend=-1,side,below,drawnX,drawnY,enabled=false;
  let width=layer.clientWidth;
  window.addEventListener('resize',()=>{width=layer.clientWidth;},{signal:events});
  function describe(action,words,tension,urgent=false){
    enabled=!!action;
    if(!enabled){anchor.hidden=true;return;}
    const symbol=action==='ease'?'↑':'↓';
    const arrows=urgent?symbol+symbol:symbol;
    if(lastAction!==arrows){
      arrow.textContent=arrows;lastAction=arrows;
      tag.style.background=urgent?'#623823':'#153a41';
    }
    if(lastCaption!==words){caption.textContent=words;lastCaption=words;}
    // The strand droops when there is slack and pulls straight under load.
    // Quantise just the drawing; the simulation keeps its original precision.
    const curve=Math.round(8*(1-tension));
    if(bend!==curve){bend=curve;strand.setAttribute('d','M2 1 Q16 '+(curve*2+1)+' 30 1');}
  }
  function follow(point,actorX){
    if(!enabled || !point || point.z< -1 || point.z>1 || Math.abs(point.x)>1 || Math.abs(point.y)>1){
      anchor.hidden=true;return;
    }
    // Keep the fish uncovered and let the label grow inward at the edges.
    // Prefer the open water side, away from the angler, with a small
    // deadband so a swimmer crossing the centre does not flip the label.
    const leftRoom=(point.x+1)*width/2;
    const needed=26+lastAction.length*21+Math.max(32,lastCaption.length*12);
    const towardsRight=actorX==null?point.x<=(side ? .26 : .02):point.x-actorX>(side ? -.08 : .08);
    const right=leftRoom<needed || (width-leftRoom>=needed && towardsRight);
    const under=point.y>(below ? .49 : .64);
    if(right!==side){tag.style.left=right?'8px':'auto';tag.style.right=right?'auto':'8px';side=right;}
    if(under!==below){tag.style.top=under?'9px':'auto';tag.style.bottom=under?'auto':'9px';below=under;}
    const x=Math.round(5000*(1+point.x)),y=Math.round(5000*(1-point.y));
    if(x!==drawnX){anchor.style.left=x/100+'%';drawnX=x;}
    if(y!==drawnY){anchor.style.top=y/100+'%';drawnY=y;}
    if(anchor.hidden)anchor.hidden=false;
  }
  return {describe,follow};
}
export function watchFloat(wrap,hook,cancel,signal){
  const ui=fieldPanel(wrap,'浮きを見る'),life=bindLifetime(ui,signal,cancel);
  arrangeReel(ui);
  const water=waterCue(ui.layer,life.events);
  const legend=document.createElement('div');
  legend.textContent='↓ ひく　　 ↑ ゆるめる';legend.style.cssText='font-size:14px;color:#365651';
  ui.panel.insertBefore(legend,ui.keys);
  const lift=reelArrow(ui,'↓','ひく・巻く',hook);
  const ease=reelArrow(ui,'↑','糸をゆるめる',()=>{});
  lift.disabled=ease.disabled=true;markArrow(lift,false);markArrow(ease,false);
  stopReeling(ui,cancel);
  return {close:life.close,follow:water.follow,update(phase,nibble){
    const bite=phase==='bite';
    water.describe(bite?'wind':null,'ひく！',.85);
    const cue=bite?'浮きがしずんだ！　↓ でひこう':nibble||
      (phase==='approach'?'魚が近づいてきたよ。':'浮きがしずむまで待とう。');
    if(ui.status.textContent!==cue)ui.status.textContent=cue;
    if(lift.disabled===bite){lift.disabled=!bite;markArrow(lift,bite);}
  }};
}
function percentage(gauges,label,role){
  const gauge=document.createElement('div'),caption=document.createElement('div'),name=document.createElement('span'),number=document.createElement('strong');
  gauge.setAttribute('role',role);gauge.setAttribute('aria-label',label);
  gauge.setAttribute('aria-valuemin','0');gauge.setAttribute('aria-valuemax','100');
  caption.style.cssText='display:flex;align-items:baseline;justify-content:space-between;gap:3px;line-height:1.2;color:#2e4a47';
  name.textContent=label;number.style.cssText='white-space:nowrap;font-variant-numeric:tabular-nums;font-size:15px';
  caption.append(name,number);
  const track=document.createElement('div'),fill=document.createElement('div');
  track.style.cssText='height:6px;border-radius:4px;background:#d5ddd3;overflow:hidden;margin-top:2px';
  fill.style.cssText='height:100%;transform-origin:left';
  track.append(fill);gauge.append(caption,track);gauges.append(gauge);
  let previous=-1;
  return function paint(percent,color){
    if(previous===percent)return;previous=percent;
    number.textContent=percent+'%';gauge.setAttribute('aria-valuenow',String(percent));
    fill.style.background=color;fill.style.transform='scaleX('+percent/100+')';
  };
}
export function playLine(wrap,action,cancel,signal,assisted){
  const ui=fieldPanel(wrap,'魚とのやりとり'),life=bindLifetime(ui,signal,cancel);
  arrangeReel(ui);
  const water=waterCue(ui.layer,life.events);
  const gauges=document.createElement('div');
  gauges.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:left;font-size:14px';
  const approach=percentage(gauges,'引きよせ','progressbar'),strain=percentage(gauges,'糸のはり','meter');
  ui.panel.insertBefore(gauges,ui.keys);
  function control(arrow,label,kind){
    const button=reelArrow(ui,arrow,label,()=>action(kind,'tap'));let pointer=null,skipClick=false;
    button.onclick=e=>{e.stopPropagation();if(!skipClick||e.detail===0)action(kind,'tap');skipClick=false;};
    button.onpointerdown=e=>{
      if(!e.isPrimary)return;pointer=e.pointerId;skipClick=true;
      button.setPointerCapture?.(e.pointerId);action(kind,'down');
    };
    function end(e){if(pointer===e.pointerId){pointer=null;action(kind,'up');}}
    button.onpointerup=end;button.onpointercancel=end;button.onlostpointercapture=end;return button;
  }
  const wind=control('↓','ひく・巻く','wind'),ease=control('↑','糸をゆるめる','ease');stopReeling(ui,cancel);
  let lastHint='',lastControl='',lastRunning=null;
  return {close:life.close,follow:water.follow,update(fight){
    const action=fight.running?'ease':'wind';
    const continuing=fight.control===action;
    const words=continuing?(assisted?'そのまま':fight.held?'押したまま':'長おし'):
      fight.running?'ゆるめる':'ひく';
    water.describe(action,words,fight.tension,!continuing && (fight.running?fight.tension>=.76:fight.tension<=.27));
    const tension=Math.round(fight.tension*100);
    approach(Math.floor(fight.progress*100),'#1b7673');
    strain(tension,tension>=76?'#a44336':tension<=27?'#53699b':'#8d642a');
    if(lastRunning!==fight.running){
      markArrow(wind,!fight.running);markArrow(ease,fight.running);lastRunning=fight.running;
    }
    let hint;
    if(fight.running){
      hint=fight.control==='ease'?'↑ 糸をゆるめているよ':'↑ ゆるめよう　'+tackle[fight.id].run;
    }else if(fight.control==='wind'){
      hint=assisted?'↓ 巻いているよ。そのままでいいよ。':'↓ 巻いているよ。';
    }else{
      hint=tension<=27?'↓ ひこう　糸がゆるいよ':assisted?'↓ ひこう　魚がひと休み':'↓ 押してひこう　魚がひと休み';
    }
    if(lastHint!==hint){ui.status.textContent=hint;lastHint=hint;}
    if(lastControl!==fight.control){
      wind.setAttribute('aria-pressed',String(fight.control==='wind'));
      ease.setAttribute('aria-pressed',String(fight.control==='ease'));
      lastControl=fight.control;
    }
  }};
}
export function landingNotice(wrap,cancel,signal){
  const ui=fieldPanel(wrap,'魚を引き上げる'),life=bindLifetime(ui,signal,cancel);
  ui.status.textContent='引きよせ 100%　釣れたよ！';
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
