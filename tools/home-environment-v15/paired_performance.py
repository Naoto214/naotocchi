"""Paired production-home measurements. Python Playwright and Chromium are required."""

import argparse
import asyncio
import functools
import http.server
import json
import pathlib
import threading
import subprocess
from contextlib import contextmanager
from playwright.async_api import async_playwright


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve(root):
    handler = functools.partial(Quiet, directory=str(root))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()


INIT = """
const {seed, region, time, season, weather, saved}=BENCH_CONFIG;
let rng=seed;
Math.random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
Date.now=()=>Date.UTC(2026,10,21,12)+Math.floor(performance.now());
saved.savedAt=saved.lastSavedAt=saved.lastTickAt=Date.now();
saved.infinite=true;saved.infiniteForm={line:'dog',stageIndex:5};
saved.regionId=region; Object.assign(saved.lifetime,{seasonMode:season,timeMode:time,weatherMode:weather});
localStorage.setItem('naotocchi-save-v1',JSON.stringify(saved));
localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
window.NaotocchiDaypartsQA={region,time,season,weather};
window.NaotocchiEnvironmentSeed=seed;
let prev;const gaps=[],loafs=[];
function raf(t){if(prev!=null)gaps.push(t-prev);prev=t;requestAnimationFrame(raf)}
requestAnimationFrame(raf);
let api; Object.defineProperty(window,'NaotocchiHomeDiorama',{configurable:true,get:()=>api,set:x=>{
  api=x;const fn=x.createController;x.createController=(...args)=>{const c=fn(...args);window.qaController=c;return c}
}});
new PerformanceObserver(list=>{for(const item of list.getEntries())loafs.push({ms:item.duration,
 scripts:item.scripts.map(s=>({file:s.sourceURL.split('/').at(-1),fn:s.sourceFunctionName,invoker:s.invoker,ms:s.duration,layout:s.forcedStyleAndLayoutDuration})).sort((a,b)=>b.ms-a.ms).slice(0,3)})}).observe({type:'long-animation-frame',buffered:true});
window.benchRead=()=>{const quant=a=>{a.sort((x,y)=>x-y);return {n:a.length,median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)}};
 const report={raf:quant(gaps),game:JSON.parse(castStage.dataset.livingMetrics||'null')?.fps,loaf:loafs.length,top:loafs.sort((a,b)=>b.ms-a.ms).slice(0,3),zoom:NaotocchiHomeZoom.state().zoom,
     actors:qaController.model.snapshot().length,dom:document.getElementsByTagName('*').length,
     viewport:[innerWidth,innerHeight],region:castStage.dataset.diorama,weather:castStage.dataset.dioramaWeather,stage:window.NaotocchiEnvironmentStats?.level??1,
     heap:performance.memory.usedJSHeapSize};
 gaps.length=loafs.length=0;prev=null;return report};
"""


async def scenario(browser, origin, cfg, rate, duration):
    c = await browser.new_context(
        viewport={"width": 320, "height": 844}, device_scale_factor=1, timezone_id="UTC"
    )
    p = await c.new_page()
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.on(
        "response",
        lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None,
    )
    cdp = await c.new_cdp_session(p)
    await cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
    await p.add_init_script(INIT.replace("BENCH_CONFIG", json.dumps(cfg)))
    try:
        await p.goto(
            origin + "/index.html", wait_until="domcontentloaded", timeout=90000
        )
        await p.wait_for_function(
            "()=>window.qaController?.model.snapshot().length===28 && window.NaotocchiEnvironmentStats && castStage.dataset.dioramaWeather===window.NaotocchiDaypartsQA.weather",
            timeout=60000,
        )
        await p.wait_for_timeout(1600)
        samples = {"startup": await p.evaluate("()=>benchRead()")}
        for label, z in [("1x", 1), ("10x", 10), ("return", 1)]:
            await p.evaluate(
                "z=>NaotocchiHomeZoom.zoomAt(innerWidth/2,innerHeight/2,z)", z
            )
            await p.wait_for_timeout(duration)
            samples[label] = await p.evaluate("()=>benchRead()")
            assert (
                samples[label]["zoom"] == z
                and samples[label]["actors"] == 28
                and samples[label]["region"] == cfg["region"]
            )
        assert not errors, errors
        return samples
    finally:
        await c.close()


def household():
    root = pathlib.Path(__file__).resolve().parents[2]
    return json.loads(
        subprocess.check_output(
            [
                "node",
                "-e",
                """
const fs=require('node:fs'),vm=require('node:vm');
const save=require('./tools/home-v5-production/seed.json');
const master=vm.runInNewContext(fs.readFileSync('character-world-master.v1.js','utf8')+';NAOTOCCHI_CHARACTER_WORLD_MASTER_V1');
save.companions=[...master.companions.normal,...master.companions.rare].slice(0,26).map(c=>({id:c.id,bond:80}));
const bear=master.partners.find(c=>c.id==='forest_bear');
save.partner={...bear,emoji:'🐻',gender:'male',orientationId:'bi',label:bear.name||bear.label,affection:80,married:true,bondCount:3};
save.lifetime.saveRevision=1;console.log(JSON.stringify(save));
""",
            ],
            cwd=root,
            text=True,
        )
    )


async def main(a):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=a.chromium)
        with serve(a.base) as base, serve(a.candidate) as candidate, open(
            a.output, "w", buffering=1
        ) as out:
            for n in range(a.repeats):
                order = [("v14", base), ("v15", candidate)]
                if n % 2:
                    order.reverse()
                if a.baseline_only:
                    order = [("v14", base)]
                cfg = {
                    "seed": 5279,
                    "region": "forest",
                    "season": "autumn",
                    "time": "day",
                    "weather": a.weather,
                    "saved": household(),
                }
                for label, origin in order:
                    data = await scenario(b, origin, cfg, a.rate, a.duration_ms)
                    out.write(
                        json.dumps(
                            {
                                "version": label,
                                "repeat": n + 1,
                                "browser": b.version,
                                "rate": a.rate,
                                "weather": a.weather,
                                "phases": data,
                            }
                        )
                        + "\n"
                    )
        await b.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base", type=pathlib.Path)
    ap.add_argument("candidate", type=pathlib.Path)
    ap.add_argument("output", type=pathlib.Path)
    ap.add_argument("--rate", type=int, default=4)
    ap.add_argument("--weather", choices=["rain", "snow"], default="snow")
    ap.add_argument("--repeats", type=int, default=3)
    ap.add_argument("--duration-ms", type=int, default=5000)
    ap.add_argument(
        "--chromium",
        help="Path to a system Chromium; otherwise use Playwright’s installed browser",
    )
    ap.add_argument("--baseline-only", action="store_true")
    asyncio.run(main(ap.parse_args()))
