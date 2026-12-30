"""Walk from the farm to the railway, ride both ways, and walk back to the market using real touch."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright


POSE = """()=>{const r=__meguruRun,s=r.renderer.stats3d(),c=r.sim.view().camera,l=r.world.hinterland?.lift;
 return {region:r.world.regionId,x:r.player.x,z:r.player.z,yaw:c.yaw,pitch:c.pitch,
 ground:r.renderer.reliefHeight(r.player.x,r.player.z),calls:s.calls,triangles:s.triangles,
 height:l?.carAt(l.progress).height,progress:l?.progress};}"""
COUNTERS = """()=>{
 window.touchSurvey={pad:0,orbit:0,other:0,untrusted:0,maxRun:0,track:[]};
 document.addEventListener('pointerdown',e=>{
  if(!e.isTrusted||e.pointerType!=='touch'){touchSurvey.untrusted++;return;}
  touchSurvey[e.target.closest('.mg-pad-vector')?'pad':e.target.closest('.mgr-wrap')?'orbit':'other']++;
 },true);
 let last=0;function sample(t){
  const r=window.__meguruRun,s=touchSurvey;
  if(r?.player && t-last>=450){last=t;s.maxRun=Math.max(s.maxRun,r.player.runBlend||0);
   s.track.push([Math.round(t),r.world.regionId,Math.round(r.player.x),Math.round(r.player.z)]);}
  requestAnimationFrame(sample);
 }requestAnimationFrame(sample);
}"""
PROGRESS = """([x,z,gap])=>{const s=window.padSurvey,r=__meguruRun;
 const d=Math.hypot(r.player.x-x,r.player.z-z),t=performance.now();
 if(d<s.min-2){s.min=d;s.change=t;}
 return d<gap || d>s.min+9 || (t-s.change>2300&&t-s.at>2350) || t-s.at>45000;
}"""


def run(page, cdp, url, out):
    page.goto(url, wait_until='domcontentloaded')
    entry = page.get_by_role('link', name='農家から歩く', exact=True).get_attribute('href')
    page.goto(urljoin(url, entry)+'&coastGondola=1', wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.world.hinterland?.lift && "
                           "__meguruRun.renderer.stats3d()?.coastArt?.state==='ready'", timeout=260000)
    result = {'engine': 'Linux Chromium / SwiftShader, iPhone 13 viewport',
              'input': 'Trusted touchscreen. Original camera, animation clock, simulation and seed.',
              'legs': [], 'stops': [], 'events': [], 'errors': []}
    page.on('pageerror', lambda e: result['errors'].append(str(e)[:200]))
    page.evaluate(COUNTERS)

    def save():
        (out/'touch-walk.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')

    def touch(kind, x=0, y=0):
        points = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'radiusX': 3,
                                                 'radiusY': 3, 'force': .8, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    def settle():
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')

    def photo(label):
        result['stops'].append({'tag': label, **page.evaluate(POSE)})
        page.locator('.mgr-wrap').screenshot(path=str(out/(label+'.jpg')), type='jpeg', quality=88)
        save()

    def walk(x, z, label, gap=29):
        start = page.evaluate(POSE)
        leg = {'name': label, 'to': [x,z], 'from': [start['x'],start['z']], 'gestures': []}
        result['legs'].append(leg)
        for attempt in range(32):
            pad = page.locator('.mg-pad-vector').last
            pad.scroll_into_view_if_needed()
            rect = pad.bounding_box()
            px, py = rect['x']+rect['width']/2, rect['y']+rect['height']/2
            before = page.evaluate(POSE)
            dx, dz = x-before['x'], z-before['z']
            remaining = math.hypot(dx,dz)
            if remaining <= gap:
                leg['land'] = [before['x'],before['z']]
                save()
                return
            bearing = math.atan2(dx,dz)-before['yaw']
            # A lighter touch on approach avoids overshooting the corner in a low-FPS browser.
            reach = 26 if remaining > 85 else 2+20*max(.12,min(.8,(remaining-gap*.7)/120))
            touch('touchStart',px,py)
            touch('touchMove',px+reach*math.sin(bearing),py-reach*math.cos(bearing))
            page.evaluate('d=>window.padSurvey={min:d,at:performance.now(),change:performance.now()}', remaining)
            try:
                page.wait_for_function(PROGRESS,arg=[x,z,gap],timeout=95000)
            finally:
                touch('touchEnd')
            settle()
            after = page.evaluate(POSE)
            final_distance = math.hypot(x-after['x'], z-after['z'])
            leg['gestures'].append([round(remaining,1),round(final_distance,1)])
            save()
            if after['region'] != start['region']:
                raise ValueError('A walking leg changed the region at '+label)
            if attempt > 2 and final_distance > 35 and all(abs(a-b)<.5 for a,b in leg['gestures'][-2:]):
                raise ValueError('Blocked at '+label+' '+str(after))
        raise ValueError('Did not reach '+label)

    def visit(label):
        x,z = page.evaluate("""id=>{const s=__meguruRun.world.spots.find(q=>q.id===id);
                                return [s.x,s.z]}""", label)
        walk(x,z,label)

    def action(label):
        page.get_by_role('button', name=label, exact=True).tap(timeout=260000)
        result['events'].append(label)
        save()

    def pan():
        wrap = page.locator('.mgr-wrap')
        wrap.scroll_into_view_if_needed()
        rect = wrap.bounding_box()
        x,y = rect['x']+rect['width']*.5, rect['y']+rect['height']*.45
        before = page.evaluate(POSE)
        touch('touchStart',x,y)
        touch('touchMove',x+47,y-9)
        touch('touchEnd')
        settle()
        after = page.evaluate(POSE)
        result['orbit'] = [before['yaw'],after['yaw'],before['pitch'],after['pitch']]
        assert abs(after['yaw']-before['yaw'])>.10

    try:
        photo('farm-entry')
        visit('inland-farmyard')
        for label in ['inland-lift-grove','inland-lift-torii','inland-lift-pass','inland-lift-platform']:
            visit(label)
            if label.endswith(('grove','pass','platform')):
                photo(label)
        action('星の上駅行きに のる')
        page.wait_for_function('__meguruRun.world.hinterland?.lift?.progress>.12')
        photo('outward')
        page.wait_for_function('__meguruRun.world.hinterland?.lift?.progress>.55')
        pan()
        photo('valley-from-car')
        page.get_by_role('button',name='星の上駅で おりる',exact=True).wait_for(state='visible',timeout=260000)
        photo('upper-car')
        action('星の上駅で おりる')
        page.wait_for_function("__meguruRun.world.regionId==='star_stop'")
        photo('upper-landing')
        walk(0,372,'native-star-stop-exit')
        page.wait_for_function('!__meguruRun.sim.gateHere()')
        visit('stop')
        action('谷の下駅行きに のる')
        action('谷の下駅で おりる')
        page.wait_for_function('Math.hypot(__meguruRun.player.x-5480,__meguruRun.player.z-3700)<1')
        photo('lower-landing')
        for label in ['inland-lift-pass','inland-lift-torii','inland-hill']:
            visit(label)
        photo('hill-return')
        route = page.evaluate("""async()=>{const r=__meguruRun,m=await import(new URL('art/coast/relief.mjs',document.baseURI));
          return m.shoreWalkingRoute(r.world,r.player,'fishmarket').waypoints.map(q=>[q.id,q.x,q.z]);}""")
        for label,x,z in route:
            walk(x,z,label)
        photo('market-return')
        assert not result['errors']
        result['complete'] = True
    finally:
        result['inputSummary'] = page.evaluate('touchSurvey')
        save()


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',required=True,help='Local URL of the private trial room')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--chromium',default='/usr/bin/chromium')
    args = parser.parse_args()
    address = urlsplit(args.url)
    if address.scheme!='http' or address.hostname not in {'localhost','127.0.0.1'}:
        parser.error('Use a local room, without credentials.')
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                     args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        device = dict(pw.devices['iPhone 13'],device_scale_factor=1)
        device.pop('default_browser_type',None)
        context = browser.new_context(**device,service_workers='block')
        page = context.new_page()
        page.set_default_timeout(160000)
        try:
            run(page, context.new_cdp_session(page), args.url, args.out)
        finally:
            browser.close()
