"""Capture a continuous pad walk through the beach house, including its original shore sound."""
import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import sync_playwright

from record_rockpool import AUDIO_TAP, START, save_take
from rock_submission import open_game
from rockpool_weather import place


def capture(room, folder, webkit):
    folder.mkdir(parents=True,exist_ok=True)
    report={'stops':[],'errors':[]}
    with sync_playwright() as pw:
        browser=pw.webkit.launch(executable_path=webkit)
        page=browser.new_page(**dict(pw.devices['iPhone 13'],device_scale_factor=1,service_workers='block'))
        page.set_default_timeout(150000)
        page.on('pageerror',lambda err:report['errors'].append(str(err)))
        page.add_init_script(AUDIO_TAP)
        page.goto(room,wait_until='domcontentloaded')
        href=page.get_by_role('link',name='魚市場から歩く',exact=True).first.get_attribute('href')
        open_game(page,urljoin(room,href))
        for name,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
            page.get_by_label(name,exact=True).select_option(value,force=True)
        place(page,584,3885,0,.03)
        page.keyboard.press('Shift')
        assert page.evaluate("JSON.parse(localStorage.getItem('naotocchi-save-v1')).lifetime.soundBgm===false")
        page.wait_for_function("window.coastListen?.context.state==='running'")
        pad=page.locator('.mg-pad-vector')
        pad.scroll_into_view_if_needed()
        bounds=pad.bounding_box()
        x,y=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
        def stop(name):
            report['stops'].append({'name':name,**page.evaluate("""()=>({x:__meguruRun.player.x,z:__meguruRun.player.z,
              timeMs:performance.now()-roll.start,frames:roll.frames.length})""")})
        page.evaluate(START);page.wait_for_function('roll.frames.length>=3');stop('戸口の外')
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y-34,steps=4)
        try:page.wait_for_function('__meguruRun.player.z>4190',timeout=65000)
        finally:page.mouse.up()
        stop('浜辺の家')
        view=page.locator('.mgr-wrap');view.scroll_into_view_if_needed()
        rect=view.bounding_box();cx,cy=rect['x']+rect['width']*.52,rect['y']+rect['height']*.5
        page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+80,cy-41,steps=12);page.mouse.up()
        page.wait_for_timeout(1400);stop('本棚と梁')
        save_take(page,folder,report)
        browser.close()
    assert not report['errors'] and report['sessionPeak']>0.0005 and report['count']>8,report['errors']
    times=report['ts']; factor=1
    duration=times[-1]-times[0]
    if duration>21:factor=2
    lines=[]
    for idx,t in enumerate(times):
        lines.append(f"file '{idx:04}.jpg'")
        if idx+1<len(times):lines.append(f'duration {(times[idx+1]-t)/factor:.6f}')
    (folder/'list.txt').write_text('\n'.join(lines)+'\n')
    subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i','list.txt','-i','audio.wav','-map','0:v','-map','1:a','-vf','fps=18,pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','fast','-crf','26','-pix_fmt','yuv420p','-af',f'atrim=start={times[0]}:end={times[-1]},asetpts=PTS-STARTPTS,atempo={factor}','-c:a','aac','-b:a','36k','-movflags','+faststart','-shortest','expedition-beach-house.mp4'],check=True,cwd=folder)
    report.pop('ts')
    report.update(playback=factor,bytes=(folder/'expedition-beach-house.mp4').stat().st_size)
    (folder/'house-film.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(report['count'],'frames, speed',factor,'size',report['bytes'])
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('room');cli.add_argument('folder',type=Path);cli.add_argument('--webkit',required=True)
    args=cli.parse_args()
    if urlsplit(args.room).hostname not in {'127.0.0.1','localhost','::1'}:cli.error('Local private build required')
    capture(args.room,args.folder,args.webkit)
