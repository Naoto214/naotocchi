"""Exercise each real coastal specimen and the portable tools through mobile touch.

The survey selects a fixture starting point for each species. The last approach
uses the normal walking pad. Catch and dig through the visible controls only.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urljoin
from PIL import Image
import argparse
import io
import math
import json
args = argparse.ArgumentParser()
args.add_argument('--base', required=True)
args.add_argument('--out', required=True, type=Path)
options = args.parse_args()
base, out = (options.base.rstrip('/'), options.out)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, device_scale_factor=1, has_touch=True, service_workers='block')
    page.set_default_timeout(30000)
    errs = []
    page.on('pageerror', lambda e: (errs.append(str(e)), print('PAGE ERROR', e, flush=True)))
    page.add_init_script("document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')window.touches=(window.touches||0)+1},true)")
    page.goto(base + '/expedition/', wait_until='domcontentloaded')
    url = urljoin(base, page.get_by_role('link', name='魚市場から歩く', exact=True).first.get_attribute('href'))
    print(url, flush=True)
    page.goto(url, wait_until='domcontentloaded')

    def init():
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'", timeout=150000)
        page.evaluate("async()=>{const r=__meguruRun;window.gs=r.renderer.char3dPresenter.scene;window.qt=await import('./vendor/three-0.170.0/three.module.min.js');\n    const original=gs.onBeforeRender;gs.onBeforeRender=function(a,b,c,...d){original.call(this,a,b,c,...d);if(c.isPerspectiveCamera)window.cam=c};\n    r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx:document.querySelector('#mgrCanvas').getContext('2d'),W:220,H:206});\n    window.bag=()=>JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')||'{}');\n    window.place=(x,z,yaw)=>{r.setPlayer(x,z);r.sim.camera.yaw=r.player.heading=yaw;r.sim.camera.pitch=.29;r.sim.setCameraMotion(false);r.sim.placeParty()};\n  }")
        page.wait_for_function("gs.getObjectByName('coast:field-sites')?.children.length>0 && !!cam")
    init()
    for label, v in [('季節', 'summer'), ('時刻', 'morning'), ('天候', 'sunny')]:
        page.get_by_label(label, exact=True).select_option(v, force=True)
    points = page.evaluate("()=>{const nodes=gs.getObjectByName('coast:field-sites').children;return nodes.filter(n=>n.name.startsWith('field:')).map(n=>({name:n.name,x:n.position.x,z:-n.position.z,y:n.position.y,yaw:n.rotation.y}));}")
    print(json.dumps(points), flush=True)
    (out / 'field-sites.json').write_text(json.dumps(points, indent=1))

    def tap(name):
        b = page.get_by_role('button', name=name, exact=True).first
        b.wait_for()
        pt = b.evaluate("b=>{b.scrollIntoView({block:'nearest',behavior:'instant'});const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:b.contains(document.elementFromPoint(x,y))}}")
        assert pt['hit'], (name, pt)
        page.touchscreen.tap(pt['x'], pt['y'])
        print('tap', name, flush=True)

    def shot(file):
        canvas = page.locator('.mgr-wrap').first
        canvas.evaluate("b=>b.scrollIntoView({block:'start',behavior:'instant'})")
        r = canvas.bounding_box()
        img = page.screenshot(timeout=35000)
        im = Image.open(io.BytesIO(img)).crop((r['x'], r['y'], r['x'] + r['width'], r['y'] + r['height']))
        im.save(out / (file + '.png'))
        return im
    visits = []
    for id in ['ageha', 'hadrosaur-tooth', 'aburazemi', 'tonosama', 'theropod-track', 'ceratopsian-frill']:
        tool = 'shovel' if '-' in id else 'net'
        if page.evaluate('bag().fieldTool || ""') != tool:
            tap('もちもの・魚図鑑')
            tap('虫あみを持つ' if tool == 'net' else 'スコップを持つ')
        candidates = [pt for pt in points if pt['name'].split(':')[1] == id]
        s = next((pt for pt in candidates if pt['name'].endswith(':6'))) if id == 'hadrosaur-tooth' else candidates[0]
        x, z = (s['x'], s['z'])
        dx, dz = (-1, 0) if id == 'aburazemi' else (1, 0) if id == 'hadrosaur-tooth' else (0, -1)
        aim = math.atan2(-dx, -dz)
        page.evaluate('v=>place(...v)', [x + dx * 64, z + dz * 64, aim])
        btn = 'あみを振る' if tool == 'net' else 'スコップで掘る'
        page.wait_for_function("s=>document.querySelector('#mgrTalk')?.textContent===s", arg=btn, timeout=35000)
        before = page.evaluate('()=>({x:__meguruRun.player.x,z:__meguruRun.player.z})')
        pad = page.locator('.mg-pad-vector').last
        pad.scroll_into_view_if_needed()
        rect = pad.bounding_box()
        cx = rect['x'] + rect['width'] * 0.5
        cy = rect['y'] + rect['height'] * 0.5
        session = page.context.new_cdp_session(page)

        def touch(kind, y):
            session.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if y is None else [{'x': cx, 'y': y, 'radiusX': 4, 'radiusY': 4, 'force': 0.8, 'id': 1}]})
        touch('touchStart', cy)
        touch('touchMove', cy - 26)
        try:
            page.wait_for_function('a=>Math.hypot(__meguruRun.player.x-a.x,__meguruRun.player.z-a.z)>8', arg=before, timeout=17500)
        finally:
            touch('touchEnd', None)
            session.detach()
        if id == 'ageha':
            shot('field-butterfly')
        tap(btn)
        page.wait_for_function('id=>bag().fieldBook?.[id]?.count===1', arg=id, timeout=30000)
        if id in ('hadrosaur-tooth', 'aburazemi'):
            shot('field-' + id)
        rec = page.evaluate("id=>({item:bag().items[id],entry:bag().fieldBook[id],held:bag().fieldTool,local:document.querySelector('#mgrStatus')?.innerText})", id)
        assert rec['item'] == 1, rec
        visits.append(rec)
        print('record', id, rec, flush=True)
    tap('もちもの・魚図鑑')
    tap('むし図鑑をひらく')
    page.get_by_text('アブラゼミ', exact=True).last.wait_for()
    tap('もちものに戻る')
    tap('化石図鑑をひらく')
    page.get_by_text('獣脚類の足あと化石', exact=True).last.wait_for()
    touches = page.evaluate('window.touches')
    assert touches >= 18
    print('Both notebooks open', flush=True)
    page.reload(wait_until='domcontentloaded')
    init()
    record = page.evaluate("()=>({tool:bag().fieldTool,book:bag().fieldBook,items:bag().items,visible:gs.getObjectByName('coast:held-field-tool')?.visible})")
    assert len(record['book']) == 6 and record['tool'] == 'shovel' and record['visible']
    assert not errs, errs
    (out / 'field-results.json').write_text(json.dumps({'visits': visits, 'reload': record, 'trustedTouches': touches, 'errors': errs}, ensure_ascii=False, indent=2))
    browser.close()
