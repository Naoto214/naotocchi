"""Verify branch forecasts and tile inspection against a private exported game."""
import io
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

base = os.environ.get("NAOKORO_PREVIEW_URL", "http://127.0.0.1:8961").rstrip("/")
output = Path(__file__).resolve().parents[3] / "docs/life-sugoroku/qa/route-inspection"


def open_match(page, stage, scene):
    # The QA link creates a legal engine state and stores it under the isolated
    # QA key. Resume through the ordinary title to exercise the standalone UI.
    page.goto(f"{base}/qa/?screen={stage}-{scene}")
    frame = page.frame_locator('iframe[title="対戦盤面"]')
    frame.locator(".branch-route" if scene in ("forecast","branch") else "#board-wrap").first.wait_for()
    if scene=="inspect":
        frame.locator("#board-inspection").wait_for(state="visible")
    game_url = page.locator("iframe").get_attribute("src")
    page.goto(base + game_url)
    page.locator("#resume").tap()


def state(page):
    return page.evaluate("lifeDebug.getState()")


def save_image(name, png):
    Image.open(io.BytesIO(png)).convert("RGB").save(output / (name + ".webp"), quality=88)


def tile_center(page, node):
    return page.evaluate("""id=>{
      const svg=document.querySelector('#board-svg'),p=lifeDebug.board[id];
      const q=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());
      return {x:q.x,y:q.y};
    }""", node)


def check_board(page, stage, browser_name, capture):
    open_match(page, stage, "inspect")
    page.locator("#follow").tap()
    board=page.locator("#board-wrap")
    board.evaluate("b=>b.scrollIntoView({block:'center'})")
    before=state(page)
    node=before["players"][0]["pos"]
    label=page.evaluate("id=>lifeDebug.board[id].label",node)
    panel=page.locator("#board-inspection")
    assert panel.is_hidden()
    point=tile_center(page,node)
    page.touchscreen.tap(point["x"],point["y"])
    assert label in panel.inner_text()
    for key in ("Enter","Space"):
        other=page.locator('#board-svg [data-node="0"]')
        other.focus()
        other.press(key)
        assert page.evaluate("lifeDebug.board[0].label") in panel.inner_text()
    page.locator("#follow").tap()
    board.evaluate("b=>b.scrollIntoView({block:'center'})")
    point=tile_center(page,node)
    page.touchscreen.tap(point["x"],point["y"])
    assert label in panel.inner_text()
    assert state(page)==before
    if capture:
        # The two vertically adjacent DOM elements are captured in one frame.
        rect=page.evaluate("""()=>{
          const a=document.querySelector('#board-wrap').getBoundingClientRect(),
            b=document.querySelector('#board-inspection').getBoundingClientRect();
          return {x:a.x+scrollX,y:a.y+scrollY,width:a.width,height:b.bottom-a.top};
        }""")
        save_image(stage+"-inspect",page.screenshot(full_page=True,clip=rect))
    page.locator('#board-svg [data-node="0"]').press("Enter")
    board.evaluate("b=>b.scrollIntoView({block:'center'})")
    point=tile_center(page,node)
    old_detail=panel.inner_text()
    assert label not in old_detail
    transform=page.locator("#board-svg").evaluate("s=>s.style.transform")
    x,y=point["x"],point["y"]
    if browser_name=="chromium":
        session=page.context.new_cdp_session(page)
        for event,offset in [("touchStart",0),("touchMove",18),("touchMove",55),("touchEnd",None)]:
            touches=[] if offset is None else [{"x":x+offset,"y":y+10,"id":1}]
            session.send("Input.dispatchTouchEvent",{"type":event,"touchPoints":touches})
        session.detach()
    else:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+55,y+10,steps=5)
        page.mouse.up()
    assert page.locator("#board-svg").evaluate("s=>s.style.transform")!=transform
    assert panel.inner_text()==old_detail and state(page)==before



