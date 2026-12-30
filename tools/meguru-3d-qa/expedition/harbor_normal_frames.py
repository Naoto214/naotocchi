"""Compare final harbor vertex packing in five real play views with its original Float32."""
import argparse
import base64
import hashlib
import io
import json
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

TARGET='  for(const mesh of normalBatches)packHarborNormals(T,mesh,mat);'
RECORD="""  scene.userData.qaPackedHarbor=[];
  for(const mesh of normalBatches){
    const untouched=mesh.geometry.attributes.normal;
    packHarborNormals(T,mesh,mat);
    const actual=mesh.geometry.attributes.normal;
    if(untouched !== actual)scene.userData.qaPackedHarbor.push({mesh,untouched,actual});
  }"""
PROBE=r"""(includePictures)=>{
  const {renderer,camera,scene}=window.qaDraws;
  const pairs=scene.userData.qaPackedHarbor;
  if(!pairs?.length)throw Error('No actual compressed harbor batches found');
  const gl=renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
  const shadow=renderer.shadowMap,auto=shadow.autoUpdate,dirty=shadow.needsUpdate;
  const objects=new Set(pairs.map(p=>p.mesh)),visibility=new Map([...objects].map(m=>[m,m.visible]));
  const draw=renderer.renderBufferDirect;
  let seen;
  const frame=()=>{
    seen=new Map();
    renderer.render(scene,camera);
    const rgba=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return {rgba,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,visible:Object.fromEntries([...seen].sort())};
  };
  const difference=(a,b)=>{
    let changed=0,aboveOne=0,max=0,alpha=0,sum=0;
    for(let i=0;i<a.length;i+=4){
      const d=[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k]));
      const m=Math.max(...d);
      if(m)changed++;if(m>1)aboveOne++;
      if(a[i+3]!==b[i+3])alpha++;
      max=Math.max(max,m);sum+=d[0]+d[1]+d[2];
    }
    return {changed,aboveOne,alpha,maxRGB:max,meanRGB8:sum/(width*height*3)};
  };
  const jpeg=rgba=>{
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const ctx=c.getContext('2d'), image=ctx.createImageData(width,height);
    for(let y=0;y<height;y++)image.data.set(rgba.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);
    ctx.putImageData(image,0,0);
    return c.toDataURL('image/jpeg',.84).split(',')[1];
  };
  const set=key=>pairs.forEach(p=>p.mesh.geometry.setAttribute('normal',p[key]));
  try{
    shadow.autoUpdate=false;shadow.needsUpdate=false;
    renderer.renderBufferDirect=function(cam,world,geo,mat,mesh,group){
      const before=renderer.info.render.calls,result=draw.apply(this,arguments);
      if(objects.has(mesh)&&renderer.info.render.calls>before)seen.set(mesh.name,(seen.get(mesh.name)||0)+renderer.info.render.calls-before);
      return result;
    };
    const a=frame();set('untouched');const b=frame();set('actual');const c=frame();
    for(const m of objects)m.visible=false;
    const d=frame();
    return {width,height,realPackedBatches:pairs.length,sourceBytes:pairs.reduce((total,p)=>total+p.untouched.array.byteLength,0),
      actualPackedBytes:pairs.reduce((total,p)=>total+p.actual.array.byteLength,0),
      calls:[a.calls,b.calls,c.calls],triangles:[a.triangles,b.triangles,c.triangles],drawnPackedMeshes:[a.visible,b.visible,c.visible],
      sourceVsPacked:difference(a.rgba,b.rgba),packedControl:difference(a.rgba,c.rgba),hiddenObjectsControl:difference(a.rgba,d.rgba),
      pictures:includePictures?[jpeg(b.rgba),jpeg(a.rgba)]:null,
      glError:gl.getError(),camera:camera.position.toArray(),near:camera.near,
      player:[__meguruRun.player.x,__meguruRun.player.z],cameraYaw:__meguruRun.sim.camera.yaw,cameraPitch:__meguruRun.sim.camera.pitch};
  }finally{
    set('actual');for(const [m,v]of visibility)m.visible=v;
    renderer.renderBufferDirect=draw;shadow.autoUpdate=auto;shadow.needsUpdate=dirty;
    renderer.render(scene,camera);
  }
}"""


