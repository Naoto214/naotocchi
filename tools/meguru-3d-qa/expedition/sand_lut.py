"""Measure a trial ground-pattern LUT without modifying the game served from localhost."""
import argparse
import base64
import json
import statistics
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from rock_submission import POSES, open_game

# This code is served only to the local test page by Playwright.
MATERIAL = r"""// Private experiment. Texel centres sample a two-dimensional phase torus.
// R holds the sand modulation, G the inland modulation. UVs need not tile.
export const size = 128;
export function makePhaseData() {
  const table = new Uint8Array(size * size * 2);
  const tau = 2 * Math.PI;
  for (let y = 0; y < size; y++) {
    const carrier = tau * (y + .5) / size;
    for (let x = 0; x < size; x++) {
      const inner = Math.sin(tau * (x + .5) / size);
      const offset = 2 * (y * size + x);
      table[offset] = Math.round(255 * (.5 + .5 * Math.sin(carrier + 1.52 * inner)));
      table[offset + 1] = Math.round(255 * (.5 + .5 * Math.sin(carrier + 1.9 * inner)));
    }
  }
  return table;
}
export function makeSandMaterial(T, source) {
  const texture = new T.DataTexture(makePhaseData(), size, size, T.RGFormat, T.UnsignedByteType);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = T.NoColorSpace;
  texture.needsUpdate = true;
  const material = source.clone();
  let variants = 0;
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    const ripple = '.5+.5*sin(vMapUv.y*34.+1.52*sin(vMapUv.x*8.7)+vMapUv.x*17.)';
    const fleck = '.88+.12*sin(vMapUv.x*4.1+1.9*sin(vMapUv.y*2.8))';
    if(!shader.fragmentShader.includes(ripple) || !shader.fragmentShader.includes(fleck)) throw Error('Terrain source changed');
    const wave = 'texture2D(sandPhases,vec2(vMapUv.x*8.7,vMapUv.y*34.+vMapUv.x*17.)*.15915494309189535).r';
    const grain = '.76+.24*texture2D(sandPhases,vec2(vMapUv.y*2.8,vMapUv.x*4.1)*.15915494309189535).g';
    shader.fragmentShader = 'uniform sampler2D sandPhases;\n' + shader.fragmentShader.replace(ripple,wave).replace(fleck,grain);
    shader.uniforms.sandPhases = {value:texture}; variants++;
  };
  material.customProgramCacheKey = () => source.customProgramCacheKey() + '-phase-rg8-v1';
  return {material, variants:()=>variants, dispose(){texture.dispose();material.dispose();}};
}
"""

PERIOD = r"""async () => {
const {makePhaseData,size}=await import('./__test_sand_lut__.mjs');
const data=makePhaseData(), tau=2*Math.PI;
const wrap=(n)=>((n%size)+size)%size;
function fetch(u,v,ch){
  const x=u*size-.5,y=v*size-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const byte=(i,j)=>data[(wrap(j)*size+wrap(i))*2+ch]/255;
  const mix=(a,b,f)=>a+(b-a)*f;
  return mix(mix(byte(i,j),byte(i+1,j),fx),mix(byte(i,j+1),byte(i+1,j+1),fx),fy);
}
const rows=[];
for(const [label,ch,inner,scale] of [['ripple',0,1.52,.05],['inland fleck',1,1.9,.24]]){
  let max=0,mean=0,cycles=0,seam=0,probes=0;
  for(let j=-267;j<267;j++)for(let i=-271;i<271;i++){
    const u=i/263,v=j/269;
    const exact=.5+.5*Math.sin(tau*v+inner*Math.sin(tau*u)),val=fetch(u,v,ch);
    const error=Math.abs(exact-val);
    max=Math.max(max,error);mean+=error;probes++;
    cycles=Math.max(cycles,Math.abs(val-fetch(u+7,v-3,ch)));
    if(i===0||j===0){
      const eps=1e-7;
      seam=Math.max(seam,Math.abs(fetch(-eps,v,ch)-fetch(eps,v,ch)),Math.abs(fetch(u,-eps,ch)-fetch(u,eps,ch)));
    }
  }
  rows.push({label,ch,probes,maxNormalizedError:max,meanNormalizedError:mean/probes,maxMaterialModulationError:max*scale,maxIntegerPhaseCycleDifference:cycles,maxChangeAcrossSeamAtTwoTimes1eMinus7:seam});
}
return rows;
}"""

