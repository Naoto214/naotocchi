"""Record one uncut shoreline encounter with real touch input, browser frames and game audio."""
import argparse
import base64
import json
import math
import subprocess
import time
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

# Record only sound that the game sends to its speakers. The private room's
# starting save has music disabled. This branch never replaces the game's mix.
SOUND_TAP = """(() => {
  const connect = AudioNode.prototype.connect;
  const buses = new WeakSet();
  AudioNode.prototype.connect = function(dest,...rest) {
    const result = connect.call(this,dest,...rest);
    if(dest !== this.context.destination || buses.has(this)) return result;
    buses.add(this);
    if(!window.filmAudio) window.filmAudio=this.context.createMediaStreamDestination();
    if(filmAudio.context===this.context) connect.call(this,filmAudio);
    return result;
  };
  window.beginCoastFilm = () => {
    const chunks=[];
    const rec=new MediaRecorder(filmAudio.stream, {mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:64000});
    window.finishCoastFilm=()=>new Promise(resolve=>{
      rec.onstop=async()=>{const blob=new Blob(chunks,{type:'audio/webm'}), reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);};rec.stop();
    });
    rec.ondataavailable=e=>chunks.push(e.data);rec.start(100);
    return Date.now()/1000;
  };
})()"""

def encode(folder, frames, started, ended):
    # CDP supplies wall-clock presentation timestamps, including any longer
    # interval in the actual trial. Repeat frames to preserve those intervals.
    assert len(frames)>3
    timeline=folder/'frames.txt'
    chronological=[(started,frames[0][1])]+[(t,f) for t,f in frames if started<t<ended]
    with timeline.open('w') as f:
        for i,(stamp,frame) in enumerate(chronological):
            next_time=chronological[i+1][0] if i+1<len(chronological) else ended
            f.write("file '"+frame.name+"'\nduration "+str(max(.002,next_time-stamp))+"\n")
        f.write("file '"+chronological[-1][1].name+"'\n")
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(timeline),
                    '-i',str(folder/'sound.webm'),'-t',str(ended-started),'-vf','fps=24,scale=trunc(iw/2)*2:trunc(ih/2)*2',
                    '-c:v','libx264','-preset','medium','-crf','27','-pix_fmt','yuv420p','-c:a','aac','-ac','1','-ar','32000','-b:a','40k',
                    '-movflags','+faststart',str(folder/'sea-v50-fishing.mp4')],check=True)

