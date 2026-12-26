"""Photograph a playable local harbor, swapping only its v35 and candidate water."""
import argparse
import base64
import json
from io import BytesIO
import statistics
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from rock_submission import open_game

ROOT=Path(__file__).resolve().parents[3]
QUERY='/expedition/index.html?scene=market&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastShipyard=1&coastValley=1&coastRainshadow=1&coastFishing=shoal&coastGondola=1&coastHeadland=retained&coastOuterPort=1'
VIEWS=[
    ('market',900,5290,-143,-.055,'sunny','evening'),
    ('strand',846,5465,-152,.09,'sunny','evening'),
    ('bay',-472,6400,-113,.11,'sunny','day'),
    ('cave',290,7530,-85,.13,'rain','evening'),
    ('reverse',846,5465,28,.03,'sunny','evening'),
    ('night',846,5465,-152,.09,'sunny','night'),
    ('interior',None,None,150,.08,'sunny','evening'),
]
POSE="""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=y*Math.PI/180;
  r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
  const ctx=document.querySelector('#mgrCanvas').getContext('2d');
  r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx,W:338,H:323});}"""
PROBE="""async ({time,samples,surfaceOnly})=>{
  const tide=await import(new URL('./world-atmosphere.mjs',document.baseURI));
  const {renderer,camera,scene}=qaDraws,boat=scene.getObjectByName('water:sea'),live=boat.material;
  const next=[].concat(live),u=next[0].uniforms,old=next.map(m=>{
    const clone=m.clone();clone.uniforms=m.uniforms;clone.fragmentShader=window.qaPriorWater;return clone;});
  const ground=scene.getObjectByName('terrain');
  if(!ground)throw Error('Cannot locate the intertidal sand');
  const sand=ground.material,oldSand=sand.clone();
  oldSand.onBeforeCompile=(s,r)=>{window.qaOldSand=true;try{sand.onBeforeCompile(s,r);}finally{window.qaOldSand=false;}};
  oldSand.customProgramCacheKey=()=>sand.customProgramCacheKey()+'-v35';
  const choose=k=>{boat.material=k==='v35'?(Array.isArray(live)?old:old[0]):live;ground.material=k==='v35'?oldSand:sand;};
  const gl=renderer.getContext(),pixel=new Uint8Array(4),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const player=__meguruRun.player;
  const room=__meguruRun.world.harbour.facilities.find(h=>Math.abs(player.x-h.x)<h.width/2 && Math.abs(player.z-h.z)<h.depth/2);
  const result={inside:room?.label||null,size:[w,h],pose:[camera.position.x,camera.position.y,camera.position.z],
    spot:document.querySelector('.mgr-spot')?.textContent,environment:[u.late.value,u.dark.value,u.cloud.value,u.rainfall.value],
    draws:{},timings:{v35:[],candidate:[]},images:{},pixelChanges:0,maxDifference:0};
  const read=()=>{const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
  const t=u.elapsed.value,sw=u.surf.value,render=()=>{renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);};
  try{
    const buffers=[];
    for(const k of ['v35','candidate','later']){
      choose(k);u.elapsed.value=time+(k==='later'?2.5:0);u.surf.value=tide.shorelinePulse(u.elapsed.value);
      let waterCalls=0;const original=boat.onBeforeRender;
      boat.onBeforeRender=function(){waterCalls++;return original.apply(this,arguments);};
      try{render();}finally{boat.onBeforeRender=original;}
      result.draws[k]=[renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.textures,waterCalls];
      if(k!=='later')buffers.push(read());
      result.images[k]=renderer.domElement.toDataURL('image/png').split(',')[1];
    }
    const [before,after]=buffers;
    for(let i=0;i<before.length;i+=4){
      const difference=Math.max(Math.abs(before[i]-after[i]),Math.abs(before[i+1]-after[i+1]),
                                Math.abs(before[i+2]-after[i+2]));
      if(difference>2)result.pixelChanges++;
      result.maxDifference=Math.max(result.maxDifference,difference);
    }
    u.elapsed.value=time;u.surf.value=tide.shorelinePulse(time);
    for(let i=0;i<samples;i++)for(const k of i%2?['candidate','v35']:['v35','candidate']){
      choose(k);const start=performance.now();render();result.timings[k].push(performance.now()-start);}
    if(surfaceOnly){
      const cameraLayers=camera.layers.mask,waterLayers=boat.layers.mask;
      const clear=renderer.autoClear,background=scene.background;
      result.waterPassMs={v35:[],candidate:[]};
      try{
        // Keep the regular opaque depth buffer. Only resubmit the two water
        // passes, fenced on the CPU, while retaining camera matrices and mip LOD.
        camera.layers.set(31);boat.layers.enable(31);renderer.autoClear=false;scene.background=null;
        for(let i=0;i<12;i++)for(const k of i%2?['candidate','v35']:['v35','candidate']){
          choose(k);
          const start=performance.now();render();
          result.waterPassMs[k].push(performance.now()-start);
          if(renderer.info.render.calls!==2)throw Error('Expected exactly two coastal water passes');
        }
      }finally{
        camera.layers.mask=cameraLayers;boat.layers.mask=waterLayers;renderer.autoClear=clear;scene.background=background;
      }
    }
  }finally{boat.material=live;ground.material=sand;oldSand.dispose();old.forEach(m=>m.dispose());u.elapsed.value=t;u.surf.value=sw;}
  return result;
}"""

