"""Attribute cold Home startup in production files using temporary request instrumentation."""

import argparse
import asyncio
import importlib.util
import json
import pathlib
import re
from playwright.async_api import async_playwright

helper_file = (
    pathlib.Path(__file__).resolve().parents[1]
    / "home-environment-v15"
    / "paired_performance.py"
)
spec = importlib.util.spec_from_file_location("paired", helper_file)
paired = importlib.util.module_from_spec(spec)
spec.loader.exec_module(paired)

# Function entry/exit counters are injected only into in-memory HTTP responses.
TARGETS = {
    "home-production-diorama.js": [
        "sync",
        "paint",
        "publishResidentEnvelope",
        "paintForeground",
        "presentationChanged",
    ],
    "home-production-touch.js": ["apply"],
    "home-production-model.js": ["sync"],
    "home-production-world.mjs": [
        "createHomeWorld",
        "setEnvironment",
        "navigation",
        "draw",
    ],
}
INIT = """
const spans=[], stack=[];
window.startupMeasure=(name,fn)=>{
 const since=performance.now(); stack.push(name);
 try {return fn();}finally{stack.pop(); spans.push([name,since,performance.now()-since]);}
};
let rects=0,rectMs=0,rectByScope={};
const rect=Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect=function(){
 const start=performance.now(); const r=rect.call(this),elapsed=performance.now()-start;
 rects++;rectMs+=elapsed;
 const key=stack[stack.length-1]||'game-or-browser',bucket=rectByScope[key]||=[0,0];
 bucket[0]++;bucket[1]+=elapsed;return r;
};
const events=[];new PerformanceObserver(list=>{for(const e of list.getEntries())events.push({
 start:e.startTime,duration:e.duration,scripts:e.scripts.map(s=>[s.sourceURL.split('/').at(-1),s.sourceFunctionName||s.invoker,s.duration,s.forcedStyleAndLayoutDuration])
})}).observe({type:'long-animation-frame',buffered:true});
window.startupResult=()=>{
 const summary={};for(const [name,since,ms] of spans){
  const s=summary[name]||={calls:0,total:0,max:0};s.calls++;s.total+=ms;s.max=Math.max(s.max,ms);
 }
 const entries=performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/home-seasons/'));
 return {summary,rects,rectMs,rectByScope,maxLoaf:events.sort((a,b)=>b.duration-a.duration)[0],
   artwork:entries.map(e=>[e.name.split('/').at(-1),e.startTime,e.responseEnd]),elapsed:performance.now(),
   actors:qaController.model.snapshot().length,envelope:castStage.__homeResidentEnvelope,
   seats:window.startupSeats};
};
"""
PLAIN = """
window.startupResult=()=>{
 const r=benchRead();
 return {actors:r.actors,maxLoaf:r.top[0],raf:r.raf,elapsed:performance.now(),
   seats:window.startupSeats,envelope:castStage.__homeResidentEnvelope};
};
"""


async def run(browser, directory, save, rate, plain=False):
    with paired.serve(directory) as url:
        ctx = await browser.new_context(
            viewport={"width": 320, "height": 844},
            device_scale_factor=1,
            timezone_id="UTC",
        )
        page = await ctx.new_page()
        cdp = await ctx.new_cdp_session(page)
        await cdp.send("Performance.enable")
        await cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        trace = []
        cdp.on("Tracing.dataCollected", lambda data: trace.extend(data["value"]))
        finished = asyncio.Event()
        cdp.on("Tracing.tracingComplete", lambda data: finished.set())
        if not plain:
            await cdp.send(
                "Tracing.start",
                {
                    "categories": "devtools.timeline,disabled-by-default-devtools.timeline.frame,disabled-by-default-devtools.timeline",
                    "transferMode": "ReportEvents",
                },
            )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        async def inject(route):
            name = route.request.url.split("?")[0].split("/")[-1]
            source = (directory / name).read_text()
            for fn in TARGETS[name]:
                pattern = r"function " + fn + r"\(([^)]*)\)\s*\{"
                key = name.replace("home-production-", "").split(".")[0] + "." + fn
                # Preserve named exports and declarations, including hoisting.
                subst = (
                    "function "
                    + fn
                    + "(...args){return startupMeasure("
                    + json.dumps(key)
                    + ",()=>instrumented_"
                    + fn
                    + "(...args));} function instrumented_"
                    + fn
                    + "("
                    + r"\1"
                    + "){"
                )
                source, count = re.subn(pattern, subst, source, count=1)
                if count != 1:
                    raise ValueError((name, fn))
            await route.fulfill(status=200, content_type="text/javascript", body=source)

        if not plain:
            for name in TARGETS:
                await page.route("**/" + name + "*", inject)
        cfg = {
            "seed": 5279,
            "region": "forest",
            "season": "autumn",
            "time": "day",
            "weather": "snow",
            "saved": save,
        }
        await page.add_init_script(
            paired.INIT.replace("BENCH_CONFIG", json.dumps(cfg))
            + (PLAIN if plain else INIT)
            + """
document.addEventListener('home-presentation',()=>queueMicrotask(()=>{
 if(!window.startupSeats && window.qaController?.model.snapshot().length===28 && castStage.dataset.worldRenderer==='art-25d'){
  window.startupSeats=qaController.model.snapshot().map(a=>[a.key,a.x,a.y]);
 }
}),true);
"""
        )
        await page.goto(
            url + "/index.html", wait_until="domcontentloaded", timeout=90000
        )
        await page.wait_for_function(
            "window.qaController?.model.snapshot().length===28 && window.NaotocchiEnvironmentStats",
            timeout=90000,
        )
        await page.wait_for_timeout(1600)
        result = await page.evaluate("startupResult()")
        if not plain:
            await cdp.send("Tracing.end")
            await asyncio.wait_for(finished.wait(), 30)
            decode = [
                e["dur"] / 1000
                for e in trace
                if e.get("ph") == "X" and e["name"] == "Decode Image" and "dur" in e
            ]
            result["decode"] = {
                "calls": len(decode),
                "threadMs": sum(decode),
                "longestMs": max(decode, default=0),
            }
        result["browserMetrics"] = {
            e["name"]: e["value"]
            for e in (await cdp.send("Performance.getMetrics"))["metrics"]
            if e["name"]
            in [
                "LayoutCount",
                "RecalcStyleCount",
                "LayoutDuration",
                "RecalcStyleDuration",
                "ScriptDuration",
            ]
        }
        result["errors"] = errors
        await ctx.close()
        assert result["actors"] == 28 and not errors, result
        return result


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=pathlib.Path)
    parser.add_argument("save", type=pathlib.Path)
    parser.add_argument("output", type=pathlib.Path)
    parser.add_argument("--rate", type=int, default=4)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    parser.add_argument(
        "--plain",
        action="store_true",
        help="Use unmodified delivery, without trace collection or wrapped application/DOM calls",
    )
    args = parser.parse_args()
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=args.chromium)
        result = await run(
            browser,
            args.root.resolve(),
            json.loads(args.save.read_text()),
            args.rate,
            args.plain,
        )
        args.output.write_text(json.dumps(result, ensure_ascii=False))
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
