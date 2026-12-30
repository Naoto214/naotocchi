"""Measure the actual fire voice and cast with a trusted tap on the rendered water in WebKit."""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def check(pw, url, engine, folder):
    browser = pw.webkit.launch(executable_path=engine)
    page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1))
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""window.fireTrace={starts:0,stops:0,taps:0};
      document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')fireTrace.taps++},true);
      for(const [k,op] of [['start','starts'],['stop','stops']]){
        const original=AudioBufferSourceNode.prototype[k];
        AudioBufferSourceNode.prototype[k]=function(...args){
          if(this.buffer?.sampleRate===16000 && this.loop && this.buffer?.length===64000)fireTrace[op]++;
          return original.apply(this,args);
        };
      }""")
    def tap(label):
        page.get_by_role('button',name=label,exact=True).tap(force=True)
    def pose(x,z,yaw,pitch):
        page.evaluate('''([x,z,y,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.camera.yaw=r.player.heading=y;
          r.sim.camera.pitch=p;r.sim.setCameraMotion(false);r.sim.placeParty();}''',[x,z,yaw,pitch])
    try:
        page.goto(url,wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'",timeout=240000)
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
            page.get_by_label(label,exact=True).select_option(value,force=True)
        pose(330,4210,0,-.055)
        tap('焚き火で魚を焼く');tap('閉じる')
        page.wait_for_function('fireTrace.starts>0')
        page.screenshot(path=str(folder/'fire.jpg'),quality=85,type='jpeg',scale='css')
        page.get_by_label('天候',exact=True).select_option('rain',force=True)
        page.wait_for_function('fireTrace.stops>0')
        pier=page.evaluate('__meguruRun.world.harbour.artStudy.fishing')
        pose(pier['x'],pier['z'],math.pi,.09)
        tap('釣り竿を借りる');tap('🎣 釣り竿を借りる（無料）');tap('散歩にもどる')
        tap('釣りをする・竿を返す');tap('水面をねらう')
        layer=page.get_by_role('dialog',name='水面をねらう')
        layer.wait_for(state='visible');box=layer.bounding_box()
        page.screenshot(path=str(folder/'aim.jpg'),quality=85,type='jpeg',scale='css')
        touch=None
        for dy in [.54,.62,.7,.78,.84,.46,.38,.88]:
            for dx in [.5,.4,.6,.3,.7]:
                page.touchscreen.tap(box['x']+box['width']*dx,box['y']+box['height']*dy)
                if not layer.is_visible():
                    touch=[dx,dy];break
            if touch:break
        assert touch,'A viewport tap must land in the fishing grounds'
        tap('魚を引き上げる')
        page.wait_for_function("JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).dex.suzuki?.count===1")
        notes=page.evaluate("""()=>({fire:fireTrace,
          fish:JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).dex})""")
        notes.update(aim=touch,errors=errors)
        (folder/'webkit-results.json').write_text(json.dumps(notes,ensure_ascii=False,indent=2)+'\n')
        assert not errors
    finally:
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',required=True);parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--webkit',help='Installed WebKit executable, if outside the Playwright cache')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ['127.0.0.1','localhost']:parser.error('A local game URL is required.')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:check(pw,args.url,args.webkit,args.out)
