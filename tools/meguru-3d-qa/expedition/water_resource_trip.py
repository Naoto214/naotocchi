"""Check that leaving the private harbor explicitly releases its sea GPU resources."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

from harbor_soak import POSE, URL

ROOT = Path(__file__).resolve().parents[3]


def exercise(page, port, trips):
    source = (ROOT/'art/coast/panorama.mjs').read_text()
    at = '  target.texture.wrapS=T.RepeatWrapping;'
    assert source.count(at) == 1
    source = source.replace(at, at + '\n  if(waterOnly)window.crestTestTarget=target;')
    at = '    sky.position.copy(camera.position);'
    assert source.count(at) == 1
    source = source.replace(at, at + """
    if (harborLife && refreshWaterSky) window.holdWaterHandles=()=>{
      const gl=renderer.getContext(), props=renderer.properties;
      const target=window.crestTestTarget;
      const textures=['islandCrests','waterSkyField','bayFloor'].map(k=>props.get(uniforms[k].value).__webglTexture);
      const fb=props.get(target).__webglFramebuffer;
      window.liveWaterHandles=()=>[...textures.map(t=>!!t && gl.isTexture(t)),!!fb && gl.isFramebuffer(fb)];
    };""")
    page.route('**/panorama.mjs*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
    page.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
    page.goto(f'http://127.0.0.1:{port}'+URL,wait_until='domcontentloaded')
    errors=[]
    page.on('pageerror',lambda error:errors.append(type(error).__name__))
    page.on('console',lambda msg:errors.append(msg.type) if msg.type=='error' else None)

    def ready():
        page.wait_for_function("""window.__meguruRun?.world?.regionId==='sea' && __meguruRun.renderer?.stats3d()?.coastArt?.state==='ready'
          && window.holdWaterHandles && (holdWaterHandles(),liveWaterHandles().every(Boolean))""",timeout=150000)

    def cross(destination):
        page.evaluate(POSE,'landing')
        for label in [('島' if destination=='jungle' else '本土')+'行きのふねに のる','入港まで スキップ','桟橋へ おりる']:
            page.wait_for_function("""label=>{const b=document.querySelector('#mgrTalk');
              if(!b||b.disabled||b.classList.contains('hidden')||b.textContent.trim()!==label)return false;
              b.click();return true}""",arg=label,timeout=60000)
        page.wait_for_function('id=>__meguruRun.world.regionId===id && __meguruRun.renderer.is3D',arg=destination,timeout=60000)

    rows=[]
    ready()
    for trip in range(trips):
        live=page.evaluate('liveWaterHandles()')
        cross('jungle')
        retired=page.evaluate('liveWaterHandles()')
        assert all(live) and not any(retired),(live,retired)
        cross('sea')
        ready()
        rows.append(dict(trip=trip+1,liveAtHarbor=sum(live),liveAfterSailing=sum(retired),
                         atReturn=page.evaluate('liveWaterHandles().filter(Boolean).length')))
        print(rows[-1],flush=True)
    if errors:raise RuntimeError(f'{len(errors)} page errors')
    return rows


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,required=True)
    parser.add_argument('--webkit')
    parser.add_argument('--trips',type=int,default=3)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    if not (1<=args.port<=65535 and args.trips>0):parser.error('Invalid port or trip count')
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        rows=exercise(page,args.port,args.trips)
        browser.close()
    args.out.write_text(json.dumps({'platform':'Linux WebKit, software WebGL','resources':[
        'island crest texture','reflection field texture','seabed texture','reflection field framebuffer'],'trips':rows},indent=2)+'\n')
