"""Record the walker's actual game frames and simultaneous game sound. Re-encode a saved take with --encode-existing."""
import argparse
import base64
import json
import math
import subprocess
import wave
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright
from rock_submission import open_game
from rockpool_weather import place

# Tap destination-bound audio once per source. The recording branch outputs
# silence so the original game speakers still play the single original mix.
AUDIO_TAP = """(()=>{
  const connect=AudioNode.prototype.connect, seen=new WeakSet();
  AudioNode.prototype.connect=function(dest,...args){
    if(dest===this.context.destination && !seen.has(this)){
      seen.add(this);
      if(!window.coastListen){
        const ctx=this.context;
        window.coastListen=ctx.createGain();
        const mic=ctx.createScriptProcessor(4096,2,1), silence=ctx.createGain();
        silence.gain.value=0;
        connect.call(coastListen,mic);connect.call(mic,silence);connect.call(silence,dest);
        mic.onaudioprocess=e=>{
          if(!window.roll || roll.finished)return;
          const a=e.inputBuffer.getChannelData(0);
          const b=e.inputBuffer.numberOfChannels>1?e.inputBuffer.getChannelData(1):a;
          const samples=new Int16Array(a.length);
          for(let i=0;i<a.length;i++){
            const value=(a[i]+b[i])*.5;
            roll.peak=Math.max(roll.peak,Math.abs(value));
            samples[i]=Math.min(1,Math.max(-1,value))*32767;
          }
          roll.audio.push(samples);
        };
      }
      if(this.context===coastListen.context)connect.call(this,coastListen);
    }
    return connect.call(this,dest,...args);
  };
})()"""

START = """()=>{
  const {renderer,camera,scene}=qaDraws,original=renderer.render;
  const copy=document.createElement('canvas');copy.width=338;copy.height=323;
  const ctx=copy.getContext('2d');
  window.roll={start:performance.now(),frames:[],audio:[],peak:0,finished:false};
  let last=-999;
  renderer.render=function(s,c,...args){
    const result=original.call(this,s,c,...args),now=performance.now();
    if(!roll.finished && s===scene && c===camera && now-last>=75){
      last=now;ctx.drawImage(renderer.domElement,0,0,338,323);
      roll.frames.push({t:(now-roll.start)/1000,data:copy.toDataURL('image/jpeg',.92).split(',')[1]});
    }
    return result;
  };
}"""

STATE = """()=>{
  const r=__meguruRun,c=qaDraws.scene.getObjectByName('life:shore-crab');
  return {x:r.player.x,z:r.player.z,crab:c.position.toArray(),visible:c.visible,
    nearest:qaDraws.built.coast.near(r.player)?.life,elapsed:(performance.now()-roll.start)/1000,
    frames:roll.frames.length,audio:roll.audio.length};
}"""


def save_take(page, folder, report):
    measured=page.evaluate('''()=>{
      roll.finished=true;
      return {dur:(performance.now()-roll.start)/1000,count:roll.frames.length,sessionPeak:roll.peak,
        rate:coastListen.context.sampleRate,audioBlocks:roll.audio.length,ts:roll.frames.map(f=>f.t)};
    }''')
    report.update(measured)
    (folder/'metadata.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    for i in range(0, measured['count'], 12):
        chunk=page.evaluate('i=>roll.frames.slice(i,i+12).map(f=>f.data)',i)
        for j,data in enumerate(chunk):
            (folder/f'{i+j:04}.jpg').write_bytes(base64.b64decode(data))
    with wave.open(str(folder/'audio.wav'),'wb') as stream:
        stream.setparams((1,2,measured['rate'],0,'NONE','not compressed'))
        for i in range(0,measured['audioBlocks'],24):
            data=page.evaluate('''i=>{
              let s='';for(const c of roll.audio.slice(i,i+24))s+=String.fromCharCode(...new Uint8Array(c.buffer));
              return btoa(s);
            }''',i)
            stream.writeframes(base64.b64decode(data))


def record(room,folder,webkit):
    folder.mkdir(parents=True,exist_ok=True)
    report={'phases':[],'errors':[]};sources=set()
    with sync_playwright() as pw:
        browser=pw.webkit.launch(**({'executable_path':webkit} if webkit else {}))
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        page.set_default_timeout(120000)
        def sample_source(response):
            if '/assets/ambience/' in response.url and response.status in (200,206):
                sources.add(Path(urlsplit(response.url).path).name)
        page.on('response',sample_source)
        page.on('pageerror',lambda error:report['errors'].append(str(error)))
        page.add_init_script(AUDIO_TAP)
        page.goto(room,wait_until='domcontentloaded')
        link=page.get_by_role('link',name='魚市場から歩く',exact=True).first.get_attribute('href')
        open_game(page,urljoin(room,link))
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny'),('風','0.6')]:
            page.get_by_label(label,exact=True).select_option(value,force=True)
        place(page,815,4592,-44,.21)
        page.keyboard.press('Shift')
        page.get_by_role('button',name='磯のカニを見つける',exact=True).wait_for(state='visible')
        assert page.evaluate("JSON.parse(localStorage.getItem('naotocchi-save-v1')).lifetime.soundBgm===false")
        page.wait_for_function("window.coastListen?.context.state==='running'")
        pad=page.locator('.mg-pad-vector').last;pad.scroll_into_view_if_needed();rect=pad.bounding_box()
        cx,cy=rect['x']+rect['width']/2,rect['y']+rect['height']/2
        def move(dx,dy,arrived):
            page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+dx,cy+dy)
            try:page.wait_for_function(arrived,timeout=40000)
            finally:page.mouse.up()
        def mark(phase):
            sample={'phase':phase,**page.evaluate(STATE)};report['phases'].append(sample)
            print(phase,sample['elapsed'],sample['frames'],flush=True)
        page.evaluate(START);page.wait_for_function('roll.frames.length>=3');mark('feeding')
        try:
            distance='Math.hypot(__meguruRun.player.x-751.28,__meguruRun.player.z-4590.70)'
            move(-18,-17,distance+'<45');mark('approach')
            page.wait_for_function("!qaDraws.scene.getObjectByName('life:shore-crab').visible");mark('hidden')
            move(19,18,distance+'>71');mark('step-back')
            page.wait_for_function("qaDraws.scene.getObjectByName('life:shore-crab').visible");mark('reappears')
            page.wait_for_function("qaDraws.built.coast.near(__meguruRun.player)?.life==='crab'");mark('feeding-again')
            page.wait_for_timeout(1600)
        finally:
            report['audioSources']=sorted(sources);save_take(page,folder,report);browser.close()
    assert not report['errors']


