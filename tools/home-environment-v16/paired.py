"""Alternate complete v15/v16 games for startup, 1x, 10x and 1x-return measurements."""

import argparse
import asyncio
import json
import pathlib

from playwright.async_api import async_playwright
from input_pressure import bench_module


async def main(a):
    bench = bench_module()
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=a.chromium)
        with bench.serve(a.base) as old, bench.serve(a.candidate) as new, a.output.open(
            "w", buffering=1
        ) as out:
            for rep in range(a.repeats):
                for weather, rate in [("snow", 4), ("rain", 4), ("snow", 1)]:
                    cfg = dict(
                        seed=5279,
                        region="forest",
                        season="autumn",
                        time="day",
                        weather=weather,
                        saved=bench.household(),
                    )
                    versions = [("v15", old), ("v16", new)]
                    if (rep + (weather == "rain")) % 2:
                        versions.reverse()
                    for version, origin in versions:
                        result = await bench.scenario(
                            browser, origin, cfg, rate, a.duration
                        )
                        print(
                            json.dumps(
                                dict(
                                    version=version,
                                    browser=browser.version,
                                    repeat=rep + 1,
                                    weather=weather,
                                    rate=rate,
                                    phases=result,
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
    p.add_argument("output", type=pathlib.Path)
    p.add_argument("--chromium")
    p.add_argument("--repeats", type=int, default=3)
    p.add_argument(
        "--duration", type=int, default=5000, help="Milliseconds per zoom phase"
    )
    asyncio.run(main(p.parse_args()))
