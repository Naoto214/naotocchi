// Pinch zoom is a view-only camera. This browser gate proves, per region,
// width and household size, that zooming leaves every layout/movement input
// byte-identical, that taps and drags land on the resident under the finger,
// and that 1.0x leaves no trace in the DOM.
// Chromium uses real multi-touch (CDP). WebKit has no multi-touch driver, so
// it receives the same two-pointer sequence as synthetic touch PointerEvents.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const REGIONS=['home','forest','river_lake','city','countryside','mountain','snow','sea','jungle','desert','deepsea','star_stop','memory_lake'];
const full=process.env.HOME_ZOOM_MATRIX==='full';
const pick=(name,all)=>process.env[name]?process.env[name].split(',').map(v=>all.find(a=>String(a)===v)).filter(v=>v!==undefined):all;
const WIDTHS=pick('HOME_ZOOM_WIDTHS',full?[320,375,390,430]:[320,390]),COUNTS=pick('HOME_ZOOM_COUNTS',full?[1,2,5,10,28]:[1,5,28]),ONLY=pick('HOME_ZOOM_REGIONS',REGIONS);
const engines=(process.env.HOME_LAYOUT_ENGINES||'chromium,webkit').split(',');
const output=path.resolve('test-results/home-pinch-zoom');fs.mkdirSync(output,{recursive:true});
let root=process.env.HOME_ZOOM_ROOT;
if(!root){root=fs.mkdtempSync(path.join(os.tmpdir(),'home-zoom-'));execFileSync('python3',['tools/pages/package.py','--out',root,'--report',path.join(output,'package.json')],{stdio:'inherit'});}
execFileSync(process.execPath,['tools/home-cast-size-qa.cjs',root],{stdio:'inherit'});
{// Read-only test hook: region/time selection and model inspection.
 const file=path.join(root,'qa-cast-script.js');let s=fs.readFileSync(file,'utf8');const mark='HomeCastSizeQA.set();\n})();';assert.ok(s.endsWith(mark));
 fs.writeFileSync(file,s.slice(0,-mark.length)+"HomeCastSizeQA.set();\nwindow.__zoomQA={scene(region,time,count){HomeCastSizeQA.set({count});state.regionId=region;state.lifetime.timeMode=time;homeCastLayoutKey='';render();homeDiorama.sync();window.dispatchEvent(new Event('resize'));},model:()=>homeDiorama.model,nav:()=>homeDiorama.inspectScene()?.navigation};\n})();");}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.m4a':'audio/mp4'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(path.resolve(root)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});

const inspect=()=>{const m=__zoomQA.model(),st=document.getElementById('castStage'),fr=st.closest('.screen-frame'),w=document.querySelector('.home-living-world');
 const css=e=>e?e.getAttribute('style')||'':'';
 return {zoom:NaotocchiHomeZoom.state().zoom,
  inputs:JSON.stringify({presentation:NaotocchiHomeViewport.residentPresentation(),stage:NaotocchiHomeViewport.presentationRect(st),scroll:[fr.scrollTop,fr.scrollLeft],bounds:m.snapshot().map(a=>[a.key,a.w,a.h,m.bounds(a)]),envelope:st.__homeResidentEnvelope||null,vars:['--home-center-scroll','--home-center-overflow','--home-v12-content-height'].map(k=>document.body.style.getPropertyValue(k))}),
  dom:JSON.stringify({stage:css(st),frame:css(fr),world:[...(w?.children||[])].map(css),label:css(st.querySelector('.diorama-selected-label')),flag:document.body.dataset.homeZoom||''}),
  clip:fr.style.getPropertyValue('overflow')+'/'+fr.style.getPropertyPriority('overflow')+'/'+fr.style.getPropertyValue('clip-path')+'/'+getComputedStyle(fr).overflow+'/'+getComputedStyle(fr).clipPath,
  trace:[st,...(w?.children||[])].map(e=>e.style.translate+e.style.scale+e.style.willChange).join('')+(Object.hasOwn(fr,'scrollTop')||Object.hasOwn(fr,'scrollLeft')?'scroll-shim':'')+(fr.firstElementChild?.style.translate||'')+(st.querySelector('.diorama-selected-label')?.style.translate||'')+(document.body.dataset.homeZoom||'')};};
