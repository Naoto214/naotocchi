"""Measure the actual walking renderer in a locally seeded sea playroom."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

POSES = {
    "market": [900, 5290, -143, -.055],
    "jetty": [310, 4700, 71, .04],
    "arch": [850, 7350, -36, .04],
}
PLACE = """([x,z,yaw,pitch])=>{
  const r=window.__meguruRun;
  r.setPlayer(x,z);
  r.sim.camera.yaw=yaw*Math.PI/180;
  r.sim.camera.pitch=pitch;
  r.player.heading=r.sim.camera.yaw;
  r.sim.placeParty();
  r.sim.setCameraMotion(false);
}"""
METER = """([ms,motion])=>new Promise(done=>{
  const run=window.__meguruRun, renderer=run.renderer;
  const camera=run.sim.camera,yaw=camera.yaw,pitch=camera.pitch;
  let start,prev,frames;
  const gaps=[];
  function sample(t){
    if(prev!==undefined)gaps.push(t-prev);
    else{start=t;frames=renderer.frames3d();}
    prev=t;
    const phase=Math.min(1,(t-start)/ms)*Math.PI*2;
    if(motion==='turn'){
      camera.yaw=yaw+.65*Math.sin(phase);
      camera.pitch=pitch+.12*Math.sin(phase*2);
    }
    if(t-start<ms){requestAnimationFrame(sample);return;}
    const seconds=(t-start)/1000,s=renderer.stats3d();
    if(!renderer.is3D || !s || renderer.frames3d()===frames){done(null);return;}
    gaps.sort((a,b)=>a-b);
    done({seconds,frames:renderer.frames3d()-frames,p95Ms:gaps[Math.ceil(gaps.length*.95)-1],
      calls:s.calls,triangles:s.triangles,dpr:s.pixelRatio,textures:s.textures});
  }
  requestAnimationFrame(sample);
})"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, required=True, help="Local auto-enter sea fixture")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--seconds", type=float, default=4)
    parser.add_argument("--motion", choices=["fixed", "turn"], default="fixed")
    parser.add_argument("--poses", choices=list(POSES), nargs="+", default=list(POSES))
    args = parser.parse_args()
    if not 1 <= args.port <= 65535 or args.seconds <= 0:
        parser.error("Provide a local port and a positive sample duration")
    base = (f"http://127.0.0.1:{args.port}/index.html?scene=sea&meguru3d=1"
            "&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1")
    modes = {"whole": "&coastSurface=whole", "visible": "", "atlas": "&coastSky=atlas"}
    rows = []
    with sync_playwright() as p:
        browser = p.webkit.launch()
        for iteration, order in enumerate([list(modes), list(reversed(modes))], 1):
            for mode in order:
                options = dict(p.devices["iPhone 13"], device_scale_factor=1, service_workers="block")
                page = browser.new_page(**options)
                page.goto(base + modes[mode], wait_until="domcontentloaded")
                page.wait_for_function("""window.__meguruRun?.renderer.is3D &&
                  __meguruRun.renderer.stats3d().coastArt?.state==='ready' &&
                  __meguruRun.renderer.stats3d().panorama===true &&
                  performance.getEntriesByType('resource').some(r=>r.name.includes('/sand.webp'))""",
                                       timeout=120000)
                page.evaluate("""() => {
                  __meguruRun.renderer.setAdaptiveDpr(false);
                  for (const [label,value] of [['時刻','evening'],['季節','summer'],['天候','sunny']]) {
                    const select=document.querySelector('select[aria-label="'+label+'"]');
                    select.value=value;
                    select.dispatchEvent(new Event('change'));
                  }
                }""")
                for pose in args.poses:
                    page.evaluate(PLACE, POSES[pose])
                    page.wait_for_timeout(1800)
                    result = page.evaluate(METER, [1000 * args.seconds, args.motion])
                    if result is None:
                        raise RuntimeError(f"3D frame missing for {mode}/{pose}")
                    rows.append(dict(iteration=iteration, mode=mode, pose=pose, motion=args.motion, **result))
                page.close()
                print(f"Completed pass {iteration}, {mode}", flush=True)
        browser.close()
    args.out.write_text(json.dumps({"platform": "Linux WebKit, simulated iPhone 13 layout, DPR 1",
                                    "samples": rows}, indent=2) + "\n")


if __name__ == "__main__":
    main()