def run(opts):
    out=opts.out.resolve();out.mkdir(parents=True,exist_ok=True)
    report={'errors':[],'touches':[],'sounds':[],'clock':'real time; no playback speed changes','viewport':[390,706]}
    frames=[]
    with sync_playwright() as pw:
        br=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        ctx=br.new_context(viewport={'width':390,'height':706},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block')
        p=ctx.new_page();p.set_default_timeout(45000)
        p.on('pageerror',lambda exc:report['errors'].append(str(exc)))
        p.on('response',lambda r: report['sounds'].append(r.url.split('/')[-1].split('?')[0]) if '/assets/ambience/' in r.url and r.status in (200,206) else None)
        p.add_init_script(SOUND_TAP)
        if opts.software_width:
            p.add_init_script(f'''const warm=setInterval(()=>{{const r=window.__meguruRun;
              if(!r?.renderer?.char3dPresenter?.scene)return;const c=document.querySelector('#mgrCanvas');
              const a=c.getBoundingClientRect();r.renderer.setAdaptiveDpr(false);
              r.renderer.resize({{ctx:c.getContext('2d'),W:{opts.software_width},H:Math.round({opts.software_width}*a.height/a.width)}});
              clearInterval(warm);}},300);''')
        report['softwareRenderWidth']=opts.software_width
        p.add_init_script("window.trustedTouches=0;document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')trustedTouches++},true)")
        p.goto(urljoin(opts.base,'/expedition/'),wait_until='domcontentloaded')
        path=p.get_by_role('link',name='魚市場から歩く',exact=True).first.get_attribute('href')
        p.goto(urljoin(opts.base,path),wait_until='domcontentloaded')
        p.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=180000)
        assert p.evaluate("JSON.parse(localStorage.getItem('naotocchi-save-v1')).lifetime.soundBgm===false")
        for name,val in [('季節',opts.season),('時刻',opts.time),('天候',opts.weather)]:
            p.get_by_label(name,exact=True).select_option(val,force=True)
        p.evaluate("""() => {const r=__meguruRun;
          window.go=(x,z,yaw)=>{r.setPlayer(x,z);r.sim.camera.yaw=r.player.heading=yaw;r.sim.camera.pitch=.17;r.sim.setCameraMotion(false);r.sim.placeParty()};
          let shop=r.world.harbour.artStudy.tackleShop;go(shop.x,shop.z+94,Math.PI);
        }""")
        def tap(label):
            print('touch',label,flush=True)
            button=p.get_by_role('button',name=label,exact=True).first
            button.wait_for(state='visible')
            button.scroll_into_view_if_needed()
            position=button.evaluate('''b=>{const a=b.getBoundingClientRect(),x=a.x+a.width/2,y=a.y+a.height/2;
              return b.contains(document.elementFromPoint(x,y)) ? [x,y] : null;}''')
            if position:p.touchscreen.tap(*position)
            else:button.tap()
            report['touches'].append(label)
        for label in ('釣具店で竿を借りる','🎣 釣り竿を借りる（無料）','散歩にもどる','もちもの・魚図鑑','竿を持って歩く'):
            tap(label)
        p.wait_for_function("!document.querySelector('dialog.beach-sheet[open]')")
        at=[-672.934,885,-1.6125] if opts.shore=='outer' else [689.74,5410,-math.pi/2]
        p.evaluate('at=>go(...at)',at)
        p.wait_for_function("""document.querySelector('#mgrTalk')?.textContent==='水面に糸を垂らす' ||
            [...document.querySelectorAll('button')].some(b=>b.textContent==='釣りをする' && b.offsetWidth)""")
        p.evaluate("""async()=>{const T=await import('./vendor/three-0.170.0/three.module.min.js');
          const scene=__meguruRun.renderer.char3dPresenter.scene,prev=scene.onBeforeRender;
          scene.onBeforeRender=function(renderer,s,c,...rest){
            prev.call(this,renderer,s,c,...rest);if(!c.isPerspectiveCamera)return;
            window.stripCamera=c;window.stripRenderer=renderer;window.shoreDraws=(window.shoreDraws||0)+1;
          };
          window.visibleFishPoint=()=>{const m=scene.getObjectByName('coast:swimming-shadows'),r=__meguruRun.player;
            const rect=document.querySelector('.mgr-wrap').getBoundingClientRect(),mat=new T.Matrix4(),p=new T.Vector3();
            const pool=[];for(let i=0;i<(m?.count||0);i++){m.getMatrixAt(i,mat);p.setFromMatrixPosition(mat);
              const d=Math.hypot(p.x-r.x,p.z+r.z);if(d<48||d>230)continue;
              p.project(stripCamera);if(Math.abs(p.x)>.79||p.y<-.65||p.y>.31)continue;
              const x=rect.left+(1+p.x)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;
              const hit=document.elementFromPoint(x,y);
              if(hit?.closest('.mgr-wrap')&&!hit.closest('button,[role=button],dialog,section'))pool.push({x,y,range:d});}
            return pool.sort((a,b)=>Math.abs(a.range-148)-Math.abs(b.range-148))[0];};
        }""")
        p.wait_for_function('window.shoreDraws>=3')
        report['shore']=opts.shore
        p.locator('.mgr-wrap').evaluate("x=>x.scrollIntoView({block:'start'})")
        p.wait_for_function("window.filmAudio?.context.state==='running'")
        cdp=ctx.new_cdp_session(p)
        def frame(event):
            f=out/f'view-{len(frames):05d}.jpg'
            f.write_bytes(base64.b64decode(event['data']))
            frames.append((event['metadata']['timestamp'],f))
            cdp.send('Page.screencastFrameAck',{'sessionId':event['sessionId']})
        cdp.on('Page.screencastFrame',frame)
        cdp.send('Page.startScreencast',{'format':'jpeg','quality':84,'maxWidth':390,'maxHeight':706,'everyNthFrame':1})
        started=p.evaluate('beginCoastFilm()')
        if p.get_by_role('button',name='水面に糸を垂らす',exact=True).count():tap('水面に糸を垂らす')
        else:tap('釣りをする')
        target=p.evaluate('visibleFishPoint()')
        if target:
            p.touchscreen.tap(target['x'],target['y']);report['touches'].append('画面の魚影');report['dropRange']=target['range']
        if not target:tap('魚影をさがす')
        else:
            p.wait_for_timeout(250)
            if not p.get_by_text('この水面をねらうよ。よければ「なげる」。',exact=True).count():tap('魚影をさがす')
        tap('なげる')
        p.get_by_text('浮きが沈んだ！　いま、ひく！',exact=True).wait_for()
        tap('ひく・巻く')
        result=p.get_by_role('group',name='釣った魚',exact=True)
        deadline=time.monotonic()+160
        selected=''
        while not result.count():
            if time.monotonic()>deadline:raise RuntimeError('Fishing encounter timed out')
            hints=p.locator('[role="group"] [role="status"]').all_text_contents()
            if not hints:raise RuntimeError('Encounter closed before landing')
            hint=hints[-1]
            action='糸をゆるめる' if 'ゆるめよう' in hint else 'ひく・巻く'
            if selected!=action:tap(action);selected=action
            p.wait_for_timeout(120)
        report['result']=result.inner_text()
        p.wait_for_timeout(2200)
        p.screenshot(path=str(out/'landing.png'))
        ended=p.evaluate('Date.now()/1000')
        audio=p.evaluate('finishCoastFilm()')
        cdp.send('Page.stopScreencast')
        (out/'sound.webm').write_bytes(base64.b64decode(audio))
        report.update(duration=ended-started,frames=len(frames),trustedTouches=p.evaluate('trustedTouches'))
        encode(out,frames,started,ended)
        tap('写真に残す')
        p.get_by_text('写真を残しました。',exact=True).wait_for()
        report['album']=p.evaluate("JSON.parse(localStorage.getItem('meguru-expedition:camera-roll:v1')).at(-1).label")
        portrait=p.evaluate("JSON.parse(localStorage.getItem('meguru-expedition:camera-roll:v1')).at(-1).picture.split(',')[1]")
        (out/'landing.jpg').write_bytes(base64.b64decode(portrait))
        tap('閉じる');tap('散歩をつづける')
        report['pantry']=p.evaluate("JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1'))")
        (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
        assert not report['errors'] and 'cm' in report['album'] and report['trustedTouches']>8
        print(report['result'],report['duration'],report['frames'],report['album'],flush=True)
        br.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',required=True);parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--shore',choices=['market','outer'],default='market')
    parser.add_argument('--software-width',type=int,default=0,help='Optional lower 3D buffer width on software GL; UI stays at phone resolution.')
    parser.add_argument('--season',default='autumn');parser.add_argument('--time',default='evening');parser.add_argument('--weather',default='sunny')
    run(parser.parse_args())
