const panelStyle='background:#193e40ed;color:#fffaf0;padding:7px 10px;border:1px solid #adcec2;border-radius:12px;box-shadow:0 2px 8px #1235;font:600 13px/1.4 system-ui,sans-serif;text-align:center;pointer-events:auto';
function fieldPanel(wrap,name){
  const layer=document.createElement('div');
  layer.setAttribute('role','dialog');layer.setAttribute('aria-label',name);
  layer.style.cssText='position:absolute;inset:0;z-index:9;pointer-events:none;display:flex;align-items:flex-start;justify-content:center;padding:5px 4px';
  const panel=document.createElement('div');panel.style.cssText=panelStyle;layer.append(panel);wrap.append(layer);
  const status=document.createElement('div');panel.append(status);
  function button(label,run){
    const el=document.createElement('button');el.type='button';el.textContent=label;
    el.style.cssText='background:#fff1cf;color:#244843;border:0;border-radius:7px;margin:4px 2px 0;padding:2px 10px;min-height:40px;font:inherit;touch-action:manipulation';
    el.onclick=e=>{e.stopPropagation();run();};panel.append(el);return el;
  }
  return {layer,panel,status,button};
}

export function aimLine(T,wrap,camera,waterAt,drop,cancel,signal){
  const ui=fieldPanel(wrap,'水面をねらう');
  ui.status.textContent='魚影のそばの水面をタップ。なぞると見回せるよ。';
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-2.2);
  const ndc=new T.Vector2(),hit=new T.Vector3(),scope=new AbortController();
  let touch=null;
  function at(x,y){
    ray.setFromCamera(ndc.set(x,y),camera);
    if(!ray.ray.intersectPlane(plane,hit)){ui.status.textContent='魚が泳いでいる水面を見てみよう。';return;}
    const target=waterAt(hit.x,-hit.z);
    if(target.error){ui.status.textContent=target.error;return;}
    drop(target);
  }
  ui.button('正面へ垂らす',()=>at(0,-.22));ui.button('やめる',cancel);
  wrap.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||ui.panel.contains(e.target))return;
    touch=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  },{capture:true,signal:scope.signal});
  wrap.addEventListener('pointercancel',()=>{touch=null;},{capture:true,signal:scope.signal});
  wrap.addEventListener('pointerup',e=>{
    const start=touch;touch=null;
    if(!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)return;
    const r=wrap.getBoundingClientRect();
    at(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  },{capture:true,signal:scope.signal});
  const esc=e=>{if(e.key==='Escape')cancel();};
  window.addEventListener('keydown',esc,{signal:scope.signal});
  const close=()=>{scope.abort();ui.layer.remove();signal.removeEventListener('abort',close);};
  signal.addEventListener('abort',close,{once:true});return close;
}

export function playLine(wrap,action,cancel,signal){
  const ui=fieldPanel(wrap,'魚とのやりとり');
  const message=document.createElement('div');message.setAttribute('role','status');ui.panel.append(message);
  ui.button('糸を巻く',()=>action('wind'));ui.button('糸を送る',()=>action('ease'));ui.button('糸をしまう',cancel);
  const esc=e=>{if(e.key==='Escape')cancel();};
  window.addEventListener('keydown',esc);
  function close(){ui.layer.remove();window.removeEventListener('keydown',esc);signal.removeEventListener('abort',close);}
  signal.addEventListener('abort',close,{once:true});
  return {close,update(fight,running){
    const tension=Math.round(fight.tension*10)*10,reach=Math.round(fight.progress*10)*10;
    const stat='糸の張り '+tension+'％　引き寄せ '+reach+'％';
    const cue=running?'魚が走った！ 糸を送ろう。':'魚がひと休み。糸を巻こう。';
    if(stat!==ui.status.textContent)ui.status.textContent=stat;
    if(cue!==message.textContent)message.textContent=cue;
  }};
}
