import {studies,studyMaterials} from './world-studies.mjs';
import {createDraft} from './model.mjs';
import {renderDraft} from './render.mjs';
import {loadMasterArt} from './master-paint.mjs';
import {loadArt} from '../../render.mjs';
import {createGameState} from '../../engine.mjs';
const field=id=>document.getElementById(id);
const world=field('world'),size=field('size'),character=field('character'),decoration=field('decoration');
for(const study of studies)world.add(new Option(study.name,study.key));
const initial=new URLSearchParams(location.search).get('world');
if(studies.some(s=>s.key===initial))world.value=initial;
function scene(study,entries,existing){
  const board={id:'world-study-'+study.key,w:8,h:8,gravity:false,walls:[],actors:[],spikes:[],gates:[],tiles:[],exits:[]};
  const d=createDraft(board);d.appearance.world=study.region;
  const ids=entries.map(e=>existing?e.reference:e.id);
  for(const [y,row] of study.map.entries())for(const [x,cell] of [...row].entries()){
    d.appearance.materials[y*8+x]=ids[cell==='#'?2:'pa'.includes(cell)?1:0];
    if(cell==='#')d.board.walls.push([x,y]);
    if(cell==='a')d.board.actors.push({id:'traveler',x,y,species:study.actor,level:1});
    if(cell==='f'||cell==='r')d.appearance.decorations.push({x,y,id:ids[cell==='f'?3:4]});
  }
  return d;
}
function show(){
  const study=studies.find(s=>s.key===world.value),entries=studyMaterials.filter(m=>m.study===study.key);
  history.replaceState(null,'','?world='+study.key);
  field('place').textContent=study.title;
  for(const existing of [false,true]){
    const canvas=field(existing?'original':'study'),d=scene(study,entries,existing);
    canvas.style.width=size.value*8+'px';
    renderDraft(canvas,d,createGameState(d.board),{master:true,reduced:true,now:1},{actors:character.checked,decorations:decoration.checked,edges:false});
  }
  const strip=field('swatches');strip.replaceChildren();
  for(const e of entries){
    const a=document.createElement('a'),img=new Image(),name=document.createElement('span');
    a.href='./?material='+encodeURIComponent(e.id);img.src='world-art/'+e.art.file;img.alt='';name.textContent=e.name;a.append(img,name);strip.append(a);
  }
}
try{
  await Promise.all([loadArt(),loadMasterArt()]);show();
  for(const control of [world,size,character,decoration])control.addEventListener('change',show);
}catch(error){field('message').textContent='盤面の画像を読み込めませんでした。再読み込みしてください。';throw error}
