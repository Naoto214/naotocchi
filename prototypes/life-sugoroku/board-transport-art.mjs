// Board coordinates describe the ground contact along a physical route.
const fmt=n=>Number(n.toFixed(2));
function line(points){return 'M'+points.map(({x,y})=>fmt(x)+' '+fmt(y)).join('L');}
export function surfaceStroke(d,color,width,attributes=''){
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${attributes}/>`;
}
function offset(points,side){
  return points.map((p,i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
    const dx=next.x-prev.x,dy=next.y-prev.y,length=Math.hypot(dx,dy);
    return {x:p.x-side*dy/length,y:p.y+side*dx/length};
  });
}
export function roadSurface(points){
  const d=line(points);
  return surfaceStroke(d,'#718254',26)+surfaceStroke(d,'#bcaa7b',24)+surfaceStroke(d,'#dfcb99',20)
    +surfaceStroke(line(offset(points,-7)),'#eadbb4',1.5,'stroke-dasharray="18 27 6 12"')
    +surfaceStroke(line(offset(points,6)),'#bdab7d',1.3,'stroke-dasharray="5 24 13 28"');
}
export function railSurface(points){
  const d=line(points);
  const rail=side=>surfaceStroke(line(offset(points,side)),'#625849',2.9)+surfaceStroke(line(offset(points,side-.5)),'#e3dec8',1.2);
  return surfaceStroke(d,'#948e71',18)+surfaceStroke(d,'#ada78a',15)
    +surfaceStroke(d,'#7e6753',12,'stroke-dasharray="1 7"')+rail(-4)+rail(4);
}
export function cableSurface(points){
  const a=points[0],b=points.at(-1),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  // Cable car travels below the twin wire. The tower feet sit on the ground.
  return `<g stroke-linejoin="round"><path d="M${x-5} ${y+3}l4 -22h2l5 22h-3l-3 -13 -2 13z" fill="#849991" stroke="#50665d" stroke-width="1.5"/></g>`
    +[12,18].map(h=>surfaceStroke(`M${a.x} ${a.y-h}Q${x} ${y-h+4} ${b.x} ${b.y-h}`,'#535e58',1.7)).join('')
    +surfaceStroke(`M${x-6} ${y-15.5}l12 -4`,'#52645e',3);
}
