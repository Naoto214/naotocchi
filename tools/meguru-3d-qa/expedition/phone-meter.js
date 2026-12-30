// Only the private playroom's opt-in measurement URL loads this script.
// Keep records on this device. No telemetry, downloads or gameplay writes.
(() => {
  'use strict';
  const key='meguru-expedition:device-samples:v1';
  function previous(){
    try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.slice(-6):[];}
    catch{return [];}
  }
  // Queue at most one elapsed-time query. Only read QUERY_RESULT after the
  // driver reports it available; a disjoint or lost context invalidates it.
  function frameSampler(isPaused,onInterrupt){
    let gl,ext,pending=null,open=false,nextQuery=0,paused=false,disjoints=0;
    let frames=0,prep=0,submit=0,calls=0,triangles=0,minDpr=Infinity,maxDpr=0;
    let gpuMs=0,gpuSamples=0;
    let lastDrawTime=null;
    const frameGaps=[];
    function discard(){
      if(pending && !gl.isContextLost()){
        if(open)gl.endQuery(ext.TIME_ELAPSED_EXT);
        gl.deleteQuery(pending);
      }
      pending=null;open=false;
    }
    function poll(){
      if(!ext || gl.isContextLost())return;
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){disjoints++;discard();return;}
      if(pending && !open && gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)){
        const ns=gl.getQueryParameter(pending,gl.QUERY_RESULT);
        if(ns>0){gpuMs+=ns/1e6;gpuSamples++;}
        discard();
      }
    }
    const rounded=x=>Math.round(x*100)/100;
    return {
      connect(context){
        gl=context;
        try{ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{ext=null;}
      },
      before(now){
        paused=isPaused();
        if(paused){lastDrawTime=null;return;}
        if(lastDrawTime!==null && now>lastDrawTime)frameGaps.push(now-lastDrawTime);
        lastDrawTime=now;
        if(!ext || now<nextQuery || gl.isContextLost())return;
        nextQuery=now+500;poll();
        if(!pending && !gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
          pending=gl.createQuery();
          if(pending){gl.beginQuery(ext.TIME_ELAPSED_EXT,pending);open=true;}
        }
      },
      after(prepMs,submitMs,info,dpr){
        if(open){if(!gl.isContextLost())gl.endQuery(ext.TIME_ELAPSED_EXT);open=false;}
        if(paused)return;
        frames++;prep+=prepMs;submit+=submitMs;calls+=info.calls;triangles+=info.triangles;
        minDpr=Math.min(minDpr,dpr);maxDpr=Math.max(maxDpr,dpr);
      },
      interrupt:onInterrupt,
      resetClock(){lastDrawTime=null;},
      finish(){
        poll();discard();
        if(!frames)return null;
        frameGaps.sort((a,b)=>a-b);
        const count=frameGaps.length;
        const percentageWithin=ms=>Math.round(100*frameGaps.filter(gap=>gap<=ms).length/count);
        const pacing=count?{intervals:count,within34ms:percentageWithin(34),within17ms:percentageWithin(17),
          over100ms:frameGaps.filter(gap=>gap>100).length,p95Ms:rounded(frameGaps[Math.ceil(count*.95)-1])}:null;
        return {frames,prepareMs:rounded(prep/frames),renderMs:rounded(submit/frames),
          calls:Math.round(calls/frames),triangles:Math.round(triangles/frames),pacing,
          minDpr,maxDpr,gpuSupported:!!ext,gpuSamples,gpuMs:gpuSamples?rounded(gpuMs/gpuSamples):null,disjoints};
      }
    };
  }
  function attach(run){
    const host=document.querySelector('.mgr-wrap');
    if(!host)return;
    const panel=document.createElement('div');
    panel.style.cssText='position:absolute;top:8px;right:8px;z-index:8;max-width:min(82%,24rem);text-align:right;font:13px/1.5 system-ui';
    const toggle=document.createElement('button');
    toggle.type='button';toggle.textContent='端末の描画を計測';
    const output=document.createElement('section');
    output.hidden=true;output.style.cssText='margin-top:4px;padding:9px;max-height:min(55vh,28rem);overflow:auto;text-align:left;border-radius:9px;color:#193d40;background:#fffaef;box-shadow:0 2px 8px #26353044';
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
        const m=r.frame;
        if(!m)continue;
        const mode=m.gpuSamples?m.gpuMs+' ms（'+m.gpuSamples+'回）':m.gpuSupported?'有効サンプルなし':'未対応';
        const detail=document.createElement('div');detail.style.cssText='margin-bottom:6px';
        detail.textContent='1描画平均　'+m.calls+' 呼出／'+m.triangles.toLocaleString('ja-JP')+' 三角形　倍率 '+m.minDpr+(m.maxDpr===m.minDpr?'':'〜'+m.maxDpr)+
          '　3D準備 '+m.prepareMs+' ms　render呼出 '+m.renderMs+' ms　GPU '+mode+(m.disjoints?'　GPU時計リセット '+m.disjoints+'回':'');
        history.appendChild(detail);
        if(m.pacing){
          const cadence=document.createElement('div');
          cadence.textContent='実際の描画間隔　34 ms以内 '+m.pacing.within34ms+'%　17 ms以内 '+m.pacing.within17ms+
            '%　100 msを超えた回数 '+m.pacing.over100ms+'回';
          history.appendChild(cadence);
        }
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
      let detach,frame=null,stopped=false;
      const sampler=frameSampler(()=>document.hidden||run.mapOpen,()=>finish('描画が終了したため計測を中断しました。'));
      detach=renderer.measureFrames?.(sampler);
      const pageExit=()=>finish('計測を中断しました。');
      window.addEventListener('pagehide',pageExit,{once:true});
      function resetClock(){prevTime=performance.now();prevCounter=renderer.frames3d();sinceDraw=0;sampler.resetClock();}
      document.addEventListener('visibilitychange',resetClock);
      function finish(message){
        if(stopped)return;
        stopped=true;active=false;start.disabled=false;document.removeEventListener('visibilitychange',resetClock);
        window.removeEventListener('pagehide',pageExit);
        if(detach){detach();detach=null;frame=sampler.finish();}
        toggle.textContent='端末の描画を計測';status.textContent=message;output.hidden=false;
      }
      function tick(t){
        if(stopped)return;
        if(!panel.isConnected || !run.running){finish('散歩が終了したため計測を中断しました。');return;}
        if(document.hidden || run.mapOpen){resetClock();requestAnimationFrame(tick);return;}
        const dt=Math.max(0,t-prevTime),counter=renderer.frames3d();prevTime=t;elapsed+=dt;sinceDraw+=dt;
        const delta=counter-prevCounter;prevCounter=counter;
        if(delta>0){frames+=delta;intervals.push(sinceDraw/delta);sinceDraw=0;}
        const remaining=Math.max(0,Math.ceil((30000-elapsed)/1000));
        if(displayed!==remaining){toggle.textContent='計測中　'+remaining+'秒';displayed=remaining;}
        if(elapsed<30000){requestAnimationFrame(tick);return;}
        if(!frames){finish('3D描画を検出できませんでした。');return;}
        finish('計測できました。fps は実際に3Dを描いた回数から算出しています。');
        intervals.sort((a,b)=>a-b);
        rows=rows.concat({date:new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}),
          mode:new URLSearchParams(location.search).get('coastLight')==='baked'?'軽量':'標準',
          fps:Math.round(frames*1e4/elapsed)/10,p95:Math.round(frame?.pacing?.p95Ms ?? intervals[Math.ceil(intervals.length*.95)-1]),
          frame,dpr:renderer.stats3d()?.pixelRatio,viewport:innerWidth+'×'+innerHeight}).slice(-6);
        try{localStorage.setItem(key,JSON.stringify(rows));}catch{/* Keep in-memory results available. */}
        renderHistory();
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
