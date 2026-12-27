"""Walk the mainland beach, market back alley, fish market and fishing pier in one scene.

The initial QA pose is placed once. Every position change after that goes
through the normal on-screen joystick with a real browser touch gesture.
"""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from playwright.sync_api import sync_playwright

ROUTE_AND_SAMPLER = """()=>{const r=__meguruRun,w=r.world,H=w.harbour,f=H.facilities.find(f=>f.spot==='fishmarket'),rack=H.artStudy.rack,jet=H.fishingPier;
        const pts=w.terrain.pts,z=5240,i=pts.findIndex(q=>q[1]>=z),a=pts[i-1],b=pts[i];
        const x=a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+48,ax=rack.x-70;
        r.setPlayer(x,z);r.sim.camera.yaw=Math.PI/2;r.sim.camera.pitch=.08;r.sim.setCameraMotion(false);r.sim.placeParty();
        let last={x:r.player.x,z:r.player.z},at=null,dist=0,maxStep=0,ticks=0;
        const frame=[],calls=[],triangles=[],sizes=[],camNear=[],labels=new Set(),room=new Set(),worlds=new Set(),memory=[],track=[[last.x,last.z]];
        window.pos=()=>({x:r.player.x,z:r.player.z,yaw:r.sim.camera.yaw,dist,ticks,moving:r.player.moving});
        function sample(now){
          const actor=r.player,moved=Math.hypot(actor.x-last.x,actor.z-last.z),s=r.renderer.stats3d();
          if(at!=null&&moved>.001){
            frame.push(now-at);calls.push(s.calls);triangles.push(s.triangles);if(Number.isFinite(s.cameraDistance))sizes.push(s.cameraDistance);
            if(s.roomEye)camNear.push(s.roomEye[3]);
            maxStep=Math.max(maxStep,moved);dist+=moved;
            if(Math.hypot(actor.x-track.at(-1)[0],actor.z-track.at(-1)[1])>55)track.push([actor.x,actor.z]);
          }
          if(ticks%16===0){labels.add(document.querySelector('.mgr-spot')?.textContent);if(s.coastRoom)room.add(s.coastRoom);memory.push({geometries:s.geometries,textures:s.textures});}
          worlds.add(w===r.world);last={x:actor.x,z:actor.z};at=now;ticks++;
          requestAnimationFrame(sample);
        }requestAnimationFrame(sample);
        const stats=l=>{const sorted=l.filter(Number.isFinite).sort((a,b)=>a-b);
          const get=q=>sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))];
          return {min:get(0),median:get(.5),p95:get(.95),max:get(1)}};
        window.metrics=()=>({elapsedMovingMs:frame.reduce((a,b)=>a+b,0),movingFrames:frame.length,frameMs:stats(frame),calls:stats(calls),triangles:stats(triangles),
          eyeDistance:stats(sizes),indoorNear:stats(camNear),rooms:[...room],maxFrameTravel:maxStep,distance:dist,track,worldChanged:worlds.has(false),labels:[...labels],memoryLast:memory.at(-1)});
        return [['浜から競り場の北を回る',1013.62,5252.59],['市場の裏道',ax,5228],['干し網と競り場の間',ax,4820],['魚市場の表戸',f.doorX,4810],['魚市場の中',f.doorX,f.z-f.depth/2+90],['表戸から浜へ',f.doorX,4790],['釣り桟橋のたもと',jet.land+15,jet.z],['釣り桟橋の先',jet.end+112,jet.z]];
    }"""


