"""Measure real touch-pad recovery and scene retention after both ferry landings."""
import argparse
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from harbor_soak import ROOT, URL, POSE

INIT = """()=>{
 const counts={};const live={};const resources=new WeakMap(),contexts=new WeakSet();
 window.portProbe={counts,live,contexts:0,lost:0,restored:0,frames:0};
 const q=portProbe;
 document.addEventListener('pointermove',e=>{
   const row=q.leg;
   if(row?.captureMove && e.pointerType==='touch' && !row.pointerDelivered)row.pointerDelivered=performance.now();
 },true);
 const walking=gl=>gl.canvas.className==='meguru-3d-canvas' && gl.canvas.closest('.mgr-wrap');
 for(const kind of ['Texture','Buffer','Program','Framebuffer','Renderbuffer','VertexArray']){
   q.live[kind]=0;q.counts[kind]={create:0,release:0};
   for(const cmd of ['create','delete']){
     const method=cmd+kind,proto=WebGL2RenderingContext.prototype,original=proto[method];
     proto[method]=function(...args){
       const value=original.apply(this,args);
       if(cmd==='create' && value && walking(this)){
         if(!contexts.has(this)){contexts.add(this);q.contexts++;}
         resources.set(value,kind);counts[kind].create++;live[kind]++;
       }else if(cmd==='delete' && args[0] && resources.delete(args[0])){
         counts[kind].release++;live[kind]--;
       }
       return value;
     };
   }
 }
 document.addEventListener('webglcontextlost',()=>q.lost++,true);
 document.addEventListener('webglcontextrestored',()=>q.restored++,true);
 q.after=(renderer,world,view)=>{
   q.renderer=renderer;q.frames++;
   const row=q.leg;if(!row || row.dest!==world.regionId)return;
   const t=performance.now();
   if(!row.destinationRender)row.destinationRender=t;
   if(row.disembark && !view.sailing){
     if(!row.firstGroundRender)row.firstGroundRender=t;
     if(!row.controls && !document.querySelector('#mgrMap')?.disabled)row.controls=t;
     const p=window.__meguruRun?.player;
     if(row.pointerDelivered && !row.firstMotion && p &&
       Math.hypot(p.x-row.fromXZ[0],p.z-row.fromXZ[1])>5)row.firstMotion=t;
     if(!row.groundReady && (world.regionId!=='sea'||window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'))row.groundReady=t;
   }
 };
}"""
START="""([dest,origin])=>{
 const q=portProbe,r=__meguruRun,row=q.leg={dest,origin},boat=dest==='sea'?'本土行きのふねに のる':'島行きのふねに のる';
 function tick(){
   const b=document.querySelector('#mgrTalk');
   if(b && !b.disabled && !b.hidden && !b.classList.contains('hidden') && b.getClientRects().length){
     const name=b.textContent.trim(),t=performance.now();
     if(!row.board && name===boat){row.board=t;b.click();}
     else if(row.board && !row.skip && name==='入港まで スキップ'){row.skip=t;b.click();}
     else if(row.skip && !row.disembark && name==='桟橋へ おりる'){row.docked=t;row.disembark=performance.now();b.click();row.landing=[r.player.x,r.player.z];}
   }
   if(row.disembark && row.groundReady && r.world.regionId===dest && !document.querySelector('#mgrMap').disabled){
     row.walkReady=performance.now();return;
   }
   requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}"""
SNAP="""()=>{const q=portProbe,gl=q.renderer?.info;return {region:__meguruRun.world.regionId,live:q.live,allocations:q.counts,
 contexts:q.contexts,contextLost:q.lost,contextRestored:q.restored,frames:q.frames,walkingCanvases:document.querySelectorAll('.mgr-wrap canvas.meguru-3d-canvas').length,
 connectedCanvases:document.querySelectorAll('canvas').length,geometry:gl?.memory.geometries,textures:gl?.memory.textures,
 programs:gl?.programs.length,draws:gl?.render.calls,triangles:gl?.render.triangles,renderer3d:__meguruRun.renderer.is3D}}"""

