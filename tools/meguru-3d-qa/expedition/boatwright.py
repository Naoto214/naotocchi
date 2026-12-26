"""Visit the boatbuilder from the passenger gate and compare identical gameplay views."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action

POSES={'桟橋':[-680,3570,24,.08],'浜':[-523,3530,5,.07],
       '船尾':[-278,3835,-93,.04],'船首':[-635,3705,51,.055],
       '北の道':[-570,4065,169,.07]}

def survey(page,url,mode,photos):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
    page.on('response',lambda r:errors.append('HTTP '+str(r.status)+' '+urlsplit(r.url).path)
            if r.status>=400 and not r.url.endswith('favicon.ico') else None)
    page.goto(url+('&coastShipyard=1' if mode=='after' else ''),wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.panorama && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",timeout=150000)
    for key,value in [('時刻','day'),('季節','summer'),('天候','sunny')]:
        page.locator('select[aria-label="'+key+'"]').select_option(value,force=True)
    route=page.evaluate("""()=>{const r=__meguruRun,h=r.world.harbour,y=h.artStudy.shipyard;
      window.coastSurvey=r.world;r.setPlayer(h.landing.x,h.landing.z);r.sim.setCameraMotion(false);
      if(!y)return null;const p=r.world.hinterland.observations.find(o=>o.spot==='repair-workbench');
      return {gate:[h.landing.x,h.landing.z],path:[[h.dock.land-15,h.dock.z],[y.x+276,y.z-115],
      [y.x+278,y.z+76],[p.x,p.z]]}}""")
    walked=[]
    if mode=='after':
        for target in route['path']:walked.append(page.evaluate(WALK,target))
        use_action(page,'舟板の型をみる')
        page.wait_for_function("document.body.innerText.includes('薄い板に墨で肋骨の形')")
        if photos:page.locator('.mgr-wrap').screenshot(path=str(photos/'yard-workbench.jpg'),type='jpeg',quality=88)
        for target in list(reversed(route['path'][:-1]))+[route['gate']]:
            walked.append(page.evaluate(WALK,target))
        page.wait_for_function("document.querySelector('#mgrTalk')?.textContent.trim()==='島行きのふねに のる'")
    else: assert route is None
    metrics={}
    for n,(name,pose) in enumerate(POSES.items()):
        page.evaluate("""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=y*Math.PI/180;
          r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false)}""",pose)
        page.evaluate("()=>new Promise(r=>{let i=0;const f=()=>++i===6?r():requestAnimationFrame(f);f()})")
        if photos:page.locator('.mgr-wrap').screenshot(path=str(photos/f'slip-{mode}-{n}.jpg'),type='jpeg',quality=87)
        metrics[name]=page.evaluate("""()=>{const r=__meguruRun,s=r.renderer.stats3d();return {x:r.player.x,z:r.player.z,
          yaw:r.sim.camera.yaw,pitch:r.sim.camera.pitch,calls:s.calls,triangles:s.triangles}}""")
    assert not errors,errors
    return {'configuration':mode,'metrics':metrics,'route':route,'walkingSteps':walked,'errors':errors}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--url',required=True);p.add_argument('--webkit');p.add_argument('--photos',type=Path);p.add_argument('--out',type=Path)
    args=p.parse_args();host=urlsplit(args.url)
    if host.scheme!='http' or host.hostname not in ('localhost','127.0.0.1') or 'coastShipyard=' in args.url:p.error('Use the seeded local outer port without a shipyard parameter')
    if args.photos:args.photos.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        launch={'executable_path':args.webkit} if args.webkit else {}
        b=pw.webkit.launch(**launch);device=dict(pw.devices['iPhone 13'],device_scale_factor=1)
        result={}
        for key in ['before','after']:
            page=b.new_page(**device);result[key]=survey(page,args.url,key,args.photos);page.close()
        b.close()
    for name in POSES:
        m=result['before']['metrics'][name];n=result['after']['metrics'][name]
        assert all(abs(m[k]-n[k])<.001 for k in ['x','z','yaw','pitch']),(name,m,n)
    data=json.dumps(result,ensure_ascii=False,indent=2)
    if args.out:args.out.write_text(data+'\n')
    print(data)