def traverse(page, base, out):
    def save(report):
        (out/'continuous.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')

    page.set_default_timeout(240000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)[:180]))
    page.on('console', lambda msg: errors.append(msg.text[:300]) if 'shader error' in msg.text.lower() else None)
    base = base.rstrip('/')+'/expedition/'
    page.goto(base, wait_until='domcontentloaded')
    enter = page.get_by_role('link', name='魚市場から歩く', exact=True).first
    url = urlsplit(urljoin(base, enter.get_attribute('href')))
    query = dict(parse_qsl(url.query))
    query['coastLiving'] = '1'
    page.goto(urlunsplit(url._replace(query=urlencode(query))), wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready' && "
                           "__meguruRun.world.harbour.wadeGround && __meguruRun.renderer.stats3d().panorama")

    route = page.evaluate(ROUTE_AND_SAMPLER)
    client = page.context.new_cdp_session(page)
    report = {'engine': 'Linux Chromium, SwiftShader, touchscreen. Moving frames only.',
              'start':page.evaluate('pos()'), 'legs':[], 'errors':errors}
    save(report)
    pad = page.locator('.mg-pad-vector').first
    pad.scroll_into_view_if_needed()
    bounds = pad.bounding_box()
    centre_x = bounds['x']+bounds['width']/2
    centre_y = bounds['y']+bounds['height']/2

    def touch(kind, offset_x=0, offset_y=0):
        contact = {'x':centre_x+offset_x, 'y':centre_y+offset_y, 'radiusX':5,
                   'radiusY':5, 'id':1, 'force':.8}
        client.send('Input.dispatchTouchEvent', {
            'type':kind, 'touchPoints':[] if kind=='touchEnd' else [contact]})

    photos = {'干し網と競り場の間':'new-alley', '魚市場の中':'fishmarket', '釣り桟橋の先':'fishing-pier'}
    for label, target_x, target_z in route:
        start = page.evaluate('pos()')
        tolerance = 6 if label in {'市場の裏道', '干し網と競り場の間', '魚市場の表戸'} else 11
        presses = 0
        for _ in range(6):
            position = page.evaluate('pos()')
            dx, dz = target_x-position['x'], target_z-position['z']
            distance = math.hypot(dx, dz)
            if distance < tolerance:
                break
            # A held joystick retains its sampled basis even as the trailing
            # camera rotates. Releasing between points gives a new bearing.
            heading = position['yaw']
            scale = (37 if distance>75 else 19 if distance>25 else 10) / distance
            stick_x = (dx*math.cos(heading)-dz*math.sin(heading))*scale
            stick_y = -(dx*math.sin(heading)+dz*math.cos(heading))*scale
            touch('touchStart')
            presses += 1
            try:
                touch('touchMove', stick_x, stick_y)
                page.wait_for_function("""([x,z,ox,oz,d,tol,t])=>{
                  const p=pos();
                  return Math.hypot(p.x-x,p.z-z)<tol ||
                    ((p.x-ox)*(x-ox)+(p.z-oz)*(z-oz))/d>=d-3 || p.ticks-t>220;
                }""", arg=[target_x,target_z,position['x'],position['z'],distance,tolerance,position['ticks']])
            finally:
                touch('touchEnd')
            page.wait_for_function('!__meguruRun.player.moving')
            after = page.evaluate('pos()')
            if math.hypot(target_x-after['x'], target_z-after['z']) <= tolerance+3:
                break
        end = page.evaluate('pos()')
        gap = math.hypot(target_x-end['x'], target_z-end['z'])
        report['legs'].append({'name':label, 'target':[target_x,target_z], 'start':start, 'end':end,
                               'gap':gap, 'presses':presses, 'reached':gap<16})
        report['metrics'] = page.evaluate('metrics()')
        save(report)
        if gap >= 16:
            raise AssertionError(f'{label}: stopped {gap:.1f} world units away from waypoint')
        if label in photos:
            page.locator('.mgr-wrap').screenshot(path=str(out/(photos[label]+'.jpg')),
                                                 type='jpeg', quality=83)
    assert not report['metrics']['worldChanged'] and not errors
    page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('Use a local build of the private room.')
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':390, 'height':844}, device_scale_factor=1,
                                is_mobile=True, has_touch=True, service_workers='block')
        traverse(page, args.base, args.output)
        browser.close()
