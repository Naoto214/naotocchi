"""Walk the released market lane to the ferry, observe the island, and enter the same market on return."""
import argparse
import json
import math
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--base',required=True)
cli.add_argument('--repo',type=Path,default=Path(__file__).resolve().parents[3])
cli.add_argument('--out',type=Path,required=True)
cli.add_argument('--frames',type=Path)
cli.add_argument('--webkit',default=os.getenv('PLAYWRIGHT_WEBKIT_EXECUTABLE'))
args=cli.parse_args()
if urlsplit(args.base).hostname not in {'localhost','127.0.0.1','::1'}:cli.error('Local rehearsal required')
sys.path.insert(0,str(args.repo/'tools/meguru-3d-qa/expedition'))
from continental_walk import STEP
ROUTE_STEP=STEP.replace("async ([x,z])", "async ([x,z,gap])").replace("if(d<10)","if(d<gap)")

STATE="""()=>{const r=__meguruRun,s=r.renderer.stats3d(),h=r.world.harbour,v=r.renderer.soundscape(),c=window.walkDemo3d;
const crab=c?.scene?.getObjectByName('island-fringe:fiddler-crabs');
const button=document.querySelector('#mgrTalk');
const action=button?.getClientRects().length && getComputedStyle(button).visibility !== 'hidden' ? button.textContent.trim() : null;
return {region:r.world.regionId,pos:[r.player.x,r.player.z],yaw:r.sim.camera.yaw,where:document.querySelector('.mgr-spot')?.textContent,
calls:s.calls,triangles:s.triangles,mode:s.mode,panorama:s.panorama,curAction:action,
env:v?.env?.time,weather:v?.env?.weather,frames:r.renderer.frames3d(),visibleCrabInstances:crab?.visible?crab.count:0,
normalBatches:c?.scene?.getObjectByName('coast:port-facades')?.geometry.attributes.normal.array.constructor.name,
glError:c?.renderer?.getContext().getError()??null};}"""
SILHOUETTE=r"""()=>{const {scene,renderer,camera,avatar}=walkDemo3d;
if(!avatar?.visible)throw Error('Player geometry is not visible');
const others=[],all=new Set();avatar.traverse(n=>all.add(n));
scene.traverse(n=>{if(n.isMesh&&!all.has(n))others.push([n,n.visible]);});
const gl=renderer.getContext(),sz=gl.drawingBufferWidth*gl.drawingBufferHeight*4,sm=renderer.shadowMap,auto=sm.autoUpdate,pending=sm.needsUpdate;
function frame(){const p=new Uint8Array(sz);renderer.render(scene,camera);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
const changed=(x,y)=>{let n=0;for(let i=0;i<sz;i+=4)if(x[i]!==y[i]||x[i+1]!==y[i+1]||x[i+2]!==y[i+2])n++;return n;};
try{sm.autoUpdate=false;sm.needsUpdate=false;
const withWorld=frame();avatar.visible=false;const noAvatar=frame();for(const [m]of others)m.visible=false;
const blank=frame();avatar.visible=true;const alone=frame();
return {visible:changed(withWorld,noAvatar),full:changed(blank,alone),yaw:__meguruRun.sim.camera.yaw,
pos:[__meguruRun.player.x,__meguruRun.player.z],size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
}finally{avatar.visible=true;for(const [m,v]of others)m.visible=v;sm.autoUpdate=auto;sm.needsUpdate=pending;renderer.render(scene,camera);}
}"""
result={'method':'One local gallery play link, one page, no direct player position writes after or before start. Long legs use unmodified collision simulation directional controls. Short landward and beach observations use trusted browser pad and view drags; both voyages use normal wall-clock travel with manual buttons. Coordinates are game units.',
        'stops':[],'legs':[],'voyages':[],'errors':[],'complete':False}
t0=time.monotonic()
save=lambda:args.out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')

