"""Exercise the rockpool shelter through the private walk's real weather controls."""
import argparse
import json
from io import BytesIO
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

from rock_submission import open_game


def sample(page):
    return page.evaluate('''()=>{
      const {scene,built}=qaDraws,r=__meguruRun,crab=scene.getObjectByName('life:shore-crab');
      const cook=scene.getObjectByName('market:quay-cook');
      return {player:[r.player.x,r.player.z],crabPosition:crab.position.toArray(),crabVisible:crab.visible,
        nearest:built.coast.near(r.player)?.life,wind:built.air.wind,weather:r.renderer.soundscape().env.weather,
        notes:r.renderer.fieldNotes().map(x=>[x.name,x.count]),halfMorphs:crab.geometry.morphAttributes.position.every(a=>a.isFloat16BufferAttribute),
        cookYaw:cook.rotation.y,cookAction:cook.userData.activity,frames:r.renderer.frames3d()};
    }''')


def place(page, x, z, yaw, pitch):
    page.evaluate('''([x,z,a,p])=>{const r=__meguruRun;r.setPlayer(x,z);r.sim.setCameraMotion(false);
      r.sim.camera.yaw=a*Math.PI/180;r.sim.camera.pitch=p;r.player.heading=r.sim.camera.yaw;r.sim.placeParty();}''', [x,z,yaw,pitch])


def review(base, out, executable):
    out.mkdir(parents=True, exist_ok=True)
    report = {'environment':'Playwright Linux WebKit, iPhone 13 viewport, software WebGL, DPR 1',
              'method':'Set the two camera positions through the QA control. All weather and interactions use the player controls.',
              'states':{},'errors':[]}
    with sync_playwright() as pw:
        browser = pw.webkit.launch(**({'executable_path':executable} if executable else {}))
        page = browser.new_page(**dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block'))
        page.set_default_timeout(120000)
        page.on('pageerror', lambda e:report['errors'].append(str(e)))
        page.on('console', lambda m: report['errors'].append(m.text[:180]) if m.type=='error' and 'shader' in m.text.lower() else None)
        page.goto(base, wait_until='domcontentloaded')
        link = page.get_by_role('link', name='魚市場から歩く', exact=True).first.get_attribute('href')
        open_game(page, urljoin(base,link))
        def weather(key, val):
            page.get_by_label(key,exact=True).select_option(val,force=True)
        def shot(key):
            report['states'][key] = sample(page)
            im = Image.open(BytesIO(page.locator('.mgr-wrap').screenshot())).convert('RGB')
            im.save(out/(key+'.webp'), quality=84)
            (out/'rockpool-weather.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
            print(key,report['states'][key],flush=True)
        def action(name, text):
            page.get_by_role('button',name=name,exact=True).tap()
            page.locator('#mgrBanner').filter(has_text=text).wait_for(state='visible')
        def watch(phase):
            page.wait_for_function("s=>qaDraws.built.coast.near(__meguruRun.player)?.life===s",arg=phase)
        weather('季節','summer');weather('時刻','evening');weather('天候','sunny');weather('風','0.6')
        place(page,1026,4843,2,.10);watch('cook');action('浜の料理人と話す','小さなはさみ');
        page.wait_for_function("Math.abs(qaDraws.scene.getObjectByName('market:quay-cook').rotation.y)>1.75")
        shot('cook-at-hatch')
        place(page,815,4592,-44,.21);watch('crab');shot('feeding')
        assert not report['states']['feeding']['notes'] and report['states']['feeding']['halfMorphs']
        weather('天候','rain');weather('風','1.45');
        # The windward granite still shows in the rain. From the observing
        # point the animal is hidden; move up to the opening to inspect it.
        page.wait_for_function("!qaDraws.scene.getObjectByName('life:shore-crab').visible")
        place(page,786,4583,-63,.20);watch('crevice');action('岩のすき間をのぞく','穏やかな日');shot('rain-shelter')
        assert not report['states']['rain-shelter']['notes'] and report['states']['rain-shelter']['wind']>1.38
        weather('天候','sunny');weather('風','0.6');place(page,815,4592,-44,.21);watch('crab');shot('returns')
        action('磯のカニを見つける','イソガニ');action('カニを観察する','イソガニ');shot('observation')
        assert report['states']['observation']['notes']==[['イソガニ',1]]
        place(page,1026,4843,2,.10);watch('cook');action('浜の料理人と話す','昔から食卓');shot('return-to-cook')
        assert not report['errors'];browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('room',help='Local expedition portal URL')
    parser.add_argument('out',type=Path)
    parser.add_argument('--webkit')
    args=parser.parse_args()
    if urlsplit(args.room).hostname not in ('localhost','127.0.0.1','::1'):
        parser.error('Use the local preview')
    review(args.room,args.out,args.webkit)
