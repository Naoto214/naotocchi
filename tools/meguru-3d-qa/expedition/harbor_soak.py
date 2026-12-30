"""A ten-minute shipping-scene soak. Use the local seeded Meguru trial only."""
import argparse
import hashlib
import json
import math
import os
import re
import subprocess
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
REVISION = "613707576a6fd6a058677a80e36d90dfd288e0c0"
URL = "/index.html?scene=sea&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1"
ACTORS_READY = "window.__meguruRun?.renderer.is3D && __meguruRun.renderer.stats3d().coastArt?.state==='ready' && window.soakGL"
POSE = """where=>{
 const r=__meguruRun, s=r.world.harbour?.artStudy;
 const point=where==='market'?{x:900,z:5290}:where==='fish'?s.fishing:r.world.harbour.landing;
 r.setPlayer(point.x,point.z);r.sim.camera.yaw=where==='market'?-143*Math.PI/180:-Math.PI/2;
 r.sim.camera.pitch=where==='market'?-.055:.18;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();
 r.sim.setCameraMotion(false);
}"""
OBSERVE = """()=>{
 window.soakCounts={};window.soakLost=0;
 function walking(gl){return gl.canvas.className==='meguru-3d-canvas' && gl.canvas.closest('.mgr-wrap');}
 for(const name of ['createTexture','deleteTexture','createBuffer','deleteBuffer','createProgram','deleteProgram']){
   soakCounts[name]=0;
   const gl=WebGL2RenderingContext.prototype,fn=gl[name];
   gl[name]=function(...args){const value=fn.apply(this,args);
     if(walking(this) && (name.startsWith('create')?value:args[0]))soakCounts[name]++;
     return value;
   };
 }
 document.addEventListener('webglcontextlost',()=>{soakLost++;},true);
}"""
SNAPSHOT = """()=>{const info=soakGL.info,r=__meguruRun;return {
 region:r.world.regionId,pos:[r.player.x,r.player.z],geometries:info.memory.geometries,
 textures:info.memory.textures,programs:info.programs.length,frames:r.renderer.frames3d(),
 calls:info.render.calls,triangles:info.render.triangles,counts:{...soakCounts},contextLost:soakLost,
 dpr:soakGL.getPixelRatio(),drawingBuffer:[soakGL.domElement.width,soakGL.domElement.height]
}}"""
BEGIN = """()=>{const run=__meguruRun,begin=performance.now();let at=begin,
 frames=run.renderer.frames3d(),previous=begin,gaps=[];window.soakMinutes=[];
 function tick(t){gaps.push(t-previous);previous=t;
   if(t-at>=60000){const end=run.renderer.frames3d(),inf=soakGL.info;
     gaps.sort((a,b)=>a-b);soakMinutes.push({seconds:(t-begin)/1000,interval:(t-at)/1000,
       rendered:end-frames,fps:(end-frames)*1000/(t-at),p95Ms:gaps[Math.ceil(.95*gaps.length)-1],
       region:run.world.regionId,textures:inf.memory.textures,geometries:inf.memory.geometries,
       programs:inf.programs.length,heapBytes:performance.memory?.usedJSHeapSize??null});
     at=t;frames=end;gaps=[];}
   if(!window.soakDone)requestAnimationFrame(tick);}
 requestAnimationFrame(tick);
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--revision", default=REVISION, help="Game commit served by the local room")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--watershed", action="store_true", help="Include the continuous coast-to-summit survey")
    parser.add_argument("--towns", action="store_true", help="Walk the extended survey, shipyard and island fringe")
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    args = parser.parse_args()
    if args.towns:
        args.watershed = True
    if not 1 <= args.port <= 65535:
        parser.error("A valid loopback port is required")
    # Restrict the browser and its SwiftShader workers to two available CPUs.
    if hasattr(os, "sched_getaffinity"):
        allowed = sorted(os.sched_getaffinity(0))
        os.sched_setaffinity(0, allowed[:2])
    if not re.fullmatch(r"[0-9a-fA-F]{7,40}", args.revision):
        parser.error("Pass the commit SHA served by the local room")
    revision = subprocess.check_output(["git", "rev-parse", "--verify", args.revision + "^{commit}"],
                                       cwd=ROOT, text=True).strip()
    reference = {}
    sources=["meguru-3d.mjs","meguru.js"]
    if args.towns:
        sources.extend(["art/coast/shore-life.mjs","art/coast/pier-visitor.mjs"])
    for path in sources:
        content = subprocess.check_output(["git", "show", revision + ":" + path], cwd=ROOT)
        reference[Path(path).name] = hashlib.sha256(content).hexdigest()

    result = {"revision": revision, "watershed": args.watershed, "towns": args.towns, "crossings": [], "cycles": [], "minutes": [], "pageErrors": 0, "fishing": [], "checkedSources": []}

    def save():
        temp = args.out.with_name(args.out.name + ".tmp")
        temp.write_text(json.dumps(result, indent=2) + "\n")
        temp.replace(args.out)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                          "--enable-precise-memory-info"])
        context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1,
                                      is_mobile=True, has_touch=True, service_workers="block")
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        page.add_init_script("(" + OBSERVE + ")()")
        page.on("pageerror", lambda _: result.update(pageErrors=result["pageErrors"]+1))

        def intercept(route):
            response = route.fetch()
            source = response.body()
            filename = route.request.url.split("?")[0].split("/")[-1]
            if hashlib.sha256(source).hexdigest() != reference[filename]:
                raise RuntimeError("Local game source differs from pinned revision: " + filename)
            if filename not in result["checkedSources"]:
                result["checkedSources"].append(filename)
            if filename == "meguru-3d.mjs":
                needle = b"renderer.render(scene, camera);"
                if source.count(needle) != 1:
                    raise RuntimeError("Renderer observation hook differs")
                source = source.replace(needle, b"if(!o.home)window.soakGL=renderer; " + needle)
            route.fulfill(response=response, body=source)
        page.route(re.compile("/(?:"+"|".join(re.escape(Path(path).as_posix()) for path in sources)+r")(?:\?.*)?$"), intercept)
        query = "&coastHinterland=1" if args.watershed else ""
        if args.towns:
            query += "&coastCity=1&coastValley=1&coastRainshadow=1&coastOuterPort=1&coastShipyard=1&coastFishing=shoal"
        page.goto("http://127.0.0.1:" + str(args.port) + URL + query,wait_until="domcontentloaded")
        page.wait_for_function(ACTORS_READY, timeout=120000)
        result["renderer"] = page.evaluate("""()=>{const gl=soakGL.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
          return {browser:navigator.userAgent,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};}""")

        def act(label):
            handle=page.wait_for_function("""label=>{
              const button=document.querySelector('#mgrTalk');
              if(!button || button.disabled || button.classList.contains('hidden') || button.textContent.trim()!==label)return false;
              const at=performance.now();button.click();return at;
            }""",arg=label,timeout=40000)
            return handle.json_value()

        def snapshot():
            row = page.evaluate(SNAPSHOT)
            heap = cdp.send("Runtime.getHeapUsage")
            row["heapUsedBytes"] = heap["usedSize"]
            row["heapTotalBytes"] = heap["totalSize"]
            return row

        def move_and_turn(turn):
            pad = page.locator(".mg-pad-vector").last.bounding_box()
            x = pad["x"] + pad["width"] / 2
            y = pad["y"] + pad["height"] / 2
            position = "()=>[__meguruRun.player.x,__meguruRun.player.z]"
            before = page.evaluate(position)
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + turn * 9, y - 24, steps=2)
            page.wait_for_timeout(1100)
            page.mouse.up()
            after = page.evaluate(position)
            wrap = page.locator(".mgr-wrap").bounding_box()
            x = wrap["x"] + wrap["width"] / 2
            y = wrap["y"] + wrap["height"] / 2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + turn * 78, y - 22, steps=4)
            page.mouse.up()
            return round(math.dist(before, after), 1)

        def cross(destination):
            page.evaluate(POSE, "landing")
            began = time.monotonic()
            act(("島" if destination == "jungle" else "本土") + "行きのふねに のる")
            act("入港まで スキップ")
            act("桟橋へ おりる")
            left_deck = time.monotonic()
            wait_ms = 120000 if args.towns else 45000
            page.wait_for_function("id=>__meguruRun.renderer.is3D && __meguruRun.world.regionId===id",
                                   arg=destination, polling=200, timeout=wait_ms)
            landed = time.monotonic()
            if destination == "sea":
                page.wait_for_function(ACTORS_READY, polling=200, timeout=max(60000,wait_ms))
            result["crossings"].append({"to":destination, "boardUntilLandingInputSeconds":round(left_deck-began,2),
                                       "landingToWorldSeconds":round(landed-left_deck,2),
                                       "worldToArtSeconds":round(time.monotonic()-landed,2)})
            save()
            page.wait_for_timeout(1250)

        def market():
            page.evaluate(POSE, "market")
            page.wait_for_timeout(2200)

        def fish():
            page.evaluate(POSE, "fish")
            cast=act("釣り糸をたらす")
            attempt={"castInPageMs":cast}
            result["fishing"].append(attempt)
            try:
                reel=act("魚を引き上げる")
                attempt.update(reelInPageMs=reel,castToReelSeconds=round((reel-cast)/1000,3))
            except Exception as error:
                attempt["failed"]=str(error)
                attempt["label"]=page.locator("#mgrTalk").inner_text()
                raise
            finally:save()

        # Warm both scenes and the fishing action before the retained-heap baseline.
        fish()
        print("Warming up both ports", flush=True)
        cross("jungle")
        cross("sea")
        market()
        cdp.send("HeapProfiler.collectGarbage")
        result["baseline"] = snapshot()
        save()
        page.evaluate(BEGIN)
        began = time.monotonic()
        print("Started timed soak", flush=True)
        for cycle in range(1, 11):
            turn = 1 if cycle % 2 else -1
            market()
            distance = move_and_turn(turn)
            fish()
            cross("jungle")
            island = snapshot()
            island_walk = move_and_turn(-turn)
            cross("sea")
            market()
            remaining = began + 60 * cycle - time.monotonic()
            if remaining > 0:
                page.wait_for_timeout(remaining * 1000)
            result["cycles"].append({
                "cycle": cycle,
                "seconds": round(time.monotonic() - began, 1),
                "marketWalkUnits": distance,
                "islandWalkUnits": island_walk,
                "island": island,
                "market": snapshot(),
            })
            result["minutes"] = page.evaluate("window.soakMinutes")
            print("Returned to fish market", cycle, round(time.monotonic() - began, 1), flush=True)
            save()
        page.wait_for_function("soakMinutes.length>=10", timeout=20000)
        page.evaluate("window.soakDone=true")
        result["minutes"] = page.evaluate("window.soakMinutes")
        result["seconds"] = round(time.monotonic() - began, 1)
        result["finalBeforeGC"] = snapshot()
        cdp.send("HeapProfiler.collectGarbage")
        result["finalRetained"] = snapshot()
        save()
        context.close()
        browser.close()


if __name__ == "__main__":
    main()
