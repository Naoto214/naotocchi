import {examples} from './symbol-examples.mjs';
import {auditSymbol} from './symbol-audit.mjs';
import {paintBody} from './symbol-bodies.mjs';
import {paintFormalBody,paintFormalInfo} from './formal-symbols.mjs';

const supported=new Set(['fixture.latch','fixture.sequence','fixture.platform','fixture.toggle','fixture.phase','fixture.signalLamp','fixture.crumble','fixture.spike','fixture.rotor','field.waterlevel','npc.owl','field.wave','field.wind','field.current','field.updraft','field.bubble','fixture.gate','fixture.exit','object.crate','fixture.plate.hold','fixture.plate.weight','fixture.door','fixture.warp','fixture.burrow','terrain.tunnel','fixture.oneway']);
export function hasSymbolStudy(m){return supported.has(m.id)||Boolean(m.species)}
const stateful=new Set(['fixture.latch','fixture.toggle','fixture.sequence','fixture.phase','fixture.signalLamp','fixture.crumble','npc.owl','field.wave','fixture.gate','fixture.plate.hold','fixture.plate.weight','fixture.door']);
const species={dog:'犬',frog:'蛙',fish:'魚',penguin:'ペン'};
const direction={N:'↑',E:'→',S:'↓',W:'←'};
const label=(p)=>[p.exact!=null?'='+p.exact:'',p.min!=null?'≥'+p.min:'',p.max!=null?'≤'+p.max:''].filter(Boolean).join(' ');
function ink(c,str,x,y,size=.23){
  if(!str)return;c.save();c.font='bold '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#213a39';c.lineWidth=.045;c.strokeText(str,x,y);c.fillStyle='#fff7d8';c.fillText(str,x,y);c.restore();
}
function info(c,id,p,on){
  if(id==='fixture.sequence')ink(c,String(p.step),.5,.66);
  if(['fixture.latch','fixture.sequence','fixture.toggle','fixture.signalLamp','npc.owl'].includes(id)&&p.linkLabel)ink(c,p.linkLabel,id==='npc.owl'?.83:.5,id==='fixture.sequence'?.36:id==='npc.owl'?.22:.69);
  if(id==='npc.owl')ink(c,[species[p.species],label(p),p.partner?'＋'+species[p.partner]:''].filter(Boolean).join(''),.5,.89,.18);
  else if(label(p)||p.species)ink(c,(species[p.species]||'')+label(p),.5,.16,.22);
  if(['field.current','field.wave','field.wind'].includes(id))ink(c,direction[p.orientation||p.direction],.5,.43,.37);
  if(id==='fixture.phase'||id==='field.wave')ink(c,(p.current+1)+'/'+p.period,.5,.76,.23);
}
function elem(tag,parent,text){const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n}
function swatch(f,size,name,draw){
  const canvas=elem('canvas',f);canvas.width=canvas.height=size*2;canvas.style.width=canvas.style.height=size+'px';canvas.setAttribute('aria-label',name+' '+size+'px');
  const c=canvas.getContext('2d');c.scale(size*2,size*2);draw(c);
}
function conditionSummary(p,id){
  return [label(p),species[p.species],p.partner?'隣の相棒 '+species[p.partner]:'',p.linkLabel?'連動 '+p.linkLabel:'',
    p.step?'順番 '+p.step:'',p.period?'作動相 '+(p.phase+1)+' / '+p.period:'',p.weight?'箱の重さ '+p.weight:'',
    p.orientation?'向き '+direction[p.orientation]:'',p.pairId?'対 '+p.pairId:'',id==='fixture.burrow'?(p.role==='exit'?'出口':'入口'):''].filter(Boolean).join('　');
}
export function showSymbols(m,drawOriginal){
  const host=document.getElementById('symbolReview');host.replaceChildren();
  const report=auditSymbol(m),marked=hasSymbolStudy(m);
  elem('h3',host,'付加記号の点検');
  const dl=elem('dl',host);
  for(const [title,key] of [['印の意味','meaning'],['仕様との関係','need'],['読み取りやすさ','clarity'],['整理案','proposal']]){
    elem('dt',dl,title);elem('dd',dl,report[key]);
  }
  if(!marked)return;
  const samples=examples.get(m.id)||[{source:m.species?'正式原画':'図鑑の展示見本',p:{}}];
  const bar=elem('div',host);bar.className='symbol-controls';
  const field=elem('label',bar,'表示例'),select=elem('select',field);
  for(const [i,s] of samples.entries())select.add(new Option(s.source+' '+conditionSummary(s.p,m.id),i));
  if(m.id==='fixture.sequence'){const first=samples.findIndex(s=>s.p.step===1);if(first>=0)select.selectedIndex=first}
  const phased=stateful.has(m.id);
  const stateField=elem('label',bar,'状態見本'),toggle=elem('select',stateField);
  toggle.add(new Option(m.id==='fixture.crumble'?'崩落前':'作動前','0'));toggle.add(new Option(m.id==='fixture.crumble'?'崩落後':'作動中','1'));stateField.hidden=!phased;
  const cards=elem('div',host);cards.className='symbol-cards';
  function redraw(){
    const {p:sample}=samples[Number(select.value)],p={...sample},on=toggle.value==='1';
    if(p.period)p.current=on?p.phase:(p.phase+1)%p.period;
    cards.replaceChildren();
    for(const [i,name] of ['現行の図鑑','本体のみ','機能表示を重ねた案'].entries()){
      const f=elem('figure',cards);elem('figcaption',f,name);
      for(const size of [96,36,48])swatch(f,size,name,c=>{
        if(i===0){drawOriginal(c);return}
        const active=i===2&&on;
        if(paintFormalBody(c,m.id,p,active)){if(i===2)paintFormalInfo(c,m.id,p,active);return}
        if(!paintBody(c,m.id,p,m.id==='fixture.crumble'?!active:active)){drawOriginal(c);return}
        if(i===2)info(c,m.id,p,active);
      });
    }
  }
  select.onchange=toggle.onchange=redraw;redraw();
  elem('p',host,'各列は96・36・48px。現行は一覧と同じ絵です。表示例と状態の切り替えは右の比較案に反映します。');
  const save=elem('label',host,'この端末の選定メモ'),choice=elem('select',save);
  const key='naopoyo.symbol-review.v1.'+m.id;for(const s of ['未選定','現行を残す','本体のみがよい','機能表示を重ねた案がよい','再検討'])choice.add(new Option(s,s));
  try{choice.value=localStorage.getItem(key)||'未選定'}catch{}
  choice.onchange=()=>{try{localStorage.setItem(key,choice.value)}catch{elem('p',host,'この端末にはメモを保存できませんでした。')}};
}
