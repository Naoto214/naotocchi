"""Extend the saved owner-only v14 Site checkout with the v15 edition."""
import argparse
import hashlib
import json
import sys
import re
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
V14_SITE = '3ab6e3decdcafcc3184054df7d00775ddc0e182d'
parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
site = parser.parse_args().site.resolve()
dist = site / 'dist'
subprocess.run(['sha256sum','--check','--quiet',str(HERE / 'original-png.sha256')],cwd=site,check=True)
manifest = json.loads((site / '.openai/hosting.json').read_text())
if manifest['project_id'] != 'appgprj_6b0cff622a648191b97b634d8398355f':
    raise RuntimeError('Unexpected trial Site')
for src in HERE.glob('trial-*'):
    if src.is_file():shutil.copyfile(src, dist / ('index.html' if src.name == 'trial-index.html' else src.name))
edition = dist / 'polished15'
shutil.copytree(dist / 'polished', edition, dirs_exist_ok=True)
for file in ['home-production-world.mjs','home-production-diorama.js']:
    shutil.copyfile(GAME / file, edition / file)
shutil.copytree(GAME / 'home-environment', edition / 'home-environment', dirs_exist_ok=True)
template = subprocess.check_output(['git','-C',str(site),'show',V14_SITE+':dist/polished/index.html'],text=True)
revision = hashlib.sha256((edition / 'home-production-diorama.js').read_bytes()).hexdigest()[:12]
html = re.sub(r'home-production-diorama\.js\?v=[0-9a-f]+','home-production-diorama.js?v='+revision,template.replace('polished/', 'polished15/'))
(edition / 'index.html').write_text(html)
shutil.copytree(HERE / 'camera', dist / 'camera', dirs_exist_ok=True)
shutil.copyfile(HERE / 'camera.html', dist / 'camera.html')

media = dist / 'comparisons/home-environment-v15'
media.mkdir(parents=True, exist_ok=True)
viewer = (HERE / 'wildlife.html').read_text()
marker = 'data-before="" data-after=""'
assert viewer.count(marker) == 1, 'wildlife viewer version paths missing'
(media / 'wildlife.html').write_text(viewer.replace(marker, 'data-before="polished/" data-after="polished15/"'))
for name in ['wildlife.mp4','regional-accents.mp4','sky-and-petals.mp4','wildlife-detail.webp']:
    shutil.copyfile(HERE / name, media / name)

# Full-screen screenshots remain in the private Site's Git repository. On the
# first build from the preceding version, reproduce them with the browser harness.
regions = 'home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake'.split()
editions = ['public', 'baseline-game', 'claude-game', 'candidate', 'polished', 'polished15']
cases = [f'{size}/{version}/{region}' for size in ['393x695','390x844'] for version in editions for region in regions]
paths = [dist / 'camera' / case / (moment+'.webp') for case in cases for moment in ['initial','zoom','restored']]
if any(not path.is_file() for path in paths):
    subprocess.run([sys.executable, str(HERE / 'capture-camera.py'), str(site)], check=True)
measurements = json.loads((dist / 'camera/measurements.json').read_text())
if set(measurements) != set(cases) or any(not path.is_file() for path in paths):
    raise RuntimeError('Incomplete camera comparison')
