"""Time a passenger's ride from the actual boarding click to the open door."""
import argparse
import json
import hashlib
import re
import subprocess
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
MONITOR = """() => {
  const button = document.querySelector('#mgrTalk');
  const result = window.rideTimes = {pause:[], frames:[]};
  button.addEventListener('click', () => {
    if (button.textContent.includes('星の上駅行き')) result.board = performance.now();
  }, {capture:true});
  new MutationObserver(() => {
    if (result.board && !result.door && button.textContent.includes('上駅で おりる')) result.door = performance.now();
  }).observe(button,{attributes:true, childList:true, characterData:true, subtree:true});
  const real = requestAnimationFrame;
  window.requestAnimationFrame = fn => real(t => {
    if (window.slowRide && fn.name === 'frameFn') {
      // Deliberately restrict only the game, not the browser or the stopwatch.
      setTimeout(() => real(s => { result.frames.push(s); fn(s); }), 1000);
    } else fn(t);
  });
}"""


def capture(browser, profile, base, source, reduced, pause, out):
    context = browser.new_context(**profile, reduced_motion='reduce' if reduced else 'no-preference', service_workers='block')
    page = context.new_page()
    page.set_default_timeout(160000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)[:150]))
    try:
        js = subprocess.check_output(['git','show',source+':meguru.js'],cwd=ROOT)
        served=[]
        def serve_runtime(route):
            served.append(hashlib.sha256(js).hexdigest())
            route.fulfill(body=js, content_type='text/javascript')
        page.route(re.compile(r'/expedition/meguru\.js(?:\?.*)?$'), serve_runtime)
        page.goto(base, wait_until='domcontentloaded')
        url = page.get_by_role('link', name='鳥居から山ろく駅へ', exact=True).get_attribute('href')
        page.goto(urljoin(base, url), wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.world.hinterland?.lift && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'")
        page.evaluate("()=>{const r=__meguruRun,s=r.world.hinterland.lift.platform;r.setPlayer(s.x,s.z);r.sim.placeParty()}")
        start = page.get_by_role('button', name='星の上駅行きに のる', exact=True)
        start.wait_for(state='visible')
        assert len(served)==1, 'The game did not load its pinned timing code'
        page.evaluate(MONITOR)
        page.evaluate('()=>{window.slowRide=true}')
        page.wait_for_function('rideTimes.frames.length>0')
        page.evaluate('()=>{rideTimes.frames.length=0}')
        start.evaluate('(b)=>b.click()')
        if pause:
            page.wait_for_function('__meguruRun.world.hinterland.lift.progress>0')
            page.evaluate("""() => {Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
              document.dispatchEvent(new Event('visibilitychange'));rideTimes.pause.push(performance.now(),__meguruRun.world.hinterland.lift.progress);}""")
            page.wait_for_timeout(3300)
            page.evaluate("""() => {rideTimes.pause.push(performance.now(),__meguruRun.world.hinterland.lift.progress);
              delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}""")
        page.wait_for_function('window.rideTimes?.door')
        report = page.evaluate('rideTimes')
        assert report['frames'], 'The controlled slow game frames never ran'
        if pause: assert report['pause'][1]==report['pause'][3], report
        seconds=(report['door']-report['board'])/1000
        hidden=(report['pause'][2]-report['pause'][0])/1000 if pause else 0
        report.update(source=source, moduleSha256=served[0], reducedMotion=reduced, clock='live performance.now',
                      hiddenSeconds=round(hidden,3), wallSeconds=round(seconds,3), visibleSeconds=round(seconds-hidden,3))
        page.evaluate('()=>{window.slowRide=false}')
        page.get_by_role('button', name='星の上駅で おりる', exact=True).evaluate('(b)=>b.click()')
        page.wait_for_function("__meguruRun.world.regionId==='star_stop'")
        report['arrival']=page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
        assert report['arrival']==[0,250] and not errors, errors
        report['errors']=errors
        out.write_text(json.dumps(report,indent=2)+'\n')
        print(source,reduced,pause,report['wallSeconds'],report['visibleSeconds'],len(report['frames']),flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--url',required=True)
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--before',required=True)
    cli.add_argument('--after',required=True)
    cli.add_argument('--cases', nargs='+', choices=['old','new','hidden'], default=['old','new','hidden'])
    cli.add_argument('--webkit',default='/tmp/621pw/webkit-2336/pw_run.sh')
    args=cli.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as play:
        browser=play.webkit.launch(executable_path=args.webkit)
        try:
            for label,ref,reduced,paused in [('old',args.before,True,False),('new',args.after,True,False),('hidden',args.after,False,True)]:
                if label not in args.cases:continue
                capture(browser,play.devices['iPhone 13'],args.url,ref,reduced,paused,args.out/(label+'.json'))
        finally:
            browser.close()
