"""Reproduce a stale DOM label at the live market door and check both shelves."""

import argparse
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:3518')
    parser.add_argument('--webkit', type=Path)
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('This diagnostic uses the local trial.')
    url = (args.base.rstrip('/') + '/expedition/index.html?scene=market&meguru3d=1'
           '&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1')

    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=str(args.webkit) if args.webkit else None)
        page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block'))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url, wait_until='domcontentloaded', timeout=180000)
        page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'", timeout=180000)
        points = page.evaluate("""() => {
            const {world} = __meguruRun;
            const hall = world.harbour.facilities.find(f => f.use === 'fish');
            const gate = world.spots.find(spot => spot.id === 'port');
            const front = hall.z - hall.depth / 2;
            const [fish, crate] = hall.fixtures;
            return [
                ['outdoorGate', gate.x, gate.z, '川沿いに街へ向かう'],
                ['doorOutside', hall.doorX, front - 55, null],
                ['doorInside', hall.doorX, front + 3, null],
                ['roundTripEnd', 1228.2707318860132, 4912.41889841922, null],
                ['roomCenter', hall.x + 5, hall.z, null],
                ['fishShelf', fish.x - 90, fish.z, hall.exhibits[0][0]],
                ['crateShelf', crate.x + 85, crate.z, hall.exhibits[1][0]],
                ['exit', hall.doorX, front - 55, null]
            ];
        }""")
        action = page.locator('#mgrTalk')
        for name, x, z, expected in points:
            page.evaluate("""async ([x,z]) => {
                __meguruRun.setPlayer(x,z);
                for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
            }""", [x, z])
            visible = action.inner_text().strip() if action.is_visible() else None
            assert visible == expected, (name, expected, visible)
            # The outdoor label can survive in the hidden node. Its presence inside
            # the market is only a bug if a player can actually see the action.
            if name == 'roundTripEnd':
                gate = page.evaluate('() => __meguruRun.sim.gateHere()?.action || null')
                assert gate is None, (name, gate)
            print(name, visible)
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    main()
