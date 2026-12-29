"""Exercise the shore economy with trusted touchscreen events in the real mobile game.
One connected walk between pickups is pad-driven. Other stations use explicit approach
fixtures so a stalled action can be distinguished from long-route navigation failures.
"""
import argparse
import json
import math
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

KEY = 'meguru:private-coast:beach-life:v1'


def visit(browser, device, url, output):
    context = browser.new_context(**dict(device, device_scale_factor=1, service_workers='block'))
    page = context.new_page()
    session = context.new_cdp_session(page)
    page.set_default_timeout(100000)
    page.add_init_script("""window.coastTouches={count:0,pad:0,untrusted:0};
      document.addEventListener('pointerdown',e=>{
        if(!e.isTrusted)coastTouches.untrusted++;
        if(e.pointerType==='touch')coastTouches.count++;
        if(e.target.closest('.mg-pad-vector'))coastTouches.pad++;
      },true);""")
    errors, progress = [], []
    page.on('pageerror', lambda e:errors.append(str(e)))
    def save():
        (output/'beach-life-touch.json').write_text(json.dumps({'stations': progress,'errors': errors},ensure_ascii=False,indent=2)+'\n')
    def log(name):
        entry=page.evaluate("""key=>{const r=__meguruRun;return {x:Math.round(r.player.x),z:Math.round(r.player.z),
            ledger:JSON.parse(localStorage.getItem(key)),touch:coastTouches}}""",KEY)
        if entry['ledger']:
            entry['ledger'].pop('operations',None)
        progress.append(dict(name=name,**entry));save();print(name,entry['x'],entry['z'],flush=True)
    def ready():
        page.wait_for_function("window.__meguruRun?.renderer?.stats3d()?.coastArt?.state==='ready'",timeout=240000)
    def enter(x,z,yaw=0):
        page.evaluate('([x,z,y])=>{const r=__meguruRun;r.setPlayer(x,z);r.player.heading=r.sim.camera.yaw=y;r.sim.setCameraMotion(false);r.sim.placeParty();}',[x,z,yaw])
    def tap(label):
        button=page.get_by_role('button',name=label,exact=True);button.wait_for(state='visible')
        if button.is_disabled():
            page.wait_for_function('(name)=>[...document.querySelectorAll("button")].some(b=>b.textContent===name&&!b.disabled)',arg=label)
        button.tap(force=True)
    def talk(label):
        page.wait_for_function('(s)=>{const b=document.querySelector("#mgrTalk");return b?.textContent===s&&!b.classList.contains("hidden")}',arg=label)
        page.locator('#mgrTalk').tap(force=True)
    def receipt():
        page.locator('.beach-sheet .beach-receipt').wait_for(state='visible')
        message=page.locator('.beach-sheet .beach-receipt').inner_text()
        tap('散歩にもどる')
        return message
    def state():return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    def shot(name):
        page.screenshot(path=str(output/(name+'.jpg')),type='jpeg',quality=85,scale='css',timeout=100000)
    def move_with_pad(goal_x,goal_z,distance):
        current=page.evaluate('()=>[__meguruRun.player.x,__meguruRun.player.z]')
        heading=math.atan2(goal_x-current[0],goal_z-current[1])
        page.evaluate('y=>{__meguruRun.player.heading=__meguruRun.sim.camera.yaw=y}',heading)
        pad=page.locator('.mg-pad-vector');pad.scroll_into_view_if_needed();box=pad.bounding_box()
        x,y=box['x']+box['width']*.5,box['y']+box['height']*.45
        def event(kind,offset):
            points=[] if kind=='touchEnd' else [dict(x=x,y=y+offset,id=1,radiusX=3,radiusY=3,force=.8)]
            session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
        event('touchStart',0);event('touchMove',-27)
        try:page.wait_for_function('([x,z,d])=>Math.hypot(__meguruRun.player.x-x,__meguruRun.player.z-z)<d',arg=[goal_x,goal_z,distance],timeout=45000)
        finally:event('touchEnd',0)

    try:
        page.goto(url,wait_until='domcontentloaded',timeout=180000);ready()
        for label,value in [('季節','summer'),('時刻','evening'),('天候','sunny')]:
            page.get_by_label(label,exact=True).select_option(value,force=True)
        coords=page.evaluate("""async()=>{const r=__meguruRun,w=r.world;
            const shell=w.harbour.artStudy;
            return {seller:{x:939,z:5082},counter:shell.counterFront,pier:shell.fishing,
             fish:w.harbour.facilities.find(f=>f.use==='fish'),hut:w.harbour.facilities.find(f=>f.spot==='hut')};}""")
        tap('もちもの・魚図鑑');assert '最初は2枚' in page.locator('.beach-sheet').inner_text();tap('閉じる');log('初めて開いたもちもの')
        enter(675,4478);move_with_pad(694,4520,28)
        talk('流れついた空きびんを拾う')
        page.wait_for_function('k=>JSON.parse(localStorage.getItem(k)).items.bottle===1',arg=KEY)
        log('パッドで漂着物に接近して拾う')
        move_with_pad(708,4560,26);talk('タカラガイを拾う')
        page.wait_for_function('k=>JSON.parse(localStorage.getItem(k)).items.takara===1',arg=KEY)
        log('同じ浜をそのまま歩いて貝を拾う')
        enter(**coords['seller']);talk('魚屋さんとはなす');tap('🧺 魚・貝・ごみを届ける')
        tap('🍾 流れついた空きびん × 1 → 浜券1枚');tap('はい、流れついた空きびんを1つ、浜券1枚に交換する')
        assert '＋1枚' in receipt() and state()['tickets']==3;log('魚屋に届けて浜券')
        talk('魚屋さんとはなす');tap('✊ じゃんけんで遊ぶ');tap('✊ グー');assert '魚屋さん' in receipt();log('住民とじゃんけん')
        before=state()['tickets'];enter(**coords['counter']);talk('魚を選ぶ');tap('アジを選ぶ');tap('やめて戻る')
        assert state()['tickets']==before
        tap('アジを選ぶ');tap('はい、アジを浜券1枚で買う');assert '1尾' in receipt()
        assert state()['items']['bought|aji']==1 and not state()['dex'];log('購入取り消しと買い直し')
        enter(**coords['pier'],yaw=math.pi);talk('釣り竿を借りる');tap('🎣 釣り竿を借りる（無料）');assert '借りた' in receipt()
        talk('釣りをする・竿を返す');tap('水面をねらう');tap('桟橋の影')
        talk('魚を引き上げる')
        page.wait_for_function('k=>JSON.parse(localStorage.getItem(k)).dex.aji?.count===1',arg=KEY);log('貸し竿で近場をねらって釣る')
        enter(330,4250);talk('焚き火で魚を焼く');tap('釣ったアジ × 1');tap('調理をやめる')
        assert state()['items']['caught|aji']==1
        tap('釣ったアジ × 1');tap('返して焼き上げる');assert 'できた' in receipt();log('焚き火で釣った魚を塩焼きに')
        tap('もちもの・魚図鑑');shot('beach-life-bag')
        tap('アジの塩焼きを食べる');tap('はい、アジの塩焼きを1食たべる')
        page.wait_for_function("!document.querySelector('dialog.beach-sheet[open]') && document.querySelector('#mgrBanner').textContent.includes('食べた')")
        tap('もちもの・魚図鑑');tap('📖 魚図鑑をひらく');assert '最大' in page.locator('.beach-sheet').inner_text()
        shot('beach-life-journal');tap('閉じる');log('食後も図鑑の初釣りと最大長を保持')
        hall=coords['fish'];shelf=hall['fixtures'][1];enter(shelf['x'],shelf['z']-shelf['depth']/2-45)
        talk('魚をさばく');tap('市場で買ったアジ × 1');tap('身を切り分ける');assert 'おさしみ' in receipt();log('魚市場の調理台で購入魚をおさしみに')
        hall=coords['hut'];shelf=hall['fixtures'][0];enter(shelf['x']-shelf['width']/2-45,shelf['z'])
        talk('食堂の献立をみる');page.get_by_role('button',name='持ち帰る',exact=True).first.tap(force=True)
        tap('はい、アジの塩焼きを浜券2枚で持ち帰る');assert '包んで' in receipt();log('海の家の料理を持ち帰る')
        saved=state()
        landing=page.evaluate('()=>__meguruRun.world.harbour.landing')
        enter(landing['x'],landing['z'])
        tap('島行きのふねに のる')
        tap('もちもの・魚図鑑');assert 'おさしみ' in page.locator('.beach-sheet').inner_text();tap('閉じる')
        skip=page.get_by_role('button',name='入港まで スキップ',exact=True)
        if skip.is_visible():skip.tap(force=True)
        tap('桟橋へ おりる')
        page.wait_for_function("__meguruRun.world.regionId==='jungle'")
        tap('もちもの・魚図鑑');assert 'タカラガイ' in page.locator('.beach-sheet').inner_text();tap('閉じる')
        assert state()==saved;log('航海中と島の桟橋で浜の在庫を確認')
        obs=page.evaluate('coastTouches')
        page.reload(wait_until='domcontentloaded');ready();tap('もちもの・魚図鑑');assert 'おさしみ' in page.locator('.beach-sheet').inner_text()
        assert state()==saved;log('再起動して在庫・浜券・魚図鑑を再確認')
        assert not errors and obs['count']>=30 and obs['pad']>=2 and obs['untrusted']==0
    except Exception as error:
        try:
            log('中断時のプレイヤー位置')
            progress[-1]['reason']=str(error)[:350]
            progress[-1]['ui']=page.locator('body').inner_text()[-1200:]
            shot('beach-life-interruption')
        finally:raise
    finally:save();context.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--url',required=True);ap.add_argument('--out',type=Path,required=True)
    opts=ap.parse_args()
    if urlsplit(opts.url).hostname not in ['localhost','127.0.0.1']:ap.error('A local game room is required.')
    opts.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        try:visit(browser,pw.devices['iPhone 13'],opts.url,opts.out)
        finally:browser.close()
