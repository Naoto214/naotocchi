import os, io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root=os.environ.get('BOARD_URL','http://127.0.0.1:4137')
output=Path(__file__).resolve().parents[3]/'docs/jungfrau-stage/full-board'
output.mkdir(exist_ok=True)
with sync_playwright() as pw:
 for name,path in [('chromium','/usr/bin/chromium'),('webkit','/tmp/ch-webkit')]:
  browser=getattr(pw,name).launch(executable_path=os.environ.get(name.upper()+'_PATH',path),args=['--no-sandbox'] if name=='chromium' else [])
  page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(root+'/prototypes/life-sugoroku/')
  page.locator('.stage-list a[href*="swiss"]').tap()
  page.locator('.region-pin').tap()
  page.locator('#new').tap();page.locator('#start').tap()
  board=page.locator('#board-wrap');board.wait_for()
  assert page.locator('#board-svg [data-node]').count()==48
  assert page.locator('#board-scenery .full-roads').count()==1
  assert not page.locator('#board-scenery image').count()
  print(name,'normal game',page.locator('.map-location').inner_text(),flush=True)
  page.goto(root+'/qa/?screen=place-18')
  page.frame_locator('iframe').first.locator('#board-wrap').wait_for(timeout=30000)
  # Always identify the game frame after its navigation.
  frame=next(f for f in page.frames if 'trialQA' in f.url)
  grab=frame.locator('#board-wrap')
  frame.locator('#follow').click()
  seed=frame.evaluate('window.lifeDebug.getState()')
  def locate(pos):
   frame.evaluate('([s,pos])=>{s.players[0].pos=pos;s.players[0].walkPath=[pos];lifeDebug.setState(s)}',[seed,pos])
   frame.locator('#follow').click()
  for pos in range(48):
   locate(pos)
   assert frame.locator('#tile-'+str(pos)).count()==1
  for key,pos in [('overview',0),('lake',47),('valley',18),('village',13),('ridge',22),('glacier',30),('grindelwald',34),('first',38)]:
   locate(pos)
   if key=='overview':frame.locator('#overview').click()
   if name=='chromium' and os.environ.get('CAPTURE')=='1':
    frame.evaluate('document.fonts.ready');img=Image.open(io.BytesIO(grab.screenshot())).convert('RGB')
    img.save(output/(key+'.webp'),quality=91)
  # Branch journeys start through the normal branch buttons and settle on their actual targets.
  for orig in (4,10,21,22,29,38):
   exits=frame.evaluate("id=>lifeDebug.board[id].next",orig)
   for dest in exits:
    frame.evaluate("([s,pos])=>{s.players[0].pos=pos;s.players[0].walkPath=[pos];s.phase='branch';s.pending={staged:true,remaining:1,dice:[1],path:[pos]};lifeDebug.setState(s)}",[seed,orig])
    frame.locator('[data-path="'+str(dest)+'"]').tap()
    frame.wait_for_function('dest=>lifeDebug.getState().players[0].pos===dest',arg=dest,timeout=12000)
  for w in [320,375,390,430]:
   for size in [(w,844),(844,w)]:
    page.set_viewport_size({'width':size[0],'height':size[1]})
    locate(18);frame.locator('#overview').tap();frame.locator('#follow').tap()
    assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth')
  # A branch save written before changing view restores the same location and
  # presents exactly the two retained destinations on the new scene.
  frame.evaluate("s=>{s.players[0].pos=29;s.players[0].walkPath=[29];s.phase='branch';s.pending={staged:true,remaining:1,dice:[1],path:[29]};lifeDebug.setState(s)}",seed)
  frame.goto(frame.url)
  frame.locator('#resume').click()
  assert frame.evaluate('lifeDebug.getState().phase')=='branch'
  assert frame.locator('[data-path]').count()==2
  assert frame.locator('#board-scenery .full-roads').count()==1
  assert not errors,errors
  print(name,'48 locations, 12 branch destinations, 8 viewports passed',flush=True)
  browser.close()
