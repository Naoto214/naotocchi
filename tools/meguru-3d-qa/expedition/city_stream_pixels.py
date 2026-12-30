"""Compare the full play frame with the eager city and streamed city in the same scene."""
import argparse
import base64
import json
import subprocess
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BASELINE = 'bc8f7ce2'
POSES = [('fishmarket', 7), ('inland-city-bakery', 132), ('inland-city-eastbank', -68), ('inland-city-station', 11)]
FRAME = """() => {
  const { scene, renderer, camera, player } = window.cityShot;
  const { referenceScene } = window.cityControl;
  const real = scene.children.filter(mesh => mesh.name.startsWith('shonai:'));
  const old = [...referenceScene.children];
  const capture = () => {
    renderer.render(scene, camera);
    return [renderer.domElement.toDataURL('image/png').split(',')[1], renderer.info.render.triangles];
  };
  const [trial, trialTriangles] = capture();
  for (const mesh of real) scene.remove(mesh);
  for (const mesh of old) scene.add(mesh);
  try {
    const [control, controlTriangles] = capture();
    return { trial, control, trialTriangles, controlTriangles, player:[player.x, player.z] };
  } finally {
    for (const mesh of old) referenceScene.add(mesh);
    for (const mesh of real) scene.add(mesh);
  }
}"""


def compare(page, url, out):
    original = subprocess.check_output(['git', 'show', BASELINE + ':art/coast/city-quarter.mjs'], cwd=ROOT)
    page.route('**/city-pixel-reference.mjs', lambda route: route.fulfill(content_type='text/javascript', body=original))
    # Use the renderer and playable camera already supplied to the coast update.
    # All actors, shader clocks, fog, daylight and scene transforms are shared.
    def coast(route):
        original_response = route.fetch()
        source = original_response.text()
        hook = 'return (air,seconds,env,player,camera)=>{'
        assert source.count(hook) == 1
        source = source.replace(hook, hook+"""
          window.cityShot={T,world,terr,scene,renderer,camera,env,air,seconds,player};
          // Both city rivers sample the current fog before the game's later lighting update.
          if(window.cityControl){
            window.cityControl.referenceScene.fog=scene.fog;
            window.cityControl.step(player,env,air,seconds);
          }
        """)
        route.fulfill(response=original_response, body=source)
    page.route('**/panorama.mjs*', coast)
    page.goto(url, wait_until='domcontentloaded', timeout=180000)
    page.wait_for_function('!!window.cityShot?.world.hinterland?.city', timeout=180000)
    print('City ready', flush=True)
    page.evaluate("""async () => {
      const { T, scene, world, terr }=window.cityShot;
      const ref=await import('/art/coast/city-pixel-reference.mjs'), referenceScene=new T.Scene();
      referenceScene.fog=scene.fog;
      window.cityControl={referenceScene,step:ref.addCityQuarter(T,referenceScene,world.hinterland.city,terr,o=>o)};
    }""")
    measurements = []
    for spot, yaw in POSES:
        page.evaluate("""([id,yaw])=>{
          const r=__meguruRun, target=r.world.spots.find(s=>s.id===id);
          r.setPlayer(target.x,target.z);r.sim.setCameraMotion(false);
          r.sim.camera.yaw=yaw*Math.PI/180;r.sim.camera.pitch=.055;r.player.heading=r.sim.camera.yaw;
          r.sim.placeParty();window.captureAt=window.cityShot;
        }""", [spot, yaw])
        page.wait_for_function('window.cityShot !== window.captureAt', timeout=60000)
        row = page.evaluate(FRAME)
        pics = []
        for key in ('trial', 'control'):
            png = base64.b64decode(row.pop(key))
            (out / (spot + '-' + key + '.png')).write_bytes(png)
            pics.append(Image.open(BytesIO(png)).convert('RGB'))
        diff = ImageChops.difference(*pics)
        red, green, blue = diff.split()
        channel_max = ImageChops.lighter(ImageChops.lighter(red, green), blue)
        pixels = pics[0].width * pics[0].height
        row.update(spot=spot, changedPixels=pixels-channel_max.histogram()[0],
                   maxChannelDifference=channel_max.getextrema()[1], pixels=pixels)
        measurements.append(row)
        print(row, flush=True)
        (out / 'pixels.json').write_text(json.dumps(measurements, indent=2)+'\n')
    return measurements


def profile(page, out):
    samples = page.evaluate("""async () => {
      const {T,world,terr}=window.cityShot,city=world.hinterland.city;
      const before=await import('/art/coast/city-pixel-reference.mjs');
      const after=await import('/art/coast/city-quarter.mjs');
      const {env,air,seconds}=window.cityShot;
      function footprint(scene){
        let meshes=0,bytes=0,vertices=0;
        for(const mesh of scene.children){
          meshes++;
          const geometry=mesh.geometry;
          for(const attr of Object.values(geometry.attributes))bytes+=attr.array.byteLength;
          bytes+=geometry.index?.array.byteLength||0;
          vertices+=geometry.attributes.position.count;
        }
        return {meshes,bytes,vertices};
      }
      const samples=[],market={x:1220,z:4580},station=city.point('station');
      for(const method of ['trial','control','control','trial','trial','control']){
        const scene=new T.Scene(),resources=[];
        const keep=o=>{resources.push(o);return o;};
        window.gc?.();
        const start=performance.now();
        const update=(method==='control'?before:after).addCityQuarter(T,scene,city,terr,keep);
        update(market,env,air,seconds);
        const marketMs=performance.now()-start,marketMemory=footprint(scene);
        let longestApproachMs=0;
        for(let i=0;i<=90;i++){
          const t=i/90;
          const at={x:market.x+(station.x-market.x)*t,z:market.z+(station.z-market.z)*t};
          const start=performance.now();
          update(at,env,air,seconds);
          longestApproachMs=Math.max(longestApproachMs,performance.now()-start);
        }
        samples.push({method,marketMs,marketMemory,longestApproachMs,arrivalMemory:footprint(scene)});
        for(const item of resources)item.dispose();
      }
      return samples;
    }""")
    (out / 'construction.json').write_text(json.dumps(samples, indent=2)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--browser', choices=['webkit','chromium'], default='webkit')
    parser.add_argument('--executable')
    parser.add_argument('--profile', action='store_true', help='also measure CPU construction and typed-array sizes')
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):
        parser.error('Supply the seeded local trial URL.')
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        options = {'executable_path': args.executable} if args.executable else {}
        if args.browser == 'chromium':
            options['args'] = ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--js-flags=--expose-gc']
        browser = getattr(pw, args.browser).launch(**options)
        page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1))
        rows = compare(page, args.url, args.out)
        if args.profile:
            profile(page,args.out)
        browser.close()
    assert all(row['controlTriangles']==row['trialTriangles'] and row['changedPixels']==0 for row in rows)
