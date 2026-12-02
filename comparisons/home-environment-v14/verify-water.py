"""Check painted water masks, then compare panned views against a full-size reference."""
import argparse
import json
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base_url", help="URL serving the repository root")
parser.add_argument("--browser", choices=["chromium", "webkit"], default="chromium")
parser.add_argument("--executable", help="Use a system browser executable")
args = parser.parse_args()
with sync_playwright() as playwright:
    browser = getattr(playwright, args.browser).launch(executable_path=args.executable)
    page = browser.new_page(reduced_motion="reduce")
    page.goto(args.base_url.rstrip("/") + "/comparisons/home-environment-v14/water.html")
    result = page.evaluate("""async () => {
      const {paintSeasonalWaterLight:paint} = await import('/home-environment/living/painted-water-v14.mjs');
      const {PAINTED_FEATURES:features} = await import('/home-environment/living/painted-features.mjs');
      const context = (width,height) => Object.assign(document.createElement('canvas'),{width,height})
        .getContext('2d',{willReadFrequently:true});
      const surface=context(320,480), mask=context(320,480);
      const rect={left:0,top:0,width:320,height:480};
      const failures=[], seasons=['spring','summer','autumn','winter'], times=['morning','day','evening','night'];
      let scenes=0, zoomCrops=0;
      for(const region of ['sea','river_lake','memory_lake','deepsea','countryside','jungle','mountain','desert']) {
        for(const [si,season] of seasons.entries()) for(const [ti,time] of times.entries()) {
          const image=new Image();image.src='/assets/home-seasons/'+season+'/'+region+'-'+time+'.webp';await image.decode();
          const draw = target => paint(target,rect,image,12.34,{weather:'rain',season},1,0,document,.7,1,1.35);
          const feature=features[region][si*4+ti];
          mask.clearRect(0,0,320,480);
          // The outline includes one source pixel of filter support at antialiased edges.
          for(const path of feature.slice(0,2).filter(Boolean)) {
            const shape=new Path2D(path);mask.fill(shape);mask.lineWidth=2;mask.stroke(shape);
          }
          const allowed=mask.getImageData(0,0,320,480).data;
          surface.clearRect(0,0,320,480);draw(surface);
          const paintPixels=surface.getImageData(0,0,320,480).data;
          let leaked=0, visible=0;
          for(let i=3;i<paintPixels.length;i+=4) {
            if(paintPixels[i]) {visible++; if(!allowed[i]) leaked++;}
          }
          if(leaked || (!visible && feature[0])) failures.push({region,season,time,leaked,visible});
          scenes++;
          if(season==='summer' && time==='day') {
            const full=context(960,1440), pane=context(120,120);
            full.scale(3,3);draw(full);
            const coords=feature[0].match(/\\d+,\\d+/g).map(s=>s.split(',').map(Number));
            const ys=coords.map(p=>p[1]), mid=Math.floor((Math.min(...ys)+Math.max(...ys))*1.5)-60;
            for(const x of [192,360,576,360]) {
              const y=Math.max(0,Math.min(1320,mid));
              pane.setTransform(1,0,0,1,0,0);pane.clearRect(0,0,120,120);
              pane.setTransform(3,0,0,3,-x,-y);draw(pane);
              const small=pane.getImageData(2,2,116,116).data, big=full.getImageData(x+2,y+2,116,116).data;
              let bad=0;
              for(let i=0;i<small.length;i+=4){
                // Compare premultiplied channels, as displayed over the painting.
                const alpha=small[i+3]/255, ref=big[i+3]/255;
                if(Math.abs(alpha-ref)>.02 || [0,1,2].some(c=>Math.abs(alpha*small[i+c]-ref*big[i+c])>5)) bad++;
              }
              if(bad>116*116*.002) failures.push({region,x,y,divergentCropPixels:bad});
              zoomCrops++;
            }
          }
        }
      }
      return {scenes,zoomCrops,failures};
    }""")
    print(json.dumps(result, indent=2))
    browser.close()
    raise SystemExit(bool(result["failures"]))
