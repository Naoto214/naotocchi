"""Capture live Pages and owner-Site source. Requires Python Playwright, Pillow, Chromium and Node.
Usage: python capture-camera.py /path/to/private-site-checkout [--chromium /usr/bin/chromium]
Private screenshots go to the Site checkout. Only measurements are copied into the game PR.
"""
import argparse
import asyncio
import io
import json
import mimetypes
import os
import subprocess
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image
from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
LIVE = 'https://naoto214.github.io/naotocchi/'
REGIONS = 'home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake'.split()
EDITIONS = ['public','baseline-game','claude-game','candidate','polished','polished15']
parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
parser.add_argument('--chromium', default='/usr/bin/chromium')
parser.add_argument('--background-only', type=Path, metavar='OUTPUT',
                    help='Capture the background canvas at 10× with residents and HUD hidden, at 393×695')
args = parser.parse_args()
dist = args.site.resolve() / 'dist'
capture = dist / 'camera'
capture.mkdir(exist_ok=True)
# Run the original private-fixture generator with each hash to obtain the matching
# ephemeral save. All trial state is confined to disposable browser contexts.
fixture_js = r"""
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const [dist,count]=process.argv.slice(1), read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const seed=read('baseline-game/index.html').match(/<script id="env-seed" type="application\/json">(.*?)<\/script>/s)[1];
const saves=[];
for(let i=0;i<Number(count);i++){
 const ctx=vm.createContext({location:{hash:'#gA-4-'+i+'-0-0-1-6'},document:{getElementById:()=>({textContent:seed})}});
 vm.runInContext('globalThis.window=globalThis',ctx);
 vm.runInContext(read('character-world-master.v1.js'),ctx);
 vm.runInContext(read('env/final-fixture.js'),ctx);
 saves.push(JSON.parse(ctx.localStorage.getItem('naotocchi-save-v1')));
}
process.stdout.write(JSON.stringify(saves));
"""
saves = json.loads(subprocess.check_output(['node','-e',fixture_js,str(dist),str(len(REGIONS))]))

DRAW = """window.cameraArt={};const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
 if(img instanceof HTMLImageElement && img.src.includes('-day.webp') && args.length===4 &&
    args[2]>100 && Math.abs(args[3]/args[2]-1.5)<.03) {
   const key=img.src.split('/assets/').pop().split('/comparisons/').pop();
   cameraArt[key]=args.map(x=>Math.round(x*100)/100);
 }
 return draw.call(this,img,...args);
};"""
MEASURE = """region=>{
 const rect=q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};
 const key=Object.keys(cameraArt).find(k=>k.endsWith(region+'-day.webp'));
 return {art:key,paint:cameraArt[key],artWidth:cameraArt[key][2],scale:NaotocchiHomeViewport.residentPresentation().scale,bodyScale:NaotocchiHomeViewport.residentPresentation().bodyScale,
 frame:rect('.screen-frame'),stage:rect('#castStage'),canvas:rect('.home-art-canvas'),zoom:NaotocchiHomeZoom.state().zoom,
 hero:rect('#petSprite img.character-asset'),partner:rect('#partnerCompanion img.character-asset'),friend:rect('.companion-chip-small')};
}"""

async def local_asset(route):
    url = urlsplit(route.request.url)
    if url.hostname != 'trial.invalid':
        await route.abort()
        return
    file = dist / unquote(url.path).lstrip('/')
    await route.fulfill(path=str(file), content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')

async def snapshot(browser, width, height, edition, i):
    region = REGIONS[i]
    ctx = await browser.new_context(viewport={'width':width,'height':height}, is_mobile=True, has_touch=True, device_scale_factor=1,ignore_https_errors=True)
    try:
        page = await ctx.new_page()
        await page.add_init_script(DRAW)
        if edition == 'public':
            # Only browser-local state and the observation hook are installed. All HTTP
            # requests, including the HTML and artwork, go to the deployed origin.
            await page.add_init_script('const s='+json.dumps(saves[i])+""";s.savedAt=s.lastSavedAt=s.lastTickAt=Date.now();
              localStorage.setItem('naotocchi-save-v1',JSON.stringify(s));localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
              window.NaotocchiDaypartsQA={region:s.regionId,season:'spring',time:'day',weather:'sunny'};
              let seed=214;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};""")
            url = LIVE
        else:
            await page.route('**/*',local_asset)
            mode = 'A' if edition=='baseline-game' else 'E'
            url = f'https://trial.invalid/{edition}/index.html?region={region}&season=spring&time=day&weather=sunny&count=4&zoom=1&seed=214#g{mode}-4-{i}-0-0-1-6'
        response = await page.goto(url,wait_until='domcontentloaded',timeout=100000)
        if not response or response.status != 200:
            raise RuntimeError(f'Unable to fetch {url}')
        await page.wait_for_function("region=>NaotocchiHomeZoom.state().active && Object.keys(cameraArt).some(k=>k.endsWith(region+'-day.webp'))",arg=region,timeout=90000)
        await page.evaluate('document.fonts.ready')
        await page.wait_for_timeout(800)
        if args.background_only:
            await page.evaluate('NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,10)')
            await page.wait_for_function('NaotocchiHomeZoom.state().zoom === 10')
            await page.add_style_tag(content='body * {visibility:hidden !important} .home-art-canvas {visibility:visible !important}')
            await page.wait_for_timeout(200)
            folder = args.background_only / edition
            folder.mkdir(parents=True,exist_ok=True)
            await page.screenshot(path=str(folder / (region+'.png')))
            return
        key = f'{width}x{height}/{edition}/{region}'
        output = capture / key
        output.mkdir(parents=True,exist_ok=True)
        records = {}
        for moment,zoom in [('initial',1),('zoom',10),('restored',1)]:
            if moment!='initial':
                await page.evaluate('z=>NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,z)',zoom)
            await page.wait_for_timeout(80)
            records[moment] = await page.evaluate(MEASURE,region)
            assert records[moment]['zoom'] == zoom
            photo = await page.screenshot(type='jpeg',quality=82,timeout=60000)
            with Image.open(io.BytesIO(photo)) as image:
                image.save(output / (moment+'.webp'),'WEBP',quality=79,method=3)
        return key, records
    finally:
        await ctx.close()

async def run():
    proxy = urlsplit(os.environ.get('HTTPS_PROXY',''))
    launch = {'executable_path':args.chromium}
    if proxy.hostname:
        launch['proxy'] = {'server':f'{proxy.scheme}://{proxy.hostname}:{proxy.port}'}
        if proxy.username:
            launch['proxy'].update(username=proxy.username,password=proxy.password or '')
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(**launch)
        if args.background_only:
            for i, region in enumerate(REGIONS):
                for edition in ('public','baseline-game'):
                    await snapshot(browser,393,695,edition,i)
                print(region,flush=True)
            await browser.close()
            return
        results = {}
        for width,height in [(393,695),(390,844)]:
            for edition in EDITIONS:
                for i in range(len(REGIONS)):
                    key,rows = await snapshot(browser,width,height,edition,i)
                    results[key] = rows
                    print(key,flush=True)
        await browser.close()
    payload = json.dumps(results,ensure_ascii=False,separators=(',',':'))+'\n'
    (capture / 'measurements.json').write_text(payload)
    (HERE / 'camera/measurements.json').write_text(payload)

if __name__=='__main__':
    asyncio.run(run())