def encode(folder):
    report=json.loads((folder/'metadata.json').read_text());times=report['ts']
    assert len(times)>12 and report['sessionPeak']>.0001
    assert [s['phase'] for s in report['phases']]==['feeding','approach','hidden','step-back','reappears','feeding-again']
    duration=times[-1]-times[0];speed=max(1,duration/10.6)
    with wave.open(str(folder/'audio.wav')) as sound:
        report['audioDuration']=sound.getnframes()/sound.getframerate()
    assert abs(report['dur']-report['audioDuration'])<max(1.6,.15*duration)
    frames=[]
    for i,t in enumerate(times):
        frames.append(f"file '{i:04}.jpg'\n")
        if i+1<len(times):frames.append(f'duration {times[i+1]-t:.8f}\n')
    frames.append(f"file '{len(times)-1:04}.jpg'\n")
    (folder/'frames.txt').write_text(''.join(frames))
    ff=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i','frames.txt','-i','audio.wav','-map','0:v:0']
    h264=['-pix_fmt','yuv420p','-c:v','libx264','-threads','2','-movflags','+faststart']
    # Cut only to the first/last recorded picture. The same speed factor
    # compresses the whole take, with pitch-preserving tempo on the original sound.
    trim=f'atrim=start={times[0]:.4f}:duration={duration:.4f},asetpts=PTS-STARTPTS'
    def ffmpeg(*parts):
        subprocess.run(ff+[arg for part in parts for arg in part],cwd=folder,check=True)
    ffmpeg(['-vf','fps=18,pad=ceil(iw/2)*2:ceil(ih/2)*2'],h264,['-crf','23','-map','1:a:0','-af',trim,'-c:a','aac','-b:a','72k','rockpool-realtime.mp4'])
    length=duration/speed;video_rate=math.floor((108*1024)*8/length/1000-28)
    small=['-vf',f'setpts=(PTS-STARTPTS)/{speed:.7f},fps=15,scale=282:270:flags=lanczos']
    compress=['-b:v',f'{video_rate}k','-passlogfile','two-pass']
    ffmpeg(small,h264,compress,['-an','-pass','1','-f','null','/dev/null'])
    ffmpeg(small,h264,compress,['-pass','2','-map','1:a:0','-af',trim+f',atempo={speed:.7f}','-ar','32000','-c:a','aac','-b:a','24k','expedition-rockpool.mp4'])
    report['processing']={'regular':duration,'roomSeconds':round(length,3),'roomPlaybackSpeed':round(speed,3),
                          'roomBytes':(folder/'expedition-rockpool.mp4').stat().st_size,'capturedFrames':len(times),'environmentSound':True}
    (folder/'delivery.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('room');parser.add_argument('out',type=Path)
    parser.add_argument('--webkit');parser.add_argument('--encode-existing',action='store_true')
    opt=parser.parse_args()
    if urlsplit(opt.room).hostname not in ('localhost','127.0.0.1','::1'):parser.error('Use the local packaged preview')
    if not opt.encode_existing:record(opt.room,opt.out,opt.webkit)
    encode(opt.out)
