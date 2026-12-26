"""Compare historical and current intertidal shading in one local, frozen game frame."""
import argparse
import base64
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from rock_submission import open_game

POSES={'market':[900,5290,-143,-.055],'strand':[846,5465,-152,.09],
       'bay':[-472,6400,-113,.11],'cave':[290,7530,-85,.13]}
PROBE=r"""async({previous,time})=>{
 const {renderer,camera,scene,THREE}=qaDraws,water=scene.getObjectByName('water:sea');
 const current=water.material,materials=[].concat(current);
 const shaders=materials.map(m=>m.fragmentShader),u=materials[0].uniforms;
 const tide=await import(new URL('./world-atmosphere.mjs',document.baseURI));
 const pattern=/float exposure=smoothstep[\s\S]*?(?=\n      #endif)/;
 if(!shaders[0].match(pattern) || shaders[0].match(pattern)[0]===previous)throw Error('No distinct comparison shader');
 const t=u.elapsed.value,w=u.surf.value;
 const shots={},timings={prior:[],current:[]},counts={};
 const baseline=materials.map(m=>new THREE.ShaderMaterial({uniforms:m.uniforms,defines:{...m.defines},side:m.side,
   depthTest:m.depthTest,depthWrite:m.depthWrite,transparent:m.transparent,vertexShader:m.vertexShader,
   fragmentShader:m.fragmentShader.replace(pattern,()=>previous)}));
 const choose=kind=>{water.material=kind==='prior'?(Array.isArray(current)?baseline:baseline[0]):current;};
 const gl=renderer.getContext(),bytes=new Uint8Array(4);
 try{
   for(const kind of ['prior','current','later']){
     u.elapsed.value=kind==='later'?time+2.5:time;u.surf.value=tide.shorelinePulse(u.elapsed.value);
     choose(kind);
     renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     counts[kind]=[renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.textures];
     shots[kind]=renderer.domElement.toDataURL('image/png').split(',')[1];
   }
   u.elapsed.value=time;u.surf.value=tide.shorelinePulse(time);
   for(let i=0;i<8;i++)for(const k of i%2?['current','prior']:['prior','current']){
     choose(k);const start=performance.now();renderer.render(scene,camera);
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);timings[k].push(performance.now()-start);
   }
 }finally{water.material=current;baseline.forEach(m=>m.dispose());u.elapsed.value=t;u.surf.value=w;}
 return {shots,timings,counts};
}"""


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url',help='fully qualified local QA game URL')
    parser.add_argument('out',type=Path)
    parser.add_argument('--previous',default='f8548ce1',help='local revision containing the earlier panorama.mjs')
    parser.add_argument('--webkit')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in {'localhost','127.0.0.1','::1'}:
        parser.error('Use a local preview')
    root=Path(__file__).resolve().parents[3]
    source=subprocess.check_output(['git','show',args.previous+':art/coast/panorama.mjs'],cwd=root,text=True)
    previous=re.search(r'float exposure=smoothstep[\s\S]*?(?=\n      #endif)',source).group()
    args.out.mkdir(parents=True,exist_ok=True)
    result={}
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        errors=[]
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
        open_game(page,args.url)
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
            page.eval_on_selector(f'select[aria-label="{label}"]','(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',value)
        for name,pose in POSES.items():
            page.evaluate("""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=y*Math.PI/180;
              r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
              const ctx=document.querySelector('#mgrCanvas').getContext('2d');r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx,W:338,H:323});}""",pose)
            page.wait_for_timeout(1300)
            row=page.evaluate(PROBE,{'previous':previous,'time':16.8})
            for kind,encoded in row.pop('shots').items():
                (args.out/f'{name}-{kind}.png').write_bytes(base64.b64decode(encoded))
            assert len({tuple(v) for v in row['counts'].values()})==1
            result[name]=row
            (args.out/'profile.json').write_text(json.dumps(result,indent=2)+'\n')
        browser.close()
        if errors: raise AssertionError(errors[:3])


if __name__=='__main__':
    main()
