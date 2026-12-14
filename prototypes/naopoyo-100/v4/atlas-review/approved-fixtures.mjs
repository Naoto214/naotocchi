import {paintSwitch} from './switch-art.mjs';
const approved=[
  {id:'fixture.plate.hold',name:'床スイッチ',kind:0,style:'press',glyph:'A'},
  {id:'fixture.plate.weight',name:'重量スイッチ',kind:1,style:'press',glyph:'2'},
  {id:'fixture.door',name:'連動扉',kind:2,style:'body',glyph:'A'}
];
for(const {id,name,kind,style,glyph} of approved){
  const card=document.createElement('article'),title=document.createElement('h3');
  card.dataset.material=id;
  title.textContent=name+' · '+(style==='press'?'本体色＋沈み込み強調':'本体色');card.append(title);
  for(const on of [false,true]){
    const canvas=document.createElement('canvas'),label=document.createElement('span');
    canvas.width=canvas.height=144;canvas.style.width=canvas.style.height='72px';
    const c=canvas.getContext('2d');c.scale(1.44,1.44);paintSwitch(c,kind,on,style,glyph);
    label.textContent=on?'作動後':'作動前';card.append(canvas,label);
  }
  document.querySelector('#fixture-gallery').append(card);
}
