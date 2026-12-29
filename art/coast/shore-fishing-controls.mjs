import {tackle} from './fish-journal.mjs';

const panelStyle='background:#193e40ed;color:#fffaf0;padding:7px 10px;border:1px solid #adcec2;border-radius:12px;max-width:100%;box-sizing:border-box;box-shadow:0 2px 8px #1235;font:600 13px/1.4 system-ui,sans-serif;text-align:center;pointer-events:auto';
function fieldPanel(wrap,name){
  const layer=document.createElement('div');
  layer.setAttribute('role','dialog');layer.setAttribute('aria-label',name);
  layer.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;display:flex;align-items:flex-start;justify-content:center;padding:5px 4px';
  const panel=document.createElement('div');panel.style.cssText=panelStyle;layer.append(panel);wrap.append(layer);
  const status=document.createElement('div');panel.append(status);
  function button(label,run){
    const el=document.createElement('button');el.type='button';el.textContent=label;
    el.style.cssText='background:#fff1cf;color:#244843;border:0;border-radius:7px;margin:4px 2px 0;padding:2px 10px;min-height:44px;font:inherit;touch-action:manipulation';
    el.onclick=e=>{e.stopPropagation();run();};panel.append(el);return el;
  }
  return {layer,panel,status,button};
}

export function aimLine(T,wrap,camera,waterAt,visibleShadow,drop,cancel,signal){
  const ui=fieldPanel(wrap,'水面をねらう');
  ui.status.textContent='魚影のそばの水面をタップ。なぞると見回せるよ。';
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-2.2);
  const ndc=new T.Vector2(),hit=new T.Vector3(),scope=new AbortController();
  let touch=null,selected=null,lastTrack=0,castAhead=false;
  const marker=document.createElement('span');marker.hidden=true;marker.setAttribute('aria-hidden','true');
  marker.style.cssText='position:absolute;pointer-events:none;width:31px;height:22px;border:1.5px dashed #ffe6a9;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 1px #163c4690';
  ui.layer.prepend(marker);
  function pointAt(f){
    selected=f;marker.hidden=!f;
    if(f){marker.style.left=(f.u*100)+'%';marker.style.top=(f.v*100)+'%';}
  }
  function waterOnScreen(x,y){
    ray.setFromCamera(ndc.set(x,y),camera);
    return ray.ray.intersectPlane(plane,hit)?waterAt(hit.x,-hit.z):{error:'沖の水面を見てみよう。'};
  }
  function resetGuide(){
    pointAt(null);castAhead=!waterOnScreen(0,-.22).error;
    assist.textContent=castAhead?'正面へ垂らす':'魚影をさがす';
    ui.status.textContent=castAhead?'魚影は見えないけれど、正面の水面で待てるよ。':'沖のほうを見回して、もう一度さがしてね。';
  }
  function at(x,y){
    const target=waterOnScreen(x,y);
    if(target.error){ui.status.textContent=target.error;return;}
    drop(target);
  }
  const assist=ui.button('魚影をさがす',()=>{
    if(castAhead){castAhead=false;assist.textContent='魚影をさがす';at(0,-.22);return;}
    if(selected){
      const f=visibleShadow(selected.key);
      if(!f){resetGuide();return;}
      const target=waterAt(f.x,f.z);
      if(target.error){resetGuide();return;}
      drop(target);return;
    }
    const f=visibleShadow();
    if(!f){resetGuide();return;}
    pointAt(f);assist.textContent='この魚影に垂らす';
    ui.status.textContent='点線の中を魚が泳いでいるよ。';
  });
  ui.button('やめる',cancel);
  wrap.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||ui.panel.contains(e.target))return;
    touch=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },{capture:true,signal:scope.signal});
  wrap.addEventListener('pointercancel',()=>{touch=null;},{capture:true,signal:scope.signal});
  wrap.addEventListener('pointerup',e=>{
    const start=touch;touch=null;
    if(!start||start.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>8){
      if(castAhead){
        castAhead=false;assist.textContent='魚影をさがす';ui.status.textContent='泳いでいる影をさがしてみよう。';
      }
      return;
    }
    const r=wrap.getBoundingClientRect();
    at(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  },{capture:true,signal:scope.signal});
  const esc=e=>{if(e.key==='Escape')cancel();};
  window.addEventListener('keydown',esc,{signal:scope.signal});
  const close=()=>{scope.abort();ui.layer.remove();signal.removeEventListener('abort',close);};
  signal.addEventListener('abort',close,{once:true});
  return {close,follow(now){
    if(!selected || now-lastTrack<110)return;
    lastTrack=now;const f=visibleShadow(selected.key);
    if(f)pointAt(f);else resetGuide();
  }};
}

