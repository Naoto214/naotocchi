import {pilotAsset} from './pilot-assets.mjs';
import {pilotBoard,pilotRoute} from './pilot-routes.mjs';

// Landscape layers for the summer Lauterbrunnen board, in its own 900 × 760 grid.
const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
const line=(d,stroke,width=1,opacity=1)=>`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}"/>`;
const at=(x,y,k,d)=>`<g transform="translate(${x} ${y}) scale(${k})">${d}</g>`;
const shapes=[
 ['fir',`<ellipse cx="3" cy="2" rx="10" ry="3.4" fill="#3d5d4e" opacity=".16"/>`+path('M-1.8 2 -1.1-15 1-15 2 2Z','#8b7255')+path('M0-44 -8-28 -5-29 -12-17 -8-18 -16-6 -6-8 -7-5 0-7 13-5 10-10 15-9 7-20 10-19 4-30 7-28Z','#477465')+path('M0-44 -1-31 2-28 -4-29 -1-23 -5-24 -5-19 -10-17 -6-17 -10-12 -4-14 -2-12 0-17 -1-8 -7-5 -6-8 -16-6 -8-18 -12-17 -5-29 -8-28Z','#72977a')+line('m-4-25 2-1m-5 13 4-2m7-1 3 1','#a3b58a',1)],
 ['spruce',path('M-1.6 1v-17h3V1Z','#846f56')+path('M1-52 -6-34 -4-35 -11-22 -7-23 -14-8 -3-10 0-7 13-8 6-20 10-18 4-33 6-31Z','#547d61')+path('M1-52 0-33 -3-28 -2-20 -7-15 -5-13 -13-8 -7-23 -11-22 -4-35 -6-34Z','#86a375')],
 ['beech',`<ellipse cx="3" cy="1" rx="16" ry="5" fill="#6a7752" opacity=".15"/>`+path('M-2 1v-22l-6-6 2-1 6 6 5-8 2 1-5 11V1Z','#897553')+path('M-11-13q-13-3-8-14-3-9 5-12 4-13 16-9 10-2 14 9 10 2 7 12 5 12-7 15-8 6-15 0Z','#78965c')+path('M-16-24q-7-8 3-13 2-12 13-9 7-1 10 5 0 7-8 7-4 7-11 5Z','#a0b777')+line('m-12-23 6 1m8 6q6 1 10-3','#c0c98c',1.5)],
 ['rock',path('M-12 1 -8-6 3-9 11-3 12 1 3 4Z','#9b9e89')+path('m-12 1 4-7 11-3-2 6Z','#c7c5a9')+line('m3 0 4-2','#b1b49b',1)],

];
const defs=`<defs>
 <linearGradient id="lv-earth" x2=".62" y2="1"><stop stop-color="#c0d39e"/><stop offset=".44" stop-color="#cfdaa7"/><stop offset="1" stop-color="#b6c993"/></linearGradient>
 <linearGradient id="lv-grass" x2=".3" y2="1"><stop stop-color="#d4d99f"/><stop offset=".55" stop-color="#b6c88b"/><stop offset="1" stop-color="#98b681"/></linearGradient>
 <linearGradient id="lv-limestone" x2=".9" y2="1"><stop stop-color="#dad3b0"/><stop offset=".45" stop-color="#b5b8a1"/><stop offset="1" stop-color="#93a596"/></linearGradient>
 <linearGradient id="lv-water" x2=".6" y2="1"><stop stop-color="#9dcfc3"/><stop offset="1" stop-color="#63a6a6"/></linearGradient>
 <pattern id="lv-paper" width="27" height="23" patternUnits="userSpaceOnUse"><circle cx="3" cy="5" r=".8" fill="#697142" opacity=".16"/><path d="m14 14 3-1" stroke="#fff7d6" opacity=".30"/></pattern>
 <pattern id="lv-hay" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(-21)"><path d="M0 2h13" stroke="#eff0bf" opacity=".65" stroke-width="2"/><path d="M5 4h3" stroke="#a5b477"/></pattern>
 ${shapes.map(([name,d])=>`<g id="lv-${name}">${d}</g>`).join('')}</defs>`;
