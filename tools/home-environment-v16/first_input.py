"""Measure when the painted 28-resident home first accepts a real menu tap."""

import argparse
import asyncio
import json
import pathlib

from playwright.async_api import async_playwright

from input_pressure import bench_module

START = """
window.firstInput={art:null,down:null,menu:null,presented:null};
const firstDraw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(image,...rest) {
  const result=firstDraw.call(this,image,...rest);
  if (firstInput.art===null && image instanceof HTMLImageElement &&
      image.src.includes('/assets/home-seasons/'+season+'/'+region+'-'+time+'.webp')) {
    firstInput.art=performance.now();
    CanvasRenderingContext2D.prototype.drawImage=firstDraw;
  }
  return result;
};
window.addEventListener('pointerdown',e=>{
  if (!e.isTrusted || !e.target.closest?.('#menuBtn') || firstInput.down!==null) return;
  firstInput.down=e.timeStamp;
  const menu=document.getElementById('menuOverlay');
  const watch=new MutationObserver(()=>{
    if (menu.classList.contains('hidden') || firstInput.menu!==null) return;
    watch.disconnect();
    firstInput.menu=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{firstInput.presented=performance.now()}));
  });
  watch.observe(menu,{attributes:true,attributeFilter:['class']});
},true);
"""


async def run(browser, bench, origin, cfg, rate):
    ctx = await browser.new_context(
        viewport={"width": 320, "height": 844},
        device_scale_factor=1,
        timezone_id="UTC",
        has_touch=True,
    )
    try:
        page = await ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        session = await ctx.new_cdp_session(page)
        await session.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        await page.add_init_script(
            bench.INIT.replace("BENCH_CONFIG", json.dumps(cfg)) + START
        )
        await page.goto(origin + "/index.html", wait_until="commit", timeout=90000)
        ready = await page.wait_for_function(
            """()=>{
          const button=document.getElementById('menuBtn');
          if(!button || firstInput.art===null || window.qaController?.model.snapshot().length!==28) return false;
          const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          return r.width>0 && button.contains(document.elementFromPoint(x,y)) && {x,y,at:performance.now()};
        }""",
            timeout=90000,
        )
        point = await ready.json_value()
        await page.touchscreen.tap(point["x"], point["y"])
        await page.wait_for_function("()=>firstInput.presented!==null", timeout=30000)
        result = await page.evaluate(
            """()=>({...firstInput,actors:qaController.model.snapshot().length,
            menuOpen:!document.getElementById('menuOverlay').classList.contains('hidden'),
            errors:performance.getEntriesByType('resource').filter(e=>e.responseStatus>=400).map(e=>[e.name,e.responseStatus])})"""
        )
        # The shipped game has no favicon. Chromium sometimes asks for it twice.
        # Keep that browser request in the result, separate from game assets.
        game_errors = [
            r for r in result["errors"] if r != [origin + "/favicon.ico", 404]
        ]
        assert (
            result["actors"] == 28
            and result["menuOpen"]
            and not game_errors
            and not errors
        ), (result, errors)
        return dict(ready=point["at"], **result)
    finally:
        await ctx.close()


async def main(a):
    bench = bench_module()
    cfg = dict(
        seed=5279,
        region="forest",
        season="autumn",
        time="day",
        weather=a.weather,
        saved=bench.household(),
    )
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=a.chromium)
        with bench.serve(a.base) as old, bench.serve(a.candidate) as new, a.out.open(
            "w", buffering=1
        ) as out:
            for rep in range(a.repeats):
                order = [("v15", old), ("v16", new)]
                if rep % 2:
                    order.reverse()
                for name, origin in order:
                    record = await run(browser, bench, origin, cfg, a.rate)
                    print(
                        json.dumps(
                            dict(
                                version=name,
                                repeat=rep + 1,
                                weather=a.weather,
                                rate=a.rate,
                                **record
                            )
                        ),
                        file=out,
                        flush=True,
                    )
        await browser.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("base", type=pathlib.Path)
    p.add_argument("candidate", type=pathlib.Path)
    p.add_argument("out", type=pathlib.Path)
    p.add_argument("--chromium")
    p.add_argument("--rate", type=int, default=4)
    p.add_argument("--weather", choices=["rain", "snow"], default="snow")
    p.add_argument("--repeats", type=int, default=3)
    asyncio.run(main(p.parse_args()))
