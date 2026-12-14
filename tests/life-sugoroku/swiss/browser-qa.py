from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import os
out=Path(__file__).resolve().parents[3]/'docs/swiss-stage'
base=os.environ.get('NAOKORO_PREVIEW_URL','http://127.0.0.1:3000').rstrip('/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 p=browser.new_page(viewport={'width':430,'height':932},has_touch=True);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'/qa.html');f=p.frames[1];f.wait_for_function('window.lifeDebug')
 for i in range(46):
  p.locator('#event').select_option(index=i);p.locator('#open').click();assert f.locator('[data-choice]').count()==2;f.locator('[data-choice]').first.click()
 for i in [2,7,21,26,35,41]:
  for k in [0,1]:
   p.locator('#place').select_option(str(i));p.locator('#branch').click();btn=f.locator('[data-path]').nth(k);to=int(btn.get_attribute('data-path'));btn.click();f.wait_for_function('(to)=>lifeDebug.getState().players[0].pos===to',arg=to)
 for i in [0,4,8,18,24,29,38,42]:
  p.locator('#place').select_option(str(i));p.locator('#visit').click();f.locator('#board-wrap').screenshot(path=out/f'region-{i}.png')
 f.evaluate("""async()=>{const E=await import('./engine-v4.mjs'),C=await import('./canonical.mjs');lifeDebug.setState(E.createGame({stageId:'swiss',seed:405,rounds:15,players:['dog','cat','penguin','frog'].map(id=>({character:C.PLAYER_SPECIES.find(c=>c.id===id),human:false,difficulty:'normal'}))}));window.fast=setInterval(()=>{const speed=document.querySelector('#speed');if(speed?.textContent==='CPU 標準'&&!speed.disabled)speed.click();const skip=document.querySelector('#cpu-skip');if(skip&&!skip.disabled)skip.click()},180)}""")
 f.wait_for_function("lifeDebug.getState()?.phase==='done'||document.querySelector('#official-error')?.textContent",timeout=360000)
 result=f.evaluate("""()=>{const s=lifeDebug.getState();return {stage:s.stageId,phase:s.phase,round:s.round,games:s.miniHistory.map(g=>g.gameId),error:document.querySelector('#official-error')?.textContent}}""");result['errors']=errors;print(result);assert result['phase']=='done' and result['games'] and not errors
 (out/'browser-match.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