def run(args):
    sys.path.insert(0, str(args.repo/'tools/meguru-3d-qa/expedition'))
    from market_carpentry import POSE,VIEWS
    from rock_submission import open_game
    from shore_light import QUERY
    out=args.out
    method='Exact in-game WebGL RGBA8 framebuffer comparison at five posed viewpoints. Same instantaneous simulation state. Render actual packed, replace only emitted packed normal attribute references with originals, restore actual, hide the packed batches as a coverage control. Shadow map frozen during synchronous comparisons. Source checked and debug references wired before final packing; report has no iPhone hardware or timing measurements.'
    result={'source':args.revision, 'method':method,'host':sys.platform,'driRenderDevice':any(Path('/dev/dri').glob('renderD*')),'views':{},'sourceSHA256':{},'errors':[]}
    image_rows=[]
    with sync_playwright() as pw:
        browser=pw.webkit.launch(**({'executable_path':args.webkit} if args.webkit else {}))
        try:
            page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=2,service_workers='block'))
            page.set_default_timeout(180000)
            base=args.base.rstrip('/')
            # For the rehearsal fixture, original private page scaffold + revision-pinned
            # game source (including any newly imported art modules) can be combined offline.
            def source(rel):
                return subprocess.check_output(['git','-C',str(args.repo),'show',args.revision+':'+rel])
            def verify(rel,data):
                actual=hashlib.sha256(data).hexdigest()
                expected=hashlib.sha256(source(rel)).hexdigest()
                assert actual==expected,(rel,actual,expected)
                result['sourceSHA256'][rel]=actual
            def path_for(request):
                return urlsplit(request.url).path.removeprefix('/expedition/')
            def art(route):
                rel=path_for(route.request)
                if not rel.endswith('.mjs'):
                    route.fallback()
                    return
                body=source(rel) if args.overlay_art else route.fetch().body()
                verify(rel,body)
                if rel=='art/coast/village.mjs':
                    assert body.count(TARGET.encode())==1,'Packing marker not found/repeated'
                    body=body.replace(TARGET.encode(),RECORD.encode())
                route.fulfill(content_type='text/javascript',body=body)
            page.route('**/art/coast/**',art)
            for module in ['meguru.js','meguru-3d.mjs']:
                data=page.request.get(base+'/expedition/'+module)
                assert data.ok,module
                verify(module,data.body())
            page.on('pageerror',lambda e:result['errors'].append(str(e)[:200]))
            page.on('console',lambda m:result['errors'].append(m.text[:200]) if m.type=='error' else None)
            open_game(page,base+QUERY)
            for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
                page.get_by_label(label,exact=True).select_option(value,force=True)
            page.wait_for_function("()=>__meguruRun.renderer.soundscape().env.time==='evening' && qaDraws.scene.userData.qaPackedHarbor?.length>0")
            views={'front':VIEWS['front'],'reverse':(900,5290,37,-.055),'loading':VIEWS['loading'],
                   'hall':VIEWS['hall'],'quay':(310,4700,71,.04)}
            result['browser']=browser.version
            for name,pose in views.items():
                start=page.evaluate(POSE,[name,pose])
                page.wait_for_function('n=>__meguruRun.renderer.frames3d()>=n+6',arg=start)
                row=page.evaluate(PROBE, bool(args.sheet))
                images=row.pop('pictures')
                if images:image_rows.append([Image.open(io.BytesIO(base64.b64decode(s))).convert('RGB') for s in images])
                result['views'][name]=row
                print(name,row['sourceVsPacked'],row['packedControl'],row['hiddenObjectsControl']['changed'],flush=True)
                out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
                assert row['glError']==0 and row['packedControl']['changed']==row['packedControl']['alpha']==0,row
                assert row['sourceVsPacked']['alpha']==0 and row['hiddenObjectsControl']['changed']>0,name
                assert row['drawnPackedMeshes'][0] and row['drawnPackedMeshes'][0]==row['drawnPackedMeshes'][1]==row['drawnPackedMeshes'][2],name
                assert len(set(row['calls']))==len(set(row['triangles']))==1,name
            assert not result['errors'],result['errors']
        finally:browser.close()
    if args.sheet and image_rows:
        w,h=image_rows[0][0].size
        labels=['Market front','Market lane, reverse','Loading hatch','Market shelf','Looking ashore from the pier']
        sheet=Image.new('RGB',(w*5,2*h+52),(249,248,242))
        draw=ImageDraw.Draw(sheet)
        for j,label in enumerate(labels):
            draw.text((j*w+6,2),label,fill=(20,38,41))
            for i,mode in enumerate(['Float32','Packed']):
                y=18+i*(h+17)
                draw.text((j*w+6,y),mode,fill=(23,50,54))
                sheet.paste(image_rows[j][i],(j*w,y+15))
        sheet.save(args.sheet,quality=82,method=5)
    return result


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',required=True)
    cli.add_argument('--repo',type=Path,default=Path(__file__).resolve().parents[3])
    cli.add_argument('--revision',required=True)
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--sheet',type=Path)
    cli.add_argument('--overlay-art',action='store_true',help='Serve original coast art modules from the stated revision on this local scaffold.')
    cli.add_argument('--webkit',default=os.getenv('PLAYWRIGHT_WEBKIT_EXECUTABLE'))
    args=cli.parse_args()
    if urlsplit(args.base).hostname not in {'127.0.0.1','localhost','::1'}:cli.error('Local rehearsal required')
    run(args)
