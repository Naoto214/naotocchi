"""Stage the v16 six-edition launcher in the existing owner-only trial Site checkout."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
BASE = '57acf812b313a46d210f0312ce1a2ab97904ea04'
EDITIONS = {'main':'baseline-game','claude':'claude-game','v13':'candidate','v14':'polished','v15':'polished15'}
parser = argparse.ArgumentParser()
parser.add_argument('site', type=Path)
parser.add_argument('--release', type=Path, help='Verified output of the v16 game release build')
args=parser.parse_args()
site=args.site.resolve()
release=args.release.resolve() if args.release else GAME
dist = site / 'dist'
identity = json.loads((site / '.openai/hosting.json').read_text())
if identity['project_id'] != 'appgprj_6b0cff622a648191b97b634d8398355f':
    raise RuntimeError('Expected the existing private trial Site')
subprocess.run(['sha256sum','--check','--quiet',str(GAME / 'comparisons/home-environment-v15/original-png.sha256')],cwd=site,check=True)
for asset in (release / 'assets/home-seasons').rglob('*.webp'):
    if asset.read_bytes() != (dist / asset.relative_to(release)).read_bytes():
        raise RuntimeError('Displayed seasonal artwork differs: '+asset.name)

def original(folder):
    return subprocess.check_output(['git','-C',str(site),'show',f'{BASE}:dist/{folder}/index.html'],text=True)

def with_frame_entry(source,key):
    return source.replace('<base href="../">',f'<base href="../"><script src="trial-entry.js" data-edition="{key}"></script><link rel="manifest" href="trial.webmanifest">',1)

for key,folder in EDITIONS.items():
    (dist/folder/'index.html').write_text(with_frame_entry(original(folder),key))
for name in ['trial-index.html','trial-play.html','trial-play.mjs','trial-entry.js','trial-viewport.mjs','trial-conditions.js','trial-settings.mjs','trial-panel.mjs','trial-gallery.mjs']:
    dest={'trial-index.html':'index.html','trial-play.html':'play.html'}.get(name,name)
    shutil.copyfile(HERE/name,dist/dest)
shutil.copyfile(HERE/'trial.webmanifest',dist/'trial.webmanifest')

# Keep every native module/version unchanged. Shared foliage atlas loading lives
# in the identical v15 module with the original relative asset URLs.
edition=dist / 'polished16'
edition.mkdir(exist_ok=True)
old=dist/'polished15'
for src in old.glob('*.mjs'):
    dest=edition/src.name
    if (release/src.name).is_file():
        shutil.copyfile(release/src.name,dest)
    elif dest.exists():
        # An earlier local staging pass may have included obsolete experiment modules.
        dest.unlink()
shutil.copytree(release/'home-environment',edition/'home-environment',dirs_exist_ok=True)
atlas = 'home-environment/living/foliage-seasonal.mjs'
if (old/atlas).read_bytes()!=(edition/atlas).read_bytes():
    raise RuntimeError('A changed atlas loader needs its own asset directory')
mapping={'imports':{'./polished16/'+atlas:'./polished15/'+atlas}}
page=(release/'index.html').read_text().replace('<head>', '<head><base href="../"><script type="importmap">'+json.dumps(mapping)+'</script>',1)
fixture=original('polished15')
fixture=fixture[fixture.index('<script id="env-seed"'):fixture.index('<script src="cast-bounds.js')].strip()

def candidate_script(match):
    before,url,after=match.groups()
    path=urlsplit(url).path
    game=release/path
    if not game.is_file():return match.group(0)
    payload=game.read_bytes()
    # Modules use relative import resolution. The loader that imports the
    # candidate world must also execute from the candidate directory.
    if path.endswith('.mjs') or path=='home-production-diorama.js':
        relative='polished16/'+path
    elif (dist/path).is_file() and payload==(dist/path).read_bytes():
        relative=path
    elif (old/path).is_file() and payload==(old/path).read_bytes():
        relative='polished15/'+path
    else:
        relative='polished16/'+path
    if relative.startswith('polished16/'):
        dest=dist/relative;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(game,dest)
    return before+relative+url[len(path):]+after
page=re.sub(r'(<script\b[^>]*?\bsrc=")([^"]+)(")',candidate_script,page)
page=page.replace('<script src="cast-bounds.js',fixture+'\n<script src="cast-bounds.js',1)
(edition/'index.html').write_text(with_frame_entry(page,'v16'))

subprocess.run([sys.executable,str(HERE/'prepare-forest-study.py'),str(site)],check=True)
