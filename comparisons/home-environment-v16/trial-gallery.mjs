import {dimension,viewportMode} from './trial-viewport.mjs';
import {versions, options, settings, trialURL} from './trial-settings.mjs';
const state=settings(new URLSearchParams(location.search));
const query=new URLSearchParams(location.search),fit=document.querySelector('#fit'),dims=document.querySelector('#dimensions');
const refw=document.querySelector('#refw'),refh=document.querySelector('#refh');
fit.value=viewportMode(query.get('fit'));
refw.value=dimension(query.get('refw'),393);refh.value=dimension(query.get('refh'),844);
const labels={region:'地域',season:'季節',time:'時間帯',weather:'天気',wind:'風',sky:'空（晴れのとき）',density:'粒子',wildlife:'生き物（v13以降）',count:'住民',zoom:'ズーム'};
const controls=document.querySelector('#controls'),gallery=document.querySelector('#gallery'),nav=document.querySelector('#versions');
for(const [key,list] of Object.entries(options)){
  const label=document.createElement('label'),select=document.createElement('select');
  label.textContent=labels[key];select.name=key;
  for(const [value,name] of list)select.add(new Option(name,value));
  select.value=state[key];
  select.addEventListener('change',()=>{ state[key]=select.value; render(); });
  label.append(select);controls.append(label);
}
const incoming=new URLSearchParams(location.search).get('seed');
let seed=incoming && /^\d{1,10}$/.test(incoming) && +incoming<=0xffffffff ? +incoming : crypto.getRandomValues(new Uint32Array(1))[0];
document.querySelector('#new-seed').onclick=()=>{seed=crypto.getRandomValues(new Uint32Array(1))[0];render();};
function render(){
  state.fit=fit.value;dims.hidden=fit.value!=='measured';
 if(fit.value==='measured'){state.refw=dimension(refw.value,393);state.refh=dimension(refh.value,844);}
 else {delete state.refw;delete state.refh;}
 const url=new URL(location.href);url.searchParams.delete('refw');url.searchParams.delete('refh');
  for(const [key,value] of Object.entries(state))url.searchParams.set(key,value);
  url.searchParams.set('seed',seed);history.replaceState(null,'',url);
  nav.replaceChildren();
  for(const [id,[,title]] of ['v16','v15','v14','v13','claude','main'].map(id=>[id,versions[id]])){
    const link=document.createElement('a');link.textContent=title;
    const dest=trialURL(document.baseURI,id,state);dest.searchParams.set('seed',seed);link.href=dest;
    if(id==='v16')document.querySelector('#featured').href=dest;
    else nav.append(link);
  }
  gallery.replaceChildren();
  for(const [season,name] of options.season){
    const fig=document.createElement('figure'),link=document.createElement('a'),img=new Image(),caption=document.createElement('figcaption');
    img.src='assets/home-seasons/'+season+'/'+state.region+'-'+state.time+'.webp';
    img.alt=options.region.find(([id])=>id===state.region)[1]+'・'+name+'・'+options.time.find(([id])=>id===state.time)[1];
    link.href=img.src;link.append(img);caption.textContent=name;
    fig.append(link,caption);gallery.append(fig);
  }
}
for(const c of [fit,refw,refh])c.addEventListener('change',render);
render();
