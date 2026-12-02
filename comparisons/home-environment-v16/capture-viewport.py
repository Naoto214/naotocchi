"""Capture Pages and all-frame comparisons; screenshots stay in the private gallery checkout.
Example: python capture-viewport.py --site /workspace/v14-trial --out /workspace/v15-camera-site/dist/v16/screens
"""
import argparse
import asyncio
import json
import mimetypes
import os
import subprocess
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.async_api import async_playwright
from PIL import Image
from io import BytesIO

REGIONS='home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake'.split()
CASES={
    'prod-tall':('public',844,'direct'),
    'prod-short':('public',653,'direct'),
    'v15-native':('polished15',653,'direct'),
    'baseline-fit':('baseline-game',653,'auto'),
    'v15-fit':('polished15',653,'auto'),
    'v16-fit':('polished16',653,'auto'),
}
IDS={'baseline-game':'main','polished15':'v15','polished16':'v16'}

def fixtures(site):
    js=r"""
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dist=process.argv[1],read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const seed=read('baseline-game/index.html').match(/<script id="env-seed" type="application\/json">(.*?)<\/script>/s)[1];
const saves=[];
for(let i=0;i<13;i++){
 const ctx=vm.createContext({location:{hash:'#gA-4-'+i+'-0-0-1-6'},document:{getElementById:()=>({textContent:seed})}});
 vm.runInContext('globalThis.window=globalThis',ctx);
 vm.runInContext(read('character-world-master.v1.js'),ctx);vm.runInContext(read('env/final-fixture.js'),ctx);
 saves.push(JSON.parse(ctx.localStorage.getItem('naotocchi-save-v1')));
}
process.stdout.write(JSON.stringify(saves));
"""
    return json.loads(subprocess.check_output(['node','-e',js,str(site)]))

ART="""window.cameraArt={}; const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(img,...a){
 if(img instanceof HTMLImageElement && a.length===4 && img.src.includes('-day.webp') && a[2]>100 && Math.abs(a[3]/a[2]-1.5)<.03)
  cameraArt[img.src.split('/assets/').pop().split('/comparisons/').pop()]=a;
 return draw.call(this,img,...a);
};"""
READ="""region=>{
 const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*1000)/1000)};
 const path=Object.keys(cameraArt).find(k=>k.endsWith(region+'-day.webp'));
 const v=NaotocchiHomeViewport.residentPresentation();
 return {viewport:[innerWidth,innerHeight],visual:[visualViewport.width,visualViewport.height,visualViewport.scale],
  paint:cameraArt[path].map(x=>Math.round(x*1000)/1000),art:path,stage:rect('#castStage'),canvas:rect('.home-art-canvas'),
  hero:rect('#petSprite img.character-asset'),partner:rect('#partnerCompanion img.character-asset'),friend:rect('.companion-chip-small'),
  residentScale:v.bodyScale,stageScale:v.scale,zoom:NaotocchiHomeZoom.state().zoom};
}"""
async def capture(browser,site,out,case,region,saves):
    folder=out/case/region
    if (folder/'metrics.json').is_file():return
    folder.mkdir(parents=True,exist_ok=True)
    edition,height,mode=CASES[case];idx=REGIONS.index(region)
    ctx=await browser.new_context(viewport={'width':393,'height':height},screen={'width':393,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,ignore_https_errors=True)
    try:
        page=await ctx.new_page()
        await page.add_init_script(ART)
        if edition=='public':
            await page.add_init_script('const s='+json.dumps(saves[idx])+""";s.savedAt=s.lastSavedAt=s.lastTickAt=Date.now();
             localStorage.setItem('naotocchi-save-v1',JSON.stringify(s));localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
             window.NaotocchiDaypartsQA={region:s.regionId,season:'spring',time:'day',weather:'sunny'};
             let seed=214;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};""")
            url='https://naoto214.github.io/naotocchi/'
        else:
            async def serve(route):
                u=urlsplit(route.request.url)
                if u.hostname!='trial.invalid':return await route.abort()
                path=site/unquote(u.path).lstrip('/')
                if not path.is_file():return await route.fulfill(status=404)
                await route.fulfill(path=str(path),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
            await page.route('**/*',serve)
            q=f'edition={IDS[edition]}&region={region}&season=spring&time=day&weather=sunny&count=4&zoom=1&seed=214&fit={mode}'
            entry='play.html' if mode=='auto' else edition+'/index.html'
            flag='A' if edition=='baseline-game' else 'E'
            url=f'https://trial.invalid/{entry}?{q}#g{flag}-4-{idx}-0-0-1-6'
        res=await page.goto(url,wait_until='domcontentloaded',timeout=90000)
        assert res and res.status==200
        if mode=='auto':
            child=await page.wait_for_selector('iframe')
            frame=await child.content_frame()
            await frame.wait_for_load_state('domcontentloaded')
        else:frame=page.main_frame
        await frame.wait_for_function("r=>window.NaotocchiHomeZoom?.state().active && Object.keys(window.cameraArt||{}).some(k=>k.endsWith(r+'-day.webp'))",arg=region,timeout=90000)
        await frame.evaluate('document.fonts.ready')
        await page.wait_for_timeout(900)
        result={'host':[393,height],'frame':await page.evaluate('window.NaotocchiTrialFit||null'),'states':{}}
        for moment,z in [('initial',1),('zoom',10),('restored',1)]:
            if moment!='initial':await frame.evaluate('z=>NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,z)',z)
            await page.wait_for_timeout(100)
            metrics=await frame.evaluate(READ,region)
            assert metrics['zoom']==z,(region,moment,metrics['zoom'])
            result['states'][moment]=metrics
            photo=await page.screenshot(type='jpeg',quality=86,timeout=60000)
            with Image.open(BytesIO(photo)) as im:im.save(folder/(moment+'.webp'),'WEBP',quality=83,method=3)
        (folder/'metrics.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
        print(case,region,flush=True)
    finally:await ctx.close()

async def run(a):
    site=a.site.resolve()/'dist';saves=fixtures(site)
    async with async_playwright() as pw:
        opts={'executable_path':a.chromium,'args':['--no-sandbox']}
        proxy=urlsplit(os.environ.get('HTTPS_PROXY',''))
        if proxy.hostname:
            opts['proxy']={'server':f'{proxy.scheme}://{proxy.hostname}:{proxy.port}'}
            if proxy.username:opts['proxy'].update(username=proxy.username,password=proxy.password or '')
        browser=await pw.chromium.launch(**opts)
        try:
            for case in a.cases:
                for region in a.regions:
                    for attempt in range(2):
                        try:
                            await capture(browser,site,a.out,case,region,saves)
                            break
                        except Exception:
                            if attempt:raise
        finally:await browser.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--site',type=Path,required=True);ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--cases',nargs='+',choices=CASES,default=list(CASES))
    ap.add_argument('--regions',nargs='+',choices=REGIONS,default=REGIONS)
    ap.add_argument('--chromium',default='/usr/bin/chromium')
    asyncio.run(run(ap.parse_args()))
