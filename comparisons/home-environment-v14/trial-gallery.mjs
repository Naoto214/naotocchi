import {versions, options, settings, trialURL} from './trial-settings.mjs';
const state=settings(new URLSearchParams(location.search));
const labels={region:'地域',season:'季節',time:'時間帯',weather:'天気',wind:'風',sky:'空（晴れのとき）',density:'粒子',wildlife:'生き物（v13・v14）',count:'住民',zoom:'ズーム'};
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
  const url=new URL(location.href);
  for(const [key,value] of Object.entries(state))url.searchParams.set(key,value);
  url.searchParams.set('seed',seed);history.replaceState(null,'',url);
  nav.replaceChildren();
  for(const [id,[,title]] of Object.entries(versions)){
    const link=document.createElement('a');link.textContent=title;
    const dest=trialURL(document.baseURI,id,state);dest.searchParams.set('seed',seed);link.href=dest;nav.append(link);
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
render();