export function watchFloat(wrap,hook,cancel,signal){
  const ui=fieldPanel(wrap,'浮きを見る');
  ui.status.setAttribute('role','status');
  const lift=ui.button('浮きが沈んだ！ 竿を立てる',hook);lift.hidden=true;
  ui.button('糸をしまう',cancel);
  function close(){ui.layer.remove();window.removeEventListener('keydown',escape);signal.removeEventListener('abort',close);}
  function escape(e){if(e.key==='Escape')cancel();}
  window.addEventListener('keydown',escape);
  signal.addEventListener('abort',close,{once:true});
  return {close,update(phase,nibble){
    const bite=phase==='bite';
    const cue=bite?'今だよ。ゆっくりで大丈夫。':nibble||
      (phase==='approach'?'魚が近づいた。浮きの先を見てね。':'浮きが沈むまで待とう。');
    if(ui.status.textContent!==cue)ui.status.textContent=cue;
    if(lift.hidden===bite)lift.hidden=!bite;
  }};
}

export function playLine(wrap,action,cancel,signal){
  const ui=fieldPanel(wrap,'魚とのやりとり');
  const message=document.createElement('div');message.setAttribute('role','status');ui.panel.prepend(message);
  const gauges=document.createElement('div');gauges.style.cssText='display:flex;gap:2px;margin:3px 0 1px;height:4px';
  ui.status.before(gauges);
  function gauge(color){
    const track=document.createElement('span'),fill=document.createElement('span');
    track.style.cssText='flex:1;overflow:hidden;background:#8ea9a061;border-radius:3px';
    fill.style.cssText='display:block;height:100%;transform-origin:left;transition:transform .2s;background:'+color;
    track.append(fill);gauges.append(track);return fill;
  }
  const tensionFill=gauge('#eab47b'),reachFill=gauge('#87d6bd');
  ui.status.style.cssText='font-size:12px;font-variant-numeric:tabular-nums;color:#eef2e5';
  const wind=ui.button('糸を巻く',()=>action('wind')),ease=ui.button('糸を送る',()=>action('ease'));
  const stow=ui.button('糸をしまう',cancel);
  stow.style.cssText+=';background:transparent;color:#e5ede7;text-decoration:underline;font-size:12px;padding-inline:5px';
  const esc=e=>{if(e.key==='Escape')cancel();};
  window.addEventListener('keydown',esc);
  function close(){ui.layer.remove();window.removeEventListener('keydown',esc);signal.removeEventListener('abort',close);}
  signal.addEventListener('abort',close,{once:true});
  return {close,update(fight,running){
    const tension=Math.round(fight.tension*100),reach=Math.min(99,Math.floor(fight.progress*100));
    const stat='糸の張り '+tension+'％　引き寄せ '+reach+'％';
    const tight=fight.tension>.64,send=running||tight;
    const cue=running?tackle[fight.id].run+'。糸を送ろう。':
      tight?'竿がしなる。少し糸を送ろう。':'浮きが落ち着いた。糸を巻こう。';
    if(stat!==ui.status.textContent){
      ui.status.textContent=stat;tensionFill.style.transform='scaleX('+fight.tension+')';reachFill.style.transform='scaleX('+fight.progress+')';
      tensionFill.style.background=tight?'#f39a79':'#edc58a';
    }
    if(cue!==message.textContent){
      message.textContent=cue;
      for(const [button,suggested] of [[wind,!send],[ease,send]]){
        button.style.background=suggested?'#e2f0bb':'#f0eee4';
        button.style.boxShadow=suggested?'inset 0 -3px #94ae6e':'none';
      }
    }
  }};
}
