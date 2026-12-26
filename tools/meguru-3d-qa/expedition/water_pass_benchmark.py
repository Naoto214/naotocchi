"""Compare real harbor frames in one WebGL context, holding simulation and camera fixed."""
import argparse
import base64
import io
import json
from pathlib import Path
import statistics
import subprocess
from urllib.parse import urlsplit

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

BASE = 'd2e4e3b6be3a482e7cc8653076de69b3ba83a190'
ROOT = Path(__file__).resolve().parents[3]
POSES = {
    'beach': [-656,6400,-127,.02],
    'market': [900,5290,-143,-.055],
    'quay': [115,4730,-100,.02],
    'cave': [290,7530,-85,.13],
}
PLACE = """([x,z,yaw,pitch])=>{
  const r=__meguruRun;
  r.setPlayer(x,z);r.sim.camera.yaw=yaw*Math.PI/180;r.sim.camera.pitch=pitch;
  r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
}"""
SAMPLE = """({pairs,record})=>{
 const {renderer,scene,camera,water,old,direct,sky}=window.qaWater;
 const gl=renderer.getContext(), modes=water.material, result={frames:{},images:{}};
 const px=new Uint8Array(4);
 const selections={previous:old,layered:direct[0],direct,offshore:modes};
 const beforeShadow=renderer.shadowMap.autoUpdate;
 renderer.shadowMap.autoUpdate=false; // a stationary sun and stationary casters
 function draw(mode){
   water.material=selections[mode];
   const start=performance.now();
   renderer.render(scene,camera);
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
   return performance.now()-start;
 }
 try{
   for(const mode of Object.keys(selections)){
     draw(mode);result.frames[mode]=[];
     if(record)result.images[mode]=renderer.domElement.toDataURL('image/png').split(',')[1];
   }
   for(let i=0;i<pairs;i++){
     // Rotate the first method and reverse direction in alternate cycles.
     const order=Object.keys(selections);
     if(Math.floor(i/order.length)%2)order.reverse();
     const shift=i%order.length;order.push(...order.splice(0,shift));
     for(const mode of order)result.frames[mode].push(draw(mode));
   }
   // Count covered sky pixels after opaque geometry. Clear only colour before
   // the far-depth sky draw, retaining scene depth, and read immediately after.
   // Keep this diagnostic outside the timing loop and restore scene state.
   const original=sky.material.fragmentShader;
   const pre=sky.onBeforeRender,post=sky.onAfterRender;
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const bits=new Uint8Array(w*h*4);
   const clear=renderer.getClearColor(window.qaWater.clearColor), alpha=renderer.getClearAlpha();
   let skyPixels=0;
   try{
     sky.material.fragmentShader='void main(){gl_FragColor=vec4(1.);}';
     sky.material.needsUpdate=true;
     sky.onBeforeRender=()=>{renderer.setClearColor(0,1);renderer.clear(true,false,false)};
     sky.onAfterRender=()=>{
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bits);
       skyPixels=0;for(let i=0;i<bits.length;i+=4)if(bits[i]===255)skyPixels++;
     };
     result.skyPixels={};
     for(const mode of ['layered','offshore']){
       water.material=selections[mode];renderer.render(scene,camera);result.skyPixels[mode]=skyPixels;
     }
   }finally{
     sky.material.fragmentShader=original;sky.material.needsUpdate=true;
     sky.onBeforeRender=pre;sky.onAfterRender=post;renderer.setClearColor(clear,alpha);
   }
   result.triangles=renderer.info.render.triangles;
   result.size=[gl.drawingBufferWidth,gl.drawingBufferHeight];
   result.timers=!!gl.getExtension('EXT_disjoint_timer_query_webgl2');
   return result;
 }finally{water.material=modes;renderer.shadowMap.autoUpdate=beforeShadow;}
}"""


# This path uses the game's own animation loop. It includes sky-field refresh,
# character pose, culling, input and the renderer's normal presentation.
MOTION = """([mode,duration])=>new Promise((done,reject)=>{
 const H=qaWater,sim=__meguruRun.sim,frame=()=>__meguruRun.renderer.frames3d();
 const cam=sim.camera, original=H.water.material, yaw=cam.yaw, pitch=cam.pitch;
 const direct=mode==='direct';H.runDirect=direct;H.water.material=direct?H.direct:original;
 let started,startFrame,lastFrame,lastAt;const gaps=[];
 function tick(t){
   if(started===undefined){started=t;startFrame=lastFrame=frame();lastAt=t;}
   const phase=Math.min(1,(t-started)/duration)*Math.PI*2;
   cam.yaw=yaw+.32*Math.sin(phase);cam.pitch=pitch+.075*Math.sin(phase*2);
   if(frame()!==lastFrame){gaps.push(t-lastAt);lastAt=t;lastFrame=frame();}
   if(t-started<duration){requestAnimationFrame(tick);return;}
   H.water.material=original;H.runDirect=false;cam.yaw=yaw;cam.pitch=pitch;
   if(!gaps.length){reject(Error('No drawn frames'));return;}
   gaps.sort((a,b)=>a-b);
   done({mode,seconds:(t-started)/1000,frames:frame()-startFrame,
      p95:gaps[Math.ceil(gaps.length*.95)-1]});
 }
 requestAnimationFrame(tick);
})"""


