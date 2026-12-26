"""Exercise the published private room without supplying a credential to Playwright."""
import argparse
import asyncio
import json
import os
import sys
from urllib.parse import urlsplit
from collections import Counter

from check_private_room import HOST, PATH, read_keys, read_site

ORIGIN = 'https://' + HOST


async def exercise(key, chromium, with_engines):
    # Browser debug transports, recordings and request headers never receive the key.
    from playwright.async_api import async_playwright

    failures = Counter()
    stage = "browser"

    async def serve_trial(route):
        url = urlsplit(route.request.url)
        if url.scheme != 'https' or url.netloc != HOST:
            return await route.continue_()
        if route.request.method != 'GET':
            return await route.abort()
        path = url.path + ('?' + url.query if url.query else '')
        try:
            status, headers, body = await asyncio.to_thread(read_site, path, key)
            if status != 200:
                failures[str(status)] += 1
                return await route.fulfill(status=502, body=b'')
            await route.fulfill(status=200, body=body, content_type=headers.get_content_type())
        except Exception:
            failures['transport'] += 1
            await route.abort()

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=chromium, args=['--enable-unsafe-swiftshader'])
        context = await browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
        await context.route('**/*', serve_trial)
        page = await context.new_page()
        page.set_default_timeout(90000)
        async def enter(link, condition, compare_art=False):
            nonlocal stage
            stage = 'open-room'
            await page.goto(ORIGIN + PATH, wait_until='domcontentloaded', timeout=120000)
            if compare_art:
                stage = 'market-images'
                for plate in ('previous', 'concept', 'current'):
                    await page.locator(f'label[for="market-{plate}"]').click()
                    image = page.locator('.market-frames img:visible')
                    await image.wait_for()
                    if await image.get_attribute('class') != plate:
                        raise AssertionError()
                    await page.wait_for_function(
                        "p => document.querySelector('.market-frames img.'+p).naturalWidth > 500", arg=plate)
                print(json.dumps({'marketPlates': 3}), flush=True)
            stage = 'select-entry'
            await page.get_by_role('link', name=link, exact=True).first.click()
            stage = 'load-scene'
            await page.wait_for_function(condition, timeout=150000)
        try:
            await enter('魚市場から歩く', "window.__meguruRun?.renderer?.stats3d?.()?.coastArt?.state==='ready' && __meguruRun.renderer.stats3d().panorama", compare_art=True)
            stage = 'photograph'
            await page.get_by_role('button', name='浜の写真帳', exact=True).click()
            await page.get_by_role('button', name='この景色を撮る').click()
            await page.wait_for_function("""document.querySelector('[download$=".jpg"]')?.href.startsWith('data:image/jpeg;base64,')""")
            print(json.dumps({'market': 'ready', 'photograph': 'saved'}), flush=True)
            await enter('以前の森の調査地を歩く', 'window.__meguruRun?.renderer?.is3D && __meguruRun.world.expeditionWetland')
            print(json.dumps({'wetland': 'ready'}), flush=True)
            await enter('雪山から港へ下る',
                        "window.__meguruRun?.world?.hinterland && Math.abs(__meguruRun.player.z-8855)<14")
            print(json.dumps({'snowRidge': 'ready'}), flush=True)
            await enter('外港案を市場から歩く',
                        "window.__meguruRun?.world?.harbour?.fishingPier && __meguruRun.renderer.frames3d()>2")
            print(json.dumps({'outerPort': 'ready'}), flush=True)
            if with_engines:
                triangle_count = None
                for engine in ('three', 'babylon'):
                    stage = 'engine-' + engine
                    await page.goto(ORIGIN + '/engine-frame/?shading=lit&engine=' + engine,
                                    wait_until='domcontentloaded', timeout=120000)
                    await page.wait_for_function('window.readyFrame?.stats?.triangles > 0', timeout=150000)
                    triangles = await page.evaluate('window.readyFrame.stats.triangles')
                    if triangle_count is not None and triangles != triangle_count:
                        raise AssertionError()
                    triangle_count = triangles
                    canvas = page.locator('#frame')
                    west = await canvas.screenshot()
                    await page.locator('#light').select_option('east')
                    east = await canvas.screenshot()
                    if west == east:
                        raise AssertionError()
                    resources_local = await page.evaluate('''() => performance.getEntriesByType('resource')
                        .every(r => new URL(r.name).origin === location.origin)''')
                    if not resources_local:
                        raise AssertionError()
                    print(json.dumps({'engine': engine, 'triangles': triangles, 'lightChanged': True}), flush=True)
        except Exception:
            print(json.dumps({'stage': stage, 'httpFailures': dict(failures)}), flush=True)
            raise
        await browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', default=None)
    parser.add_argument('--with-engines', action='store_true', help='also verify matching port geometry and directional light')
    args = parser.parse_args()
    os.environ.pop('DEBUG', None)
    os.environ.pop('PWDEBUG', None)
    try:
        key = read_keys()['new']
        if not isinstance(key, str) or not key:
            raise ValueError()
        asyncio.run(exercise(key, args.chromium, args.with_engines))
    except Exception:
        sys.exit('Private walk verification did not complete.')
