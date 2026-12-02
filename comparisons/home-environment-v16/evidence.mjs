import {options,defaults,trialURL} from './trial-settings.mjs';
const home='https://naotocchi-forest-day-v1.kerzion214.chatgpt.site/';
const el=id=>document.getElementById(id);
for(const [id,name] of options.region)el('region').add(new Option(name,id));el('region').value='forest';
const names={'prod-tall':'公開本番・縦長基準','v15-native':'従来 v15・短い外枠','baseline-fit':'本番比較枠・補正あり','v16-fit':'v16・補正あり','v15-fit':'v15・補正あり','prod-short':'公開本番・短い外枠'};
const data=await fetch('metrics.json').then(r=>r.json());
function show(){
  const region=el('region').value,moment=el('moment').value,deck=el('shots');deck.replaceChildren();
  for(const id of ['prod-tall','v15-native',el('edition').value]){
    const r=data[id][region],state=r.states[moment],scale=r.frame?.scale??1;
    const fig=document.createElement('figure'),caption=document.createElement('figcaption'),link=document.createElement('a'),img=new Image(),note=document.createElement('small');
    caption.textContent=names[id];link.href='./screens/'+id+'/'+region+'/'+moment+'.webp';img.src=link.href;img.alt=caption.textContent+'・'+el('region').selectedOptions[0].text;link.append(img);
    note.textContent='内部 '+state.viewport.join('×')+' ／ 全体 '+(100*scale).toFixed(1)+'% ／ 主人公の画面上の幅 '+(scale*state.hero[2]).toFixed(1)+' px';
    fig.append(caption,link,note);deck.append(fig);
  }
}
for(const id of ['region','moment','edition'])el(id).onchange=show;show();
const clips=[
  ['spring-petals','もりの花びら','forest','spring','sunny'],
  ['autumn-leaves','もりの落ち葉','forest','autumn','sunny'],
  ['winter-snow','ゆきぐにの雪','snow','winter','snow'],
  ['river-rain','かわの雨','river_lake','summer','rain']
];
for(const [file,title,region,season,weather] of clips){
  const card=document.createElement('section'),heading=document.createElement('h3'),video=document.createElement('video'),links=document.createElement('nav');
  heading.textContent=title;video.controls=true;video.playsInline=true;video.muted=true;video.preload='metadata';video.src='./'+file+'.mp4';links.className='buttons';
  for(const [id,label] of [['claude','Claude'],['v15','v15'],['v16','v16']]){
    const state={...defaults,region,season,weather,time:'day',wind:'1',density:'1',count:'4',fit:'measured',refw:390,refh:844};
    const url=trialURL(home,id,state);url.searchParams.set('seed','214');
    const a=document.createElement('a');a.textContent=label+' を試す';a.href=url;links.append(a);
  }
  card.append(heading,video,links);el('films').append(card);
}

const regions=await fetch('regions/conditions.json').then(r=>r.json());
const regionLabels=Object.fromEntries(options.region);
for(const state of regions)el('sample').add(new Option(regionLabels[state.region],state.region));
function regionSample(){
  const sample=regions.find(s=>s.region===el('sample').value);
  const {region,season,time,weather,wind,count,seed}=sample;
  const base='./regions/'+region+'/';
  const player=el('regional-video');player.poster=base+'normal.jpg';player.src=base+'view.mp4';
  const names=[['season',season],['time',time],['weather',weather]].map(([key,id])=>options[key].find(([val])=>val===id)[1]);
  el('regional-caption').textContent=[regionLabels[region],...names,count+'体','1倍'].join('・');
  const state={...defaults,region,season,time,weather,wind:options.wind.some(([value])=>value===String(wind))?String(wind):'',count:String(count),fit:'measured',refw:390,refh:844};
  const url=trialURL(home,'v16',state);url.searchParams.set('seed',seed);el('regional-play').href=url;
}
el('sample').onchange=regionSample;regionSample();