const use=(id,x,y,k=1)=>`<use href="#lv-${id}" transform="translate(${x} ${y}) scale(${k})"/>`;
function hilltop(x,y,k){
 return at(x,y,k,path('M-105 1 -81-15 -63-24 -48-44 -34-39 -17-65 -8-64 13-98 21-89 25-70 37-60 47-39 64-33 76-18 102 1Z','#9bb0a3')+path('M13-98 7-71 14-65 7-43 24-55 31-45 28-32 58-12 77 1h25L76-18 64-33 47-39 37-60 25-70 21-89Z','#7f9b93')+path('M13-98 21-89 25-70 37-60 43-45 27-61 23-57 16-73 11-66 7-71-5-55-9-57-11-51-18-51-29-37-32-39-46-27-34-39-17-65-8-64Z','#f8f2d7')+path('M-48-44-34-39-43-35-48-37-61-23-63-24Z','#eae7ca')+line('m-43-20 7-8m8 9 11-10m42 6 11 8m15-3 8 7','#c0cdba',1.7));
}
// Each continuous limestone wall has its own irregular lip and foot. Its bedding
// runs along the valley, while broken vertical faces catch light individually.
function cliff(points){
 const top=points.map(([x,y])=>[x,y]),foot=points.map(([, ,x,y])=>[x,y]);
 const coord=points=>points.map(([x,y])=>x+','+y).join(' ');
 let d=`<polygon points="${coord([...top,...foot.slice().reverse()])}" fill="url(#lv-limestone)"/>`;
 for(let i=0;i<points.length-1;i++){
  const [x,y,u,v]=points[i], [a,b,c,e]=points[i+1],t=[.46,.62,.74,.38,.58][i%5];
  d+=path(`M${x} ${y} L${a} ${b} ${c} ${e} ${u+(c-u)*t} ${v+(e-v)*t}Z`,['#a8b09c','#c4c6aa','#929f91','#cdd0b1','#a6b19c'][i%5]);
  d+=line(`M${x+1} ${y+2}Q${x+3} ${(y+v)/2} ${u} ${v-2}`,'#82958a',1.3,.63);
  for(let j=0;j<3;j++){
   const t=.22+j*.23, x1=x*(1-t)+u*t, y1=y*(1-t)+v*t, x2=a*(1-t)+c*t, y2=b*(1-t)+e*t;
   const len=[.43,.7,.52][(i+j)%3];
   d+=line(`M${x1+(x2-x1)*.09} ${y1+(y2-y1)*.09}q${(x2-x1)*.25} ${(y2-y1)*.25+3} ${(x2-x1)*len} ${(y2-y1)*len}`,'#e4e0bf',j===0?2:1.2,.76);
  }
 }
 return d+line('M'+coord(top),'#c0cb9b',6)+line('M'+coord(top),'#e3e1b6',1.5);
}
const valleyStream='M545-14C544 27 498 43 501 82S554 151 545 194S489 252 500 285Q512 310 515 327C520 359 549 384 542 420S493 462 492 498S555 545 544 588S498 639 507 675S542 731 528 781';
const westWall=[
 [-24,-14,-7,59],[53,12,64,60],[96,-4,113,58],[140,18,154,70],[194,25,214,83],[235,51,262,105],
 [253,69,281,116],[249,96,281,135],[269,113,303,151],[265,138,300,179],[286,164,315,202],
 [283,184,318,228],[297,199,330,249],[302,221,332,277],[306,238,336,297],[306,252,339,315],
 [298,246,331,329],[287,237,319,338],[271,244,312,346],[264,260,304,350],[253,274,286,366],
 [258,297,291,384],[246,318,279,397],[249,342,284,419],[235,361,270,437],[233,389,270,459],
 [220,403,259,473],[235,424,272,489],[230,449,268,510],[245,464,278,526],[244,480,281,545],
 [261,493,291,556],[264,517,296,574],[274,535,304,584],[274,559,308,603],[295,578,316,610]];
const eastWall=[
 [959,39,938,83],[886,55,859,101],[851,48,819,97],[815,70,788,118],[776,75,743,122],
 [750,96,716,141],[718,99,686,149],[700,124,663,170],[686,131,650,185],[668,151,638,197],
 [635,163,612,208],[626,180,604,220],[607,184,583,230],[598,205,576,246],[584,222,566,254],
 [584,240,566,267],[577,253,563,276]];
