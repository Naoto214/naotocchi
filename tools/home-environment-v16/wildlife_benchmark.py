"""Compare the wildlife renderer at measured game camera positions, in both engines.

Usage: python tools/home-environment-v16/wildlife_benchmark.py chromium output.json
Requires Playwright and its browser. Run on an idle machine and repeat on target hardware.
"""
import argparse
import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

root=pathlib.Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument("engine",choices=["chromium","webkit"])
parser.add_argument("out",type=pathlib.Path)
parser.add_argument("--chromium",default="/usr/bin/chromium")
parser.add_argument("--pixels",action="store_true",help="compare both renderers on the 208 paintings")
args=parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
with http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=root)) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=getattr(pw,args.engine).launch(**({"executable_path":args.chromium} if args.engine=="chromium" else {}))
    page=browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
    camera=json.loads((root/"comparisons/home-environment-v15/camera/measurements.json").read_text())
    script="wildlife_pixels.js" if args.pixels else "wildlife_benchmark.js"
    source=(root/"tools/home-environment-v16"/script).read_text()
    if args.pixels:
        page.set_viewport_size({"width":393,"height":695})
        result=page.evaluate(source,camera)
    else:
        result={"results":[]}
        for w,h in [(390,844),(393,695)]:
            page.set_viewport_size({"width":w,"height":h})
            data=page.evaluate(source,{"camera":camera,"w":w,"h":h})
            result["results"].extend(data["results"])
    args.out.write_text(json.dumps({"engine":args.engine,"version":browser.version,**result},indent=2)+"\n")
    print(args.out)
    browser.close()
    server.shutdown()
