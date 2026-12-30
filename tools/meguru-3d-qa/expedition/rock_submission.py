"""Attribute real Three.js submissions and compare the private strand's rock batches."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

POSES={'quay':[310,4700,71,.04],'market':[900,5290,-143,-.055],'cave':[290,7530,-85,.13]}
MEASURE="""({paired,orbit})=>{
 const {renderer,camera,scene,built,THREE:T}=window.qaDraws;
 const counts={},instances={},sampled=new Set(),names=new Map(Object.entries(built.meshes).map(([k,m])=>[m,'world:'+k]));
 const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere(),matrix=new T.Matrix4();
 const update=()=>frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const originalDraw=renderer.renderBufferDirect,sm=renderer.shadowMap,oldAuto=sm.autoUpdate;
 const gl=renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight,pixel=new Uint8Array(4);
 const pixels=()=>{const a=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a);return a;};
 const difference=(a,b)=>{let changed=0,sum=0,max=0;
   for(let i=0;i<a.length;i+=4){let same=true;for(let c=0;c<3;c++){const d=Math.abs(a[i+c]-b[i+c]);sum+=d;max=Math.max(max,d);if(d)same=false;}if(!same)changed++;}
   return {differingPixels:changed,maximumChannelDifference:max,meanChannelDifference:sum/(width*height*3)};};
 const result={size:[width,height],draws:counts,instances,hardwareTimerAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
 const groups=(built.rockBatches||[]).map(({mesh})=>({mesh,source:built.meshes[mesh.name.split(':')[1]]}));
 const select=(all)=>{for(const {mesh,source} of groups){mesh.visible=!all && mesh.count>0 && source.visible;
   if(all)scene.add(source);else scene.remove(source);}};
 const render=(all)=>{select(all);const t=performance.now();renderer.render(scene,camera);
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return performance.now()-t;};
 const orientation=camera.quaternion.clone();
 try{
   sm.autoUpdate=false;sm.needsUpdate=false;update();
   renderer.renderBufferDirect=function(cam,sc,g,mt,obj,group){
     const key=names.get(obj)||obj.name||obj.parent?.name||obj.parent?.parent?.name||mt.name||g.type;
     const row=counts[key]??={triangles:0,calls:0};
     if(obj.isInstancedMesh && !sampled.has(obj)){sampled.add(obj);g.computeBoundingSphere();
       const stat=instances[key]??={batches:0,count:0,inFrustum:0};stat.batches++;stat.count+=obj.count;
       for(let i=0;i<obj.count;i++){obj.getMatrixAt(i,matrix);
         sphere.copy(g.boundingSphere).applyMatrix4(matrix.premultiply(obj.matrixWorld));
         if(frustum.intersectsSphere(sphere))stat.inFrustum++;}
     }
     const t=renderer.info.render.triangles,c=renderer.info.render.calls;
     originalDraw.apply(this,arguments);row.triangles+=renderer.info.render.triangles-t;row.calls+=renderer.info.render.calls-c;
   };
   renderer.render(scene,camera);renderer.renderBufferDirect=originalDraw;
   const trees=[];scene.traverse(o=>{if(o.name==='watershed:canopy' && o.visible)trees.push(o);});
   const prev=pixels();trees.forEach(o=>o.visible=false);
   try{renderer.render(scene,camera);result.inlandCanopyPixels=difference(prev,pixels());}
   finally{trees.forEach(o=>o.visible=true);}
   if(paired){
     if(!groups.length)throw Error('The private rock comparison is unavailable');
     result.views=[];result.samples={all:[],culled:[]};
     for(const degrees of orbit?[0,-45,45,90,180]:[0]){
       camera.quaternion.copy(orientation);camera.rotateY(degrees*Math.PI/180);camera.updateMatrixWorld();update();
       for(const group of built.rockBatches)group.update(frustum);
       render(true);const a=pixels(),triangles=renderer.info.render.triangles,calls=renderer.info.render.calls;
       render(false);const b=pixels();result.views.push({degrees,triangles:[triangles,renderer.info.render.triangles],
         calls:[calls,renderer.info.render.calls],...difference(a,b)});
       if(!degrees)for(let i=0;i<8;i++)for(const all of i%2?[false,true]:[true,false])
         result.samples[all?'all':'culled'].push(render(all));
     }
     // Refresh shadows in each mode. Test the original-ID matrix/color write
     // path used by camera ghosts and seasonal tint without moving the eye.
     camera.quaternion.copy(orientation);camera.updateMatrixWorld();update();
     const first=built.rockBatches.find(g=>g.mesh.name==='strand:pebble'),source=built.meshes.pebble;
     let id=-1;
     for(let i=0;i<source.count;i++){source.getMatrixAt(i,matrix);
       sphere.copy(source.geometry.boundingSphere).applyMatrix4(matrix);sphere.radius+=.01;
       if(frustum.intersectsSphere(sphere)){id=i;break;}}
     const priorMatrix=new T.Matrix4(),priorColor=new T.Color();
     if(id>=0){
       source.getMatrixAt(id,priorMatrix);source.getColorAt(id,priorColor);
       source.setMatrixAt(id,new T.Matrix4().makeScale(0,0,0));
       source.setColorAt(id,new T.Color('#da5172'));
       source.instanceMatrix.needsUpdate=true;source.instanceColor.needsUpdate=true;
     }
     const refresh=(all)=>{sm.autoUpdate=true;sm.needsUpdate=true;if(built.sun.shadow)built.sun.shadow.needsUpdate=true;render(all);return pixels();};
     try{
       for(const group of built.rockBatches)group.update(frustum);
       if(id>=0){
         const a=new T.Matrix4(),b=new T.Matrix4(),ca=new T.Color(),cb=new T.Color();
         source.getMatrixAt(id,a);first.mesh.getMatrixAt(0,b);source.getColorAt(id,ca);first.mesh.getColorAt(0,cb);
         result.changedSource={originalId:id,firstEmittedMatrixMatches:a.equals(b),firstEmittedColorMatches:ca.equals(cb)};
       }
       const priorCaster=first.mesh.castShadow;first.mesh.castShadow=true;first.update(frustum);
       result.shadowCasterFallback={source:source.count,submitted:first.mesh.count};
       first.mesh.castShadow=priorCaster;first.update(frustum);
       result.refreshedShadow=difference(refresh(true),refresh(false));
       if(id>=0){source.setMatrixAt(id,priorMatrix);source.instanceMatrix.needsUpdate=true;first.update(frustum);
         result.changedTint=difference(refresh(true),refresh(false));}
     }finally{
       if(id>=0){source.setMatrixAt(id,priorMatrix);source.setColorAt(id,priorColor);
         source.instanceMatrix.needsUpdate=true;source.instanceColor.needsUpdate=true;}
     }
   }
   return result;
 }finally{renderer.renderBufferDirect=originalDraw;sm.autoUpdate=oldAuto;camera.quaternion.copy(orientation);
   camera.updateMatrixWorld();update();for(const group of built.rockBatches||[])group.update(frustum);select(false);}
}"""


def open_game(page,url):
    def capture(route):
        response=route.fetch()
        src=response.text()
        anchor='    if(frameProbe){' if '    if(frameProbe){' in src else '    renderer.render(scene, camera);'
        assert src.count(anchor)==1
        route.fulfill(response=response,body=src.replace(anchor,'    window.qaDraws={renderer,camera,scene,built,THREE};\n'+anchor),content_type='text/javascript')
    page.route('**/meguru-3d.mjs*',capture)
    page.goto(url,wait_until='domcontentloaded',timeout=160000)
    page.wait_for_function("window.qaDraws && __meguruRun.renderer.stats3d()?.coastArt?.state==='ready'",timeout=160000)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url',help='fully qualified local QA game URL')
    parser.add_argument('out',type=Path)
    parser.add_argument('--webkit',help='optional matching Playwright WebKit executable')
    parser.add_argument('--paired',action='store_true')
    parser.add_argument('--orbit',action='store_true',help='compare 5 bearings at each position')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in {'localhost','127.0.0.1','::1'}:
        parser.error('Use a local preview')
    args.out.parent.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        open_game(page,args.url)
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
            page.eval_on_selector(f'select[aria-label="{label}"]','(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',value)
        output={}
        for name,pose in POSES.items():
            page.evaluate("""([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=y*Math.PI/180;
              r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
              const ctx=document.querySelector('#mgrCanvas').getContext('2d');r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx,W:338,H:323});}""",pose)
            page.wait_for_timeout(1300)
            row=page.evaluate(MEASURE,{'paired':args.paired,'orbit':args.orbit})
            output[name]=row
            print(name,sum(v['triangles'] for v in row['draws'].values()),row.get('views'),flush=True)
            args.out.write_text(json.dumps(output,indent=2)+'\n')
            if args.paired and ('changedSource' not in row or not row['changedSource']['firstEmittedMatrixMatches'] or not row['changedSource']['firstEmittedColorMatches'] or row['shadowCasterFallback']['submitted']!=row['shadowCasterFallback']['source'] or any(v['differingPixels'] for v in row['views']) or row['refreshedShadow']['differingPixels'] or row.get('changedTint',{}).get('differingPixels',0)):
                raise AssertionError('Source order, visible material or camera coverage changed')
        browser.close()


if __name__=='__main__':
    main()
