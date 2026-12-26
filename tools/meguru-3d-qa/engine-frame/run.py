"""Freeze the actual Meguru coastal camera/actor frame, then render one GLB twice."""
import argparse
import base64
import hashlib
import json
import mimetypes
import re
import subprocess
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
HASHES = {
    "babylon.js": "420088fc4c31c22591703ce207c7736f15419faa556b0678d28f71dbf7ea523a",
    "loaders.js": "02a6782cf71693218165ae87b114697a74b9cb081c8123e3fcc310e159598d6c",
}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--out", required=True, type=Path)
parser.add_argument("--runtime-dir", type=Path)
parser.add_argument("--game-url", help="Optional already-seeded local Meguru playroom")
parser.add_argument("--browser", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--chromium", help="Optional Chromium executable")
parser.add_argument("--seconds", type=float, default=5)
parser.add_argument("--mode", choices=["both", "capture", "compare"], default="both")
args = parser.parse_args()
args.out.mkdir(exist_ok=True, parents=True)
if args.mode != "capture":
    for file, expected in HASHES.items():
        if not args.runtime_dir or hashlib.sha256((args.runtime_dir / file).read_bytes()).hexdigest() != expected:
            parser.error("Provide the pinned Babylon 7.54.3 runtime as described in README.md")
if args.game_url and urlsplit(args.game_url).hostname not in {"127.0.0.1", "localhost"}:
    parser.error("Use a localhost game for instrumentation")

class LocalFiles(BaseHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlsplit(self.path).path).lstrip("/")
        root = ROOT
        if path in ("frame-camera.json", "frame.glb"):
            root = args.out
        elif path == "compare.html":
            root = HERE
        elif path.startswith("runtime/") and path[8:] in HASHES:
            root, path = args.runtime_dir, path[8:]
        file = (root / path).resolve()
        if not file.is_relative_to(root.resolve()) or not file.is_file():
            return self.send_error(404)
        body = file.read_bytes()
        kind = "text/javascript" if file.suffix in (".js", ".mjs") else mimetypes.guess_type(file.name)[0]
        self.send_response(200)
        self.send_header("Content-Type", kind or "application/octet-stream")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args):
        pass

def save_fixture():
    js = """
      const {harness}=require('./tests/helpers/runtime-harness.cjs');
      const h=harness({deterministic:true,fullDisplay:true}), s=h.api.state();
      Object.assign(s,{stage:'growing',speciesLine:'dog',ageTicks:600,isSleeping:false,isSick:false,energy:100,health:100,hunger:85,happiness:90,regionId:'sea'});
      Object.assign(s.lifetime,{regionsVisited:['home','sea'],timeMode:'evening',weatherMode:'sunny',seasonMode:'summer',soundBgm:false,soundAmbience:false});
      process.stdout.write(JSON.stringify(s));
    """
    return subprocess.check_output(["node", "-e", js], cwd=ROOT, text=True)