def run(page,cdp,origin,result,out,trips,early):
    def save():
        temp=out.with_suffix('.tmp');temp.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');temp.replace(out)
    def snap():
        row=page.evaluate(SNAP);mem=cdp.send('Runtime.getHeapUsage')
        row.update(heapBytes=mem['usedSize'],heapCapacity=mem['totalSize'],dom=cdp.send('Memory.getDOMCounters'))
        return row
    base=origin+URL+'&coastHinterland=1&coastCity=1&coastValley=1&coastRainshadow=1&coastOuterPort=1&coastShipyard=1&coastFishing=shoal'
    page.goto(base,wait_until='domcontentloaded',timeout=180000)
    page.wait_for_function("window.__meguruRun?.renderer.is3D && window.portProbe?.renderer && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",timeout=210000)
    page.evaluate(POSE,'landing')
    page.wait_for_timeout(1800)
    cdp.send('HeapProfiler.collectGarbage')
    result['initial']=snap()
    result['gpu']=page.evaluate("""()=>{const gl=portProbe.renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}""")
    save();print('Prepared at mainland berth',flush=True)
    for i in range(trips):
        sea=i%2==1;dest='sea' if sea else 'jungle';source='jungle' if sea else 'sea'
        entry={'destination':dest};result['trips'].append(entry)
        page.evaluate(POSE,'landing')
        page.evaluate(START,[dest,source]);stage='dock and first visible walking scene'
        try:
            ready='controls' if early else 'walkReady'
            page.wait_for_function("key=>!!portProbe.leg[key]",arg=ready,polling=150,timeout=240000)
            stage='touch input'
            pad=page.locator('.mg-pad-vector').last.bounding_box();x=pad['x']+pad['width']/2;y=pad['y']+pad['height']/2
            pos=page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
            def touch(name,xx=None,yy=None):
                points=[] if xx is None else [{'x':xx,'y':yy,'radiusX':5,'radiusY':5,'force':1,'id':1}]
                cdp.send('Input.dispatchTouchEvent',{'type':name,'touchPoints':points})
            touch('touchStart',x,y)
            page.evaluate('p=>{const row=portProbe.leg;row.fromXZ=p;row.captureMove=true;row.inputSent=performance.now()}',pos)
            touch('touchMove',x,y-31)
            try:
                page.wait_for_function("p=> Math.hypot(__meguruRun.player.x-p[0],__meguruRun.player.z-p[1])>5",arg=pos,polling='raf',timeout=15000)
                page.evaluate('()=>{const r=__meguruRun,row=portProbe.leg;row.moved=performance.now();row.walkEnd=[r.player.x,r.player.z]}')
            finally:touch('touchEnd')
            stage='settled resource counts'
            page.wait_for_function("!!portProbe.leg.walkReady",polling=150,timeout=210000)
            page.wait_for_timeout(1500)
            raw=page.evaluate('()=>({...portProbe.leg})')
            entry['observedMs']={k:round(v-raw['board'],1) for k,v in raw.items() if isinstance(v,(float,int))}
            entry['disembarkToFirstGroundMs']=round(raw['firstGroundRender']-raw['disembark'],1)
            entry['disembarkToWalkReadyMs']=round(raw['walkReady']-raw['disembark'],1)
            entry['inputToMotionMs']=round(raw['moved']-raw['inputSent'],1)
            if 'pointerDelivered' in raw and 'firstMotion' in raw:entry['deliveredTouchToMotionMs']=round(raw['firstMotion']-raw['pointerDelivered'],1)
            if 'controls' in raw:entry['disembarkToControlsMs']=round(raw['controls']-raw['disembark'],1)
            entry['landing']=raw['landing'];entry['movedTo']=raw['walkEnd']
            entry['beforeGC']=snap()
            cdp.send('HeapProfiler.collectGarbage');entry['retained']=snap()
            save();print('Arrival',i+1,dest,'board to port',round(entry['observedMs']['docked']/1000,1),'ground ms',entry['disembarkToFirstGroundMs'],'touch ms',entry['inputToMotionMs'],flush=True)
        except Exception as exc:
            entry['stage']=stage;entry['rawOnFailure']=page.evaluate('()=>({leg:portProbe.leg,label:document.querySelector("#mgrTalk")?.textContent,region:__meguruRun.world.regionId})')
            entry['failure']=str(exc);entry['snapshotOnFailure']=snap();save();raise
    result['complete']=True;save()

if __name__=='__main__':
    arg=argparse.ArgumentParser();arg.add_argument('--port',required=True,type=int);arg.add_argument('--revision',required=True)
    arg.add_argument('--out',required=True,type=Path)
    arg.add_argument('--early-input',action='store_true',help='Deliver pad input as soon as the landed scene accepts it')
    arg.add_argument('--trips',type=int,choices=[2,4,6],default=6)
    cfg=arg.parse_args()
    rev=subprocess.check_output(['git','rev-parse','--verify',cfg.revision+'^{commit}'],cwd=ROOT,text=True).strip()
    if hasattr(os,'sched_getaffinity'):
        available=sorted(os.sched_getaffinity(0));os.sched_setaffinity(0,available[-2:])
    paths=['meguru.js','meguru-3d.mjs','art/coast/city-quarter.mjs','art/coast/panorama.mjs','art/coast/slipway.mjs','art/coast/rainshadow.mjs']
    fingerprints={path:hashlib.sha256(subprocess.check_output(['git','show',rev+':'+path],cwd=ROOT)).digest() for path in paths}
    result={'revision':rev,'hardware':'Chromium mobile viewport 390 × 844 / SwiftShader / two allowed CPUs','trips':[],'errors':[],'checked':[],'earlyInput':cfg.early_input}
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
        ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block');p=ctx.new_page()
        p.add_init_script('('+INIT+')()')
        p.on('pageerror',lambda e:result['errors'].append(str(e)))
        p.on('console',lambda m:result['errors'].append(m.text[:160]) if 'shader error' in m.text.lower() else None)
        p.on('response',lambda r:result['errors'].append('HTTP '+str(r.status)+' '+urlsplit(r.url).path) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
        def hook(route):
            path=urlsplit(route.request.url).path.lstrip('/');source=route.fetch();data=source.body()
            if hashlib.sha256(data).digest()!=fingerprints[path]:
                raise RuntimeError('Unexpected source revision for '+path)
            if path=='meguru-3d.mjs':
                needle=b'renderer.render(scene, camera);';assert data.count(needle)==1
                data=data.replace(needle,needle+b' if(!o.home)window.portProbe.after(renderer,world,view);')
            if path not in result['checked']:result['checked'].append(path)
            route.fulfill(response=source,body=data)
        p.route(re.compile('/(?:'+'|'.join(re.escape(x) for x in paths)+r')(?:\?.*)?$'),hook)
        try:run(p,ctx.new_cdp_session(p),'http://127.0.0.1:'+str(cfg.port),result,cfg.out,cfg.trips,cfg.early_input)
        finally:b.close()
