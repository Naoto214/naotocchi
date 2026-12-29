"""Pack original, unscaled sleeping portraits for the offline coastal rehearsal."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops

repo = Path(__file__).resolve().parents[3]
output = repo / "art/coast/rest-portraits"
output.mkdir(exist_ok=True)
resolve = """
const fs=require('node:fs'), expressions=require('./pet-expression.js');
const lines=fs.readdirSync('assets/characters/expressions');
const records=lines.map(line=>[line,Array.from({length:8},(_,i)=>{
  const base='assets/characters/'+line+'/0'+(i+1)+'.png';
  const asset=expressions.assetFor(base,'sleeping');
  if(asset===base)throw Error('missing sleeping portrait '+base);
  return asset;
})]);
console.log(JSON.stringify(Object.fromEntries(records)));
"""
paths = json.loads(subprocess.check_output(["node", "-e", resolve], cwd=repo, text=True))
padding = {}
for species, stages in paths.items():
    sheet = Image.new("RGBA", (528, 264))
    padding[species] = []
    for i, file in enumerate(stages):
        with Image.open(repo / file) as src:
            sprite = src.convert("RGBA")
        if sprite.size != (128, 128):
            raise ValueError(f"Review the coastal atlas cell size for {file}")
        bounds = sprite.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox()
        padding[species].append(128 - bounds[3])
        sheet.paste(sprite, (132 * (i % 4) + 2, 132 * (i // 4) + 2))
    asset = output / f"{species}.webp"
    sheet.save(asset, lossless=True, method=6)
    with Image.open(asset) as packed:
        restored = packed.convert("RGBA")
    alpha = sheet.getchannel("A")
    keep = alpha.point(lambda a: 255 if a else 0)
    if ImageChops.difference(alpha, restored.getchannel("A")).getbbox():
        raise ValueError(f"Transparency changed in {asset}")
    for channel in ("R", "G", "B"):
        delta = ImageChops.difference(sheet.getchannel(channel), restored.getchannel(channel))
        if ImageChops.multiply(delta, keep).getbbox():
            raise ValueError(f"Visible pixel changed in {asset}")
lines = ["// Generated from the same approved sleeping PNGs as the home screen.",
         "// Values count transparent pixels beneath the visible feet or body.",
         "export const clearBelow={"]
for species, values in sorted(padding.items()):
    lines.append("  " + species + ":" + json.dumps(values, separators=(",", ":")) + ",")
lines.append("};")
(output.parent / "rest-portrait-layout.mjs").write_text("\n".join(lines) + "\n")
