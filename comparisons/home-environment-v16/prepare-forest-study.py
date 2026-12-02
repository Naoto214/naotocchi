"""Build the opt-in forest framing study beside the unmodified v16 private edition."""
import hashlib
import json
import re
import sys
from pathlib import Path

site=Path(sys.argv[1]).resolve()
identity=json.loads((site/'.openai/hosting.json').read_text())
if identity['project_id']!='appgprj_6b0cff622a648191b97b634d8398355f':
    raise ValueError('Expected the owner-private home trial')
edition=site/'dist/polished16'
world=(edition/'home-production-world.mjs').read_text()
crop='(fullBackdrop&&!contain&&portraitCrop)||backdropComposition(host,stage).cover'
assert world.count(crop)==1
# Keep navigation(), occlusion(), all resident projections, and hit testing identical.
study=world.replace(crop,'backdropComposition(host,stage).cover')
module='home-production-world-wide-study.mjs'
(edition/module).write_text(study)
loader=(edition/'home-production-diorama.js').read_text()
src=re.search(r"import\('\./(home-production-world\.mjs\?v=\w+)'\)",loader).group(1)
html=(edition/'index.html').read_text()
pattern=r'(<script type="importmap">)(.*?)(</script>)'
def add_world(match):
    mapping=json.loads(match[2])
    mapping['imports']['./polished16/'+src]='./polished16/'+module+'?v='+hashlib.sha256(study.encode()).hexdigest()[:12]
    return match[1]+json.dumps(mapping)+match[3]
html,changed=re.subn(pattern,add_world,html,count=1,flags=re.S)
assert changed==1
html=html.replace('<script src="trial-entry.js" data-edition="v16"></script>','',1)
# This label belongs only to the research edition, above its comparison menu.
html=html.replace('</body>','<div style="pointer-events:none;position:fixed;right:4px;top:18%;padding:2px 5px;font:13px system-ui;background:#fff9df;color:#352d20;border-radius:5px;z-index:2147483646">森・旧画角案</div></body>')
(edition/'forest-study.html').write_text(html)