with sync_playwright() as pw:
 browser=pw.webkit.launch(**({'executable_path':args.webkit} if args.webkit else {}))
 try:
  ctx=browser.new_context(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
  ctx.add_init_script("""window.walkControl={pad:0,orbit:0,buttons:0,allTrusted:true};document.addEventListener('pointerdown',e=>{const t=e.target;
  if(t.closest('.mg-pad-vector'))walkControl.pad++;else if(t.closest('.mgr-wrap')&&!t.closest('button'))walkControl.orbit++;else if(t.closest('button'))walkControl.buttons++;
  walkControl.allTrusted=walkControl.allTrusted&&e.isTrusted;},true);""")
  def track3d(route):
   response=route.fetch();source=response.text()
   marker='    if(frameProbe){' if '    if(frameProbe){' in source else '    renderer.render(scene, camera);'
   assert source.count(marker)==1
   route.fulfill(response=response,body=source.replace(marker,'    window.walkDemo3d={scene,renderer,camera,avatar:cp?.instanceOf(view.player)?.holder||built.actors.get(view.player)};\n'+marker),content_type='text/javascript')
  ctx.route('**/meguru-3d.mjs*',track3d)
  p=ctx.new_page();p.set_default_timeout(150000)
  p.goto(args.base.rstrip('/')+'/expedition/',wait_until='domcontentloaded')
  link=p.get_by_role('link',name='市場から陸側へ歩く',exact=True)
  result['galleryEntry']=link.get_attribute('href')
  if link.get_attribute('target')=='_blank':
   with ctx.expect_page() as new:link.click()
   p=new.value
  else:link.click()
  p.set_default_timeout(140000)
  p.on('pageerror',lambda e:result['errors'].append(str(e)[:180]))
  p.on('response',lambda r:result['errors'].append(str(r.status)+' '+urlsplit(r.url).path) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
  p.on('console',lambda m:result['errors'].append(m.text[:180]) if m.type=='error' else None)
  p.wait_for_function("window.walkDemo3d && __meguruRun?.world?.harbour?.artStudy && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'")
  p.evaluate('window.walkingWorld=__meguruRun.world')
  if args.frames:args.frames.mkdir(exist_ok=True,parents=True)
  def stop(name,pic=False):
   number=p.evaluate('()=>__meguruRun.renderer.frames3d()')
   p.wait_for_function('n=>__meguruRun.renderer.frames3d()>n+2',arg=number)
   state=p.evaluate(STATE);state.update(name=name,wallSeconds=round(time.monotonic()-t0,1))
   result['stops'].append(state);save();print(name,state['region'],[round(x) for x in state['pos']],state['visibleCrabInstances'],flush=True)
   if args.frames and pic:p.locator('.mgr-wrap').screenshot(path=str(args.frames/(name+'.jpg')),type='jpeg',quality=78,timeout=50000)
   assert state['mode']=='webgl' and state['glError']==0,state
   return state
  def move(name,point,gap=10,optional=False):
   point=list(point);leg={'name':name,'target':point,'segments':[]};result['legs'].append(leg)
   def sub(goal):
    q=p.evaluate(ROUTE_STEP,[*goal,gap])
    leg['segments'].append({k:v for k,v in q.items() if k!='track'})
    return q
   q=sub(point)
   for side,size in [(1,48),(-1,83),(1,120),(-1,170),(1,220)]:
    if q['arrived']:break
    x,z=q['stop'];dx=point[0]-x;dz=point[1]-z;length=math.hypot(dx,dz)
    sub([x+side*dz*size/length-dx*20/length,z-side*dx*size/length-dz*20/length])
    q=sub(point)
   save()
   if not q['arrived'] and not optional:raise RuntimeError('Collision stopped '+name+': '+str(q.get('stop')))
   return q['arrived']
  def pad_along_current_heading(name,distance):
   pad=p.locator('.mg-pad-vector');pad.scroll_into_view_if_needed()
   b=pad.bounding_box();x=b['x']+b['width']*.5;y=b['y']+b['height']*.5
   start=p.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y-min(36,b['height']*.4),steps=4)
   try:p.wait_for_function('v=>Math.hypot(__meguruRun.player.x-v[0],__meguruRun.player.z-v[1])>v[2]',arg=[*start,distance],timeout=13000)
   finally:p.mouse.up()
   end=p.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
   result.setdefault('trustedPad',[]).append({'name':name,'start':start,'end':end});save()
  def turn_delta(dx):
   image=p.locator('.mgr-wrap');image.scroll_into_view_if_needed()
   b=image.bounding_box();x=b['x']+.5*b['width'];y=b['y']+.5*b['height']
   p.mouse.move(x-dx/2,y);p.mouse.down();p.mouse.move(x+dx/2,y,steps=5);p.mouse.up()
  def face(x,z):
   s=p.evaluate(STATE);target=math.atan2(x-s['pos'][0],z-s['pos'][1])
   for _ in range(6):
    angle=p.evaluate('()=>__meguruRun.sim.camera.yaw')
    d=(target-angle+math.pi)%(2*math.pi)-math.pi
    if abs(d)<.04:break
    turn_delta(max(-160,min(160,d/.006)))
  def press(text):
   b=p.get_by_role('button',name=text,exact=True);b.wait_for(state='visible',timeout=140000);b.click(timeout=30000)
  def sail(to):
   before=p.evaluate(STATE);start=time.monotonic()
   press(('島' if to=='jungle' else '本土')+'行きのふねに のる')
   p.get_by_role('button',name='入港まで スキップ',exact=True).wait_for(state='visible',timeout=60000)
   p.locator('#mgrMap').click(timeout=30000)
   chart=p.locator('[aria-label="航海図"]')
   chart.wait_for(state='visible',timeout=50000)
   pin=chart.locator('circle');cx=float(pin.get_attribute('cx'))
   p.wait_for_function('x=>Math.abs(Number(document.querySelector(\'[aria-label="航海図"] circle\')?.getAttribute("cx"))-x)>1',arg=cx,timeout=45000)
   moved=float(pin.get_attribute('cx'))
   p.get_by_role('button',name='桟橋へ おりる',exact=True).wait_for(state='visible',timeout=140000)
   journey=round(time.monotonic()-start,2);atPort=chart.locator('output').inner_text()
   assert '100%' in atPort and (moved<cx if to=='jungle' else moved>cx),(atPort,cx,moved)
   press('桟橋へ おりる')
   p.wait_for_function('target=>__meguruRun.world.regionId===target&&__meguruRun.renderer.is3D',arg=to)
   q=p.evaluate('()=>{const r=__meguruRun;window.walkingWorld=r.world;const a=r.world.harbour.landing;return [[r.player.x,r.player.z],[a.x,a.z]]}')
   assert math.dist(*q)<1,q
   result['voyages'].append({'to':to,'departure':before['pos'],'landing':q[0],'expected':q[1],'skip':False,
     'boardingThroughDoorsSeconds':journey,'chartX':[cx,moved],'finalChart':atPort})
  def geographic(key):
   return p.evaluate("key=>{const q=__meguruRun.world.spots.find(p=>p.id===key);return [q.x,q.z]}",key)
  def market_door():
   return p.evaluate("()=>{const f=__meguruRun.world.harbour.facilities.find(f=>f.use==='fish');return [f.doorX,f.z-f.depth/2]}")
  start=stop('lane-entry',True)
  assert start['pos']==[900,5290] and abs(start['yaw']-math.radians(37))<.002 and start['normalBatches']=='Int16Array'
  door=market_door();dock=p.evaluate('()=>__meguruRun.world.harbour.dock');gate=p.evaluate('()=>__meguruRun.world.harbour.landing')
  pad_along_current_heading('market-lane',12)
  move('working-window',[1160,5540],28);face(1300,5780);stop('working-window',True)
  def silhouette(name):
   number=p.evaluate('()=>__meguruRun.renderer.frames3d()')
   p.wait_for_function('n=>__meguruRun.renderer.frames3d()>n+4',arg=number)
   row=p.evaluate(SILHOUETTE);row['name']=name
   result.setdefault('characterFraming',[]).append(row)
   if args.frames:p.locator('.mgr-wrap').screenshot(path=str(args.frames/(name+'.jpg')),type='jpeg',quality=78)
   save();print('silhouette',name,row['visible'],row['full'],flush=True)
  silhouette('net-at-original-bearing')
  turn_delta(46);silhouette('net-turned-16deg')
  turn_delta(50);silhouette('net-turned-33deg')
  # Walk along the frontage via the open lane, then look back at the work window.
  face(1100,5650);pad_along_current_heading('around-lane-trunk',24)
  face(1300,5780);silhouette('net-after-step')
  seenDoor=market_door();assert seenDoor==door
  for pt in [[900,5290],[868,5066],[900,5002],[868,4906],[955,4700],[908,3994],[876,3962],[dock['land']+12,dock['z']],[dock['ramp'],dock['z']],[gate['x'],gate['z']]]:
   move('market-to-ferry',pt)
  stop('outer-gangway',True);sail('jungle');stop('island-landing',True)
  for key in ['quay','islandBeach']:move(key,geographic(key))
  face(-570,725);p.wait_for_function("()=>{const m=walkDemo3d.scene.getObjectByName('island-fringe:fiddler-crabs');return m?.visible && m.count>0}",timeout=30000)
  stop('crab-shore',True)
  face(*geographic('entry'));pad_along_current_heading('island-shore',10)
  for key in ['entry','clearing']:move(key,geographic(key))
  if move('ruins-turn',[35,920],40,True) and move('ruins-trail',[0,1330],40,True) and move('ruins',geographic('ruins'),75,True):
   stop('island-ruins',True)
   move('ruins-return',[0,1260],40,True)
  for key in ['clearing','islandBeach','quay','islandPier']:move(key,geographic(key),30)
  onIsland=p.evaluate('()=>__meguruRun.world.harbour.landing')
  move('island-gangway',[onIsland['x'],onIsland['z']]);stop('island-gangway');sail('sea');stop('return-gangway')
  for pt in [[dock['ramp'],dock['z']],[dock['land']+12,dock['z']],[876,3962],[908,3994],[955,4700],[1030,4770],[door[0],door[1]-55],[door[0],door[1]+55]]:
   move('ferry-to-market-door',pt)
  doorStop=stop('returned-inside-market',True);assert '魚市場' in doorStop['where'] and market_door()==door,doorStop
  result['returnedDoor']=door;result['controlEvents']=p.evaluate('walkControl')
  result['wallSeconds']=round(time.monotonic()-t0,1)
  result['simulationDirectionalSteps']=sum(s['steps'] for leg in result['legs'] for s in leg['segments'])
  assert not result['errors'] and result['controlEvents']['allTrusted'] and result['controlEvents']['pad']>=2
  result['complete']=True;save()
 except Exception as e:
  result['interruption']=str(e)[:550];save();raise
 finally:browser.close()
