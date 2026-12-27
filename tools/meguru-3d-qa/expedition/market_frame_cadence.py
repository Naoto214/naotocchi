"""ABBA check of real submissions in the packaged fish-market entries during the same timed camera pan."""
import argparse
import json
import math
import re
import statistics
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright


POSE = """duration => new Promise((resolve,reject) => {
  const r=window.__meguruRun, camera=r.sim.camera, base=-143*Math.PI/180;
  // The market uses its ordinary render path; the dedicated phone probe is limited to scene=device.
  // A browser RAF which saw no completed game draw contributes no sample.
  const phase=performance.now(); let start=null,last=null,counter=null,skipped=0;
  const gaps=[], rendererNames=[];
  function sample(now) {
    if(document.visibilityState!=='visible'){reject(Error('Page hidden during measurement'));return;}
    const frames=r.renderer.frames3d();
    if(counter!==null && frames>counter){
      if(start===null){start=now;last=now;}else{gaps.push(now-last);last=now;}
      skipped+=Math.max(0,frames-counter-1);
      if(now-start>=duration){
        resolve({intervalsMs:gaps,skipped,elapsedMs:now-start,firstFrame:frames-gaps.length-skipped,lastFrame:frames,
          player:[r.player.x,r.player.z],camera:[base,camera.pitch],assetState:r.renderer.stats3d().coastArt.state,
          buffers:[...document.querySelectorAll('.mgr-wrap canvas')].map(c=>[c.width,c.height]),
          glInfo:rendererNames});return;
      }
    }
    const elapsed=now-(start??phase);
    camera.yaw=base+Math.sin(elapsed*2*Math.PI/6000)*(23*Math.PI/180);
    counter=frames;requestAnimationFrame(sample);
  }
  for(const c of document.querySelectorAll('.mgr-wrap canvas')){
    const gl=c.getContext('webgl2');if(!gl)continue;
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    rendererNames.push(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
  }
  requestAnimationFrame(sample);
})"""


def measure(browser, device, base, label, seconds):
    with browser.new_context(**dict(device, device_scale_factor=1, service_workers='block')) as context:
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)[:250]))
        page.on('console',lambda m:errors.append(m.text[:250]) if 'shader error' in m.text.lower() else None)
        page.set_default_timeout(130000)
        page.goto(base,wait_until='domcontentloaded')
        link=page.locator('a').filter(has_text=re.compile('^'+re.escape(label)+'$')).first
        href=link.get_attribute('href')
        page.goto(urljoin(base,href),wait_until='domcontentloaded')
        print('Opening',label,urlsplit(page.url).path,flush=True)
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready' && __meguruRun.renderer.stats3d().panorama")
        for name,value in [('季節','summer'),('時刻','evening'),('天候','sunny'),('風','weak')]:
            select=page.get_by_label(name,exact=True)
            if name=='風' and value not in select.locator('option').evaluate_all('(o)=>o.map(v=>v.value)'):continue
            select.select_option(value,force=True)
        page.locator('.mgr-wrap').scroll_into_view_if_needed()
        start=page.evaluate("""()=>{const r=__meguruRun;r.setPlayer(900,5290); r.sim.camera.yaw=-143*Math.PI/180;
            r.sim.camera.pitch=-.055;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();r.sim.setCameraMotion(false);
            r.renderer.setAdaptiveDpr(false);r.renderer.resize({ctx:document.querySelector('#mgrCanvas').getContext('2d'),W:338,H:323});
            return r.renderer.frames3d();}""")
        page.wait_for_timeout(5000)
        page.wait_for_function('n=>__meguruRun.renderer.frames3d()>=n+12',arg=start)
        print('Warm, measuring',label,flush=True)
        data=page.evaluate(POSE,seconds*1000)
        assert data['skipped']==0 and data['player']==[900,5290] and data['assetState']=='ready' and not errors,(data['skipped'],data['player'],errors)
        gaps=data['intervalsMs']
        data.update(entry=label,href=href,errors=errors,intervals=len(gaps),
                    medianMs=round(statistics.median(gaps),2),p95Ms=round(sorted(gaps)[math.ceil(.95*len(gaps))-1],2),
                    effectiveFps=round(len(gaps)*1000/data['elapsedMs'],2))
        data['intervalsMs']=[round(x,2) for x in gaps]
        return data


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('report',type=Path)
    parser.add_argument('--webkit')
    parser.add_argument('--seconds',type=int,default=30)
    parser.add_argument('--previous-entry',default='第37版の魚市場から歩く')
    args=parser.parse_args()
    assert urlsplit(args.base).hostname in ('localhost','127.0.0.1','::1')
    report={'platform':'Linux Playwright WebKit, iPhone 13 viewport, DPR 1, software WebGL, shared four-CPU allocation. Not a physical iPhone.',
            'method':f'Four independent clean contexts in one browser, previous/current/current/previous ({args.previous_entry}). Record only RAF timestamps with a new renderer.frames3d() submission after market art/panorama loaded and both 5 seconds and 12 game frames of warmup. Each run uses a stationary camera target and repeats a ±23° six-second bearing cycle for at least {args.seconds} seconds. No readback or synthetic render calls during sampling. Nearest-rank p95. Effective fps = intervals / duration.',
            'pose':[900,5290,-143,-.055],'environment':['summer','evening','sunny'],'runs':[]}
    labels=[args.previous_entry,'魚市場から歩く','魚市場から歩く',args.previous_entry]
    with sync_playwright() as pw:
        browser=pw.webkit.launch(**({'executable_path':args.webkit} if args.webkit else {}))
        report['browserVersion']=browser.version
        for label in labels:
            row=measure(browser,pw.devices['iPhone 13'],args.base,label,args.seconds)
            report['runs'].append(row)
            args.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
            print(label,{k:row[k] for k in ('intervals','elapsedMs','medianMs','p95Ms','effectiveFps','buffers','glInfo')},flush=True)
        browser.close()


if __name__=='__main__':
    main()
