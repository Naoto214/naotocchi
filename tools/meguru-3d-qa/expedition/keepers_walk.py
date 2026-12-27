"""Walk the lighthouse portal and the market window with trusted browser touch."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', required=True, help='Living coast trial, launched from the expedition room')
parser.add_argument('--out', required=True, type=Path)
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
report = {'input': 'Chromium emulated touchscreen, 390×844, software WebGL', 'errors': []}

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=1,
                            is_mobile=True, has_touch=True, service_workers='block')
    page.on('pageerror', lambda exc: report['errors'].append(str(exc)))
    page.set_default_timeout(180000)
    page.goto(args.url, wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'"
                           " && __meguruRun.world.harbour.artStudy.beaconCourt?.radius")
    client = page.context.new_cdp_session(page)
    page.evaluate("""async()=>{
        window.run=__meguruRun;
        window.scene=run.renderer.char3dPresenter.scene;
        scene.onBeforeRender=(renderer,sc,cam)=>{if(cam.isPerspectiveCamera)window.eye=cam};
        window.court=run.world.harbour.artStudy.beaconCourt;
        window.door=[Math.cos(court.bearing),-Math.sin(court.bearing)];
        window.along=()=>(run.player.x-court.x)*door[0]+(run.player.z-court.z)*door[1];
        window.touchCount=0;
        document.addEventListener('pointerdown',e=>{if(e.isTrusted && e.pointerType==='touch')touchCount++},true);
        window.startAt=(x,z,yaw,pitch=.025)=>{
            run.setPlayer(x,z);run.sim.setCameraMotion(false);
            run.sim.camera.yaw=yaw;run.sim.camera.pitch=pitch;run.player.heading=yaw;run.sim.placeParty();
        };
    }""")
    page.wait_for_function('window.eye')

    def frame():
        prior = page.evaluate('run.renderer.frames3d()')
        page.wait_for_function('n=>run.renderer.frames3d()>n+1', arg=prior)

    def photo(label):
        frame()
        page.locator('.mgr-wrap').screenshot(path=str(args.out/(label+'.jpg')), type='jpeg', quality=88)

    def walk(until):
        print('walking',until,flush=True)
        pad = page.locator('.mg-pad-vector').first
        pad.scroll_into_view_if_needed()
        box = pad.bounding_box()
        x, y = box['x']+box['width']/2, box['y']+box['height']/2
        def touch(kind, yy):
            points = [] if yy is None else [{'x': x, 'y': yy, 'id': 1, 'radiusX': 4, 'radiusY': 4, 'force': 1}]
            client.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
        touch('touchStart', y)
        try:
            touch('touchMove', y-min(40, box['height']*.42))
            page.wait_for_function(until, timeout=110000)
        except Exception:
            print(page.evaluate('({x:run.player.x,z:run.player.z,cam:run.sim.camera.yaw,along:along(),speed:run.player.speed,action:document.querySelector("#mgrTalk").textContent,vector:run.player.mz,heading:run.player.heading})'),flush=True)
            raise
        finally:
            touch('touchEnd', None)
        frame()

    page.evaluate('()=>startAt(court.x+door[0]*245,court.z+door[1]*245,Math.atan2(-door[0],-door[1]))')
    photo('entrance')
    walk('along()<25')
    walk("document.querySelector('#mgrTalk')?.textContent==='霧鐘の銘板を読む'")
    photo('bell')
    page.get_by_role('button', name='霧鐘の銘板を読む', exact=True).tap()
    page.wait_for_function("document.body.textContent.includes('まだ灯台に灯がなかったころ')")
    report['inscription'] = '帰り舟の鐘'
    # Turn in place to face the centre of the actual threshold, including if
    # the last step slid the player to one side of the bell stand.
    page.evaluate("""()=>{
        const yaw=Math.atan2(court.x+door[0]*290-run.player.x,court.z+door[1]*290-run.player.z);
        run.sim.camera.yaw=yaw;run.player.heading=yaw;
    }""")
    frame()
    walk('along()>181')
    report['doorWalk'] = page.evaluate('({outsideDistance:along(),radius:court.radius})')

    page.evaluate("""()=>{
        const home=run.world.harbour.facilities.find(f=>f.spot==='portHome');
        window.books=home.fixtures[1];startAt(books.x,books.z-139,0);
    }""")
    walk('books.z-books.depth/2-run.player.z<49')
    report['bookcaseClearance'] = page.evaluate('books.z-books.depth/2-run.player.z')
    assert report['bookcaseClearance'] >= 47.5
    photo('shelf')

    page.evaluate("""()=>{
        window.hall=run.world.harbour.facilities.find(f=>f.use==='fish');
        startAt(hall.x-47,hall.z+320,Math.PI,.015);
    }""")
    photo('market-street')
    walk('run.player.z<hall.z+hall.depth/2+70')
    page.wait_for_function("document.body.textContent.includes('魚市場・浜の売り窓')")
    report['sellingWindow'] = page.evaluate("""()=>{
        const f=run.world.harbour.facilities.find(f=>f.spot==='capeHome');
        return {outsideCapeHouse:-eye.position.z<f.z-f.depth/2-12,
                thresholdDistance:run.player.z-hall.z-hall.depth/2};
    }""")
    assert report['sellingWindow']['outsideCapeHouse']
    photo('market-window')

    page.evaluate("""()=>{
        const pool=run.world.spots.find(s=>s.id==='tidepool');
        startAt(pool.x+66,pool.z-75,-Math.PI/2,-.025);
    }""")
    photo('tide-margin')
    report['trustedTouches'] = page.evaluate('touchCount')
    assert report['trustedTouches'] >= 6 and not report['errors'], report
    (args.out/'keeper-walk.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report,ensure_ascii=False),flush=True)
    browser.close()
