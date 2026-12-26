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
    yaw:sim.camera.yaw,local:[motion.x,motion.z],region:sim.world.regionId,seaPoint:chart&&[chart.x,chart.z],chartOpen:!seaChart.hidden,chart:[Number(shipDot.getAttribute('cx')),Number(shipDot.getAttribute('cy'))]};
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
    if(!window.qaMeasureTime && row.progress>.38 && row.progress<.72){
      const land=built.sc.getObjectByName('voyage:surveyed-shores');
      if(land?.visible && !window.qaDeckShots.horizon){
        const capture=()=>renderer.domElement.toDataURL('image/png').split(',')[1];
        window.qaDeckShots.horizon=capture();
        row.shoreDraws=renderer.info.render.calls;
        land.visible=false;renderer.render(scene,camera);
        window.qaDeckShots.openWater=capture();row.waterDraws=renderer.info.render.calls;
        land.visible=true;renderer.render(scene,camera);
      }
    }
    if(window.qaInspectMark && !row.chartOpen){
      const mark=window.qaInspectMark;window.qaInspectMark=null;
      const land=built.sc.getObjectByName('voyage:surveyed-shores');
      const capture=()=>renderer.domElement.toDataURL('image/png').split(',')[1];
      const current=capture();land.visible=false;renderer.render(scene,camera);const previous=capture();
      land.visible=true;renderer.render(scene,camera);
      let paired;
      if(window.qaProfileLand){
        // Interleave both orders on the same animation frame, flushing WebGL
        // before ending each sample. No graph rebuild, PNG or DOM in timing.
        const gl=renderer.getContext(),g=land.geometry,range={...g.drawRange};
        const set=mode=>{
          land.visible=mode!=='off';
          g.setDrawRange(mode==='all'?0:range.start,mode==='all'?g.index.count:range.count);
        };
        set('all');renderer.render(scene,camera);
        const samePixels=capture()===current;
        const samples={off:[],on:[],all:[]},order=['off','on','all'];
        for(let i=0;i<12;i++)for(let j=0;j<3;j++){
          const mode=order[(i+j)%3];set(mode);
          const start=performance.now();renderer.render(scene,camera);gl.finish();
          samples[mode].push(performance.now()-start);
        }
        set('on');renderer.render(scene,camera);
        paired={...samples,samePixels,triangles:range.count/3,unculled:g.index.count/3,total:renderer.info.render.triangles};
      }
      window.qaMarkFrame={current,previous,mark,row,paired};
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
            # Project the actual local hull from its surveyed berth, independently
            # of the game's navigation and rendering helpers.
            lx,lz = row['local']
            sx,sz = (-13000-lx-1362.8, -1040+lz-884.5) if row['region']=='jungle' else (lx+47.8,4924.5-lz)
            assert math.dist([sx,sz],row['seaPoint'])<1e-6, row
            assert abs(x-(241+sx*.015))<1e-6 and abs(y-(73+sz*.015))<1e-6, row
        for row in frames:
            if 'shoreDraws' in row:
                result['shoreDraws']=row['shoreDraws']-row['waterDraws']
                assert result['shoreDraws']==1, result
        result['chartFrames'] = sum(row['chartOpen'] for row in frames)
        result['hiddenFramesWithPreviousDot'] = hidden_with_previous_dot
        assert abs(math.remainder(after['yaw'] + after['hull'] - before['yaw'] - before['hull'], 2*math.pi)) < 1e-6
        assert abs(after['roll'] - before['roll']) < .05
        for key, value in page.evaluate('qaDeckShots').items():
            (folder / f'{dest}-{key}.png').write_bytes(base64.b64decode(value))
        result.update(leaving=before, arriving=after)
    return result



def sightseeing(page, folder, approach):
    page.evaluate('''()=>{const r=__meguruRun,l=r.world.harbour.landing;r.setPlayer(l.x,l.z);}''')
    act(page,'島行きのふねに のる')
    results=[]
    observations=[('島の港',p,[-13000,-1040]) for p in (.27,.51,.77)] if approach else [
        ('三つ岩',.30,[-4290,-2760]),('白波瀬',.59,[-8230,1500])]
    for i,(name,step,target) in enumerate(observations):
        page.locator('#mgrMap').dispatch_event('click')
        page.wait_for_function('p=>window.qaSail?.progress>=p && qaSail.chartOpen',arg=step,timeout=120000)
        page.locator('[aria-label="航海図"]').screenshot(path=str(folder/f'mark-{i}-chart.png'))
        page.evaluate('name=>{window.qaMarkFrame=null;window.qaInspectMark=name}',name)
        page.get_by_role('button',name=name+'を甲板から見る').dispatch_event('click')
        page.wait_for_function('!!window.qaMarkFrame')
        data=page.evaluate('qaMarkFrame')
        row=data['row']
        eye=row['seaPoint']; sign=1 if row['region']=='sea' else -1
        expected=math.atan2(sign*(target[0]-eye[0]),-sign*(target[1]-eye[1]))
        assert abs(math.remainder(row['yaw']-expected,2*math.pi))<.22, row
        assert not row['chartOpen']
        for key in ['current','previous']:
            (folder/f'mark-{i}-{key}.png').write_bytes(base64.b64decode(data[key]))
        result={'mark':name,'routePosition':row['seaPoint'],'progress':row['progress'],'yaw':row['yaw']}
        if data.get('paired'):
            assert data['paired']['samePixels'], 'view culling changed the visible shore'
            result['pairedMs']=data['paired']
        results.append(result)
    act(page,'桟橋へ おりる')
    return results

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url', help='local, QA-enabled expedition entry URL')
    parser.add_argument('out', type=Path)
    parser.add_argument('--approach',action='store_true',help='In a marks-only run, watch the island port from three ranges')
    parser.add_argument('--profile-relief',action='store_true',help='Interleave GPU-flushed relief on/off draws when using --marks-only')
    parser.add_argument('--marks-only',action='store_true',help='Capture the two chart beacons from the moving deck')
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
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error).splitlines()[0][:180]))
        page.on('console',lambda msg: errors.append(msg.text[:180]) if 'Shader Error' in msg.text else None)
        page.route('**/meguru.js*', add_probe)
        page.route('**/meguru-3d.mjs*', add_probe)
        page.goto(args.url, wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=120000)
        print("Coastal assets ready",flush=True)
        for label, value in [('時刻','evening'), ('季節','summer'), ('天候','sunny')]:
            page.eval_on_selector(f'select[aria-label="{label}"]','(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"))}',value)
        result = {}
        if args.marks_only:
            page.evaluate('v=>{window.qaProfileLand=v;window.qaCrossingFrames=[];window.qaDeckShots={};window.qaPrep=[];}',args.profile_relief)
            result['sightseeing']=sightseeing(page,args.out,args.approach)
        for skip in (() if args.marks_only else (False,) if args.measure_time else (False, True)):
            caption = 'skip' if skip else 'ordinary'
            for destination in ('jungle','sea'):
                key = f'{destination}-{caption}'
                result[key] = route(page,destination,skip,args.out)
                if skip:
                    assert result[key]['landing'] == result[f'{destination}-ordinary']['landing']
                print(json.dumps({key:result[key]},ensure_ascii=False),flush=True)
        assert not errors,errors
        (args.out / 'voyage.json').write_text(json.dumps(result, indent=2))
        browser.close()


if __name__ == '__main__':
    main()
