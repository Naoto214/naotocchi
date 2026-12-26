"""Compare normal and skipped crossings through the real ferry UI in one session."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from harbor_soak import URL, OBSERVE, ROOT
SCRIPT="""()=>{
 const perf=performance;
 const q=window.returnProbe={trips:[],events:[],requests:{},first:perf.now(),done:false};
 q.interval=(name,fn)=>{const t=perf.now();try{return fn();}finally{q.events.push([q.index??-1,name,perf.now()-t]);}};
 q.draw=(renderer,world,view)=>{
   window.soakGL=renderer;
   const row=q.trips.at(-1);if(!row || row.dest!==world.regionId)return;
   if(!row.destinationDraw)row.destinationDraw=perf.now();
   if(row.disembark && !view.sailing){
     const t=perf.now(),r=window.__meguruRun;
     if(!row.ground)row.ground=t;
     if(!row.control && !document.querySelector('#mgrMap').disabled)row.control=t;
     if(r && (row.dest==='jungle'||r.renderer.stats3d()?.coastArt?.state==='ready') && !row.art)row.art=t;
   }
 };
 q.drive=async ({schedule,interval})=>{
   const start=performance.now();
   const r=window.__meguruRun;
   const settled=()=>new Promise(resolve=>{let n=0;function tick(){if(++n>=4)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick)});
   for(let i=0;i<schedule.length;i++){
     const island=i%2===0, dest=island?'jungle':'sea',landing=r.world.harbour.landing;
     r.setPlayer(landing.x,landing.z);r.sim.camera.yaw=landing.heading;r.sim.camera.pitch=.15;r.sim.setCameraMotion(false);
     const row={dest,mode:schedule[i]};q.trips.push(row);q.index=i;
     await new Promise(resolve=>{function tick(){
       const b=document.querySelector('#mgrTalk'),label=b?.textContent.trim();
       if(b && !b.disabled && !b.hidden && !b.classList.contains('hidden') && b.getClientRects().length){
         if(!row.board && label===(island?'島行き':'本土行き')+'のふねに のる'){row.board=perf.now();b.click();}
         else if(row.board && !row.skip && row.mode==='skip' && label==='入港まで スキップ'){row.skip=perf.now();b.click();}
         else if(row.board && !row.disembark && label==='桟橋へ おりる'){row.dock=perf.now();row.disembark=perf.now();b.click();row.point=[r.player.x,r.player.z,r.world.harbour.landing.x,r.world.harbour.landing.z];}
       }
       if(row.art && row.control){resolve();return;}requestAnimationFrame(tick);
     }requestAnimationFrame(tick)});
     await settled();
     const info=soakGL.info,gl=soakGL.getContext(),p=r.world.spots;
     row.time=perf.now();row.geometries=info.memory.geometries;row.textures=info.memory.textures;row.programs=info.programs.length;
     row.heap=performance.memory?.usedJSHeapSize;row.lost=gl.isContextLost();row.canvases=document.querySelectorAll('.mgr-wrap canvas.meguru-3d-canvas').length;
     row.gl={...soakCounts};row.landmarks=p.length;row.stats=r.renderer.stats3d()?.ferryCache;
     row.noteCount=r.renderer.fieldNotes()?.length;
     if(interval && i%2===1){
       const delay=start+(i+1)/2*interval-perf.now();
       if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
     }
   }
   q.done=true;
 };
}"""
def inject(s,path):
    if path=='meguru-3d.mjs':
        terms={
            'renderer.render(scene, camera);':'renderer.render(scene, camera); if(!o.home)returnProbe.draw(renderer,world,view);',
            'built = buildWorldScene(world);':'built = returnProbe.interval("sceneBuild",()=>buildWorldScene(world));',
            'renderer.compile(scene, camera);':'returnProbe.interval("compile",()=>renderer.compile(scene,camera));',
            'disposeScene(built, retiringMaterials);':'returnProbe.interval("retire",()=>disposeScene(built, retiringMaterials));',
            'terrainGrid(world, M, objects)':'returnProbe.interval("syncTerrain",()=>terrainGrid(world,M,objects))',
            'M.worldObjects3d(world).objects;':'returnProbe.interval("objectIndex",()=>M.worldObjects3d(world).objects);',
        }
        for t,u in terms.items():
            if t=='terrainGrid(world, M, objects)':
                s=s.replace(' : '+t+');',' : '+u+');')
            else:s=s.replace(t,u)
    elif path=='art/coast/trial.mjs':
        s=s.replace('const response=await fetch(url,{signal});','returnProbe.requests[url.pathname]=(returnProbe.requests[url.pathname]||0)+1;const response=await fetch(url,{signal});')
    return s

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--port',type=int,default=3271)
    ap.add_argument('--browser',choices=['chromium','webkit'],default='chromium')
    ap.add_argument('--executable',help='Use an installed browser executable')
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--revision',help='Read the pinned baseline source for the measured files')
    ap.add_argument('--mode',choices=['normal','skip','both'],default='both')
    ap.add_argument('--cycles',type=int,default=3)
    ap.add_argument('--fish',action='store_true',help='Catch a fish at the returned mainland pier')
    ap.add_argument('--shots',type=Path,help='Save the same landing view before and after the voyage')
    ap.add_argument('--room',action='store_true',help='Use the expedition owner-room player')
    ap.add_argument('--interval',type=int,default=0,help='Minimum seconds per round trip')
    ap.add_argument('--legacy',action='store_true')
    ap.add_argument('--deadline',type=int,default=1800000)
    args=ap.parse_args()
    schedule=['skip','skip','normal','normal','skip','skip'] if args.mode=='both' else [args.mode]*(args.cycles*2)
    paths=['meguru.js','meguru-3d.mjs','art/coast/trial.mjs']
    src={}
    for name in paths:
        if args.revision:
            src[name]=subprocess.check_output(
                ['git','show',args.revision+':'+name],cwd=ROOT,text=True)
        else:
            src[name]=(ROOT/name).read_text()
    output={'browser':args.browser,'room':args.room,'intervalSeconds':args.interval,'revision':args.revision or 'working tree','legacy':args.legacy,'schedule':schedule,'errors':[]}
    output['sources']={k:hashlib.sha256(v.encode()).hexdigest() for k,v in src.items()}
    def save(page):
        state=page.evaluate('()=>{const p=returnProbe;return {trips:p.trips,events:p.events,requests:p.requests,done:p.done,driverError:p.error||null}}')
        output.update(state)
        args.out.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
    with sync_playwright() as pw:
        if args.browser=='webkit':
            opts={'executable_path':args.executable} if args.executable else {}
            browser=pw.webkit.launch(**opts)
        else:
            browser=pw.chromium.launch(executable_path=args.executable or '/usr/bin/chromium',args=[
                '--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
        ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block')
        p=ctx.new_page()
        cdp=ctx.new_cdp_session(p) if args.browser=='chromium' else None
        p.add_init_script('('+OBSERVE+')()')
        p.add_init_script('('+SCRIPT+')()')
        p.on('pageerror',lambda e:output['errors'].append(str(e)))
        def hook(route):
            k=urlsplit(route.request.url).path.removeprefix('/expedition').lstrip('/')
            route.fulfill(status=200,content_type='text/javascript; charset=utf-8',body=inject(src[k],k))
        p.route(re.compile('/(?:'+'|'.join(re.escape(k) for k in paths)+r')(?:\?.*)?$'),hook)
        path=('/expedition' if args.room else '')+URL
        if args.room:
            path=path.replace('scene=sea','scene=outer-brow',1)
        path+='&coastHinterland=1&coastCity=1&coastValley=1&coastRainshadow=1'
        path+='&coastShipyard=1&coastOuterPort=1&coastFishing=shoal'
        if args.legacy:
            path+='&coastRevisit=0'
        p.goto(f'http://127.0.0.1:{args.port}'+path,
               wait_until='domcontentloaded',timeout=180000)
        p.wait_for_function("window.__meguruRun?.renderer.is3D && window.soakGL && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",timeout=180000)
        def capture_landing(label):
            if not args.shots:return
            args.shots.mkdir(parents=True,exist_ok=True)
            p.evaluate('''()=>{const r=__meguruRun,d=r.world.harbour.landing;r.setPlayer(d.x,d.z);
                r.sim.camera.yaw=d.heading;r.sim.camera.pitch=.15;r.player.heading=d.heading;r.sim.placeParty();
                r.sim.setCameraMotion(false);const start=performance.now();
                return new Promise(done=>requestAnimationFrame(function stable(t){
                    if(t-start>850)done();else requestAnimationFrame(stable);
                }));}''')
            rect=p.locator('.mgr-wrap').bounding_box()
            p.screenshot(path=str(args.shots/(label+'.jpg')),clip=rect,type='jpeg',quality=88,timeout=120000)
        capture_landing('outbound')
        if cdp:
            cdp.send('HeapProfiler.collectGarbage')
            output['initialHeap']=cdp.send('Runtime.getHeapUsage')['usedSize']
        p.evaluate("""settings=>{returnProbe.drive(settings).catch(e=>{returnProbe.error=String(e);returnProbe.done=true;});}""",
                   {"schedule":schedule,"interval":args.interval*1000})
        for i in range(len(schedule)):
            p.wait_for_function('i=>returnProbe.trips[i]?.time || returnProbe.done',arg=i,polling=1000,timeout=args.deadline)
            if p.evaluate('returnProbe.error || null'):
                save(p)
                raise RuntimeError(output['driverError'])
            if cdp and i%2==1:
                cdp.send('HeapProfiler.collectGarbage')
                size=cdp.send('Runtime.getHeapUsage')['usedSize']
                p.evaluate('([i,bytes])=>{returnProbe.trips[i].retainedHeap=bytes}',[i,size])
            save(p)
            print('arrival',i+1,output['trips'][i],flush=True)
        p.wait_for_function('returnProbe.done',timeout=args.deadline)
        if cdp:
            cdp.send('HeapProfiler.collectGarbage')
            output['finalHeap']=cdp.send('Runtime.getHeapUsage')['usedSize']
        save(p)
        assert output['done'] and not output['errors']
        assert all(t['point'][:2]==t['point'][2:] for t in output['trips'])
        assert all(not t['lost'] and t['canvases']==1 for t in output['trips'])
        if output['trips'][-1]['stats']:
            assert output['trips'][-1]['stats']['restored']==len(schedule)-1
            assert max(output['requests'].values())==1
        if args.fish:
            p.evaluate('''()=>{const r=__meguruRun,d=r.world.harbour.artStudy.fishing;r.setPlayer(d.x,d.z);
                r.sim.camera.pitch=.12;r.sim.camera.yaw=-Math.PI/2;}''')
            def action(label):
                return p.wait_for_function('''label=>{const b=document.querySelector('#mgrTalk');
                    if(b?.disabled || b?.textContent.trim()!==label || !b?.getClientRects().length)return false;
                    const time=performance.now();b.click();return time;}''',arg=label,timeout=60000).json_value()
            cast=action('釣り糸をたらす')
            caught=action('魚を引き上げる')
            output['returnCatchSeconds']=(caught-cast)/1000
        capture_landing('returned')
        p.evaluate("document.querySelector('#mgrHome').click()")
        p.wait_for_function("!document.querySelector('.mgr-wrap canvas.meguru-3d-canvas')")
        output['afterExit']=p.evaluate("""()=>({canvases:document.querySelectorAll('.mgr-wrap canvas.meguru-3d-canvas').length,
           contextLost:soakGL.getContext().isContextLost(),geometries:soakGL.info.memory.geometries,textures:soakGL.info.memory.textures,counts:{...soakCounts}})""")
        assert output['afterExit']['canvases']==0 and output['afterExit']['contextLost']
        save(p)
        ctx.close()
        browser.close()


if __name__=='__main__':
    main()
