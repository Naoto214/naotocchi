"""Measure eight ordinary fish-market views with normal camera input and the trial's frame probe."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


SAMPLE = """count => new Promise((resolve, reject) => {
  const run = __meguruRun, samples = [], player = run.player;
  let begin;
  const pose = () => [player.x, player.z, run.sim.camera.yaw, run.sim.camera.pitch];
  const detach = run.renderer.measureFrames({
    connect() {}, interrupt() { reject(new Error('Renderer interrupted')); },
    before(now) { begin = now; },
    after(prepare, submit, info, dpr) {
      samples.push({begin, prepare, submit, calls: info.calls, triangles: info.triangles, dpr});
      if (samples.length === count) {
        detach();
        resolve({pose:pose(), samples, coast:run.renderer.stats3d().coastArt.state});
      }
    }
  });
  if (!detach) reject(new Error('Open the trial device-measurement entry'));
})"""


def survey(browser, device, base, folder, backend, samples):
    folder.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(**device, service_workers='block')
    page = context.new_page()
    page.set_default_timeout(120000)
    issues = []
    page.on('pageerror', lambda error: issues.append(str(error)[:180]))
    page.on('console', lambda msg: issues.append(msg.text[:180]) if 'shader error' in msg.text.lower() else None)
    try:
        page.goto(base, wait_until='domcontentloaded')
        page.get_by_text('描画計測と端末での比較', exact=True).click()
        href = page.get_by_role('link', name='標準画質で端末を測る', exact=True).get_attribute('href')
        page.goto(urljoin(base, href), wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state === 'ready' && __meguruRun.renderer.stats3d().panorama")
        print('Market ready', base, flush=True)
        wrap = page.locator('.mgr-wrap')
        wrap.scroll_into_view_if_needed()
        rect = wrap.bounding_box()
        cdp = context.new_cdp_session(page) if backend == 'chromium' else None
        x, y = rect['x'] + rect['width'] * .22, rect['y'] + rect['height'] * .54
        # The camera uses .006 radians per CSS pixel of pointer travel.
        stride = math.pi / 4 / .006
        def turn():
            if cdp is None:
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + stride, y, steps=2)
                page.mouse.up()
                return
            for event, dx in [('touchStart', 0), ('touchMove', stride/2), ('touchMove', stride), ('touchEnd', stride)]:
                points = [] if event == 'touchEnd' else [{'id':1, 'x':x+dx, 'y':y, 'radiusX':2, 'radiusY':2, 'force':.8}]
                cdp.send('Input.dispatchTouchEvent', {'type':event, 'touchPoints':points})
        result = {'scene':'device', 'lighting':'standard', 'deviceProfile':'iPhone 13 viewport',
                  'renderer':('Linux Chromium / SwiftShader' if cdp else 'Linux WebKit / software WebGL'),
                  'pointer':'touch' if cdp else 'mouse drag', 'frameDefinition':'actual Three.js submissions',
                  'views':[], 'errors':issues}
        source_yaw = None
        for i in range(8):
            if i:
                turn()
            frame = page.evaluate('()=>__meguruRun.renderer.frames3d()')
            page.wait_for_function('n=>__meguruRun.renderer.frames3d()>=n+3', arg=frame)
            view = page.evaluate(SAMPLE, samples)
            px, pz, yaw, pitch = view['pose']
            if source_yaw is None:
                source_yaw = yaw
            delta = math.remainder(yaw - source_yaw - i*math.pi/4, math.tau)
            assert abs(delta) < .023 and (px, pz) == (900,5290), (i, view['pose'], delta)
            view['degreesFromStart'] = 45*i
            result['views'].append(view)
            if i % 2 == 0:
                wrap.screenshot(path=str(folder/f'view-{i*45}.jpg'), type='jpeg', quality=86, scale='css')
            print('Measured', 45*i, 'degrees', flush=True)
            (folder/'orbit.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')
        assert not issues, issues
    finally:
        context.close()


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--url', required=True, help='Local verified private-room landing page')
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--engine',choices=['chromium','webkit'],default='webkit')
    cli.add_argument('--executable')
    cli.add_argument('--frames', type=int, default=6, choices=range(3,61), metavar='3..60')
    args = cli.parse_args()
    with sync_playwright() as playwright:
        if args.engine=='chromium':
            browser=playwright.chromium.launch(executable_path=args.executable or '/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        else:
            local_webkit = Path('/tmp/621pw/webkit-2336/pw_run.sh')
            executable = args.executable or (str(local_webkit) if local_webkit.is_file() else None)
            browser = playwright.webkit.launch(executable_path=executable)
        try:
            survey(browser, playwright.devices['iPhone 13'], args.url, args.out, args.engine, args.frames)
        finally:
            browser.close()
