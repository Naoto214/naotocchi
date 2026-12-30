from pathlib import Path
import argparse
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description='Photograph and exercise the fish on the real worktop and grill in a new local browser profile.')
parser.add_argument('--url',required=True)
parser.add_argument('--webkit',required=True)
parser.add_argument('--out',type=Path,required=True)
options=parser.parse_args()
dest=options.out;dest.mkdir(parents=True,exist_ok=True)
url=options.url
with sync_playwright() as pw:
    b=pw.webkit.launch(executable_path=options.webkit)
    pg=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
    pg.set_default_timeout(100000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(url,wait_until='domcontentloaded')
    pg.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    def tap(t):pg.get_by_role('button',name=t,exact=True).tap(force=True)
    def shot(n):
        p=pg.locator('.mgr-wrap').screenshot(scale='css'); im=Image.open(BytesIO(p)).convert('RGB');im.save(dest/(n+'.webp'),quality=86)
    def wait_mesh(name):
        pg.wait_for_function("n=>window.__meguruRun.renderer.char3dPresenter.scene.getObjectByName('coast:worktop-'+n)?.visible",arg=name)
    def purse():return pg.evaluate("()=>JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1'))?.items")
    # Seed only the two raw fish in this fresh, disposable browser profile.
    pg.evaluate("""async()=>{const {privatePantry,operationId}=await import('./art/coast/beach-pantry.mjs');const p=privatePantry();
 for(let i=0;i<2;i++)await p.commit({kind:'buy',species:'aji'},operationId());}""")
    for method in ['grill','fillet']:
        pg.evaluate("""m=>{const r=__meguruRun,S=r.renderer.char3dPresenter.scene;
    if(m==='grill'){const p=S.getObjectByName('beach:fire-ring').position;r.setPlayer(p.x+106,-p.z+78);
      r.sim.camera.yaw=-2.18;r.sim.camera.pitch=.31;}
    else{const f=r.world.harbour.facilities.find(f=>f.use==='fish').fixtures[1];
      r.setPlayer(f.x-10,f.z-f.depth/2-43);r.sim.camera.yaw=.18;r.sim.camera.pitch=.25;}
    r.player.heading=r.sim.camera.yaw;r.sim.setCameraMotion(false);r.sim.placeParty();
        }""",method)
        btn=pg.locator('#mgrTalk')
        if method=='grill':pg.wait_for_function("()=>document.querySelector('#mgrTalk')?.textContent.includes('焼')")
        else:pg.wait_for_function("()=>document.querySelector('#mgrTalk')?.textContent.includes('さば')")
        btn.tap(force=True)
        row=pg.get_by_role('button',name='市場で買ったアジ',exact=False);row.first.tap(force=True)
        wait_mesh('aji');before=purse();tap('調理をやめる');pg.wait_for_function("()=>!__meguruRun.renderer.char3dPresenter.scene.getObjectByName('coast:worktop-aji')?.visible")
        assert purse()==before
        row.first.tap(force=True);wait_mesh('aji');shot(method+'-before')
        if method=='grill':
            pg.get_by_role('button',name='木串をくるっと回す').tap()
        go='焼けた魚を受け取る' if method=='grill' else '身を切り分ける'
        pg.wait_for_function("t=>[...document.querySelectorAll('button')].some(b=>b.textContent===t&&!b.disabled)",arg=go);tap(go)
        pg.locator('.beach-receipt').wait_for();pg.wait_for_timeout(850)
        wait_mesh('aji' if method=='grill' else 'fillets');shot(method+'-served');tap('散歩にもどる')
        pg.wait_for_function("()=>!__meguruRun.renderer.char3dPresenter.scene.children.some(o=>o.name.startsWith('coast:worktop-')&&o.visible)")
        items=purse()
        expected={'bought|aji':1,'grill|aji':1} if method=='grill' else {'grill|aji':1,'fillet|aji':1}
        assert items==expected,(method,items)
        print(method,items,flush=True)
    assert not errors,errors
    b.close()
