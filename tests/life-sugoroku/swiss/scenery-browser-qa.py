"""Exercise the private scenery comparison against a packaged preview."""
import io
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[3]/'docs/jungfrau-stage/pilot'
base = os.environ.get('NAOKORO_PREVIEW_URL', 'http://127.0.0.1:3000').rstrip('/')
cases = [('japan',13),('current',18),('pilot',18)]
with sync_playwright() as pw:
    for browser_name,default_path in [('chromium','/usr/bin/chromium'),('webkit','/tmp/ch-webkit')]:
        browser = getattr(pw,browser_name).launch(executable_path=os.getenv(browser_name.upper()+'_PATH',default_path),
            args=['--no-sandbox'] if browser_name=='chromium' else [])
        page = browser.new_page(viewport={'width':390,'height':844},has_touch=True)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
        page.goto(base+'/')
        page.locator('.scenery-preview-link a').tap()
        page.wait_for_selector('a[href="/qa/?screen=overview"]')
        assert '/qa/full/' in page.url
        page.goto(base+'/qa/')
        page.locator('a[href="/qa/scenery/"]').tap()
        page.wait_for_selector('#choices button')
        assert page.locator('#stop option').count()==12
        saves=page.evaluate('JSON.stringify(Object.entries(localStorage).sort())')
        for scene,start in cases:
            for zoom in ('normal','near','wide'):
                page.goto(f'{base}/qa/scenery/?scene={scene}&zoom={zoom}&stop={start}')
                page.wait_for_selector('#choices button')
                assert page.locator('#stop').input_value()==str(start)
                assert page.locator('[data-zoom][aria-pressed=true]').get_attribute('data-zoom')==zoom
                assert page.locator('[data-scene][aria-pressed=true]').get_attribute('data-scene')==scene
                page.evaluate('Promise.all([...document.querySelectorAll("svg image[href]")].map(el=>{const img=new Image();img.src=el.getAttribute("href");return img.decode()}))')
                if browser_name=='chromium' and os.getenv('CAPTURE')=='1':
                    Image.open(io.BytesIO(page.locator('main').screenshot())).convert('RGB').save(out/f'{scene}-{zoom}.webp',quality=88)
        for scene,fork in [('pilot',10),('current',10),('japan',13)]:
            page.locator(f'[data-scene="{scene}"]').tap()
            page.locator('#stop').select_option(str(fork))
            exits=page.locator('#choices [data-to]').evaluate_all('(els)=>els.map(b=>b.dataset.to)')
            assert len(exits)==2
            for dest in exits:
                page.locator('#stop').select_option(str(fork))
                page.locator('[data-to="'+dest+'"]').tap()
                page.wait_for_function('(id)=>document.querySelector("#stop").value===id',arg=dest)
                assert 'stop='+dest in page.url
        page.locator('[data-scene="pilot"]').tap()
        page.locator('#stop').select_option('10')
        page.locator('[data-zoom="wide"]').tap()
        page.locator('#art [data-node="18"]').tap()
        assert page.locator('#stop').input_value()=='18'
        page.locator('[data-zoom="near"]').tap()
        page.locator('[data-to="19"]').tap()
        if browser_name=='chromium' and os.getenv('CAPTURE')=='1':
            page.wait_for_function('()=>{const t=document.querySelector("#pawn").transform.baseVal.consolidate().matrix;return t.e>=485&&t.e<553}')
            image=Image.open(io.BytesIO(page.screenshot())).convert('RGB')
            image.save(out/'pilot-bridge.webp',quality=88)
        page.wait_for_function('document.querySelector("#stop").value==="19"')
        page.locator('#stop').select_option('21')
        page.locator('#choices button').tap()
        assert page.locator('#stop').input_value()=='10'
        for w in (320,375,390,430):
            for width,height in ((w,844),(844,w)):
                page.set_viewport_size({'width':width,'height':height})
                page.locator('[data-zoom="wide"]').tap()
                page.locator('[data-zoom="normal"]').tap()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert saves==page.evaluate('JSON.stringify(Object.entries(localStorage).sort())')
        assert not errors,errors
        print(browser_name, '9 comparison views, 6 fork exits, bridge crossing, endpoint restart, 8 viewports and save isolation passed', flush=True)
        browser.close()
