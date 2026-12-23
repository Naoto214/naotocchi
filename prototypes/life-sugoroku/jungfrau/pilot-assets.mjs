// Summer scenery on the same oblique ground plane as the Japan board.
// Sizes are visible width × height above ground at scale 1. Origin (0,0)
// is centered between the feet/walls. Shadows extend 3–6 units below it.
// The suspended cabin uses its underside as its anchor.
export const pilotAssetSizes = Object.freeze({
  chalet:[76,59], farmhouse:[90,62], church:[80,102], station:[96,57],
  train:[95,39], mast:[45,95], cabin:[36,44], hut:[60,41], deck:[66,34],
  cow:[44,28], flowers:[22,15], larch:[34,61], fir:[40,63],
});

const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
const line=(stroke,width,d)=>`<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const oval=(fill,x,y,rx,ry)=>`<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const shade=(rx,ry)=>`<ellipse cx="3" cy="1" rx="${rx}" ry="${ry}" fill="#465942" opacity=".16"/>`;
const ivory='#f0dfba', timber='#795941', sunwood='#bb9168', darkwood='#664f40';
const glass='#7d9e9c', reveal='#567a79', slate='#5a7270', iron='#657574';

function shutters(x,y){
  return `<g transform="translate(${x} ${y})">`+
    path('#718568','M-2-1h-4V9h4zM8-1h4V9H8z')+
    path(reveal,'M-1-1h8v11h-8z')+path('#bed3c6','M0 0h5v8H0z')+
    line(ivory,1,'M3 0v8M0 4h5')+'</g>';
}
function flowerBox(x,y){
  return `<g transform="translate(${x} ${y})">`+
    path('#796a43','M-6 0H7l-1 3H-5z')+path('#789366','M-6 0q2-7 5-2 4-6 7 2z')+
    oval('#ca7065',-4,-2,1.8,1.5)+oval('#d78472',2,-2.8,2,1.8)+'</g>';
}

const chalet=shade(34,5)+
  path('#bdad8f','M20-32l12 5V-4L20 0z')+path(ivory,'M-27-32h47V0h-47z')+
  path(sunwood,'M-28-34l23-17 26 17v15h-49z')+
  path('#946c4e','M21-34l12 4v15l-12-4z')+line('#966e50',1,'M-26-29h45m-45 4h45')+
  path('#b69b7e','M10-45v-12h7v17z')+path('#806e5f','M9-56l7-3 4 2-2 3h-9z')+
  path('#9e7359','M-38-30l32-25 18 2 26 23-15 5-29-21-26 20z')+
  path('#b78b69','M-38-30l32-25 29 25-3 3-26-20-27 21z')+
  line(darkwood,2,'M-36-29l30-23 28 23 14-3')+
  shutters(-17,-28)+shutters(3,-28)+shutters(-18,-14)+
  path(timber,'M3-14h9V0H3z')+path('#d2c6aa','M1-1h13l2 2H0z')+
  path('#926a4d','M-31-17h54v4h-54z')+line(timber,1.9,'M-29-24h49m-47 1v6m5-6v6m6-6v6m6-6v6m6-6v6m6-6v6m6-6v6m6-6v6')+
  flowerBox(-13,-21)+flowerBox(8,-21);

const farmhouse=shade(41,5)+
  path('#a78460','M-36-30l49-5v34l-49 1z')+path('#8d7054','M13-35l25 6v26L13-1z')+
  path(ivory,'M-36-17l49-4v20l-49 1z')+
  path(sunwood,'M-33-32l19-19 27 16v14l-46 4z')+
  path('#857563','M18-51v-10l7-1v15z')+
  path('#687f7b','M-45-28l28-29 35-2 27 25-29 6-32-18-22 22z')+
  path('#82938b','M-45-28l28-29 33 29-4 3-28-21-22 22z')+
  line('#9da99a',1.2,'M-6-52l22 20 22-4m-16-9 10 9')+
  line(timber,2,'M-34-17l47-4m-44 4V0m19-18v17m22-20v20m-19-17L9-2')+
  shutters(-24,-14)+shutters(-24,-32)+shutters(-6,-34)+
  path('#665741','M18-21l16 4v14L18-1z')+line('#b5936b',1.4,'M26-17v15m-6-15 12 13')+
  path(timber,'M-36-19l50-5v4l-50 5z')+line('#805f45',1.7,'M-35-25l47-5m-43 5v6m6-6v5m6-6v5m6-6v5m6-6v5m6-6v5m6-6v5')+
  flowerBox(-22,-24);

