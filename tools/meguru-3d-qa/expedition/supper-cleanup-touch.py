"""Touch the sea trial's shoreline litter, public exchange, restaurant and wallet in a disposable profile."""
import argparse
import json
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url',required=True)
parser.add_argument('--out',required=True,type=Path)
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
    page.set_default_timeout(85000)
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda msg:print(msg.text[:210],flush=True) if msg.type=='error' else None)
    page.add_init_script("window.trustedCoastTouches=0;document.addEventListener('pointerdown',e=>{if(e.isTrusted && e.pointerType==='touch')trustedCoastTouches++},true)")
    page.goto(args.url,wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    def tap(text,idx=0):print('tap',text,flush=True);page.get_by_role('button',name=text,exact=True).nth(idx).tap(force=True)
    def photo(name):
        image=page.locator('.mgr-wrap').screenshot(scale='css')
        Image.open(BytesIO(image)).convert('RGB').save(args.out/(name+'.webp'),quality=85)
    def survey(pos,dx=45,dz=12,yaw=0,pitch=.24):
        page.evaluate("([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.player.heading=r.sim.camera.yaw=y;r.sim.camera.pitch=p;r.sim.setCameraMotion(false);r.sim.placeParty()}",[pos['x']+dx,pos['z']+dz,yaw,pitch])
    def near(text):
        print('looking for',text,flush=True)
        page.wait_for_function("s=>document.querySelector('#mgrTalk')?.textContent.includes(s)",arg=text)
    def talk(text):near(text);page.locator('#mgrTalk').tap(force=True)
    def bag():return page.evaluate("JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1'))")
    def point(mesh):
        return page.evaluate("n=>{const p=__meguruRun.renderer.char3dPresenter.scene.getObjectByName(n).position;return {x:p.x,z:-p.z}}",mesh)
    def receipt():page.locator('.beach-receipt').wait_for();tap('散歩にもどる')
    def count(delta):page.wait_for_function("v=>JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).tickets===v",arg=delta)
    # Survey coordinates only position the walker at each site. Every inventory
    # change, dialogue, confirmation, and return to the walk uses touch.
    art=page.evaluate('({supper:__meguruRun.world.harbour.artStudy.supper,cleanup:__meguruRun.world.harbour.artStudy.cleanup})')
    table=art['supper']['table'];survey(table,52,32,-1.85,.27)
    talk('献立');tap('席で食べる');tap('やめて戻る');assert bag()['tickets']==2
    tap('席で食べる');tap('はい、アジの塩焼きを浜券2枚で席で食べる')
    count(0);page.wait_for_function("!!__meguruRun.player.coastDiningSeat && __meguruRun.renderer.char3dPresenter.scene.getObjectByName('beach:window-meal-grill').visible")
    near('席を立つ');photo('restaurant-window-meal')
    talk('席を立つ');tap('最後のひとくちを味わう')
    page.wait_for_function("__meguruRun.renderer.char3dPresenter.scene.getObjectByName('beach:window-cleared-tray').visible")
    talk('席を立つ');tap('ごちそうさま・席を立つ')
    page.wait_for_function("!__meguruRun.player.coastDiningSeat && !__meguruRun.renderer.char3dPresenter.scene.getObjectByName('beach:window-meal-grill').visible")
    for spot,action,key in [('strand-can','空き缶を拾う','can'),('strand-glass','空きびんを拾う','bottle'),('strand-twine','糸巻きを拾う','spool')]:
        mesh='beach:tideline-'+spot;p=point(mesh);survey(p,0,-17,-.1,.37)
        talk(action)
        page.wait_for_function("n=>!__meguruRun.renderer.char3dPresenter.scene.getObjectByName(n).visible",arg=mesh)
        assert bag()['items'].get(key)==1
    survey(art['cleanup'],-56,-34,1.02,.16);near('かご');photo('shore-cleanup-station')
    talk('かご');tap('まとめて 3個 届ける');tap('やめて戻る');count(0)
    tap('まとめて 3個 届ける');tap('はい、3個を届けて浜券3枚を受け取る');receipt();count(3);assert bag()['items']=={}
    survey(table,52,32,-1.85,.27);talk('献立')
    tap('持ち帰る',1);tap('はい、メバルの浜汁を浜券3枚で持ち帰る');receipt();count(0)
    assert bag()['items']=={'broth|mebaru':1}
    page.reload(wait_until='domcontentloaded');page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    tap('もちもの・魚図鑑');tap('浜券の使い方・出入りをみる')
    wallet=page.locator('.beach-sheet').inner_text();assert '浜そうじ　＋3枚' in wallet and '浜の食堂　−3枚' in wallet
    tap('もちものに戻る');tap('メバルの浜汁を食べる');tap('はい、メバルの浜汁を1食たべる');receipt()
    assert bag()['items']=={} and bag()['dex']=={}
    result={'dineIn':True,'litterPaid':3,'wallet':bag()['purse'],'storedDiscoveries':bag()['discovered'],'finalTickets':bag()['tickets'],'errors':errors}
    assert not errors,errors
    (args.out/'journey.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(result,flush=True);browser.close()
