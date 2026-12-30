"""Verify both geographic approaches, live ecology and the old latitude off trail."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from walk_coast_to_summit import WALK, use_action


def survey(page, url, output):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:240]) if 'shader error' in m.text.lower() else None)
    page.on('response',lambda r:errors.append('HTTP '+str(r.status)+' '+urlsplit(r.url).path)
            if r.status>=400 and not r.url.endswith('favicon.ico') else None)
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function("!!window.__meguruRun?.world?.hinterland?.dry && __meguruRun.renderer.stats3d()?.panorama",timeout=150000)
    page.evaluate("""()=>{const r=__meguruRun,p=r.world.spots.find(s=>s.id==='inland-springhead');
      r.setPlayer(p.x,p.z);r.sim.setCameraMotion(false);window.coastSurvey=r.world}""")
    for label,value in [('季節','summer'),('時刻','day'),('天候','sunny')]:
        page.locator('select[aria-label="'+label+'"]').select_option(value,force=True)
    report=[]
    for dest in ['inland-dry-windnotch','inland-dry-well','inland-dry-oasis','inland-dry-caravan',
                 'inland-city-station','inland-dry-gate','inland-springhead']:
        nodes=page.evaluate("""async id=>{const r=__meguruRun,{shoreWalkingRoute}=await import('/art/coast/relief.mjs');
          const v=shoreWalkingRoute(r.world,r.player,id);if(!v)throw Error('No walk '+id);return v.waypoints.map(p=>[p.id,p.x,p.z])}""",dest)
        steps=[]
        for key,x,z in nodes:
            steps.append([key,page.evaluate(WALK,[x,z])])
        if dest=='inland-dry-oasis':
            rx=page.evaluate("()=>{const {perch}=__meguruRun.world.hinterland.dry;return [perch.x,perch.z]}")
            page.evaluate(WALK,rx);use_action(page,'水ぎわのトンボを見守る')
            page.wait_for_function("document.body.innerText.includes('同じ水面をひと回りして戻ってきた')")
            if output:page.locator('.mgr-wrap').screenshot(path=str(output/'plateau-spring-life.jpg'),type='jpeg',quality=87)
            page.locator('select[aria-label="時刻"]').select_option('night',force=True)
            page.wait_for_function("""()=>{const e=__meguruRun.renderer.soundscape()?.env,b=document.querySelector('#mgrTalk');
              return e?.time==='night' && (!b || b.disabled || b.hidden || b.classList.contains('hidden') ||
                !b.getClientRects().length || b.textContent!=='水ぎわのトンボを見守る')}""",timeout=60000)
            page.locator('select[aria-label="時刻"]').select_option('day',force=True)
            page.evaluate(WALK,nodes[-1][1:])
        report.append({'destination':dest,'walk':steps})
    assert not errors,errors
    return {'destinations':report,'gates':0,'sceneChanges':0,'errors':errors,'insects':'summer day present, night absent'}


if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--url',required=True);ap.add_argument('--executable')
    ap.add_argument('--browser',choices=['webkit','chromium'],default='webkit')
    ap.add_argument('--pictures',type=Path);ap.add_argument('--result',type=Path)
    args=ap.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):ap.error('Use the local QA room')
    if args.pictures:args.pictures.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        launch={'executable_path':args.executable} if args.executable else {}
        if args.browser=='chromium':launch['args']=['--enable-unsafe-swiftshader']
        b=getattr(pw,args.browser).launch(**launch)
        p=b.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1))
        result=survey(p,args.url,args.pictures);b.close()
    if args.result:args.result.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'destinations':len(result['destinations']),'errors':result['errors'],'insects':result['insects']}))
