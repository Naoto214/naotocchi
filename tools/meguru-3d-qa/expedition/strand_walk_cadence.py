"""Compare ordinary-speed walking in two private localhost builds with one analogue input trace."""
import argparse
import json
import math
import platform
import os
from datetime import datetime, timezone
import statistics
import time
from pathlib import Path
from urllib.parse import urlsplit, urljoin

from playwright.sync_api import sync_playwright


# The path is common, dry and open in both surveyed editions.
ROUTES = [('market', 806, 994, 5290, -143), ('strand-forest', 786, 974, 3090, -54)]
SAMPLE = """([lo,hi,z,yaw,ms])=>new Promise((resolve,reject)=>{
 const r=__meguruRun,s=r.sim,original=s.step,angle=yaw*Math.PI/180;
 let sign=1,turns=0,path=0,simulationSeconds=0,lastX=r.player.x,lastZ=r.player.z,maxRun=0,frame=r.renderer.frames3d(),last=null,start=null;
 const gaps=[],sample=[],gls=[];
 for(const c of document.querySelectorAll('.mgr-wrap canvas')){
   const gl=c.getContext('webgl2');if(!gl)continue;
   const ext=gl.getExtension('WEBGL_debug_renderer_info');gls.push(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
 }
 s.step=function(dt,actual,screenRelative){
   if(r.player.x>=hi && sign>0 || r.player.x<=lo && sign<0){sign=-sign;turns++;}
   s.camera.yaw=angle;
   simulationSeconds+=dt;
   const result=original.call(s,dt,{x:.49*sign*Math.cos(angle),y:-.49*sign*Math.sin(angle)},screenRelative);
   path+=Math.hypot(r.player.x-lastX,r.player.z-lastZ);lastX=r.player.x;lastZ=r.player.z;
   maxRun=Math.max(maxRun,r.player.runBlend||0);return result;
 };
 const finish=(v,error)=>{s.step=original;error?reject(Error(error)):resolve(v);};
 let missed=0;
 function tick(now){
   if(document.visibilityState!=='visible')return finish(null,'Hidden window');
   const next=r.renderer.frames3d();
   if(next>frame){
     missed+=Math.max(0,next-frame-1);
     if(start===null)start=now;else gaps.push(now-last);
     last=now;frame=next;
     if(!sample.length || now-start-sample.at(-1)[0]>=1000){
       const a=r.renderer.stats3d();sample.push([Math.round(now-start),a.calls,a.triangles,a.geometries,a.textures,
         a.pixelRatio,Math.round(r.player.x),Math.round(r.player.z)]);
     }
     if(now-start>=ms)return finish({gaps:gaps.map(v=>Math.round(v*100)/100),elapsed:now-start,missed,
       sample,turns,path,simulationSeconds,maxRun,offset:r.player.z-z,gls,buffers:[...document.querySelectorAll('.mgr-wrap canvas')].map(c=>[c.width,c.height])});
   }
   requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})"""


def web_process_pss():
    """Read Linux PSS of the running WebKit content children of this test only."""
    mine = os.getpid()
    result = []
    for folder in Path('/proc').glob('[0-9]*'):
        try:
            if (folder / 'comm').read_text().strip() != 'WPEWebProcess':
                continue
            ancestor = int(folder.name)
            while ancestor > 1 and ancestor != mine:
                status = (Path('/proc') / str(ancestor) / 'status').read_text().splitlines()
                ancestor = int(next(line.split()[1] for line in status if line.startswith('PPid:')))
            if ancestor != mine:
                continue
            memory = (folder / 'smaps_rollup').read_text().splitlines()
            pss = next(line for line in memory if line.startswith('Pss:'))
            result.append(round(int(pss.split()[1]) / 1024, 1))
        except (OSError, StopIteration):
            continue
    return result


