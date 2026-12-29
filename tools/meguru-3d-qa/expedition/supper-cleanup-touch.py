"""Touch the sea trial's shoreline litter, public exchange, restaurant and wallet in a disposable profile."""
import argparse
import base64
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
    page.set_default_timeout(180000)
    errors=[];page.on('pageerror',lambda error:(errors.append(str(error)),print('pageerror',error,flush=True)))
    page.on('console',lambda msg:print(msg.text[:210],flush=True) if msg.type=='error' else None)
    page.add_init_script("window.trustedCoastTouches=0;document.addEventListener('pointerdown',e=>{if(e.isTrusted && e.pointerType==='touch')trustedCoastTouches++},true)")
    page.goto(args.url,wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    client=page.context.new_cdp_session(page)
    def press(button):
        button.wait_for(state='visible')
        x,y=button.evaluate('b=>{b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
        client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':8,'force':.8,'radiusX':4,'radiusY':4}]})
        client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    def tap(text,idx=0):
        print('tap',text,flush=True);press(page.get_by_role('button',name=text,exact=True).nth(idx))
    def photo(name):
        bounds=page.locator('.mgr-wrap').first.bounding_box()
        shot=client.send('Page.captureScreenshot',{'format':'jpeg','quality':91})
        image=Image.open(BytesIO(base64.b64decode(shot['data']))).convert('RGB')
        x=max(0,round(bounds['x']));y=max(0,round(bounds['y']))
        image.crop((x,y,min(image.width,round(bounds['x']+bounds['width'])),min(image.height,round(bounds['y']+bounds['height'])))).save(args.out/(name+'.webp'),quality=88)
    def survey(pos,dx=45,dz=12,yaw=0,pitch=.24):
        page.evaluate("([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.player.heading=r.sim.camera.yaw=y;r.sim.camera.pitch=p;r.sim.setCameraMotion(false);r.sim.placeParty()}",[pos['x']+dx,pos['z']+dz,yaw,pitch])
    def approach(site,within):
        # Hold the ordinary movement pad until the actor reaches the stall.
        client=page.context.new_cdp_session(page);pad=page.locator('.mg-pad-vector').last
        pad.scroll_into_view_if_needed();box=pad.bounding_box()
        x=box['x']+box['width']/2;y=box['y']+box['height']/2
        def touch(kind,height=None):
            points=[] if height is None else [{'x':x,'y':height,'id':1,'radiusX':5,'radiusY':5,'force':.8}]
            client.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
        touch('touchStart',y)
        try:
            touch('touchMove',y-min(41,box['height']*.43))
            page.wait_for_function("([x,z,d])=>Math.hypot(__meguruRun.player.x-x,__meguruRun.player.z-z)<d",arg=[site['x'],site['z'],within])
        finally:
            touch('touchEnd');client.detach()
    def near(text):
        print('looking for',text,flush=True)
        page.wait_for_function("s=>document.querySelector('#mgrTalk')?.textContent.includes(s)",arg=text)
    def talk(text):near(text);press(page.locator('#mgrTalk'))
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
    survey(art['cleanup'],-97,-58,1.02,.16);approach(art['cleanup'],71);near('かご');photo('shore-cleanup-station')
    talk('かご');tap('まとめて 3個 届ける');tap('やめて戻る');count(0)
    tap('まとめて 3個 届ける');tap('はい、3個を届けて浜券3枚を受け取る');receipt();count(3);assert bag()['items']=={}
    survey(table,52,32,-1.85,.27);talk('献立')
    tap('持ち帰る',1);tap('はい、メバルの浜汁を浜券3枚で持ち帰る');receipt();count(0)
    assert bag()['items']=={'broth|mebaru':1}
    print('reopening the trial',flush=True)
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=260000)
    tap('もちもの・魚図鑑');tap('浜券の使い方・出入りをみる')
    wallet=page.locator('.beach-sheet').inner_text();assert '浜そうじ　＋3枚' in wallet and '浜の食堂　−3枚' in wallet
    tap('もちものに戻る');tap('メバルの浜汁を食べる');tap('はい、メバルの浜汁を1食たべる')
    page.wait_for_function("!document.querySelector('dialog.beach-sheet[open]') && document.querySelector('#mgrBanner').textContent.includes('食べた')")
    assert bag()['items']=={} and bag()['dex']=={}
    result={'dineIn':True,'litterPaid':3,'wallet':bag()['purse'],'storedDiscoveries':bag()['discovered'],'finalTickets':bag()['tickets'],'errors':errors}
    assert not errors,errors
    (args.out/'journey.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(result,flush=True);browser.close()
