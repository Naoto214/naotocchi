"""Read GPU pixels with an opaque red probe placed in front of and behind every surveyed wall."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

CHECK = """async()=>{
  const T=await import('/expedition/vendor/three-0.170.0/three.module.min.js');
  const {createReefPassage}=await import('/expedition/art/coast/reef-passage.mjs');
  const renderer=new T.WebGLRenderer({antialias:false});
  renderer.setSize(96,96);const gl=renderer.getContext();
  const stage=createReefPassage(T),native=new T.Scene(),cam=new T.PerspectiveCamera(45,1,2,5500);
  const probe=new T.Mesh(new T.SphereGeometry(30,16,10),new T.MeshBasicMaterial({color:0xff0000,fog:false}));
  native.add(probe);
  const out=[];
  function read(heading,distance,depth){
    const axis=new T.Vector3(Math.cos(heading),0,Math.sin(heading));
    cam.lookAt(axis);cam.updateMatrixWorld();
    probe.visible=distance>0;probe.position.copy(axis).multiplyScalar(distance);
    stage.draw(renderer,cam,native,[probe],{progress:.5,depth,span:1600,reduced:true},{x:0,y:0,z:0},
      {time:'evening',weather:'sunny'},0);
    const rgb=new Uint8Array(4);
    gl.readPixels(48,48,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgb);return Array.from(rgb).slice(0,3);
  }
  for(const depth of [200,850,1490])for(let n=0;n<16;n++){
    const heading=n*Math.PI/8;
    const wall=read(heading,0,depth),far=read(heading,1900,depth),near=read(heading,130,depth);
    out.push({depth,heading,wall,behind:far,front:near,
      hidden:wall.every((v,i)=>v===far[i]),seen:near[0]>248 && near[1]<7 && near[2]<7});
  }
  stage.dispose();probe.geometry.dispose();probe.material.dispose();renderer.dispose();
  return out;
}"""

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--webkit')
    parser.add_argument('--port',type=int,default=3481)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.webkit.launch(**({'executable_path':args.webkit} if args.webkit else {}))
        page=browser.new_page();page.route('**/probe.html',lambda r:r.fulfill(body='<html></html>',content_type='text/html'))
        page.goto(f'http://127.0.0.1:{args.port}/expedition/probe.html')
        rows=page.evaluate(CHECK);browser.close()
    report={'browser':'Linux WebKit WebGL2','renderSize':[96,96],'probe':'RGB for the same wall without probe, with probe behind it, and in front of it','rows':rows}
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(report,indent=2)+'\n')
    assert all(row['hidden'] and row['seen'] for row in rows)
    print(f'{len(rows)} depth and orientation pairs verified on the real depth buffer.')

if __name__=='__main__':main()
