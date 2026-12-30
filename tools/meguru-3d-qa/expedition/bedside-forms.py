"""Capture the actual seaside bedroom with each exact playable form, using the game's presenter."""
import argparse
import base64
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[3]
cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument('--url', required=True)
cli.add_argument('--out', type=Path, required=True)
cli.add_argument('--lines', nargs='*')
args = cli.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
lines = args.lines or sorted(p.name for p in (root/'assets/characters/expressions').iterdir() if p.is_dir())
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=[
        '--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=browser.new_context(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
    page=ctx.new_page()
    page.set_default_timeout(150000)
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.goto(args.url,wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'")
    page.evaluate("""()=>{
      const r=__meguruRun,h=r.world.harbour.facilities.find(f=>f.spot==='netHome' && f.use==='home'),b=h.fixtures.find(f=>f.kind==='bed')||h.fixtures[0];
      r.setPlayer(b.x-b.width*.5-20,b.z);r.sim.setCameraMotion(false);r.sim.camera.yaw=Math.PI;
      r.sim.camera.pitch=.055;r.player.heading=Math.PI;r.sim.placeParty();
    }""")
    page.get_by_role('button',name='ねる',exact=True).tap()
    page.wait_for_function("(__meguruRun.player.coastBedRest && performance.now()-__meguruRun.player.coastBedRest.began>900 && __meguruRun.renderer.char3dPresenter?.instanceOf(__meguruRun.player)?.anim.emotion==='sleeping')")
    page.evaluate("""async()=>{
      const r=__meguruRun, p=r.player, cp=r.renderer.char3dPresenter;
      const {SPEC}=await import('./character-3d/runtime.mjs');
      const T=await import('./vendor/three-0.170.0/three.module.min.js');
      let scene=cp.instanceOf(p).holder;while(scene.parent)scene=scene.parent;
      if(!scene.isScene)throw Error('Coastal bedroom scene unavailable');
      const present=cp.present.bind(cp);
      let key=null, done=null;
      // The capture harness changes only the selected player form. The live walk still
      // owns scale, material, face expression, pose, room, lights and camera.
      cp.present=(actor,info)=>present(actor,actor===p&&info&&key?{...info,specKey:key}:info);
      const original=scene.onAfterRender;
      scene.onAfterRender=function(renderer,world,camera,...more){
        original.call(this,renderer,world,camera,...more);
        if(!done||renderer.getRenderTarget()||!camera.isPerspectiveCamera)return;
        const i=cp.instanceOf(p);
        if(!i||i.tpl.id!==key.id||i.tpl.stage!==key.stage||i.anim.emotion!=='sleeping')return;
        const canvas=renderer.domElement, image=document.createElement('canvas');
        image.width=canvas.width;image.height=canvas.height;
        image.getContext('2d').drawImage(canvas,0,0);
        const v=new T.Vector3(), box=new T.Box3().setFromObject(i.root,true);
        let bounds=[1,1,0,0], visibleMeshes=0;
        i.root.traverseVisible(o=>{
          if(!o.isMesh)return;
          const pos=o.geometry.attributes.position;
          if(!pos)return;
          visibleMeshes++;
          for(let j=0;j<pos.count;j++){
            v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).project(camera);
            const x=.5+.5*v.x,y=.5-.5*v.y;
            bounds=[Math.min(bounds[0],x), Math.min(bounds[1],y), Math.max(bounds[2],x), Math.max(bounds[3],y)];
          }
        });
        const h=i.bones.head?.getWorldPosition(new T.Vector3()), bed=p.coastBedRest.fixture;
        const eyes=i.faces.flatMap(face=>face.eyes.map(mesh=>mesh.userData.shape));
        const headForward=i.bones.head?.getWorldDirection(new T.Vector3()).toArray();
        const record={faceExpressions:i.faces.map(face=>face.emotion),eyes,headForward,species:key.id,stage:key.stage,exact:key.exact,expression:i.anim.emotion,locomotion:i.locomotion,visibleMeshes,
          bodyBounds:bounds.map(n=>Math.round(n*10000)/10000),
          underside:box.min.y, bedTop:49.5, pillowGap:h?Math.hypot(h.x-bed.x,h.z+bed.z+bed.depth*.30):null,
          imageSize:[image.width,image.height],camera:camera.position.toArray(),photo:image.toDataURL('image/webp',.92).split(',')[1]};
        const fn=done;done=null;fn(record);
      };
      window.captureBedForm=(id,stage)=>new Promise((resolve,reject)=>{
        key=SPEC.specKeyFor({line:id,stage:stage-1});
        if(!key?.exact||key.stage!==stage){reject(Error('Missing exact player stage '+id+' '+stage));return;}
        const timer=setTimeout(()=>{done=null;reject(Error('No finished bedroom frame '+id+' '+stage));},25000);
        done=data=>{clearTimeout(timer);resolve(data);};
      });
    }""")
    for line in lines:
        records=[]
        for stage in range(1,9):
            snap=page.evaluate("([line,stage])=>captureBedForm(line,stage)",[line,stage])
            (args.out/(line+'-'+str(stage)+'.webp')).write_bytes(base64.b64decode(snap.pop('photo')))
            records.append(snap)
        (args.out/(line+'.json')).write_text(json.dumps(records,indent=2)+'\n')
        print(line,flush=True)
    page.get_by_role('button',name='おきる',exact=True).tap(force=True)
    page.wait_for_function('!__meguruRun.player.coastBedRest && !__meguruRun.player.coastBedRise')
    assert not errors,errors
    browser.close()
