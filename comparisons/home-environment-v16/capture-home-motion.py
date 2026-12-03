"""Record native-speed, 1x phone views from a private comparison Site checkout.

Usage: python capture-home-motion.py SITE/dist OUTPUT [--edition polished16]
Requires Python Playwright, Chromium, and ffmpeg. OUTPUT is private QA material.
"""
import argparse
import asyncio
import json
import mimetypes
from pathlib import Path
import subprocess
from urllib.parse import unquote, urlencode, urlsplit

from playwright.async_api import async_playwright

REGIONS = "home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake".split()
SEASONS = "spring summer autumn winter".split()
WEATHER = "sunny cloudy rain snow".split()
HOURS = "morning day evening night".split()
# Calm river, rainy pavement, starlight, blowing sand, and sheltered indoor light.
SCENES = [
    ("home", "spring", "morning", "sunny", ''),
    ("forest", "summer", "night", "sunny", ''),
    ("river_lake", "summer", "day", "sunny", ''),
    ("city", "autumn", "evening", "rain", 1),
    ("countryside", "summer", "day", "sunny", 1.45),
    ("mountain", "spring", "morning", "cloudy", ''),
    ("snow", "winter", "day", "snow", 1.45),
    ("sea", "summer", "evening", "sunny", 1),
    ("jungle", "summer", "morning", "rain", 1),
    ("desert", "summer", "day", "sunny", 1.45),
    ("deepsea", "winter", "night", "sunny", ''),
    ("star_stop", "winter", "night", "sunny", ''),
    ("memory_lake", "spring", "morning", "sunny", .22),
]


async def capture(args):
    base = args.site.resolve()
    args.out.mkdir(exist_ok=True, parents=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=args.chromium)
        try:
            for region, season, time, weather, wind in SCENES:
                folder = args.out / region
                folder.mkdir(exist_ok=True)
                if (folder / 'condition.json').exists():
                    continue
                size = {'width': 390, 'height': 844}
                ctx = await browser.new_context(viewport=size, is_mobile=True, has_touch=True,
                                                record_video_dir=folder, record_video_size=size)
                page = await ctx.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))

                async def assets(route):
                    u = urlsplit(route.request.url)
                    f = (base / unquote(u.path).lstrip('/')).resolve()
                    if u.hostname != 'trial.test' or not f.is_relative_to(base) or not f.is_file():
                        await route.abort()
                    else:
                        await route.fulfill(path=str(f), content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')

                await page.route('**/*', assets)
                await page.add_init_script("""window.lastSeasonalDraw = '';
                const original = CanvasRenderingContext2D.prototype.drawImage;
                CanvasRenderingContext2D.prototype.drawImage=function(image,...rest){
                    if(image instanceof HTMLImageElement && image.src.includes('/assets/home-seasons/'))
                        window.lastSeasonalDraw=image.src;
                    return original.call(this,image,...rest);
                };""")
                state = dict(region=region, season=season, time=time, weather=weather, wind=wind, count=4, zoom=1, seed=214, fit="direct")
                fixture = '-'.join(map(str, [4, REGIONS.index(region), SEASONS.index(season), WEATHER.index(weather), HOURS.index(time), 6]))
                await page.goto(f'https://trial.test/{args.edition}/index.html?{urlencode(state)}#gE-{fixture}', wait_until='domcontentloaded')
                suffix=f'/{season}/{region}-{time}.webp'
                await page.wait_for_function('s=>window.lastSeasonalDraw.endsWith(s) && window.NaotocchiHomeZoom?.state()?.zoom===1', arg=suffix, timeout=60000)
                await page.wait_for_timeout(2500)
                jpeg = await page.screenshot(type='jpeg', quality=92)
                (folder / 'normal.jpg').write_bytes(jpeg)
                await page.wait_for_timeout(4200)
                result = await page.evaluate("""()=>({width:innerWidth,height:innerHeight,
                    zoom:NaotocchiHomeZoom.state().zoom, performance:window.NaotocchiEnvironmentStats,scene:lastSeasonalDraw})""")
                video = Path(await page.video.path())
                await ctx.close()
                if errors or result['zoom'] != 1:
                    raise RuntimeError((region,errors,result))
                subprocess.run(['ffmpeg','-y','-loglevel','error','-sseof','-4','-i',str(video),
                                '-an','-c:v','libx264','-threads','2','-preset','fast','-crf','19',
                                '-pix_fmt','yuv420p','-movflags','+faststart',str(folder/'view.mp4')],check=True)
                video.unlink()
                (folder/'condition.json').write_text(json.dumps({**state,**result}, indent=2))
                print(region, result['performance'],flush=True)
        finally:
            await browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--edition',default='polished16')
    parser.add_argument('--chromium',default='/usr/bin/chromium')
    asyncio.run(capture(parser.parse_args()))
