"""Exercise communal seating, two-sided skewer cooking, beachcombing and janken on the actual coastal trial."""
import argparse
import json
import math
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', required=True)
parser.add_argument('--out', type=Path, required=True)
args = parser.parse_args()
folder = args.out
folder.mkdir(parents=True,exist_ok=True)
records = {}
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
    page.set_default_timeout(110000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: print(m.text[:230],flush=True) if m.type in ('error','warning') and ('Coast trial' in m.text or 'error' in m.text.lower()) else None)
    page.add_init_script("window.hearthTouches=0;document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')hearthTouches++},true)")
    page.goto(args.url,wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    print("world ready", flush=True)
    def tap(label):
        print('tap',label,flush=True);button=page.get_by_role('button',name=label,exact=True);button.tap(force=True)
    def talk(label):
        print('near',label,page.locator('#mgrTalk').text_content(),page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]'),flush=True)
        page.wait_for_function("s=>document.querySelector('#mgrTalk')?.textContent.includes(s)",arg=label)
        page.locator('#mgrTalk').tap(force=True)
    def near(x,z,yaw,pitch=.15):
        page.evaluate("([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.player.heading=r.sim.camera.yaw=y;r.sim.camera.pitch=p;r.sim.setCameraMotion(false);r.sim.placeParty()}",[x,z,yaw,pitch])
    def photo(name):
        frame=page.locator('.mgr-wrap').screenshot(scale='css',timeout=60000)
        Image.open(BytesIO(frame)).convert('RGB').save(folder/(name+'.webp'),quality=88)
    def items():return page.evaluate("()=>JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).items")
    page.evaluate("""async()=>{const {privatePantry,operationId}=await import('./art/coast/beach-pantry.mjs');
      const p=privatePantry();await p.commit({kind:'buy',species:'aji'},operationId());}""")
    tap('もちもの・魚図鑑');tap('浜の案内をひらく');tap('魚屋さんのじゃんけん旗')
    direction=page.get_by_role('button',name='目的地の案内を終了')
    direction.wait_for();records['guide']=direction.inner_text();assert '魚屋さんのじゃんけん旗' in records['guide']
    direction.tap()
    c=page.evaluate('__meguruRun.world.harbour.artStudy.hearth')
    near(c['x']+106,c['z']+78,-2.18,.17)
    talk('焚き火');tap('空いている席に座る')
    page.wait_for_function("()=>__meguruRun.player.coastFireSeat && document.querySelector('#mgrTalk')?.textContent.includes('立ち上がる')")
    page.wait_for_timeout(800)
    records['seat']=page.evaluate("""()=>{const r=__meguruRun,s=r.renderer.char3dPresenter.scene;
      return {...r.player.coastFireSeat.seat,neighbours:s.children.filter(x=>x.name.startsWith('beach:hearth-neighbour-')&&x.visible).length};}""")
    assert records['seat']['neighbours']==2
    # Keep the seat in the frame and look past its shoulder at the wooden spit.
    page.evaluate("()=>{const r=__meguruRun;r.sim.camera.yaw-=.42;}")
    photo('hearth-circle')
    talk('立ち上がる')
    page.get_by_role('button',name='市場で買ったアジ',exact=False).first.tap(force=True)
    before=items();page.get_by_role('button',name='木串をくるっと回す').tap()
    page.get_by_role('button',name='焼けた魚を受け取る').wait_for()
    tap('調理をやめる');assert items()==before
    page.get_by_role('button',name='市場で買ったアジ',exact=False).first.tap(force=True)
    page.get_by_role('button',name='木串をくるっと回す').tap()
    page.get_by_role('button',name='焼けた魚を受け取る').wait_for()
    page.wait_for_function("()=>__meguruRun.renderer.char3dPresenter.scene.getObjectByName('coast:worktop-aji')?.rotation.x>4.2")
    records['turned']=page.evaluate("""()=>{const s=__meguruRun.renderer.char3dPresenter.scene,m=s.getObjectByName('coast:worktop-aji');return {angle:m.rotation.x,visible:m.visible};}""")
    assert records['turned']['visible'] and records['turned']['angle']>4.2,records['turned']
    tap('焼けた魚を受け取る');page.locator('.beach-receipt').wait_for()
    assert items()=={'grill|aji':1},items()
    photo('hearth-skewer')
    tap('散歩にもどる');talk('立ち上がる');tap('席を立って散歩にもどる')
    assert not page.evaluate('!!__meguruRun.player.coastFireSeat')
    records['cooked']=items()
    s=page.evaluate("""()=>{const a=__meguruRun.world.harbour.artStudy.marketStall;return {x:a.x+62*Math.cos(a.yaw)+152*Math.sin(a.yaw),z:a.z+62*Math.sin(a.yaw)-152*Math.cos(a.yaw),yaw:a.yaw}}""")
    near(s['x']+51*math.sin(s['yaw']),s['z']-51*math.cos(s['yaw']),math.atan2(-math.sin(s['yaw']),math.cos(s['yaw'])),.02)
    page.wait_for_function("()=>document.querySelector('#mgrTalk')?.textContent.includes('じゃんけん')")
    photo('janken-stall');talk('じゃんけん');tap('✊ じゃんけんで遊ぶ');tap('✌️ チョキ')
    page.locator('.beach-receipt').wait_for();records['janken']=page.locator('.beach-receipt').inner_text();tap('散歩にもどる')
    shell=page.evaluate("""()=>{const o=__meguruRun.renderer.char3dPresenter.scene.getObjectByName('beach:strand-sakura'),m=o.matrix.clone();o.getMatrixAt(6,m);return {x:m.elements[12],z:-m.elements[14],visible:o.count};}""")
    near(shell['x']+12,shell['z']-17,-.25,.32)
    page.wait_for_function("()=>document.querySelector('#mgrTalk')?.textContent.includes('拾う')")
    photo('beach-shells');talk('拾う');page.wait_for_function("()=>JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).items.sakura===1")
    records['shell']=page.evaluate("""()=>{const o=__meguruRun.renderer.char3dPresenter.scene.getObjectByName('beach:strand-sakura'),m=o.matrix.clone();o.getMatrixAt(6,m);return {found:JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).items.sakura,removed:m.elements[0]===0};}""")
    assert records['shell']['removed']
    records['errors']=errors;records['touches']=page.evaluate('hearthTouches');assert not errors and records['touches']>=16
    (folder/'journey.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(records,ensure_ascii=False),flush=True);browser.close()
