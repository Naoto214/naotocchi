import {roadSurface,railSurface,cableSurface} from '../board-transport-art.mjs';
import {board,transport} from './board-data.mjs';
import {pilotBoard,pilotRoute,pilotRoads} from './pilot-routes.mjs';

export const fullWidth = 2600;
export const fullHeight = 1600;
export const pilotOrigin = Object.freeze({x:360,y:500});

const outsideCenters = {
  0:[595,150],1:[485,120],2:[365,185],3:[415,280],4:[555,350],
  5:[770,265],6:[925,300],7:[655,445],8:[775,490],9:[765,588],
  22:[1340,665],23:[1360,525],24:[1470,605],25:[1510,737],26:[1560,855],
  27:[1500,1020],28:[1575,1135],29:[1705,1220],30:[1690,1430],
  31:[1840,1045],32:[1910,900],33:[1980,755],34:[2145,720],35:[2260,625],
  36:[2190,495],37:[2310,395],38:[2210,295],39:[1995,235],40:[2050,405],
  41:[1925,520],42:[2310,850],43:[1965,630],44:[1785,575],45:[1625,465],
  46:[1425,395],47:[1050,130],
};
const pilotIds = new Set(pilotBoard.map(n=>n.id));
function translate(p){return {x:p.x+pilotOrigin.x,y:p.y+pilotOrigin.y};}
export const fullBoard=board.map(stop=>{
  const center=pilotIds.has(stop.id)
    ? translate(pilotBoard.find(n=>n.id===stop.id))
    : {x:outsideCenters[stop.id][0],y:outsideCenters[stop.id][1]};
  return {...stop,...center,anchor:{...center},next:[...stop.next]};
});

// A physical path is recorded once, including paths reused in reverse during
// a return trip. Entries with no intermediate bend are direct cable spans.
const ways = {
  '0-1':[[555,138],[521,120]], '1-2':[[452,123],[405,163],[378,166]],
  '2-3':[[357,219],[380,234],[395,263]], '3-4':[[447,292],[483,289],[520,320]],
  '4-5':[[583,316],[628,302],[669,305],[719,274]], '5-6':[[800,256],[841,243],[891,265]],
  '4-7':[[580,384],[606,394],[618,421]], '7-8':[[681,459],[724,453],[754,468]],
  '8-9':[[758,519],[745,541],[760,560]], '9-10':[[762,618],[735,651],[741,697]],
  '21-22':[], '21-27':[[1192,872],[1248,897],[1282,943],[1345,953],[1414,1004]],
  '22-23':[[1325,617],[1309,593],[1323,559]], '22-24':[[1371,632],[1413,640],[1444,616]],
  '24-25':[[1496,629],[1472,661],[1481,698]], '25-26':[[1545,765],[1536,805],[1563,829]],
  '26-27':[[1554,902],[1523,929],[1531,970]], '27-28':[[1512,1061],[1542,1077],[1543,1109]],
  '28-29':[[1613,1148],[1629,1180],[1672,1189]], '29-30':[[1740,1254],[1798,1303],[1804,1342],[1752,1380]],
  '29-31':[[1724,1179],[1718,1142],[1778,1111],[1785,1072]],
  '31-32':[[1831,1011],[1844,978],[1889,952]], '32-33':[[1906,853],[1917,814],[1956,785]],
  '33-34':[[2016,746],[2042,726],[2091,734]], '34-35':[[2182,707],[2191,675],[2231,657]],
  '35-36':[], '36-37':[], '37-38':[],
  '38-39':[[2165,276],[2130,245],[2083,251],[2045,233]], '38-40':[[2177,320],[2143,353],[2112,354],[2077,381]],
  '39-40':[[1968,282],[2013,322],[1999,345],[2022,380]], '40-41':[[2044,445],[2015,461],[1969,470]],
  '41-42':[[1992,526],[2055,569],[2102,568],[2154,609],[2195,604],[2252,564],[2333,560],[2377,604],[2390,670],[2350,741],[2364,800]],
  '42-33':[[2261,865],[2197,846],[2150,850],[2107,806],[2035,797]],
  '33-43':[[1956,724],[1947,677]], '43-44':[[1919,625],[1877,602],[1823,604]],
  '44-45':[[1763,540],[1723,516],[1669,498]], '45-46':[[1587,450],[1549,415],[1481,421]],
  '46-8':[[1341,397],[1230,436],[1135,420],[1002,464],[876,459]],
  '8-4':[[740,507],[678,500],[614,483],[575,438],[548,398]],
  '4-47':[[543,307],[557,258],[609,238],[642,190],[688,157],[768,146],[859,163],[953,146]],
  '47-0':[[989,102],[872,99],[806,74],[719,94],[651,108]],
};

