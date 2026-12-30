"""Compare the coast receiver and the player caster in one frozen WebKit frame."""
import argparse
import json
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def compare(page, url):
    def inspect_frame(route):
        original = route.fetch()
        source = original.text()
        hook = 'renderer.render(scene, camera);'
        assert source.count(hook) == 1
        hook_data = 'window.__sandFrame={renderer, scene, camera, cp, player, built};'
        route.fulfill(response=original, body=source.replace(hook, hook_data + hook))

    def inspect_receiver(route):
        original = route.fetch()
        source = original.text()
        hook = 'shader.uniforms.sandDusk=uniforms.sunsetWarm;'
        assert source.count(hook) == 1
        # Only the receiver changes. Sun, camera, water, weather, poses and shadow
        # map stay fixed between the two renders.
        switch = """shader.uniforms.sandDusk={get value(){
          return window.__disableSand ? 0 : uniforms.sunsetWarm.value;
        }};"""
        route.fulfill(response=original, body=source.replace(hook, switch))

    page.route('**/meguru-3d.mjs*', inspect_frame)
    page.route('**/art/coast/panorama.mjs*', inspect_receiver)
    errors = []
    page.on('pageerror', lambda ex: errors.append(str(ex)))
    page.on('console', lambda msg: errors.append(msg.text[:240])
            if 'Shader Error' in msg.text else None)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("""()=>window.__sandFrame?.cp?.instanceOf(__sandFrame.player)
      ?.holder?.userData.coastCasts && __sandFrame.built.sun.shadow.map""", timeout=150000)
    page.locator('select[aria-label="季節"]').select_option('summer', force=True)
    page.locator('select[aria-label="天候"]').select_option('sunny', force=True)

    def time_of_day(value):
        page.locator('select[aria-label="時刻"]').select_option(value, force=True)
        page.wait_for_function('v=>__meguruRun.renderer.soundscape().env.time===v', arg=value)

    def place(x, z, yaw, pitch):
        page.evaluate("""([x,z,yaw,pitch])=>{const r=__meguruRun;r.setPlayer(x,z);
          r.player.heading=r.sim.camera.yaw=yaw*Math.PI/180;r.sim.camera.pitch=pitch;
          r.sim.setCameraMotion(false);r.sim.placeParty()}""", [x,z,yaw,pitch])
        page.wait_for_timeout(950)

    def sample():
        return page.evaluate("""()=>{const {renderer,scene,camera,cp,player,built}=__sandFrame;
          const c=document.createElement('canvas'),view=renderer.domElement;
          c.width=view.width;c.height=view.height;const g=c.getContext('2d',{willReadFrequently:true});
          function draw(disable){window.__disableSand=disable;renderer.render(scene,camera);
            g.drawImage(view,0,0);return g.getImageData(0,0,c.width,c.height).data;}
          function difference(before,after,x0,y0,x1,y1,absolute=false){
            const deltas=[];
            for(let y=Math.round(y0*c.height);y<Math.round(y1*c.height);y++)
              for(let x=Math.round(x0*c.width);x<Math.round(x1*c.width);x++){
                const i=4*(c.width*y+x);
                const d=.2126*(after[i]-before[i])+.7152*(after[i+1]-before[i+1])+.0722*(after[i+2]-before[i+2]);
                deltas.push(absolute?Math.abs(d):d);
              }
            deltas.sort((a,b)=>a-b);
            return {p95:+deltas[Math.floor(.95*deltas.length)].toFixed(2),peak:+deltas[deltas.length-1].toFixed(2)};
          }
          const on=draw(false),legacy=draw(true),terrain=scene.getObjectByName('terrain');
          // An ordinary indoor camera sees beach through the open door. Test
          // opaque pixels independently of any sand visible past the threshold.
          terrain.visible=false;const withoutGround=draw(false);terrain.visible=true;
          let solid=0,peakOnSolid=0,total=0;
          for(let y=Math.round(c.height*.5);y<c.height*.91;y++)
            for(let x=Math.round(c.width*.27);x<c.width*.73;x++){
              const i=4*(y*c.width+x);total++;
              if(on[i]!==withoutGround[i] || on[i+1]!==withoutGround[i+1] || on[i+2]!==withoutGround[i+2])continue;
              solid++;for(let k=0;k<3;k++)peakOnSolid=Math.max(peakOnSolid,Math.abs(on[i+k]-legacy[i+k]));
            }
          const rig=cp.instanceOf(player).holder,parts=[];
          rig.traverse(mesh=>{if(mesh.isMesh&&mesh.castShadow){mesh.castShadow=false;parts.push(mesh)}});
          built.sun.shadow.needsUpdate=true;const oldWithout=draw(true),newWithout=draw(false);
          for(const mesh of parts)mesh.castShadow=true;built.sun.shadow.needsUpdate=true;
          const region=[.20,.77,.65,.99];
          return {oldShadow:difference(legacy,oldWithout,...region),
            newShadow:difference(on,newWithout,...region),
            fullFrameResponse:difference(legacy,on,0,0,1,1,true),
            centerFloorResponse:difference(legacy,on,.4,.78,.60,.94,true),
            opaqueObjects:{pixels:solid,share:+(solid/total).toFixed(3),peakChannelDifference:peakOnSolid},
            casterMeshes:parts.length,map:built.sun.shadow.mapSize.toArray(),
            receivingMaterial:scene.getObjectByName('terrain')?.material?.type};
        }""")

    result = {}
    time_of_day('evening')
    for name, pose in [('market',(900,5290,-143,-.055)),('strand',(846,5465,-152,.09))]:
        place(*pose)
        result[name] = sample()
        print(name,result[name],file=sys.stderr,flush=True)
        assert result[name]['newShadow']['p95'] > result[name]['oldShadow']['p95'] + 4, result[name]
    for time in ('night','day'):
        time_of_day(time)
        result[time] = sample()
        print(time,result[time],file=sys.stderr,flush=True)
        assert result[time]['fullFrameResponse']['peak'] == 0, result[time]
    time_of_day('evening')
    place(1228.7,4921.8,0,-.1)
    result['shop'] = sample()
    print('shop',result['shop'],file=sys.stderr,flush=True)
    assert result['shop']['opaqueObjects']['share'] > .2 and result['shop']['opaqueObjects']['peakChannelDifference'] < 2, result['shop']
    h = page.evaluate('()=>__meguruRun.world.harbour.landing')
    place(h['x'],h['z'],-126,-.09)
    page.get_by_role('button',name='島行きのふねに のる',exact=True).click(timeout=20000)
    page.wait_for_function('()=>window.__sandFrame?.player.deckHeight!=null',timeout=20000)
    result['deck'] = sample()
    assert result['deck']['opaqueObjects']['share'] > .2 and result['deck']['opaqueObjects']['peakChannelDifference'] < 2, result['deck']
    assert not errors, errors
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Seeded local harbor trial')
    parser.add_argument('--browser', help='Path to WebKit executable')
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in ('127.0.0.1','localhost'):
        parser.error('Use a locally seeded game')
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=args.browser)
        try:
            page = browser.new_page(**pw.devices['iPhone 13'])
            print(json.dumps(compare(page,args.url),ensure_ascii=False,indent=2))
        finally:
            browser.close()
