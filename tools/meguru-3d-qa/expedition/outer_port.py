"""Walk the private outer-port entry from the fish market to both landings in WebKit."""
import argparse
import json
import math
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from walk_market_to_ship import WALK


def verify(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('()=>window.__meguruRun?.renderer?.stats3d?.()?.panorama && __meguruRun.world.harbour.fishingPier', timeout=120000)
    page.locator('select[aria-label="時刻"]').select_option('evening', force=True)
    page.evaluate('''()=>{const r=__meguruRun;r.setPlayer(900,5290);r.sim.camera.yaw=-143*Math.PI/180;
      r.sim.camera.pitch=-.055;r.sim.setCameraMotion(false);r.sim.placeParty();window.walkOrigin=r.world;window.walkGates=0;}''')
    data = page.evaluate('''()=>{const r=__meguruRun,h=r.world.harbour,md=r.sim.mapData();return {
      dock:h.dock, old:h.fishingPier, rod:h.artStudy.fishing, gate:h.landing, pins:md.destinations,
      left:md.minX, deckHeights:h.piers.map(p=>r.renderer.reliefHeight((p.end+p.ramp)/2,p.z))}}''')
    assert data['deckHeights'] == [55,55] and len([p for p in data['pins'] if p['spot']=='fishingJetty']) == 1
    assert data['left'] < data['gate']['x'] and data['rod'] == {'x':248,'z':4672}
    entered = []
    def walk(x,z,gap=9):
        result = page.evaluate(WALK,[x,z,gap]);assert result['same'];entered.append(result['steps'])
    def press(text):
        page.get_by_role('button',name=text,exact=True).click(timeout=30000,force=True)

    for point in [(868,5066),(900,5002),(868,4906),(955,4700)]:walk(*point)
    walk(data['rod']['x'],data['rod']['z'],24)
    press('釣り糸をたらす');press('魚を引き上げる')
    walk(115,4742,8)
    page.wait_for_timeout(350)
    assert not page.get_by_role('button',name='島行きのふねに のる',exact=True).is_visible()
    walk(951,4700,12)
    dock = data['dock']
    for point in [(908,3994),(876,3962),(dock['land']+12,dock['z']),(dock['ramp'],dock['z'])]:walk(*point)
    walk(data['gate']['x'],data['gate']['z'],7)
    travel = {}
    for dest,skip in [('jungle',True),('sea',False)]:
        press(('島' if dest=='jungle' else '本土')+'行きのふねに のる')
        page.locator('#mgrMap').dispatch_event('click')
        chart=page.locator('[aria-label="航海図"]');chart.wait_for(state='visible')
        page.wait_for_function("()=>document.querySelector('[aria-label=航海図] output').textContent.includes('出港')",timeout=40000)
        course=chart.locator('circle');start=float(course.get_attribute('cx'))
        page.wait_for_function('x=>Math.abs(Number(document.querySelector(\'[aria-label="航海図"] circle\').getAttribute("cx"))-x)>1',arg=start,timeout=40000)
        moving=float(course.get_attribute('cx'))
        assert moving<start if dest=='jungle' else moving>start
        if skip:press('入港まで スキップ')
        page.get_by_role('button',name='桟橋へ おりる',exact=True).wait_for(state='visible',timeout=180000)
        assert '100%' in chart.locator('output').inner_text()
        press('桟橋へ おりる')
        page.wait_for_function('id=>__meguruRun.world.regionId===id',arg=dest)
        landed=page.evaluate('''()=>{const r=__meguruRun,h=r.world.harbour;return {
          actual:[r.player.x,r.player.z],dock:[h.landing.x,h.landing.z],piers:h.piers.length,gates:walkGates}}''')
        expected=[-1200,702] if dest=='jungle' else [-1335,3592]
        assert math.dist(landed['actual'],expected)<.05 and landed['dock']==expected and landed['gates']==0
        assert landed['piers']==(1 if dest=='jungle' else 2)
        travel[dest]={'skip':skip,'chartStart':start,'chartMoving':moving,**landed}
    page.evaluate('window.walkOrigin=__meguruRun.world')
    walk(dock['land']+18,dock['z'],18)
    assert not errors,errors
    return {'steps':entered,'chartsAndLanding':travel,'walkableHeight':data['deckHeights'],'errors':errors}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url',help='Local seeded market entry with coastOuterPort=1')
    parser.add_argument('--webkit',help='Playwright WebKit executable')
    args=parser.parse_args();loc=urlsplit(args.url)
    if loc.scheme!='http' or loc.hostname not in {'localhost','127.0.0.1'}:parser.error('A local HTTP trial URL is required')
    with sync_playwright() as pw:
        b=pw.webkit.launch(executable_path=args.webkit);p=b.new_page(**pw.devices['iPhone 13'])
        print(json.dumps(verify(p,args.url),ensure_ascii=False));b.close()
