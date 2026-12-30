"""Capture whole fish-market views and exercise the normal sales counter and room door."""

import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action


REFERENCE_FILES = ('art/coast/village.mjs', 'art/coast/market-pavilion.mjs')
# Front and night use the public study pose. Local points are in the shed's frame.
VIEWS = {
    'front': (900, 5290, -143, -.055),
    'aisle': (73, 4, -60, 41),
    'loading': (94, -204, 15, -38),
    'rear': (-105, -252, 0, -36),
    'hall': (0, 0, 0, 0),
    'night': (900, 5290, -143, -.055),
    'rain': (94, -204, 92, -93),
}

POSE = """([name,pose])=>{
  const r=__meguruRun, t=r.world.harbour.artStudy.marketStall;
  const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
  const at=(u,v)=>[t.x+c*u+s*v,t.z+s*u-c*v];
  let [x,z,angle,pitch]=pose;
  if(['aisle','rear','loading','rain'].includes(name)){
    const from=at(x,z),to=at(angle,pitch);[x,z]=from;
    angle=Math.atan2(to[0]-x,to[1]-z)*180/Math.PI;pitch=-.055;
  }
  if(name==='hall'){
    const f=r.world.harbour.facilities.find(f=>f.use==='fish'),rack=f.fixtures[1];
    x=f.x-38;z=f.z-23;angle=Math.atan2(rack.x-x,rack.z-z)*180/Math.PI;pitch=.06;
  }
  r.setPlayer(x,z);r.sim.setCameraMotion(false);
  r.sim.camera.yaw=angle*Math.PI/180;r.sim.camera.pitch=pitch;
  r.player.heading=r.sim.camera.yaw;r.sim.placeParty();
  return r.renderer.frames3d();
}"""

PROBE = """
    if(window.marketShot){
      const done=window.marketShot;window.marketShot=null;renderer.render(scene,camera);
      const market=scene.getObjectByName('coast:fish-auction-shed');
      const cook=market.getObjectByName('market:quay-cook');
      done({camera:camera.position.toArray(),near:camera.near,player:[view.player.x,view.player.z],
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        memory:{...renderer.info.memory},buyer:cook?.userData?.activity||null,
        seller:market.getObjectByName('market:seller').userData.activity});
    }
"""


def record_walk(page):
    # Compare frames by prepositioning first. The separate walk below sets the
    # normal starting pose once and traverses every subsequent leg with collision.
    page.evaluate("""()=>{const r=__meguruRun;r.setPlayer(900,5290);
        r.sim.setCameraMotion(false);r.sim.placeParty();window.coastSurvey=r.world}""")
    steps = []

    def go(x, z):
        count = page.evaluate(WALK, [x, z])
        steps.append({'target':[x, z], 'steps':count,
                      'actual':page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')})

    go(895, 5145)
    go(875, 5095)
    use_action(page, '魚屋さんに浜の話を聞く')
    steps.append({'sellerConversation':True})
    go(895, 5145)
    go(928, 5198)
    go(*page.evaluate('()=>{const p=__meguruRun.world.harbour.artStudy.counterFront;return [p.x,p.z]}'))
    page.wait_for_function("""['焼き魚を買う（浜券1枚）','釣った魚を浜券に交換','今日の焼き魚をみる']
                          .includes(document.querySelector('#mgrTalk')?.innerText.trim())""")
    label = page.locator('#mgrTalk').inner_text().strip()
    use_action(page, label)
    steps.append({'service':label})
    for point in [(928,5198),(842,5150),(820,4870),(870,4740),(1030,4770)]:
        go(*point)
    hall = page.evaluate("()=>__meguruRun.world.harbour.facilities.find(f=>f.use==='fish')")
    door, front = hall['doorX'], hall['z']-hall['depth']/2
    go(door, front-55)
    go(door, front+55)
    go(hall['x']+5, hall['z'])
    rack = hall['fixtures'][0]
    go(rack['x']-88, rack['z'])
    use_action(page, '鮮魚をみる')
    steps.append({'indoorItem':True})
    go(hall['x']+5, hall['z'])
    go(door, front+55)
    go(door, front-75)
    steps.append({'exitedDoor':True})
    return steps


def capture(options):
    folder = options.out
    folder.mkdir(parents=True, exist_ok=True)
    repo = Path(__file__).resolve().parents[3]
    issues = []
    with sync_playwright() as playwright:
        browser = playwright.webkit.launch(**({'executable_path':options.webkit} if options.webkit else {}))
        page = browser.new_page(**dict(playwright.devices['iPhone 13'], device_scale_factor=2,
                                      service_workers='block'))
        page.set_default_timeout(120000)
        page.on('pageerror', lambda e:issues.append(str(e)))
        page.on('console', lambda m:issues.append(m.text[:300]) if 'shader error' in m.text.lower() else None)
        if options.reference:
            def previous(route):
                name = 'art/coast/' + Path(urlsplit(route.request.url).path).name
                assert name in REFERENCE_FILES
                data = subprocess.check_output(['git','show',options.reference+':'+name], cwd=repo)
                route.fulfill(content_type='text/javascript', body=data)
            for name in REFERENCE_FILES:
                page.route('**/'+name+'*', previous)

        def measure(route):
            result = route.fetch()
            src = result.text()
            anchor = '    if(takePhoto){'
            assert src.count(anchor)==1
            route.fulfill(response=result, body=src.replace(anchor, PROBE+anchor))

        page.route('**/meguru-3d.mjs*', measure)
        try:
            page.goto(options.url, wait_until='domcontentloaded', timeout=180000)
            page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'", timeout=180000)
            page.get_by_label('季節', exact=True).select_option('summer', force=True)
            views = {}
            for name in options.views:
                page.get_by_label('時刻', exact=True).select_option('night' if name=='night' else 'day' if name=='rain' else 'evening', force=True)
                page.get_by_label('天候', exact=True).select_option('rain' if name=='rain' else 'sunny', force=True)
                start = page.evaluate(POSE, [name,VIEWS[name]])
                page.wait_for_function('n=>__meguruRun.renderer.frames3d()>n+8', arg=start)
                views[name] = page.evaluate('()=>new Promise(ok=>window.marketShot=ok)')
                page.locator('.mgr-wrap').screenshot(path=str(folder/(name+'.jpg')), type='jpeg', quality=91)
                print(name, views[name]['calls'], views[name]['triangles'], flush=True)
            report = {'views':views, 'errors':issues}
            if options.walk:
                report['walk'] = record_walk(page)
            (folder/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
            assert not issues, issues
        finally:
            browser.close()


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Local owner-trial market game URL')
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--webkit', help='Optional Playwright WebKit runner')
    parser.add_argument('--reference', help='Local Git revision for the two market art modules')
    parser.add_argument('--views', nargs='+', choices=VIEWS, default=list(VIEWS))
    parser.add_argument('--walk', action='store_true')
    capture(parser.parse_args())
