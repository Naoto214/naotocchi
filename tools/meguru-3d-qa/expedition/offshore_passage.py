"""Record both sides of a real sailing frame handoff and verify deck, chart and landing.

Uses the expedition's QA seed to place the player at each physical boarding gate.
Playwright route substitutions are read-only frame probes in its disposable page.
"""
import argparse
import base64
import json
import math
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SAIL_PROBE = """
  window.qaSail={progress,swapped:trip.swapped,deck:[deck.across,deck.along],
    yaw:sim.camera.yaw,chartOpen:!seaChart.hidden,chart:[Number(shipDot.getAttribute('cx')),Number(shipDot.getAttribute('cy'))]};
"""
FRAME_PROBE = """
  if(view.sailing && window.qaSail){
    const wave=built.sc.getObjectByName('voyage:open-water');
    const row={...qaSail,clock:built.atmosphere.clock.value,phase:built.atmosphere.pulse.value,
      hull:built.ferry.root.rotation.y,roll:built.ferry.root.rotation.z,sky:wave?.material.uniforms.blend.value,
      coat:!!built.coatSun,wind:wave?.material.uniforms.wind.value,passage:!!view.sailing.passage};
    const frames=window.qaCrossingFrames;let edge=null;
    if(!row.swapped && row.progress>.44)edge='leaving';
    if(row.swapped && frames.length && !frames[frames.length-1].swapped)edge='arriving';
    if(edge && !window.qaMeasureTime)window.qaDeckShots[edge]=renderer.domElement.toDataURL('image/png').split(',')[1];
    if(edge==='arriving' && !window.qaMeasureTime && camera.layers.mask===2){
      // Both exports share every input, animation and projection. Change
      // only the layer filter, then leave the displayed camera as we found it.
      const layerMask=camera.layers.mask;
      camera.layers.set(0);renderer.render(scene,camera);
      window.qaDeckShots.unfiltered=renderer.domElement.toDataURL('image/png').split(',')[1];
      camera.layers.mask=layerMask;renderer.render(scene,camera);
    }
    frames.push(row);
  }
"""


def add_probe(route):
    script = 'meguru.js' if 'meguru.js' in route.request.url else 'meguru-3d.mjs'
    data = (ROOT / script).read_text()
    if script == 'meguru.js':
        anchor = '        const look=sim.camera.yaw, input=seaChart.hidden'
        added = SAIL_PROBE + anchor
    else:
        anchor = 'renderer.render(scene, camera);'
        added = anchor + FRAME_PROBE
    assert data.count(anchor) == 1
    data = data.replace(anchor, added)
    # No GPU readback in timed runs. Each phase is measured in the real page.
    if script == 'meguru.js':
        switch = "enterWorld(trip.g.to,{quiet:true,ferrySurvey:trip.survey});"
        assert data.count(switch) == 1
        data = data.replace(switch,"""
          window.qaStage={time:performance.now(),simReady:!!trip.survey?.world,parts:{}};
          qaTimed('simulation',()=>{""" + switch + "});")
        prep = '        if(trip.survey){'
        assert data.count(prep)==1
        data = data.replace(prep, "        const prepStart=performance.now();\n"+prep)
        end = '        if(progress===1 && !trip.docked) {'
        data = data.replace(end, """        if(trip.survey)qaPrep.push(performance.now()-prepStart);
""" + end)
    else:
        for statement, name in [('disposeScene(built, retiringMaterials);','retire'),
                                ('buildWorldScene(world);','scene'),
                                ('renderer.compile(scene, camera);','compile'),
                                ('renderer.render(scene, camera);','firstRender')]:
            assert data.count(statement)==1
            data=data.replace(statement, f"qaTimed('{name}',()=>{statement[:-1]});")
        start = '    ferryGround.delete(world);'
        data=data.replace(start,'    if(window.qaStage)qaStage.gridReady=!!prepared?.terrain;\n'+start)
        end = '    if(takePhoto){'
        data=data.replace(end,"""    if(window.qaStage){
          qaStage.total=performance.now()-qaStage.time;delete qaStage.time;
          window.qaHandoff=qaStage;window.qaStage=null;
        }
"""+end)
    route.fulfill(body=data, content_type='text/javascript')


def act(page, label):
    page.wait_for_function("""l=>{
      const e=document.querySelector('#mgrTalk');
      if(!e || e.disabled || e.classList.contains('hidden') || e.textContent.trim()!==l)return false;
      e.click();return true;
    }""", arg=label, timeout=90000)


