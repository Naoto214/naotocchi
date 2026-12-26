"""Freeze the actual Meguru coastal camera/actor frame, then render one GLB twice."""
import argparse
import base64
import hashlib
import json
import mimetypes
import re
import subprocess
import struct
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
parser.add_argument("--webkit", help="Optional WebKit executable")
parser.add_argument("--chromium", help="Optional Chromium executable")
parser.add_argument("--seconds", type=float, default=5)
parser.add_argument("--mode", choices=["both", "capture", "compare"], default="both")
parser.add_argument("--materials", action="store_true", help="Capture the matched baked/lit pair and compare portable PBR lighting")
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
        if path in ("frame-camera.json", "frame.glb", "lit-frame-camera.json", "lit-frame.glb", "lit-baked.glb"):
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
    for name, value in [("時刻","evening"),("季節","summer"),("天候","sunny")]:
        page.get_by_label(name,exact=True).select_option(value,force=True)
    page.wait_for_function("()=>{const e=__meguruRun.renderer.soundscape().env;return e.time==='evening'&&e.season==='summer'&&e.weather==='sunny'}")
    page.evaluate("""()=>{const r=__meguruRun;r.setPlayer(900,5290);r.sim.setCameraMotion(false);
        r.player.heading=r.sim.camera.yaw=-143*Math.PI/180;r.sim.camera.pitch=-.055;r.sim.placeParty();}""")
    page.wait_for_timeout(650)
    module = (HERE / "capture.mjs").read_text().replace("export function captureFrame", "function captureFrame")
    variants = ["baked", "lit"] if args.materials else ["legacy"]
    # Both captures run synchronously within one browser frame.
    page.evaluate("""variants=>{""" + module + """
      const f=window.__engineFrame;
      window.__frames=Object.fromEntries(variants.map(v=>[v,captureFrame(f.T,f.scene,f.camera,f.renderer,v)]));
    }""", variants)
    reference = None
    for variant in variants:
        camera = page.evaluate("v=>__frames[v].camera", variant)
        if reference is not None and camera != reference:
            raise AssertionError("The two snapshots differ in pose or triangle count")
        reference = camera
        size = page.evaluate("v=>__frames[v].data.length", variant)
        filename = {"legacy": "frame.glb", "baked": "lit-baked.glb", "lit": "lit-frame.glb"}[variant]
        with (args.out / filename).open("wb") as out:
            for offset in range(0, size, 262144):
                segment = page.evaluate("""([v,o])=>{
                  const a=__frames[v].data.subarray(o,o+262144);
                  let result='';
                  for(let i=0;i<a.length;i+=8192)result+=String.fromCharCode(...a.subarray(i,i+8192));
                  return btoa(result);
                }""", [variant, offset])
                out.write(base64.b64decode(segment))
    prefix = "lit-" if args.materials else ""
    (args.out / (prefix + "frame-camera.json")).write_text(json.dumps(reference, indent=2))
    page.locator(".mgr-wrap").screenshot(path=args.out / (prefix + "game.png"), scale="css")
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

def verify_pair():
    def read(name):
        data = (args.out / name).read_bytes()
        json_size = struct.unpack_from("<I", data, 12)[0]
        doc = json.loads(data[20:20 + json_size])
        binary = memoryview(data)[28 + json_size:]
        def raw(accessor):
            view = doc["bufferViews"][doc["accessors"][accessor]["bufferView"]]
            return binary[view["byteOffset"]:view["byteOffset"] + view["byteLength"]]
        return doc, raw

    baked, baked_buffer = read("lit-baked.glb")
    lit, lit_buffer = read("lit-frame.glb")
    if len(lit["meshes"]) != len(baked["meshes"]):
        raise AssertionError("Matched GLBs differ in draw batches")
    triangles = 0
    for old, new in zip(baked["meshes"], lit["meshes"]):
        a, b = old["primitives"][0], new["primitives"][0]
        attributes = b["attributes"]
        if baked_buffer(a["indices"]) != lit_buffer(b["indices"]) or (
                baked_buffer(a["attributes"]["POSITION"]) != lit_buffer(attributes["POSITION"])):
            raise AssertionError("Position or triangle index bytes differ")
        if lit["accessors"][attributes["NORMAL"]]["count"] != lit["accessors"][attributes["POSITION"]]["count"]:
            raise AssertionError("A captured vertex is missing its normal")
        triangles += lit["accessors"][b["indices"]]["count"] // 3
    lights = lit["extensions"]["KHR_lights_punctual"]["lights"]
    return {"triangles": triangles, "batches": len(lit["meshes"]), "materials": len(lit["materials"]),
            "directionalLights": len([light for light in lights if light["type"] == "directional"]),
            "identicalPositionAndIndexBuffers": True}


