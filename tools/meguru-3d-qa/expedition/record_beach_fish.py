"""Record an uninterrupted, real-time pier catch with the original ambience bus."""
import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from record_rockpool import AUDIO_TAP, START, save_take
from rock_submission import open_game
from rockpool_weather import place


def capture(args):
    sources=set();report={'errors':[]}
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=args.webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,viewport={'width':352,'height':720},service_workers='block'))
        page.set_default_timeout(120000)
        page.on('pageerror',lambda e:report['errors'].append(str(e)))
        page.on('response',lambda r:sources.add(Path(urlsplit(r.url).path).name)
                if '/assets/ambience/' in r.url and r.status in (200,206) else None)
        # Monitor only actual ambience voices. Menu clicks and BGM never enter the recording branch.
        def ambient_meter(route):
            response=route.fetch();code=response.text().replace('gain.connect(output);','gain.__coastAmbient=true;gain.connect(output);')
            route.fulfill(response=response,content_type='text/javascript',body=code)
        page.route('**/home-ambience.mjs*',ambient_meter)
        page.add_init_script(AUDIO_TAP.replace('dest===this.context.destination','this.__coastAmbient===true'))
        try:
            open_game(page,args.url)
            for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
                page.get_by_label(label,exact=True).select_option(value,force=True)
            assert page.evaluate("JSON.parse(localStorage.getItem('naotocchi-save-v1')).lifetime.soundBgm===false")
            pier=page.evaluate('__meguruRun.world.harbour.artStudy.fishing')
            # Stand beside the holder so the line, fish and fisher have separate silhouettes.
            place(page,pier['x']+43,pier['z']+23,-100,.16)
            def tap(label):page.get_by_role('button',name=label,exact=True).tap(force=True)
            tap('釣り竿を借りる');tap('🎣 釣り竿を借りる（無料）');tap('散歩にもどる')
            page.wait_for_function("window.coastListen?.context.state==='running'")
            tap('釣りをする・竿を返す');tap('水面をねらう')
            # Store the actual fish pose and frame time with each captured framebuffer.
            start=START.replace('338','304').replace('323','292').replace(
                'roll.frames.push({t:',"""const fish=s.getObjectByName('life:pier-visitor');
                const pos=fish.position.clone().project(c);
                roll.frames.push({fish:{y:fish.position.y,visible:fish.visible,sx:pos.x,sy:pos.y},t:""")
            page.evaluate(start)
            page.evaluate("""()=>document.addEventListener('click',e=>{
              if(e.target.closest('#mgrTalk')?.textContent==='魚を引き上げる')roll.reel=(performance.now()-roll.start)/1000;
            },true)""")
            tap('沖寄り');tap('魚を引き上げる')
            page.wait_for_function("window.roll?.reel!=null && roll.frames.some(f=>f.t>roll.reel+1.7)",timeout=60000)
            report.update(page.evaluate("""()=>({reel:roll.reel,fishFrames:roll.frames.map(f=>({t:f.t,...f.fish})),
              catch:JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1')).dex})"""))
            report['ambience']=sorted(sources)
            save_take(page,args.raw,report)
        finally:browser.close()
    print('take',report['count'],'frames,',report['dur'],'seconds, peak',report['sessionPeak'],flush=True)
    assert report['catch'] and not report['errors'] and report['sessionPeak']>.0001


def encode(raw,output):
    info=json.loads((raw/'metadata.json').read_text());ts=info['ts'];reel=info['reel']
    fly=[f for f in info['fishFrames'] if f['visible'] and f['y']>45 and abs(f['sx'])<.93 and abs(f['sy'])<.93]
    assert fly,'No elevated fish was visible in the framebuffer'
    end=min(ts[-1],reel+1.6);start=max(ts[0],end-6.5)
    assert end-start>=4,'The uninterrupted source must cover the approach and lift'
    entries=[]
    for i,t in enumerate(ts):
        entries.append(f"file '{i:04d}.jpg'\n")
        if i+1<len(ts):entries.append(f'duration {ts[i+1]-t:.8f}\n')
    entries.append(f"file '{len(ts)-1:04d}.jpg'\n");(raw/'frames.txt').write_text(''.join(entries))
    videoStart=start-ts[0];duration=end-start
    filt=f'[0:v]trim=start={videoStart:.5f}:duration={duration:.5f},setpts=PTS-STARTPTS,fps=15[v];[1:a]atrim=start={start:.5f}:duration={duration:.5f},asetpts=PTS-STARTPTS[a]'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i','frames.txt',
        '-i','audio.wav','-filter_complex',filt,'-map','[v]','-map','[a]','-c:v','libx264','-pix_fmt','yuv420p',
        '-b:v','126k','-maxrate','142k','-bufsize','152k','-threads','2','-c:a','aac','-b:a','34k',
        '-movflags','+faststart',str(output.absolute())],cwd=raw,check=True)
    print('output',output.stat().st_size,'bytes,',round(duration,3),'seconds,',len(fly),'airborne frames',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--url');ap.add_argument('--webkit')
    ap.add_argument('--raw',type=Path,required=True);ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--encode-only',action='store_true');args=ap.parse_args();args.raw.mkdir(parents=True,exist_ok=True)
    if not args.encode_only:
        if not args.url or urlsplit(args.url).hostname not in ['localhost','127.0.0.1']:ap.error('Supply a local trial URL.')
        capture(args)
    encode(args.raw,args.out)
