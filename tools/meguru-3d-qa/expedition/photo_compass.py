from playwright.sync_api import sync_playwright
import json
import argparse
from pathlib import Path
from urllib.parse import urlsplit

parser=argparse.ArgumentParser(description="Revisit a real beach photograph without warping the player or camera.")
parser.add_argument("--url", required=True)
parser.add_argument("--webkit", help="Optional WebKit executable")
parser.add_argument("--images", type=Path, help="Save ferry-boundary screenshots")
args=parser.parse_args()
if urlsplit(args.url).hostname not in ("127.0.0.1","localhost"):
    parser.error("Use the local seeded trial")
url=args.url
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=args.webkit)
 p=b.new_page(**pw.devices['iPhone 13']);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url,wait_until='domcontentloaded');p.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=120000)
 p.evaluate("()=>{const r=__meguruRun;r.setPlayer(900,5290);r.sim.setCameraMotion(false);r.sim.camera.yaw=-143*Math.PI/180;r.sim.camera.pitch=-.39;}")
 p.get_by_role('button',name='浜の写真帳',exact=True).click();p.get_by_role('button',name='この景色を撮る').click()
 p.get_by_role('button',name='撮影地点の方角').first.wait_for(timeout=30000)
 p.get_by_role('button',name='閉じる',exact=True).last.click()
 data=p.evaluate("()=>{let v=JSON.parse(localStorage.getItem('meguru-expedition:camera-roll:v1'));return v.map(({chart,x,z,yaw,pitch,label,picture})=>({chart,x,z,yaw,pitch,label,bytes:picture.length}))}")
 assert data[-1]['chart']=='sea-watershed' and data[-1]['bytes']>10000 and abs(data[-1]['pitch']+.39)<.01
 p.evaluate("()=>{const r=__meguruRun;r.setPlayer(1065,5300);r.sim.setCameraMotion(false);r.sim.camera.yaw=0;r.sim.camera.pitch=.24;}")
 p.get_by_role('button',name='浜の写真帳',exact=True).click();p.get_by_role('button',name='撮影地点の方角').first.click()
 p.wait_for_function("document.body.innerText.includes('撮影地点') && !document.body.innerText.includes('撮影地点・')")
 assert p.evaluate("()=>Math.hypot(__meguruRun.player.x-900,__meguruRun.player.z-5290)>100")
 before=p.evaluate("()=>__meguruRun.sim.camera.yaw")
 p.evaluate("()=>{const r=__meguruRun;r.setPlayer(900,5290);r.sim.setCameraMotion(false);r.sim.camera.yaw=0;}")
 p.get_by_text('撮影地点・左を向く',exact=True).wait_for(timeout=20000)
 p.evaluate("()=>__meguruRun.sim.camera.yaw=-143*Math.PI/180")
 p.get_by_text('撮影地点・少し上を見る',exact=True).wait_for(timeout=20000)
 p.evaluate("()=>__meguruRun.sim.camera.pitch=-.70")
 p.get_by_text('撮影地点・少し下を見る',exact=True).wait_for(timeout=20000)
 p.evaluate("()=>__meguruRun.sim.camera.pitch=-.39")
 p.get_by_text('撮影地点・同じ向きです',exact=True).wait_for(timeout=20000)
 p.get_by_text('撮影地点・同じ向きです',exact=True).click()
 # A postcard from the earlier release contains a bearing only.
 p.evaluate("""()=>{const key='meguru-expedition:camera-roll:v1',items=JSON.parse(localStorage.getItem(key));
   const old={...items[items.length-1],id:Date.now()+1,yaw:0,label:'以前の写真'};
   delete old.pitch;items.push(old);localStorage.setItem(key,JSON.stringify(items));__meguruRun.sim.camera.yaw=0;}""")
 p.get_by_role('button',name='浜の写真帳',exact=True).click()
 p.get_by_role('figure').filter(has_text='以前の写真').get_by_role('button',name='撮影地点の方角').click()
 p.get_by_text('撮影地点・同じ向きです',exact=True).wait_for(timeout=20000)
 # Keep the legacy postcard guide active while boarding. Leave the album
 # open throughout the trip, like a player looking back through their photos.
 p.evaluate("""()=>{const r=__meguruRun,g=r.world.harbour.landing;r.setPlayer(g.x,g.z);r.sim.placeParty();}""")
 p.get_by_role('button',name='島行きのふねに のる').wait_for(timeout=30000)
 p.get_by_role('button',name='浜の写真帳',exact=True).click()
 album=p.get_by_role('region',name='浜の写真帳')
 find=album.get_by_role('button',name='撮影地点の方角')
 guide=p.locator('button[aria-label="目的地の案内を終了"]')
 assert guide.is_visible()
 # Retain an old element to exercise the second check in the click handler
 # even after the live controls have followed the ship into a different chart.
 stale=find.first.element_handle()
 p.get_by_role('button',name='島行きのふねに のる').click()
 boarding='航海中です。撮影地点の案内は、撮った地域で下船すると使えます。'
 abroad='ほかの地域で撮った写真は、その地域に戻ると撮影地点を案内できます。'

 def visible_tip(message):
  status=album.get_by_role('status')
  album.get_by_text(message,exact=True).wait_for(state='visible',timeout=30000)
  values=status.evaluate("""el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);
     const range=document.createRange();range.selectNodeContents(el);
     return {height:r.height,lineHeight:c.lineHeight,textHeight:range.getBoundingClientRect().height};}""")
  assert values['height']>=16 and values['textHeight']>=12, values
  return values

 def screenshot(name):
  if args.images:
   args.images.mkdir(parents=True,exist_ok=True)
   album.screenshot(path=str(args.images/(name+'.png')),timeout=120000)

 on_ship=visible_tip(boarding)
 assert find.count()==0 and not guide.is_visible()
 stale.evaluate("el=>el.click()")
 assert album.is_visible() and not guide.is_visible()
 screenshot('photo-chart-at-sea')
 p.get_by_role('button',name='入港まで スキップ').click()
 p.get_by_role('button',name='桟橋へ おりる').click(timeout=90000)
 p.wait_for_function("__meguruRun.world.regionId==='jungle'",timeout=90000)
 on_island=visible_tip(abroad)
 stale.evaluate("el=>el.click()")
 stale.dispose()
 assert find.count()==0 and album.is_visible() and not guide.is_visible()
 screenshot('photo-chart-on-island')
 album.get_by_role('button',name='閉じる',exact=True).click()
 p.get_by_role('button',name='浜の写真帳',exact=True).click()
 visible_tip(abroad)
 assert find.count()==0
 # On returning to the same physical shore the saved bearings become useful again.
 p.get_by_role('button',name='本土行きのふねに のる').click(timeout=60000)
 visible_tip(boarding)
 p.get_by_role('button',name='入港まで スキップ').click()
 p.get_by_role('button',name='桟橋へ おりる').click(timeout=90000)
 p.wait_for_function("__meguruRun.world.regionId==='sea'",timeout=90000)
 find.first.wait_for(state='visible',timeout=30000)
 restored=find.count()
 assert restored==2 and not guide.is_visible()
 position=p.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z,__meguruRun.sim.camera.yaw]')
 screenshot('photo-chart-back-at-harbor')
 find.first.click()
 guide.wait_for(state='visible',timeout=20000)
 assert p.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z,__meguruRun.sim.camera.yaw]')==position
 assert not errors,errors
 print(json.dumps({'photo':data[-1],'yawAfterGuidance':before,'teleports':0,
       'onArrival':['turn','up','down','aligned'],'bearingOnlyPhoto':'aligned',
       'ferryBoundary':{'departingGuideCleared':True,'foreignGuideButtons':0,'staleClickBlockedAtSea':True,
          'staleClickBlockedOnIsland':True,'labelAtSea':on_ship,'labelOnIsland':on_island,
          'restoredAtHomePort':restored,'revisitAfterReturnMovedPlayer':False},'errors':errors},ensure_ascii=False))
 b.close()
