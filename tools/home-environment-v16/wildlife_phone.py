"""Photograph the v16 animals at the production phone scale with the ordinary HUD.

Requires a prepared private trial dist as argument. The ephemeral route samples a
deterministic wildlife time in the saved game. It never modifies any game files.
"""
import argparse
import functools
import http.server
import io
import json
import pathlib
import re
import threading
from PIL import Image, ImageChops, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument("dist",type=pathlib.Path)
ap.add_argument("output",type=pathlib.Path)
ap.add_argument("--edition",default="polished16")
args=ap.parse_args();args.output.mkdir(parents=True,exist_ok=True)
scenes=[
    ("forest","spring","day",1,6,"森・花に止まる蝶"),
    ("countryside","summer","day",1,7,"いなか・稲のトンボ"),
    ("memory_lake","spring","day",4,7,"記憶の湖・枝のカワセミ"),
    ("city","autumn","day",4,6.5,"都会・アンテナのツバメ"),
    ("deepsea","summer","night",1,4,"深海・クラゲ"),
    ("sea","summer","day",2,5,"海・浅瀬の魚"),
    ("star_stop","autumn","night",1,5,"星空・蛾"),
    ("jungle","summer","day",4,4,"ジャングル・モルフォ蝶"),
    ("forest","summer","night",1,5,"森・夏のほたる")
]
regions="home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake".split()
seasons="spring summer autumn winter".split()
times="morning day evening night".split()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
worldSource=(args.dist/args.edition/"home-production-world.mjs").read_text()
worldSource=re.sub(r"import \{createWildlife\} from '[^']+';","import {createWildlife} from './wildlife-audit.mjs';",worldSource)
wrapper="""
import {createWildlife as real} from './home-environment/v16/wildlife.mjs';
export function createWildlife(seed){
 const visit=real(seed);let started=false;
 return (ctx,rect,env,seconds,tier,alpha,air,host)=>{
   if(!started){visit(ctx,rect,env,0,tier,1,air,host);started=true;}
   if(window.specimen==='fireflies' || alpha<.98 || !window.shotReady || window.audit) {
     visit(ctx,rect,env,window.sampleAt,tier,alpha,air,host);return;
   }
   window.captureAnimal(ctx,env.region,seed,tier,()=>visit(ctx,rect,env,window.sampleAt,tier,alpha,air,host));
 };
}
"""
audit_script="window.captureAnimal=(ctx,region,seed,tier,paint)=>{"+r"""   const {width:w,height:h}=ctx.canvas;
   const before=ctx.getImageData(0,0,w,h);
   paint();
   const after=ctx.getImageData(0,0,w,h);
   let left=w,top=h,right=0,bottom=0,peak=0,count=0;
   const visible=[];
   for(let i=0;i<before.data.length;i+=4){
      const d=Math.max(...[0,1,2].map(j=>Math.abs(before.data[i+j]-after.data[i+j])));
      if(!d)continue;
      const x=i/4%w,y=Math.floor(i/4/w);
      // Sky and shallows, or the deep coral and jelly lanes, can both be active.
      if(region==='sea' && y<180 || region==='deepsea' && y>160)continue;
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
      count++;peak=Math.max(peak,d);visible.push([x,y,d]);
   }
   window.auditPixels=visible.map(([x,y])=>[x,y]);
   window.audit={seed,tier,time:window.sampleAt,zoom:NaotocchiHomeZoom.state().zoom,region,
      bounds:count?[left,top,right,bottom]:null,count,peak};
   window.removeAnimal=()=>{
     const c=document.querySelector('.home-art-canvas'),x=c.getContext('2d'),current=x.getImageData(0,0,w,h);
     for(const [px,py] of visible){const at=(py*w+px)*4;
       for(let j=0;j<3;j++)current.data[at+j]=Math.max(0,Math.min(255,current.data[at+j]+before.data[at+j]-after.data[at+j]));}
     x.putImageData(current,0,0);
   };
   window.holdFrame=true;
};"""
fireflySource=(args.dist/args.edition/"home-environment/living/final.mjs").read_text()
fireflySource=fireflySource.replace("fireflies(ctx, region, time, seconds, doc, {gain:region", "window.fireflyProbe(ctx,region,() => fireflies(ctx, region, time, window.specimen==='fireflies' ? window.sampleAt : seconds, doc, {gain:region").replace("size:.8}));","size:.8})));")
fireflyProbe="""window.fireflyProbe=(ctx,region,paint)=>{
  if(window.specimen!=='fireflies' || !window.shotReady || window.audit){paint();return;}
  window.captureAnimal(ctx,region,window.sampleSeed,null,paint);
};"""
font_path="/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
with http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=args.dist)) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path="/usr/bin/chromium")
    rows=[]; gallery=Image.new("RGB",(393*3,725*3),"#19231f")
    for i,(region,season,tod,seed,sec,label) in enumerate(scenes):
        offsets=[(seed,sec)]
        if region=="sea": offsets.extend([(4,5),(14,6.5),(21,3)])
        if region=="deepsea": offsets.append((1,8.5))
        if region=="star_stop": offsets.extend([(1,5),(1,6.5)])
        best=None
        attempts=[]
        for seed,sec in offsets:
            p=b.new_page(viewport={"width":393,"height":695},device_scale_factor=1)
            p.on("pageerror",lambda e:print("JS",e,flush=True))
            p.route("**/home-production-world.mjs*",lambda r:r.fulfill(content_type="text/javascript",body=worldSource))
            p.route("**/wildlife-audit.mjs",lambda r:r.fulfill(content_type="text/javascript",body=wrapper))
            p.route("**/home-environment/living/final.mjs*",lambda r:r.fulfill(content_type="text/javascript",body=fireflySource))
            species="fireflies" if i==8 else "wildlife"
            p.add_init_script(audit_script+fireflyProbe)
            p.add_init_script(f"window.specimen='{species}';window.sampleSeed={seed};")
            p.add_init_script(f"window.sampleAt={sec};const raf=requestAnimationFrame;window.requestAnimationFrame=cb=>raf(t=>{{if(!window.holdFrame)cb(t)}});")
            url=f"http://127.0.0.1:{server.server_port}/{args.edition}/index.html?fit=direct&seed={seed}&wind=1#gE-4-{regions.index(region)}-{seasons.index(season)}-0-{times.index(tod)}-6"
            p.goto(url,wait_until="domcontentloaded",timeout=90000)
            p.wait_for_function("()=>document.querySelector('.home-art-canvas') && document.querySelector('#petSprite img')",timeout=45000)
            p.evaluate("document.fonts.ready")
            p.wait_for_timeout(850)
            p.evaluate("window.shotReady=true")
            p.wait_for_function("()=>window.audit",polling=100,timeout=30000)
            row=p.evaluate("window.audit");assert row['region']==region and row['zoom']==1,row
            first=Image.open(io.BytesIO(p.screenshot())).convert("RGB")
            p.evaluate("removeAnimal()")
            second=Image.open(io.BytesIO(p.screenshot())).convert("RGB")
            delta=ImageChops.difference(first,second)
            if row["bounds"]:
                target=p.evaluate("window.auditPixels")
                visible=[max(delta.getpixel((x,y))) for x,y in target]
                row["visibleChangedPixels"]=sum(d>0 for d in visible)
                row["visibleMaxRGB"]=max(visible,default=0)
            else:
                row["visibleChangedPixels"]=row["visibleMaxRGB"]=0
            p.close()
            row.update({"season":season,"timeOfDay":tod,"specimen":species})
            attempts.append(row)
            if not best or row["visibleChangedPixels"]>best[0]["visibleChangedPixels"]: best=(row,first)
            if row["visibleChangedPixels"]>0: break
        row,first=best
        if len(attempts)>1: row={**row,"attempts":attempts}
        x=i%3*393;y=i//3*725
        gallery.paste(first,(x,y+30));ImageDraw.Draw(gallery).text((x+8,y+3),label,font=ImageFont.truetype(font_path,16),fill="#e7eee5")
        rows.append(row);print(region,row,flush=True)
    gallery.save(args.output/"wildlife-phone.webp",quality=91,method=5)
    (args.output/"wildlife-phone.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n")
    b.close();server.shutdown()
