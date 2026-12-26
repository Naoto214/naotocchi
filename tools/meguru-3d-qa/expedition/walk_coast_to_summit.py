"""Follow both physical shores from the quay through the watershed on a local trial."""
import argparse
import json
from time import monotonic
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

WALK = """async ([x,z])=>{
    const r=window.__meguruRun;
    for(let i=0;i<650;i++){
      const dx=x-r.player.x,dz=z-r.player.z;
      if(Math.hypot(dx,dz)<11)return i;
      if(i%14===0)r.sim.step(.02,{x:0,y:0},true);
      r.sim.camera.yaw=Math.atan2(dx,dz);
      const events=r.sim.step(.02,{x:0,y:-1},true);
      if(events.some(e=>e.type==='gate') || r.world!==window.coastSurvey)throw Error('Unexpected transition');
    }
    throw Error('Walk did not reach '+x+','+z);
}"""


def use_action(page, label):
    # Navigation stays in this document. Dispatch on the enabled, currently
    # visible in-game button, avoiding compositor waits on software WebGL.
    page.wait_for_function("""name=>{
      const b=document.querySelector('#mgrTalk');
      if(!b || b.disabled || b.hidden || b.classList.contains('hidden') ||
        b.textContent.trim()!==name || !b.getClientRects().length)return false;
      b.click();return true;
    }""",arg=label,timeout=150000)


def verify(page, url, images=None, trip_only=False):
    errors = []
    failed = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda msg: errors.append(msg.text[:180]) if 'shader error' in msg.text.lower() else None)
    page.on('response', lambda r: failed.append(r.url.split('?')[0].split('/')[-1])
            if r.status >= 400 and not r.url.endswith('favicon.ico') else None)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("!!window.__meguruRun?.world.hinterland && __meguruRun.renderer.stats3d()?.panorama", timeout=120000)
    page.evaluate("""()=>{const r=__meguruRun;window.coastSurvey=r.world;
      r.setPlayer(900,5290);r.sim.setCameraMotion(false);r.sim.placeParty()}""")
    journey = ['marketbend','dune','hedge','grove','westshore','treeline','moraineseat',
               'snowtracks','ptarmigan','highsummit','ptarmigan','snowtracks','moraineseat',
               'springhead','driftbay','shorecurve','gaugebeach','lakerise','lakeinlet',
               'farmyard','fieldpath','reedbridge','edgecamp','south','netroad','sealane']
    stops = []
    photos = {}
    seen = set()
    labels = {'grove': '樹皮のくぼみを調べる', 'snowtracks': '雪の足跡をたどる',
              'ptarmigan': '岩陰をそっとのぞく', 'gaugebeach':'水位標を読む', 'farmyard':'収穫かごをのぞく'}
    course=['snowtracks','ptarmigan','landing'] if trip_only else journey + ['port','apron','quay','landing']
    for name in course:
        pt = page.evaluate("""name=>{const w=__meguruRun.world;
          if(name==='apron')return [860,4520];
          const p=name==='landing'?w.harbour.landing:w.spots.find(p=>p.id==='inland-'+name||p.id===name);
          return [p.x,p.z]}""", name)
        if trip_only:
            page.evaluate("([x,z])=>__meguruRun.setPlayer(x,z)",pt)
            steps=None
        else:
            steps = page.evaluate(WALK, pt)
        stops.append({'spot': name, 'steps': steps, 'xz': pt})
        if name not in seen and name in labels:
            use_action(page,labels[name])
            if name=='ptarmigan':
                page.wait_for_function("document.body.innerText.includes('足跡の主はライチョウ')",timeout=8000)
        if name=='highsummit' and name not in seen:
            page.locator('#mgrMap').click(timeout=45000)
            page.get_by_role('button',name='旅の手帳',exact=True).click(timeout=45000)
            notebook=page.get_by_role('region',name='旅の手帳')
            assert '足跡の主はライチョウ' in notebook.inner_text()
            page.get_by_role('button',name='手帳を閉じる').click()
            page.get_by_role('button',name='立体',exact=True).click()
            picker=page.get_by_label('徒歩で向かう場所')
            picker.select_option('inland-gaugebeach')
            page.get_by_role('button',name='道順を案内').click()
        if name not in seen and name in ('grove','reedbridge','farmyard','gaugebeach','moraineseat','highsummit'):
            page.evaluate("()=>new Promise(r=>{let i=0;function f(){if(++i===6)r();else requestAnimationFrame(f)}f()})")
            photos[name] = page.evaluate("""()=>{const s=__meguruRun.renderer.stats3d();
               return {calls:s.calls,triangles:s.triangles,area:document.querySelector('.mgr-spot')?.textContent}}""")
            if images:
                area = page.locator('.mgr-wrap').bounding_box()
                page.screenshot(path=str(images / ('coastal-'+name+'.jpg')), clip=area, type='jpeg', quality=86, timeout=120000)
        seen.add(name)
    print('Walked stops:',len(stops),flush=True)
    outbound=monotonic()
    use_action(page,'島行きのふねに のる')
    use_action(page,'入港まで スキップ')
    use_action(page,'桟橋へ おりる')
    page.wait_for_function("__meguruRun.world.regionId==='jungle'",timeout=120000)
    print('Disembarked on island',flush=True)
    outboundDuration=monotonic()-outbound
    returning=monotonic()
    landing=page.evaluate("()=>[__meguruRun.player.x,__meguruRun.player.z]")
    use_action(page,'本土行きのふねに のる')
    use_action(page,'入港まで スキップ')
    use_action(page,'桟橋へ おりる')
    page.wait_for_function("__meguruRun.world.regionId==='sea'",timeout=120000)
    returned=page.evaluate("()=>__meguruRun.world.hinterland.survey.expeditionWetland.entries().map(e=>e.name)")
    assert '雪の鞍部' in returned and '岩陰の吹きだまり' in returned
    assert not errors and not failed, (errors, failed)
    return {'mode':'ferry journal only' if trip_only else 'continuous walk and voyage','journey':stops,'frames':photos,'islandLanding':landing,'journalAfterReturn':returned,'outboundSeconds':round(outboundDuration,2),'returnSeconds':round(monotonic()-returning,2),'errors':errors,'missing':failed}


if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--url',required=True)
    p.add_argument('--browser',choices=['webkit','chromium'],default='webkit')
    p.add_argument('--executable')
    p.add_argument('--images',type=Path)
    p.add_argument('--result',type=Path)
    p.add_argument('--trip-only',action='store_true',help='Set up observations and test the actual ferry round-trip only')
    p.add_argument('--pixel-ratio',type=float,default=1,help='Software WebGL capture DPR (default 1)')
    a=p.parse_args()
    if urlsplit(a.url).scheme!='http' or urlsplit(a.url).hostname not in {'127.0.0.1','localhost'}:
        p.error('A seeded localhost trial is required')
    if a.images:a.images.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        options={'executable_path':a.executable} if a.executable else {}
        if a.browser=='chromium':options['args']=['--enable-unsafe-swiftshader']
        browser=getattr(pw,a.browser).launch(**options)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=a.pixel_ratio))
        report=verify(page,a.url,a.images,a.trip_only)
        data=json.dumps(report,ensure_ascii=False,indent=2)
        if a.result:a.result.write_text(data+'\n')
        print(json.dumps({'stops':len(report['journey']),'island':report['islandLanding'],'errors':len(report['errors'])}))
        browser.close()
