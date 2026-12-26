"""Walk between the fish-market hatch and the rockpool using the normal mobile controls."""
import argparse
import json
import math
from pathlib import Path
from time import monotonic
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright

POSE = """()=>{const r=__meguruRun,p=r.player,c=r.sim.camera;return {
  x:p.x,z:p.z,yaw:c.yaw,heading:p.heading,rid:r.world.regionId,
  spot:document.querySelector('.mgr-spot').textContent,
  action:document.querySelector('#mgrTalk').getClientRects().length ? document.querySelector('#mgrTalk').textContent.trim() : null,
  entries:r.renderer.fieldNotes().map(e=>e.name)
}}"""


SHORE_APPROACH = [(865, 5210), (866, 5110), (854, 5050), (851, 4955),
                  (863, 4855), (905, 4800), (976, 4817)]
HATCH_TO_POOL = [(973, 4775), (895, 4680)]
COOK = '浜の料理人と話す'
CRAB = '磯のカニを見つける'

COUNT_INPUT = """()=>{
  window.hatchInputs = {walk:0, talk:0, untrusted:0};
  document.addEventListener('pointerdown',event=>{
    if(!event.isTrusted) hatchInputs.untrusted++;
    if(event.target.closest('.mg-pad-vector')) hatchInputs.walk++;
    if(event.target.closest('#mgrTalk')) hatchInputs.talk++;
  },true);
}"""


def run(room, output, webkit, entry=None, chromium=None):
    report = {
        'platform': ('Linux Chromium, iPhone 13 viewport, touchscreen on walk pad and buttons' if chromium else
                     'Linux WebKit, iPhone 13 viewport, pointer on walk pad and touch on buttons'),
        'method': 'No QA placement, simulation stepping or camera writes. All legs use the visible movement pad.',
        'stops': [], 'dialogue': [], 'errors': [], 'httpErrors': [],
    }
    start = monotonic()

    def save():
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')

    with sync_playwright() as pw:
        if chromium:
            browser = pw.chromium.launch(executable_path=chromium, args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        else:
            browser = pw.webkit.launch(**({'executable_path': webkit} if webkit else {}))
        device = dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block')
        page = browser.new_page(**device)
        page.set_default_timeout(260000)
        touch_session = page.context.new_cdp_session(page) if chromium else None

        def touch(kind, x=0, y=0):
            points = [] if kind=='touchEnd' else [dict(id=1,x=x,y=y,radiusX=3,radiusY=3,force=.75)]
            touch_session.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':points})
        page.on('pageerror', lambda error: report['errors'].append(str(error)))

        def check_response(response):
            if response.status >= 400:
                # Summarize the public asset path only. Links and query strings
                # can contain test-room state and do not belong in QA reports.
                request_details = dict(status=response.status, path=urlsplit(response.url).path,
                                       resource=response.request.resource_type)
                if request_details not in report['httpErrors']:
                    report['httpErrors'].append(request_details)

        page.on('response', check_response)
        page.add_init_script(f'({COUNT_INPUT})()')
        page.goto(room, wait_until='domcontentloaded')
        hatch = page.get_by_role('link', name='料理人のいる窓へ', exact=True)
        entry = entry or ('料理人のいる窓へ' if hatch.count() else '魚市場から歩く')
        report['entry'] = entry
        href = page.get_by_role('link', name=entry, exact=True).first.get_attribute('href')
        page.goto(urljoin(room, href), wait_until='domcontentloaded')
        page.wait_for_function("""
            window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'
            && __meguruRun.renderer.stats3d()?.panorama
        """)
        pad = page.locator('.mg-pad-vector').last

        def record(name):
            state = page.evaluate(POSE)
            report['stops'].append(dict(place=name, elapsed=round(monotonic()-start, 1), **state))
            report['inputs'] = page.evaluate('hatchInputs')
            save()
            print(name, round(state['x']), round(state['z']), state['action'], flush=True)
            return state

        def go(x, z, label, radius=21, action=None):
            pad.scroll_into_view_if_needed()
            rect = pad.bounding_box()
            cx = rect['x'] + rect['width']/2
            cy = rect['y'] + rect['height']/2
            if touch_session:
                touch('touchStart',cx,cy)
            else:
                page.mouse.move(cx,cy)
                page.mouse.down()
            previous = None
            stalled = 0
            try:
                for _ in range(90):
                    now = page.evaluate(POSE)
                    dx, dz = x - now['x'], z - now['z']
                    distance = math.hypot(dx, dz)
                    if (not action and distance <= radius) or (action and now['action'] == action):
                        break
                    if previous:
                        step = math.hypot(now['x']-previous['x'], now['z']-previous['z'])
                        stalled = stalled+1 if step < 0.2 else 0
                    if stalled > 9:
                        raise AssertionError(f'Blocked on {label} at ({now["x"]:.2f}, {now["z"]:.2f})')
                    previous = now
                    # The camera eases round behind a turning walker. Correct the
                    # next stick direction for the actual camera without moving it.
                    angle = math.atan2(dx, dz) - now['yaw']
                    strength = min(26, max(6, distance * 0.4))
                    next_x, next_y = cx+math.sin(angle)*strength, cy-math.cos(angle)*strength
                    if touch_session:
                        touch('touchMove',next_x,next_y)
                    else:
                        page.mouse.move(next_x,next_y)
                    page.wait_for_timeout(230)
                else:
                    raise AssertionError(f'No arrival at {label}: ({x}, {z})')
            finally:
                if touch_session:
                    touch('touchEnd')
                else:
                    page.mouse.up()
            return record(label)

        def talk(label, expected):
            page.get_by_role('button', name=label, exact=True).tap()
            banner = page.locator('#mgrBanner').filter(has_text=expected)
            banner.wait_for(state='visible')
            report['dialogue'].append(banner.inner_text())
            save()

        try:
            record('試遊入口')
            if entry == '魚市場から歩く':
                for x, z in SHORE_APPROACH:
                    go(x, z, '市場の浜側を回る', 20)
                go(1008, 4860, '荷受け窓', 14, COOK)
            talk(COOK, '釣り桟橋')
            for x, z in HATCH_TO_POOL:
                go(x, z, '磯への浜道', 24)
            go(815, 4592, '作業桟橋の手前', 16, CRAB)
            talk(CRAB, 'イソガニ')
            assert record('イソガニを観察')['entries'] == ['イソガニ']
            for x, z in reversed(HATCH_TO_POOL):
                go(x, z, '市場への浜道', 24)
            go(1008, 4860, '同じ荷受け窓', 14, COOK)
            talk(COOK, '昔から食卓')
            record('観察の話を返す')
            assert len(report['dialogue']) == 3 and report['dialogue'][0] != report['dialogue'][-1]
            assert report['inputs']['walk'] >= 4 and report['inputs']['talk'] == 3
            assert not report['inputs']['untrusted'] and not report['errors']
            assert all(stop['rid'] == 'sea' for stop in report['stops'])
        except Exception:
            record('確認中断')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('room')
    parser.add_argument('output', type=Path)
    engines=parser.add_mutually_exclusive_group()
    engines.add_argument('--webkit')
    engines.add_argument('--chromium',help='Use this Chromium executable with the emulated touchscreen')
    parser.add_argument('--entry', choices=['魚市場から歩く', '料理人のいる窓へ'])
    options = parser.parse_args()
    if urlsplit(options.room).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('Use the local packaged preview')
    run(options.room, options.output, options.webkit, options.entry, options.chromium)
