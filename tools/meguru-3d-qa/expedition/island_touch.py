"""Walk from a real ferry landing to the island clearing and back using pointer controls."""
import argparse
import base64
import json
import math
import wave
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', required=True, help='Locally served expedition market QA play link with the island art enabled')
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--webkit', help='Optional path to a Playwright WebKit launcher')
parser.add_argument('--local-ambience', action='store_true', help='Serve the repository’s original MP3s if the archived playroom is offline')
args = parser.parse_args()
if urlsplit(args.url).hostname not in {'localhost', '127.0.0.1', '::1'}:
    parser.error('Use a local test server')
D = args.out
D.mkdir(exist_ok=True, parents=True)
URL = args.url
repo = Path(__file__).resolve().parents[3]

with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=args.webkit);p=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'));errors=[]
 samples=set();requested=[]
 p.on('request',lambda q:requested.append(q.url.split('/')[-1][:60]) if ('ambience' in q.url or 'audio.js' in q.url) else None)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:400]) if 'Shader Error' in m.text else None)
 def sound(r):
  response=r.fetch();src=response.text();start='export function startAmbience(ctx, output, read, departure = null) {'
  assert src.count(start)==1
  src=src.replace(start,start+"""\n const tap=ctx.createGain();window.mapAmbienceTap=tap;const proc=ctx.createScriptProcessor(2048,1,1),silent=ctx.createGain();silent.gain.value=0;tap.connect(proc);proc.connect(silent);silent.connect(ctx.destination);window.islandSamples=[];window.islandRecording=false;proc.onaudioprocess=e=>{if(window.islandRecording)window.islandSamples.push(new Float32Array(e.inputBuffer.getChannelData(0)));};""").replace("gain.connect(output);","gain.connect(output);gain.connect(tap);")
  r.fulfill(response=response,body=src)
 def ambience_file(r):
  filename=r.request.url.split('/')[-1].split('?')[0]
  local=repo/'assets'/'ambience'/filename
  if local.is_file():
   samples.add(filename);r.fulfill(path=str(local),content_type='audio/mpeg')
  else:r.continue_()
 p.route('**/home-ambience.mjs*',sound)
 if args.local_ambience:p.route('**/assets/ambience/*',ambience_file)
 p.on('response',lambda r:samples.add(urlsplit(r.url).path.split('/')[-1]) if r.ok and '/assets/ambience/' in r.url else None)
 p.add_init_script("""window.uiWalkEvents={pads:0,looks:0,trusted:true,pointerType:''};document.addEventListener('pointerdown',e=>{let q=uiWalkEvents;if(e.target.closest('.mg-pad-vector'))q.pads++;if(e.target.closest('.mgr-wrap')&&!e.target.closest('button'))q.looks++;q.pointerType=e.pointerType;q.trusted=q.trusted&&e.isTrusted;},{capture:true});""")
 p.goto(URL,wait_until='domcontentloaded',timeout=180000)
 p.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'",timeout=200000)
 row={}
 def store(k,v):
  row[k]=v;(D/'result.json').write_text(json.dumps(row,indent=2,ensure_ascii=False));print(k,str(v)[:240],flush=True)
 def data():return p.evaluate("""()=>{const r=__meguruRun,s=r.renderer.soundscape(),w=r.world,stats=r.renderer.stats3d();return {x:r.player.x,z:r.player.z,yaw:r.sim.camera.yaw,pitch:r.sim.camera.pitch,region:w.regionId,spot:r.sim.spot?.id,sailing:!!r.sim.sailing,habitat:s?.env?.region,weather:s?.env?.weather,time:s?.env?.time,shore:s?.air?.shore,water:s?.air?.water,wind:s?.air?.wind,calls:stats.calls,triangles:stats.triangles,frames:r.renderer.frames3d()};}""")
 def click(label):p.get_by_role('button',name=label,exact=True).click(timeout=60000)
 for lab,val in [('季節','summer'),('時刻','evening'),('天候','sunny')]:p.get_by_label(lab,exact=True).select_option(val,force=True)
 # Initial QA setup only. Following the first boarding there are no writes to game state.
 p.evaluate("()=>{let r=__meguruRun,l=r.world.harbour.landing;r.setPlayer(l.x,l.z);}")
 p.keyboard.press('Shift');
 click('島行きのふねに のる');click('入港まで スキップ');click('桟橋へ おりる')
 p.wait_for_function("__meguruRun.world.regionId==='jungle' && __meguruRun.renderer.stats3d()?.mode==='webgl'",timeout=120000)
 store('landing',data())
 places=p.evaluate("()=>Object.fromEntries(__meguruRun.world.spots.filter(s=>['quay','islandBeach','entry','clearing','islandPier','ruins'].includes(s.id)).map(s=>[s.id,[s.x,s.z]]))")
 pic=p.locator('.mgr-wrap');pad=p.locator('.mg-pad-vector')
 def rect(el):
  el.scroll_into_view_if_needed(timeout=45000);box=el.bounding_box(timeout=30000);return box['x']+box['width']*.50,box['y']+box['height']*.50,box['width']
 def turn(yaw):
  for i in range(7):
   st=data();diff=(yaw-st['yaw']+math.pi)%(2*math.pi)-math.pi
   if abs(diff)<.032:break
   x,y,w=rect(pic);dx=max(-w*.63,min(w*.63,diff/.006))
   p.mouse.move(x-dx/2,y);p.mouse.down();p.mouse.move(x+dx/2,y,steps=5);p.mouse.up()
  else:raise Exception('View drag did not converge: '+str(data()))
 def walk(target,tol=35):
  for i in range(3):
   st=data();x,z=target;dist=math.hypot(x-st['x'],z-st['z'])
   if dist<=tol:return
   turn(math.atan2(x-st['x'],z-st['z']))
   sx,sy,w=rect(pad);p.mouse.move(sx,sy);p.mouse.down();p.mouse.move(sx,sy-28,steps=3)
   try:
    p.wait_for_function("([x,z,dist])=>Math.hypot(x-__meguruRun.player.x,z-__meguruRun.player.z)<dist",arg=[x,z,tol],timeout=120000)
   except Exception:
    report=data();print('stopped',target,report,flush=True)
    if math.hypot(report['x']-st['x'],report['z']-st['z'])<6:raise
   finally:p.mouse.up()
  if math.hypot(target[0]-data()['x'],target[1]-data()['z'])>tol:raise Exception('Missed waypoint '+str(target))
 def hear(tag):
  result=p.evaluate("""async()=>{const tap=window.mapAmbienceTap;if(!tap)return null;window.islandSamples=[];window.islandRecording=true;await new Promise(ok=>setTimeout(ok,3600));window.islandRecording=false;const chunks=window.islandSamples;window.islandSamples=[];const samples=new Int16Array(chunks.reduce((n,c)=>n+c.length,0));let n=0;for(const c of chunks)for(const a of c)samples[n++]=Math.max(-32768,Math.min(32767,Math.round(a*32768)));const b=new Uint8Array(samples.buffer);let text='';for(let i=0;i<b.length;i+=8000)text+=String.fromCharCode(...b.subarray(i,i+8000));return [tap.context.state,tap.context.sampleRate,n,btoa(text)];}""")
  if result and result[2]:
   with wave.open(str(D/(tag+'.wav')),'wb') as stream:
    stream.setnchannels(1);stream.setsampwidth(2);stream.setframerate(result[1]);stream.writeframes(base64.b64decode(result[3]))
   return result[:3]
  return {'tap':result,'assets':sorted(samples),'http':requested[-17:]}
 def stop(tag,yaw,audio=False):
  turn(yaw*math.pi/180);p.wait_for_timeout(400);pic.screenshot(path=str(D/(tag+'.jpg')),type='jpeg',quality=88,timeout=60000)
  state=data()
  if audio:state['audioCapture']=hear(tag)
  store(tag,state)
 def read_sign(tag,fork):
  pos=p.evaluate("id=>__meguruRun.world.harbour.trailPosts.find(s=>s.id===id)",fork)
  st=data();angle=math.degrees(math.atan2(pos['x']-st['x'],pos['z']-st['z']))
  stop(tag,angle)
 try:
  stop('pier-shore',88,True)
  walk(places['quay']);stop('quay-to-sea',-107)
  walk(places['islandBeach']);stop('beach-fringe',26,True);read_sign('beach-fork','islandBeach')
  walk(places['entry']);stop('entry-to-harbor',-82)
  walk(places['clearing']);stop('clearing',11,True)
  walk([35,920]);read_sign('ruins-branch','clearing')
  walk([0,1330]);walk(places['ruins'],80);stop('ruins',18)
  walk([0,1260]);walk(places['clearing'])
  walk(places['islandBeach']);stop('return-beach',-91)
  walk(places['quay']);stop('return-quay',-95)
  walk([row['landing']['x'],row['landing']['z']]);store('returned',data())
 except Exception as e:
  store('issue',[str(e)[:270],data()]);raise
 finally:
  store('inputs',p.evaluate('uiWalkEvents'));store('assets',sorted(samples));store('errors',errors);b.close()
