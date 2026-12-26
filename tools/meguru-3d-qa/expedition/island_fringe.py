"""Compare the existing island and the private tidal forest from real ferry landings."""
import argparse
import base64
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from offshore_passage import act
from walk_coast_to_summit import WALK

POSES = {
    'gangway': (-1200,702,86,.055,'evening'), 'quay': (-379,676,90,.035,'evening'),
    'ruins-road': (-18,1190,5,.035,'evening'), 'tidal': (-503,890,-78,.09,'day'),
    'lookback': (-430,821,-107,.055,'evening'), 'buttress': (160,1400,37,-.12,'day'),
}
PROBE = """
    if(window.qaIslandSettle){built.camY=pyT;window.qaIslandSettle=false;}
    if(window.qaIslandFrame){
      const resolve=window.qaIslandFrame;window.qaIslandFrame=null;
      renderer.render(scene,camera);
      const packed=scene.children.filter(m=>m.name.startsWith('strand:')).map(m=>{
        const name=m.name.slice(7);return {name,total:built.meshes[name]?.count,submitted:m.visible?m.count:0};
      });
      resolve({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,packed,near:camera.near,
        size:[renderer.domElement.width,renderer.domElement.height],season:env.season,weather:env.weather,time:env.time,
        png:renderer.domElement.toDataURL('image/png').split(',')[1]});
    }
"""


def run(args):
    if urlsplit(args.origin).hostname not in ('localhost','127.0.0.1','::1'):
        raise ValueError('This capture uses the local trial.')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.webkit.launch() if args.webkit else pw.chromium.launch(executable_path=args.chromium,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        p=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if 'shader error' in m.text.lower() else None)

        def core(route):
            response=route.fetch()
            source=response.text()
            if args.baseline:
                anchor='const islandArt=!o.home'
                assert source.count(anchor)==1
                source=source.replace(anchor,'const islandArt=false && !o.home')
            anchor='    if(takePhoto){'
            assert source.count(anchor)==1
            route.fulfill(response=response,body=source.replace(anchor,PROBE+anchor))
        p.route('**/meguru-3d.mjs*',core)
        query='/index.html?scene=sea&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1'
        p.goto(args.origin.rstrip('/')+query,wait_until='domcontentloaded')
        p.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=150000)
        p.evaluate("()=>{const r=__meguruRun,d=r.world.harbour.landing;r.setPlayer(d.x,d.z);}")
        act(p,'島行きのふねに のる');act(p,'入港まで スキップ');act(p,'桟橋へ おりる')
        p.wait_for_function("__meguruRun.world.regionId==='jungle'")
        result={'browser':b.browser_type.name,'baseline':args.baseline,'poses':{},'walk':[]}
        for k,(x,z,yaw,pitch,time) in POSES.items():
            for label,val in [('時刻',time),('天候','sunny'),('季節','summer')]:
                p.locator(f'select[aria-label="{label}"]').select_option(val,force=True)
            p.evaluate("""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.setCameraMotion(false);
                r.sim.camera.yaw=r.player.heading=y*Math.PI/180;r.sim.camera.pitch=p;r.sim.placeParty();window.qaIslandSettle=true;}""",[x,z,yaw,pitch])
            p.evaluate("()=>new Promise(r=>{let n=8;function wait(){if(--n)requestAnimationFrame(wait);else r()}wait()})")
            row=p.evaluate("()=>new Promise(r=>window.qaIslandFrame=r)")
            (args.out/(k+'.png')).write_bytes(base64.b64decode(row.pop('png')))
            result['poses'][k]=row
        p.evaluate("()=>{const r=__meguruRun,g=r.world.harbour.landing;r.setPlayer(g.x,g.z);window.coastSurvey=r.world}")
        for key in ['quay','islandBeach','entry','clearing','ruins','clearing','islandBeach','quay','islandPier']:
            xy=p.evaluate("k=>{const v=__meguruRun.world.spots.find(s=>s.id===k);return [v.x,v.z]}",key)
            result['walk'].append([key,xy,p.evaluate(WALK,xy)])
        assert not errors,errors
        (args.out/'walk-and-views.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
        b.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--origin',default='http://127.0.0.1:3271')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--baseline',action='store_true')
    parser.add_argument('--webkit',action='store_true')
    parser.add_argument('--chromium',default='/usr/bin/chromium')
    run(parser.parse_args())
