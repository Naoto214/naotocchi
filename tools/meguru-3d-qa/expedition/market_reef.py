"""Measure the private market's real contact water in an otherwise identical, frozen WebKit frame."""
import argparse
import base64
import json
import statistics
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from rock_submission import open_game

QUERY = ('/expedition/index.html?scene=market&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1'
         '&harborLife=1&coastHinterland=1&coastCity=1&coastShipyard=1&coastValley=1&coastRainshadow=1'
         '&coastFishing=shoal&coastGondola=1&coastHeadland=retained&coastOuterPort=1')
VIEWS = [('market', 900,5290,-143,-.055,'summer','evening','sunny'),
         ('cove', 846,5465,-152,.09,'summer','evening','sunny'),
         ('bank', -377,5870,-32,.08,'autumn','day','sunny'),
         ('night', 846,5465,-152,.09,'winter','night','rain')]

PROBE = """async () => {
 const {renderer,scene,camera}=qaDraws,water=scene.getObjectByName('water:sea');
 const granite=scene.getObjectByName('foreshore:granite'),sedge=scene.getObjectByName('foreshore:salt-grass');
 const u=[].concat(water.material)[0].uniforms,texture=u.reefContact.value;
 const tide=await import(new URL('./world-atmosphere.mjs',document.baseURI));
 if(texture.image?.width!==119 || texture.image?.height!==136 || !sedge.isInstancedMesh)throw Error('incomplete strand');
 const gl=renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
 const read=()=>{const buf=new Uint8Array(4*width*height);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buf);return buf;};
 const draw=()=>{renderer.render(scene,camera);};
 const original={x:u.reefBounds.value.x,t:u.elapsed.value,s:u.surf.value};
 const choose=on=>u.reefBounds.value.x=on?original.x:1e7;
 const ms={on:[],off:[]},pixel=new Uint8Array(4);
 try{
  const at=16.8;u.elapsed.value=at;u.surf.value=tide.shorelinePulse(at);
  choose(false);draw();const old=read(),control=[renderer.info.render.calls,renderer.info.render.triangles];
  choose(true);draw();const current=read(),counts=[renderer.info.render.calls,renderer.info.render.triangles];
  let changed=0,total=0;for(let i=0;i<old.length;i+=4){
   const d=Math.abs(old[i]-current[i])+Math.abs(old[i+1]-current[i+1])+Math.abs(old[i+2]-current[i+2]);
   changed+=d>0?1:0;total+=d;
  }
  const png=renderer.domElement.toDataURL('image/png').split(',')[1],present=window.__meguruRun;
  for(let i=0;i<4;i++)for(const on of (i%2?[true,false]:[false,true])){
   choose(on);const start=performance.now();draw();
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);ms[on?'on':'off'].push(performance.now()-start);
  }
  return {png,width,height,control,counts,changed,channelDelta:total/(width*height*3),frameTimeMs:ms,
   sedgeInstances:sedge.count,sedgeTrianglesPerTuft:sedge.geometry.attributes.position.count/3,
   rockBytes:Object.values(granite.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0),
   map:[texture.image.width,texture.image.height],player:[present.player.x,present.player.z],region:present.world.regionId};
 }finally{u.reefBounds.value.x=original.x;u.elapsed.value=original.t;u.surf.value=original.s;}
}"""

def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('base');args.add_argument('out',type=Path);args.add_argument('--webkit')
    a=args.parse_args()
    if urlsplit(a.base).hostname not in {'localhost','127.0.0.1','::1'}: args.error('Use a local trial build')
    a.out.mkdir(parents=True,exist_ok=True)
    report={'renderer':'Linux Playwright WebKit, software WebGL, iPhone 13 viewport, DPR 1',
            'control':'same renderer and geometry, only reef contact sampling moved outside the view',
            'timing':'4 alternating draws with synchronous readback. The environment has concurrent workloads.',
            'views':{},'errors':[]}
    with sync_playwright() as pw:
        b=pw.webkit.launch(executable_path=a.webkit)
        page=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        page.on('pageerror',lambda e:report['errors'].append(str(e)[:1000]))
        page.on('console',lambda m:report['errors'].append(m.text[:1000]) if m.type=='error' else None)
        open_game(page,a.base.rstrip('/')+QUERY)
        for name,x,z,yaw,pitch,season,time,weather in VIEWS:
            for label,value in [('季節',season),('時刻',time),('天候',weather)]:
                page.get_by_label(label,exact=True).select_option(value,force=True)
            frame=page.evaluate("""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=y*Math.PI/180;
              r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
              r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx:document.querySelector('#mgrCanvas').getContext('2d'),W:338,H:323});
              return r.renderer.frames3d();}""",[x,z,yaw,pitch])
            page.wait_for_function('n=>__meguruRun.renderer.frames3d()>n+7',arg=frame,timeout=150000)
            data=page.evaluate(PROBE)
            (a.out/(name+'.png')).write_bytes(base64.b64decode(data.pop('png')))
            assert data['control']==data['counts'] and data['region']=='sea'
            if name in ('market','cove'): assert data['changed']>150
            data['medianMs']={k:round(statistics.median(v),1) for k,v in data['frameTimeMs'].items()}
            data['environment']=[season,time,weather]
            data['bearingDegrees']=yaw;data['pitchRadians']=pitch
            report['views'][name]=data
            (a.out/'profile.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
            print(name,data['counts'],data['changed'],data['sedgeInstances'],data['medianMs'],flush=True)
        b.close()
    if report['errors']:raise RuntimeError(report['errors'])

if __name__=='__main__':main()
