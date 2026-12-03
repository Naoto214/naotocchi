"""Exercise one open home across six paintings; record observed movement and memory."""

import argparse
import asyncio
import json
import pathlib
import time

from playwright.async_api import async_playwright
from input_pressure import bench_module

SCENES = [
    ("forest", "autumn", "day", "rain"),
    ("sea", "summer", "evening", "sunny"),
    ("deepsea", "summer", "night", "rain"),
    ("snow", "winter", "morning", "snow"),
    ("home", "spring", "evening", "rain"),
    ("memory_lake", "spring", "morning", "cloudy"),
]


def environment(index):
    return dict(zip(("region", "season", "time", "weather"), SCENES[index]))


INIT = """
const {save,first}=CONFIG;
save.infinite=true;save.infiniteForm={line:'dog',stageIndex:5};
save.savedAt=save.lastSavedAt=save.lastTickAt=Date.now();
save.regionId=first.region;
Object.assign(save.lifetime,{seasonMode:first.season,timeMode:first.time,weatherMode:first.weather});
localStorage.setItem('naotocchi-save-v1',JSON.stringify(save));
localStorage.setItem('naotocchi-save-v1:home-guide-v1','done');
window.NaotocchiDaypartsQA=first;
let api;
Object.defineProperty(window,'NaotocchiHomeDiorama',{configurable:true,get:()=>api,set:v=>{
  api=v;const create=v.createController;v.createController=(...args)=>{
    const controller=create(...args);window.observedController=controller;return controller;
  };
}});
const orig=CanvasRenderingContext2D.prototype.drawImage;
window.soakStats={art:new Set(),draws:0,secondsMoving:0,observations:0};
CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
  if(this.canvas.classList.contains('home-art-canvas'))soakStats.draws++;
  if(image instanceof HTMLImageElement && image.src.includes('/assets/home-seasons/'))soakStats.art.add(new URL(image.src).pathname);
  return orig.call(this,image,...rest);
};
let previous=new Map();
setInterval(()=>{
  if(!window.observedController)return;
  const now=new Map(observedController.model.snapshot().map(a=>[a.key,[a.x,a.y]]));
  let moving=false;
  for(const [key,[x,y]] of now){
    const old=previous.get(key);
    if(old && (Math.abs(old[0]-x)>.1 || Math.abs(old[1]-y)>.1)){moving=true;break;}
  }
  previous=now;soakStats.secondsMoving+=Number(moving);soakStats.observations++;
},1000);
"""


async def sample(page, session, proc_session, elapsed, scene):
    await session.send("HeapProfiler.collectGarbage")
    memory = await session.send("Runtime.getHeapUsage")
    processes = await proc_session.send("SystemInfo.getProcessInfo")
    rss = []
    for proc in processes["processInfo"]:
        if proc["type"] != "renderer":
            continue
        try:
            status = pathlib.Path(f"/proc/{proc['id']}/status").read_text().splitlines()
            rss.append(
                int(next(s for s in status if s.startswith("VmRSS:")).split()[1])
            )
        except (FileNotFoundError, StopIteration, PermissionError):
            pass
    row = await page.evaluate("""()=>{
      const save=JSON.parse(localStorage.getItem('naotocchi-save-v1'));
      return {actors:observedController.model.snapshot().length,canvases:document.querySelectorAll('canvas').length,
        dom:document.getElementsByTagName('*').length,quality:window.NaotocchiEnvironmentStats?.level,
        paused:castStage.dataset.dioramaPaused,draws:soakStats.draws,moving:soakStats.secondsMoving,
        observed:soakStats.observations,art:[...soakStats.art],sick:device.dataset.careIllness==='true',
        asleep:document.getElementById('sleepBtn').dataset.sleeping==='true',hunger:save.hunger,
        poop:save.poopCount,transform:!!save.transformOptions,
        overlays:[...document.querySelectorAll('[role=dialog]:not(.hidden),.home-choice-popup:not(.hidden)')]
          .filter(e=>e.getClientRects().length).map(e=>e.id)};
    }""")
    return dict(
        elapsed=round(elapsed, 1),
        scene=scene,
        heap=memory["usedSize"],
        rssKiB=max(rss, default=None),
        **row,
    )


async def main(a):
    bench = bench_module()
    cfg = {"save": bench.household(), "first": environment(0)}
    with bench.serve(a.root) as origin, a.out.open("w", buffering=1) as out:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=a.chromium)
            proc_session = await browser.new_browser_cdp_session()
            page = await browser.new_page(viewport=dict(width=390, height=844))
            session = await page.context.new_cdp_session(page)
            errors = []
            http = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "response",
                lambda r: http.append([r.url, r.status]) if r.status >= 400 else None,
            )
            await page.add_init_script(INIT.replace("CONFIG", json.dumps(cfg)))
            await page.goto(
                origin + "/index.html", wait_until="domcontentloaded", timeout=90000
            )
            await page.wait_for_function(
                "()=>window.observedController?.model.snapshot().length===28 && soakStats.art.has('/assets/home-seasons/autumn/forest-day.webp')",
                timeout=60000,
            )
            start = time.monotonic()
            scene = 0
            for minute in range(a.minutes + 1):
                await asyncio.sleep(max(0, start + minute * 60 - time.monotonic()))
                row = await sample(
                    page,
                    session,
                    proc_session,
                    time.monotonic() - start,
                    SCENES[scene][0],
                )
                if a.care and minute < a.minutes:
                    button = (
                        "#medicineBtn"
                        if row["sick"]
                        else (
                            "#sleepBtn"
                            if row["asleep"]
                            else (
                                "#feedBtn"
                                if row["hunger"] < 25
                                else "#cleanBtn" if (row["poop"] or 0) >= 3 else None
                            )
                        )
                    )
                    if button and not row["overlays"]:
                        target = page.locator(button)
                        if await target.is_visible() and await target.is_enabled():
                            try:
                                await target.click(timeout=1200)
                                row["care"] = button
                            except Exception as e:
                                row["careAttempt"] = str(e)[:120]
                print(json.dumps(row), file=out, flush=True)
                next_scene = min(5, minute * 6 // a.minutes)
                if next_scene != scene and minute < a.minutes:
                    scene = next_scene
                    await page.evaluate(
                        "e=>{window.NaotocchiDaypartsQA=e;dispatchEvent(new Event('dayparts-qa-change'))}",
                        environment(scene),
                    )
                    r, s, t, _ = SCENES[scene]
                    await page.wait_for_function(
                        "src=>soakStats.art.has(src)",
                        arg=f"/assets/home-seasons/{s}/{r}-{t}.webp",
                        timeout=20000,
                    )
            print(
                json.dumps(
                    dict(
                        duration=round(time.monotonic() - start, 2),
                        errors=errors,
                        http=http,
                        browser=browser.version,
                    )
                ),
                file=out,
            )
            await browser.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("root", type=pathlib.Path)
    p.add_argument("out", type=pathlib.Path)
    p.add_argument("--chromium")
    p.add_argument("--minutes", type=int, default=30)
    p.add_argument(
        "--care",
        action="store_true",
        help="Use ordinary care buttons if the household requests care",
    )
    asyncio.run(main(p.parse_args()))
