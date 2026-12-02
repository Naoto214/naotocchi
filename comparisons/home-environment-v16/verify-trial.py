"""Exercise the actual version picker and game surface from a packaged trial checkout."""
import argparse
import asyncio
import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlsplit, parse_qs
from playwright.async_api import async_playwright

VERSIONS = [('v16','v16'), ('v15','v15'), ('v14','v14'), ('v13','v13'), ('claude','Claude'), ('main','本番枠')]
LABELS = ['自然演出 v16','保存版 v15','保存版 v14','承認済み v13','Claude の環境演出','本番比較枠']

async def ready(page, edition):
    frame = await (await page.wait_for_selector('iframe')).content_frame()
    await frame.wait_for_function("window.NaotocchiHomeZoom?.state().active && document.querySelector('.home-art-canvas') && document.fonts.status==='loaded'",timeout=60000)
    await frame.get_by_text(edition+'・比較',exact=True).wait_for()
    return frame

async def gesture(page, frame):
    # Send physical touch coordinates on the outer, scaled frame. Independently
    # observe where the real inner game receives trusted pointer events.
    cdp=await page.context.new_cdp_session(page)
    x,y=await frame.evaluate("""()=>{
      window.trialTrusted=[];document.addEventListener('pointerdown',e=>{if(e.isTrusted)trialTrusted.push([e.clientX,e.clientY]);},true);
      const valid=x=>{const t=document.elementFromPoint(x,390);return t&&document.querySelector('.screen-frame').contains(t)&&!t.closest('a,button,input,select,textarea')};
      for(let x=145;x<=250;x+=4)if(valid(x-8)&&valid(x+8))return [x,390];
      throw Error('No gesture target');
    }""")
    v=await page.evaluate('NaotocchiTrialFit')
    def pair(d):
        return [{'id':i+1,'x':v['left']+(x+sign*d)*v['scale'],'y':v['top']+y*v['scale'],'radiusX':4,'radiusY':4,'force':1} for i,sign in enumerate((-1,1))]
    async def touch(t,points):await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':points})
    await touch('touchStart',pair(8))
    await touch('touchMove',pair(85))
    await touch('touchEnd',[])
    await frame.wait_for_function('NaotocchiHomeZoom.state().zoom===10',timeout=10000)
    await touch('touchStart',pair(8))
    await touch('touchEnd',[])
    await frame.wait_for_function('NaotocchiHomeZoom.state().zoom===1',timeout=10000)
    events=await frame.evaluate('trialTrusted')
    assert all(abs(received[0]-want)<=2 and abs(received[1]-y)<=2 for received,want in zip(events[:2],[x-8,x+8])),events
    print('trusted pinch 1→10→two-touch 1',events,flush=True)

async def run(a):
    dist=a.site.resolve()/'dist';missing=set();errors=[]
    async with async_playwright() as pw:
        browser=await (pw.webkit.launch() if a.engine=='webkit' else pw.chromium.launch(executable_path=a.chromium,args=['--no-sandbox']))
        page=await browser.new_page(viewport={'width':393,'height':653},screen={'width':393,'height':844},is_mobile=True,has_touch=True)
        async def serve(route):
            u=urlsplit(route.request.url)
            if u.hostname!='trial.invalid':return await route.abort()
            path=dist/unquote(u.path).lstrip('/')
            if path.is_dir():path=path/'index.html'
            if not path.is_file():
                missing.add(str(path.relative_to(dist)));return await route.fulfill(status=404)
            await route.fulfill(path=str(path),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
        await page.route('**/*',serve)
        page.on('pageerror',lambda err:errors.append(str(err)))
        await page.goto('https://trial.invalid/?seed=214')
        await page.select_option('[name="region"]','sea')
        await page.select_option('[name="season"]','autumn')
        await page.select_option('[name="weather"]','rain')
        await page.select_option('[name="wind"]','1')
        await page.select_option('#fit','measured')
        await page.fill('#refw','390');await page.fill('#refh','780');await page.locator('#refh').press('Tab')
        await page.locator('#featured').tap()
        for index,(identifier,label) in enumerate(VERSIONS):
            await page.wait_for_url('**/play.html?**edition='+identifier+'**')
            frame=await ready(page,label)
            scene=await frame.evaluate("({region:NaotocchiEnvCompare.region,count:NaotocchiEnvCompare.count,weather:NaotocchiEnvCompare.weather,season:NaotocchiEnvCompare.season,wind:NaotocchiClimate.wind,seed:NaotocchiEnvironmentSeed})")
            assert scene==dict(region='sea',count=4,weather='rain',season='autumn',wind=1,seed=214),scene
            assert await frame.evaluate('[innerWidth,innerHeight]')==[390,780]
            await frame.get_by_text(label+'・比較',exact=True).tap()
            if index<len(VERSIONS)-1:
                await frame.get_by_role('link',name=LABELS[index+1],exact=True).tap()
            print(a.engine,identifier,scene,flush=True)
        await frame.get_by_role('link',name='この画面寸法で直接試す').tap()
        await page.wait_for_url('**/baseline-game/index.html?**fit=direct**')
        assert await page.evaluate('self===top && innerHeight===653')
        await page.get_by_text('本番枠・比較',exact=True).tap()
        await page.get_by_role('link',name='縦長の基準で試す').tap()
        await page.wait_for_url('**/play.html?**fit=auto**')
        frame=await ready(page,'本番枠')
        await frame.get_by_text('本番枠・比較',exact=True).tap()
        await frame.get_by_role('link',name='自然演出 v16',exact=True).tap()
        frame=await ready(page,'v16')
        await frame.evaluate('window.rotationMarker=214')
        v=await page.evaluate('NaotocchiTrialFit')
        assert (v['width'],v['height'])==(393,844)
        if a.engine=='chromium':await gesture(page,frame)
        for w,h in [(844,393),(393,852),(393,653)]:
            await page.set_viewport_size({'width':w,'height':h})
            await page.wait_for_function("x=>NaotocchiTrialFit.outerWidth===x",arg=w)
            await frame.wait_for_function('p=>innerWidth===p[0] && innerHeight===p[1]',arg=[w,max(h,844) if w==393 else h])
            assert await frame.evaluate('window.rotationMarker===214')
        assert not errors and not missing,(errors,sorted(missing))
        await browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--site',type=Path,required=True)
    p.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
    p.add_argument('--chromium',default='/usr/bin/chromium')
    asyncio.run(run(p.parse_args()))
