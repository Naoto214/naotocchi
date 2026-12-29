"""Check the actual fishing controls on short phone rows with a touch browser."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
ORIGIN = 'http://coast.test'
SHELL = """<!doctype html><html lang="ja"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta charset="utf-8"><style>
body{margin:0;font-family:system-ui} main{width:calc(100% - 32px);max-width:420px;margin:8px auto}
#shore{height:130px;position:relative}.mg-pad-row{display:flex}.pad{height:90px}
</style><main><div id="shore"><button>もちもの</button></div><div class="mg-pad-row"><button class="pad">歩く</button></div></main>
<script type="module">
import {watchFloat,playLine} from './art/coast/shore-fishing-controls.mjs';
const shore=document.querySelector('#shore'),life=new AbortController();
const state={id:'kisu',running:false,tension:.49,progress:0,control:'rest'};
let panel;window.inputs=[];
window.waitForBite=()=>{panel=watchFloat(shore,()=>{inputs.push('hook');panel.close();panel=playLine(shore,(kind,event)=>inputs.push(kind+' '+event),()=>panel.close(),life.signal,true);panel.update(state);},()=>panel.close(),life.signal);panel.update('wait');};
window.bite=()=>panel.update('bite');
window.advance=(partial)=>panel.update(Object.assign(state,partial));
window.ready=true;
</script></html>"""


def run(browser, width):
    def serve(route):
        path = route.request.url.removeprefix(ORIGIN)
        if path == '/':
            route.fulfill(body=SHELL, content_type='text/html')
        elif path in ('/art/coast/shore-fishing-controls.mjs', '/art/coast/fish-journal.mjs'):
            route.fulfill(body=(ROOT / path[1:]).read_bytes(), content_type='text/javascript')
        else:
            route.abort()

    ctx = browser.new_context(viewport={'width': width, 'height': 568}, has_touch=True, is_mobile=True)
    try:
        ctx.route('**/*', serve)
        page = ctx.new_page()
        page.goto(ORIGIN)
        page.wait_for_function('window.ready===true')
        page.evaluate('waitForBite()')
        wind = page.get_by_role('button', name='ひく・巻く', exact=True)
        ease = page.get_by_role('button', name='糸をゆるめる', exact=True)
        quit_button = page.get_by_role('button', name='釣りをやめる', exact=True)
        assert wind.inner_text() == '↓' and ease.inner_text() == '↑'
        assert wind.is_disabled() and ease.is_disabled()
        page.evaluate('bite()')
        assert wind.is_enabled() and wind.get_attribute('data-recommended') == 'true'
        old_positions = [button.bounding_box() for button in (wind, ease, quit_button)]
        wind.tap()
        assert page.evaluate('inputs') == ['hook']
        assert wind.get_attribute('data-recommended') == 'true'
        for button, before in zip((wind, ease, quit_button), old_positions):
            after = button.bounding_box()
            assert after['width'] >= 44 and after['height'] >= 44
            assert after['x'] + after['width'] <= width and after['x'] >= 0
            assert abs(after['x']-before['x']) < 1 and abs(after['y']-before['y']) < 1

        wind.tap()
        page.evaluate("advance({running:true, tension:.82, progress:.37, control:'wind'})")
        assert wind.get_attribute('aria-pressed') == 'true' and ease.get_attribute('data-recommended') == 'true'
        assert page.get_by_role('progressbar', name='引きよせ').get_attribute('aria-valuenow') == '37'
        assert page.get_by_role('meter', name='糸のはり').get_attribute('aria-valuenow') == '82'
        assert page.get_by_text('37%', exact=True).is_visible() and page.get_by_text('82%', exact=True).is_visible()
        assert '↑' in page.get_by_role('status').inner_text()
        assert page.get_by_role('status').bounding_box()['y'] >= page.locator('#shore').bounding_box()['height']
        ease.tap()
        page.evaluate("advance({control:'ease'})")
        assert 'ゆるめている' in page.get_by_role('status').inner_text()
        assert page.get_by_role('meter', name='糸のはり').get_attribute('aria-valuenow') == '82'
        assert page.evaluate('inputs') == ['hook','wind down','wind up','ease down','ease up']
        quit_button.tap()
        assert page.get_by_role('button', name='もちもの').is_visible()
        print(f'{width}px: waiting, hook, both real taps, gauges, target positions and cancellation passed')
    finally:
        ctx.close()


if __name__ == '__main__':
    opts = argparse.ArgumentParser(description=__doc__)
    opts.add_argument('--chromium', default='/usr/bin/chromium')
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(executable_path=opts.parse_args().chromium, args=['--no-sandbox'])
        try:
            for screen_width in (320, 390):
                run(chrome, screen_width)
        finally:
            chrome.close()
