"""Trace scene-owned WebGL instance buffers across local seeded ferry trips."""
import argparse
import json
from pathlib import Path
import subprocess
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
MODULES = ('meguru-3d.mjs', 'art/coast/pier-shoal.mjs')
QUERY = '/index.html?scene=sea&meguru3d=1&meguruEnvQA=1&coastArt=B&seaScenery=1&harborLife=1'

# Store numeric IDs and names only: keeping WebGLBuffer wrappers alive in the
# inspector would change the lifecycle being observed. Three passes attribute
# .array to bufferData, which identifies the owner without private renderer APIs.
TRACE = """(()=>{
 let epoch=0,next=0,context,scene;
 const owners=new WeakMap(),ids=new WeakMap(),bound=new Map(),live=new Map();
 const proto=WebGL2RenderingContext.prototype;
 let createdPrograms=0,deletedPrograms=0,lastCompile=null;
 for(const name of ['createProgram','deleteProgram']){
   const original=proto[name];
   proto[name]=function(...args){
     const result=original.apply(this,args);
     if(name==='createProgram' && result)createdPrograms++;
     if(name==='deleteProgram' && args[0])deletedPrograms++;
     return result;
   };
 }
 for(const name of ['createBuffer','bindBuffer','bufferData','deleteBuffer']){
   const original=proto[name];proto[name]=function(...args){
     const result=original.apply(this,args);
     if(this!==context)return result;
     if(name==='createBuffer' && result)ids.set(result,++next);
     if(name==='bindBuffer')bound.set(args[0],ids.get(args[1]));
     if(name==='bufferData'){
       const id=bound.get(args[0]),owner=owners.get(args[1]);
       if(id && owner)live.set(id,{epoch,owner,bytes:args[1].byteLength});
     }
     if(name==='deleteBuffer')live.delete(ids.get(args[0]));
     return result;
   };
 }
 window.retirement={
   compile(run){
     const before=createdPrograms,start=performance.now();
     run();
     lastCompile={created:createdPrograms-before,ms:Math.round((performance.now()-start)*10)/10};
   },
   tag(nextScene,renderer){
     context=renderer.getContext();if(scene!==nextScene){scene=nextScene;epoch++;}
     scene.traverse(o=>{if(!o.isInstancedMesh)return;
       for(const key of ['instanceMatrix','instanceColor'])if(o[key])
         owners.set(o[key].array,(o.name||o.geometry.type)+'.'+key);
     });
   },
   inspect(){return {epoch,retired:[...live.values()].filter(o=>o.epoch<epoch),
                     compile:lastCompile,createdPrograms,deletedPrograms};}
 };
})();"""


def instrument(source):
    compile_call = 'renderer.compile(scene, camera);'
    if source.count(compile_call) != 1:
        raise ValueError('Local shader-compile hook changed')
    source = source.replace(compile_call, 'retirement.compile(()=>renderer.compile(scene, camera));')
    marker = '    if(frameProbe){'
    if source.count(marker) != 1:
        raise ValueError('Local renderer hook changed')
    source = source.replace(marker, '    retirement.tag(scene,renderer);\n' + marker)
    for batch in ('road', 'pads', 'tuft', 'bm', 'patch'):
        for statement in (f'sc.add({batch});', f'sc.add(keep({batch}));'):
            source = source.replace(statement, f'{batch}.name ||= "qa:{batch}";' + statement)
    return source


def serve_module(body):
    def send(route):
        route.fulfill(content_type='text/javascript', body=body)
    return send


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:3271')
    parser.add_argument('--ref', default='HEAD')
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--characterize', action='store_true', help='Report baseline retained instances')
    parser.add_argument('--release-first', action='store_true', help='Retire old programs before compiling the incoming shore')
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('Use a locally seeded trial')
    revision = subprocess.check_output(['git', '-C', str(ROOT), 'rev-parse', args.ref], text=True).strip()
    rows = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width':300,'height':650}, is_mobile=True, has_touch=True)
        page.add_init_script(TRACE)
        for module in MODULES:
            source = subprocess.check_output(['git','-C',str(ROOT),'show',revision+':'+module], text=True)
            if module == MODULES[0]:
                source = instrument(source)
            page.route('**/'+module+'*', serve_module(source))
        query = QUERY + ('&coastPrograms=releaseFirst' if args.release_first else '')
        page.goto(args.base.rstrip('/')+query, wait_until='domcontentloaded', timeout=90000)
        ready = "window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'"
        page.wait_for_function(ready, timeout=90000)
        for destination in ['jungle','sea']*3:
            epoch = page.evaluate('retirement.inspect().epoch')
            page.evaluate("""()=>{const r=__meguruRun,p=r.world.harbour.landing;r.setPlayer(p.x,p.z);
                r.sim.camera.yaw=-Math.PI/2;r.sim.camera.pitch=.18;r.player.heading=r.sim.camera.yaw;}""")
            for action in [('島' if destination=='jungle' else '本土')+'行きのふねに のる','入港まで スキップ','桟橋へ おりる']:
                page.wait_for_function("""text=>{const b=document.querySelector('#mgrTalk');
                    if(b&&!b.disabled&&!b.classList.contains('hidden')&&b.textContent.trim()===text){b.click();return true;}
                    return false;}""", arg=action, timeout=60000)
            page.wait_for_function("([id,k])=>__meguruRun.world.regionId===id && retirement.inspect().epoch>k",
                                   arg=[destination,epoch], timeout=60000)
            if destination=='sea':
                page.wait_for_function(ready, timeout=90000)
            rows.append({'region':destination,**page.evaluate('retirement.inspect()')})
        browser.close()
    args.out.write_text(json.dumps({'revision':revision,'releaseFirst':args.release_first,'crossings':rows},indent=2)+'\n')
    counts=[len(row['retired']) for row in rows]
    print('Retired instance buffers after each crossing:',counts)
    if not args.characterize and any(counts):
        raise SystemExit('Retired scene still owns uploaded instances')


if __name__ == '__main__':
    main()