const church=shade(35,5)+
  path('#d0c19e','M-7-31l27-4 17 9v21L0 0z')+
  path('#efdfb8','M-11-28l29-4v28L-11-1z')+
  path('#728582','M-17-28L-1-45l27 1 14 18-23 3-18-12-12 11z')+
  path('#536d69','M-1-45l27 1 14 18-23 3z')+
  path('#f3e6c5','M-29-56l17-2v56l-17-1z')+path('#c9bb99','M-12-58l9 4v48l-9 4z')+
  path('#637c76','M-33-55q6-6 3-12-3-8 4-13l6-6 5 6q12 8 6 16-2 5 5 10l-9 3z')+
  path('#87988b','M-32-56q7-7 3-12-2-8 5-12l4-5q-3 11 1 16 2 6-3 15z')+
  line('#626e61',1.7,'M-20-85v-15m-3 5h6')+oval('#c2a373',-20,-85,2.6,2.6)+
  oval('#88775b',-21,-43,5.3,6)+oval('#f4e9c9',-21,-43,4.2,4.8)+line('#786f5a',1.1,'M-21-46v3l3 1')+
  path(reveal,'M-25-2v-11q4-7 8 0v11zM-5-12v-9q3-6 6 0v9zM7-14v-9q3-6 6 0v9zM24-12v-7q2-4 4 0v8z')+
  line('#dfcca8',1.2,'M-2-23v11m12-14v12');

const station=shade(45,5)+
  path('#bba88a','M-47-4l77-6 18 5L-31 2z')+
  path(ivory,'M-31-34l45-4v32l-45 3z')+path('#c6b698','M14-38l18 7v21L14-6z')+
  path('#758a81','M-40-32l17-21 36-4 24 20-21 5-36-12-13 16z')+
  path(slate,'M-23-53l36-4 24 20-21 5z')+
  shutters(-23,-31)+shutters(-5,-33)+
  path(glass,'M-21-15l8-1v12l-8 1zM-6-17l8-1v12l-8 1zM19-24l7 2v8l-7-2z')+
  path('#b8a47e','M-43-17l63-7 12 6-65 8z')+
  line(timber,2,'M-42-16v12m17-13v12m24-14v11m24-14v11')+
  path('#f7e8cb','M-17-22l25-2v5l-25 2z')+path('#ae5545','M-14-21l6-.5v2l-6 .5z')+
  line('#726958',1,'M-5-20l10-1');

const train=shade(44,4)+
  path('#59665c','M-46-5l76-7 17 5-77 8z')+
  line('#bcaf8d',1.5,'M-45-4l75-6m-61 9 77-6')+
  oval('#47524e',-29,-5,4,4.6)+oval('#47524e',-6,-7,4,4.5)+oval('#47524e',26,-9,4,4.2)+
  path('#bd584a','M-44-26l71-7v19l-71 7z')+path('#9f4940','M27-33l14 6v14l-14-1z')+
  path('#c2bdae','M-45-26l10-7 65-6 12 9-15 2z')+
  path('#e7ddc5','M-44-15l71-7v4l-71 7z')+path('#e0d3b7','M27-22l14 2v4l-14-2z')+
  Array.from({length:7},(_,i)=>path(i===2?'#a9c5bb':reveal,`M${-39+i*9} ${-24-i*.9}l6-.6v7l-6 .6z`)).join('')+
  path(glass,'M30-29l8 3v5l-8-2z')+oval('#f5de9d',37,-16,2,1.5)+
  line('#6d6f5c',1.2,'M-10-32l7-5 7 2-5 4');

