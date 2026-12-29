"""Exercise actual coastal furniture with touch input and capture the resulting posture."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", required=True, help="Private coastal rehearsal with meguruEnvQA=1")
parser.add_argument("--out", required=True, type=Path)
parser.add_argument("--kind", choices=("bed", "bench", "chair", "mat", "all"), default="all")
parser.add_argument("--night", action="store_true", help="Set the game's QA sky to a clear summer night")
parser.add_argument("--households", action="store_true", help="Visit every coastal bed, changing season and sky between houses")
args = parser.parse_args()
if args.households and (args.night or args.kind not in ("bed", "all")):
    parser.error("--households covers four different skies and the bed interaction")
args.out.mkdir(parents=True, exist_ok=True)
labels = {"bed": "ねる", "bench": "ベンチに すわる", "chair": "いすに すわる", "mat": "浜辺に ねそべる"}
records = {}
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=[
        "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(**dict(pw.devices["iPhone 13"], device_scale_factor=1, service_workers="block"))
    page.set_default_timeout(270000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.coastRestTouches=0;
        document.addEventListener('pointerdown',e=>{
          if(e.isTrusted && e.pointerType==='touch')window.coastRestTouches++;
        },true);""")
    page.goto(args.url, wait_until="commit")
    page.wait_for_function("window.__meguruRun?.world?.harbour?.artStudy?.parasolSites?.length")
    if args.night:
        for name, value in (("時刻", "night"), ("季節", "summer"), ("天候", "sunny")):
            page.get_by_label(name, exact=True).select_option(value, force=True)
        page.wait_for_function("__meguruRun.renderer.soundscape()?.env.time==='night' && __meguruRun.renderer.soundscape().env.season==='summer'")
    print("coast ready",flush=True)
    if args.households:
        cases = [
            ("bed", "netHome", ("spring", "morning", "sunny")),
            ("bed", "capeHome", ("summer", "evening", "sunny")),
            ("bed", "portHome", ("autumn", "day", "rain")),
            ("bed", "warehouse", ("winter", "night", "snow")),
        ]
    else:
        cases = [(kind, None, None) for kind in labels if args.kind in (kind, "all")]
    for kind, home_id, sky in cases:
        text, capture_id = labels[kind], home_id or kind
        if sky:
            for label, value in zip(("季節", "時刻", "天候"), sky):
                page.get_by_label(label, exact=True).select_option(value, force=True)
            page.wait_for_function("""([season,time,weather])=>{
                const e=__meguruRun.renderer.soundscape().env;
                return e.season===season && e.time===time && e.weather===weather;
            }""", arg=sky)
        # Position the fixture at the start of each independent route. Interaction, orbit and exit use touch.
        page.evaluate("""([kind,id])=>{
          const r=__meguruRun,h=r.world.harbour,home=h.facilities.find(f=>f.use==='home' && (!id||f.spot===id));
          const seat=kind==='bed'?home.fixtures[0]:h.artStudy.parasolSites.map(site=>site.rest).find(s=>
            s && (kind==='mat'?!s.chair:kind==='bench'?s.bench:s.chair&&!s.bench));
          if(!seat)throw Error('No furniture of kind '+kind);
          if(kind==='bed')r.setPlayer(seat.x-seat.width/2-20,seat.z);
          else r.setPlayer(seat.x+Math.sin(seat.yaw)*(seat.depth/2+16),seat.z-Math.cos(seat.yaw)*(seat.depth/2+16));
          r.sim.setCameraMotion(false);r.sim.camera.yaw=kind==='bed'?Math.PI:-Math.PI/2;
          r.sim.camera.pitch=.055;r.sim.placeParty();
        }""", [kind,home_id])
        page.wait_for_function("t=>document.querySelector('#mgrTalk')?.textContent===t", arg=text)
        print("near",kind,text,flush=True)
        page.locator("#mgrTalk").tap(force=True)
        page.wait_for_function("""k=>{const r=__meguruRun,s=r.player.coastBedRest,i=r.renderer.char3dPresenter?.instanceOf(r.player);
          return s?.kind===k && performance.now()-s.began>650 && i?.anim.emotion===(k==='bed'?'sleeping':'normal');
        }""", arg=kind)
        if kind == "mat":
            canvas = page.locator(".mgr-wrap canvas:visible").last
            canvas.scroll_into_view_if_needed()
            box = canvas.bounding_box()
            x, y = box["x"] + box["width"]*.54, box["y"] + box["height"]*.49
            client = page.context.new_cdp_session(page)
            for step, points in (("touchStart", [{"x": x, "y": y, "id": 1}]),
                                 ("touchMove", [{"x": x+24, "y": y-25, "id": 1}]), ("touchEnd", [])):
                client.send("Input.dispatchTouchEvent", {"type": step, "touchPoints": points})
        page.wait_for_function("__meguruRun.renderer.stats3d()?.coastArt?.state==='ready'")
        scene = page.evaluate("""()=>{
          const r=__meguruRun,i=r.renderer.char3dPresenter.instanceOf(r.player),env=r.renderer.soundscape().env;
          return {species:i.tpl.id,stage:i.tpl.stage,emotion:i.anim.emotion,kind:r.player.coastBedRest.kind,
            time:env.time,season:env.season,weather:env.weather,pitch:r.sim.camera.pitch,yaw:r.sim.camera.yaw};
        }""")
        if args.night:
            assert scene["time"] == "night", scene
        page.locator(".mgr-wrap").screenshot(path=str(args.out/(capture_id+".jpg")),type="jpeg",quality=88,timeout=180000)
        page.get_by_role("button", name="おきる" if kind=="bed" else "立ちあがる", exact=True).tap(force=True)
        page.wait_for_function("!__meguruRun.player.coastBedRest&&!__meguruRun.player.coastBedRise")
        after = page.evaluate("""()=>{
          const r=__meguruRun;return {time:r.renderer.soundscape().env.time,emotion:r.renderer.char3dPresenter.instanceOf(r.player).anim.emotion};
        }""")
        assert after["time"] == scene["time"], (scene,after)
        records[capture_id] = {"rest": scene, "after": after}
        print(capture_id,records[capture_id],flush=True)
    assert not errors, errors
    records["trustedTouches"] = page.evaluate("coastRestTouches")
    (args.out/"rest.json").write_text(json.dumps(records, ensure_ascii=False, indent=2)+"\n")
    browser.close()
