"""Compare real pixel output and geometry submission on the local walkable coast."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

from harbor_soak import ROOT, URL

MODULE = 'art/coast/hinterland.mjs'
BASELINE = 'f8548ce1ad77bd6e1944e2402337b854467e4a9c'
POSES = {
    'quay':[310,4700,71,.04], 'quay-reverse':[310,4700,245,.04],
    'market':[900,5290,-143,-.055], 'market-inland':[900,5290,85,0],
    'grove':[3300,4770,-25,-.03], 'grove-reverse':[3300,4770,145,-.03],
    'lake':[4635,6260,-65,-.055], 'lake-east':[4635,6260,80,-.035],
    'summit':[3705,8855,164,-.055], 'summit-north':[3705,8855,-43,-.055],
    'snow-overlook':[3705,8855,180,.12], 'moraine':[3265,7640,-32,.12],
}
INLAND = 'const inland=world.hinterland ? addHinterland(T,scene,world,terr,keep,objects) : null;'
INLAND_UPDATE = 'inland?.(player,env,air,seconds);'
RENDER = 'renderer.render(scene, camera);'
SETUP = """
 if(world.hinterland){
   const oldScene=new T.Scene(),updateOld=oldForest(T,oldScene,world,terr,keep,objects);
   const original=oldScene.children.filter(o=>o.name==='watershed:canopy');
   const modified=scene.children.filter(o=>o.name==='watershed:canopy');
   const oldGroup=new T.Group(),newGroup=new T.Group();
   for(const m of original)oldGroup.add(m);
   for(const m of modified)newGroup.add(m);
   scene.add(oldGroup,newGroup);oldGroup.visible=false;
   const audit=window.canopyAudit={updateOld,
     select(i){oldGroup.visible=i===0;newGroup.visible=i===1;},
     calls:0,triangles:0};
   for(const mesh of [...original,...modified])mesh.onAfterRender=()=>{
     const g=mesh.geometry;audit.calls++;audit.triangles+=(g.index?.count||g.attributes.position.count)*mesh.count/3;
   };
 }"""
CAPTURE = """
 if(window.captureTrees && window.canopyAudit){
   const done=window.captureTrees;window.captureTrees=null;
   const result=[],audit=window.canopyAudit;
   for(let variant=0;variant<2;variant++){
     audit.select(variant);audit.calls=0;audit.triangles=0;
     renderer.render(scene,camera);
     result.push({calls:audit.calls,triangles:audit.triangles,totalCalls:renderer.info.render.calls,
       totalTriangles:renderer.info.render.triangles,image:renderer.domElement.toDataURL('image/png').split(',')[1]});
   }
   done(result);
 }"""


def replace_once(source, marker, suffix):
    if source.count(marker)!=1:raise ValueError(f'Local source hook changed: {marker}')
    return source.replace(marker, marker+suffix)


def patch(route, kind):
    response=route.fetch()
    body=response.text()
    if kind=='forest':
        body="import {addHinterland as oldForest} from './hinterland-baseline.mjs';\n"+body
        body=replace_once(body,INLAND,SETUP)
        body=replace_once(body,INLAND_UPDATE,'if(world.hinterland)canopyAudit.updateOld(player,env,air,seconds);')
    else:
        body=replace_once(body,RENDER,CAPTURE)
    route.fulfill(response=response,body=body)


def pixels(output, name, rows):
    images=[]
    for idx,row in enumerate(rows):
        png=base64.b64decode(row.pop('image'))
        (output/f'{name}-{idx}.png').write_bytes(png)
        images.append(Image.open(io.BytesIO(png)).convert('RGB'))
    diff=ImageChops.difference(*images)
    r,g,b=diff.split()
    max_channel=ImageChops.lighter(ImageChops.lighter(r,g),b)
    histogram=max_channel.histogram()
    return {'size':list(diff.size),'maxError':max_channel.getextrema()[1],
            'changedPixels':sum(histogram[1:]),'pixelChangeOver8pct':100*sum(histogram[9:])/sum(histogram),
            'meanAbsolutePixelError':sum(ImageStat.Stat(diff).mean)/3}


def run(page, port, baseline, candidate, out, poses, settle_frames):
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    def module(body):
        return lambda route:route.fulfill(body=body,content_type='text/javascript')
    page.route('**/hinterland.mjs*',module(candidate))
    page.route('**/hinterland-baseline.mjs',module(baseline))
    page.route('**/panorama.mjs*',lambda route:patch(route,'forest'))
    page.route('**/meguru-3d.mjs*',lambda route:patch(route,'engine'))
    page.goto(f'http://127.0.0.1:{port}'+URL+'&coastHinterland=1',wait_until='domcontentloaded',timeout=180000)
    page.wait_for_function("""window.canopyAudit && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'""",
                           timeout=180000)
    result=[]
    for name in poses:
        page.evaluate("""([x,z,deg,pitch])=>{const r=__meguruRun;r.setPlayer(x,z);
          r.sim.setCameraMotion(false);r.sim.camera.yaw=deg*Math.PI/180;r.sim.camera.pitch=pitch;
          r.player.heading=r.sim.camera.yaw;r.sim.placeParty();}""", POSES[name])
        # Ground-follow height eases over rendered frames after large QA relocations.
        # Existing measurements used four animation callbacks, including approach transients.
        if settle_frames:
            print('Settling',name,settle_frames,'rendered frames',flush=True)
            first=page.evaluate('__meguruRun.renderer.frames3d()')
            page.wait_for_function('n=>__meguruRun.renderer.frames3d()>=n',arg=first+settle_frames,timeout=600000)
        else:
            page.evaluate('()=>new Promise(r=>{let n=0;function tick(){if(++n===4)r();else requestAnimationFrame(tick)}tick()})')
        rows=page.evaluate('()=>new Promise(done=>window.captureTrees=done)')
        difference=pixels(out,name,rows)
        result.append({'pose':name,'camera':POSES[name],'before':rows[0],'after':rows[1],**difference})
        print(name, rows[0]['calls'], '->', rows[1]['calls'],'calls;',difference['changedPixels'],'pixels differ',flush=True)
    assert not errors, errors
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=3271)
    parser.add_argument('--baseline',default=BASELINE)
    parser.add_argument('--candidate',type=Path,default=ROOT/MODULE)
    parser.add_argument('--poses',nargs='+',choices=POSES,default=list(POSES))
    parser.add_argument('--settle-frames',type=int,default=32,help='Actual rendered frames before capture, or 0 for four RAF callbacks')
    parser.add_argument('--chromium',default='/usr/bin/chromium')
    parser.add_argument('--characterize',action='store_true',help='Report deliberately different test geometry')
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    if not 1<=args.port<=65535:parser.error('Invalid local port')
    baseline=subprocess.check_output(['git','-C',str(ROOT),'show',args.baseline+':'+MODULE])
    candidate=args.candidate.read_bytes()
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        rows=run(page,args.port,baseline,candidate,args.out,args.poses,args.settle_frames)
        version=browser.version
        browser.close()
    data={'baseline':args.baseline,'candidateSha256':hashlib.sha256(candidate).hexdigest(),
          'browser':version,'settleFrames':args.settle_frames,'backend':'Linux Chromium ANGLE SwiftShader, iPhone 13 dimensions, DPR 1','views':rows}
    (args.out/'measurement.json').write_text(json.dumps(data,indent=2)+'\n')
    if not args.characterize and any(row['changedPixels'] for row in rows):
        raise SystemExit('Canopy color buffers differ; see per-view pixel counts and magnitudes')


if __name__=='__main__':
    main()
