"""Trusted Chromium touch input with physical-event and main-thread timing measured separately."""

import argparse
import asyncio
import importlib.util
import json
import pathlib
import time

from playwright.async_api import async_playwright, TimeoutError


def bench_module():
    script = (
        pathlib.Path(__file__).resolve().parents[1]
        / "home-environment-v15"
        / "paired_performance.py"
    )
    spec = importlib.util.spec_from_file_location("home_bench", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


PROBE = r"""
window.gestureTiming={ mode:'none', events:[], handled:[], captureResets:false, resets:[] };
// The home also resets on region, viewport or layout changes. Attribute a
// reset to its actual caller so an unrelated reset cannot count as a tap.
const cancelFrame=window.cancelAnimationFrame.bind(window);
window.cancelAnimationFrame=id=>{
  if (gestureTiming.captureResets) {
    const stack=new Error().stack.split('\n');
    if (stack[2]?.includes('reset') && stack[2]?.includes('home-pinch-zoom'))
      gestureTiming.resets.push({at:performance.now(),caller:stack[3]?.trim()});
  }
  return cancelFrame(id);
};
function holdFor(ms) {
  const end=performance.now()+ms;
  while (performance.now()<end) { /* emulate one uninterrupted main-thread task */ }
}
for (const type of ['pointerdown','pointerup','pointercancel']) {
  window.addEventListener(type, e=>{
    if (!e.isTrusted || e.pointerType!=='touch') return;
    gestureTiming.events.push([type,e.pointerId,e.timeStamp,performance.now()]);
    if (type==='pointerdown' && !e.isPrimary && gestureTiming.mode==='before-down') holdFor(650);
  }, true);
}
window.addEventListener('pointerdown',e=>{
  if (e.isTrusted && !e.isPrimary && gestureTiming.mode==='after-down') holdFor(650);
});
"""


async def touch(cdp, kind, points, timestamp):
    return await cdp.send(
        "Input.dispatchTouchEvent",
        {
            "type": kind,
            "touchPoints": points,
            "timestamp": timestamp,
        },
    )


async def measure(page, cdp, mode, hold, kind, expected):
    target = await page.evaluate(
        """mode=>{
      NaotocchiHomeZoom.reset(false);
      const f=document.querySelector('.screen-frame');
      const r=f.getBoundingClientRect();
      for(const y of [.4,.6,.3,.5]) for(const x of [.5,.6,.4]) {
        const cx=r.left+r.width*x,cy=r.top+r.height*y;
        if ([-24,24].every(n=>f.contains(document.elementFromPoint(cx+n,cy)))) {
          NaotocchiHomeZoom.zoomAt(cx,cy,10);
          gestureTiming.mode=mode;gestureTiming.events=[];gestureTiming.handled=[];gestureTiming.restored=null;
          gestureTiming.resets=[];gestureTiming.captureResets=true;
          return [cx,cy];
        }
      }
      throw Error('no covered-world input target');
    }""",
        mode,
    )
    points = [
        {
            "x": target[0] + direction * 24,
            "y": target[1],
            "radiusX": 6,
            "radiusY": 6,
            "force": 1,
            "id": i,
        }
        for i, direction in enumerate([-1, 1], 1)
    ]
    sequence = [(0, "touchStart", points)]
    if kind in ("repeat-short", "cancel-then-hold"):
        first_end = "touchCancel" if kind == "cancel-then-hold" else "touchEnd"
        # A fresh pair arrives while handlers for the previous pair still wait.
        sequence += [
            (60, first_end, []),
            (100, "touchStart", points),
            (100 + hold, "touchEnd", []),
        ]
    else:
        sequence.append((hold, kind, []))
    base = time.time()
    clock = time.monotonic()
    tasks = []
    for offset, action, active in sequence:
        await asyncio.sleep(max(0, clock + offset / 1000 - time.monotonic()))
        tasks.append(
            asyncio.create_task(touch(cdp, action, active, base + offset / 1000))
        )
    await asyncio.gather(*tasks)
    await page.wait_for_timeout(420)
    # At 4x throttling the 220ms reset animation can span several slow frames.
    try:
        await page.wait_for_function(
            "z=>NaotocchiHomeZoom.state().zoom===z", arg=expected, timeout=6000
        )
    except TimeoutError:
        pass
    return await page.evaluate("""()=>{
      const {events,handled}=gestureTiming;
      const down=events.filter(e=>e[0]==='pointerdown')[1];
      const up=events.find(e=>e[0]==='pointerup'||e[0]==='pointercancel');
      const handledDown=handled.filter(e=>e[0]==='pointerdown')[1];
      const handledUp=handled.find(e=>e[0]!=='pointerdown');
      const z=NaotocchiHomeZoom.state();
      gestureTiming.captureResets=false;
      return {zoom:z.zoom,fingers:z.fingers,actors:qaController.model.snapshot().length,
              duration:down&&up?up[2]-down[2]:null,
              handlerClock:handledDown&&handledUp?handledUp[1]-handledDown[1]:null,
              restoredAfterUp:gestureTiming.restored!==null&&up?gestureTiming.restored-up[2]:null,
              resets:gestureTiming.resets,events};
    }""")


async def main(args):
    bench = bench_module()
    cfg = dict(
        seed=5279,
        region="mountain",
        season="winter",
        time="day",
        weather="snow",
        saved=bench.household(),
    )
    cases = [
        ("none", 60, "touchEnd", 1),
        ("after-down", 60, "touchEnd", 1),
        ("before-down", 420, "touchEnd", 10),
        ("none", 60, "touchCancel", 10),
        ("after-down", 60, "repeat-short", 1),
        ("before-down", 420, "cancel-then-hold", 10),
    ]
    with bench.serve(args.root) as origin, args.output.open("w", buffering=1) as out:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(executable_path=args.chromium)
            ctx = await browser.new_context(
                viewport={"width": 320, "height": 568}, is_mobile=True, has_touch=True
            )
            page = await ctx.new_page()
            cdp = await ctx.new_cdp_session(page)
            await cdp.send("Emulation.setCPUThrottlingRate", {"rate": args.rate})
            await page.add_init_script(
                bench.INIT.replace("BENCH_CONFIG", json.dumps(cfg)) + PROBE
            )
            await page.goto(
                origin + "/index.html", wait_until="domcontentloaded", timeout=90000
            )
            await page.wait_for_function(
                "()=>window.qaController?.model.snapshot().length===28 && window.NaotocchiEnvironmentStats",
                timeout=60000,
            )
            await page.evaluate("""()=>{
              setInterval(()=>{
                if(gestureTiming.restored===null && gestureTiming.handled.some(e=>e[0]!=='pointerdown') &&
                   NaotocchiHomeZoom.state().zoom===1)gestureTiming.restored=performance.now();
              },50);
              for (const type of ['pointerdown','pointerup','pointercancel'])
                document.addEventListener(type,e=>{
                  if (e.isTrusted && e.pointerType==='touch') gestureTiming.handled.push([type,performance.now()]);
                },true);
            }""")
            for rep in range(args.repeats):
                for mode, hold, kind, expected in cases:
                    row = await measure(page, cdp, mode, hold, kind, expected)
                    print(
                        json.dumps(
                            dict(
                                repeat=rep + 1,
                                mode=mode,
                                hold=hold,
                                kind=kind,
                                expected=expected,
                                **row
                            )
                        ),
                        file=out,
                        flush=True,
                    )
            await browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=pathlib.Path)
    parser.add_argument("output", type=pathlib.Path)
    parser.add_argument("--chromium")
    parser.add_argument("--repeats", type=int, default=4)
    parser.add_argument("--rate", type=int, default=4)
    asyncio.run(main(parser.parse_args()))
