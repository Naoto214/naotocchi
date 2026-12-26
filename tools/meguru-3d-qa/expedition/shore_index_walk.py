"""Replay two terrain index writers against the same WebKit game camera and check every drawn index."""
import argparse
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
MODULE = 'art/coast/visible-surface.mjs'
V37 = 'c4af19ad4f1346df887d2efbe7ba988317125451'

# A second copy of the real terrain runs only inside this QA page. Its buffers
# never enter WebGL. Both writers receive the same live camera and geometry.
WRAPPER = """
export function createSurfaceCuller(T, mesh, cellSize) {
  const referenceMesh = new T.Mesh(mesh.geometry.clone(), mesh.material);
  const previous = before(T, referenceMesh, cellSize);
  const current = after(T, mesh, cellSize);
  const record = {frames:0, checked:0, indices:0, oldBytes:0, newBytes:0, oldWrites:0, newWrites:0};
  (window.indexTrial ||= {})[mesh.name] = record;
  let checkedVersion = -1;
  return camera => {
    referenceMesh.matrixWorld.copy(mesh.matrixWorld);
    const oldIndex=referenceMesh.geometry.index, index=mesh.geometry.index;
    oldIndex.clearUpdateRanges();
    const oldVersion=oldIndex.version, version=index.version;
    previous(camera);
    current(camera);
    record.frames++;
    const count=mesh.geometry.drawRange.count;
    if(count!==referenceMesh.geometry.drawRange.count) throw Error('Different visible index count');
    if(oldIndex.version===checkedVersion) return;
    checkedVersion=oldIndex.version;
    record.checked++;
    record.indices+=count;
    for(let j=0;j<count;j++)if(index.array[j]!==oldIndex.array[j])throw Error('Visible index changed on '+mesh.name);
    const transfer = a => a.updateRanges.reduce((s,r)=>s+r.count*a.array.BYTES_PER_ELEMENT,0);
    if(oldVersion!==oldIndex.version){record.oldBytes+=transfer(oldIndex);record.oldWrites++;}
    if(version!==index.version){record.newBytes+=transfer(index);record.newWrites++;}
  };
}
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('output', type=Path)
    parser.add_argument('--webkit')
    args = parser.parse_args()
    old = subprocess.check_output(['git', 'show', V37 + ':' + MODULE], cwd=ROOT, text=True)
    new = (ROOT / MODULE).read_text()
    signature = 'export function createSurfaceCuller'
    assert old.count(signature) == new.count(signature) == 1
    source = old.replace(signature, 'function before') + new.replace(signature, 'function after') + WRAPPER
    report = {'platform':'Linux WebKit, iPhone 13 layout, DPR 1, software WebGL',
              'measurement':'Requested index bytes at a real game render. Initial GPU buffer creation and other vertex streams excluded.',
              'baseline':V37, 'poses':[], 'errors':[]}
    with sync_playwright() as pw:
        browser = pw.webkit.launch(**({'executable_path':args.webkit} if args.webkit else {}))
        ctx = browser.new_context(**dict(pw.devices['iPhone 13'], device_scale_factor=1, service_workers='block'))
        ctx.route('**/art/coast/visible-surface.mjs*', lambda route:route.fulfill(body=source, content_type='text/javascript'))
        page = ctx.new_page()
        page.on('pageerror', lambda exc:report['errors'].append(str(exc)[:200]))
        page.set_default_timeout(140000)
        page.goto(args.base.rstrip('/') + '/expedition/', wait_until='domcontentloaded')
        with page.expect_navigation(wait_until='domcontentloaded'):
            page.get_by_role('link', name='魚市場から歩く', exact=True).first.click()
        page.wait_for_function("window.indexTrial?.terrain?.frames>4 && __meguruRun.renderer.stats3d().coastArt?.state==='ready'")
        wrap = page.locator('.mgr-wrap')
        for step in range(12):
            wrap.scroll_into_view_if_needed()
            box = wrap.bounding_box()
            x, y = box['x']+box['width']*.24, box['y']+box['height']*.55
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x + (1 if step < 8 else -1)*69,y + (2 if step%2 else -2),steps=6)
            page.mouse.up()
            frame=page.evaluate('window.indexTrial.terrain.frames')
            page.wait_for_function('n=>window.indexTrial.terrain.frames>n+2',arg=frame)
            report['poses'].append(page.evaluate('()=>{const r=__meguruRun;return [r.player.x,r.player.z,r.sim.camera.yaw,r.sim.camera.pitch]}'))
        report['surfaces']=page.evaluate('window.indexTrial')
        browser.close()
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    terrain=report['surfaces']['terrain']
    assert not report['errors'] and terrain['checked']>4 and terrain['newBytes']<terrain['oldBytes'], report
    print(report['surfaces'],flush=True)


if __name__ == '__main__':
    main()
