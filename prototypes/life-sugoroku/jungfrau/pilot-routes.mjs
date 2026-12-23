import {board,transport} from './board.mjs';

// Scene positions are ground contacts. Game IDs continue to identify the
// corresponding stops, choices and tile effects in the regional stage.
const centers = [
  [390,225], [190,165], [115,295], [138,430], [187,575], [360,657],
  [420,552], [415,445], [365,355], [614,290], [723,213], [795,325],
];
export const pilotBoard = centers.map(([x,y],index)=>{
  const stop = board[index+10];
  return {...stop,x,y,anchor:{x,y},next:stop.next.filter(id=>id>=10 && id<=21)};
});
const stops = new Map(pilotBoard.map(stop=>[stop.id,stop]));

// Each row describes cubic segments (two controls followed by the endpoint).
// The straight center section of 18→19 traverses the timber bridge deck.
const curves = {
  '10-11': [[325,205,250,183,190,165]],
  '10-18': [[413,260,398,278,380,300],[366,318,354,336,365,355]],
  '11-12': [[166,192,150,210,146,237],[143,259,122,273,115,295]],
  '12-13': [[110,323,88,335,99,358],[111,383,148,394,138,430]],
  '13-14': [[139,460,184,457,178,488],[175,511,146,522,161,546],[167,557,181,561,187,575]],
  '14-15': [[241,600,303,630,360,657]],
  '15-16': [[390,651,425,638,432,615],[439,591,408,580,420,552]],
  '16-17': [[438,531,457,519,449,494],[442,473,413,469,415,445]],
  '17-18': [[412,420,378,413,376,392],[375,379,372,366,365,355]],
  '18-19': [[401,352,415,329,442,326],[454,325,465,326,480,326],
            [498,326,536,326,554,326],[583,326,597,310,614,290]],
  '19-20': [[630,272,638,254,662,247],[687,240,705,230,723,213]],
  '20-21': [[748,208,781,221,788,241],[800,273,763,293,795,325]],
};

function sample(from,segments){
  const points=[{x:from.x,y:from.y}];
  for(const [x1,y1,x2,y2,x3,y3] of segments){
    const a=points.at(-1);
    const length=Math.hypot(x1-a.x,y1-a.y)+Math.hypot(x2-x1,y2-y1)+Math.hypot(x3-x2,y3-y2);
    const count=Math.ceil(length/5);
    for(let i=1;i<=count;i++){
      const t=i/count,u=1-t;
      points.push({x:u**3*a.x+3*u*u*t*x1+3*u*t*t*x2+t**3*x3,
                   y:u**3*a.y+3*u*u*t*y1+3*u*t*t*y2+t**3*y3});
    }
  }
  return points;
}
const routes = new Map();
for(const stop of pilotBoard){
  for(const to of stop.next){
    const key=stop.id+'-'+to;
    routes.set(key,{key,points:sample(stop,curves[key]),mode:transport(stop.id,to).mode});
  }
}
export function pilotRoute(from,to){
  const edge=routes.get(from+'-'+to);
  if(!edge)throw new RangeError('区間外の経路です');
  return edge.points;
}

const fmt=n=>Number(n.toFixed(2));
function line(points){return 'M'+points.map(({x,y})=>fmt(x)+' '+fmt(y)).join('L');}
function stroke(d,color,width,attributes=''){
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${attributes}/>`;
}
function offset(points,side){
  return points.map((p,i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
    const dx=next.x-prev.x,dy=next.y-prev.y,length=Math.hypot(dx,dy);
    return {x:p.x-side*dy/length,y:p.y+side*dx/length};
  });
}
function trail(points){
  const d=line(points);
  return stroke(d,'#718254',26)+stroke(d,'#bcaa7b',24)+stroke(d,'#dfcb99',20)
    +stroke(line(offset(points,-7)),'#eadbb4',1.5,'stroke-dasharray="18 27 6 12"')
    +stroke(line(offset(points,6)),'#bdab7d',1.3,'stroke-dasharray="5 24 13 28"');
}
function railway(points){
  const d=line(points);
  const rail=side=>stroke(line(offset(points,side)),'#625849',2.9)+stroke(line(offset(points,side-.5)),'#e3dec8',1.2);
  return stroke(d,'#948e71',18)+stroke(d,'#ada78a',15)
    +stroke(d,'#7e6753',12,'stroke-dasharray="1 7"')+rail(-4)+rail(4);
}
function cable(points){
  const a=points[0],b=points.at(-1),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  // Cable car travels below the twin wire. The tower feet sit on the ground.
  return `<g stroke-linejoin="round"><path d="M${x-5} ${y+3}l4 -22h2l5 22h-3l-3 -13 -2 13z" fill="#849991" stroke="#50665d" stroke-width="1.5"/></g>`
    +[12,18].map(h=>stroke(`M${a.x} ${a.y-h}Q${x} ${y-h+4} ${b.x} ${b.y-h}`,'#535e58',1.7)).join('')
    +stroke(`M${x-6} ${y-15.5}l12 -4`,'#52645e',3);
}
function plaza(id,rx,ry){
  const {x,y}=stops.get(id);
  return `<ellipse cx="${x}" cy="${y+1}" rx="${rx+2}" ry="${ry+2}" fill="#aaa687"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#pilot-pavers)"/>`;
}
function bridge(){
  const planks=Array.from({length:16},(_,i)=>`M${480+i*5} 315v22`).join('');
  const posts=Array.from({length:6},(_,i)=>`M${480+i*15} 309v8m0 14v9`).join('');
  return `<g aria-label="谷川の木橋"><path d="M476 317h84v25h-84z" fill="#655b48" opacity=".46"/><rect x="476" y="314" width="84" height="24" rx="2" fill="#c89b67" stroke="#876948" stroke-width="2"/>`
    +stroke(planks,'#a27950',1.3)+stroke('M477 312h82M477 333h82','#715337',3)
    +stroke('M477 311h82M477 332h82','#e1b586',1.3)+stroke(posts,'#785a3d',3.2)+'</g>';
}
function directionArrow(x,y,angle){
  return `<path transform="translate(${x} ${y}) rotate(${angle})" d="M-8 -2h9l-1 -3 8 5 -8 5 1 -3h-9z" fill="#fff4d2" stroke="#7e7356" stroke-width="1.25" stroke-linejoin="round"/>`;
}
let cached;
export function pilotRoads(){
  if(cached)return cached;
  const drawEdges=(mode,draw)=>[...routes.values()].filter(e=>e.mode===mode)
    .map(e=>`<g data-route="${e.key}" data-mode="${mode}">${draw(e.points)}</g>`).join('');
  const pavement='<defs><pattern id="pilot-pavers" width="15" height="8" patternUnits="userSpaceOnUse"><rect width="15" height="8" fill="#d7c8a5"/><path d="M0 0h15M0 4h15M5 0v4m7 0v4" fill="none" stroke="#bcae90" stroke-width=".7"/></pattern></defs>';
  cached='<g class="pilot-roads">'+pavement
    +drawEdges('walk',trail)
    +[[10,43,18],[11,30,15],[12,28,13],[13,37,17],[14,28,13],[15,36,16],[18,36,15],[19,39,16],[20,28,13],[21,36,16]].map(v=>plaza(...v)).join('')
    +drawEdges('rail',railway)
    +drawEdges('cable',cable)
    +bridge()+directionArrow(356,216,197)+directionArrow(397,250,68)+'</g>';
  return cached;
}

// The regional renderer uses the same ground, rail and cable materials.
export {trail as roadSurface, railway as railSurface, cable as cableSurface};