const round=n=>Number(n.toFixed(2));
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
function sampleWay(from,to,bends){
  const points=[fullBoard[from],...bends.map(([x,y])=>({x,y})),fullBoard[to]];
  const samples=[{x:points[0].x,y:points[0].y}];
  function appendStraight(end){
    const start=samples.at(-1);
    const steps=Math.ceil(distance(start,end)/5);
    for(let i=1;i<=steps;i++)samples.push(mix(start,end,i/steps));
  }
  for(let i=1;i<points.length-1;i++){
    const prev=points[i-1],bend=points[i],next=points[i+1];
    const before=mix(bend,prev,.3),after=mix(bend,next,.3);
    appendStraight(before);
    const steps=Math.ceil((distance(before,bend)+distance(bend,after))/5);
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      samples.push(mix(mix(before,bend,t),mix(bend,after,t),t));
    }
  }
  appendStraight(points.at(-1));
  return samples;
}
const physical=new Map();
for(const [id,bends] of Object.entries(ways)){
  const [from,to]=id.split('-').map(Number);
  physical.set(id,sampleWay(from,to,bends));
}
const trips = {
  '6-7':[['5-6','rail',true],['4-5','rail',true],['4-7','walk']],
  '23-24':[['22-23','walk',true],['22-24','walk']],
  '22-25':[['22-24','walk'],['24-25','walk']],
  '30-31':[['29-30','rail',true],['29-31','walk']],
  '42-43':[['42-33','walk'],['33-43','walk']],
  '46-47':[['46-8','rail'],['8-4','rail'],['4-47','walk']],
};
const journeys=new Map();
const routes=new Map();
const surfaces=new Map();
for(const n of fullBoard){
  for(const to of n.next){
    const key=n.id+'-'+to;
    let legs;
    if(pilotIds.has(n.id)&&pilotIds.has(to)){
      legs=[{mode:transport(n.id,to).mode,points:pilotRoute(n.id,to).map(translate)}];
    }else{
      const itinerary=trips[key]||[[key,transport(n.id,to).mode]];
      legs=itinerary.map(([way,mode,reverse])=>{
        const points=physical.get(way);
        if(!points)throw new Error('Missing Jungfrau route '+way);
        surfaces.set(way,{mode,points});
        return {mode,points:reverse?[...points].reverse():points};
      });
    }
    journeys.set(key,legs);
    routes.set(key,legs.flatMap((leg,index)=>index?leg.points.slice(1):leg.points));
  }
}
export function fullJourney(from,to){
  const parts=journeys.get(from+'-'+to);
  if(!parts)throw new RangeError('盤面にない経路です');
  return parts;
}
export function fullRoute(from,to){
  const points=routes.get(from+'-'+to);
  if(!points)throw new RangeError('盤面にない経路です');
  return points;
}
export const fullTransport=transport;

