"""Walk from the seeded summer market to the island using the game's movement and boarding actions."""
import argparse
import json
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

WALK = """([x,z,gap]) => {
    const r=window.__meguruRun,s=r.sim;
    for(let step=0;step<600;step++){
        const dx=x-s.player.x,dz=z-s.player.z;
        if(Math.hypot(dx,dz)<gap)return {steps:step,same:r.world===window.walkOrigin};
        if(step%16===0)s.step(.02,{x:0,y:0},true);
        s.camera.yaw=Math.atan2(dx,dz);
        for(const e of s.step(.02,{x:0,y:-1},true))if(e.type==='gate')window.walkGates++;
    }
    throw Error('Walking route stopped short of destination');
}"""


def verify(page, url):
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("window.__meguruRun?.renderer?.stats3d?.()?.coastArt?.state==='ready'", timeout=120000)
    page.evaluate("""() => {
        const r=__meguruRun;
        r.setPlayer(900,5290);
        r.player.heading=r.sim.camera.yaw=-143*Math.PI/180;
        r.sim.camera.pitch=-.055;r.sim.setCameraMotion(false);r.sim.placeParty();
        window.walkOrigin=r.world;window.walkGates=0;
    }""")
    harbour = page.evaluate("""() => {const h=__meguruRun.world.harbour;return {
        market:h.artStudy.counterFront,dock:h.dock,rod:h.artStudy.fishing,gangway:h.landing};}""")
    segments = {}
    def walk(label, point, radius=18):
        result = page.evaluate(WALK, [point['x'], point['z'], radius])
        assert result['same'], 'World changed before boarding'
        segments[label] = result['steps']

    def press(label):
        page.get_by_role('button', name=label, exact=True).click(timeout=20000)

    walk('market', harbour['market'], 50)
    press('焼き魚を買う（浜券1枚）')
    walk('beach bend', {'x': 895, 'z': 5145})
    walk('quay approach', {'x': 855, 'z': 4880})
    walk('apron', {'x': harbour['dock']['land'], 'z': harbour['dock']['z']})
    walk('fishing pier', harbour['rod'], 34)
    press('釣り糸をたらす')
    press('魚を引き上げる')
    walk('gangway', harbour['gangway'])
    press('島行きのふねに のる')
    press('入港まで スキップ')
    press('桟橋へ おりる')
    page.wait_for_function("__meguruRun.world.regionId==='jungle' && __meguruRun.renderer.is3D")
    landed = page.evaluate("""() => {const r=__meguruRun;return {x:r.player.x,z:r.player.z,
        expected:r.world.harbour.landing,gates:window.walkGates};}""")
    assert landed['gates'] == 0
    assert abs(landed['x']-landed['expected']['x']) < 1 and abs(landed['z']-landed['expected']['z']) < 1
    return {'steps': segments, 'landed': [landed['x'], landed['z']], 'automaticGates': landed['gates']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', required=True, help='Seeded localhost market URL')
    parser.add_argument('--webkit', help='Optional WebKit executable')
    args = parser.parse_args()
    address = urlsplit(args.url)
    if address.scheme != 'http' or address.hostname not in {'localhost','127.0.0.1'}:
        parser.error('A local HTTP game is required')
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=args.webkit)
        page = browser.new_page(**pw.devices['iPhone 13'])
        print(json.dumps(verify(page, args.url)))
        browser.close()