const mast=shade(16,3)+path('#a29e82','M-11-3l15-2 7 4-16 2z')+
  path('#80918a','M-8-3l7-87 5-1 5 87-4 1-3-61-6 62z')+
  line('#647b72',1.8,'M-5-13l10-12-9-12 8-12-6-13 5-12')+
  path('#647b72','M-21-90l40-5 3 4-41 5z')+oval('#495f5a',-15,-88,3,3)+oval('#495f5a',17,-92,3,3);

const cabin=line(iron,2.3,'M1-43h5l-2 6-5 3v5')+path('#a54c43','M-17-22l4-6 19-2 11 5v15l-6 8-21 2-7-6z')+
  path('#c65e4d','M-16-21l23-2v18l-20 2-3-4z')+
  path('#6e8a8a','M-18-22l5-7 20-2 11 5-11 5z')+path('#b8d4ca','M-13-19l8-1v9l-8 1zM-2-20l8-.8v9l-8 1z')+
  path('#88aaa2','M9-21l6-2v8l-6 3z')+line('#ebce9f',1.5,'M-13-7l20-2');

const hut=shade(28,4)+path(ivory,'M-24-19l33-5v22L-24 0z')+path('#baab8d','M9-24l17 4v16L9-2z')+
  path('#a67a60','M-31-19l15-19 25-3 20 17-18 5-26-10-11 13z')+
  path('#795f53','M-16-38l25-3 20 17-18 5z')+shutters(-19,-16)+
  path(timber,'M0-19l7-1v18l-7 1z')+line('#ad8261',1.8,'M13-16l10 3m-10 2 10 3');

const deck=shade(31,4)+line(timber,3.5,'M-26-12v10m42-14v13m11-20v14')+
  path(sunwood,'M-33-15l48-8 18 6-48 10z')+path(timber,'M-33-15l18 8v4l-18-8zM-15-7l48-10v4l-48 10z')+
  line('#937555',1,'M-22-17l18 8m-8-10 18 8m-8-10 18 8')+
  line(iron,1.8,'M-32-15v-10l47-8 17 6v10m-17-16v10m-24-6v10')+
  line('#71847c',2,'M7-19v-9l5-3m-5 2-2 5')+path('#536e70','M7-34l9-3 1 4-9 3z');

const cow=shade(19,3)+line('#8b765c',2,'M-13-17q-7-2-7 8l-2 1')+
  path('#ab8c6a','M-14-9l3 1v7h-3zM8-10l4-1v8l-3 2z')+
  path('#eee1bf','M-17-18q5-4 11-3l14 1 6 7-5 7-5-1-1 7h-3v-8l-11-1-2 9h-3v-9q-4-4-1-9z')+
  path('#80624c','M-14-18q5-4 10-2l-1 6-5 3-5-2zM2-20l6 1 4 3-3 5-6 1-3-5z')+
  path('#b39773','M11-16l6 1 5 7-1 5-7 1-6-6z')+
  path('#e9d7b2','M11-13q-5 0-6-6l5 3zM16-13q5-2 4-7l-4 5z')+
  path('#805f4b','M12-15l-7-2q1 5 6 5z')+oval('#69584a',15.5,-10,.9,1)+oval('#d5ad93',18,-5,3.8,2)+
  path('#c29b5f','M9-6h3l2 4-5 1z');

const flowers=line('#789569',1.3,'M-7 0l-1-7m9 7-1-11m5 11 3-6M-6-1l-4-2m12 1 3-2')+
  oval('#f3de99',-8,-8,2.3,1.8)+oval('#e8c777',0,-12,2.2,2)+oval('#e1a299',8,-7,2,1.6);
const fir=shade(16,4)+path(timber,'M-2-20h4V0h-4z')+
  path('#456956','M0-63l-10 19h5l-11 17h6l-11 16q17 6 41-1L9-29h6L5-45h4z')+
  path('#75926b','M0-63l-10 19h5l-11 17h6l-11 16 14-3 9-6-7 1 7-12-5 2 5-13-4 1z')+
  line('#93a67c',1.2,'M-12-24l5-2m-6 11 8-2');
