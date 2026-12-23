"""Run against a local repository or standalone export served over HTTP."""
import argparse
import os

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("base", help="Root URL of the served game")
parser.add_argument("ids", nargs="*", help="Defaults to both complete tournament pools")
args = parser.parse_args()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 740})
    page.goto(args.base.rstrip("/") + "/prototypes/life-sugoroku/v4.html")
    games = page.evaluate("""async () => {
      const { mountOfficialFrame } = await import('./official-host-v4.js');
      const { POOLS } = await import('./tournament-v4.mjs');
      document.body.innerHTML = '<main></main>';
      window.prepare = async () => {
        window.host?.destroy();
        window.snapshot = window.failure = null;
        window.host = await mountOfficialFrame(document.querySelector('main'), {
          onError: message => window.failure = message,
          onSnapshot: update => window.snapshot = update
        });
        await host.ready;
      };
      return Object.values(POOLS).flat();
    }""")
    page.evaluate("prepare()")
    game_frame = page.frames[-1]
    assert not game_frame.locator(".qk-timebar").count()
    page.evaluate("host.start({gameId:'flee', seed:81, cpu:false})")
    game_frame.locator(".actor-legend").wait_for()
    page.wait_for_function("window.snapshot?.frame >= 30")
    field = game_frame.locator("canvas.mg-canvas").bounding_box()
    x, y = field["x"] + field["width"] / 2, field["y"] + field["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 70, steps=4)
    page.mouse.up()
    game_frame.locator(".qk-flash.ok").wait_for(timeout=1800)

    for game in args.ids or games:
        assert game in games, game
        page.evaluate("prepare()")
        page.evaluate("""async id => {
          await host.start({gameId:id, seed:81, cpu:true});
          host.speed(60);
        }""", game)
        page.wait_for_function("window.snapshot?.done || window.failure", timeout=120000)
        error, result = page.evaluate("[window.failure, window.snapshot]")
        assert not error, (game, error)
        assert result["done"] and 0 <= result["score"] <= 100, (game, result)
        print(game, result["score"], flush=True)
