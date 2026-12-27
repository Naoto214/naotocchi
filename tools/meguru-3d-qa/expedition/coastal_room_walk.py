"""Walk the coastal interiors in the running game and photograph their occupied envelopes.

The initial doorway of each visit is a QA placement. Movement from that point
uses createSimulation.step, including its ordinary coast colliders. Inspect
buttons are tapped in the actual UI. Use market_door_touch.py for pad-only QA.
"""
import argparse
import json
import math
from io import BytesIO
from pathlib import Path
from urllib.parse import urljoin

from PIL import Image
from playwright.sync_api import sync_playwright


ANGLES = {
    'normal': (.46, -.055), 'look-up': (-.45, -.62), 'shelf': (.5, .23),
    'overhead': (-1.05, 1.25), 'toward-door': (2.99, -.14), 'window': (1.55, -.06),
}
MOVE = """([x,z])=>{
  const r=__meguruRun;
  r.sim.camera.yaw=0;
  r.sim.step(.01,{x:0,y:0});
  for(let i=0;i<150;i++){
    const dx=x-r.player.x,dz=z-r.player.z,length=Math.hypot(dx,dz);
    if(length<7)break;
    r.sim.step(.025,{x:dx/length,y:-dz/length});
  }
  return {x:r.player.x,z:r.player.z,error:Math.hypot(x-r.player.x,z-r.player.z)};
}"""
PLACE = """([x,z])=>{
  const r=__meguruRun;
  r.setPlayer(x,z);r.sim.setCameraMotion(false);r.sim.camera.yaw=0;
  r.sim.camera.pitch=0;r.player.heading=0;r.sim.placeParty();
}"""


def photograph(page, folder, name, angles):
    frame = page.evaluate("""([yaw,pitch])=>{
      const r=__meguruRun;r.sim.camera.yaw=yaw;r.sim.camera.pitch=pitch;
      return r.renderer.frames3d();
    }""", list(angles))
    page.wait_for_function('f=>__meguruRun.renderer.frames3d()>f+3', arg=frame)
    source = page.locator('.mgr-wrap').screenshot(scale='css')
    Image.open(BytesIO(source)).convert('RGB').save(folder/(name+'.webp'), quality=86)
    return page.evaluate("""()=>{
      const r=__meguruRun,s=r.renderer.stats3d(),e=r.renderer.soundscape().env;
      return {x:r.player.x,z:r.player.z,yaw:r.sim.camera.yaw,pitch:r.sim.camera.pitch,
        room:s.coastRoom,eye:s.roomEye,calls:s.calls,triangles:s.triangles,
        area:document.querySelector('.mgr-spot')?.textContent,time:e.time,season:e.season,weather:e.weather};
    }""")


def inspect_room(page, folder, facility):
    spot = facility['spot']
    x, z = facility['x'], facility['z']
    door, front = facility['doorX'], z - facility['depth']/2
    page.evaluate(PLACE, [door, front-100])
    result = {'walk': [], 'views': {}, 'items': []}

    def walk(px, pz):
        move = page.evaluate(MOVE, [px, pz])
        result['walk'].append(move)
        return move

    walk(door, front+40)
    walk(x, z)
    for label, angles in ANGLES.items():
        result['views'][label] = photograph(page, folder, spot+'-'+label, angles)
        assert result['views'][label]['area'] == facility['label']

    for index, (fixture, exhibit) in enumerate(zip(facility['fixtures'], facility['exhibits'])):
        if index == 0:
            walk(fixture['x']-fixture['width']/2-38, fixture['z'])
        else:
            walk(fixture['x'], fixture['z']-fixture['depth']/2-37)
        action, description = exhibit
        page.get_by_role('button', name=action, exact=True).tap()
        page.get_by_text(description, exact=False).first.wait_for(state='visible')
        result['items'].append(action)
        if index == 0:
            result['views']['stock'] = photograph(page, folder, spot+'-stock', (1.36, .26))
        walk(x, z)
    walk(door, front+48)
    assert walk(door, front-115)['z'] < front-94
    result['views']['exit'] = photograph(page, folder, spot+'-exit', (0, -.055))
    return result


def inspect_auction(page, folder):
    site = page.evaluate('()=>__meguruRun.world.harbour.artStudy.marketStall')
    c, s = math.cos(site['yaw']), math.sin(site['yaw'])

    def world(x, z):
        return [site['x']+x*c+z*s, site['z']+x*s-z*c]

    start = world(190, -150)
    cook = world(97, -114)
    page.evaluate(PLACE, start)
    yaw = math.atan2(cook[0]-start[0], cook[1]-start[1])
    result = {'walk': [], 'views': {'cook': photograph(page, folder, 'auction-cook', (yaw, -.035))}}
    # The cook stands at the receiving hatch. Walk around its sill to the
    # public side aisle and return to the same quay corner.
    for point in [(190,-50), (160,-40), (80,20)]:
        result['walk'].append(page.evaluate(MOVE, world(*point)))
    for label, angles in [('beams', (0,-.82)), ('aisle', (1.4,.02)), ('overhead', (1,1.23))]:
        view = photograph(page, folder, 'auction-'+label, angles)
        assert view['room'] == 'auction'
        result['views'][label] = view
    for point in [(160,-40), (190,-50), (190,-150)]:
        result['walk'].append(page.evaluate(MOVE, world(*point)))
    assert max(step['error'] for step in result['walk']) < 17
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', required=True, help='Origin of the local private expedition')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--webkit', help='Optional path to the local WebKit pw_run.sh')
    parser.add_argument('--room', action='append', help='Optional facility id, repeatable')
    options = parser.parse_args()
    options.out.mkdir(parents=True, exist_ok=True)
    report = {'engine': 'Linux WebKit, iPhone 13 layout', 'errors': [], 'rooms': {}}
    with sync_playwright() as playwright:
        browser = playwright.webkit.launch(executable_path=options.webkit)
        try:
            page = browser.new_page(**dict(playwright.devices['iPhone 13'],
                                           service_workers='block', device_scale_factor=1))
            page.set_default_timeout(180000)
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            page.goto(urljoin(options.origin, '/expedition/'), wait_until='domcontentloaded')
            link = page.get_by_role('link', name='魚市場から歩く', exact=True).first
            page.goto(urljoin(options.origin, link.get_attribute('href')), wait_until='domcontentloaded')
            page.wait_for_function("""window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'
              && __meguruRun.renderer.stats3d().panorama""")
            for name, value in [('季節','summer'), ('時刻','evening'), ('天候','sunny')]:
                page.get_by_label(name, exact=True).select_option(value, force=True)
            rooms = page.evaluate('()=>__meguruRun.world.harbour.facilities')
            for room in rooms:
                if options.room and room['spot'] not in options.room:
                    continue
                report['rooms'][room['spot']] = inspect_room(page, options.out, room)
                (options.out/'walk.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
            if not options.room or 'auction' in options.room:
                report['auction'] = inspect_auction(page, options.out)
                (options.out/'walk.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
            assert (report['rooms'] or report.get('auction')) and not report['errors']
        finally:
            browser.close()


if __name__ == '__main__':
    main()
