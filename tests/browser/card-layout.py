"""Run with Playwright for Python and its browsers against a running game URL.

    python tests/browser/card-layout.py http://localhost:3000/
"""
import argparse
import os

from playwright.sync_api import sync_playwright


# Check the rendered text, including wrapped text nodes inside nested labels.
CHECK_ROWS = """grid => {
  const cards = Array.from(grid.children);
  const rects = cards.map(card => card.getBoundingClientRect());
  return cards.flatMap((card, i) => {
    const rect = rects[i];
    const id = card.dataset.id;
    if (i % 2 && (rect.top !== rects[i-1].top || rect.height !== rects[i-1].height))
      return [id + ': unequal row'];
    if (i >= 2 && rect.top < rects[i-2].bottom) return [id + ': overlaps previous row'];
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue;
      range.selectNodeContents(walker.currentNode);
      for (const line of range.getClientRects()) {
        if (line.width && (line.left < rect.left - 0.5 || line.right > rect.right + 0.5 ||
            line.top < rect.top - 0.5 || line.bottom > rect.bottom + 0.5))
          return [id + ': text outside card'];
      }
    }
    return [];
  });
}"""


def check(page):
    for grid_id in ['travelRegionGrid', 'travelSpecialGrid']:
        grid = page.locator('#' + grid_id)
        assert grid.locator('.travel-card').count() >= 2
        errors = grid.evaluate(CHECK_ROWS)
        assert not errors, errors


def exercise(browser, device, url):
    page = browser.new_page(**device, locale='ja-JP')
    page.add_init_script("""localStorage.setItem('naotocchi-save-v1', JSON.stringify({
        schemaVersion: 5, stage: 'growing', speciesLine: 'cat', regionId: 'sea',
        maxSodachi: 90, sodachi: 90, lifetime: {regionsVisited: ['mountain','jungle','desert']}
    }))""")
    page.goto(url, wait_until='domcontentloaded')
    page.locator('#travelBtn').click()
    target = page.locator('.travel-card[data-id="memory_lake"]')
    target.wait_for()
    page.evaluate('document.fonts.ready')
    for width, height in [(320, 568), (375, 667), (390, 844), (393, 852),
                          (430, 932), (844, 390), (1024, 768), (375, 667)]:
        page.set_viewport_size(dict(width=width, height=height))
        check(page)
    initial_height = target.bounding_box()['height']
    target.locator('.travel-card-lines span').last.evaluate(
        "el => el.textContent += '長い説明文'.repeat(50) + 'A'.repeat(80)")
    check(page)
    assert target.bounding_box()['height'] > initial_height
    target.scroll_into_view_if_needed()
    target.click()
    page.locator('#travelOverlay').wait_for(state='hidden')
    page.locator('#travelBtn').click()
    assert target.is_disabled()
    page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('url')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        device = playwright.devices['iPhone 13'].copy()
        device.pop('default_browser_type', None)
        for engine in [playwright.webkit, playwright.chromium]:
            options = {}
            if engine.name == 'chromium' and os.environ.get('CHROMIUM_PATH'):
                options['executable_path'] = os.environ['CHROMIUM_PATH']
            browser = engine.launch(**options)
            exercise(browser, device, args.url)
            browser.close()
            print(engine.name, 'card layout passed', flush=True)
