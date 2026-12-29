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
    return (performance.timeOrigin+performance.now())/1000;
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
                    '-threads','2','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-ac','1','-ar','32000','-b:a','96k',
                    '-movflags','+faststart',str(folder/'sea-v50-fishing.mp4')],check=True)

def run(opts):
    out=opts.out.resolve();out.mkdir(parents=True,exist_ok=True)
    report={'errors':[],'touches':[],'sounds':[],'clock':'real time; no playback speed changes','viewport':[390,706]}
    frames=[]
    started=None
    with sync_playwright() as pw:
        br=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        ctx=br.new_context(viewport={'width':390,'height':706},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers='block')
        p=ctx.new_page();p.set_default_timeout(45000)
        p.on('pageerror',lambda exc:report['errors'].append(str(exc)))
        p.on('response',lambda r: report['sounds'].append(r.url.split('/')[-1].split('?')[0]) if '/assets/ambience/' in r.url and r.status in (200,206) else None)
        p.add_init_script(SOUND_TAP)
        if opts.encounter_epoch:
            # Select a known shoal passage. The simulation and recorder continue at wall speed.
            p.add_init_script("const initialNow=Date.now();Date.now=()=>"+str(opts.encounter_epoch)+"+(initialNow%900000)+Math.floor(performance.now());")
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
            # The phone user touches a visible control immediately. Waiting for
            # two idle layout frames can miss an entire fish turn on software GL.
            button=p.get_by_role('button',name=label,exact=True).first
            coords=button.evaluate("""b=>{
              let a=b.getBoundingClientRect();
              if(a.top<0 || a.bottom>innerHeight){b.scrollIntoView({block:'nearest',behavior:'instant'});a=b.getBoundingClientRect();}
              const x=a.left+a.width/2,y=a.top+a.height/2;
              return {x,y,hit:b.contains(document.elementFromPoint(x,y))};
            }""")
            if not coords['hit']:
                raise RuntimeError('Touch target covered: '+label)
            p.touchscreen.tap(coords['x'],coords['y'])
            report['touches'].append(label)
            if started is not None:
                stamp=p.evaluate('(performance.timeOrigin+performance.now())/1000')
                report.setdefault('observedAt',{})[label]=round(stamp-started,3)
        for label in ('釣具店で竿を借りる','🎣 釣り竿を借りる（無料）','散歩にもどる','もちもの・魚図鑑','竿を持って歩く'):
            tap(label)
        p.wait_for_function("!document.querySelector('dialog.beach-sheet[open]')")
        at={'outer':[-672.934,885,-1.6125],'sand':[-642.1047,2860,-1.5827893],'market':[689.74,5410,-math.pi/2]}[opts.shore]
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
              const d=Math.hypot(p.x-r.x,p.z+r.z),targetDistance=window.expectedShadow?Math.hypot(p.x-expectedShadow[0],p.z+expectedShadow[1]):Math.abs(d-148);if(d<48||d>230)continue;
              p.project(stripCamera);if(Math.abs(p.x)>.79||p.y<-.65||p.y>.31)continue;
              const x=rect.left+(1+p.x)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;
              const hit=document.elementFromPoint(x,y);
              if(hit?.closest('.mgr-wrap')&&!hit.closest('button,[role=button],dialog,section'))pool.push({x,y,range:d,rank:targetDistance});}
            return pool.sort((a,b)=>a.rank-b.rank)[0];};
        }""")
        if opts.shore=='sand':p.evaluate('window.expectedShadow=[-808.86,2858]')
        p.wait_for_function('window.shoreDraws>=3')
        p.wait_for_timeout(500)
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
        cdp.send('Page.startScreencast',{'format':'jpeg','quality':91,'maxWidth':390,'maxHeight':706,'everyNthFrame':1})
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
        p.wait_for_function("""()=>{
          const panel=document.querySelector('[aria-label="浮きを見る"]');
          return panel?.querySelector('button[data-recommended="true"]') ||
            panel?.querySelector('[role=status]')?.textContent.includes('いま、ひく');
        }""")
        tap('ひく・巻く')
        result=p.get_by_role('group',name='釣った魚',exact=True)
        deadline=time.monotonic()+230
        selected=''
        p.wait_for_function("document.querySelector('[aria-label=魚とのやりとり]') || document.querySelector('[aria-label=釣った魚]')")
        report['lineInputs']=[]
        while time.monotonic()<deadline:
            state=p.evaluate("""()=>{const g=document.querySelector('[aria-label=魚とのやりとり]');
              if(!g)return null;
              const hint=g.querySelector('[role=status]').textContent;
              const suggested=g.querySelector('button[data-recommended="true"]');
              const move=suggested?.getAttribute('aria-label') ?? (hint.includes('糸をゆるめよう')?'糸をゆるめる':'ひく・巻く');
              const b=suggested||[...g.querySelectorAll('button')].find(b=>b.textContent===move);
              if(!b)return null;
              const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
              return {hint,move,x,y,hit:b.contains(document.elementFromPoint(x,y))};}""")
            if not state:break
            if selected!=state['move'] and state['hit']:
                p.touchscreen.tap(state['x'],state['y']);selected=state['move']
                report['touches'].append(selected);report['lineInputs'].append({'signal':state['hint'],'button':selected})
                print('line',selected,state['hint'],flush=True)
            else:p.wait_for_timeout(50)
        result.wait_for(timeout=14000)
        report['result']=result.inner_text()
        report.setdefault('observedAt',{})['釣果が表示された']=round(p.evaluate('(performance.timeOrigin+performance.now())/1000')-started,3)
        # Keep several real rendered poses and a comfortable viewing interval before pressing
        # the player's photo button. The camera roll is part of the continuous recording.
        draws=p.evaluate('shoreDraws')
        p.wait_for_function('baseline=>window.shoreDraws>=baseline+5',arg=draws,timeout=22000)
        p.wait_for_timeout(3400)
        p.screenshot(path=str(out/'landing.png'))
        tap('写真に残す')
        p.get_by_text('写真を残しました。',exact=True).wait_for()
        report['album']=p.evaluate("JSON.parse(localStorage.getItem('meguru-expedition:camera-roll:v1')).at(-1).label")
        portrait=p.evaluate("JSON.parse(localStorage.getItem('meguru-expedition:camera-roll:v1')).at(-1).picture.split(',')[1]")
        (out/'landing.jpg').write_bytes(base64.b64decode(portrait))
        p.wait_for_timeout(2000)
        tap('閉じる')
        p.wait_for_timeout(1000)
        ended=p.evaluate('(performance.timeOrigin+performance.now())/1000')
        audio=p.evaluate('finishCoastFilm()')
        cdp.send('Page.stopScreencast')
        (out/'sound.webm').write_bytes(base64.b64decode(audio))
        (out/'recording.json').write_text(json.dumps({'started':started,'ended':ended,'frames':[(t,f.name) for t,f in frames]})+'\n')
        encode(out,frames,started,ended)
        tap('散歩をつづける')
        report.update(duration=ended-started,frames=len(frames),trustedTouches=p.evaluate('trustedTouches'))
        report['pantry']=p.evaluate("JSON.parse(localStorage.getItem('meguru:private-coast:beach-life:v1'))")
        (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
        assert not report['errors'] and 'cm' in report['album'] and report['trustedTouches']>8
        print(report['result'],report['duration'],report['frames'],report['album'],flush=True)
        br.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',required=True);parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--shore',choices=['market','outer','sand'],default='market')
    parser.add_argument('--software-width',type=int,default=0,help='Optional lower 3D buffer width on software GL; UI stays at phone resolution.')
    parser.add_argument('--season',default='autumn');parser.add_argument('--time',default='evening');parser.add_argument('--weather',default='sunny')
    parser.add_argument('--encounter-epoch',type=int,help='Optional fixed fifteen-minute shoal passage at normal playback speed')
    run(parser.parse_args())