def measure(pw, config, root, living, seconds):
    with pw.webkit.launch(executable_path=config.webkit) as browser:
        page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block'))
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)[:180]))
        page.on('console', lambda m: errors.append(m.text[:180]) if 'shader error' in m.text.lower() else None)
        page.set_default_timeout(160000)
        page.goto(root.rstrip('/') + '/expedition/', wait_until='domcontentloaded')
        href = page.get_by_role('link', name='魚市場から歩く', exact=True).first.get_attribute('href')
        game = urljoin(root, href)
        if living and 'coastLiving=1' not in game:
            game += '&coastLiving=1'
        started = time.monotonic()
        page.goto(game, wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready' && __meguruRun.renderer.stats3d().panorama")
        warm = round(time.monotonic() - started, 2)
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny'),('風','weak')]:
            select=page.get_by_label(label, exact=True)
            if value in select.locator('option').evaluate_all('(o)=>o.map(i=>i.value)'):
                select.select_option(value, force=True)
        records=[]
        for label,lo,hi,z,yaw in ROUTES:
            frame = page.evaluate("""([lo,z,yaw])=>{const r=__meguruRun;
             r.setPlayer(lo,z);r.sim.setCameraMotion(false);r.sim.camera.yaw=yaw*Math.PI/180;
             r.sim.camera.pitch=-.055;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();
             r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx:document.querySelector('#mgrCanvas').getContext('2d'),W:338,H:323});
             return r.renderer.frames3d();}""", [lo,z,yaw])
            page.wait_for_timeout(5000)
            page.wait_for_function('n=>__meguruRun.renderer.frames3d()>n+12',arg=frame)
            data = page.evaluate(SAMPLE,[lo,hi,z,yaw,seconds*1000])
            gaps=data['gaps']
            calls=[s[1] for s in data['sample']]
            data.update(route=label, fps=round(len(gaps)*1000/data['elapsed'],2),
                        p95ms=round(sorted(gaps)[math.ceil(.95*len(gaps))-1],2),
                        medianMs=round(statistics.median(gaps),2),medianCalls=statistics.median(calls),
                        webContentPssMiB=web_process_pss())
            print('v41' if living else 'v40',label,{k:data[k] for k in ('fps','p95ms','medianCalls','turns','offset','maxRun','webContentPssMiB')},flush=True)
            assert data['turns'] and data['path']>190 and data['maxRun']<.01 and abs(data['offset'])<3 and not data['missed'], (label, data['turns'], data['path'], data['offset'], data['missed'])
            records.append(data)
        assert not errors,errors
        return dict(version='v41' if living else 'v40',browserVersion=browser.version,loadToArtReadySeconds=warm,errors=errors,records=records)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('v40')
    parser.add_argument('v41')
    parser.add_argument('report',type=Path)
    parser.add_argument('--webkit',required=True)
    parser.add_argument('--seconds',type=int,default=24)
    args=parser.parse_args()
    for root in [args.v40,args.v41]:
        assert urlsplit(root).hostname in ('localhost','127.0.0.1','::1')
    output={'platform':'Linux WebKit, iPhone 13 viewport, software WebGL, DPR 1. Isolated fresh browser per leg. No physical iPhone.',
            'method':'ABBA. Each route has 5s plus 12 completed-frame warmup. Fixed normal-strength 0.49 stick at sim.step on its usual frame loop, dry level segment, normal gameplay camera, preset bearing and buffer size. No teleporting or extra render calls during sampling. Completed frames only. P95 is nearest rank. PSS is Linux WebKit content-process RAM after each leg, excludes other processes and GPU memory.',
            'startedUtc':datetime.now(timezone.utc).isoformat(),'system':platform.system()+' '+platform.machine(),
            'cpuMax':Path('/sys/fs/cgroup/cpu.max').read_text().strip() if Path('/sys/fs/cgroup/cpu.max').exists() else None,
            'routes':ROUTES,'sampleColumns':['ms','drawCalls','triangles','geometries','textures','pixelRatio','playerX','playerZ'],'runs':[]}
    with sync_playwright() as pw:
        for living in [False,True,True,False]:
            output['runs'].append(measure(pw,args,args.v41 if living else args.v40,living,args.seconds))
            args.report.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
