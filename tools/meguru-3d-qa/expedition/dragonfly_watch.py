"""Walk from the fish market to the actual wetland flight in a seeded coastal trial."""
import argparse
import json
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action


def verify(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("""window.__meguruRun?.world.hinterland &&
      __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'""", timeout=120000)
    page.evaluate("""()=>{const r=__meguruRun;window.coastSurvey=r.world;
      r.setPlayer(900,5290);r.sim.setCameraMotion(false);r.sim.placeParty()}""")

    def select(label, value):
        page.get_by_label(label, exact=True).select_option(value, force=True)

    select('時刻','day')
    select('季節','summer')
    select('天候','sunny')
    journey = []
    for name in ['marketbend','dune','hedge','grove','edgecamp','reedbridge','fieldpath','reedbed']:
        point = page.evaluate("""name=>{const p=__meguruRun.world.spots.find(
            s=>s.id==='inland-'+name);return [p.x,p.z]}""", name)
        journey.append([name,page.evaluate(WALK,point)])
    page.evaluate("""()=>{const r=__meguruRun;
        r.sim.camera.yaw=-Math.PI/2;r.sim.camera.pitch=.12;r.sim.placeParty()}""")
    pad = page.locator('.mg-pad-vector').last.bounding_box()
    x, y = pad['x']+pad['width']/2, pad['y']+pad['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x,y-19,steps=3)
    page.wait_for_timeout(420)
    page.mouse.up()

    label = '水辺のトンボを観察する'
    visible = """()=>__meguruRun.renderer.coastFind(__meguruRun.player)?.life==='dragonfly'"""
    use_action(page,label)
    page.wait_for_function("document.body.innerText.includes('青緑のトンボ。')")
    use_action(page,label)
    page.wait_for_function("document.body.innerText.includes('四枚の翅')")
    page.locator('#mgrMap').click()
    page.get_by_role('button', name='旅の手帳', exact=True).click()
    assert '水辺のトンボ　×1' in page.get_by_role('region',name='旅の手帳').inner_text()
    page.get_by_role('button',name='手帳を閉じる').click()
    page.locator('.mgr-map-close').click()

    for control, hidden, shown in [('季節','winter','summer'),('時刻','night','day'),('天候','rain','sunny')]:
        select(control,hidden)
        page.wait_for_function('()=>!('+visible+')()')
        page.get_by_role('button',name=label,exact=True).wait_for(state='hidden')
        assert page.evaluate("""async()=>{const r=__meguruRun;
            for(let i=0;i<8;i++){
                await new Promise(requestAnimationFrame);
                if(r.renderer.coastFind(r.player)?.life==='dragonfly')return false;
            }
            return true}""")
        select(control,shown)
        page.wait_for_function(visible)

    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("""window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'""",timeout=120000)
    persisted = page.evaluate("""JSON.parse(localStorage.getItem('meguru-coast-expedition:observations:v1'))""")
    assert persisted['水辺のトンボ'] == 1 and not errors, errors
    return dict(journey=journey,observation='水辺のトンボ',count=persisted['水辺のトンボ'])


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',required=True)
    parser.add_argument('--executable')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in {'localhost','127.0.0.1'}:
        parser.error('A seeded localhost trial is required')
    with sync_playwright() as playwright:
        browser=playwright.webkit.launch(executable_path=args.executable)
        page=browser.new_page(**playwright.devices['iPhone 13'])
        print(json.dumps(verify(page,args.url),ensure_ascii=False))
        browser.close()
