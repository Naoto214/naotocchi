"""Package historical frames for the private camera gallery, separately from the game."""
import json
import shutil
import sys
from pathlib import Path
from PIL import Image
src,dest=map(Path,sys.argv[1:])
dest.mkdir(exist_ok=True,parents=True)
rows={}
for path in sorted(src.glob('*.json')):
    record=json.loads(path.read_text())
    stem=path.stem
    region='forest' if stem.startswith('393x') else stem.split('-')[0]
    parts=stem.removeprefix(region+'-').split('-',2)
    profile='-'.join(parts[:2]);edition=parts[2]
    for suffix in ('','-bg'):
        with Image.open(src/(stem+suffix+'.png')) as im:
            im.save(dest/(stem+suffix+'.webp'),method=4,quality=88)
    cases=rows.setdefault(region,{}).setdefault(profile,{})
    cases[edition]={'stem':stem,**{key:record[key] for key in ('ref','artPath','artBlob','paint','count','zoom','presentation')}}
for region,profiles in rows.items():
    for profile,cases in profiles.items():
        assert {'before','current'}<=cases.keys() and len({r['artBlob'] for r in cases.values()})==1
        if region=='forest': assert cases['before']['paint']['4']==cases['wide']['paint']['4']
(dest/'history.json').write_text(json.dumps(rows,ensure_ascii=False))
shutil.copyfile(Path(__file__).with_name('history.html'),dest/'index.html')
