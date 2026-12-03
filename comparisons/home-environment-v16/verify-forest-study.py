"""Compare the owner-private forest framing study to the direct v16 game."""

import argparse
import asyncio
import hashlib
import json
import functools
import http.server
import threading
import subprocess
from pathlib import Path

from playwright.async_api import async_playwright

OLD = "384730f1f2b1ef287a2bc4d17df35b861de9f2ae"
ART = "assets/home-seasons/summer/forest-day.webp"
QUERY = "?fit=direct&region=forest&season=summer&time=day&weather=sunny&zoom=1&count=28&seed=214#gE-28-1-1-0-1-6"
INIT = """
let engine;
Object.defineProperty(window,'NaotocchiHomeDioramaModel',{
 get:()=>engine,set:api=>{
  engine=api;
  const create=api.createModel;
  api.createModel=(...args)=>{
   const m=create(...args),sync=m.sync,move=m.move;
   window.qaModel=m;window.dragResults=[];
   m.move=function(key,p,source,opts){const ok=move.call(this,key,p,source,opts);
    if(source==='drag') dragResults.push({key,ok,x:p.x,y:p.y});return ok};
   m.sync=function(list,scene){
    const ret=sync.call(this,list,scene);
    if(!window.seats && list.length===28 && scene.navigation) {
      window.seats=m.snapshot().map(a=>[a.key,a.x,a.y,a.w,a.h,...Object.values(a.extent)]);
    }
    return ret;
   };
   return m;
  };
 }});
const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(image,...rect){
 if(image instanceof HTMLImageElement && image.src.endsWith('/assets/home-seasons/summer/forest-day.webp') &&
    rect.length===4 && rect[2]>150 && Math.abs(rect[3]/rect[2]-1.5)<.01) {
   window.art={path:new URL(image.src).pathname.slice(1),rect,buffer:[this.canvas.width,this.canvas.height]};
 }
 return draw.call(this,image,...rect)
};
"""
METRICS = """()=>{const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
 const cast=[...document.querySelectorAll('[data-diorama-actor]')].filter(e=>e.hasAttribute('aria-pressed'));
 const ordered=cast.map(e=>e.dataset.dioramaActor);
 const floor=art.rect[1]+art.rect[3]*.56;
 const s=rect(castStage),v=NaotocchiHomeViewport.residentPresentation();
 // The manifest uses 56% of the image height as the forest ground reference.
 // The count describes vertical overlap, not polygon containment.
 const feetAboveReference=seats.filter(a=>s[1]+a[2]*v.scaleY<floor).length;
 return {art,floor,feetAboveReference,view:[innerWidth,innerHeight],selection:qaModel.selected(),count:qaModel.snapshot().length,
  scene:NaotocchiDaypartsQA,canvas:rect(document.querySelector('.home-art-canvas')),
  stage:rect(castStage),ordered,scale:NaotocchiHomeViewport.residentPresentation().bodyScale,
  zoom:NaotocchiHomeZoom.state().zoom};
}"""
TARGET = """()=>{for(const e of document.querySelectorAll('[data-diorama-actor][aria-pressed]')) {
 const img=e.querySelector('img.character-asset')||e;
 const r=img.getBoundingClientRect();
 for(const factor of [.62,.48,.75]) {
  const x=r.left+r.width/2,y=r.top+r.height*factor,n=document.elementFromPoint(x,y);
  if(n && castStage.contains(n) && !n.closest('button,a,input,select,textarea') &&
      n.closest('[data-diorama-actor]')===e) return [x,y,e.dataset.dioramaActor];
 }
} throw Error('No exposed actor');}"""


