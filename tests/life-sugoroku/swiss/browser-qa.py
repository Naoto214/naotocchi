"""Validate both current stages against an exported private package. CAPTURE=1 refreshes the gallery."""
import json
import os
from html import escape
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[3] / 'docs/jungfrau-stage/qa'
base = os.environ.get('NAOKORO_PREVIEW_URL', 'http://127.0.0.1:3000').rstrip('/')
capture = os.environ.get('CAPTURE') == '1'

def open_scene(page, scene):
    page.goto(f'{base}/qa/?screen={scene}')
    frame = page.frame_locator('iframe[title="対戦盤面"]')
    frame.locator('#app').wait_for()
    inner = page.frames[1]
    if scene not in ('title','country'):
        inner.wait_for_function('window.lifeDebug?.getState()')
    return inner

def gallery(entries):
    cards = []
    for scene, title in entries:
        file = escape(scene) + '.webp'
        cards.append(f'<figure><a href="/qa/?screen={escape(scene)}"><img loading="lazy" src="/qa/gallery/{file}" alt="{escape(title)}"><figcaption>{escape(title)}を開く</figcaption></a></figure>')
    html = """<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>なおころ。試遊画面</title>
<style>body{margin:auto;max-width:76rem;padding:1rem;background:#fbf7ed;color:#243c34;font:1rem system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem}figure{margin:0;background:#fff;padding:.75rem;border-radius:1rem}a{color:#185441}img{display:block;width:100%;height:auto}figcaption{margin:.5rem 0}</style>
<h1>ユングフラウ試遊版</h1><p>幅390pxで撮影した実際のプレイ画面です。画像を選ぶとその場面から遊べます。</p><main>"""
    (out/'index.html').write_text(html + '\n'.join(cards) + '</main></html>\n')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    errors = []
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.goto(base+'/qa/')
    page.wait_for_selector('#screens a')
    assert page.locator('#place option').count()==48
    assert page.locator('#event option').count()>0
    scenes = page.locator('#screens a').evaluate_all('(links)=>Object.fromEntries(links.map(a=>[new URL(a.href).searchParams.get("screen"),a.textContent]))')
    shots = ['country','title','overview','jungfrau',*[k for k in scenes if k.startswith('place-')], 'japan',
             *[a+'-'+b for a in ['japan','jungfrau'] for b in ['start','gauge','time','time-gauge','branch']],
             'legend','shop','inventory','evolution']
    only = os.environ.get('SCENES','').split(',')
    for key in shots:
        if only!=[''] and key not in only:
            continue
        frame = open_scene(page,key)
        if key=='title':
            assert frame.locator('.region-map img').count()==1
        if key.endswith('-start'):
            assert frame.evaluate('lifeDebug.getState().players.every(p=>p.items.length===0)')
        if key.endswith('-time-gauge'):
            assert frame.evaluate('lifeDebug.getState().players[0].suppressUntil>lifeDebug.getState().round')
        if key.endswith('-time'):
            assert frame.evaluate('lifeDebug.getState().players[0].history.some(row=>row.source==="time")')
        if key.endswith(('-gauge','-time')):
            assert frame.locator('.natural-growth progress').count()>=1
        if key.endswith('-branch'):
            assert frame.locator('[data-path]').count()>=2
        if key.startswith('place-'):
            assert frame.evaluate('lifeDebug.getState().players[0].pos')==int(key.split('-')[1])
        if not capture:
            continue
        page.add_style_tag(content='header{display:none}iframe{height:100dvh}')
        if key=='title':
            target=frame.locator('#app')
        elif key=='country':
            target=frame.locator('.stage-list')
        elif key.endswith('-start') or key=='inventory':
            target=frame.locator('section.details')
        elif key.endswith('-gauge'):
            target=frame.locator('.player-card')
        elif key.endswith('-time') or key.endswith('-branch') or key=='shop':
            target=frame.locator('.actions')
        elif key=='legend':
            target=frame.locator('.legend-details')
        elif key=='evolution':
            target=frame.locator('[role=dialog]')
        else:
            target=frame.locator('#board-wrap')
        target.wait_for()
        height=int(target.bounding_box()['height'])+64
        if height>844:
            page.set_viewport_size({'width':390,'height':height})
        target.evaluate('async e=>{await document.fonts.ready;await Promise.all([...e.querySelectorAll("img")].map(i=>i.decode()));e.scrollIntoView({block:"center"})}')
        if key in ['jungfrau','overview'] or key.startswith('place-'):
            assert frame.locator('#board-scenery .full-roads').count()==1
            assert frame.locator('#board-scenery image').count()==0
            assert frame.locator('.travel-panorama').count()==0
        png=target.screenshot(animations='disabled')
        Image.open(BytesIO(png)).convert('RGB').save(out/(key+'.webp'),quality=85)
        page.set_viewport_size({'width':390,'height':844})
    if capture:
        gallery([(key,scenes[key]) for key in shots])
    if os.environ.get('CAPTURE_ONLY')=='1':
        assert not errors,errors
        print(f'Packaged play captures complete at {out}')
        browser.close()
        raise SystemExit
    for stage in ['japan','jungfrau']:
        frame=open_scene(page,stage+'-branch')
        for width in [320,375,390,430]:
            for w,h in [(width,844),(844,width)]:
                page.set_viewport_size({'width':w,'height':h})
                assert frame.evaluate('document.documentElement.scrollWidth<=innerWidth')
                frame.locator('#overview').tap()
                frame.locator('#follow').tap()
        to=int(frame.locator('[data-path]').first.get_attribute('data-path'))
        frame.locator('[data-path]').first.tap()
        frame.wait_for_function('(to)=>lifeDebug.getState().players[0].pos===to',arg=to)
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base+'/prototypes/life-sugoroku/?stage=meguru-japan&qa=1&trialQA=1')
    page.locator('.stage-list a[href*="stage=swiss"]').tap()
    page.locator('.region-map a').tap()
    page.locator('#new').tap()
    page.locator('#start').tap()
    assert page.evaluate("lifeDebug.getState().stageId==='jungfrau'&&lifeDebug.getState().players.every(p=>!p.items.length)")
    page.reload()
    page.locator('#resume').tap()
    assert page.evaluate("lifeDebug.getState().stageId==='jungfrau'")
    page.goto(base+'/prototypes/life-sugoroku/?stage=swiss&qa=1&trialQA=1')
    page.evaluate('''async()=>{const {createGame}=await import('./engine-v4.mjs');const {PLAYER_SPECIES}=await import('./canonical.mjs');
        const s=createGame({stageId:'swiss',seed:405,rounds:15,players:PLAYER_SPECIES.slice(0,2).map(character=>({character,human:true}))});
        s.players[0].items=['clock','charm'];lifeDebug.setState(s)}''')
    page.reload()
    page.locator('#resume').tap()
    assert page.evaluate("lifeDebug.getState().stageId==='swiss'&&lifeDebug.getState().players[0].items.join()==='charm'")
    page.goto(base+'/qa/')
    frame=page.frames[1]
    frame.wait_for_function('window.lifeDebug')
    for event_id in page.locator('#event option').evaluate_all('(options)=>options.map(o=>o.value)'):
        page.locator('#event').select_option(event_id)
        page.locator('#open').click()
        assert frame.locator('[data-choice]').count()==2
        frame.locator('[data-choice]').first.click()
    for tile_id in page.locator('#fork option').evaluate_all('(options)=>options.map(o=>o.value)'):
        for branch in (0,1):
            page.locator('#fork').select_option(tile_id)
            page.locator('#branch').click()
            choice=frame.locator('[data-path]').nth(branch)
            to=int(choice.get_attribute('data-path'))
            choice.click()
            frame.wait_for_function('(to)=>lifeDebug.getState().players[0].pos===to',arg=to)
    match=None
    if os.environ.get('FULL_MATCH')=='1':
        frame.evaluate('''async()=>{const E=await import('./engine-v4.mjs'),C=await import('./canonical.mjs');lifeDebug.setState(E.createGame({stageId:'jungfrau',seed:405,rounds:15,players:['dog','cat','penguin','frog'].map(id=>({character:C.PLAYER_SPECIES.find(c=>c.id===id),human:false,difficulty:'normal'}))}));
        setInterval(()=>{const fast=document.querySelector('#speed');if(fast?.textContent==='CPU 標準'&&!fast.disabled)fast.click();const skip=document.querySelector('#cpu-skip');if(skip&&!skip.disabled)skip.click()},180)}''')
        frame.wait_for_function("lifeDebug.getState()?.phase==='done'||document.querySelector('#official-error')?.textContent",timeout=360000)
        match=frame.evaluate("()=>{const s=lifeDebug.getState();return {stage:s.stageId,round:s.round,phase:s.phase,games:s.miniHistory.map(g=>g.gameId)}}")
        assert match['phase']=='done' and match['round']==15 and match['games']
    assert not errors, errors
    print(json.dumps({'screens':len(shots),'viewportCases':16,'pageErrors':errors,'captured':capture,'match':match}))
