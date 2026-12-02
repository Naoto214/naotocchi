"""Render each regional accent on all its paintings and check bounds and quiet conditions."""
import argparse
import json
from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__)
args.add_argument("base_url")
args.add_argument("--browser", choices=["chromium","webkit"], default="chromium")
args.add_argument("--executable")
args = args.parse_args()
with sync_playwright() as playwright:
    browser = getattr(playwright,args.browser).launch(executable_path=args.executable)
    page = browser.new_page()
    page.goto(args.base_url.rstrip('/')+'/comparisons/home-environment-v14/water.html')
    result = page.evaluate("""async () => {
      const {paintRegionalAccent:paint,detailAnchors,regionStrength} = await import('/home-environment/v15/regional-accents.mjs');
      const {REGIONAL_DETAILS:tables} = await import('/home-environment/v15/regional-details.mjs');
      const {PAINTED_FEATURES:features} = await import('/home-environment/living/painted-features.mjs');
      const buf=Object.assign(document.createElement('canvas'),{width:320,height:480}).getContext('2d',{willReadFrequently:true});
      const mask=Object.assign(document.createElement('canvas'),{width:320,height:480}).getContext('2d',{willReadFrequently:true});
      const totals={}, failures=[];
      let scenes=0, throttled=0;
      for(const region of Object.keys(tables)) {
        let active=0;
        for(const [si,season] of ['spring','summer','autumn','winter'].entries()) for(const [ti,time] of ['morning','day','evening','night'].entries()) {
          const scene={region,season,time}, image=new Image();
          image.src='/assets/home-seasons/'+season+'/'+region+'-'+time+'.webp';await image.decode();
          const weather=['city','jungle'].includes(region)?'rain':'sunny',wind=region==='memory_lake' || region==='mountain'?.40:1.4;
          mask.clearRect(0,0,320,480);buf.clearRect(0,0,320,480);
          const anchors=detailAnchors(scene);
          const footprint=region==='mountain'||region==='memory_lake'?[32,10]:region==='desert'?[20,8]:[8,13];
          for(const [x,y] of anchors)mask.fillRect(x-footprint[0],y-footprint[1],2*footprint[0]+1,2*footprint[1]+1);
          if(['city','home','river_lake','sea','deepsea','memory_lake'].includes(region)){
            const path=features[region][4*si+ti][region==='city'||region==='home'?1:0];
            if(path){
              const outline=new Path2D(path);
              // Intersect the local anchor envelope with an antialias-tolerant surface mask.
              const matte=Object.assign(document.createElement('canvas'),{width:320,height:480}).getContext('2d');
              matte.fill(outline);matte.lineWidth=2;matte.stroke(outline);
              mask.save();mask.globalCompositeOperation='destination-in';mask.drawImage(matte.canvas,0,0);mask.restore();
            }
          }
          const allowed=mask.getImageData(0,0,320,480).data;
          for(let t=0;t<70;t+=4.91)paint(buf,image,scene,t,weather,wind,0,.83,document);
          const seen=buf.getImageData(0,0,320,480).data;
          let count=0, escaped=0;
          for(let i=3;i<seen.length;i+=4)if(seen[i]) {count++; if(!allowed[i]) escaped++;}
          const expected=anchors.length && regionStrength(scene,weather,wind)>.01;
          if(Boolean(expected)!==Boolean(count)||escaped) failures.push({region,time,season,count,escaped,expected});
          if(count)active++;
          buf.clearRect(0,0,320,480);
          paint(buf,image,scene,12,weather,wind,2,.83,document);
          if(buf.getImageData(0,0,320,480).data.some((v,i)=>i%4===3 && v))failures.push({level:2,scene});
          else throttled++;
          scenes++;
        }
        totals[region]=active;
      }
      return {scenes,activeByRegion:totals,throttled,failures};
    }""")
    print(json.dumps(result, indent=2))
    browser.close()
    raise SystemExit(bool(result['failures']))