WEATHER_FRAME = """()=>{
 const {scene,camera,water,renderer,direct}=qaWater;
 const materials=water.material, wet=materials[0].uniforms.rainfall;
 const density=wet.value;
 const gl=renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
 function render(){
   renderer.render(scene,camera);
   const rgb=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
   return rgb;
 }
 const visual=render();
 let dry, directLight;
 try {wet.value=0.; dry=render();wet.value=density;water.material=direct;directLight=render();}
 finally {water.material=materials;wet.value=density;}
 let rainPixels=0,delta=0;
 for(let i=0;i<visual.length;i+=4){
   let visible=false;
   for(let k=i;k<i+3;k++){
     if(Math.abs(visual[k]-dry[k])>1)visible=true;
     delta+=Math.abs(visual[k]-directLight[k]);
   }
   if(visible)rainPixels++;
 }
 return {density, soundDensity:__meguruRun.renderer.soundscape().air.rain,
   rainPixels, pixels:w*h, reflectionFieldMean:delta/(w*h*3)};
}"""


def instrument(source):
    previous = subprocess.check_output(['git','show',BASE+':art/coast/panorama.mjs'],cwd=ROOT,text=True)
    old = previous[previous.index('function harborSea('):previous.index('export function composeCoast')].replace('function harborSea(', 'function previousSea(',1)
    source = old + source
    anchor = '    const foam=scene.getObjectByName'
    assert anchor in source
    source = source.replace(anchor, """    const variant=(m,fragmentShader)=>keep(new T.ShaderMaterial({uniforms,
      vertexShader:m.vertexShader,fragmentShader,side:m.side,defines:m.defines,
      transparent:m.transparent,depthWrite:m.depthWrite}));
    const old=variant(water.material[0],previousSea(visibleSky,baked));
    const direct=water.material.map(m=>variant(m,harborSea(visibleSky,baked)));
    window.qaWater={water,sky,scene,renderer,old,direct,clearColor:new T.Color()};
""" + anchor)
    anchor = '    sky.position.copy(camera.position);'
    assert anchor in source
    source=source.replace('    refreshWaterSky?.(seconds,env);','    if(!window.qaWater?.runDirect) refreshWaterSky?.(seconds,env);')
    return source.replace(anchor, anchor+'\n    if(window.qaWater)window.qaWater.camera=camera;')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--captures',type=Path)
    parser.add_argument('--chromium',help='Chromium executable. Otherwise use the installed Playwright WebKit.')
    parser.add_argument('--webkit',help='Path to a Playwright WebKit launcher when not installed in the default browser cache.')
    parser.add_argument('--pairs',type=int,default=6)
    parser.add_argument('--weather',action='store_true',help='Check the water against rainy, clear and snowy skies in the main game loop.')
    parser.add_argument('--motion',type=float,default=0,help='Also compare four real-time camera sweeps per view; seconds each.')
    parser.add_argument('--poses',nargs='+',choices=POSES,default=list(POSES))
    args=parser.parse_args()
    if not (1<=args.port<=65535 and args.pairs>0):parser.error('Invalid port or pair count.')
    source=instrument((ROOT/'art/coast/panorama.mjs').read_text())
    url=(f'http://127.0.0.1:{args.port}/index.html?meguru3d=1&meguruEnvQA=1&scene=sea'
         '&coastArt=B&seaScenery=1&harborLife=1&coastReflection=cache')
    rows={}
    weather=[]
    with sync_playwright() as pw:
        browser=(pw.chromium.launch(executable_path=args.chromium,args=['--enable-unsafe-swiftshader'])
                 if args.chromium else pw.webkit.launch(executable_path=args.webkit))
        client='Chromium' if args.chromium else 'WebKit'
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        errors=[]
        page.on('pageerror',lambda e:errors.append(type(e).__name__))
        def diagnostics(message):
            if message.type=='error' or 'Textures of render targets cannot be cloned' in message.text:
                errors.append(message.type)
        page.on('console',diagnostics)
        page.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
        def serve_source(route):
            name=urlsplit(route.request.url).path
            if name.endswith('/panorama.mjs'):
                route.fulfill(body=source,content_type='text/javascript')
            elif name.endswith('/breakwater.mjs'):
                route.fulfill(path=ROOT/'art/coast/breakwater.mjs',content_type='text/javascript')
            elif name.endswith('/bay-floor.webp'):
                route.fulfill(path=ROOT/'art/coast/surfaces/bay-floor.webp',content_type='image/webp')
            else:route.continue_()
        page.route('**/art/coast/**',serve_source)
        page.goto(url,wait_until='domcontentloaded',timeout=180000)
        page.wait_for_function("""window.qaWater?.camera && window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'
         && qaWater.water.material[0].uniforms.bayFloor.value.image?.width>0
         && qaWater.water.material[0].uniforms.lowSky.value.image?.width>0""",timeout=180000)
        page.evaluate("__meguruRun.renderer.setAdaptiveDpr(false)")
        for label,value in [('時刻','evening'),('季節','summer'),('天候','sunny')]:
            page.eval_on_selector(f'select[aria-label="{label}"]', '(s,v)=>{s.value=v;s.dispatchEvent(new Event("change"))}',value)
        page.wait_for_function("""(()=>{const e=__meguruRun.renderer.soundscape().env;
            return e.time==='evening' && e.season==='summer' && e.weather==='sunny';})()""")
        for name in args.poses:
            page.evaluate(PLACE,POSES[name])
            page.wait_for_function('f=>__meguruRun.renderer.frames3d()>=f+5',arg=page.evaluate('()=>__meguruRun.renderer.frames3d()'),timeout=90000)
            sample=page.evaluate(SAMPLE,dict(pairs=args.pairs,record=True))
            data={}
            for mode,encoded in sample.pop('images').items():
                png=base64.b64decode(encoded);data[mode]=np.asarray(Image.open(io.BytesIO(png)).convert('RGB'),dtype=np.int16)
                if args.captures:
                    args.captures.mkdir(parents=True,exist_ok=True)
                    (args.captures/f'{name}-{mode}.png').write_bytes(png)
            for label,first,second in [('depthPassDiff','layered','direct'),('reflectionFieldDiff','direct','offshore')]:
                diff=abs(data[first]-data[second])
                sample[label]={'rgbMean':round(float(diff.mean()),5),'pixelsOverTwo':int((diff.max(axis=2)>2).sum()),'pixels':int(diff.shape[0]*diff.shape[1])}
            sample['medianMs']={m:round(statistics.median(v),2) for m,v in sample['frames'].items()}
            if args.motion:
                sample['moving']=[page.evaluate(MOTION,[m,args.motion*1000])
                    for m in ['direct','offshore','offshore','direct']]
            rows[name]=sample
            print(name,sample['medianMs'],sample['depthPassDiff'],flush=True)
        if args.weather:
            page.evaluate(PLACE,POSES['beach'])
            for light,condition in [('day','rain'),('night','rain'),('evening','snow'),('morning','sunny')]:
                for label,val in [('時刻',light),('天候',condition)]:
                    page.eval_on_selector(f'select[aria-label="{label}"]','(s,v)=>{s.value=v;s.dispatchEvent(new Event("change"))}',val)
                page.wait_for_function("""([light,condition])=>{const e=__meguruRun.renderer.soundscape().env;
                    const wet=window.qaWater.water.material[0].uniforms.rainfall.value;
                    return e.time===light && e.weather===condition && (condition==='rain'?wet>.2:wet<.001);}
                """,arg=[light,condition],timeout=90000)
                page.wait_for_function('f=>__meguruRun.renderer.frames3d()>=f+4',arg=page.evaluate('()=>__meguruRun.renderer.frames3d()'))
                observed=page.evaluate(WEATHER_FRAME)
                assert abs(observed['density']-observed['soundDensity'])<1.e-5
                assert (observed['rainPixels']>2) == (condition=='rain')
                weather.append(dict(light=light,weather=condition,**observed))
        browser.close()
    if errors:raise RuntimeError(f'{len(errors)} browser errors')
    args.out.write_text(json.dumps({'baseline':BASE,'platform':f'Linux {client} software WebGL, iPhone 13 viewport, DPR 1',
        'measure':'stationary complete game frame, CPU render start through a synchronous one-pixel readback, ms',
        'clock':'simulation held within a synchronous sample; generated sky, sunlight and character identical in every mode',
        'samples':rows,'weather':weather},indent=2)+'\n')


if __name__ == '__main__':
    main()