const renderers={walk:roadSurface,rail:railSurface,cable:cableSurface};
// Skip collinear samples when painting straight sections. Movement retains every
// sample so that the pawn travels at the same pace through curves and straights.
function paintPoints(points){
  return points.filter((p,i)=>{
    if(i===0||i===points.length-1)return true;
    const a=points[i-1],b=points[i+1];
    return Math.abs((p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x))>.00001;
  });
}
function tunnel(points){
  const d='M'+points.map(p=>round(p.x)+' '+round(p.y)).join('L');
  const ends=[points.find(p=>distance(points[0],p)>30),[...points].reverse().find(p=>distance(points.at(-1),p)>30)];
  const portals=ends.map(p=>`<g transform="translate(${round(p.x)} ${round(p.y)})"><path d="M-15 1v-8q0-16 15-16t15 16v8h-6v-8q0-10-9-10T-9-7v8z" fill="#969384" stroke="#665e54" stroke-width="1.4"/><path d="M-9 0v-7q0-10 9-10t9 10v7" fill="#545b59"/><path d="m-11 -16 4 3m7-9v5m10 1 -3 3" fill="none" stroke="#d2ccaf" stroke-width="1.6"/></g>`).join('');
  return `<path d="${d}" fill="none" stroke="#766f69" opacity=".83" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 8"/>`+portals;
}
function forkArrows(){
  return fullBoard.filter(n=>n.next.length>1&&n.id!==10).flatMap(n=>n.next.map(to=>{
    const pts=fullRoute(n.id,to);
    let i=1;
    while(i<pts.length-1&&distance(n,pts[i])<34)i++;
    const p=pts[i],prev=pts[i-1],angle=Math.atan2(p.y-prev.y,p.x-prev.x)*180/Math.PI;
    return `<path transform="translate(${round(p.x)} ${round(p.y)}) rotate(${round(angle)})" d="M-7 -2h7v-2l7 4 -7 4v-2h-7z" fill="#fff2ce" stroke="#736a52" stroke-width="1"/>`;
  })).join('');
}
// Bridge spans are measured along the same sampled way the pawn uses. The
// longer span at Zweilütschinen crosses the confluence on an oblique heading.
const crossings=[
  ['4-5',702,284,23],['32-33',1959,781,23],['46-8',851,467,48],
  ['4-47',753,148,30],['47-0',787,79,26],
];
function bridge(way,x,y,halfSpan){
  const {mode,points}=surfaces.get(way);
  const center={x,y};
  const span=points.filter(p=>distance(center,p)<=halfSpan+2);
  const d='M'+span.map(p=>round(p.x)+' '+round(p.y)).join('L');
  const rail=mode==='rail',width=rail?25:29;
  const band=(color,size,extra='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${size}" stroke-linejoin="round" ${extra}/>`;
  return `<g data-bridge="${way}" aria-label="${rail?'鉄道橋':'歩道橋'}">`
    +band('#756747',width+3,'transform="translate(1 3)" opacity=".52"')
    +band(rail?'#7f8c88':'#896749',width+2)
    +band(rail?'#c2c6b9':'#cba778',width-2)
    +(rail?railSurface(span):band('#a88460',width-4,'stroke-dasharray="1 5"'))
    +'</g>';
}
let roads;
export function fullRoads(){
  if(roads)return roads;
  const layers=mode=>[...surfaces.entries()].filter(([,s])=>s.mode===mode)
    .map(([way,s])=>`<g data-full-way="${way}" data-mode="${mode}">${(way==='29-30'?tunnel:renderers[mode])(paintPoints(s.points))}</g>`).join('');
  const aprons=fullBoard.filter(n=>!pilotIds.has(n.id)).map(n=>{
    const station=/駅|ホーム|ターミナル/.test(n.label);
    const rx=station?36:24,ry=station?15:10;
    return `<ellipse cx="${n.x}" cy="${n.y+1}" rx="${rx+1.5}" ry="${ry+1.5}" fill="#aca482"/><ellipse cx="${n.x}" cy="${n.y}" rx="${rx}" ry="${ry}" fill="url(#pilot-pavers)"/>`;
  }).join('');
  roads=`<g class="full-roads">${layers('walk')}${aprons}${layers('rail')}${layers('cable')}${crossings.map(c=>bridge(...c)).join('')}<g transform="translate(${pilotOrigin.x} ${pilotOrigin.y})">${pilotRoads()}</g>${forkArrows()}</g>`;
  return roads;
}
