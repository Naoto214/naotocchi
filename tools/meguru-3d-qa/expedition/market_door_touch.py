"""Check the actual market doorway, shelf and exit using Chromium touch input."""

import argparse
import json
import math
from pathlib import Path

from playwright.sync_api import sync_playwright


def visit(browser, device, url, folder, building="fishmarket", rest=False):
    context = browser.new_context(**dict(device, device_scale_factor=1, service_workers='block'))
    page = context.new_page()
    session = context.new_cdp_session(page)
    page.add_init_script("""window.traces={walking:0,looking:0,untrusted:0,kind:{}};
      document.addEventListener('pointerdown',e=>{
        if(!e.isTrusted)traces.untrusted++;
        if(e.target.closest('.mg-pad-vector'))traces.walking++;
        if(e.target.closest('.mgr-wrap')&&!e.target.closest('button'))traces.looking++;
        traces.kind[e.pointerType]=(traces.kind[e.pointerType]||0)+1;
      },{capture:true});""")
    errors, route = [], []
    page.on('pageerror', lambda error:errors.append(str(error)))
    page.goto(url, wait_until='domcontentloaded', timeout=240000)
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'", timeout=240000)
    for label, value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
        page.get_by_label(label, exact=True).select_option(value, force=True)
    # Initial placement at the street approach. Each following change of player
    # position, heading and camera angle must come from the visible controls.
    hall = page.evaluate("""building=>{
        const r=__meguruRun,f=r.world.harbour.facilities.find(f=>f.spot===building);
        r.setPlayer(f.doorX,f.z-f.depth/2-80);r.sim.camera.yaw=0;r.sim.camera.pitch=-.055;
        r.sim.setCameraMotion(false);r.sim.placeParty();return f;
    }""", building)
    viewport, pad = page.locator('.mgr-wrap'), page.locator('.mg-pad-vector')

    def state():
        return page.evaluate("""()=>{const r=__meguruRun,b=document.querySelector('#mgrTalk');return {
          x:r.player.x,z:r.player.z,yaw:r.sim.camera.yaw,area:document.querySelector('.mgr-spot')?.textContent,
          action:b?.getClientRects().length && getComputedStyle(b).visibility !== 'hidden' ? b.textContent.trim() : null,input:traces};}""")

    def record(label):
        route.append({'name':label, **state()})
        (folder/'route.json').write_text(json.dumps({'walk':route,'errors':errors},
                                                   ensure_ascii=False,indent=2)+'\n')
        print(label, route[-1]['x'], route[-1]['z'], flush=True)

    def center(node):
        node.scroll_into_view_if_needed()
        box = node.bounding_box()
        return box['x']+box['width']*.5, box['y']+box['height']*.48, box['width']

    def touch(kind, x=0, y=0):
        points = [] if kind=='touchEnd' else [dict(id=1,x=x,y=y,radiusX=3,radiusY=3,force=.8)]
        session.send('Input.dispatchTouchEvent', {'type':kind, 'touchPoints':points})

    def face(angle):
        for _ in range(8):
            remaining = math.remainder(angle-state()['yaw'], 2*math.pi)
            if abs(remaining)<.028:
                return
            x,y,width = center(viewport)
            drag = min(width*.59, max(-width*.59,remaining/.006))
            touch('touchStart',x-drag/2,y)
            touch('touchMove',x,y)
            touch('touchMove',x+drag/2,y)
            touch('touchEnd')
        raise AssertionError('Camera drag did not attain the bearing')

    def walk(x,z,tolerance):
        start = state()
        face(math.atan2(x-start['x'], z-start['z']))
        cx,cy,_ = center(pad)
        touch('touchStart',cx,cy)
        touch('touchMove',cx,cy-25)
        try:
            page.wait_for_function('([x,z,d])=>Math.hypot(x-__meguruRun.player.x,z-__meguruRun.player.z)<d',
                                   arg=[x,z,tolerance], timeout=90000)
        finally:
            touch('touchEnd')

    try:
        door,front = hall['doorX'],hall['z']-hall['depth']/2
        rack = hall['fixtures'][0]
        record('戸口の外側')
        walk(door,front+57,20)
        record('戸口の内側')
        walk(hall['x']+5,hall['z'],28)
        walk(rack['x']-90,rack['z'],22)
        record('商品・家具の前')
        item = 'ねる' if rest else hall['exhibits'][0][0]
        if rest:
            before = page.evaluate("""()=>({position:[__meguruRun.player.x,__meguruRun.player.z],
              time:__meguruRun.sim.env.time, save:localStorage.getItem('naotocchi-save-v1')})""")
        page.get_by_role('button', name=item, exact=True).tap(timeout=30000)
        record(item)
        if rest:
            page.wait_for_function("""()=>__meguruRun.renderer.char3dPresenter?.instanceOf(__meguruRun.player)?.anim.emotion==='sleeping'""")
            page.wait_for_timeout(800)
            pose = page.evaluate("""async()=>{
              const r=__meguruRun, i=r.renderer.char3dPresenter.instanceOf(r.player);
              const T=await import('./vendor/three-0.170.0/three.module.min.js');
              const box=new T.Box3().setFromObject(i.root,true);
              return {species:i.tpl.id,stage:i.tpl.stage,face:i.anim.emotion,low:box.min.y,
                center:box.getCenter(new T.Vector3()).toArray(),bed:r.player.coastBedRest.fixture};
            }""")
            assert 45 < pose['low'] < 55, pose
            assert abs(pose['center'][0]-pose['bed']['x']) < 4 and abs(pose['center'][2]+pose['bed']['z']) < 4
            route.append({'rest':pose})
            assert page.get_by_role('button', name='おきる', exact=True).is_visible()
        # The item description can move the surrounding controls after a tap.
        # Photograph the rendered viewport at its current bounds without
        # waiting for the continuously updating game element to become stable.
        clip = viewport.evaluate("""node => {
            node.scrollIntoView({block:'center',behavior:'instant'});
            const b=node.getBoundingClientRect(),x=Math.max(0,b.x),y=Math.max(0,b.y);
            return {x,y,width:Math.min(innerWidth,b.right)-x,height:Math.min(innerHeight,b.bottom)-y};
        }""")
        page.screenshot(path=str(folder/'on-the-floor.jpg'), clip=clip, type='jpeg', quality=88, scale='css', timeout=120000)
        if rest:
            page.get_by_role('button', name='おきる', exact=True).tap()
            page.wait_for_function('()=>!__meguruRun.player.coastBedRest')
            assert page.evaluate("""previous=>__meguruRun.sim.env.time===previous.time &&
              localStorage.getItem('naotocchi-save-v1')===previous.save &&
              Math.hypot(__meguruRun.player.x-previous.position[0],__meguruRun.player.z-previous.position[1])<2""",before)
            record('おきる')
        walk(hall['x']+5,hall['z'],27)
        walk(door,front+55,20)
        walk(door,front-68,20)
        record('同じ戸口から退出')
        observed = route[-1]['input']
        assert not errors and observed['untrusted']==0 and observed['kind'].get('touch',0)>0
    finally:
        context.close()


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Local private game trial URL')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--building', choices=['fishmarket','portHome','hut','netHome','capeHome','warehouse'], default='fishmarket')
    parser.add_argument('--rest', action='store_true', help='Use the bedroom and verify the sleeping rig and wake-up')
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        chromium = p.chromium.launch(executable_path=options.chromium,
            args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:
            visit(chromium, p.devices['iPhone 13'], options.url, options.out, options.building, options.rest)
        finally:
            chromium.close()