def check_short_roll(page, stage, capture):
    open_match(page,stage,"branch")
    before=state(page)
    assert before["pending"]["remaining"]==1
    cards=page.locator("[data-branch-to]")
    assert cards.count()==2
    for card in cards.all():
        assert card.locator("[data-step]").count()==4
        assert card.locator(".branch-landing").get_attribute("data-step")=="1"
        assert card.locator(".branch-future").count()==3
    if capture:
        save_image(stage+"-compare",page.locator(".branch-preview").screenshot(animations="disabled"))
    cards.first.locator(".branch-future [data-inspect-node]").first.press("Enter")
    assert cards.first.locator("[data-inspect-panel]").inner_text().strip()
    assert state(page)==before


def check_branch(page, stage, capture):
    open_match(page, stage, "forecast")
    before=state(page)
    assert before["phase"]=="branch" and before["pending"]["remaining"]==4
    first=22 if stage=="jungfrau" else 14
    card=page.locator(f'[data-branch-to="{first}"]')
    assert card.locator("[data-step]").count()==4
    target=card.locator("[data-inspect-node]").first
    detail=card.locator("[data-inspect-panel]")
    for action in ("tap","Enter","Space"):
        if action=="tap": target.tap()
        else: target.press(action)
        label=page.evaluate("id=>lifeDebug.board[id].label",int(target.get_attribute("data-inspect-node")))
        assert detail.is_visible() and label in detail.inner_text()
        assert target.get_attribute("aria-pressed")=="true"
        assert state(page)==before
    if stage=="jungfrau":
        assert card.locator(".branch-forecast-note").is_visible()
        ids=card.locator('[data-step="4"] [data-inspect-node]').evaluate_all("(els)=>els.map(b=>Number(b.dataset.inspectNode)).sort((a,b)=>a-b)")
        assert ids==[25,27],ids
        assert "候補" in card.locator('[data-step="4"]').inner_text()
    else:
        assert card.locator("[data-step='4'] [data-inspect-node]").count()==1
        assert not card.locator(".branch-forecast-note").count()
    if capture:
        save_image(stage+"-forecast",card.screenshot(animations="disabled"))
    for width in [320,375,390,430]:
        for size in [(width,844),(844,width)]:
            page.set_viewport_size({"width":size[0],"height":size[1]})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert card.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            assert card.locator("[data-path]").is_enabled()
    page.set_viewport_size({"width":390,"height":844})
    confirm=card.locator(f'[data-path="{first}"]')
    confirm.evaluate("b=>window.previousConfirm=b")
    confirm.tap()
    if stage=="jungfrau":
        page.wait_for_function("lifeDebug.getState().phase==='branch'&&lifeDebug.getState().players[0].pos===22")
        assert state(page)["pending"]["remaining"]==3
    else:
        page.wait_for_function("lifeDebug.getState().lastMove?.path?.join(',')==='13,14,15,16,17'")
    after=state(page)
    page.evaluate("previousConfirm.click()")
    assert state(page)==after


with sync_playwright() as pw:
    for browser_name,default in [("chromium","/usr/bin/chromium"),("webkit","/tmp/ch-webkit")]:
        browser=getattr(pw,browser_name).launch(executable_path=os.getenv(browser_name.upper()+"_PATH",default),
            args=["--no-sandbox"] if browser_name=="chromium" else [])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("response",lambda r:errors.append(str(r.status)+" "+r.url) if r.status>=400 else None)
        for stage in ["japan","jungfrau"]:
            capture=browser_name=="chromium" and os.getenv("CAPTURE")=="1"
            check_board(page,stage,browser_name,capture)
            check_short_roll(page,stage,capture)
            check_branch(page,stage,capture)
        assert not errors,errors
        print(browser_name,"both stages: tap, keyboard, drag, forecast, explicit commit, stale button and 8 layouts passed",flush=True)
        browser.close()