CAPTURE = r"""async rounds=>{
 const {makeSandMaterial,size}=await import('./__test_sand_lut__.mjs');
 const {renderer,scene,camera,THREE:T,built}=qaDraws,gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const source=scene.getObjectByName('terrain').material;
 // Leave both test materials at the same relative draw order in the opaque queue;
 // also measure the untouched live material to control for material sorting.
 const reference=source.clone();reference.onBeforeCompile=source.onBeforeCompile;reference.customProgramCacheKey=source.customProgramCacheKey;
 const lut=makeSandMaterial(T,source),meshes=[];
 scene.traverse(o=>{if(o.isMesh && o.material===source)meshes.push(o);});
 const materials={live:source,reference,lut:lut.material},shadow=renderer.shadowMap,originalAuto=shadow.autoUpdate;
 shadow.autoUpdate=false;shadow.needsUpdate=false;built.sun.shadow.needsUpdate=false;
 const draw=k=>{for(const m of meshes)m.material=materials[k];renderer.render(scene,camera);};
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixel=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
 const captures={},samples={reference:[],lut:[]},queries=[],gpuMs={reference:[],lut:[]};
 try {
   const counts={};
   for(const k of Object.keys(materials)){draw(k);sync();counts[k]=[renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.textures];
     captures[k]=renderer.domElement.toDataURL('image/png').split(',')[1];}
   const coordinates=camera.matrixWorld.elements.slice();
   for(let pair=0;pair<rounds;pair++)for(const k of pair%2?['lut','reference']:['reference','lut']){
     const q=ext?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
     const at=performance.now();draw(k);const submitted=performance.now();if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push([k,q]);}
     sync();const done=performance.now();samples[k].push([submitted-at,done-submitted,done-at]);
   }
   const fixedCamera=coordinates.every((v,i)=>v===camera.matrixWorld.elements[i]);
   if(queries.length){
     await new Promise(ok=>setTimeout(ok,100));
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);for(const [k,q] of queries){
       gpuMs[k].push(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)?gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6:null);gl.deleteQuery(q);}
   }
   const dbg=gl.getExtension('WEBGL_debug_renderer_info');
   return {captures,samples,gpuMs,counts,fixedCamera,variantCount:lut.variants(),lutBytes:size*size*2,
     environment:__meguruRun.renderer.soundscape().env,dimensions:[w,h],inlandWeight:__meguruRun.world.hinterland.mask(__meguruRun.player.x,__meguruRun.player.z),
     gpuLabel:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),extension:!!ext};
 }finally{meshes.forEach(m=>m.material=source);shadow.autoUpdate=originalAuto;built.sun.shadow.needsUpdate=true;reference.dispose();lut.dispose();}
}"""

def rgb_difference(reference, candidate):
    delta = ImageChops.difference(reference.convert('RGB'), candidate.convert('RGB'))
    red, green, blue = delta.split()
    peak = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    bins = peak.histogram()
    pixels = reference.width * reference.height
    return {
        'pixels': pixels,
        'changed': pixels - bins[0],
        'changedAtLeast2': pixels - sum(bins[:2]),
        'max8BitChannelDifference': peak.getextrema()[1],
        'meanAbsolute8BitChannelError': sum(i % 256 * n for i, n in enumerate(delta.histogram())) / (3 * pixels),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url', help='local private harbor trial URL with the inland survey enabled')
    parser.add_argument('out', type=Path, help='directory for the JSON and original PNG frames')
    parser.add_argument('--engine', choices=('webkit', 'chromium'), default='webkit')
    parser.add_argument('--executable', help='optional locally installed browser executable')
    parser.add_argument('--rounds', type=int)
    parser.add_argument('--phone-display', action='store_true', help='device DPR 3, normal harbor rendering ceiling 1.16')
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('Use a local preview')
    if args.rounds is not None and args.rounds < 1:
        parser.error('--rounds must be positive')
    args.out.mkdir(parents=True, exist_ok=True)
    rounds = args.rounds or (12 if args.engine == 'webkit' else 8)
    report = {'engine': args.engine, 'phoneDisplay': args.phone_display, 'poses': {}}
    with sync_playwright() as pw:
        engine = getattr(pw, args.engine)
        options = {'executable_path': args.executable} if args.executable else {}
        if args.engine == 'chromium':
            options['args'] = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        browser = engine.launch(**options)
        try:
            page = browser.new_page(**dict(pw.devices['iPhone 13'],
                device_scale_factor=3 if args.phone_display else 1, service_workers='block'))
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
            page.route('**/__test_sand_lut__.mjs', lambda route: route.fulfill(body=MATERIAL, content_type='text/javascript'))
            open_game(page, args.url)
            report['period'] = page.evaluate(PERIOD)
            for label, value in [('季節', 'summer'), ('時刻', 'evening'), ('天候', 'sunny')]:
                page.eval_on_selector(f'select[aria-label="{label}"]',
                    '(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}', value)
            poses = {'market': POSES['market'], 'quay': POSES['quay'], 'grove': [3300, 4770, -25, -.03]}
            for name, pose in poses.items():
                page.evaluate("""([x,z,yaw,pitch])=>{
                    const r=__meguruRun;
                    r.setPlayer(x,z);r.sim.camera.yaw=yaw*Math.PI/180;r.sim.camera.pitch=pitch;
                    r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
                    const ctx=document.querySelector('#mgrCanvas').getContext('2d');
                    r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx,W:338,H:323});
                }""", pose)
                page.wait_for_function("""()=>{const e=__meguruRun.renderer.soundscape().env;
                    return e.time==='evening'&&e.season==='summer'&&e.weather==='sunny';}""")
                page.wait_for_timeout(1300)
                if args.phone_display:
                    page.evaluate('()=>qaDraws.renderer.setPixelRatio(1.16)')
                row = page.evaluate(CAPTURE, rounds)
                if not row['fixedCamera'] or row['variantCount'] < 1:
                    raise AssertionError('Scene moved or candidate shader did not compile')
                if len({tuple(x[:2]) for x in row['counts'].values()}) != 1:
                    raise AssertionError('Draw count or triangle count changed')
                images = {}
                for mode, encoded in row.pop('captures').items():
                    png = base64.b64decode(encoded)
                    (args.out / f'{name}-{mode}.png').write_bytes(png)
                    with Image.open(BytesIO(png)) as image:
                        images[mode] = image.convert('RGB')
                row['rgb'] = rgb_difference(images['reference'], images['lut'])
                row['rgb']['unmodifiedCloneDifferentPixels'] = rgb_difference(images['live'], images['reference'])['changed']
                row['medianSynchronousMs'] = [statistics.median(x[2] for x in row['samples'][k]) for k in ('reference','lut')]
                row['pose'] = pose
                report['poses'][name] = row
                (args.out / 'frames.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
                print(name, row['rgb'], row['medianSynchronousMs'], flush=True)
            if errors:
                raise AssertionError(errors[:3])
        finally:
            browser.close()


if __name__ == '__main__':
    main()
