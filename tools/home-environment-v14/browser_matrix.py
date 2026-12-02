"""Exercise production seasonal artwork selection and Canvas composition in Playwright.

Usage: python tools/home-environment-v14/browser_matrix.py PACKAGE_DIR chromium OUTPUT_DIR
Set CHROMIUM_EXECUTABLE to use a system browser instead of Playwright's binary.
"""

import argparse
import asyncio
import functools
import http.server
import json
import os
import pathlib
import threading
from playwright.async_api import async_playwright

ap = argparse.ArgumentParser()
ap.add_argument("root")
ap.add_argument("browser", choices=["chromium", "webkit"])
ap.add_argument("out")
ap.add_argument(
    "--steady",
    action="store_true",
    help="Model a steady 33 ms cadence to exercise all effects",
)
a = ap.parse_args()
root = pathlib.Path(a.root)
out = pathlib.Path(a.out)
out.mkdir(exist_ok=True, parents=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Quiet, directory=str(root))
)
threading.Thread(target=server.serve_forever, daemon=True).start()


async def run():
    async with async_playwright() as pw:
        browser = await getattr(pw, a.browser).launch(
            **(
                {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]}
                if a.browser == "chromium" and "CHROMIUM_EXECUTABLE" in os.environ
                else {}
            )
        )
        errors = []
        failed = []
        rows = []
        regions = "home forest countryside river_lake mountain city jungle snow desert sea deepsea memory_lake star_stop".split()
        for i, region in enumerate(regions):
            w = [320, 375, 390, 430][i % 4]
            p = await browser.new_page(viewport=dict(width=w, height=780))
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.on(
                "response",
                lambda r: failed.append([r.status, r.url]) if r.status >= 400 else None,
            )
            await p.route(
                "**/matrix-run",
                lambda route: route.fulfill(
                    content_type="text/html",
                    body='<body style="margin:0" data-home-viewport-version="12" data-home-display-version="18" data-home-tiny-overview="true"><div id="scene" style="width:100vw;height:100vh;position:relative"><div id="castStage" style="position:absolute;top:40%;height:45%;width:100%"></div></div></body>',
                ),
            )
            await p.goto(f"http://127.0.0.1:{server.server_port}/matrix-run")
            await p.evaluate(
                """async ({region,steady}) => {
    const {createHomeWorld}=await import('./home-production-world.mjs');
    const trace=new Set();const orig=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...rest){if(img instanceof HTMLImageElement)trace.add(img.src);return orig.call(this,img,...rest)};
    let clock=0;
    const host=steady?{crypto,Image,devicePixelRatio:1,performance:{now:()=>clock+=33}}:window;
    window.seenArt=trace;window.air=null;window.world=createHomeWorld({container:scene,document,window:host,onClimate:v=>window.air=v});
    window.currentQuality=()=>host.NaotocchiEnvironmentStats?.level??1;
    if(steady){
      world.setEnvironment({region,season:'spring',time:'morning',weather:'sunny'});
      for(let i=0;i<340;i++)world.draw(.033,{tier:0});
      if(currentQuality()!==0)throw Error('quality warmup failed');
    }
   }""",
                {"region": region, "steady": a.steady},
            )
            for season in ["spring", "summer", "autumn", "winter"]:
                for tod in ["morning", "day", "evening", "night"]:
                    row = await p.evaluate(
                        """async ({region,season,time})=>{
      const path='/assets/home-seasons/'+season+'/'+region+'-'+time+'.webp',env={region,season,time,weather:'sunny'};
      world.setEnvironment(env);const flags={tier:0,reducedMotion:false};
      const limit=performance.now()+12000;
      while(!Array.from(seenArt).some(s=>s.endsWith(path))){world.draw(.3,flags);if(performance.now()>limit)throw Error('image never drawn '+path);await new Promise(r=>setTimeout(r,12));}
      const counts={};
      for(const weather of ['sunny','cloudy','rain','snow']){world.setEnvironment({...env,weather});for(let j=0;j<4;j++)world.draw(.7,flags);
      const c=document.querySelector('.home-art-canvas'),ctx=c.getContext('2d'),pixel=ctx.getImageData(Math.floor(c.width*.53),Math.floor(c.height*.4),1,1).data;
      if(pixel[3]!==255||world.stats().error)throw Error(JSON.stringify([env,pixel,world.stats()]));
      counts[weather]={layers:air.layers,quality:currentQuality()};}
      return {path,counts};
     }""",
                        {"region": region, "season": season, "time": tod},
                    )
                    rows.append(row)
                    if season == "summer" and tod == "day":
                        await p.evaluate(
                            """region=>{world.setEnvironment({region,season:'summer',time:'day',weather:'sunny'});world.draw(1,{tier:0})}""",
                            region,
                        )
                        await p.locator(".home-art-canvas").screenshot(
                            path=str(out / (region + ".png")), timeout=20000
                        )
            await p.close()
            print(region, len(rows), len(failed), len(errors), flush=True)
        (out / "results.json").write_text(
            json.dumps(
                dict(
                    engine=a.browser,
                    version=browser.version,
                    rows=rows,
                    errors=errors,
                    failed=failed,
                )
            )
        )
        await browser.close()
        assert len(rows) == 208 and not errors and not failed


try:
    asyncio.run(run())
finally:
    server.shutdown()