async def run(browser, edition, origin, engine):
    c = await browser.new_context(viewport={"width":393,"height":695}, is_mobile=True,
                                  has_touch=True, device_scale_factor=1)
    page = await c.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    async def serve(route):
        await page.wait_for_function("""document.body?.dataset.homeTinyOverview==='true' &&
            document.getElementById('castStage')?.__homeResidentEnvelope?.count===28 && window.NaotocchiHomeViewport?.residentPresentation()""",timeout=60000)
        await route.continue_()
    await page.route("**/polished16/home-production-world*.mjs*",serve)
    await page.add_init_script(INIT)
    try:
        print(engine,edition,flush=True)
        await page.goto(origin+"/polished16/"+edition+".html"+QUERY,wait_until="domcontentloaded",timeout=90000)
        await page.wait_for_function("""window.seats?.length===28 && window.art?.buffer[1]===695 &&
            window.NaotocchiHomeZoom?.state().active && document.body.dataset.homeTinyOverview==='true'""",timeout=80000)
        await page.evaluate("document.fonts.ready")
        initial = await page.evaluate(METRICS)
        assert initial["art"]["path"]==ART and initial["count"]==28 and initial["zoom"]==1 and len(initial["ordered"])==28, initial
        assert initial["scene"]=={"region":"forest","time":"day","season":"summer","weather":"sunny"}, initial
        seats = await page.evaluate("seats")
        await page.wait_for_timeout(420)
        x,y,key = await page.evaluate(TARGET)
        await page.touchscreen.tap(x,y)
        selected = await page.evaluate("qaModel.selected()")
        # Retry another live moment if the moving sprite crossed the sampling point.
        for _ in range(4):
            if selected: break
            x,y,key = await page.evaluate(TARGET)
            await page.touchscreen.tap(x,y)
            await page.wait_for_timeout(80)
            selected = await page.evaluate("qaModel.selected()")
        assert selected==key, (key,selected,initial)
        x,y,key = await page.evaluate(TARGET)
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x+(38 if x<200 else -38),y+6,steps=4)
        await page.mouse.up()
        drags=await page.evaluate("dragResults")
        assert drags and drags[-1]["ok"] and drags[-1]["key"]==key, drags
        zooms=[1]
        for zoom in [10,1]:
            await page.evaluate("z=>NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,z)",zoom)
            await page.wait_for_function("z=>NaotocchiHomeZoom.state().zoom===z",arg=zoom)
            zooms.append(await page.evaluate("NaotocchiHomeZoom.state().zoom"))
        restored=await page.evaluate(METRICS)
        for field in ["art","view","count","canvas","stage","ordered","scale","zoom"]:
            assert initial[field]==restored[field], (field,initial[field],restored[field])
        assert not errors, errors
        return {"initial":initial,"seats":seats,"tap":selected,"drag":drags[-1],"zoom":zooms}
    finally:
        await c.close()


async def main(args):
    old=subprocess.check_output(["git","show",OLD+":comparisons/dayparts-20261103/v2/forest-day.webp"])
    assert old==(args.dist/ART).read_bytes()
    evidence={"oldMain":OLD,"artSha256":hashlib.sha256(old).hexdigest(),"engines":{}}
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*args): pass
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size=128
    server=Server(("127.0.0.1",0),functools.partial(QuietHandler,directory=args.dist))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}"
    async with async_playwright() as pw:
        for engine in args.engines:
            browser=await getattr(pw,engine).launch(**({"executable_path":args.chromium} if engine=="chromium" else {}))
            try:
                a=await run(browser,"index",origin,engine)
                b=await run(browser,"forest-study",origin,engine)
            finally:
                await browser.close()
            assert a["seats"]==b["seats"]
            for field in ["view","count","canvas","stage","ordered","scale","zoom"]:
                assert a["initial"][field]==b["initial"][field], field
            r1,r2=[variant["initial"]["art"]["rect"] for variant in [a,b]]
            assert r1!=r2 and r1[2]>r2[2],(r1,r2)
            assert b["initial"]["feetAboveReference"]>a["initial"]["feetAboveReference"]
            print(engine,"normal",r1,"study",r2,"28 seats & extents exact",flush=True)
            for item in [a,b]:
                item["seatsSha256"]=hashlib.sha256(json.dumps(item.pop("seats")).encode()).hexdigest()
            evidence["engines"][engine]={"normal":a,"study":b}
            if args.output: args.output.write_text(json.dumps(evidence,indent=2)+"\n")


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("dist",type=Path)
    cli.add_argument("--engines",nargs="+",default=["chromium","webkit"])
    cli.add_argument("--chromium",default="/usr/bin/chromium")
    cli.add_argument("--output",type=Path)
    asyncio.run(main(cli.parse_args()))
