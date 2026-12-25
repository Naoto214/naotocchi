// Only the private playroom's opt-in measurement URL loads this script.
// Keep records on this device. No telemetry, downloads or gameplay writes.
(() => {
  'use strict';
  const key='meguru-expedition:device-samples:v1';
  function previous(){
    try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.slice(-6):[];}
    catch{return [];}
  }
  function attach(run){
    const host=document.querySelector('.mgr-wrap');
    if(!host)return;
    const panel=document.createElement('div');
    panel.style.cssText='position:absolute;top:8px;right:8px;z-index:8;max-width:min(82%,24rem);text-align:right;font:13px/1.5 system-ui';
    const toggle=document.createElement('button');
    toggle.type='button';toggle.textContent='端末の描画を計測';
    const output=document.createElement('section');
    output.hidden=true;output.style.cssText='margin-top:4px;padding:9px;text-align:left;border-radius:9px;color:#193d40;background:#fffaef;box-shadow:0 2px 8px #26353044';
    const status=document.createElement('div');status.setAttribute('role','status');
    const start=document.createElement('button');start.type='button';start.textContent='30秒測る';
    const history=document.createElement('div');
    output.append(status,start,history);panel.append(toggle,output);host.appendChild(panel);
    let rows=previous(),active=false;
    function renderHistory(){
      history.replaceChildren();
      for(const r of rows.slice(-3).reverse()){
        const p=document.createElement('p');p.textContent=r.date+'　'+r.mode+'　'+r.fps+' fps　遅い側5%の境界 '+r.p95+' ms';
        p.title=r.viewport+'／描画倍率 '+r.dpr;history.appendChild(p);
      }
    }
    status.textContent='魚市場からいつもどおり歩いてください。結果はこのブラウザに保存します。';
    toggle.onclick=()=>{output.hidden=!output.hidden;};
    start.onclick=()=>{
      if(active)return;
      const renderer=run.renderer;
      if(!renderer.is3D || !renderer.stats3d()?.panorama){status.textContent='魚市場の風景が読み込まれてから計測できます。';return;}
      active=true;output.hidden=true;start.disabled=true;
      let prevTime=performance.now(),elapsed=0,frames=0,prevCounter=renderer.frames3d(),sinceDraw=0,displayed=-1;
      const intervals=[];
      function resetClock(){prevTime=performance.now();prevCounter=renderer.frames3d();sinceDraw=0;}
      document.addEventListener('visibilitychange',resetClock);
      function finish(message){
        active=false;start.disabled=false;document.removeEventListener('visibilitychange',resetClock);
        toggle.textContent='端末の描画を計測';status.textContent=message;output.hidden=false;
      }
      function tick(t){
        if(!panel.isConnected || !run.running){finish('散歩が終了したため計測を中断しました。');return;}
        if(document.hidden || run.mapOpen){resetClock();requestAnimationFrame(tick);return;}
        const dt=Math.max(0,t-prevTime),counter=renderer.frames3d();prevTime=t;elapsed+=dt;sinceDraw+=dt;
        const delta=counter-prevCounter;prevCounter=counter;
        if(delta>0){frames+=delta;intervals.push(sinceDraw/delta);sinceDraw=0;}
        const remaining=Math.max(0,Math.ceil((30000-elapsed)/1000));
        if(displayed!==remaining){toggle.textContent='計測中　'+remaining+'秒';displayed=remaining;}
        if(elapsed<30000){requestAnimationFrame(tick);return;}
        if(!frames){finish('3D描画を検出できませんでした。');return;}
        intervals.sort((a,b)=>a-b);
        rows=rows.concat({date:new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}),
          mode:new URLSearchParams(location.search).get('coastLight')==='baked'?'軽量':'標準',
          fps:Math.round(frames*1e4/elapsed)/10,p95:Math.round(intervals[Math.ceil(intervals.length*.95)-1]),
          dpr:renderer.stats3d()?.pixelRatio,viewport:innerWidth+'×'+innerHeight}).slice(-6);
        try{localStorage.setItem(key,JSON.stringify(rows));}catch{/* Keep in-memory results available. */}
        finish('計測できました。fps は実際に3Dを描いた回数から算出しています。');renderHistory();
      }
      requestAnimationFrame(tick);
    };
    renderHistory();
  }
  const started=performance.now();
  function boot(){
    if(window.__meguruRun?.renderer?.is3D){attach(window.__meguruRun);return;}
    if(performance.now()-started<120000)setTimeout(boot,300);
  }
  boot();
})();
