"""Verify map touch events, duplicate controls and turn timers on a served build."""
import os
import sys

from playwright.sync_api import sync_playwright

base = sys.argv[1].rstrip("/")
stage = sys.argv[2] if len(sys.argv) > 2 else "jungfrau"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 780}, has_touch=True)
    failures = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.on("console", lambda msg: failures.append(msg.text) if "Board command failed" in msg.text else None)
    page.goto(f"{base}/prototypes/life-sugoroku/?stage={stage}&qa=1")
    page.locator("#new").tap()
    page.locator("#start").tap()
    board = page.locator("#board-wrap")
    revision = page.evaluate("lifeDebug.getState().revision")
    for control in ["#overview", "#follow", "#zoomin", "#zoomout"]:
        page.locator(control).tap()
        board.tap(position={"x": 24, "y": 24})
        assert page.locator("#notice").inner_text() == "", control
        assert page.evaluate("lifeDebug.getState().revision") == revision

    # Restore an older inventory, then exercise the one-item-per-turn gate.
    page.evaluate("""() => {
      const state = lifeDebug.getState();
      state.players[0].items = ['clock','seed','seed'];
      lifeDebug.setState(state);
    }""")
    page.locator("#inventory").tap()
    assert not page.locator('button[data-item="clock"]').count()
    first_seed = page.locator('button[data-item="seed"]').first
    first_seed.evaluate("el => window.previousSeed = el")
    first_seed.tap()
    page.evaluate("previousSeed.click()")
    remaining = page.locator('button[data-item="seed"]')
    assert remaining.is_disabled()
    remaining.dispatch_event("click")
    assert page.evaluate("lifeDebug.getState().players[0].uses.seed") == 1
    assert page.locator("#notice").inner_text() == ""
    revision = page.evaluate("lifeDebug.getState().revision")

    # Hold onto the old DOM control, as with an already queued click.
    page.evaluate("window.previousRoll = document.querySelector('#roll')")
    page.locator("#roll").tap()
    page.evaluate("previousRoll.click()")
    assert page.evaluate("lifeDebug.getState().revision") == revision + 1
    board.tap(position={"x": 24, "y": 24})
    assert page.locator("#notice").inner_text() == ""

    # Tapping the board while the result settles must leave the timer running.
    page.locator("#dice-stop").tap()
    board.tap(position={"x": 24, "y": 24})
    page.wait_for_function("lifeDebug.getState().phase !== 'dice'", timeout=6000)
    assert page.locator("#notice").inner_text() == ""
    assert not failures, failures
    print("Map taps, camera buttons, repeated roll and dice timer passed", stage)
