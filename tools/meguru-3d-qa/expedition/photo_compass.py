from playwright.sync_api import sync_playwright
import json
import argparse
from urllib.parse import urlsplit

parser=argparse.ArgumentParser(description="Revisit a real beach photograph without warping the player or camera.")
parser.add_argument("--url", required=True)
parser.add_argument("--webkit", help="Optional WebKit executable")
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
 assert not errors,errors
 print(json.dumps({'photo':data[-1],'yawAfterGuidance':before,'teleports':0,'onArrival':['turn','up','down','aligned'],'bearingOnlyPhoto':'aligned','errors':errors},ensure_ascii=False))
 b.close()