LIVE_CONTACT="""()=>{
  const {renderer,camera,scene,THREE:T}=qaDraws,water=scene.getObjectByName('water:sea');
  const current=water.material,materials=[].concat(current),u=materials[0].uniforms,ship=u.vessel.value.clone(),unit=u.vesselUnit.value;
  const noSun=materials.map(m=>{const shadow=m.clone();shadow.uniforms=m.uniforms;
    const src=m.fragmentShader.replace(/col\\+=skylit\\*[^;]+;/,'col+=vec3(0.);');
    if(src===m.fragmentShader)throw Error('Missing sun contribution');shadow.fragmentShader=src;return shadow;});
  const w=renderer.domElement.width,h=renderer.domElement.height;
  const frame=()=>{renderer.render(scene,camera);return renderer.domElement.toDataURL('image/png').split(',')[1];};
  const project=(x,y,z)=>{const p=new T.Vector3(x,y,z).project(camera);return [Math.round(w*(.5+.5*p.x)),Math.round(h*(.5-.5*p.y))];};
  const result={clock:u.elapsed.value,sun:u.solar.value.toArray(),wind:u.gust.value.toArray(),weather:u.cloud.value,
    berth:[ship.x,ship.y],boatUnit:unit,waterline:project(ship.x,0,ship.y),sunPixel:project(...camera.position.clone().addScaledVector(u.solar.value,13000).toArray())};
  try{
    result.live=frame();u.vessel.value.set(1e7,1e7,0,1);result.noHull=frame();
    u.vessel.value.copy(ship);water.material=Array.isArray(current)?noSun:noSun[0];result.noSun=frame();
  }finally{u.vessel.value.copy(ship);water.material=current;noSun.forEach(m=>m.dispose());}
  return result;
}"""


