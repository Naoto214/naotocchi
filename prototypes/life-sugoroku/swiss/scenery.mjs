// Small pen-and-gouache illustrations, drawn in local map units at trackside.
const path = (d, fill, extra='') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width=1.6) => path(d,'none',`stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`);
const use = (name,x=0,y=0,s=1) => `<use href="#ch-art-${name}" transform="translate(${x} ${y}) scale(${s})"/>`;
const ink='#645e50', snow='#fff8de', stone='#d9bd95', shade='#b49679', wood='#97664c', roof='#bf684b', green='#538679';
function house(w,h,wall,top) {
 return path(`M0 0v-${h}l${w*.4} -10 ${w*.6} 6v${h+4}l-${w*.6} 4Z`,wall)
 +path(`M${w*.4} -${h+10}l${w*.6} 6v${h+4}l-${w*.6} 4Z`,shade)
 +path(`M-4 -${h-1}l${w*.4+4} -17 ${w*.6+5} 6 -7 13 -${w*.57} -5Z`,top)
 +line(`M-4 -${h-1}l${w*.4+4} -17 ${w*.6+5} 6`,ink)
 +[.13,.46,.72].map(k=>path(`M${w*k} -${h*.65}h3v5h-3Z`,ink)).join('')+path(`M${w*.22} 0v-8h4v8`,wood);
}
const parts={
 house:house(24,17,'#f0d8ad',roof), chalet:house(33,15,'#c69466','#875a49'), villa:house(25,24,'#f4cb88','#ce7752'),
 pine:path('M-2 0v-10h4V0Z',wood)+path('M0-35 -8-17h4l-8 13 12-2 11 2-7-13h3Z','#4e8270')+path('m0-35 2 17 5 1-7-1 3 10-8 2-7 2 8-13h-4Z','#67947a'),
 poplar:path('M-2 0v-23h3V0Z',wood)+path('M0-47C-14-28-11-11-1-9 8-12 10-32 0-47Z','#75986b'),
 palm:line('M0 0Q7-18 2-38',wood,4)+path('M2-38Q-11-54-21-36q12-6 23-2-13-2-15 18 8-12 15-18 8-7 22 1-7-15-22-1 5-13 16-15-14-4-16 15-2-18-15-16 8 5 15 16Z',green),
 peak:path('M-90 0 -57-30 -42-31 -22-66 -9-61 9-93 22-60 31-55 51-26 82 0Z','#a1b0a3')+path('M9-93 7-45 -9-22 5-30 -7 0H82L31-55l-9-5Z','#829b95')+path('m-57-30 15-1 20-35 13 5L9-93l13 33 9 5 14 20-16-13-4 4-9-18-6 8-2-12-17 22-3-6-10 5 4-12-15 19Z',snow)+line('m-55-17 16-10m4-7 10-10m51 15 12 9','#b5c0ad'),
 horn:path('M-70 0 -36-28 -22-55 -14-73 16-112 20-89 17-72 32-43 61 0Z','#c7b59e')+path('M16-112 2-66 3-48 -16-17 -8 0h69L32-43 17-72 20-89Z','#849995')+path('M16-112 20-89 17-72l8 18-14-13-4 4 4-24-15 20-4-1-11 19 5-24Z',snow)+line('m-40-18 23-23m20 15 9-14m3-13 13 18','#e5d7b6',2),
 meadow:path('M-78 0q30-17 60-13 36-10 76 0l24 13q-70 9-160 0Z','#a4b77b')+line('m-48-2 19-3m38-2 24-2','#cdda96',2),
 water:path('M-85-2q21-11 53-9 57-8 101 3 26 6 1 10-86 13-155-4Z','#76afaf')+line('m-59-4 24-1m51 2 31-2M-6 4h20','#c2ded2',2),
 tower:path('M-8 0v-41l8-5 8 5v41Z','#efdab3')+path('M0-46 8-41V0H1Z',stone)+path('M-11-39 0-66 11-40 1-43Z',green)+'<circle cy="-31" r="4" fill="#fff1ba"/>'+line('M0-34v3l2 1',ink,1),
 wall:path('M-50 0v-20h6v3h5v-4h6v4l59-8v-5h6v3h7v-4h8V0Z',stone)+line('m-48-11 71-7m-42 11 6-1m16-5 8-1',shade),
 turret:path('M-10 0v-40q10-6 20 0V0Z','#e2c79f')+path('M3-42q4 0 7 2V0H3Z',shade)+path('M-14-39 0-62 14-39q-14-5-28 0Z',roof)+path('M-2-27q2-5 4 0v7h-4Z',ink),
 bridge:path('M-64-22q57 6 127-5v8q-53 9-127 2Z','#956f52')+line('M-51-17v23m2-23 13 18m13-18V6m26-24V5m32-27V2m20-26v21',wood,3)+line('M-64-25q60 6 127-5',ink,2),
 covered:path('M-60-26 62-32v14L-60-12Z','#ba8e65')+line('m-57-24 10 9 9-11 11 10 9-11 12 9 9-11 11 10 9-11 11 10 12-11',wood,3)+path('M-66-26 -57-35 61-40 67-30Z','#a45f49'),
 falls:path('M-73 0 -59-74 -25-88 16-78 34-42 70 0Z','#a2ab91')+path('M-59-74 -25-88 -32-58 -25-41 -44 0h-29Z','#bbc1a3')+path('M-22-85 -8-82 -15-62 -13-40 -21-18 -19-5 -34 0 -28-21 -22-40 -24-57Z','#fff9e1')+line('m-15-80-6 26 2 11-9 34','#a4cacc',3),
 railcar:path('M-21-13q1-4 6-4h31q6 0 7 5v11h-44Z','#bb4c3d')+path('M-18-13h8v6h-8zm11 0h9v6h-9zm12 0h9v6H5zm12 0h4l1 6h-5Z','#c2e0d9')+line('M-20-4h42','#f3d390',2)+'<g fill="#484f4a"><circle cx="-12" r="3"/><circle cx="13" r="3"/></g>',
 cable:line('M0-29v12',ink,2)+path('M-13-16q13-5 26 0l2 14q-14 6-30 0Z','#bb503e')+path('M-11-13h9v7h-10zm12 0h10l1 7H1Z','#cae3dd'),
 boat:path('M-14-3h28l-6 5H-7Z',wood)+path('M-1-25v21h-12Z','#fff2d0')+path('m1-21 9 17H1Z','#d58b61'),
 viaduct:path('M-80-37Q-4-28 75-64L77-5H63v-26q-7-20-12 2v33H38v-21q-9-25-16 1v27H8v-23q-9-21-16 2v22h-15v-25q-10-22-17 0V8h-13v-26q-8-18-15 1V4h-12Z','#b79a7b')+line('M-80-38Q-4-28 75-65','#675b50',3)+line('m-75-28 9 1m25 1 10 1m17-3 8-1m14-1 11-3m21-5 7-2',stone,2),
 vines:Array.from({length:5},(_,i)=>line(`m-50 ${i*5}q50-2 95-27`,i%2?wood:'#6d935e',3)).join(''),
 portal:path('M-41 2q12-50 37-57 30 9 49 55Z','#a5a88f')+path('M-16 2v-15a16 16 0 0 1 32 0V2Z',stone)+path('M-11 2v-14a11 11 0 0 1 22 0V2Z','#55665d'),
};
// Finish the facades and rock faces with warm light, shutters and masonry.
parts.chalet+=line('m2-5 10 2m4-1 15-4m-14-2 14-3','#734f3c',1.1)+path('m3-8 8 1v2L3-6Z','#b55d46');
parts.villa+=line('m2-12 6 1m6-1 9-3m-8 8 9-3','#fff0c6',1)+path('m4-34 4-4v5Z','#f5d9aa');
parts.house+=path('m16-30 3-1v7l-3-1Z',wood)+line('m2-4 4 1m10-1 5-2','#ead2a0',1);
parts.viaduct+=line('m-76-33 8 1m5 1h7m5 0 6 1m11 0h9m9 0h7m10-2 8-2m11-3 6-2m9-2 7-3m7-3 7-3m-130 14v4m16-3v4m28-4v4m26-7v4m18-10v4m16-10v4m18-12v4','#d7be98',1.6);
parts.falls+=line('m-56-70 13-9m-16 22 11-7m-13 26 9-13m26 22 4-12m37-24 8 14m-3 5 10 14m-68 21 9-3m-5 7 19-2','#c5c9aa',2)+line('m-35-1 11-2m-15 5h17','#e5ecd8',2);
parts.peak+=line('m-72-8 14-11m4-5 6-3m8 13 11-12m-3-1 7-8m-6 22 8-3m39-19 11 11m9 2 9 8','#b5c5b3',1.7);
parts.horn+=line('m-32-23 15-18m-12 20 7-6m4-15 9-13m-13 31 9-8m18-14 7-9m-6 20 4-5m7 4 8 7','#d7ccb3',1.6);
parts.meadow+=line('m-54-3 3-1m11 3 3-1m10 1 2-1m32-3 6-2m10 4 3-1m4-3 2-1','#dae0a0',1.7);
parts.cow=path('M-10-7q7-4 16-1l4-3 3 2-1 5-4 1-2 6H4v-5l-8 1-1 5h-2v-7l-3-1Z','#f9e6c0')+path('M-7-8q3-3 7-1l-1 4-6-1Zm12 1 3-2 3 1-2 4-4-1Z',wood)+line('m-10-7-2 6m23-8 1-3',wood,1);
parts.hotel=house(44,26,'#f5dbb4','#986954')+line('m2-14 13 3 27-7','#f7e5bc',2)+[5,12,20,27,35].map(x=>path(`M${x}-9h2v4h-2Z`,ink)).join('');
parts.vineyard=path('M-63 5q36-24 111-31l15 16Q12 0-43 14Z','#b1b276')+use('vines',0,-4);
const U=use;
const grass=U('meadow');
const town=(building='house')=>U(building,-45,-3,.78)+U(building,-22,1,1.1)+U(building,17,-3,.85)+U('poplar',49,-3,.62);
const coppice=(x,y)=>U('pine',x-9,y-2,.64)+U('pine',x,y,1)+U('pine',x+9,y+3,.75);
const summit=U('peak',-22,-7,.86)+U('peak',23,-2,.95);
const bath=U('water',0,3);
const scenes={
 quay:bath+town()+U('tower',-31,-9,.88)+U('tower',-11,-10,.94)+U('boat',29,6,.72),
 crossing:bath+town()+U('bridge',0,4)+U('covered',0,4)+U('turret',21,-10,.67),
 lakeside:bath+town('villa')+U('boat',-1,6,.68),
 village:grass+town('chalet')+U('tower',-30,-4,.63),
 pass:summit+grass+coppice(-34,0)+U('chalet',13,-1,.7),
 cable:summit+line('M-65-26 51-77',ink,1.7)+U('cable',-9,-25,.9)+U('chalet',31,-1,.65),
 falls:U('falls',-14,1,1.1)+U('water',-29,4,.43)+U('tower',17,-4,.58)+U('chalet',21,0,.84)+coppice(56,1),
 snow:U('peak',-19,1,1.16)+U('peak',37,2,.85)+path('M-54 1q49-29 93-9l32 9q-64 8-125 0Z','#ecead4')+U('house',3,-35,.62)+line('M12-53v-10',ink),
 pasture:summit+grass+U('chalet',-39,1,.87)+coppice(39,2)+U('cow',-2,3,.72)+U('cow',-14,6,.48)+line('m-3-3 25 2m-21-7v9m16-8v9',wood),
 vines:grass+U('vineyard',-4,-6)+U('villa',-42,-6,.62)+U('poplar',35,-7,.75),
 city:grass+town()+U('tower',5,-4)+U('bridge',0,13,.7),
 chillon:bath+U('wall',-1,-7,1.03)+U('turret',-43,-5,.91)+U('house',-22,-23,1.15)+U('turret',9,-25,.91)+U('turret',41,-10,.72)+U('boat',-52,4,.58),
 matterhorn:U('horn',-6,0)+grass+U('chalet',-43,-1,.76)+U('chalet',-14,2,.62)+coppice(35,0),
 cog:U('horn',-29,-6,.76)+U('peak',32,0,.7)+line('m-67 5 128-24',wood,4)+`<g transform="rotate(-10)">${U('railcar',8,-9)}</g>`,
 tunnel:U('portal')+coppice(-38,1)+U('chalet',31,1,.7),
 castle:grass+U('wall',0,-1)+U('turret',-40,-2,.85)+U('turret',7,-13,1)+U('turret',40,-3,.7),
 riviera:bath+town('villa')+U('tower',-9,-2,.83)+U('palm',-43,0,.78)+U('palm',37,3,.98)+U('boat',-14,6,.58),
 arches:coppice(-56,-19)+U('water',2,6,.62)+U('viaduct')+U('railcar',7,-42,.66)+coppice(64,-4),
 spa:U('peak',-17,-7,.87)+bath+U('hotel',-42,-4,.97)+U('villa',7,-3,.89)+coppice(39,-2)+U('boat',5,6,.63),
 bernina:U('peak',-26,-4,.95)+U('peak',34,-3,.82)+bath+line('M-77 3Q0-22 73-12',wood,4)+U('railcar',-18,-10,.76)+U('railcar',16,-13,.72),
 market:grass+town('villa')+U('tower',22,-6,.83),
};
const stations=[
 'quay','lakeside','crossing','village','cable','pass','lakeside','village','falls','village','cog','snow',
 'pasture','castle','city','city','vines','riviera','chillon','vines','castle','village','pasture','matterhorn',
 'cog','market','pass','tunnel','tunnel','castle','market','riviera','lakeside','market','village','city',
 'tunnel','pass','arches','village','village','spa','bernina','market','pass','vines','castle','quay',
];
const hero=new Set([0,2,8,11,12,18,23,24,31,38,41,42]);
function positionScenes(board){
 const placed=[];
 for(const n of [...board].sort((a,b)=>Number(hero.has(b.id))-Number(hero.has(a.id)))){
  const scale=hero.has(n.id)?1.1:.68;
  let best;
  for(const dx of [-112,112,-68,68,0])for(const dy of [6,-68,109,150]){
   const x=n.x+dx*scale,y=n.y+dy*scale;
   const overlap=(px,py,rx,ry)=>Math.max(0,rx-Math.abs(x-px))*Math.max(0,ry-Math.abs(y-38*scale-py));
   const score=board.reduce((s,p)=>s+overlap(p.x,p.y-12,80*scale+30,50*scale+42)*5,0)
    +placed.reduce((s,p)=>s+overlap(p.x,p.y-38*p.scale,69*(scale+p.scale),41*(scale+p.scale)),0)
    +Math.hypot(dx,dy);
   if(!best||score<best.score)best={x,y,scale,score,id:n.id};
  }
  placed.push(best);
 }
 return placed.sort((a,b)=>a.y-b.y);
}
export function scenery(board){
 const defs=Object.entries({...parts,...Object.fromEntries(Object.entries(scenes).map(([k,v])=>['scene-'+k,v]))}).map(([name,d])=>`<g id="ch-art-${name}">${d}</g>`).join('');
 return `<defs>${defs}</defs>`+positionScenes(board).map(p=>`<g data-swiss-stop="${p.id}">${U('scene-'+stations[p.id],p.x,p.y,p.scale)}</g>`).join('');
}
// Place small wayside subjects along the same valley bends that guide the pawn.
export function waysides(board,route){
 const drawn=new Set(),result=[];
 for(const n of board)for(const to of n.next){
  const points=route(n.id,to);
  for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j],length=Math.hypot(b.x-a.x,b.y-a.y);
   for(let step=1;step<=Math.floor(length/125);step++){
    const t=step/(Math.floor(length/125)+1),side=step%2?1:-1;
    const x=Math.round(a.x+(b.x-a.x)*t-(b.y-a.y)/length*side*83);
    const y=Math.round(a.y+(b.y-a.y)*t+(b.x-a.x)/length*side*83);
    const key=Math.round(x/70)+','+Math.round(y/70);
    if(drawn.has(key)||board.some(p=>Math.hypot(x-p.x,y-p.y)<164))continue;
    drawn.add(key);
    const i=Math.abs(x+y)%6, warm=n.id>=28&&n.id<=33;
    const d=warm?(i%2?U('villa')+U('palm',33,2,.7):U('vines')):i<2?U('chalet')+U('pine',38,2,.8):i===2?U('meadow')+U('peak',0,-2,.7):coppice(0,0);
    result.push(`<g transform="translate(${x} ${y}) scale(.84)">${d}</g>`);
   }
  }
 }
 return result.join('');
}
