"""Use the ordinary cast/reel buttons with the environment motion level at zero."""
import argparse
import json
import time
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--room', required=True)
    ap.add_argument('--webkit', required=True)
    ap.add_argument('--out', required=True, type=Path)
    ap.add_argument('--candidate', type=Path, help='Substitute only these two local fishing modules for a matched pre-release test')
    args = ap.parse_args()
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=args.webkit)
        ctx = browser.new_context(**dict(pw.devices['iPhone 13'], device_scale_factor=1))
        if args.candidate:
            if urlsplit(args.room).hostname not in {'localhost','127.0.0.1'}:
                raise ValueError('Local source comparisons require a loopback room')
            def local_source(route):
                name = Path(urlsplit(route.request.url).path).name
                route.fulfill(body=(args.candidate/'art/coast'/name).read_bytes(),content_type='text/javascript')
            for name in ('shore-life.mjs','pier-visitor.mjs'):
                ctx.route('**/art/coast/'+name+'*',local_source)
        page = ctx.new_page()
        page.set_default_navigation_timeout(180000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)[:160]))
        page.goto(args.room,wait_until='domcontentloaded')
        pier = page.locator('a[href*="scene=fishing-float"]').first.get_attribute('href')
        page.goto(urljoin(args.room,pier),wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#mgrTalk')?.textContent.includes('釣り糸をたらす') && __meguruRun?.renderer?.is3D",polling=200,timeout=210000)
        page.evaluate('() => __meguruRun.renderer.setAnimLevel(0)')
        talk = page.locator('#mgrTalk')
        begin = time.monotonic()
        talk.tap(timeout=60000)
        page.wait_for_function("document.querySelector('#mgrTalk').textContent.includes('魚を引き上げる')",polling=100,timeout=90000)
        reel = talk.inner_text()
        seconds = time.monotonic() - begin
        talk.tap()
        page.wait_for_function("document.querySelector('#mgrTalk').textContent.includes('釣り糸をたらす')",polling=100,timeout=60000)
        note = page.evaluate("() => Array.from(document.querySelectorAll('.mg-msg, .mg-toast, #mgrHint')).map(n=>n.textContent).join(' ')")
        receipt = {'environment':'Linux WebKit; iPhone 13 touch viewport', 'level':0, 'reelLabel':reel,
                   'castToDriverObservedReelSeconds':round(seconds,2), 'nextCast':talk.inner_text(),
                   'errors':errors, 'candidateOverrides':bool(args.candidate),'message':note}
        args.out.write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
        print(json.dumps(receipt,ensure_ascii=False))
        assert not errors
        browser.close()
