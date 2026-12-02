// Exercises production motion on the real Home DOM. Semantic event wiring is
// separately exercised through the real runtime in motion-v2-test.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {chromium,webkit}=require('playwright');
const {presentLegacyHomeCast}=require('./helpers/home-cast-fixture.cjs');
const {createPaintedActorProbe}=require('./helpers/painted-actor-probe.cjs');
// Observe the production paint through its cached canvases. The renderer can
// announce art-25d for the fallback before the selected original reaches the screen.
function observeMotionPresentation(){
 const sources=new WeakMap(),prototype=CanvasRenderingContext2D.prototype,draw=prototype.drawImage;
 let art=null;
 prototype.drawImage=function(image,...args){
  const result=draw.call(this,image,...args);
  const src=image instanceof HTMLImageElement?image.currentSrc:sources.get(image);
  if(src?.includes('/assets/home-seasons/')){
   sources.set(this.canvas,src);
   if(this.canvas.matches('.home-art-canvas')){art=new URL(src).pathname;prototype.drawImage=draw;}
  }
  return result;
 };
 const recentFits=[];
 document.addEventListener('home-presentation',()=>queueMicrotask(()=>{
  const stage=document.getElementById('castStage'),frame=stage.closest('.screen-frame');
  const fit=window.NaotocchiHomeViewport?.residentPresentation?.();
  recentFits.push({scroll:frame.scrollTop,published:fit?.scrollTop,range:frame.scrollHeight-frame.clientHeight,
   screenTop:document.getElementById('screen').getBoundingClientRect().top,stageTop:stage.getBoundingClientRect().top});
  if(recentFits.length>4)recentFits.shift();
 }),true);
 window.motionPresentation=()=>{
  const stage=document.getElementById('castStage'),frame=stage.closest('.screen-frame');
  const fit=window.NaotocchiHomeViewport?.residentPresentation?.();
  const owners=[...stage.querySelectorAll('[data-diorama-actor]')];
  return {art,scroll:frame.scrollTop,fit:fit&&{scroll:fit.scrollTop,x:fit.x,y:fit.y,scaleX:fit.scaleX,scaleY:fit.scaleY,bodyScale:fit.bodyScale},
   residents:owners.length,painted:owners.filter(e=>e.dataset.dioramaActivity&&e.style.translate&&e.style.scale).length,
   envelope:!!stage.__homeResidentEnvelope,range:frame.scrollHeight-frame.clientHeight,recentFits,
   screen:document.getElementById('screen').getBoundingClientRect().toJSON(),stage:stage.getBoundingClientRect().toJSON(),frame:frame.getBoundingClientRect().toJSON()};
 };
 window.waitForMotionPresentation=()=>new Promise((resolve,reject)=>{
  let previous=null,raf;
  const timeout=setTimeout(()=>{
   cancelAnimationFrame(raf);reject(Error('production camera did not settle: '+JSON.stringify(window.motionPresentation())));
  },10000);
  function sample(){
   const s=window.motionPresentation();
   // The published camera can precede WebKit's native scroll event. Require
   // the same applied fit on consecutive frames, independently of every ink bound.
   const ready=s.art&&s.envelope&&s.residents>0&&s.painted===s.residents&&Number.isFinite(s.fit?.scroll)&&s.scroll===s.fit.scroll;
   const key=ready?JSON.stringify([s.art,s.fit,s.residents]):null;
   if(key&&key===previous){clearTimeout(timeout);resolve();return;}
   previous=key;raf=requestAnimationFrame(sample);
  }
  raf=requestAnimationFrame(sample);
 });
}
// Replay a temporary WebKit scroll-range contraction after residents have been
// painted. The browser applies the real limit to the real pane in both cases.
function paintedHousehold(){
 const stage=document.getElementById('castStage');
 // The diorama paints each shadow at the model's full-precision foot coordinates.
 const feet=[...stage.querySelectorAll('.diorama-shadow')].map(e=>[e.style.left,e.style.top]).sort();
 const residents=[...stage.querySelectorAll('[data-diorama-actor]')].map(e=>[e.dataset.dioramaActor,e.style.left,e.style.top,e.style.translate]).sort();
 const hamster=window.createPaintedActorProbe()(stage.querySelector('[data-companion-id=hamster]'))[0];
 return {feet,residents,hamster};
}
async function checkPortraitRangeRecovery(page,holdMs,checkHousehold=false){
 const before=checkHousehold?await page.evaluate(paintedHousehold):null;
 const expected=await page.evaluate(async ({hold,render})=>{
  const stage=document.getElementById('castStage'),frame=stage.closest('.screen-frame'),screen=document.getElementById('screen');
  const read=()=>({native:frame.scrollTop,published:NaotocchiHomeViewport.residentPresentation()?.scrollTop,
   range:frame.scrollHeight-frame.clientHeight,stageY:stage.getBoundingClientRect().top});
  const start=read(),limit=Math.floor(start.native/2);
  let clamp,blocked,afterDispatch;
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('portrait resize did not dispatch a presentation')),5000);
   stage.addEventListener('home-presentation',()=>{
    clearTimeout(timeout);
    clamp=document.createElement('div');
    clamp.style.cssText='display:block;flex:none;overflow:clip;height:'+(frame.clientHeight+limit)+'px';
    screen.before(clamp);clamp.append(screen);blocked=read();
    if(!hold)clamp.replaceWith(screen);
    queueMicrotask(()=>{afterDispatch=read();resolve();});
   },{once:true});
   window.dispatchEvent(new Event('resize'));
  });
  if(hold){
   if(render){
    // This production event calls renderHomeCast synchronously. Exercise the
    // same seating pass as a normal game tick while the native range is short.
    window.dispatchEvent(new Event('home-v6-egg-ready'));
   }
   await new Promise(r=>setTimeout(r,hold));clamp.replaceWith(screen);
  }
  return {start,limit,blocked,afterDispatch,released:read()};
 },{hold:holdMs,render:checkHousehold});
 const {start,limit,blocked,afterDispatch,released}=expected;
 assert.ok(start.native>1&&blocked.range<=limit+1&&blocked.native<start.native-1,'WebKit applied the temporary native range: '+JSON.stringify(expected));
 assert.ok(released.range>=start.native,'the approved scroll offset is available again');
 assert.equal(afterDispatch.published,start.published,'a constrained readback must not replace the fitted camera');
 await page.waitForFunction(original=>{
  const stage=document.getElementById('castStage'),frame=stage.closest('.screen-frame'),fit=NaotocchiHomeViewport.residentPresentation();
  return frame.scrollTop===original.native&&fit?.scrollTop===original.published&&Math.abs(stage.getBoundingClientRect().top-original.stageY)<=1/64;
 },start,{timeout:5000}).catch(async error=>{
  throw Error('portrait camera failed to recover: '+JSON.stringify({...expected,last:await page.evaluate(()=>window.motionPresentation())}),{cause:error});
 });
 if(before){
  await page.evaluate(()=>window.waitForMotionPresentation());
  const after=await page.evaluate(paintedHousehold);
  assert.equal(before.feet.length,28);assert.equal(before.residents.length,28);
  assert.deepEqual(after.feet,before.feet,'a constrained render preserves all 28 model feet');
  assert.deepEqual(after.residents,before.residents,'the same positions belong to the same residents');
  for(const edge of ['left','right','top','bottom'])assert.ok(Math.abs(after.hamster[edge]-before.hamster[edge])<=1/64,'hamster ink '+edge+' returned to the same position');
 }
}
(async()=>{
 let html;require('./visual-qa.cjs')().configureServer({middlewares:{use(_p,h){h({},{setHeader(){},end(v){html=v;}});}}});
 const src=html.match(/<script>([\s\S]*?)<\/script>/)[1];const fixtures=vm.runInNewContext(src.slice(0,src.indexOf('const mount='))+'\nfixtures');
 const {createServer}=await import('vite');const server=await createServer({server:{host:'127.0.0.1',port:5199,strictPort:true}});await server.listen();
 const results=[];
 try{for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{for(const presentation of ['legacy','production'])for(const [width,height] of [[390,844],[320,568]])for(const scene of ['solo','pair','few','dense26'])for(const reduced of [false,true]){
   const context=await browser.newContext({viewport:{width,height},reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage();
   try{
    const routeErrors=[];
    if(presentation==='legacy')await presentLegacyHomeCast(context,'motion-v2-legacy',routeErrors);
    else await page.addInitScript(observeMotionPresentation);
    await page.addInitScript('window.createPaintedActorProbe = '+createPaintedActorProbe.toString());
    await context.addInitScript(save=>{localStorage.clear();localStorage.setItem('naotocchi-save-v1',JSON.stringify(save));},fixtures['l2_feed_'+scene]);
    await page.goto('http://127.0.0.1:5199/');await page.locator('#feedBtn').waitFor({state:'visible'});
    await page.waitForFunction(()=>[...document.querySelectorAll('#pet img')].every(i=>i.complete&&i.naturalWidth));
    if(presentation==='production')await page.waitForFunction(()=>document.body.dataset.livingHome==='art-25d'&&!!window.NaotocchiHomeViewport?.residentPresentation?.());
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const data=await page.evaluate(async({reduced,presentation})=>{
     if(presentation==='production')await window.waitForMotionPresentation();
     const $=id=>document.getElementById(id),m=window.NaotocchiCastMotion;
     const painted=window.createPaintedActorProbe();
     const checkPaint=(actor,event)=>{
      const frame=document.querySelector('.screen-frame').getBoundingClientRect();
      const bounds={left:Math.max(0,frame.left),right:Math.min(innerWidth,frame.right),top:Math.max(0,frame.top),bottom:Math.min(innerHeight,frame.bottom)};
      for(const ink of painted(actor.node))if(ink.left<bounds.left-2||ink.right>bounds.right+2||ink.top<bounds.top-2||ink.bottom>bounds.bottom+2)throw Error('painted actor clipping '+event+'/'+actor.id+': '+JSON.stringify({ink,bounds,camera:window.motionPresentation()}));
     };
     const actors=[{kind:'pet',id:'cat',node:$('petSprite')},{kind:'accessory',node:$('petAccessory')}];
     const partner=$('partnerCompanion').querySelector('.partner-emoji');if(partner)actors.push({kind:'partner',id:'forest_bear',node:partner,attachment:$('partnerCompanion').querySelector('.partner-ring')});
     for(const node of document.querySelectorAll('[data-companion-id]'))if(node.closest('#companionLeft,#companionRight'))actors.push({kind:'companion',id:node.dataset.companionId,node});
     // This controller owns only its own WAAPI instances; real Home may already
     // own a care cue or CSS animation. Never count those as leaked test motion.
     if(presentation==='production')for(const actor of actors)checkPaint(actor,'rest');
     const baseline=new Set(actors.flatMap(a=>a.node.getAnimations()));
     const c=m.createController({getActors:()=>actors,getGroup:()=>$('castResponse'),getMotionRadius:()=>m.motionRadiusFor(actors.length-2)});
     const initial=actors.map(a=>[a.node.style.left,a.node.style.top,a.node.style.width,a.node.style.height]);
     const ring=actors.find(a=>a.kind==='partner')?.attachment;
     const ringScale=ring ? new DOMMatrix(getComputedStyle(ring).transform).a : null;
     let samples=0;
     for(const personality of Object.keys(m.PERSONALITIES)){
      for(const a of actors)a.personality=personality;
      for(const event of ['evolve','transform','companion_new','partner_new','marriage']){
       c.special(event,actors.find(a=>a.kind==='companion'));
       if(ring){for(const a of ring.getAnimations()){a.pause();a.currentTime=a.effect.getTiming().duration*.6;}
        if(Math.abs(new DOMMatrix(getComputedStyle(ring).transform).a-ringScale)>.001)throw Error('ring base scale changed');
       }
       for(const a of actors){for(const animation of a.node.getAnimations().filter(animation=>!baseline.has(animation))){
        animation.pause();animation.currentTime=animation.effect.getTiming().duration*.6;
        const matrix=new DOMMatrix(getComputedStyle(a.node).transform);
        if(!Number.isFinite(matrix.m42)||Math.abs(matrix.m42)>16)throw Error('unsafe displacement');
        const r=a.node.getBoundingClientRect(),stage=$('castStage').getBoundingClientRect();
        // Legacy reserves the whole sprite frame. V18 deliberately allows
        // transparent padding beyond castStage; its contract is painted ink
        // inside the visible clipping pane, including during Motion v2.
        if(presentation==='legacy'){
         if(r.left<stage.left-2||r.right>stage.right+2||r.top<stage.top-2)throw Error(`stage overflow ${event}/${a.id}`);
        }else checkPaint(a,event);
        samples++;
       }}c.clear();
      }
      c.idle();c.clear();
     }
     return {samples,unchanged:JSON.stringify(initial)===JSON.stringify(actors.map(a=>[a.node.style.left,a.node.style.top,a.node.style.width,a.node.style.height])),baseline:baseline.size,leftover:actors.reduce((n,a)=>n+a.node.getAnimations().filter(animation=>!baseline.has(animation)).length,0),remaining:actors.flatMap(a=>a.node.getAnimations().filter(animation=>!baseline.has(animation)).map(animation=>({id:a.id,state:animation.playState,frames:animation.effect.getKeyframes().map(f=>f.transform)}))),overflow:document.documentElement.scrollWidth>innerWidth+1};
    },{reduced,presentation});
    assert.deepEqual(routeErrors,[],'legacy fixture fetch');
    console.log(JSON.stringify({engine:engine.name(),presentation,width,height,scene,reduced,...data}));
    assert.equal(data.unchanged,true);assert.equal(data.leftover,0);assert.equal(data.overflow,false);assert.equal(data.samples===0,reduced);
    if(engine===webkit&&presentation==='production'&&width===390&&scene==='dense26'){
     if(!reduced)await checkPortraitRangeRecovery(page,0);
     await checkPortraitRangeRecovery(page,200,reduced);
    }
    results.push({engine:engine.name(),presentation,width,height,scene,reduced,...data});
   }catch(error){
    results.push({engine:engine.name(),presentation,width,height,scene,reduced,error:error.message});
    throw new Error(`${engine.name()}/${presentation}/${width}x${height}/${scene}/reduced=${reduced}: ${error.message}`,{cause:error});
   }finally{await context.close();}
  }}finally{await browser.close();}
 }}finally{await server.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/motion-v2-browser.json',JSON.stringify(results,null,2));}
 console.log(`${results.length} Motion v2 real-Home browser cases PASS`);
})().catch(e=>{console.error(e);process.exitCode=1;});
