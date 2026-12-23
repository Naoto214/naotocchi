import {additionsById} from './master-library.mjs';
import {paintCrate} from '../atlas-review/crate-painter.mjs';
import {paintSwitch} from '../atlas-review/switch-art.mjs';
import {approvedMovement} from '../atlas-review/approved-movement.mjs';
const visitors=new Map();
let loading;
export function loadMasterArt(){
  return loading??=Promise.all([...additionsById.values()].filter(e=>['visitor','illustration'].includes(e.art.kind)).map(async e=>{
    const img=new Image();img.src=new URL(e.art.kind==='illustration'?'./world-art/'+e.art.file:'../../../../assets/characters/'+e.art.species+'/01.png',import.meta.url).href;
    await img.decode();
    if(e.art.kind==='illustration'&&e.physicsId==='terrain.floor'){
      // Reduce the contrast of repeating ground detail so the formal sprites remain legible.
      const surface=document.createElement('canvas');
      surface.width=img.width;surface.height=img.height;
      const c=surface.getContext('2d');c.drawImage(img,0,0,1,1);
      const [r,g,b]=c.getImageData(0,0,1,1).data;
      c.drawImage(img,0,0);c.fillStyle='rgba('+[r,g,b,.26].join(',')+')';c.fillRect(0,0,img.width,img.height);
      visitors.set(e.id,surface);
    }else visitors.set(e.id,img);
  }));
}
const tones={forest:'#80a465',sea:'#6aaeb6',sky:'#a6a4c4',snow:'#a5c4cd',earth:'#b28a60',cave:'#958faa'};
const glyphs={
 frond:'M18 76 Q20 26 71 15 Q69 53 39 58 L25 74 Z M35 53 L59 32',
 nut:'M29 41 Q22 71 50 85 Q78 72 72 41 Z M23 43 Q27 20 50 26 Q76 21 79 43 Z M51 27 L59 15',
 leaf:'M17 74 Q19 24 81 19 Q78 69 17 74 Z M26 66 L66 33',feather:'M24 81 Q27 36 65 13 Q84 29 57 56 L43 58 L45 65 Z M20 86 L64 25',
 log:'M15 54 L65 23 Q85 24 88 46 L39 80 Z M16 54 Q36 46 40 79 Q19 87 15 54 Z M43 54 L75 35',
 stump:'M30 32 Q48 19 70 32 L72 64 L84 79 L20 79 L29 61 Z M30 34 Q47 49 69 34 M39 47 L35 67',
 mushroom:'M41 48 L56 48 L60 79 Q49 86 36 78 Z M14 51 Q28 12 54 20 Q78 23 86 51 Q54 62 14 51 Z',
 berry:'M49 37 Q44 17 66 16 Q70 35 53 38 M25 43 Q38 29 48 45 Q56 71 34 72 Q16 66 25 43 Z M50 48 Q65 29 76 47 Q85 70 64 78 Q48 77 50 48 Z',
 nest:'M12 49 Q44 73 86 45 Q75 84 47 83 Q18 78 12 49 Z M20 57 L69 70 M33 70 L79 54',
 shell:'M49 81 Q-4 49 17 34 Q19 17 35 28 Q43 12 54 24 Q69 14 73 31 Q89 24 88 42 Q87 63 49 81 Z M49 73 L30 36 M50 72 L52 31 M54 73 L74 40',
 spiral:'M81 64 Q51 91 24 66 Q5 43 28 24 Q63 4 78 39 Q89 65 58 67 Q34 67 35 44 Q38 28 56 33 Q67 38 58 51 L48 49',
 bottle:'M44 14 L59 15 L58 29 L65 42 L69 73 Q52 84 33 75 L36 45 L44 30 Z M37 59 L63 56',
 net:'M16 25 L83 29 L75 79 L24 75 Z M28 28 L70 76 M51 28 L79 58 M19 46 L47 75 M27 73 L72 30 M20 53 L48 28 M52 75 L80 48',
 bloom:'M49 81 L48 49 Q27 62 23 43 Q10 25 33 27 Q37 8 50 24 Q62 6 69 26 Q91 26 77 43 Q69 60 52 47 L53 81 Z',
 flag:'M24 84 L28 15 L35 17 L33 26 Q53 13 78 29 L69 45 L79 51 Q58 48 32 53 L31 84 Z',
 bell:'M22 63 Q32 53 32 39 Q35 20 50 20 Q69 20 70 41 Q70 53 80 63 Z M43 68 Q50 82 57 68',
 coil:'M13 67 Q24 36 57 33 Q88 30 83 54 Q77 75 42 74 Q22 71 32 54 Q48 38 66 46 Q75 56 53 62 L41 61 M16 68 L7 78',
 kite:'M50 13 L79 37 L50 72 L20 38 Z M50 14 L50 69 M21 38 L77 37 M50 72 Q59 82 40 90',
 twig:'M45 84 L49 26 L59 20 L54 44 L74 34 L76 40 L53 54 L52 84 Z M47 59 L23 43 L22 35 L47 51 Z',
 root:'M34 15 L63 15 L55 42 L77 61 L83 83 L68 66 L50 54 L47 77 L34 89 L39 67 L39 51 L19 68 L13 77 L16 59 L35 40 Z',
 cairn:'M12 77 L23 61 L68 58 L85 77 Z M27 56 L35 42 L62 39 L72 57 Z M39 37 L49 21 L62 35 Z',
 tracks:'M14 66 Q12 50 26 48 Q43 51 37 68 Q26 79 14 66 Z M52 44 Q46 29 62 27 Q76 30 72 43 Q63 52 52 44 Z',
 spade:'M26 72 L18 52 L38 43 L66 16 L73 22 L46 50 L48 63 Z',pick:'M28 83 L46 36 L21 39 Q45 13 78 34 L55 35 L37 84 Z',
 basket:'M19 45 L80 45 L72 79 L28 79 Z M31 44 Q36 5 57 20 Q68 24 69 45 M32 55 L69 55 M36 65 L66 65',
 rail:'M17 81 L39 17 L47 17 L26 81 Z M63 81 L65 18 L72 18 L74 81 Z M32 36 L70 36 M24 64 L67 64',
 jar:'M37 21 L65 21 L62 32 Q81 46 76 68 Q73 83 48 81 Q22 81 23 60 Q20 44 40 30 Z',
 sign:'M43 84 L43 49 L17 50 L17 22 L67 22 L84 36 L68 50 L55 50 L55 85 Z',
 crystal:'M14 66 L14 45 L23 32 L36 49 L42 23 L53 11 L65 30 L67 57 L77 40 L88 51 L83 74 L50 85 Z M52 19 L54 76',
 candle:'M35 82 L35 40 L60 40 L60 82 Z M43 33 Q34 22 49 10 Q65 29 52 35 Z',
 chain:'M29 46 Q12 44 22 29 L36 16 Q54 7 59 25 Q59 34 45 43 M54 51 Q70 40 79 54 Q86 64 67 82 Q51 91 45 75 M35 61 L61 34',
 lamp:'M24 38 L50 18 L77 38 L71 77 L29 77 Z M34 41 L65 41 L61 66 L38 66 Z',
 drop:'M50 16 Q81 57 67 73 Q49 88 32 73 Q18 56 50 16 Z'
};
function surface(c,a){
  c.fillStyle=a.tone;c.fillRect(0,0,100,100);c.strokeStyle='#fff8d884';c.lineWidth=2.5;
  for(let i=0;i<4;i++){const y=9+i*23;c.beginPath();
    switch(a.pattern){
      case 'brick':case 'plank':case 'slate':
        c.moveTo(0,y);c.lineTo(100,y);c.moveTo((i%2)*37+18,y);c.lineTo((i%2)*37+18,y+23);
        if(a.pattern==='plank'){c.moveTo(7,y+11);c.bezierCurveTo(30,y+3,55,y+20,87,y+10)}break;
      case 'ripple':case 'root':case 'strata':c.moveTo(-5,y);c.bezierCurveTo(23,y-12,58,y+17,104,y-3);if(a.pattern==='root'){c.lineTo(51,y+6);c.lineTo(34,y+18)}break;
      case 'crystal':c.moveTo(i*22,0);c.lineTo(45,y);c.lineTo(95-i*17,98);break;
      case 'rings':c.ellipse(37,51,8+i*15,6+i*13,-.3,0,7);break;
      case 'weave':case 'mosaic':c.moveTo(i*28-36,0);c.lineTo(i*28+60,100);c.moveTo(i*32,0);c.lineTo(i*32-64,100);break;
      case 'pore':case 'shell':c.ellipse(15+(i*27)%73,y+3,6+i,4,-.5,0,7);break;
      default:c.roundRect(4+(i%2)*15,y,42,20,7);c.roundRect(50+(i%2)*15,y,49,20,7);
    }c.stroke();
  }
  if(a.wall){c.fillStyle='#25323d4d';c.fillRect(0,79,100,21);c.strokeStyle='#4e5354';c.lineWidth=4;c.strokeRect(2,2,96,96)}
}
const paths=new Map(Object.entries(glyphs).map(([key,value])=>[key,value]));
export function paintNew(c,e,on,legacy,params={}){
  c.save();const a=e.art;
  if(a.kind==='surface'){c.scale(.01,.01);surface(c,a)}
  if(a.kind==='prop'){
    c.scale(.01,.01);if(typeof paths.get(a.motif)==='string')paths.set(a.motif,new Path2D(paths.get(a.motif)));
    const path=paths.get(a.motif),g=c.createLinearGradient(22,18,68,85);g.addColorStop(0,'#f3dca8');g.addColorStop(.52,tones[a.world]);g.addColorStop(1,'#6a6759');
    c.fillStyle=g;c.strokeStyle='#4b5449';c.lineWidth=3;c.lineJoin='round';c.fill(path);c.stroke(path);
  }
  if(a.kind==='visitor'||a.kind==='illustration'){
    const img=visitors.get(e.id);if(img)c.drawImage(img,0,0,1,1);
  }
  if(a.kind==='skin'){
    paintMaster(c,e.physicsId,params,legacy);
    // An inlaid emblem identifies this construction without concealing conditions.
    const emblem={vine:'leaf',leaf:'leaf',shell:'shell',crystal:'crystal',oak:'log',pine:'twig',rope:'coil',anchor:'coil',rivet:'nut',star:'kite',copper:'spiral',root:'root'}[a.mark];
    c.translate(.04,.58);c.scale(.31,.31);
    paintNew(c,{art:{kind:'prop',motif:emblem,world:a.world}},on,legacy);
  }
  c.restore();
}
const fixtures=['fixture.plate.hold','fixture.plate.weight','fixture.door'];
export function paintMaster(c,id,p,legacy,mask=0){
  const e=additionsById.get(id),index=fixtures.indexOf(id);
  if(e){paintNew(c,e,!!p.active,legacy,p);return}
  if(id==='object.crate'){paintCrate(c,p.weight??2);return}
  if(index>=0){
    c.save();c.scale(.01,.01);const mark=index===1?(p.exact??p.min??2):(p.needs?.[0]??p.connection??p.id??'A');
    paintSwitch(c,index,!!p.active,index===2?'body':'press',String(mark).length===1?String(mark):String.fromCharCode(65+[...String(mark)].reduce((n,ch)=>n+ch.charCodeAt(0),0)%26));c.restore();return;
  }
  const key={'fixture.warp':'warp','fixture.burrow':'burrow','fixture.oneway':'oneway','terrain.tunnel':'tunnel'}[id];
  if(key){approvedMovement(c,key,{role:p.role,direction:p.orientation??p.direction,pair:p.pairId??'A',conditions:p});return}
  legacy(c,id,p,mask);
}
