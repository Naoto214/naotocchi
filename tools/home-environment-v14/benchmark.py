"""Compare two local game packages with the same 28 residents and zoom sequence.
Usage: python benchmark.py BASE_DIR CANDIDATE_DIR
Requires Python Playwright and Chromium. Set CHROMIUM_EXECUTABLE for a system browser.
"""

import asyncio
import os
import functools
import pathlib
import http.server
import threading
import json
import sys
import subprocess
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
# Build the same fully populated fixture as the repository's household preview.
SEED = subprocess.check_output(
    [
        "node",
        "-e",
        """
const fs=require('fs'),vm=require('vm'),s=require('./tools/home-v5-production/seed.json');
const master=vm.runInNewContext(fs.readFileSync('character-world-master.v1.js','utf8')+';NAOTOCCHI_CHARACTER_WORLD_MASTER_V1');
s.companions=[...master.companions.normal,...master.companions.rare].slice(0,26).map(c=>({id:c.id,bond:80}));
const p=master.partners.find(p=>p.id==='forest_bear');
s.partner={...p,emoji:"🐻",gender:"male",orientationId:"bi",label:p.name||p.label,affection:80,married:true,bondCount:3};
s.regionId='forest';s.lifetime.saveRevision=1;console.log(JSON.stringify(s));
""",
    ],
    cwd=ROOT,
    text=True,
)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def scenario(pw, browser, root, rate, weather, width, long):
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Quiet, directory=str(root))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    context = await browser.new_context(
        viewport=dict(width=width, height=844), device_scale_factor=1
    )
    page = await context.new_page()
    cdp = await context.new_cdp_session(page)
    await cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    bad = []
    page.on(
        "response", lambda r: bad.append([r.status, r.url]) if r.status >= 400 else None
    )
    await page.add_init_script(
        """const s="""
        + SEED
        + """;s.savedAt=s.lastSavedAt=s.lastTickAt=Date.now();localStorage.setItem('naotocchi-save-v1',JSON.stringify(s));localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
 window.NaotocchiDaypartsQA={region:'forest',season:'autumn',time:'day',weather:"""
        + json.dumps(weather)
        + """};
 const ms=[],loaf=[];let prev;window.intervals=ms;window.loafs=loaf;
 function frame(t){if(prev!=null)ms.push(t-prev);prev=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
 new PerformanceObserver(list=>loaf.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'long-animation-frame',buffered:true});
 let api;Object.defineProperty(window,'NaotocchiHomeDiorama',{configurable:true,get:()=>api,set:x=>{api=x;const fn=x.createController;x.createController=(...a)=>{const c=fn(...a);window.qaController=c;return c}}});
 """
    )
    try:
        await page.goto(
            f"http://127.0.0.1:{server.server_port}/index.html",
            wait_until="domcontentloaded",
            timeout=90000,
        )
        await page.wait_for_function(
            """()=>!!document.querySelector('.home-art-canvas')&&window.qaController?.model.snapshot().length===28""",
            timeout=45000,
        )
        await page.wait_for_function(
            """()=>performance.getEntriesByType('resource').some(e=>e.name.includes('autumn/forest-day.webp'))""",
            timeout=30000,
        )
        await page.wait_for_timeout(3000)
        start = await page.evaluate(
            """()=>({ready:performance.now(),startupMax:Math.max(0,...intervals),loafMax:Math.max(0,...loafs.map(l=>l.duration)),actors:qaController.model.snapshot().length,active:NaotocchiHomeZoom.state().active})"""
        )
        rows = []
        for z in [1, 10, 1]:
            await page.evaluate(
                "z=>{NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,z);intervals.length=0;loafs.length=0}",
                z,
            )
            await page.wait_for_timeout(long)
            rows.append(
                await page.evaluate(
                    """()=>{const t=intervals.slice().sort((a,b)=>a-b);return{frames:t.length,median:t[Math.floor(t.length*.5)],p95:t[Math.floor(t.length*.95)],max:t.at(-1),zoom:NaotocchiHomeZoom.state().zoom,heap:performance.memory.usedJSHeapSize,stats:window.NaotocchiEnvironmentStats,loaf:loafs.length}}"""
                )
            )
        result = dict(
            root=str(root),
            rate=rate,
            weather=weather,
            width=width,
            initial=start,
            rows=rows,
            errors=errors,
            bad=bad,
        )
    except Exception as e:
        result = dict(
            root=str(root),
            error=str(e),
            debug=await page.evaluate(
                """()=>({actors:window.qaController?.model.snapshot().length,canvases:document.querySelectorAll('canvas').length,stage:document.body.dataset,save:JSON.parse(localStorage.getItem('naotocchi-save-v1')).regionId})"""
            ),
            errors=errors,
            bad=bad,
        )
    await context.close()
    server.shutdown()
    return result


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_EXECUTABLE")
        )
        for i, (rate, w, width) in enumerate(
            [(1, "rain", 390), (4, "rain", 375), (1, "snow", 430), (4, "snow", 320)]
        ):
            for name, root in [
                ("base", pathlib.Path(sys.argv[1])),
                ("candidate", pathlib.Path(sys.argv[2])),
            ][:: 1 if i % 2 == 0 else -1]:
                result = await scenario(
                    pw, b, root, rate, w, width, int(os.getenv("RUN_MS", "7000"))
                )
                print(name, i, json.dumps(result), flush=True)
                if "error" in result or result["errors"] or result["bad"]:
                    raise RuntimeError("Game benchmark did not complete cleanly")
                assert [row["zoom"] for row in result["rows"]] == [1, 10, 1]
        await b.close()


asyncio.run(main())
