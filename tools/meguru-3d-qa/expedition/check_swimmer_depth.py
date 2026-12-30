"""Verify fish are visible through the opaque sea and occluded by a solid foreground object."""
import argparse
import json
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--base", required=True, help="Local/private expedition asset root including /expedition/")
parser.add_argument("--chromium", default="/usr/bin/chromium")
args = parser.parse_args()
base = args.base.rstrip("/") + "/"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium, args=[
        "--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"
    ])
    page = browser.new_page()
    page.goto(base + "art/coast/shoal-optics.mjs", wait_until="domcontentloaded")
    result = page.evaluate("""async base => {
        const T = await import(base + 'vendor/three-0.170.0/three.module.min.js');
        const {makeSwimmers} = await import(base + 'art/coast/shoal-optics.mjs');
        const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
        renderer.setSize(320, 210, false);
        const scene = new T.Scene(), gl = renderer.getContext();
        const water = new T.Mesh(new T.PlaneGeometry(2000, 2000), new T.MeshBasicMaterial({color: '#184455'}));
        water.rotation.x = -Math.PI / 2; water.position.y = 2.2; scene.add(water);
        const rock = new T.Mesh(new T.BoxGeometry(145, 105, 26), new T.MeshBasicMaterial({color: '#605746'}));
        rock.position.set(40, 28, 51); scene.add(rock);
        const camera = new T.PerspectiveCamera(42, 320 / 210, .5, 1700);
        const swimmers = makeSwimmers(T, resource => resource, 1), mesh = swimmers.mesh;
        scene.add(mesh); swimmers.forms.setXY(0, 1, 1); swimmers.forms.needsUpdate = true;
        const pose = new T.Object3D(); pose.scale.set(1.55, 1, 1.25); pose.position.set(0, -22, 0);
        pose.updateMatrix(); mesh.setMatrixAt(0, pose.matrix); mesh.instanceMatrix.needsUpdate = true;
        swimmers.light(4, {time: 'night', weather: 'cloudy'});
        function read(visible) {
            mesh.visible = visible; renderer.render(scene, camera);
            const pixels = new Uint8Array(320 * 210 * 4);
            gl.readPixels(0, 0, 320, 210, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
            return pixels;
        }
        const result = {};
        for (const [name, eyeY, blocked] of [['low', 47, false], ['above', 165, false], ['rock', 47, true]]) {
            rock.visible = blocked;
            camera.position.set(90, eyeY, 124); camera.lookAt(0, -11, 0); camera.updateMatrixWorld(true);
            const a = read(false), b = read(true);
            let count = 0;
            for (let i = 0; i < a.length; i += 4) {
                if (Math.max(Math.abs(a[i]-b[i]), Math.abs(a[i+1]-b[i+1]), Math.abs(a[i+2]-b[i+2])) >= 5) count++;
            }
            result[name] = count;
        }
        renderer.dispose();
        return result;
    }""", base)
    browser.close()

print(json.dumps(result))
assert result["low"] > 100 and result["above"] > 100 and result["rock"] == 0, result
