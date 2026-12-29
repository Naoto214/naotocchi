"""Walk a borrowed rod from the shore shop, drop beside a real shadow and play the fish."""
import argparse
import base64
import io
from PIL import Image
import json
import math
import traceback
import time
from pathlib import Path
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright


parser=argparse.ArgumentParser()
parser.add_argument('--base',required=True)
parser.add_argument('--out',required=True,type=Path)
parser.add_argument('--shore-z',type=float,help='Also select a remote coast fixture after borrowing; walk the final stretch on the pad.')
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block')
    page.set_default_timeout(60000)
    errors=[]
    page.on('console',lambda msg:print('Renderer:',msg.text[:180],flush=True) if msg.type=='error' and ('THREE' in msg.text or 'Uncaught' in msg.text) else None)
    page.on('pageerror',lambda e:(errors.append(str(e)),print('page error:',e,flush=True)))
    page.add_init_script("""window.trustedTouches=0;document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isTrusted)trustedTouches++},true)""")
    try:
        page.goto(urljoin(args.base,'/expedition/'),wait_until='domcontentloaded')
        href=page.get_by_role('link',name='魚市場から歩く',exact=True).first.get_attribute('href')
        print('Opening the rendered coast',flush=True)
        page.goto(urljoin(args.base,href),wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=240000)
        page.evaluate("""async()=>{const scene=__meguruRun.renderer.char3dPresenter.scene;
          const THREE=await import('./vendor/three-0.170.0/three.module.min.js');
          const original=scene.onBeforeRender;
          scene.onBeforeRender=function(renderer,scene,camera,...rest){
            original.call(this,renderer,scene,camera,...rest);
            if(camera.isPerspectiveCamera)window.qaDraws={renderer,scene,camera,THREE};
          };}""")
        page.wait_for_function('!!window.qaDraws',timeout=90000)
        print('Renderer ready',flush=True)
        page.evaluate("""()=>{const r=__meguruRun;
          window.place=(x,z,yaw)=>{r.setPlayer(x,z);r.sim.camera.yaw=r.player.heading=yaw;r.sim.camera.pitch=.23;r.sim.setCameraMotion(false);r.sim.placeParty()};
          window.face=yaw=>{r.sim.camera.yaw=r.player.heading=yaw;r.sim.camera.pitch=.23;r.sim.setCameraMotion(false)};
          window.snap=()=>({x:r.player.x,z:r.player.z,label:document.querySelector('#mgrTalk').innerText,borrowed:JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1'))?.rod,rod:qaDraws.scene.getObjectByName('coast:borrowed-rod')?.visible});
          window.fishTap=()=>{const {THREE:T,camera:c,scene:s}=qaDraws,m=s.getObjectByName('coast:swimming-shadows');
            const rect=document.querySelector('.mgr-wrap').getBoundingClientRect(),mat=new T.Matrix4(),p=new T.Vector3();
            for(let j=0;j<m.count;j++){m.getMatrixAt(j,mat);p.setFromMatrixPosition(mat);
              const range=Math.hypot(p.x-r.player.x,p.z+r.player.z);if(range>285||range<45)continue;
              p.project(c);if(Math.abs(p.x)>.78||p.y>.22||p.y<-.69)continue;
              return [rect.left+(p.x+1)*.5*rect.width, rect.top+(1-p.y)*.5*rect.height,range];}return null;};}""")
        def tap(label):
            print('Touch:',label,flush=True)
            page.get_by_role('button',name=label,exact=True).tap(force=True)
        client=page.context.new_cdp_session(page)
        def shot(name, element=None):
            target=element if element is not None else page.locator('.mgr-wrap').first
            bounds=target.bounding_box()
            screen=client.send('Page.captureScreenshot',{'format':'jpeg','quality':85,'captureBeyondViewport':False})
            image=Image.open(io.BytesIO(base64.b64decode(screen['data'])))
            left=max(0,round(bounds['x']));top=max(0,round(bounds['y']))
            image.crop((left,top,min(image.width,round(bounds['x']+bounds['width'])),min(image.height,round(bounds['y']+bounds['height'])))).save(args.out/(name+'.jpg'),quality=87)
        page.evaluate("()=>{const s=__meguruRun.world.harbour.artStudy.tackleShop;place(s.x,s.z+94,Math.PI)}")
        page.wait_for_function("snap().label==='釣具店で竿を借りる'")
        shot('shop');tap('釣具店で竿を借りる');tap('🎣 釣り竿を借りる（無料）');tap('散歩にもどる')
        page.wait_for_function('snap().borrowed && !snap().rod')
        if args.shore_z is not None:
            edge=page.evaluate("""z=>{const w=__meguruRun.world,pts=w.terrain.pts,i=pts.findIndex(k=>k[1]>=z);
              if(z<0||z>w.len){const delta=z<0?z:z-w.len;return (z<0?pts[0][0]:pts.at(-1)[0])+Math.min(1,Math.abs(delta)/800)*(270*Math.sin(delta/890)+130*Math.sin(delta/430));}
              const a=pts[i-1],b=pts[i];return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);}""",args.shore_z)
            page.evaluate("v=>place(...v)",[edge+140,args.shore_z,-math.pi/2])
            goal=edge+15
        else:
            goal=695
        start=page.evaluate('snap()')
        page.evaluate('()=>face(-Math.PI/2)')
        pad=page.locator('.mg-pad-vector').last
        pad.scroll_into_view_if_needed()
        b=pad.bounding_box()
        x=b['x']+b['width']*.5;y=b['y']+b['height']*.5
        def touch(typ,y_at):
            client.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[] if y_at is None else [{'x':x,'y':y_at,'radiusX':5,'radiusY':5,'force':.8,'id':1}]})
        touch('touchStart',y)
        try:
            touch('touchMove',y-min(42,b['height']*.43))
            page.wait_for_function("x=>snap().x<x",arg=goal,timeout=130000)
        finally:
            touch('touchEnd',None)
        end=page.evaluate('snap()')
        assert start['x']-end['x']>(84 if args.shore_z is not None else 180) and end['borrowed'] and not end['rod']
        print('Borrowed and carried to the beach.',flush=True)
        shot('carry')
        if end['label']=='水面に糸を垂らす':
            tap('水面に糸を垂らす')
        else:
            print('Shore action at the shared spot:',end,flush=True)
            tap('もちもの・魚図鑑');tap('ここで竿を使う')
        page.get_by_role('group',name='水面をねらう').wait_for()
        page.wait_for_function('snap().rod && fishTap()!==null')
        shot('aim');page.wait_for_function('fishTap()!==null');target=page.evaluate('fishTap()')
        page.touchscreen.tap(*target[:2]);tap('なげる')
        page.wait_for_function("""()=>{
          const panel=document.querySelector('[aria-label="浮きを見る"]');
          return panel?.querySelector('button[data-recommended="true"]') ||
            panel?.querySelector('[role=status]')?.textContent.includes('いま、ひく');
        }""")
        tap('ひく・巻く');shot('fight')
        panel=page.get_by_role('group',name='魚とのやりとり')
        actions=[];deadline=time.monotonic()+180
        while panel.is_visible() and time.monotonic()<deadline:
            cue=panel.locator('[role=status]').inner_text()
            suggested=panel.locator('button[data-recommended="true"]')
            label=suggested.get_attribute('aria-label') if suggested.count() else ('糸をゆるめる' if 'ゆるめよう' in cue else 'ひく・巻く')
            if not actions or actions[-1]!=label:
                tap(label);actions.append(label)
            page.wait_for_timeout(120)
        key='meguru:private-coast:beach-life:v1'
        page.wait_for_function("k=>Object.keys(JSON.parse(localStorage.getItem(k)).dex).length===1",arg=key)
        bag=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)
        if args.shore_z is not None:assert all('桟橋' not in item['place'] for item in bag['dex'].values()),bag['dex']
        assert actions and any(k.startswith('caught|') for k in bag['items'])
        page.get_by_role('group',name='釣った魚').wait_for();shot('catch');tap('散歩をつづける')
        tap('もちもの・魚図鑑');tap('📖 魚図鑑をひらく')
        tap('釣った魚')
        card=page.locator('.fish-book-list details')
        assert card.count()==1
        card.locator('summary').tap()
        assert '初めて釣った日' in card.inner_text() and '手掛かり' in card.inner_text()
        shot('journal',page.locator('dialog.beach-sheet[open]'))
        tap('まだの魚');card=page.locator('.fish-book-list details')
        assert card.count()==11
        card.first.locator('summary').tap()
        assert '手掛かり' in card.first.inner_text()
        tap('閉じる')
        # The trip back uses a second shop approach fixture; the outward walk above is uninterrupted.
        page.evaluate("()=>{const s=__meguruRun.world.harbour.artStudy.tackleShop;place(s.x,s.z+94,Math.PI)}")
        tap('釣具店で竿を返す');tap('竿を返す');tap('はい、釣具店に貸し竿を返す');tap('散歩にもどる')
        page.wait_for_function('!snap().borrowed && !snap().rod')
        result={'start':start,'walkedTo':end,'castRange':round(target[2],1),'actions':actions,'bag':bag['items'],'dex':bag['dex'],
                'returned':True,'trustedTouches':page.evaluate('trustedTouches'),'errors':errors}
        assert not errors
        (args.out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
        print(result,flush=True)
    except Exception:
        traceback.print_exc()
        print('Stopped at',page.evaluate("()=>window.snap?snap():document.title"),flush=True)
        try:page.screenshot(path=str(args.out/'stopped.jpg'),type='jpeg',quality=80,timeout=7000)
        except Exception:pass
        raise
    finally:
        browser.close()
