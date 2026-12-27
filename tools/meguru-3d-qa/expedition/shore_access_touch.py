"""Exercise the full coastal character controller using Chromium touchscreen input."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

from playwright.sync_api import sync_playwright


def inspect(browser, base, output):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                            device_scale_factor=1, service_workers='block')
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'shader error' in m.text.lower() else None)
    page.goto(base + '/expedition/', wait_until='domcontentloaded')
    href = page.get_by_role('link', name='魚市場から歩く', exact=True).first.get_attribute('href')
    url = urlsplit(urljoin(base, href))
    query = dict(parse_qsl(url.query))
    query['coastLiving'] = '1'
    page.goto(urlunsplit(url._replace(query=urlencode(query))), wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready' && "
                           "__meguruRun.world.harbour.wadeGround && __meguruRun.renderer.stats3d().panorama")
    client = page.context.new_cdp_session(page)
    report = {'engine': 'Linux Chromium with SwiftShader (390x844, DPR 1, touchscreen)', 'runs': {}, 'errors': errors}
    page.evaluate("""()=>{const r=__meguruRun,w=r.world;
      window.bank=z=>{
        const p=w.terrain.pts,i=p.findIndex(k=>k[1]>=z),a=p[i-1],b=p[i];
        return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
      };
      window.pose=(x,z,heading)=>{r.setPlayer(x,z);r.sim.setCameraMotion(false);
        r.sim.camera.yaw=heading;r.sim.camera.pitch=.09;r.player.heading=heading;r.sim.placeParty();};
      window.steps=[];let lastFoot;
      function watch(){const foot=r.player.coastFoot;
        if(foot && foot!==lastFoot){steps.push(foot.wet);lastFoot=foot;}
        requestAnimationFrame(watch);
      }watch();
      window.locationOnFoot=()=>{const {x,z}=r.player,s=r.renderer.stats3d(),shore=bank(z);
        return {x,z,shore,depth:x>=shore?0:2.2-w.harbour.wadeGround(x,z),calls:s.calls,triangles:s.triangles};};
    }""")

    def state():
        return page.evaluate('locationOnFoot()')

    def screenshot(label):
        page.locator('.mgr-wrap').screenshot(path=str(output / (label + '.jpg')), type='jpeg', quality=84)

    def walk(label, until, capture=True):
        pad = page.locator('.mg-pad-vector').first
        pad.scroll_into_view_if_needed()
        box = pad.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        before = state()

        def touch(kind, points):
            client.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

        def contact(y_at):
            return [{'x': x, 'y': y_at, 'radiusX': 5, 'radiusY': 5, 'force': .8, 'id': 1}]

        touch('touchStart', contact(y))
        try:
            touch('touchMove', contact(y-min(40, box['height']*.43)))
            page.wait_for_function(until, timeout=100000)
            after = state()
        finally:
            touch('touchEnd', [])
        report['runs'][label] = {'start': before, 'end': after}
        if capture:
            screenshot(label)
        (output / 'acknowledged-walks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
        return after

    page.evaluate("()=>pose(bank(5450)+45,5450,-Math.PI/2)")
    walk('shallows', 'locationOnFoot().depth>13 && steps.includes(true)')
    edge = walk('wading-limit', 'locationOnFoot().depth>26.7')
    assert edge['depth'] <= 27.01
    page.evaluate('()=>{__meguruRun.sim.camera.yaw=Math.PI/2;}')
    walk('dry-sand', 'locationOnFoot().x>locationOnFoot().shore+22', capture=False)

    rack = page.evaluate('()=>__meguruRun.world.harbour.artStudy.rack')
    x, z = rack['x']-70, rack['z']-150
    page.evaluate('v=>pose(...v)', [x, z, 0])
    passage = walk('market-alley', f'locationOnFoot().z>{z+449!r}')
    assert abs(passage['x']-x) < 1.5

    # Retain the actual prop references from the coast survey. Recompute the
    # lane centre from their current trunks/toes, rather than relying on an
    # authored road or moving the character past the narrowest point.
    for name, pair in [('grove', [226, 235]), ('boulders', [240, 241]),
                       ('palm-and-stone', [61, 240])]:
        geometry = page.evaluate("""ids=>{
          const r=__meguruRun,objects=r.world.obstacles;
          const [a,b]=ids.map(id=>objects.find(o=>o.pi===id && o.shape==='circle'));
          const distance=Math.hypot(b.x-a.x,b.z-a.z),width=distance-a.r-b.r;
          const acrossX=(b.x-a.x)/distance,acrossZ=(b.z-a.z)/distance;
          const axisX=-acrossZ,axisZ=acrossX;
          const x=a.x+acrossX*(a.r+width/2)-axisX*86,z=a.z+acrossZ*(a.r+width/2)-axisZ*86;
          pose(x,z,Math.atan2(axisX,axisZ));
          window.gapPosition=()=>({along:(r.player.x-x)*axisX+(r.player.z-z)*axisZ,
                                    lateral:(r.player.x-x)*axisZ-(r.player.z-z)*axisX});
          return {width,props:ids};
        }""", pair)
        walk(name+'-middle', 'gapPosition().along>81')
        walk(name+'-exit', 'gapPosition().along>171', capture=False)
        geometry.update(page.evaluate('gapPosition()'))
        assert abs(geometry['lateral']) < 4, name
        report.setdefault('narrowPassages', {})[name] = geometry

    home = page.evaluate("()=>__meguruRun.world.harbour.facilities.find(f=>f.spot==='portHome')")
    door_x = home['doorX']-home['opening']/2+31
    door_z = home['z']-home['depth']/2-91
    page.evaluate('v=>pose(...v)', [door_x, door_z, 0])
    walk('door-jamb', f'locationOnFoot().z>{door_z+154!r}')
    for name in ['fishmarket', 'portHome']:
        f = page.evaluate("name=>__meguruRun.world.harbour.facilities.find(f=>f.spot===name)", name)
        page.evaluate('v=>pose(...v)', [f['x']+f['width']*.1, f['z']+f['depth']/2-62, math.pi])
        page.wait_for_timeout(450)
        screenshot('corner-'+name)
    report['wetAndDrySteps'] = set(page.evaluate('steps')) == {True, False}
    (output / 'acknowledged-walks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    assert report['wetAndDrySteps'] and not errors
    page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('Use a local build of the private room.')
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=args.chromium, args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        inspect(chromium, args.base.rstrip('/'), args.output)
        chromium.close()
