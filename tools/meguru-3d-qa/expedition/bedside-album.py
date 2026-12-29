"""Pair captured bedside frames with the matching care illustrations and approved stage names."""
import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
PAPER, TEXT, TEAL = "#f5f1e8", "#302e28", "#386052"
REGULAR = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else REGULAR, size, index=0)


def originals():
    script = """
      const fs = require('node:fs'), vm = require('node:vm');
      const browser = {window: {}};
      vm.runInNewContext(fs.readFileSync('character-world-master.v1.js','utf8'),browser);
      const roster = browser.window.NAOTOCCHI_CHARACTER_WORLD_MASTER_V1.playerSpecies;
      const {assetFor} = require('./pet-expression.js');
      const lines = Object.values(roster).filter(Array.isArray).flat().filter(x=>x.stages?.length===8);
      for (const line of lines) {
        line.art = line.stages.map((_,i)=>assetFor('assets/characters/'+line.id+'/0'+(i+1)+'.png','sleeping'));
      }
      process.stdout.write(JSON.stringify(lines));
    """
    result = subprocess.check_output(["node", "-e", script], cwd=ROOT, text=True)
    return json.loads(result)


def room_crop(path, record, width, height):
    # A crop of the actual framebuffer. Preserve aspect ratio and the entire projected rig.
    with Image.open(path) as photo:
        w, h = photo.size
        left, top, right, bottom = record["bodyBounds"]
        cx, cy = (left + right) * w / 2, (top + bottom) * h / 2
        draw_width = max(122, (right - left)*w + 22, ((bottom - top)*h + 18)*width/height)
        draw_height = draw_width * height / width
        x = max(0, min(w - draw_width, cx - draw_width / 2))
        y = max(0, min(h - draw_height, cy - draw_height / 2))
        return photo.crop((x, y, x+draw_width, y+draw_height)).resize((width, height), Image.Resampling.LANCZOS)


def add_original(sheet, path, x, y, size):
    with Image.open(ROOT / path) as artwork:
        artwork = artwork.convert("RGBA")
        artwork.thumbnail((size, size), Image.Resampling.NEAREST)
        sheet.paste(artwork, (x + (size-artwork.width)//2, y + (size-artwork.height)//2), artwork)


def species_sheet(line, rows, captured, output):
    sheet = Image.new("RGB", (692, 736), PAPER)
    draw = ImageDraw.Draw(sheet)
    draw.text((18, 8), line["label"] + "の寝姿", font=font(26, True), fill=TEXT)
    draw.text((18, 49), "それぞれの左が本編の原画、右が「網元の家」で眠る姿です。", font=font(16), fill=TEAL)
    for i, record in enumerate(rows):
        col, row = i % 2, i // 2
        x, y = 16 + col*337, 89 + row*159
        draw.text((x, y), str(i+1) + "　" + line["stages"][i], font=font(16, True), fill=TEXT)
        draw.rounded_rectangle((x, y+30, x+97, y+147), radius=4, fill="#e6e3d8")
        add_original(sheet, line["art"][i], x+2, y+42, 94)
        img = room_crop(captured/(line["id"]+"-"+str(i+1)+".webp"), record, 220, 118)
        sheet.paste(img, (x+102, y+30))
    sheet.save(output / (line["id"]+".webp"), quality=83, method=6)


def comparison_sheet(roster, before, after, path):
    examples = [("man",5), ("cat",1), ("butterfly",7), ("dandelion",6)]
    sheet = Image.new("RGB", (632, 580), PAPER)
    draw = ImageDraw.Draw(sheet)
    draw.text((16, 7), "網元の家でひと休み", font=font(25, True), fill=TEXT)
    for x, label in [(16,"本編の原画"), (152,"改良前"), (398,"第45版")]:
        draw.text((x, 50), label, font=font(16, True), fill=TEAL)
    lines = {line["id"]: line for line in roster}
    for i, (key, stage) in enumerate(examples):
        line = lines[key]
        y = 82+i*124
        draw.text((14, y), line["label"]+" "+str(stage), font=font(13), fill=TEXT)
        add_original(sheet, line["art"][stage-1], 18, y+19, 92)
        for n, source in enumerate([before, after]):
            data = json.loads((source/(key+".json")).read_text())[stage-1]
            image = room_crop(source/(key+"-"+str(stage)+".webp"), data, 230, 109)
            sheet.paste(image, (148+n*239,y))
    sheet.save(path, quality=86, method=6)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--captured", type=Path, required=True)
    cli.add_argument("--before", type=Path)
    cli.add_argument("--out", type=Path, required=True)
    args = cli.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    roster = originals()
    assert len(roster)==31
    results = []
    for line in roster:
        rows = json.loads((args.captured/(line["id"]+".json")).read_text())
        assert [r["stage"] for r in rows] == list(range(1,9))
        for i, r in enumerate(rows):
            assert r["species"]==line["id"] and r["exact"] and r["visibleMeshes"]>0
            assert r["expression"]=="sleeping" and all(em=="sleeping" for em in r["faceExpressions"])
            assert all(shape=="flat" for shape in r["eyes"]), (line["id"], i+1, r["eyes"])
            left, top, right, bottom = r["bodyBounds"]
            assert 0 <= left < right <= 1 and 0 <= top < bottom <= 1
            assert abs(r["underside"] - r["bedTop"]) < 0.01
            assert (ROOT / line["art"][i]).exists()
            r["reference"] = line["art"][i]
        species_sheet(line, rows, args.captured, args.out)
        results.extend(rows)
    (args.out/"frames.json").write_text(json.dumps(results, ensure_ascii=False, separators=(",",":"))+"\n")
    if args.before:
        comparison_sheet(roster, args.before, args.captured, args.out.parent/"sea-v45-bedside.webp")


if __name__ == "__main__":
    main()