def compare_lit_images():
    from PIL import Image, ImageChops, ImageDraw, ImageStat
    pictures = {}
    for engine in ["three", "babylon"]:
        for direction, suffix in [("west", ""), ("east", "-east")]:
            with Image.open(args.out / f"lit-{engine}{suffix}.png") as shot:
                pictures[engine, direction] = shot.convert("RGB")
    def difference(a, b):
        diff = ImageChops.difference(a, b)
        return round(sum(ImageStat.Stat(diff).mean) / 3, 3)
    values = {engine + "DirectionMAE": difference(pictures[engine, "west"], pictures[engine, "east"])
              for engine in ("three", "babylon")}
    if min(values.values()) < 1:
        raise AssertionError("Changing light direction did not change the rendered port")
    values.update({direction + "EngineMAE": difference(pictures["three", direction], pictures["babylon", direction])
                   for direction in ("west", "east")})
    w, h = pictures["three", "west"].size
    sheet = Image.new("RGB", (w * 2 + 18, (h + 28) * 2 + 6), "#f5f2ea")
    labels = ImageDraw.Draw(sheet)
    for row, engine in enumerate(("three", "babylon")):
        for col, direction in enumerate(("west", "east")):
            x, y = 6 + (w + 6) * col, (h + 28) * row
            title = ("Three.js" if engine == "three" else "Babylon.js") + "   /   " + direction
            labels.text((x, y + 6), title, fill="#26393d")
            sheet.paste(pictures[engine, direction], (x, y + 24))
    sheet.save(args.out / "lit-light-compare.jpg", quality=93)
    return values


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as pw:
            def open_browser():
                if args.browser == "webkit":
                    return pw.webkit.launch(executable_path=args.webkit)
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
                        if args.materials:
                            url += "&shading=lit"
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
                            prefix = "lit-" if args.materials else ""
                            page.locator("#frame").screenshot(path=args.out / (prefix + engine + ".png"), scale="css")
                            if args.materials:
                                page.evaluate("window.setFrameLight('east')")
                                page.locator("#frame").screenshot(path=args.out / ("lit-" + engine + "-east.png"), scale="css")
                                page.evaluate("window.setFrameLight('west')")
                    if args.materials:
                        page.goto(f"{base}/compare.html?bench=1&engine={engine}&shading=baked")
                        page.wait_for_function("window.readyFrame", timeout=120000)
                        baked = page.evaluate("s=>window.measureFrame(s,'still')", args.seconds)
                        if round(baked["stats"]["triangles"]) != ready["ref"]["triangles"]:
                            raise AssertionError("Baked and lit renders have different triangle counts")
                        runs["pairedBakedFull"] = baked
                        page.locator("#frame").screenshot(path=args.out / ("lit-baked-" + engine + ".png"), scale="css")
                    report["engines"][engine] = runs
                    browser.close()
                    print(engine, report["engines"][engine], flush=True)
                if args.materials:
                    report["scope"] = "Frozen real port, glTF metallic-roughness and punctual lights, fixed/orbit camera"
                    report["matchedGeometry"] = verify_pair()
                    report["pixels"] = compare_lit_images()
                (args.out / ("lit-report.json" if args.materials else "report.json")).write_text(json.dumps(report, indent=2))
    finally:
        server.shutdown()
if __name__ == "__main__":
    main()
