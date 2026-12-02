"""Build the owner-only comparison inside a checkout of the existing trial Site."""
import argparse
import hashlib
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
BASE = '70f4e79ddc13d3c5d338dd5978ce5af01be2045a'
parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path, help='Source checkout of the v13 comparison Site')
args = parser.parse_args()
SITE = args.site.resolve()
dist = SITE / 'dist'


def original(path):
    return subprocess.check_output(['git', '-C', str(SITE), 'show', BASE + ':dist/' + path]).decode()


def put(src, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)


for src in HERE.glob('trial-*'):
    if src.is_file():
        put(src, dist / ('index.html' if src.name == 'trial-index.html' else src.name))

# All versions use their original game bootstrap and a common in-memory save fixture.
source = dist / 'candidate'
target = dist / 'polished'
shutil.copytree(source, target, dirs_exist_ok=True)
for edition in ['baseline-game', 'claude-game', 'candidate', 'polished']:
    template = 'candidate' if edition == 'polished' else edition
    html = original(template + '/index.html').replace(template + '/', edition + '/')
    html = html.replace('<script src="env/final-fixture.js">', '<script src="trial-conditions.js"></script><script src="env/final-fixture.js">')
    html = html.replace('<script src="env/final-panel.js">', '<script type="module" src="trial-panel.mjs">')
    if edition == 'polished':
        loader = GAME / 'home-production-diorama.js'
        revision = hashlib.sha256(loader.read_bytes()).hexdigest()[:12]
        html = html.replace('home-production-diorama.js?v=9f1c12456cb4', 'home-production-diorama.js?v=' + revision)
        put(loader, target / loader.name)
    (dist / edition / 'index.html').write_text(html)

# Inject only the two comparison controls in the older renderer. With no controls its
# seed generation and drawing path remain exactly the ones in the archived v13 source.
old = original('candidate/home-production-world.mjs')
entropy = '(win.crypto ?? globalThis.crypto).getRandomValues(new Uint32Array(1))[0]'
assert old.count(entropy) == 2 and old.count('    wildlife(ctx,') == 1
(source / 'home-production-world.mjs').write_text(
    old.replace(entropy, '(win.NaotocchiEnvironmentSeed ?? ' + entropy + ')')
       .replace('    wildlife(ctx,', '    if(win.NaotocchiWildlifeEnabled!==false) wildlife(ctx,')
)
put(GAME / 'home-production-world.mjs', target / 'home-production-world.mjs')
for path in (GAME / 'home-environment').rglob('*'):
    if path.is_file():
        put(path, target / path.relative_to(GAME))

# The isolated water comparison references the same code used by the home.
for media in ['wildlife.mp4', 'desert-wind.mp4', 'atmosphere-reference.webp']:
    put(HERE / media, dist / 'comparisons/home-environment-v14' / media)
put(HERE / 'water.html', dist / 'comparisons/home-environment-v14/water.html')
for name in ['painted-water-v14.mjs', 'painted-water.mjs', 'painted-features.mjs']:
    path = Path('home-environment/living') / name
    put(GAME / path, dist / path)