const lowerEastWall=[
 [940,351,930,415],[877,357,864,423],[864,372,842,436],[822,377,805,451],[801,397,777,466],
 [766,403,744,474],[745,422,728,486],[728,426,711,499],[707,458,690,514],[691,458,670,523],
 [669,478,650,534],[653,490,631,547],[639,512,617,563],[618,527,599,575],[621,553,601,595],
 [609,573,589,609],[611,588,592,624],[596,610,581,641],[595,632,577,658],[580,653,564,672]];
const shelf=(points,edge)=>path('M'+points.map(([x,y])=>x+' '+y).join(' L')+edge,'url(#lv-grass)');
const westShelf=shelf(westWall,' L215 627 162 659 70 673 -10 710 -30 703Z');
const eastShelf=shelf(eastWall,' L611 298 936 340 959 339Z');
const lowerShelf=shelf(lowerEastWall,' L605 722 966 820Z');
function meadow(d,color,hatch=false){
 return path(d,color)+(hatch?path(d,'url(#lv-hay)'):'')+line(d,'#d5d6a2',2,.83);
}
function fence(points){
 const d='M'+points.map(([x,y])=>x+' '+y).join(' L');
 return line(d,'#927e59',2.3)+`<g transform="translate(0 -4)">${line(d,'#b8a17b',2)}</g>`+
  points.map(([x,y])=>line(`M${x} ${y+2}l-.6-10`,'#8e7756',2.2)).join('');
}
function pool(d,ripples){
 return path(d,'#c9d9b4')+line(d,'#dfe1b9',5)+path(d,'url(#lv-water)')+line(ripples,'#daf0db',1.6);
}
function staubbach(){
 // A hanging valley feeds the cataract. It breaks into narrow ribbons as it
 // falls past the concave cliff, then turns into a shallow tributary below.
 const feeder='M163 184Q184 190 192 207T219 226Q242 227 260 243T293 246';
 const brook='M309 335Q317 348 339 344T368 333Q393 320 421 308T502 297';
 return line(brook,'#dbe3bb',9)+line(brook,'#94c5bc',5)+line(feeder,'#d8dfb3',6)+line(feeder,'#98c4b8',3.4)
  +path('M281 239 293 244 300 248 309 248 307 272 311 286 312 310 318 327 305 335 296 331 298 314 294 300 295 282 289 271 290 253Z','#9cbfba')
  +path('M286 242q6 3 12 3l4 2-1 16 4 18-1 17 4 16 2 15-10 3 1-17-4-15 1-16-4-15 1-17Z','#eff1d9')
  +line('M296 248q4 12 1 18l5 17-1 17 4 14m0 6 2 8','#ffffff',2.2)
  +line('M306 255l-1 17 3 12m-1 17 4 12m0 7 3 6','#dcebd6',1.6)
  +pool('M286 336q3-8 14-8l10-4q14 0 23 7 3 5-5 9-12 5-23 3-14 1-19-7Z','m8 0q8 4 19 2m1-5 9-2')
  +path('M295 332q-5-7 1-7 2-8 6-2 2-12 8-4 5-3 5 6 9-4 9 4-10 8-29 3Z','#e0ecd7')
  +line('m292 322-2-3m24-6 1-3m5 12 3-3','#eef5dd',1.8)
  +use('rock',289,339,.47)+use('rock',327,340,.44)+use('rock',331,337,.27)
  +line('m292 343 6 1m21-2 6-2','#e6edd2',1.6);
}
function pastureDetails(){
 const tufts=[[-2,1,1],[7,-2,.67],[14,2,.8],[19,-3,.53]];
 const patches=[[58,101,.85],[168,111,.7],[201,250,.8],[88,407,.7],[331,412,.85],[193,529,.74],[466,256,.67],[380,527,.83],[587,683,.72],[660,408,.96],[797,439,.87],[611,107,.85],[741,161,.75],[330,127,.83],[463,67,.86],[396,699,.73],[356,564,.7],[469,590,.63],[278,592,.75]];
 const grass=tufts.map(([x,y,k])=>at(x,y,k,line('M-4-2q3-1 4 2l1-5m0 5 3-2','#90a572',1.35))).join('');
 const reeds=[[553,499],[558,496],[574,466],[568,466],[494,484],[540,675],[532,418],[532,420]];
 return patches.map(([x,y,k])=>at(x,y,k,grass)).join('')+
  reeds.map(([x,y],i)=>at(x,y,.65+(i%3)*.11,line('m-5 0-2-5m4 5-1-10m3 10 2-9m0 9 4-5','#839c74',1.5)+line('m-4-8-1-3m8 4 1-3','#a48c62',2))).join('');
}
function ravine(){
 const gorge='M352 510Q363 512 369 519L379 523 381 533 397 536 407 550 418 555';
 return path('M349 509 368 496 382 504 394 508 401 521 416 528 425 543 417 553 402 546 393 535 377 532 366 518Z','#b8bba0')
  +path('M349 509 366 508 375 514 387 517 386 523 405 534 411 543 421 551 416 557 400 550 388 538 376 534 362 517Z','#879d90')
  +line(gorge,'#647c76',6)+line(gorge,'#a3d1c8',3)+line('m373 521 6 4 2 8 11 2m11 8 4 6','#f2efd3',2.4)
  +line('M414 554q13 12 25 3t24-3q21 12 39-10t17-9','#9fc6b5',3);
}

