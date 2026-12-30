"""Walk to the plover feeding grounds via the beach, read the field note, then revisit at night."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from walk_market_to_ship import WALK


def verify(page, url, photo=None):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script('performance.setResourceTimingBufferSize(3000)')
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d?.()?.coastArt?.state==='ready'", timeout=100000)
    page.locator('select[aria-label="時刻"]').select_option('evening',force=True)
    page.wait_for_function("__meguruRun.renderer.soundscape().env.time==='evening'")
    patches = page.evaluate("""async () => {
      const r=__meguruRun;
      const moduleUrl=performance.getEntriesByType('resource').find(e=>e.name.includes('/strand-plovers.mjs')).name;
      const {ploverPatches}=await import(moduleUrl);
      const bank=z=>{const pts=r.world.terrain.pts, i=pts.findIndex(pt=>pt[1]>=z), a=pts[i-1], b=pts[i];
        return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);};
      r.setPlayer(900,5290);r.sim.placeParty();r.sim.setCameraMotion(false);
      window.walkOrigin=r.world;window.walkGates=0;
      return ploverPatches(bank);
    }""")
    patch = patches[0]
    x,z = patch['x'],patch['z']
    def walk(px, pz, tolerance=10):
        result = page.evaluate(WALK, [px, pz, tolerance])
        assert result['same']
        return result['steps']
    def tap(label):
        page.get_by_role('button', name=label, exact=True).click(timeout=18000)
    steps = [walk(895,5145), walk(875,5095)]
    tap('魚屋さんに浜の話を聞く')
    page.wait_for_function("document.body.innerText.includes('小さな足あとが二列')")
    clearance = page.evaluate("""()=>{
      const r=__meguruRun, s=r.sim, stall=r.world.harbour.artStudy.marketStall;
      const {across,depth}=stall.seller, cos=Math.cos(stall.yaw), sin=Math.sin(stall.yaw);
      const x=stall.x+across*cos+depth*sin,z=stall.z+across*sin-depth*cos;
      s.step(.02,{x:0,y:0},true);
      for(let n=0;n<60;n++){
        s.camera.yaw=Math.atan2(x-s.player.x,z-s.player.z);
        s.step(.02,{x:0,y:-1},true);
      }
      return Math.hypot(x-s.player.x,z-s.player.z);
    }""")
    assert 20 < clearance < 80, clearance
    steps.extend([walk(895,5145), walk(x+144,z-94)])
    tap('砂の足あとをたどる')
    steps.append(walk(x+84,z-37))
    page.evaluate("([x,z])=>{let r=__meguruRun;r.sim.camera.yaw=Math.atan2(x-r.player.x,z-r.player.z);r.sim.camera.pitch=-.01;r.player.heading=r.sim.camera.yaw}", [x,z])
    tap('浜の小鳥を観察する')
    page.wait_for_function("__meguruRun.renderer.fieldNotes().some(x=>x.name==='シロチドリ')")
    if photo:
        page.wait_for_timeout(450)
        page.locator('.mgr-wrap').screenshot(path=str(photo))
    page.locator('select[aria-label="時刻"]').select_option('night', force=True)
    page.wait_for_function("__meguruRun.renderer.soundscape().env.time==='night'")
    page.get_by_role('button',name='浜の小鳥を観察する',exact=True).wait_for(state='hidden',timeout=15000)
    steps.append(walk(x+144,z-94))
    tap('砂の足あとをたどる')
    page.wait_for_function("document.body.innerText.includes('明るいうちに')")
    steps.extend([walk(895,5145), walk(875,5095)])
    tap('魚屋さんに浜の話を聞く')
    page.wait_for_function("document.body.innerText.includes('岩になった扇貝')")
    assert not errors,errors
    gates=page.evaluate("window.walkGates")
    assert gates==0
    return dict(steps=steps,autoGates=gates,dayBird=True,nightTracks=True,
                sellerClearance=round(clearance,1),shopkeeperBefore='tracks',
                shopkeeperAfter='cave',pageErrors=len(errors))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',required=True)
    parser.add_argument('--photo',type=Path)
    parser.add_argument('--browser')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ('127.0.0.1','localhost'):
        parser.error('Use the local seeded trial')
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.browser)
        try:
            print(json.dumps(verify(browser.new_page(**pw.devices['iPhone 13']),args.url,args.photo)))
        finally:
            browser.close()