const visible=()=>{const f=document.querySelector('.screen-frame').getBoundingClientRect();
 return __zoomQA.model().snapshot().map(a=>{const e=document.querySelector('[data-diorama-actor="'+a.key+'"]'),im=e?.querySelector('.character-asset')||e;if(!im)return null;const r=im.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.62;
  return x>f.left+16&&x<f.right-16&&y>f.top+16&&y<f.bottom-16?{key:a.key,x,y}:null;}).filter(Boolean);};

async function run(name,engine){
 const browser=await engine.launch({headless:true}),failures=[],rows=[];
 let current='start';
 try{for(const width of WIDTHS){
  const context=await browser.newContext({viewport:{width,height:width===320?568:width===375?667:width===390?844:932},deviceScaleFactor:2,hasTouch:true,isMobile:name!=='firefox'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error('pageerror',String(e).slice(0,300));});
  const boot=async()=>{await page.goto(`http://127.0.0.1:${server.address().port}/qa-cast.html?count=5`,{waitUntil:'load'});   await page.waitForFunction(()=>window.__zoomQA&&window.NaotocchiHomeZoom&&__zoomQA.nav(),null,{timeout:60000});};
  await boot();
  // HOME_ZOOM_SYNTHETIC=1 runs Chromium through the same synthetic pointers WebKit uses.
  const cdp=name==='chromium'&&process.env.HOME_ZOOM_SYNTHETIC!=='1'?await context.newCDPSession(page):null;
  // fingers: [[x,y],...] currently down; diffed against the previous set.
  let held=[];
  const fingers=async next=>{
   if(cdp){const type=next.length>held.length?'touchStart':next.length<held.length?'touchEnd':'touchMove';await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:next.map((p,i)=>({x:p[0],y:p[1],id:i,radiusX:8,radiusY:8,force:1}))});}
   else await page.evaluate(([prev,next])=>{const fire=(type,i,p)=>{const t=document.elementFromPoint(p[0],p[1])||document.body;t.dispatchEvent(new PointerEvent(type,{pointerId:100+i,pointerType:'touch',isPrimary:i===0,clientX:p[0],clientY:p[1],bubbles:true,cancelable:true,composed:true,button:type==='pointermove'?-1:0,buttons:type==='pointerup'?0:1}));};
     for(let i=0;i<Math.max(prev.length,next.length);i++){if(i>=prev.length)fire('pointerdown',i,next[i]);else if(i>=next.length)fire('pointerup',i,prev[i]);else if(prev[i][0]!==next[i][0]||prev[i][1]!==next[i][1])fire('pointermove',i,next[i]);}},[held,next]);
   held=next;await page.waitForTimeout(18);};
  const tap=async(x,y)=>{await fingers([[x,y]]);await page.waitForTimeout(30);await fingers([]);await page.waitForTimeout(90);};
  const pinch=async(cx,cy,from,to)=>{await fingers([[cx-from,cy]]);await fingers([[cx-from,cy],[cx+from,cy]]);for(let i=1;i<=8;i++){const d=from+(to-from)*i/8;await fingers([[cx-d,cy],[cx+d,cy]]);}await fingers([]);await page.waitForTimeout(120);};
  async function slowPinch(cx,cy){
   const baseline=await page.evaluate(()=>{
    // A resident fit can be queued at 1× just before the first move starts
    // magnifying the scene. Produce that ordering using a trusted touch event.
    window.__slowPinchFit=false;
    window.addEventListener('pointermove',function queueFit(event){
     if(!event.isTrusted||event.pointerType!=='touch'||NaotocchiHomeZoom.state().fingers!==2)return;
     window.removeEventListener('pointermove',queueFit,true);
     const stage=document.getElementById('castStage');
     stage.addEventListener('home-presentation',()=>{window.__slowPinchFit=true;},{once:true});
     stage.dispatchEvent(new CustomEvent('home-paint-envelope'));
    },true);
    return NaotocchiHomeViewport.residentPresentation().world.height;
   });
   const pair=d=>[[cx-d,cy],[cx+d,cy]];
   await fingers(pair(8));
   const samples=[];
   for(const radius of [16,32,55,92]){
    await fingers(pair(radius));
    // Mobile browser chrome can move the visual viewport while both fingers
    // are held. This also requests a real fit, now at the maximum spread.
    if(radius===92)await page.evaluate(()=>visualViewport.dispatchEvent(new Event('scroll')));
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    samples.push(await page.evaluate(()=>({zoom:NaotocchiHomeZoom.state().zoom,height:NaotocchiHomeViewport.residentPresentation().world.height})));
   }
   await fingers([]);
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   const {peak,fitRan}=await page.evaluate(()=>({peak:NaotocchiHomeZoom.state().zoom,fitRan:window.__slowPinchFit}));
   // The return is a physical 60ms tap, irrespective of driver delivery latency.
   const down=Date.now()/1000;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',timestamp:down,
    touchPoints:pair(8).map(([x,y],id)=>({id,x,y,radiusX:8,radiusY:8,force:1}))});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',timestamp:down+.06,touchPoints:[]});
   await page.waitForFunction(()=>NaotocchiHomeZoom.state().zoom===1,null,{timeout:5000}).catch(()=>{});
   const returned=await page.evaluate(inspect);
   return {baseline,samples,peak,fitRan,returned};
  }
  const relayout=()=>page.evaluate(()=>new Promise(r=>{document.getElementById('castStage').dispatchEvent(new CustomEvent('home-paint-envelope'));requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)));}));
  let shots=0;
  // The home may raise its own full-screen prompt (an invitation, a question).
  // Nothing behind it can be touched then, so that attempt is repeated.
  const prompt=()=>page.evaluate(()=>[...document.querySelectorAll('[role=dialog]:not(.hidden),.home-choice-popup:not(.hidden)')].some(e=>e.getClientRects().length)||!!document.querySelector('.is-asking'));
  for(const region of ONLY)for(const count of COUNTS)for(let attempt=1;attempt<=3;attempt++){
   const mine=[];let prompted=false;const seen=async()=>{if(await prompt())prompted=true;};
   const label=[name,width,region,count].join('/');current=label+' (attempt '+attempt+')';const fail=m=>{mine.push(label+': '+m);if(shots++<3)page.screenshot({path:path.join(output,label.replace(/\//g,'-')+'-'+shots+'.png')}).catch(()=>{});console.error(label+': '+m.slice(0,160));page.evaluate(()=>JSON.stringify({zoom:NaotocchiHomeZoom.state(),fixed:document.getElementById('device').dataset.homeFixed,asking:!!document.querySelector('.is-asking'),dialogs:[...document.querySelectorAll('[role=dialog]:not(.hidden),.home-choice-popup:not(.hidden)')].map(e=>e.id||e.className).slice(0,4)})).then(v=>console.error('  state',v)).catch(()=>{});};
   await page.evaluate(([r,c])=>{NaotocchiHomeZoom.reset(false);__zoomQA.scene(r,r==='city'?'night':'day',c);},[region,count]);
   await page.waitForFunction(c=>__zoomQA.nav()&&__zoomQA.model().snapshot().length===c&&document.querySelectorAll('[data-diorama-actor]').length>=c,count,{timeout:30000});
   await page.waitForTimeout(450);await relayout();
   // A finger must land on the resident window itself, not on a bubble over it.
   const frame=await page.evaluate(()=>{const f=document.querySelector('.screen-frame'),r=f.getBoundingClientRect(),blockers=new Set();
    const free=(x,y)=>{const hit=document.elementFromPoint(x,y);if(f.contains(hit))return true;
     const covering=hit?.closest('[role=dialog],.home-choice-popup,.is-asking')||hit;
     blockers.add(covering?.id?'#'+covering.id:covering?.tagName||'outside viewport');return false;};
    const cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null;
    for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.4,.6]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(free(x,y)&&free(x-22,y)&&free(x+22,y)&&free(x-30,y)&&free(x+30,y+10)){best={x,y};break;}if(best)break;}
    return best||{x:cx,y:cy,covered:[...blockers]};});
   if(frame.covered){
    console.warn(current+': resident window covered by '+frame.covered.join(', '));
    // Scene changes keep open invitations alive. Start the same condition from
    // a fresh document, including after the last attempt for the following case.
    held=[];await boot();
    if(attempt<3)continue;
    rows.push({width,region,count,skipped:'resident window covered by UI',blockers:frame.covered});break;
   }
   const clean=await page.evaluate(inspect);
   if(cdp&&width===WIDTHS[0]&&region==='home'&&count===COUNTS[0]){
    await seen();const slow=await slowPinch(frame.x,frame.y);await seen();
    const expected=[2,4,55/8,10];
    if(!slow.fitRan||slow.peak!==10||slow.samples.some((s,i)=>Math.abs(s.zoom-expected[i])>.04||s.height!==slow.baseline)){
     fail('slow native pinch lost its fitted geometry or zoom: '+JSON.stringify({fitRan:slow.fitRan,baseline:slow.baseline,samples:slow.samples,peak:slow.peak}));
    }
    if(slow.returned.zoom!==1||slow.returned.trace)fail('two-finger return after slow pinch did not restore the original view');
   }
   await seen();await pinch(frame.x,frame.y,22,70);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   let zoomed=await page.evaluate(inspect);
   if(!(zoomed.zoom>1.5))fail('pinch did not zoom: '+zoomed.zoom);
   else if(!/visible\/none$/.test(zoomed.clip))fail('resident window still clips while zoomed: '+zoomed.clip);
   // The home may re-fit itself as residents walk. Compare the layout it
   // computes under zoom with the one it computes at 1.0x in the next frames.
   let same=false,sameNav=false,lastDiff='',restless=0,compared=0;
   for(let attempt=0;attempt<5&&!(same&&sameNav);attempt++){
    // Control: two layout passes at 1.0x must agree, or the home is re-fitting on its own right now.
    const view=await page.evaluate(()=>NaotocchiHomeZoom.state());
    await page.evaluate(()=>NaotocchiHomeZoom.reset(false));await relayout();const first=await page.evaluate(inspect);await relayout();const second=await page.evaluate(inspect);
    if(first.inputs!==second.inputs){restless++;await page.waitForTimeout(700);continue;}
    await page.evaluate(([x,y,z])=>NaotocchiHomeZoom.zoomAt(x,y,z),[frame.x,frame.y,Math.max(2,view.zoom)]);
    await relayout();const under=await page.evaluate(inspect),nav=await page.evaluateHandle(()=>__zoomQA.nav());
    const keep=await page.evaluate(()=>NaotocchiHomeZoom.state());
    await page.evaluate(()=>NaotocchiHomeZoom.reset(false));await relayout();const plain=await page.evaluate(inspect);
    compared++;same=under.inputs===plain.inputs;
    if(!same){const u=JSON.parse(under.inputs),q=JSON.parse(plain.inputs);lastDiff=Object.keys(u).filter(k=>JSON.stringify(u[k])!==JSON.stringify(q[k])).map(k=>k+' zoomed='+JSON.stringify(u[k]).slice(0,160)+' 1.0x='+JSON.stringify(q[k]).slice(0,160)).join(' | ');}sameNav=await page.evaluate(n=>n===__zoomQA.nav(),nav);await nav.dispose();
    await page.evaluate(v=>NaotocchiHomeZoom.set(v.zoom,v.x,v.y),keep);await page.waitForTimeout(60);
   }
   if(!compared){rows.push({width,region,count,skipped:'home layout kept re-fitting at 1.0x ('+restless+' checks)'});console.error(label+': home layout differs between two 1.0x passes; zoom comparison not possible');await page.evaluate(()=>NaotocchiHomeZoom.reset(false));break;}
   if(!same)fail('layout/movement inputs differ between zoomed and 1.0x ('+restless+' restless checks): '+lastDiff);
   if(!sameNav)fail('navigation was rebuilt by zoom');
   await page.evaluate(([x,y])=>{if(!(NaotocchiHomeZoom.state().zoom>1))NaotocchiHomeZoom.zoomAt(x,y,2);},[frame.x,frame.y]);await page.waitForTimeout(60);
   // Every zoomed tap must choose exactly what the same world point chooses at
   // 1.0x (the existing front-most rule). The selected resident is drawn in
   // front, so both taps start from the same selection.
   let taps=0,hits=0;const probes=[];
   const anchor=await page.evaluate(()=>__zoomQA.model().snapshot()[0].key);
   // Resolves false while the home itself is busy (a reaction or prompt), when taps are not accepted at any zoom.
   const settle=()=>page.evaluate(k=>new Promise(r=>{__zoomQA.model().select(k);requestAnimationFrame(()=>requestAnimationFrame(()=>r(__zoomQA.model().selected()===k)));}),anchor);
   for(const a of (await page.evaluate(visible)).slice(0,6)){if(!await settle())continue;const at=await page.evaluate(k=>{const z=NaotocchiHomeZoom.state(),f=document.querySelector('.screen-frame').getBoundingClientRect(),e=document.querySelector('[data-diorama-actor="'+k+'"]'),im=e?.querySelector('.character-asset')||e,r=im.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.62;return x>f.left+16&&x<f.right-16&&y>f.top+16&&y<f.bottom-16?{x,y,wx:(x-z.x)/z.zoom,wy:(y-z.y)/z.zoom}:null;},a.key);if(!at)continue;
    await tap(at.x,at.y);probes.push({...at,key:a.key,...await page.evaluate(()=>({got:__zoomQA.model().selected(),still:!__zoomQA.model().snapshot().some(b=>b.target)}))});}
   const view=await page.evaluate(()=>NaotocchiHomeZoom.state());
   await page.evaluate(()=>NaotocchiHomeZoom.reset(false));
   for(const q of probes){if(!await settle())continue;await tap(q.wx,q.wy);const want=await page.evaluate(()=>({key:__zoomQA.model().selected(),still:!__zoomQA.model().snapshot().some(b=>b.target)}));if(!q.still||!want.still)continue;taps++;if(q.got===want.key)hits++;else fail('zoomed tap on '+q.key+' selected '+q.got+', same point at 1.0x selects '+want.key);}
   await page.evaluate(v=>NaotocchiHomeZoom.set(v.zoom,v.x,v.y),view);await page.waitForTimeout(60);
   // A second finger on a held resident must never start a manual move.
   await seen();
   const manualMoves=()=>page.evaluate(()=>__zoomQA.model().snapshot().filter(a=>a.target&&a.source!=='ambient').map(a=>a.key+':'+a.source+':'+a.target.x.toFixed(2)+','+a.target.y.toFixed(2)));
   const held1=(await page.evaluate(visible))[0];
   if(held1){const earlier=new Set(await manualMoves());
    await fingers([[held1.x,held1.y]]);await fingers([[held1.x,held1.y],[held1.x+50,held1.y+30]]);for(let i=1;i<=5;i++)await fingers([[held1.x-i*5,held1.y],[held1.x+50+i*5,held1.y+30]]);await fingers([]);await page.waitForTimeout(80);
    const started=(await manualMoves()).filter(m=>!earlier.has(m));if(started.length)fail('two-finger gesture moved '+started);}
   await seen();
   // Two-finger tap returns to 1.0x and leaves no trace in the DOM.
   if(!((await page.evaluate(()=>NaotocchiHomeZoom.state().zoom))>1))await page.evaluate(([x,y])=>NaotocchiHomeZoom.zoomAt(x,y,2),[frame.x,frame.y]);
   // A tap is short. With synthetic pointers each step is a separate round trip
   // to the page, so the whole tap is issued inside the page in one go.
   if(cdp){await fingers([[frame.x-30,frame.y],[frame.x+30,frame.y+10]]);await page.waitForTimeout(40);await fingers([]);}
   else await page.evaluate(([a,b])=>new Promise(done=>{const fire=(type,i,p)=>(document.elementFromPoint(p[0],p[1])||document.body).dispatchEvent(new PointerEvent(type,{pointerId:100+i,pointerType:'touch',isPrimary:i===0,clientX:p[0],clientY:p[1],bubbles:true,cancelable:true,composed:true,button:0,buttons:type==='pointerup'?0:1}));
     fire('pointerdown',0,a);fire('pointerdown',1,b);setTimeout(()=>{fire('pointerup',1,b);fire('pointerup',0,a);done();},40);}),[[frame.x-30,frame.y],[frame.x+30,frame.y+10]]);
   // The return is animated on animation frames; a loaded headless browser can
   // go several hundred ms without one. Wait for the end state, not a fixed time.
   await page.waitForFunction(()=>NaotocchiHomeZoom.state().zoom===1,null,{timeout:5000}).catch(()=>{});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const after=await page.evaluate(inspect);
   if(after.zoom!==1)fail('two-finger tap left zoom '+after.zoom);
   if(after.trace)fail('1.0x DOM keeps zoom styles: '+after.trace.slice(0,200));
   if(after.clip!==clean.clip)fail('resident window clipping not restored: '+after.clip+' (was '+clean.clip+')');
   if(clean.trace)fail('zoom styles before any zoom: '+clean.trace.slice(0,200));
   await seen();
   if(prompted){held=[];await boot();if(attempt<3)continue;rows.push({width,region,count,skipped:'home prompt'});break;}
   failures.push(...mine);rows.push({width,region,count,zoom:zoomed.zoom,taps,hits});break;
  }
  // The ceiling is reachable, holds the same layout inputs, and never shows past the backdrop edge.
  await page.evaluate(()=>{NaotocchiHomeZoom.reset(false);__zoomQA.scene('home','day',5);});await page.waitForTimeout(600);await relayout();
  {const at=await page.evaluate(()=>{const r=document.querySelector('.screen-frame').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];});
   const plain=await page.evaluate(inspect);
   await page.evaluate(([x,y])=>NaotocchiHomeZoom.zoomAt(x,y,99),at);await relayout();
   const top=await page.evaluate(()=>({...NaotocchiHomeZoom.state(),w:innerWidth,h:innerHeight})),under=await page.evaluate(inspect);
   if(top.zoom!==top.max)failures.push(name+'/'+width+': ceiling not reached: '+top.zoom+' of '+top.max);
   if(top.x>0||top.y>0||top.x<top.w*(1-top.zoom)-1e-6||top.y<top.h*(1-top.zoom)-1e-6)failures.push(name+'/'+width+': view leaves the backdrop at the ceiling: '+JSON.stringify(top));
   await page.evaluate(()=>NaotocchiHomeZoom.reset(false));await relayout();const back=await page.evaluate(inspect);
   if(under.inputs!==back.inputs&&under.inputs!==plain.inputs)failures.push(name+'/'+width+': layout inputs differ at the ceiling');
   if(back.trace)failures.push(name+'/'+width+': zoom styles remain after the ceiling: '+back.trace.slice(0,160));}
  // Region change returns to the normal view.
  await page.evaluate(()=>{__zoomQA.scene('forest','day',5);});await page.waitForTimeout(500);
  await page.evaluate(()=>{const r=document.querySelector('.screen-frame').getBoundingClientRect();NaotocchiHomeZoom.zoomAt(r.left+r.width/2,r.top+r.height/2,1.8);});
  assert.ok((await page.evaluate(()=>NaotocchiHomeZoom.state().zoom))>1.7,'programmatic zoom');
  await page.evaluate(()=>{document.body.classList.remove('region-forest');document.body.classList.add('region-sea');});
  await page.waitForFunction(()=>NaotocchiHomeZoom.state().zoom===1,null,{timeout:3000}).catch(()=>failures.push(name+'/'+width+': region change kept zoom'));
  if(errors.length)failures.push(name+'/'+width+' page errors: '+errors.slice(0,3).join(' | '));
  await context.close();
 }}catch(error){
  // Keep what was checked and name the condition if the browser itself stops.
  failures.push(name+': stopped during '+current+': '+String(error&&error.message||error).split('\n')[0]);
 }finally{await browser.close().catch(()=>{});}
 fs.writeFileSync(path.join(output,name+'.json'),JSON.stringify({rows,failures},null,1));
 const done=rows.filter(r=>!r.skipped),skipped=rows.length-done.length;
 const taps=done.reduce((n,r)=>n+r.taps,0),hits=done.reduce((n,r)=>n+r.hits,0);
 if(skipped>Math.max(2,rows.length*.05))failures.push(name+': '+skipped+' conditions could not be checked: '+[...new Set(rows.filter(r=>r.skipped).map(r=>r.skipped.replace(/\(.*\)/,'').trim()))].join('; '));
 console.log(`${name}: ${done.length} conditions checked, ${skipped} skipped, zoomed taps ${hits}/${taps}, failures ${failures.length}`);
 for(const r of rows.filter(r=>r.skipped))console.log(`${name}/${r.width}/${r.region}/${r.count}: skipped: ${r.skipped}`);
 return failures;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const pw=require('playwright');let failures=[];
 try{for(const name of engines)failures=failures.concat(await run(name,pw[name]));}finally{server.close();}
 if(failures.length){console.error(failures.slice(0,40).join('\n'));process.exit(1);}
})();