const corridor=pilotBoard.flatMap(n=>n.next.flatMap(to=>pilotRoute(n.id,to)));
const clear=(x,y,r)=>corridor.every(p=>Math.hypot(x-p.x,y-p.y)>r);
// A fixed seed keeps the same small clearings between towns on every visit.
function vegetation(){
 let seed=1847;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const plants=[];
 const belts=[
  [44,56,124,65,52,.64],[165,50,106,44,27,.58],[351,58,106,71,38,.54],
  [42,210,43,87,28,.75],[23,366,46,81,32,.78],[176,327,32,41,12,.52],
  [199,414,29,72,16,.55],[36,618,63,73,30,.8],[302,689,48,37,11,.68],
  [605,67,48,59,30,.54],[766,70,111,65,52,.65],[881,202,42,108,50,.8],
  [875,386,41,47,22,.71],[821,549,115,76,63,.69],[677,594,47,76,34,.65],
  [867,707,61,66,41,.87],[454,718,28,51,16,.5],[566,386,11,34,6,.45],
 ];
 for(const [cx,cy,rx,ry,count,k] of belts){
  for(let i=0;i<count;i++){
   const angle=random()*2*Math.PI,r=Math.sqrt(random()),x=Math.round(cx+Math.cos(angle)*r*rx),y=Math.round(cy+Math.sin(angle)*r*ry);
   const size=+(k*(.64+random()*.65)).toFixed(2),kind=random();
   if(!clear(x,y-12*size,35))continue;
   const d=kind<.48?use('fir',x,y,size):kind<.66?use('spruce',x,y,size):kind<.84?pilotAsset('larch',x,y,size*.80):use('beech',x,y,size*.90);
   plants.push({y,d});
  }
 }
 return plants.sort((a,b)=>a.y-b.y).map(p=>p.d).join('');
}
const meadowParcels=[
 ['M8 456Q36 437 63 444l29 21-17 29-50 14-21-24Z','#bcc98d',true],
 ['M15 518 78 504l41 17-2 37-48 22-54-22Z','#d0ca8b',true],
 ['M173 275q24-19 52-18l10 25-21 28-39 7-12-16Z','#c7d297',false],
 ['M153 352q22-21 58-22l11 24-17 20-37 12-21-17Z','#c6cf92',true],
 ['M329 467q16-26 45-31l20 13-12 25-39 17Z','#c6cf91',false],
 ['M585 351q26-24 73-22l23 23-21 31-58 11-18-15Z','#cad49b',true],
 ['M673 360q37-23 75-18l38 25-18 30-50 17-45-16Z','#bfce91',false],
 ['M602 408q45-21 64-18l26 27-18 21-48 17-29-21Z','#c8cb89',true],
 ['M629 284q38-18 66-13l24 30-18 23-55 8-24-21Z','#c6ce8b',false],
 ['M352 604q18-20 46-21l15 19-18 24-37-5Z','#c4cb92',false],
];
const scree=[[331,362,.7],[304,371,.52],[288,407,.52],[295,443,.46],[281,481,.65],[287,513,.46],
 [570,248,.5],[618,186,.45],[653,179,.62],[666,531,.55],[641,558,.78],[623,570,.51],[602,631,.78],
 [522,458,.44],[529,455,.32],[554,599,.46],[557,596,.32],[293,338,.47],[324,343,.35]];
