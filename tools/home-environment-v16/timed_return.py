"""Run timestamped native Chromium pinches and 60 ms short taps across the 28-resident matrix."""

import argparse
import asyncio
import json
import pathlib
import time
from playwright.async_api import async_playwright, TimeoutError
from input_pressure import bench_module, touch

REGIONS = (
    "home",
    "forest",
    "river_lake",
    "city",
    "countryside",
    "mountain",
    "snow",
    "sea",
    "jungle",
    "desert",
    "deepsea",
    "star_stop",
    "memory_lake",
)
WIDTHS = {320: 568, 375: 667, 390: 844, 430: 932}


async def stream(cdp, center, entries):
    stamp = time.time()
    monotonic = time.monotonic()
    sends = []
    for ms, kind, span in entries:
        await asyncio.sleep(max(0, monotonic + ms / 1000 - time.monotonic()))
        points = (
            []
            if span is None
            else [
                dict(
                    x=center[0] + s * span,
                    y=center[1],
                    id=i,
                    radiusX=6,
                    radiusY=6,
                    force=1,
                )
                for i, s in enumerate([-1, 1], 1)
            ]
        )
        sends.append(asyncio.create_task(touch(cdp, kind, points, stamp + ms / 1000)))
    await asyncio.gather(*sends)


async def scene(page, cdp, width, region):
    await page.evaluate(
        "r=>{NaotocchiHomeZoom.reset(false);__zoomQA.scene(r,r==='city'?'night':'day',28);}",
        region,
    )
    await page.wait_for_function(
        "()=>__zoomQA.nav() && __zoomQA.model().snapshot().length===28 && document.querySelectorAll('[data-diorama-actor]').length>=28",
        timeout=30000,
    )
    await page.wait_for_timeout(400)
    center = await page.evaluate("""()=>{
      const frame=document.querySelector('.screen-frame'),r=frame.getBoundingClientRect();
      for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.4,.6]){
        const x=r.left+r.width*fx,y=r.top+r.height*fy;
        if([-24,0,24].every(d=>frame.contains(document.elementFromPoint(x+d,y))))return[x,y];
      }
      return null;
    }""")
    if not center:
        return dict(width=width, region=region, error="UI covers the two touch points")
    await stream(
        cdp,
        center,
        [
            (0, "touchStart", 8),
            (40, "touchMove", 24),
            (80, "touchMove", 48),
            (120, "touchMove", 76),
            (160, "touchMove", 104),
            (200, "touchEnd", None),
        ],
    )
    peak = await page.evaluate(
        "()=>{window.pairEvents=[];return NaotocchiHomeZoom.state().zoom}"
    )
    await stream(cdp, center, [(0, "touchStart", 20), (60, "touchEnd", None)])
    try:
        await page.wait_for_function(
            "()=>NaotocchiHomeZoom.state().zoom===1", timeout=6000
        )
    except TimeoutError:
        pass
    result = await page.evaluate("""()=>{
      const down=pairEvents.filter(e=>e[0]==='pointerdown')[1],up=pairEvents.find(e=>e[0]==='pointerup');
      const camera=NaotocchiHomeZoom.state();
      return {zoom:camera.zoom,fingers:camera.fingers,physicalMs:down&&up?up[1]-down[1]:null,
        deliveredMs:down&&up?up[2]-down[2]:null,actors:__zoomQA.model().snapshot().length,
        styles:document.body.dataset.homeZoom||''};
    }""")
    return dict(width=width, region=region, peak=peak, **result)


async def main(a):
    bench = bench_module()
    if not (a.root / "qa-cast.html").is_file():
        raise ValueError(
            "First generate the test-only 28-resident harness with tests/home-pinch-zoom-browser.cjs"
        )
    with bench.serve(a.root) as base, a.out.open("w", buffering=1) as out:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(executable_path=a.chromium)
            for width, height in WIDTHS.items():
                page = await b.new_page(
                    viewport=dict(width=width, height=height),
                    device_scale_factor=2,
                    is_mobile=True,
                    has_touch=True,
                )
                cdp = await page.context.new_cdp_session(page)
                await cdp.send("Emulation.setCPUThrottlingRate", dict(rate=a.rate))
                await page.add_init_script("""window.pairEvents=[];
                for(const type of ['pointerdown','pointerup'])addEventListener(type,e=>{
                  if(e.isTrusted && e.pointerType==='touch')pairEvents.push([type,e.timeStamp,performance.now()]);
                },true);""")
                await page.goto(
                    base + "/qa-cast.html?count=28",
                    wait_until="domcontentloaded",
                    timeout=90000,
                )
                await page.wait_for_function(
                    "()=>window.__zoomQA?.nav()", timeout=60000
                )
                for region in REGIONS:
                    result = await scene(page, cdp, width, region)
                    print(json.dumps(result), file=out, flush=True)
                await page.close()
            await b.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("root", type=pathlib.Path)
    p.add_argument("out", type=pathlib.Path)
    p.add_argument("--chromium")
    p.add_argument("--rate", type=int, default=4)
    asyncio.run(main(p.parse_args()))
