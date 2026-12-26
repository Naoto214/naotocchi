"""Capture the same playable market in four seasons using the game's QA controls."""
import argparse
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

from surface_benchmark import PLACE, POSES


CONDITIONS = [
    ("春の朝", "spring", "morning", "sunny"),
    ("夏の夕方", "summer", "evening", "sunny"),
    ("秋の雨", "autumn", "day", "rain"),
    ("冬の夜", "winter", "night", "snow"),
]


def capture(page, label, season, time, weather):
    for name, value in (("時刻", time), ("季節", season), ("天候", weather)):
        page.get_by_label(name, exact=True).select_option(value, force=True)
    page.evaluate(PLACE, POSES["market"])
    page.wait_for_function("""([season,time,weather])=>{
        const env=__meguruRun.renderer.soundscape().env;
        return env.season===season && env.time===time && env.weather===weather;
    }""", arg=[season, time, weather])
    frames = page.evaluate("__meguruRun.renderer.frames3d()")
    page.wait_for_function("start=>__meguruRun.renderer.frames3d()>=start+12", arg=frames)
    data = page.evaluate("""()=>{
        const r=__meguruRun,s=r.renderer.soundscape(),v=r.sim.view();
        return {x:r.player.x,z:r.player.z,yaw:v.camera.yaw,pitch:v.camera.pitch,
            env:s.env,wind:s.air.wind,rain:s.air.rain};
    }""")
    picture = page.locator(".mgr-wrap").screenshot()
    return label, Image.open(io.BytesIO(picture)).convert("RGB"), data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, required=True, help="Local packaged trial-room port")
    parser.add_argument("--checkout", action="store_true", help="Use the locally seeded game checkout")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--webkit", help="Optional local WebKit executable")
    parser.add_argument("--font", default="NotoSansCJK-Regular.ttc", help="Japanese TrueType or TTC font")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=args.webkit)
        page = browser.new_page(**pw.devices["iPhone 13"])
        page.on("pageerror", lambda error: errors.append(str(error)))
        base=f"http://127.0.0.1:{args.port}"
        if args.checkout:
            scene="/index.html?scene=sea&meguru3d=1&meguruEnvQA=1&coastArt=B&harborLife=1&coastHinterland=1&seaScenery=1"
            page.goto(base+scene, wait_until="domcontentloaded")
        else:
            page.goto(base+"/expedition/", wait_until="domcontentloaded")
            page.get_by_role("link", name="魚市場から歩く", exact=True).click()
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",
                               timeout=150000)
        frames = [capture(page, *condition) for condition in CONDITIONS]
        browser.close()
    if errors:
        raise RuntimeError(errors)
    gallery = Image.new("RGB", (1024, 1072), "#f5f1e6")
    draw = ImageDraw.Draw(gallery)
    font = ImageFont.truetype(args.font, 25)
    observations = {}
    for index, (label, picture, data) in enumerate(frames):
        x, y = 512 * (index % 2), 536 * (index // 2)
        picture.thumbnail((500, 486), Image.Resampling.LANCZOS)
        gallery.paste(picture, (x + (512 - picture.width) // 2, y + 44))
        draw.text((x + 9, y + 4), label, fill="#304743", font=font)
        observations[label] = data
    gallery.save(args.out / "market-seasons.jpg", quality=92)
    (args.out / "market-seasons.json").write_text(json.dumps(observations, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