def route(page, dest, skip, folder):
    page.evaluate("""()=>{
      window.qaCrossingFrames=[];window.qaDeckShots={};window.qaPrep=[];window.qaHandoff=null;
      const r=__meguruRun, gate=r.world.harbour.landing;r.setPlayer(gate.x,gate.z);
    }""")
    act(page, ('島' if dest == 'jungle' else '本土') + '行きのふねに のる')
    print('Boarded',dest,'skip' if skip else 'ordinary',flush=True)
    page.locator('#mgrMap').dispatch_event('click')
    page.wait_for_function("""()=>!document.querySelector('[aria-label="航海図"]').hidden &&
      document.querySelector('[aria-label="航海図"] output').textContent.length>0""")
    if skip:
        act(page, '入港まで スキップ')
    act(page, '桟橋へ おりる')
    page.wait_for_function('d=>__meguruRun.world.regionId===d', arg=dest)
    frames = page.evaluate('qaCrossingFrames')
    assert frames and all(row['passage'] for row in frames)
    landing = page.evaluate("""()=>{
      const r=__meguruRun, p=r.world.harbour.landing;
      return {actual:[r.player.x,r.player.z], gate:[p.x,p.z]};
    }""")
    assert landing['actual'] == landing['gate'], landing
    result = {'landing': landing['actual'], 'frames': len(frames)}
    if page.evaluate('window.qaMeasureTime'):
        result['handoffMs'] = page.evaluate('qaHandoff')
        result['preparationMs'] = page.evaluate('''()=>{
          const samples=[...qaPrep].sort((a,b)=>a-b);
          return {frames:samples.length,median:samples[Math.floor(samples.length*.5)]??0,
            p90:samples[Math.floor(samples.length*.90)]??0,max:samples.at(-1)??0};
        }''')
    if not skip:
        index = next(i for i, row in enumerate(frames) if row['swapped'])
        before, after = frames[index-1:index+1]
        assert before['progress'] < .5 <= after['progress']
        assert before['sky'] == after['sky'] == 1 and before['coat'] and after['coat']
        assert before['wind'] == after['wind'] and after['clock'] >= before['clock'] >= 0
        if not page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):
            assert before['clock'] > 0
        assert abs(after['phase'] - before['phase']) < .4 and after['clock']-before['clock'] <= .251
        assert before['deck'] == after['deck']
        # While closed, the chart retains its last berth's DOM coordinates.
        # Require every displayed sample, including both sides of the handoff.
        assert before['chartOpen'] and after['chartOpen']
        hidden_with_previous_dot = 0
        for row in frames:
            x, y = row['chart']
            if not row['chartOpen']:
                hidden_with_previous_dot += int(x != 0 or y != 0)
                continue
            travel = row['progress'] if dest == 'jungle' else 1-row['progress']
            assert abs(x-(246-194*travel)) < 1e-6 and abs(y-(38+90*travel)) < 1e-6, row
        result['chartFrames'] = sum(row['chartOpen'] for row in frames)
        result['hiddenFramesWithPreviousDot'] = hidden_with_previous_dot
        assert abs(math.remainder(after['yaw'] + after['hull'] - before['yaw'] - before['hull'], 2*math.pi)) < 1e-6
        assert abs(after['roll'] - before['roll']) < .05
        for key, value in page.evaluate('qaDeckShots').items():
            (folder / f'{dest}-{key}.png').write_bytes(base64.b64decode(value))
        result.update(leaving=before, arriving=after)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url', help='local, QA-enabled expedition entry URL')
    parser.add_argument('out', type=Path)
    parser.add_argument('--webkit', help='optional WebKit pw_run.sh from the installed matching build')
    parser.add_argument('--measure-time',action='store_true',help='Time normal crossings without synchronous screenshot readbacks')
    parser.add_argument('--reduced-motion',action='store_true',help='Exercise the shorter, supported motion setting')
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in {"localhost","127.0.0.1","::1"}:
        parser.error("Use a local QA seed")
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=args.webkit)
        page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block'))
        if args.reduced_motion:
            page.emulate_media(reduced_motion='reduce')
        page.add_init_script("window.qaMeasureTime="+str(args.measure_time).lower()+""";
          window.qaStage=null;
          window.qaTimed=(name,action)=>{
            if(!window.qaStage)return action();
            const started=performance.now(),result=action();
            qaStage.parts[name]=performance.now()-started;return result;
          };
        """)
        page.on('pageerror',lambda error: print('Game page error:',str(error).splitlines()[0][:180],flush=True))
        page.route('**/meguru.js*', add_probe)
        page.route('**/meguru-3d.mjs*', add_probe)
        page.goto(args.url, wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=120000)
        print("Coastal assets ready",flush=True)
        for label, value in [('時刻','evening'), ('季節','summer'), ('天候','sunny')]:
            page.eval_on_selector(f'select[aria-label="{label}"]','(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',value)
        result = {}
        for skip in ((False,) if args.measure_time else (False, True)):
            caption = 'skip' if skip else 'ordinary'
            for destination in ('jungle','sea'):
                key = f'{destination}-{caption}'
                result[key] = route(page,destination,skip,args.out)
                if skip:
                    assert result[key]['landing'] == result[f'{destination}-ordinary']['landing']
                print(json.dumps({key:result[key]},ensure_ascii=False),flush=True)
        (args.out / 'voyage.json').write_text(json.dumps(result, indent=2))
        browser.close()


if __name__ == '__main__':
    main()