def capture(page, base):
    # Test-side interception. Production assets and save format never change.
    needle = "renderer.render(scene, camera);"
    hook = "window.__engineFrame = {T:THREE,scene,camera,renderer}; "
    def patch(route):
        response = route.fetch()
        source = response.text()
        if source.count(needle) != 1:
            raise AssertionError("Meguru renderer hook changed")
        route.fulfill(response=response, body=source.replace(needle, hook + needle))
    page.route(re.compile(r"/meguru-3d\.mjs(?:\?.*)?$"), patch)
    if args.game_url:
        page.goto(args.game_url, wait_until="domcontentloaded")
    else:
        value = json.dumps(save_fixture())
        page.add_init_script("localStorage.setItem('naotocchi-save-v1'," + value + ")")
        page.goto(base + "/index.html?meguru3d=1&coastArt=B&harborLife=1&seaScenery=1&meguruEnvQA=1", wait_until="domcontentloaded")
        page.locator("#travelBtn").click()
        page.locator("#meguruEnterBtn").click()
    page.wait_for_function("window.__engineFrame && window.__meguruRun?.renderer.stats3d().coastArt?.state==='ready' && __meguruRun.renderer.stats3d().panorama", timeout=120000)
    page.evaluate("""()=>{const r=__meguruRun;r.setPlayer(900,5290);r.sim.setCameraMotion(false);
        r.player.heading=r.sim.camera.yaw=-143*Math.PI/180;r.sim.camera.pitch=-.055;r.sim.placeParty();}""")
    page.wait_for_timeout(650)
    module = (HERE / "capture.mjs").read_text().replace("export function captureFrame", "function captureFrame")
    page.evaluate("""()=>{""" + module + """
      const f=window.__engineFrame;window.__captureResult=captureFrame(f.T,f.scene,f.camera,f.renderer);}""")
    camera = page.evaluate("window.__captureResult.camera")
    size = page.evaluate("window.__captureResult.data.length")
    with (args.out / "frame.glb").open("wb") as out:
        for offset in range(0, size, 65536):
            segment = page.evaluate("""o=>{const a=__captureResult.data.subarray(o,o+65536);
               let s='';for(const b of a)s+=String.fromCharCode(b);return btoa(s);}""", offset)
            out.write(base64.b64decode(segment))
    (args.out / "frame-camera.json").write_text(json.dumps(camera, indent=2))
    page.locator(".mgr-wrap").screenshot(path=args.out / "game.png", scale="css")
    print("Exported", camera["draws"], "batches,", camera["triangles"], "triangles,", size, "GLB bytes", flush=True)

def browser_pss_mib():
    """Linux proportional resident size of this run's browser processes."""
    try:
        import psutil
    except ImportError:
        return None
    names = {"MiniBrowser", "WPEWebProcess", "WPENetworkProcess", "WPEGPUProcess",
             "chromium", "chrome", "headless_shell", "chrome-headless-shell"}
    total = 0
    for process in psutil.Process().children(recursive=True):
        try:
            if process.name() in names:
                total += getattr(process.memory_full_info(), "pss", 0)
        except psutil.Error:
            pass
    return round(total / 1048576, 1) if total else None

def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as pw:
            def open_browser():
                if args.browser == "webkit":
                    return pw.webkit.launch()
                return pw.chromium.launch(executable_path=args.chromium, args=["--enable-unsafe-swiftshader"])
            if args.mode != "compare":
                browser = open_browser()
                page = browser.new_page(**pw.devices["iPhone 13"], service_workers="block")
                capture(page, base)
                browser.close()
            if args.mode != "capture":
                report = {"browser": args.browser, "scope": "fixed geometry, fixed or orbit camera", "engines": {}}
                for engine in ["three", "babylon"]:
                    browser = open_browser()
                    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, service_workers="block")
                    page.on("pageerror", lambda e: print("PAGE ERROR:", e, flush=True))
                    runs = {}
                    for quality in ("full", "compact"):
                        url = f"{base}/compare.html?bench=1&engine={engine}&quality={quality}"
                        page.goto(url, wait_until="domcontentloaded")
                        page.wait_for_function("window.readyFrame", timeout=120000)
                        ready = page.evaluate("window.readyFrame")
                        timings = {}
                        for motion in ("still", "orbit"):
                            sample = page.evaluate("([s,m])=>window.measureFrame(s,m)", [args.seconds, motion])
                            if round(sample["stats"]["triangles"]) != ready["ref"]["triangles"]:
                                raise AssertionError(f"{engine} triangle count differs in {quality}/{motion}")
                            timings[motion] = sample
                        runs[quality] = {"width": ready["renderWidth"], "height": ready["renderHeight"],
                                         "initialMs": ready["initialMs"], "browserPssMiB": browser_pss_mib(),
                                         "samples": timings}
                        if quality == "full":
                            page.locator("#frame").screenshot(path=args.out / (engine + ".png"), scale="css")
                    report["engines"][engine] = runs
                    browser.close()
                    print(engine, report["engines"][engine], flush=True)
                (args.out / "report.json").write_text(json.dumps(report, indent=2))
    finally:
        server.shutdown()
if __name__ == "__main__":
    main()
