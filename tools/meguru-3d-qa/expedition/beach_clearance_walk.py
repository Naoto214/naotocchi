"""Trace three off-road walks and a straight, touch-pad door entry on a local review build."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright

from continental_walk import STEP


def inspect(page, base, output):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text[:180]) if 'shader error' in msg.text.lower() else None)
    page.set_default_timeout(150000)
    page.goto(base + '/expedition/', wait_until='domcontentloaded')
    link = page.get_by_role('link', name='魚市場から歩く', exact=True).first
    page.goto(urljoin(base, link.get_attribute('href')), wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready' && __meguruRun.renderer.stats3d().panorama")
    for name, value in [('時刻','evening'), ('季節','summer'), ('天候','sunny')]:
        page.get_by_label(name, exact=True).select_option(value, force=True)
    page.evaluate('window.walkingWorld=__meguruRun.world')
    report = {'engine':'Linux WebKit, iPhone 13 viewport, software WebGL','walks':{},'errors':errors}
    def pose(x,z,angle):
        page.evaluate("""([x,z,a])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.setCameraMotion(false);
            r.sim.camera.yaw=a;r.sim.camera.pitch=.08;r.player.heading=a;r.sim.placeParty();}""",[x,z,angle])
    def position():
        return page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
    def snap(label):
        page.locator('.mgr-wrap').screenshot(path=str(output / (label+'.jpg')), type='jpeg', quality=84)
    def walk(label,start,points):
        pose(*start)
        legs = []
        for x,z in points:
            result = page.evaluate(STEP,[x,z])
            legs.append({'target':[x,z],'end':position(),'arrived':result['arrived'],'steps':result['steps']})
        report['walks'][label]=legs
        snap(label)
    def pad(label,x,z,heading,seconds):
        pose(x,z,heading)
        control=page.locator('.mg-pad-vector')
        control.scroll_into_view_if_needed()
        b=control.bounding_box()
        cx,cy=b['x']+b['width']*.5,b['y']+b['height']*.5
        page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx,cy-min(36,b['height']*.4),steps=4)
        try:
            page.wait_for_timeout(int(seconds*1000))
        finally:
            page.mouse.up()
        report['walks'][label]={'start':[x,z],'end':position(),'yaw':heading}
        snap(label)
    # Along the left jamb. The camera and actor move straight ahead via the real on-screen pad.
    pad('left-jamb', 480+346.5*.30-77+38, 3994, 0, 3.5)
    # Repeat at identical simulation cadence, sampling the actual player controller
    # rather than inferring doorway clearance from the final off-centre position.
    def stride(label,x,z,heading,steps):
        pose(x,z,heading)
        report['walks'][label]=page.evaluate("""([x,z,steps])=>{const r=__meguruRun;
          let drift=0;for(let i=0;i<steps;i++){
            r.sim.step(.02,{x:0,y:-1},false);
            drift=Math.max(drift,Math.abs(r.player.x-x));
          }return {start:[x,z],end:[r.player.x,r.player.z],drift,steps};
        }""",[x,z,steps])
    stride('door-line',544.95,3965,0,78)
    shaft=page.evaluate("""()=>{const p=__meguruRun.world.props.find(p=>p.struct==='parasol' && Math.abs(p.z-4094)<100);return [p.x,p.z]}""")
    stride('shade-shaft',shaft[0],shaft[1]-58,0,64)
    stride('shade-open',shaft[0]+38,shaft[1]-58,0,64)
    # Behind the beach house, around the right corner, and back to its front garden.
    walk('house-back',[450,3960,0],[(415,4000),(415,4245),(537,4394),(825,4395),(908,4354),(908,4050)])
    # Slalom through three trees inland from the cove (each start is independent).
    walk('palm-gap',[490,5705,0],[(475,5780),(492,5862),(520,5923),(596,5960)])
    # Follow the shoreline from the landward side to the wet sand, parallel to the surf.
    shore=page.evaluate("""()=>{const pts=__meguruRun.world.terrain.pts;return [5510,5540,5570,5600].map(z=>{
       const i=pts.findIndex(p=>p[1]>=z),a=pts[i-1],b=pts[i];return [a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z];});}""")
    # Round the visible boulder centred at (-89, 5812) on its cape side,
    # then follow its seaward flank back down to the wash.
    around_rocks=[[105,5650],[48,5755],[38,5870],[-92,5930],[-229,5868]]
    walk('wash-edge',[shore[0][0]+82,shore[0][1],-math.pi/2],
         [[x+6,z] for x,z in shore[:2]]+around_rocks+[[shore[-1][0]+6,shore[-1][1]]])
    report['view']=page.evaluate("""()=>{const r=__meguruRun,s=r.renderer.stats3d(),e=r.renderer.soundscape().env;
        return {mode:s.mode,time:e.time,season:e.season,weather:e.weather,calls:s.calls,triangles:s.triangles,memory:s.memory};}""")
    (output/'clearance.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({key:(value.get('end') if isinstance(value,dict) else [step['arrived'] for step in value]) for key,value in report['walks'].items()}),flush=True)

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',required=True)
    cli.add_argument('--output',type=Path,required=True)
    cli.add_argument('--webkit',required=True)
    args=cli.parse_args()
    if urlsplit(args.base).hostname not in {'127.0.0.1','localhost','::1'}:
        cli.error('Use a local rehearsal of the private runtime')
    args.output.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as playwright:
        browser=playwright.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(playwright.devices['iPhone 13'],service_workers='block'))
        inspect(page,args.base,args.output)
        browser.close()
