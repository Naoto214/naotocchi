"""Walk the native home neighbourhood within the private coastal simulation."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action


def verify(page, url, pictures):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda msg: errors.append(msg.text[:180]) if 'shader error' in msg.text.lower() else None)
    page.on('response', lambda r: errors.append('HTTP '+str(r.status)+' '+urlsplit(r.url).path)
            if r.status >= 400 and not r.url.endswith('favicon.ico') else None)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("!!window.__meguruRun?.world?.hinterland?.valley && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",
                           timeout=150000)
    page.evaluate("""()=>{const r=__meguruRun,s=r.world.spots.find(q=>q.id==='inland-grove');
      r.setPlayer(s.x,s.z);r.sim.setCameraMotion(false);window.coastSurvey=r.world}""")
    walks=[]
    for label,value in [('時刻','evening'),('季節','summer'),('天候','sunny')]:
        page.locator(f'select[aria-label="{label}"]').select_option(value,force=True)
    for name in ['inland-home-bigtree','inland-home-pond','inland-home-house','inland-home-yard','inland-home-bench','inland-shorecurve','inland-grove']:
        path=page.evaluate("""async id=>{const r=__meguruRun,m=await import('/art/coast/relief.mjs');
          const route=m.shoreWalkingRoute(r.world,r.player,id);
          if(!route)throw Error('No route to '+id);return route.waypoints.map(p=>[p.id,p.x,p.z])}""",name)
        walk=[]
        for target,x,z in path:
            walk.append([target,page.evaluate(WALK,[x,z])])
        step={'target':name,'path':walk}
        if name=='inland-home-house':
            front,entry,exhibit=page.evaluate("""()=>{
              const t=__meguruRun.world.hinterland,h=t.valley.plots.find(b=>b.kind==='engawa');
              const q=t.observations.find(o=>o.spot==='inland-home-house');
              return [[h.x,h.z-h.d*.5-75],[h.x,h.z-18],[q.x,q.z]]}""")
            lane=[path[-1][1],front[1]]
            step['crossCourtyard']=page.evaluate(WALK,lane)
            step['door']=page.evaluate(WALK,front)
            step['veranda']=page.evaluate(WALK,entry)
            step['desk']=page.evaluate(WALK,exhibit)
            use_action(page,'縁側の帳面をひらく')
            page.wait_for_function("document.body.innerText.includes('庭先の梨を二籠')")
            if pictures:page.locator('.mgr-wrap').screenshot(path=str(pictures/'valley-veranda.jpg'),type='jpeg',quality=89)
            page.evaluate(WALK,front)
            page.evaluate(WALK,lane)
            page.evaluate(WALK,path[-1][1:])
        if name=='inland-home-bigtree':
            if pictures:page.locator('.mgr-wrap').screenshot(path=str(pictures/'valley-elm.jpg'),type='jpeg',quality=89)
        if name=='inland-home-pond':
            bend,bank=page.evaluate('()=>{const v=__meguruRun.world.hinterland.valley;return [[v.pool.x-111,v.pool.z+54],[v.frogs.x,v.frogs.z]]}')
            step['offRoadToWater']=page.evaluate(WALK,bend)
            step['wetBank']=page.evaluate(WALK,bank)
            use_action(page,'池の縁をそっとのぞく')
            page.wait_for_function("document.body.innerText.includes('アマガエルが跳ねた')")
            season=page.locator('select[aria-label="季節"]')
            season.select_option('winter',force=True)
            page.wait_for_function("document.querySelector('#mgrTalk')?.textContent.trim()!=='池の縁をそっとのぞく' || document.querySelector('#mgrTalk')?.classList.contains('hidden')")
            season.select_option('summer',force=True)
            page.evaluate(WALK,path[-1][1:])
            if pictures:page.locator('.mgr-wrap').screenshot(path=str(pictures/'valley-pond.jpg'),type='jpeg',quality=89)
        if name=='inland-home-yard':
            page.locator('#mgrMap').click(timeout=60000)
            page.get_by_role('button',name='立体',exact=True).click(timeout=60000)
            picker=page.get_by_label('徒歩で向かう場所')
            picker.select_option('inland-home-pond')
            if pictures:picker.locator('xpath=ancestor::section[1]').screenshot(path=str(pictures/'valley-local-chart.png'))
            page.get_by_role('button',name='地図に戻る').click()
            page.evaluate('()=>__meguruRun.closeMap()')
        walks.append(step)
    assert not errors,errors
    return {'walks':walks,'gates':0,'sceneReplacements':0,'errors':errors}


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--url',required=True);ap.add_argument('--executable')
    ap.add_argument('--browser',choices=['webkit','chromium'],default='webkit')
    ap.add_argument('--pictures',type=Path);ap.add_argument('--result',type=Path)
    args=ap.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):ap.error('Use the seeded local QA room')
    if args.pictures:args.pictures.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        options={'executable_path':args.executable} if args.executable else {}
        if args.browser=='chromium':options['args']=['--enable-unsafe-swiftshader']
        b=getattr(pw,args.browser).launch(**options)
        page=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        result=verify(page,args.url,args.pictures);b.close()
    if args.result:args.result.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'destinations':len(result['walks']),'errors':result['errors']}))
