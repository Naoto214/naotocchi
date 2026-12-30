"""Exercise every near/far canopy buffer across two real ferry round trips."""
import argparse
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from harbor_soak import POSE, ROOT, URL

TRACE = """(() => {
 const groups=new WeakMap(), ids=new WeakMap(), bindings=new WeakMap(), uploads=new Map(), visits=[];
 let next=0;
 const proto=WebGL2RenderingContext.prototype;
 for(const key of ['createBuffer','bindBuffer','bufferData','deleteBuffer']){
   const original=proto[key];
   proto[key]=function(...args){
     const result=original.apply(this,args);
     if(key==='createBuffer' && result)ids.set(result,++next);
     if(key==='bindBuffer'){
       if(!bindings.has(this))bindings.set(this,new Map());
       bindings.get(this).set(args[0],ids.get(args[1]));
     }
     if(key==='bufferData'){
       const owner=groups.get(args[1]),id=bindings.get(this)?.get(args[0]);
       if(owner && id){owner.id=id;owner.bytes=args[1].byteLength;uploads.set(id,owner);}
     }
     if(key==='deleteBuffer'){
       const id=ids.get(args[0]),owner=uploads.get(id);
       if(owner){owner.deleted=true;uploads.delete(id);}
     }
     return result;
   };
 }
 window.canopyLife={
   tag(scene){
     const pool=[];scene.traverse(mesh=>{
       if(mesh.name!=='watershed:canopy')return;
       const record={id:null,bytes:0,deleted:false};
       groups.set(mesh.instanceMatrix.array,record);pool.push(record);
     });
     visits.push(pool);
   },
   snapshot(){return visits.map(pool=>pool.map(owner=>({...owner})));}
 };
})();"""


def exercise(page, port, trips, source):
    page.add_init_script(TRACE)
    page_errors = []
    page.on('pageerror', lambda error: page_errors.append(str(error)))
    page.route('**/hinterland.mjs*', lambda r: r.fulfill(body=source, content_type='text/javascript'))
    hook = 'const inland=world.hinterland ? addHinterland(T,scene,world,terr,keep,objects) : null;'
    def panorama(route):
        response = route.fetch()
        text = response.text()
        assert text.count(hook) == 1
        route.fulfill(response=response, body=text.replace(hook, hook+'if(inland)canopyLife.tag(scene);'))
    page.route('**/panorama.mjs*', panorama)
    page.goto(f'http://127.0.0.1:{port}'+URL+'&coastHinterland=1',wait_until='domcontentloaded',timeout=150000)

    def cross(destination):
        page.evaluate(POSE, 'landing')
        for action in [('島' if destination=='jungle' else '本土')+'行きのふねに のる','入港まで スキップ','桟橋へ おりる']:
            page.wait_for_function("""action=>{const b=document.querySelector('#mgrTalk');
              if(!b || b.disabled || b.classList.contains('hidden') || b.textContent.trim()!==action)return false;
              b.click();return true;}""",arg=action,timeout=120000)
        page.wait_for_function('destination=>__meguruRun.world.regionId===destination',
                               arg=destination,timeout=120000)

    def in_forest(visit):
        page.wait_for_function("""n=>window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'
          && canopyLife.snapshot().length===n""",arg=visit,timeout=180000)
        page.evaluate("""()=>{const r=__meguruRun;r.setPlayer(3300,4770);
          r.sim.setCameraMotion(false);r.sim.camera.yaw=-25*Math.PI/180;r.sim.camera.pitch=-.03;
          r.player.heading=r.sim.camera.yaw;r.sim.placeParty();}""")
        page.wait_for_function("""()=>{const p=canopyLife.snapshot().at(-1);
          return p.length===6 && p.every(v=>v.id && !v.deleted);}""",timeout=120000)
        return page.evaluate('canopyLife.snapshot().at(-1)')

    live = in_forest(1)
    rows = []
    for i in range(trips):
        cross('jungle')
        page.wait_for_function('()=>canopyLife.snapshot().at(-1).every(v=>v.deleted)',timeout=90000)
        retired = page.evaluate('canopyLife.snapshot().at(-1)')
        cross('sea')
        returned = in_forest(i+2)
        assert [r['id'] for r in retired] == [r['id'] for r in live]
        assert set(r['id'] for r in live).isdisjoint(r['id'] for r in returned)
        assert [r['bytes'] for r in live] == [r['bytes'] for r in returned]
        rows.append(dict(trip=i+1,departure=live,onIsland=retired,returnToForest=returned))
        print('Trip',i+1,'freed six canopy uploads and recreated all six', flush=True)
        live = returned
    assert not page_errors, page_errors
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=3271)
    parser.add_argument('--trips',type=int,default=2)
    parser.add_argument('--chromium',default='/usr/bin/chromium')
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    if not (1<=args.port<=65535 and args.trips>0):parser.error('Invalid port or round-trip count')
    source=(ROOT/'art/coast/hinterland.mjs').read_bytes()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page=browser.new_page(**dict(pw.devices['iPhone 13'],service_workers='block',device_scale_factor=1))
        rows=exercise(page,args.port,args.trips,source)
        version=browser.version
        browser.close()
    args.out.write_text(json.dumps(dict(platform='Linux Chromium, ANGLE SwiftShader',browserVersion=version,
        moduleSha256=hashlib.sha256(source).hexdigest(),trips=rows),indent=2)+'\n')