def water_contributions(images,waterline):
    x,y=waterline
    boxes={'waterline':(x-29,y-3,x+35,y+14),'middle':(x-26,y+14,x+44,y+41),'foreground':(x-25,y+41,x+44,y+68)}
    result={}
    for key,baseline in [('ship','noHull'),('sun','noSun')]:
        delta=ImageChops.difference(images['live'],images[baseline])
        r,g,b=delta.split();peak=ImageChops.lighter(r,ImageChops.lighter(g,b))
        result[key]={band:sum(peak.crop(bounds).histogram()[4:]) for band,bounds in boxes.items()}
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('out',type=Path)
    parser.add_argument('--attribution',action='store_true',help='Measure hull and sun contributions in three unfrozen market frames.')
    parser.add_argument('--water-pass',action='store_true',help='Re-submit only the two water passes against the existing depth buffer.')
    parser.add_argument('--samples',type=int,default=4)
    parser.add_argument('--previous',default='83ab63d0')
    parser.add_argument('--webkit')
    parser.add_argument('--views',nargs='+',choices=[v[0] for v in VIEWS],default=[v[0] for v in VIEWS])
    args=parser.parse_args()
    if args.samples<1:
        parser.error('At least one paired sample is required.')
    if urlsplit(args.base).hostname not in {'localhost','127.0.0.1','::1'}:
        parser.error('Use a local private-room rehearsal.')
    old_source=subprocess.check_output(['git','show',args.previous+':art/coast/panorama.mjs'],cwd=ROOT,text=True)
    old=old_source[old_source.index('function harborSea('):old_source.index('export function composeCoast')]
    shader=(ROOT/'art/coast/panorama.mjs').read_text()
    old_strand=subprocess.check_output(['git','show',args.previous+':art/coast/strand-material.mjs'],cwd=ROOT,text=True)
    prior_sand=old_strand[old_strand.index('export function tidalSand('):].replace('export function tidalSand','function previousTidalSand',1)
    shader=old.replace('function harborSea(','function previousHarborSea(',1)+'\n'+prior_sand+'\n'+shader
    shader=shader.replace('if(world.hinterland)tidalSand(shader,uniforms,baked);',
                          'if(world.hinterland)(window.qaOldSand?previousTidalSand:tidalSand)(shader,uniforms,baked);')
    shader=shader.replace('    water.material=keep(new T.ShaderMaterial({','    window.qaPriorWater=previousHarborSea(reflectedSky,baked);\n    water.material=keep(new T.ShaderMaterial({',1)
    args.out.mkdir(exist_ok=True,parents=True)
    report={}
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        page.set_default_timeout(120000)
        errors=[]
        def issue(message):
            errors.append(str(message)[:300]);print(errors[-1],flush=True)
        page.on('pageerror',issue)
        page.on('console',lambda msg:issue(msg.text) if msg.type=='error' else None)
        page.route('**/art/coast/strand-material.mjs*',lambda r:r.fulfill(body=(ROOT/'art/coast/strand-material.mjs').read_text(),content_type='text/javascript'))
        page.route('**/art/coast/panorama.mjs*',lambda r:r.fulfill(body=shader,content_type='text/javascript'))
        open_game(page,args.base.rstrip('/')+QUERY)
        print('Loaded market and terrain.',flush=True)
        for name,x,z,y,p,weather,day in VIEWS:
            if name not in args.views:
                continue
            for label,value in [('季節','summer'),('時刻',day),('天候',weather)]:
                page.locator(f'select[aria-label="{label}"]').select_option(value,force=True)
            page.wait_for_function("a=>{const e=__meguruRun.renderer.soundscape().env;return e.time===a[0] && e.weather===a[1]}",arg=[day,weather])
            if name=='interior':
                x,z=page.evaluate("""()=>{const f=__meguruRun.world.harbour.facilities.find(q=>q.use==='fish');
                  return [f.doorX,f.z];}""")
            page.evaluate(POSE,[x,z,y,p])
            start=page.evaluate('()=>__meguruRun.renderer.frames3d()')
            page.wait_for_function('f=>__meguruRun.renderer.frames3d()>=f+8',arg=start)
            row=page.evaluate(PROBE,{'time':16.8,'samples':args.samples,'surfaceOnly':args.water_pass})
            for variant,encoded_image in row.pop('images').items():
                path=args.out/f'{name}-{variant}.png'
                path.write_bytes(base64.b64decode(encoded_image))
            assert len({tuple(a) for a in row['draws'].values()})==1,row['draws']
            row['medianMs']={k:round(statistics.median(vals),2) for k,vals in row.pop('timings').items()}
            row.update(gamePose=[x,z,y,p],weather=weather,time=day)
            if name=='interior' and row['inside']!='魚市場':
                raise AssertionError(f'Expected fish market interior, found {row["inside"]}')
            if name=='market' and args.attribution:
                row['liveSamples']=[]
                for _ in range(3):
                    start=page.evaluate('()=>__meguruRun.renderer.frames3d()')
                    page.wait_for_function('f=>__meguruRun.renderer.frames3d()>f+5',arg=start)
                    sample=page.evaluate(LIVE_CONTACT)
                    images={k:Image.open(BytesIO(base64.b64decode(sample.pop(k)))).convert('RGB')
                            for k in ('live','noHull','noSun')}
                    sample['contributionPixels']=water_contributions(images,sample['waterline'])
                    row['liveSamples'].append(sample)
            report[name]=row
            (args.out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
            print(name,row['draws']['candidate'],row['pixelChanges'],row['spot'],row['medianMs'],flush=True)
        browser.close()
        if errors:
            raise AssertionError(errors[:4])


if __name__=='__main__':
    main()
