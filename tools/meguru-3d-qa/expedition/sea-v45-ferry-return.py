"""Time the same skipped sea–island round trip on the two local private-room fixtures."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

from harbor_soak import POSE

SCENE = ("/expedition/index.html?scene=beach-door&meguru3d=1&meguruEnvQA=1&coastArt=B"
         "&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastShipyard=1"
         "&coastValley=1&coastRainshadow=1&coastFishing=shoal&coastGondola=1"
         "&coastLiving=1&coastHeadland=retained&coastOuterPort=1")
START = """dest=>{
  const r=__meguruRun, button=document.querySelector('#mgrTalk');
  const board = dest==='sea'?'本土行きのふねに のる':'島行きのふねに のる';
  const row=window.ferryRow={dest,signs:[]};
  const stamp=()=>performance.now();
  const enabled=()=>!document.querySelector('#mgrMap').disabled;
  const touch=e=>{
    if(e.isTrusted && e.pointerType==='touch' && e.type==='pointermove' && row.touchOrigin && !row.padEvent)
      row.padEvent=stamp();
  };
  document.addEventListener('pointermove',touch,true);
  const stop=()=>document.removeEventListener('pointermove',touch,true);
  function tick(){
    const name=button.textContent.trim(),t=stamp();
    if(row.signs.at(-1)!==name)row.signs.push(name);
    if(button.getClientRects().length && !button.classList.contains('hidden') && !button.disabled){
      if(!row.board && name===board){row.board=t;button.click();}
      else if(row.board && !row.skip && name==='入港まで スキップ'){row.skip=t;button.click();}
      else if(row.skip && !row.land && name==='桟橋へ おりる'){
        row.land=t;row.landFrame=r.renderer.frames3d();button.click();row.landReturned=stamp();
      }
    }
    if(row.land && r.world.regionId===dest && r.renderer.frames3d()>row.landFrame){
      if(!row.groundFrame)row.groundFrame=stamp();
      if(!row.controls && enabled())row.controls=stamp();
      if(!row.ready && (dest!=='sea' || r.renderer.stats3d().coastArt?.state==='ready'))row.ready=stamp();
      if(row.padEvent && !row.motion && Math.hypot(r.player.x-row.touchOrigin[0],r.player.z-row.touchOrigin[1])>5){
        row.motion=stamp();row.end=[r.player.x,r.player.z];
      }
    }
    if(row.ready && row.motion){row.done=true;stop();return;}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}"""


def measure(pw, version, port):
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=[
        '--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    try:
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        page.set_default_timeout(240000)
        cdp=page.context.new_cdp_session(page)
        cdp.send('Network.enable')
        cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(f'http://127.0.0.1:{port}'+SCENE,wait_until='domcontentloaded')
        page.wait_for_function("window.__meguruRun?.renderer.stats3d()?.coastArt?.state==='ready'")
        print(version,'prepared',flush=True)
        for label,value in [('時刻','day'),('季節','summer'),('天候','sunny')]:
            page.get_by_label(label,exact=True).select_option(value,force=True)
        page.wait_for_function("""()=>{const e=__meguruRun.renderer.soundscape().env;
           return e.time==='day' && e.season==='summer' && e.weather==='sunny';}""")
        legs=[]
        for dest in ['jungle','sea']:
            page.evaluate(POSE,'landing')
            page.evaluate(START,dest)
            page.wait_for_function('!!window.ferryRow.controls',polling=120)
            pad=page.locator('.mg-pad-vector').last.bounding_box()
            x,y=pad['x']+pad['width']/2,pad['y']+pad['height']/2
            def touch(kind,px=None,py=None):
                points=[] if px is None else [{'x':px,'y':py,'radiusX':5,'radiusY':5,'force':1,'id':1}]
                cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
            touch('touchStart',x,y)
            page.evaluate("""()=>{const p=__meguruRun.player;ferryRow.touchOrigin=[p.x,p.z]}""")
            try:
                touch('touchMove',x,y-31)
                page.wait_for_function('!!ferryRow.motion',polling=120)
            finally:
                touch('touchEnd')
            page.wait_for_function('!!ferryRow.done',polling=120)
            row=page.evaluate('ferryRow')
            def delta(a,b):
                return round(row[b]-row[a],1)
            legs.append({
                'destination':dest,'boardToSkipMs':delta('board','skip'),
                'boardToDisembarkClickMs':delta('board','land'),
                'boardToFirstWalkFrameWithControlsMs':delta('board','controls'),
                'boardToReadyGroundFrameMs':delta('board','ready'),
                'disembarkToFirstWalkFrameWithControlsMs':delta('land','controls'),
                'disembarkToReadyGroundFrameMs':delta('land','ready'),
                'disembarkToObservedPadMovementMs':delta('land','motion'),
                'deliveredPadToMovementMs':delta('padEvent','motion'),
                'walkStarted':row['touchOrigin'],'walkEnded':row['end'],'actionLabels':row['signs'],
            })
            print(version,dest,legs[-1],flush=True)
        assert not errors, errors
        return {'version':version,'port':port,'browser':browser.version,'legs':legs,'pageErrors':errors}
    finally:
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    report={'settings':{'source':'loopback fixtures, same private-room flags','emulation':'Chromium SwiftShader, iPhone 13 touch viewport, DPR 1',
        'cache':'separate fresh Chromium processes; HTTP cache disabled on both, service worker blocked; application modules and renderer warmed by outbound leg',
        'order':'v44 then v45 sequentially','scene':SCENE,'climate':'summer, sunny, day','samplesPerVersion':1,
        'steps':'At each berth use the normal board, skip and disembark buttons on the next animation frame. After disembarking, observe the first rendered destination frame with controls enabled, the first ground frame with coastArt ready and movement of more than 5 units using trusted pad touch.',
        'limitations':'The two local fixtures have different file-serving implementations. Software rendering and shared host load affect timing. A single return cannot establish a typical difference.'},'runs':[]}
    with sync_playwright() as pw:
        for version,port in [(44,3544),(45,3545)]:
            report['runs'].append(measure(pw,version,port))
            args.out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