export function pilotTerrain(){
 let d=defs+'<rect width="900" height="760" fill="url(#lv-earth)"/>';
 // The broad U-shaped floor is continuous beneath the river and all junctions.
 d+=path('M325-10Q379 46 363 122T387 239Q391 295 364 353T346 462Q350 517 337 572T349 670Q359 700 335 772H606Q577 728 596 669T606 557Q608 497 657 426T648 318Q609 267 639 181T656-10Z','#dbdeab');
 d+=path('M405-4q44 65 15 120t-9 129q15 57-2 99t-5 104q-1 69-29 134t4 178h118q-19-82 5-136t-5-130q-18-57 9-110t-9-119q-20-61 10-110t7-116Q489 20 505-4Z','#c5d49e');
 d+=path('M511 0q-64 34-39 104t15 105q-26 76-4 127t30 76q4 36-26 75t17 93q16 22-13 71t5 109h53q-32-69 0-122t-4-89q-43-49-12-88t26-70q-2-30-29-76t-1-99q50-73 14-124T556 0Z','#b8cda1');
 d+=westShelf+cliff(westWall)+eastShelf+cliff(eastWall)+lowerShelf+cliff(lowerEastWall);
 d+=path('M-5 79q94-35 167 2t65 43q-96-23-148 3T-5 159Z','#a7bf87');
 d+=path('M-18 406q68-37 139-28t91 34q-85-15-144 12T-18 446Z','#afc58d');
 d+=path('M648 183q98-62 155-66t106-31v22q-92 48-137 42t-124 42Z','#acc28b');
 d+=path('M635 599q56-45 103-62t110-70q31-23 62-25v46q-69 27-111 65t-95 47-69 31Z','#a4bb84');
 d+=meadowParcels.map(([shape,col,hatch])=>meadow(shape,col,hatch)).join('');
 d+=line(valleyStream,'#a4bb91',27)+line(valleyStream,'#dce0b7',23)+line(valleyStream,'url(#lv-water)',17);
 d+=line('M536 8q-16 14-24 30m-3 5-5 13m1 41q5 19 19 32m13 31q6 10 3 20m-33 62q-10 19-8 30m35 112q9 17 5 29m-44 77q-5 20 9 34m37 52q5 13-2 24m-32 73q-4 17 6 29m8 22 5 13','#d3e8ce',2.1);
 d+=pool('M500 486q10-15 18-14 12-7 32-5 16-5 25 0t1 13q-2 10-14 14t-14 12q-7 6-22 2t-23-10Z','m12 1q9 3 18 0m5-8q13 2 22-3m-29 21 11-1');
 d+=line('m516 501 7-2m34-6 6-3m6-17 6-2','#88b3a8',2);
 d+=staubbach()+ravine()+pastureDetails();
 // Snow above the southern headwall and the shadowed, forested lower spurs.
 d+=path('M-12 711q48-43 83-33t65-12q42-29 91-2t75 64q25 25 71 32H-12Z','#a1b599');
 d+=hilltop(67,766,1.42)+hilltop(188,790,1.39)+hilltop(270,783,.83);
 d+=path('M570 763q29-37 51-51 41-24 61-44t58-19q48-5 86-33t95-22v172Z','#a5b7a0');
 d+=hilltop(730,784,1.47)+hilltop(850,757,1.66)+hilltop(930,776,1.28);
 d+=scree.map(([x,y,s])=>use('rock',x,y,s)).join('');
 d+=fence([[8,512],[27,509],[45,505],[63,502],[80,500]])+fence([[686,399],[705,406],[724,411],[744,406],[765,398]])+
  fence([[178,317],[193,312],[208,308],[222,299]])+fence([[351,494],[364,489],[376,482]]);
 d+=vegetation();
 for(const [x,y,k] of [[46,485,.71],[68,474,.51],[708,382,.68],[730,375,.48],[367,461,.5]])d+=pilotAsset('cow',x,y,k);
 for(const [x,y,k] of [[38,498,.56],[80,482,.47],[193,288,.52],[331,421,.65],[355,471,.48],[714,391,.6],[745,386,.52],[610,369,.46],[363,619,.53],[564,486,.42],[221,573,.46]])d+=pilotAsset('flowers',x,y,k);
 return '<g data-terrain="lauterbrunnen">'+d+'<rect width="900" height="760" fill="url(#lv-paper)" pointer-events="none"/></g>';
}