const larch=shade(13,3)+path('#977957','M-1-49h2l1 49h-4z')+
  path('#82975f','M0-61q0 11 7 15l-4 1q4 7 10 9l-6 1q3 8 10 11l-6 1 7 7q-15 8-35 1l8-9-5 1 9-10-6 1 9-12-4 1z')+
  path('#a3ad70','M0-60l-6 16 4-1-9 12 6-1-9 11 6-1-9 9q8 2 15-2l-1-7 4-6-5 1 5-10-4 1z')+
  line('#9c845e',1.2,'M0-13v-31m0 21-6-4m6 0 5-4');

const pieces={chalet,farmhouse,church,station,train,mast,cabin,hut,deck,cow,flowers,larch,fir};
export function pilotAssetDefs(){
  return '<defs>'+Object.entries(pieces).map(([name,art])=>`<g id="jf-pilot-${name}">${art}</g>`).join('')+'</defs>';
}
export function pilotAsset(name,x,y,scale=1){
  if(!Object.hasOwn(pieces,name))throw new RangeError('Unknown Jungfrau scenery: '+name);
  return `<use data-scenery="${name}" href="#jf-pilot-${name}" transform="translate(${x} ${y}) scale(${scale})"/>`;
}

// Doorsteps lead onto the neighboring plaza, track or path. Village buildings
// are depth-sorted by their footing so distant roofs sit behind nearer walls.
const landmarks = [
  // Lauterbrunnen station and the upper Grütschalp terminus.
  ['station',390,206,.74], ['train',452,225,.64],
  ['hut',161,147,.71], ['deck',212,145,.54], ['cabin',259,198,.51],
  // Winteregg and the village of Mürren.
  ['hut',72,282,.76], ['farmhouse',183,285,.54],
  ['church',64,392,.75], ['farmhouse',188,382,.67],
  ['chalet',182,420,.81], ['chalet',82,440,.61],
  // Gimmelwald and the lower cable terminal.
  ['farmhouse',120,563,.78], ['chalet',228,553,.67],
  ['cabin',277,623,.48], ['station',365,635,.68],
  ['hut',316,681,.56],
  // Riverside lookout, rack railway and Wengen village.
  ['deck',459,430,.55], ['station',611,271,.70],
  ['station',700,190,.59], ['hut',761,188,.57],
  ['farmhouse',707,319,.76], ['chalet',833,292,.74],
  ['chalet',844,337,.76], ['hut',745,345,.50],
];

export function pilotLandmarks(){
  const paths=[
    'M391 204l4 12m-234-70 21 13m33-14-14 13',
    'M72 282q20 7 26 11m86-8q-22 8-42 9',
    'M64 392q6 16 22 20t40 12m62-42q-12 14-10 23m5 15-28 8m-73 12 39-8',
    'M120 563q23 15 48 10m60-20q-8 13-24 18',
    'M365 635v13m-49 33q16-11 31-17',
    'M460 431q-7 12-27 13m178-173 3 10m86-91 12 15m49-17-24 18',
    'M707 319q18 5 28 14t46-9m53-32-25 14m36 31q-15-9-32-10m-68 18 28-13',
  ];
  // Siding occupies its own platform, at the angle of the parked carriage.
  const siding=line('#ab9c7f',8,'M415 226l75-8')+
    line('#88775e',5,'M415 225l75-8')+
    '<path d="M415 225l75-8" stroke="#c5b599" stroke-width="7" stroke-dasharray="2 4"/>'+
    line('#695f53',1.2,'M415 222l75-8m-75 14 75-8');
  const access=paths.map(d=>line('#c7b493',6,d)+line('#e1d2b2',4,d)).join('');
  return pilotAssetDefs()+'<g class="pilot-landmarks" pointer-events="none">'+
    access+siding+[...landmarks].sort((a,b)=>a[2]-b[2]).map(props=>pilotAsset(...props)).join('')+'</g>';
}
