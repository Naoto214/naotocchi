"""Walk the physical mainland and island graph in a single local WebKit page."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from walk_coast_to_summit import use_action

STEP="""async ([x,z])=>{
 const r=__meguruRun,track=[];
 let old=Infinity,stalled=0;
 for(let i=0;i<1000;i++){
   const p=r.player,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
   if(i%20===0)track.push([Math.round(p.x),Math.round(p.z)]);
   if(d<10)return {steps:i,arrived:true,track};
   if(i%8===0){stalled=d>old-.5?stalled+1:0;old=d;}
   if(stalled>=5)return {steps:i,arrived:false,track,stop:[p.x,p.z]};
   if(i%14===0)r.sim.step(.02,{x:0,y:0},true);
   r.sim.camera.yaw=Math.atan2(dx,dz);
   if(r.sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate') || r.world!==window.walkingWorld)throw Error('walking scene changed');
   if(i%56===55)await new Promise(requestAnimationFrame);
 }
 return {steps:1000,arrived:false,track,stop:[r.player.x,r.player.z]};
}"""

def survey(p, url, out):
    out.mkdir(parents=True,exist_ok=True)
    result={'engine':'Linux WebKit iPhone 13 viewport, software WebGL','stops':[],'errors':[],'legs':[],'voyages':[]}
    save=lambda:(out/'continental-walk.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
    p.on('pageerror',lambda e:result['errors'].append(str(e)))
    p.on('console',lambda m:result['errors'].append(m.text[:180]) if 'shader error' in m.text.lower() else None)
    p.on('response',lambda r:result['errors'].append('HTTP '+str(r.status)+' '+urlsplit(r.url).path) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
    p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function("window.__meguruRun?.world?.hinterland?.valley && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",timeout=160000)
    result['seed']=p.evaluate("""()=>{const r=__meguruRun,m=r.world.spots.find(p=>p.id==='fishmarket');
      r.setPlayer(m.x,m.z);r.sim.setCameraMotion(false);window.walkingWorld=r.world;
      return [r.player.x,r.player.z]}""")
    for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
        p.locator(f'select[aria-label="{label}"]').select_option(value,force=True)
    def stop(name):
        state=p.evaluate("""()=>{const r=__meguruRun,s=r.renderer.stats3d(),v=r.renderer.soundscape();return {
          x:r.player.x,z:r.player.z,scene:r.world.regionId,ambient:v?.env?.region||v?.region,
          calls:s.calls,triangles:s.triangles,spot:document.querySelector('.mgr-spot')?.textContent}}""")
        result['stops'].append({'name':name,**state});save();print('Reached',name,round(state['x']),round(state['z']),flush=True)
        if name in ['inland-home-house','inland-highsummit','inland-dry-oasis','inland-city-eastbank','ruins']:
            p.locator('.mgr-wrap').screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=83,timeout=120000)
    def move(key,x,z):
        leg={'id':key,'goal':[x,z],'segments':[]};result['legs'].append(leg)
        def walk(pt):
            a=p.evaluate(STEP,pt);leg['segments'].append(a);return a
        a=walk([x,z])
        if a['arrived']:return
        # Attempt off-road sidesteps on foot, logging every failed and successful step.
        from math import hypot
        for side,reach in [(1,53),(-1,94),(1,145),(-1,185),(1,240)]:
            sx,sz=a['stop'];dx=x-sx;dz=z-sz;length=hypot(dx,dz)
            vx,vz=dx/length,dz/length
            walk([sx+side*vz*reach-vx*25,sz-side*vx*reach-vz*25])
            a=walk([x,z])
            if a['arrived']:return
        save();raise AssertionError(f'Blocked walking to {key} at {a["stop"]}')
    def geographical(dest):
        path=p.evaluate("""async id=>{const r=__meguruRun,m=await import(new URL('art/coast/relief.mjs',location.href));
          const route=m.shoreWalkingRoute(r.world,r.player,id);
          if(!route)throw Error('No route for '+id+' at '+[r.player.x,r.player.z]);
          return route.waypoints.map(q=>[q.id,q.x,q.z])}""",dest)
        for name,x,z in path:move(name,x,z)
        stop(dest)
    def physical(dest):
        x,z=p.evaluate("""key=>{const w=__meguruRun.world,q=key==='landing'?w.harbour.landing:w.spots.find(q=>q.id===key);
          return [q.x,q.z]}""",dest);move(dest,x,z);stop(dest)
    def sail(label,region,skip=False):
        dep=p.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
        use_action(p,label)
        if skip:use_action(p,'入港まで スキップ')
        else:
            p.wait_for_function("document.querySelector('#mgrTalk')?.textContent==='桟橋へ おりる'",timeout=300000)
        use_action(p,'桟橋へ おりる')
        p.wait_for_function("key=>__meguruRun.world.regionId===key",arg=region,timeout=160000)
        arrival=p.evaluate("()=>{const r=__meguruRun;window.walkingWorld=r.world;return [r.player.x,r.player.z,r.world.harbour.landing.x,r.world.harbour.landing.z]}")
        assert abs(arrival[0]-arrival[2])<13 and abs(arrival[1]-arrival[3])<13
        result['voyages'].append({'to':region,'skipped':skip,'departure':dep,'landing':arrival});save()
    stop('fishmarket')
    try:
        for dest in ['inland-grove','inland-farmyard','inland-home-house','inland-gaugebeach','inland-moraineseat',
                     'inland-highsummit','inland-dry-windnotch','inland-dry-oasis','inland-dry-caravan','inland-city-eastbank','inland-apron','quay']:
            geographical(dest)
        physical('landing')
        sail('島行きのふねに のる','jungle')
        for dest in ['quay','islandBeach','entry','clearing','ruins','clearing','islandBeach','quay','islandPier','landing']:physical(dest)
        sail('本土行きのふねに のる','sea',True)
        stop('mainland-return')
        assert not result['errors'],result['errors']
        result['complete']=True
    except Exception as e:
        result['complete']=False;result['interruption']=str(e);raise
    finally:save()

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--url',required=True);ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--executable');args=ap.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):ap.error('Use the local seeded QA page')
    with sync_playwright() as pw:
        opts={'executable_path':args.executable} if args.executable else {}
        browser=pw.webkit.launch(**opts)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        survey(page,args.url,args.out);browser.close()
