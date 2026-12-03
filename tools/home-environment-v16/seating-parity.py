"""Compare the first synchronous 28-resident seating on painted terrain at four phone widths."""

import argparse
import asyncio
import importlib.util
import json
from pathlib import Path
from playwright.async_api import async_playwright

module = (
    Path(__file__).resolve().parents[1]
    / "home-environment-v15"
    / "paired_performance.py"
)
spec = importlib.util.spec_from_file_location("paired", module)
paired = importlib.util.module_from_spec(spec)
spec.loader.exec_module(paired)

CAPTURE = """
let moduleApi;
Object.defineProperty(window,'NaotocchiHomeDioramaModel',{
 configurable:true,get:()=>moduleApi,set:api=>{
  moduleApi=api;
  const create=api.createModel;
  api.createModel=options=>{
   const model=create(options),sync=model.sync;
   model.sync=(list,scene)=>{
    const result=sync(list,scene);
    if(!window.initialCast && list.length===28 && scene.navigation) {
      window.initialCast={
        stage:[scene.width,scene.height],fitted:!!scene.navigation.layoutNavigation,
        actors:model.snapshot().map(a=>[a.key,a.x,a.y,a.w,a.h,...Object.values(a.extent)])
      };
    }
    return result;
   };
   return model;
  };
 }
});
"""
regions = [
    "forest",
    "river_lake",
    "city",
    "countryside",
    "sea",
    "snow",
    "mountain",
    "jungle",
    "desert",
    "deepsea",
    "star_stop",
    "memory_lake",
    "home",
]


async def capture(origin, scope, save, width, region):
    page = await scope.new_page()
    await page.set_viewport_size({"width": width, "height": 844})
    config = {
        "seed": 5279,
        "region": region,
        "time": "day",
        "season": "autumn",
        "weather": "snow",
        "saved": save,
    }
    await page.add_init_script(
        paired.INIT.replace("BENCH_CONFIG", json.dumps(config)) + CAPTURE
    )

    # A cached terrain module can resolve either before or after the first
    # viewport fit in v15 itself. Release it at the same fit in both runs.
    # The live, uncontrolled boot is measured separately by startup-profile.py.
    async def at_fitted_layout(route):
        await page.wait_for_function(
            """document.body.dataset.homeTinyOverview==='true' &&
          castStage.__homeResidentEnvelope?.count===28 && NaotocchiHomeViewport.residentPresentation()""",
            timeout=30000,
        )
        await route.continue_()

    await page.route("**/home-production-world.mjs*", at_fitted_layout)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    try:
        await page.goto(
            origin + "/index.html", wait_until="domcontentloaded", timeout=60000
        )
        await page.wait_for_function(
            "window.initialCast?.actors.length===28", timeout=45000
        )
        result = await page.evaluate("window.initialCast")
        assert not errors, errors
        return result
    finally:
        await page.close()


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("save", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    a = parser.parse_args()
    save = json.loads(a.save.read_text())
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=a.chromium)
        scope = await browser.new_context(device_scale_factor=1, timezone_id="UTC")
        with paired.serve(a.base) as left, paired.serve(
            a.candidate
        ) as right, a.output.open("w") as out:
            for width in [320, 375, 390, 430]:
                for region in regions:
                    pair = await asyncio.gather(
                        *(
                            capture(origin, scope, save, width, region)
                            for origin in [left, right]
                        )
                    )
                    row = {
                        "width": width,
                        "region": region,
                        "matched": pair[0] == pair[1],
                        "residents": len(pair[1]["actors"]),
                    }
                    if not row["matched"]:
                        row["samples"] = pair
                    out.write(json.dumps(row, ensure_ascii=False) + "\n")
                    out.flush()
        await browser.close()
    if any(
        not json.loads(line)["matched"] for line in a.output.read_text().splitlines()
    ):
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
