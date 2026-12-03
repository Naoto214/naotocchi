"""Replay forest framing at the actual released Git revisions, using identical local saves.

Run inside the game repository. Git must be able to fetch promised historical blobs.
The opt-in wide view changes only the cover used for painting, never game files.
"""
import argparse
import asyncio
import hashlib
import importlib.util
import json
import mimetypes
import subprocess
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[2]
ART='comparisons/dayparts-20261103/v2/forest-day.webp'
REFS={'before':'384730f1f2b1ef287a2bc4d17df35b861de9f2ae','best':'d9f63bbd6',
      'pre-pinch':'24c64450d','pinch':'d49fe320a','current':'06e3f9bc0','wide':'06e3f9bc0'}
BEFORE='(fullBackdrop&&!contain&&portraitCrop)||backdropComposition(host,stage).cover'
AFTER='backdropComposition(host,stage).cover'


def git(*args):
    return subprocess.check_output(['git','-C',str(ROOT),*args])


@lru_cache(maxsize=None)
def tree(ref):
    rows=git('ls-tree','-r','-z',ref).decode().split('\0')
    return {row.split('\t',1)[1]:row.split('\t',1)[0].split()[-1] for row in rows if row}


@lru_cache(maxsize=12000)
def local_oid(path):
    if not path.is_file(): return None
    data=path.read_bytes()
    return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()


def household():
    spec=importlib.util.spec_from_file_location('paired',ROOT/'tools/home-environment-v15/paired_performance.py')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.household()


INIT="""
const save = SAVE;
save.infinite=true;save.infiniteForm={line:'dog',stageIndex:5};
save.savedAt=save.lastSavedAt=save.lastTickAt=Date.now();
localStorage.setItem('naotocchi-save-v1',JSON.stringify(save));
localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
window.NaotocchiDaypartsQA={region:'forest',season:'autumn',time:'day',weather:'sunny'};
let rng=214;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
let api;Object.defineProperty(window,'NaotocchiHomeDiorama',{configurable:true,get:()=>api,set(v){api=v;
 const create=v.createController;v.createController=(...args)=>{const c=create(...args);window.reviewController=c;
 const m=c.model, sync=m.sync; m.sync=function(...s){const ret=sync.apply(this,s);
 const actors=m.snapshot();
 if(actors.length && s[1]?.navigation && !window.firstFeet)
     window.firstFeet=actors.map(a=>[a.key,a.x,a.y]);
 return ret;};return c;};}});
window.artCalls={};window.artPath='';const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(image,...a){
 if(image instanceof HTMLImageElement && new URL(image.src).pathname.startsWith('/comparisons/dayparts-') && image.src.endsWith('/'+REGION+'-day.webp') && (a.length===4 || a.length===8))
   {artCalls[a.length] = Array.from(a); window.artPath=new URL(image.src).pathname.slice(1); }
 return draw.call(this,image,...a);
};
"""
MEASURE="""()=>{const rect=s=>{const el=document.querySelector(s);if(!el)return null;
const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
const c=reviewController.model.snapshot(),hero=document.querySelector('#petSprite img.character-asset');
return {artPath,paint:artCalls,stage:rect('#castStage'),canvas:rect('.home-art-canvas'),hero:rect('#petSprite img.character-asset'),
     heroAsset:hero?.getAttribute('src'),frame:rect('.screen-frame'),firstFeet:window.firstFeet,
     count:c.length,zoom:window.NaotocchiHomeZoom?.state()?.zoom??1,
     presentation:window.NaotocchiHomeViewport?.residentPresentation?.(),
     cameraAvailable:!!window.NaotocchiHomeZoom};}"""


async def capture(browser,args,edition,width,height,count,seed,region):
    ref=REFS[edition];oid=tree(ref)
    stem=f'{width}x{height}-{count}-{edition}' if region=='forest' else f'{region}-{width}x{height}-{count}-{edition}'
    if (args.out/(stem+'.json')).is_file(): return
    context=await browser.new_context(viewport=dict(width=width,height=height),device_scale_factor=1,
                                      is_mobile=True,has_touch=True)
    page=await context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def asset(route):
        u=urlsplit(route.request.url)
        rel=unquote(u.path).strip('/') or 'index.html'
        if u.hostname!='history.test' or rel not in oid: return await route.abort()
        path=ROOT/rel
        content_type=mimetypes.guess_type(rel)[0] or 'application/octet-stream'
        if local_oid(path)==oid[rel] and not (edition=='wide' and rel=='home-production-world.mjs'):
            return await route.fulfill(path=str(path),content_type=content_type)
        blob=args.out/'blobs'/oid[rel]
        if not blob.exists():blob.write_bytes(git('cat-file','blob',oid[rel]))
        if edition=='wide' and rel=='home-production-world.mjs':
            text=blob.read_text()
            assert text.count(BEFORE)==1
            return await route.fulfill(body=text.replace(BEFORE,AFTER),content_type=content_type)
        await route.fulfill(path=str(blob),content_type=content_type)
    try:
        await page.route('**/*',asset)
        save=dict(seed);save['regionId']=region;save['companions']=seed['companions'][:count-2]
        await page.add_init_script(INIT.replace('SAVE;',json.dumps(save)+';').replace("region:'forest'","region:"+json.dumps(region)).replace('REGION',json.dumps(region)))
        await page.goto('https://history.test/',wait_until='domcontentloaded',timeout=120000)
        await page.wait_for_function('n=>window.reviewController?.model.snapshot().length===n && window.artCalls[4] && document.body.dataset.homeTinyOverview==="true"',arg=count,timeout=120000)
        await page.evaluate('document.fonts.ready')
        await page.wait_for_timeout(1800)
        record=await page.evaluate(MEASURE)
        await page.screenshot(path=args.out/(stem+'.png'))
        # Keep layout unchanged. Transparent siblings uncover the background canvas.
        await page.evaluate("""()=>{let e=document.querySelector('.home-art-canvas');
        while(e.parentElement&&e.parentElement!==document.documentElement){for(const s of e.parentElement.children)
        if(s!==e)s.style.setProperty('opacity','0','important');e=e.parentElement;}}""")
        await page.screenshot(path=args.out/(stem+'-bg.png'))
        record.update(ref=git('rev-parse',ref).decode().strip(),artBlob=oid[record['artPath']],width=width,height=height,errors=errors)
        assert record['count']==count and record['zoom']==1 and not errors,record
        (args.out/(stem+'.json')).write_text(json.dumps(record,indent=2))
        print(stem,record['paint']['4'],record['hero'],len(record['firstFeet'] or []),flush=True)
    finally:
        await context.close()


async def main(args):
    args.out.mkdir(exist_ok=True,parents=True);(args.out/'blobs').mkdir(exist_ok=True)
    seed=household()
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(executable_path=args.chromium)
        for region in args.regions.split(','):
            for w,h,n in ([(393,695,28)] if args.single else [(393,695,28),(393,794,28),(393,695,4)]):
                for ed in args.editions.split(','):
                    await capture(browser,args,ed,w,h,n,seed,region)
        await browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('out',type=Path)
    parser.add_argument('--regions',default='forest');parser.add_argument('--single',action='store_true');parser.add_argument('--editions',default=','.join(REFS));parser.add_argument('--chromium',default='/usr/bin/chromium')
    asyncio.run(main(parser.parse_args()))
