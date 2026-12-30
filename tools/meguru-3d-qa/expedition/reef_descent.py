"""Enter the approved sea cave on foot, dive, walk the shelf and surface at its mouth."""
import argparse
import base64
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action

ROOT=Path(__file__).resolve().parents[3]
WAYPOINTS=[(1100, 4800), (1048, 4800), (918, 4852), (866, 4930), (892, 5060), (814, 5372), (580, 5866), (400, 6200)]
URL='/expedition/index.html?scene=market&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastValley=1&coastRainshadow=1&coastCity=1'
HOOK="""if(window.reefQA){
      const q=reefQA,idx=Math.min(5,Math.floor(trip.progress*6));
      const p=window.__meguruRun;
      q.samples.push({depth:trip.depth,progress:trip.progress,direction:q.direction,scene:p.world.regionId,
         camera:[camera.near,camera.position.x-anchor.x,camera.position.y-anchor.y,camera.position.z+anchor.z],yaw:p.sim.camera.yaw,pitch:p.sim.camera.pitch,swimmers:actors.length,cover,solids:[wall,ledges,seaweed].every(o=>!o.material.transparent&&o.material.opacity===1&&o.material.depthWrite),
         surfaceAudio:p.renderer.soundscape()?.env.region,canvas:document.querySelectorAll('.mgr-wrap canvas.meguru-3d-canvas').length});
      if(!q.photos[q.direction+'-'+idx])q.photos[q.direction+'-'+idx]=renderer.domElement.toDataURL('image/jpeg',.86);

    }"""
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=3481)
    parser.add_argument('--webkit')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--reduced',action='store_true')
    parser.add_argument('--look',action='store_true',help='drag the viewport to watch the surface while coming up')
    parser.add_argument('--baseline',action='store_true',help='photograph the same approach with the authored dive comparison')
    parser.add_argument('--grotto',action='store_true',help='walk the three shores of the surface spring before diving')
    cfg=parser.parse_args();cfg.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        opts={'executable_path':cfg.webkit} if cfg.webkit else {}
        b=pw.webkit.launch(**opts)
        page=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block',
                               reduced_motion='reduce' if cfg.reduced else 'no-preference'))
        result={'browser':'Linux WebKit, iPhone 13 viewport, DPR1','reducedMotion':cfg.reduced,'lookGesture':cfg.look,'errors':[]}
        def save(): (cfg.out/'trip.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
        page.on('pageerror',lambda e:result['errors'].append(str(e)))
        page.on('console',lambda m:result['errors'].append(m.text[:300]) if 'shader error' in m.text.lower() else None)
        def observe(route):
            code=(ROOT/'art/coast/reef-passage.mjs').read_text()
            needle='// The complete diving frame is visible here.'
            assert code.count(needle)==1
            route.fulfill(body=code.replace(needle,needle+'\n'+HOOK),content_type='text/javascript')
        page.route('**/art/coast/reef-passage.mjs*',observe)
        if cfg.grotto and not cfg.baseline:
            def observe_spring(route):
                code=(ROOT/'art/coast/tidal-grotto.mjs').read_text()
                needle='  return group;'
                assert code.count(needle)==1
                code=code.replace(needle,"""const qaRay=new T.Raycaster(),qaScreen=new T.Vector2(.35,-.94);
                  surface.onBeforeRender=(renderer,scene,camera)=>{
                    if(!reefQA.surveyFloor)return;
                    qaRay.setFromCamera(qaScreen,camera);
                    const h=qaRay.intersectObject(scene.getObjectByName('terrain'),false)[0];
                    reefQA.floorDepth=h ? -h.point.applyMatrix4(camera.matrixWorldInverse).z : null;
                    reefQA.springNear=camera.near;reefQA.surveyFloor=false;
                  };"""+needle)
                route.fulfill(body=code,content_type='text/javascript')
            page.route('**/art/coast/tidal-grotto.mjs*',observe_spring)
        page.add_init_script('window.reefQA={samples:[],photos:{},direction:"down"};')
        page.goto('http://127.0.0.1:'+str(cfg.port)+URL+('&coastDive=0' if cfg.baseline else ''),wait_until='domcontentloaded',timeout=180000)
        page.wait_for_function('window.__meguruRun?.renderer.stats3d()?.coastArt?.state==="ready"',timeout=180000)
        if not cfg.baseline:page.wait_for_function('window.__meguruRun.renderer.reefPassageReady',timeout=90000)
        def state():
            return page.evaluate("""()=>{const r=__meguruRun;return {id:r.world.regionId,x:r.player.x,z:r.player.z,
                 button:document.querySelector('#mgrTalk').textContent,three:r.renderer.is3D};}""")
        # Only this initial market position is seeded. All subsequent travel is the normal simulation.
        page.evaluate("""()=>{const r=__meguruRun,s=r.world.spots.find(s=>s.id==='fishmarket');r.setPlayer(s.x,s.z);window.coastSurvey=r.world;}""")
        # Collision-free approach to the shelf, in the mainland's survey frame.
        try:
            for point in WAYPOINTS[1:]:page.evaluate(WALK,point)
            if cfg.grotto:
                if not cfg.baseline:page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.grotto",timeout=120000)
                result['springApproaches']=[]
                for label,route in [('south',[]),('east',[(470,6212),(529,6298),(535,6358)]),
                       ('southwest',[(529,6298),(470,6212),(386,6150),(278,6148),(181,6196)]),
                       ('gate',[(278,6148),(386,6150),(400,6200)])]:
                    steps=[page.evaluate(WALK,point) for point in route]
                    camera=page.evaluate("""()=>{const r=__meguruRun,p=r.world.spots.find(s=>s.id==='seacave'),s=r.world.tidalGrotto||{x:p.x-78,z:p.z+158};r.sim.setCameraMotion(false);reefQA.surveyFloor=true;
                      r.sim.camera.yaw=Math.atan2(s.x-r.player.x,s.z-r.player.z);r.sim.camera.pitch=.29;
                      return {x:r.player.x,z:r.player.z,yaw:r.sim.camera.yaw};}""")
                    page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
                    page.locator('.mgr-wrap').screenshot(path=str(cfg.out/('spring-'+label+'.jpg')),type='jpeg',quality=88,timeout=120000)
                    if not cfg.baseline:
                        camera['near']=page.evaluate('reefQA.springNear')
                        camera['floorDepth']=page.evaluate('reefQA.floorDepth')
                        if label=='east':assert camera['floorDepth']>camera['near'],'foreground clip plane cuts through the sand'
                    result['springApproaches'].append(dict(label=label,steps=steps,camera=camera))
                if cfg.baseline:
                    result['authoredSpringAbsent']=page.evaluate('!__meguruRun.world.tidalGrotto && !__meguruRun.renderer.reefPassageReady');save();return
                result['springSurvey']=page.evaluate('()=>{const r=__meguruRun,s=r.world.tidalGrotto;return {x:s.x,z:s.z,water:s.waterY,gate:[400,6200],gateGround:r.renderer.reliefHeight(400,6200),centreBed:r.renderer.reliefHeight(s.x,s.z)};}')
            result['cave']=state();save()
            use_action(page,'もぐる')
            page.wait_for_function('window.__meguruRun.world.regionId==="deepsea" && document.querySelector("#mgrTravel").disabled===false && !document.querySelector("meter[aria-label*=サンゴ礁]")?.offsetWidth',timeout=180000)
            page.wait_for_function("document.querySelector('#mgrTalk').textContent.trim()==='うかぶ'",timeout=90000)
            result['reef']=state()
            page.evaluate("window.coastSurvey=__meguruRun.world;reefQA.direction='up'")
            result['shelfWalk']=[]
            for k in ['shelfedge','reef']:
                coord=page.evaluate("k=>{const s=__meguruRun.world.spots.find(s=>s.id===k);return [s.x,s.z];}",k)
                result['shelfWalk'].append(page.evaluate(WALK,coord))
            use_action(page,'うかぶ')
            if cfg.look:
                page.wait_for_function("reefQA.samples.some(s=>s.direction==='up' && s.progress>.18)",timeout=150000)
                box=page.locator('#mgrCanvas').bounding_box()
                x=box['x']+box['width']*.53;y=box['y']+box['height']*.75
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+24,y-min(175,box['height']*.56),steps=2);page.mouse.up()
            page.wait_for_function('window.__meguruRun.world.regionId==="sea" && document.querySelector("#mgrTravel").disabled===false && !document.querySelector("meter[aria-label*=サンゴ礁]")?.offsetWidth',timeout=180000)
            page.wait_for_function("document.querySelector('#mgrTalk').textContent.trim()==='もぐる'",timeout=90000)
            result['surface']=state()
            assert result['reef']['x']==0 and result['reef']['z']==250
            assert result['surface']['x']==400 and result['surface']['z']==6200
            assert not result['errors']
        finally:
            result['samples']=page.evaluate('reefQA.samples')
            photos=page.evaluate('reefQA.photos')
            for key,uri in photos.items():
                (cfg.out/(key+'.jpg')).write_bytes(base64.b64decode(uri.split(',',1)[1]))
            result['photos']=list(photos)
            save();b.close()
        for direction in ('down','up'):
            run=[s for s in result['samples'] if s['direction']==direction]
            assert len(run)>=14 and min(s['progress'] for s in run)<.09 and max(s['progress'] for s in run)>.91
            assert all(s['solids'] and s['canvas']==1 and s['swimmers']>=1 for s in run)
            assert max(b['progress']-a['progress'] for a,b in zip(run,run[1:]))<=.067
        if cfg.look:assert min(s['pitch'] for s in result['samples'] if s['direction']=='up')<-.6
        print(result['reef'],result['surface'],len(result['samples']),result['photos'])
if __name__=='__main__':main()
