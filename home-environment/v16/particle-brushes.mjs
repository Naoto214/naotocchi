// Paint individual detached blades, not blossoms. Gradients, the rolled lip and
// the cool reverse are baked once. No per-frame gradients, filters, or readback.
const cache=new Map();
const tones={
  day:['#ffede7','#f0acc2','#c56c8c','#a85472'],
  morning:['#fff0da','#f3b1b6','#cc808e','#a36273'],
  evening:['#ffe7cb','#edaaa5','#bc717e','#9f5c6e'],
  night:['#e1dcec','#b8accb','#9588a9','#706b88']
};
const leaves=[
  ['#ffb45a','#d4642c','#92492c','#78422e'],
  ['#ffe28a','#dba041','#a97131','#7e542b'],
  ['#f99566','#c75d43','#894c3e','#733e35']
];
function canvas(doc,key,w,h,draw) {
  if(cache.has(key)) return cache.get(key);
  const c=doc.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'));cache.set(key,c);return c;
}
function leafLight(rgb,time) {
  const blend=time==='night' ? [.39,57,67,105] : time==='evening' ? [.14,241,151,123] : [.03,247,228,203];
  const n=parseInt(rgb.slice(1),16);
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map((v,i)=>Math.round(v*(1-blend[0])+blend[i+1]*blend[0])).join(',')+')';
}
function petalOutline(b,shape) {
  b.moveTo(15,61);
  b.bezierCurveTo(13,39,24,12+shape*2,52,8);
  b.bezierCurveTo(66,4,72,7,73,20+shape*2);
  b.quadraticCurveTo(87,9,95,17);
  b.bezierCurveTo(111,35,82,67,48,68);
  b.quadraticCurveTo(27,71,15,61);
}
function leafOutline(b,shape) {
  b.moveTo(12,57);
  if(shape===0) {
    b.lineTo(10,36);b.lineTo(28,43);b.lineTo(24,14);b.lineTo(46,31);
    b.lineTo(54,5);b.lineTo(65,25);b.lineTo(94,9);b.lineTo(85,32);
    b.lineTo(110,30);b.lineTo(93,46);b.lineTo(101,53);b.lineTo(74,60);
    b.lineTo(78,71);b.lineTo(52,66);b.quadraticCurveTo(28,74,12,57);
  } else {
    b.bezierCurveTo(24,28,48,10,76,15);b.lineTo(73,19);
    b.quadraticCurveTo(90,16,106,10);b.quadraticCurveTo(99,31,90,39);
    b.lineTo(95,39);b.quadraticCurveTo(86,52,75,55);
    b.lineTo(80,55);b.bezierCurveTo(62,70,33,73,12,57);
  }
}
export function bladeStamp(doc,kind,time,shape,back) {
  const key=[kind,time,shape,back].join('/');
  return canvas(doc,key,116,80,b=>{
    const colors=kind==='petal' ? tones[time]||tones.day : leaves[shape].map(c=>leafLight(c,time));
    const [light,body,side,rim]=colors;
    const fill=b.createLinearGradient(44,10,62,70);
    fill.addColorStop(0,back?body:light);fill.addColorStop(.43,back?side:body);
    fill.addColorStop(.64,back?body:light);fill.addColorStop(1,back?side:body);
    b.lineJoin='round';b.lineCap='round';
    b.beginPath();
    if(kind==='petal') petalOutline(b,shape);else leafOutline(b,shape);
    b.closePath();b.fillStyle=fill;b.fill();
    b.lineWidth=kind==='petal'?1.8:2.1;b.strokeStyle=side;b.globalAlpha=.81;b.stroke();
    b.globalAlpha=back?.52:.71;b.strokeStyle=kind==='petal'?body:rim;b.lineWidth=1.7;
    b.beginPath();b.moveTo(16,59);b.quadraticCurveTo(52,49,kind==='petal'?73:96,kind==='petal'?24:20);b.stroke();
    if(kind==='leaf') {
      b.beginPath();b.moveTo(5,63);b.quadraticCurveTo(12,61,19,57);
      b.moveTo(40,50);b.quadraticCurveTo(39,40,35,35);
      b.moveTo(55,43);b.quadraticCurveTo(64,47,76,46);b.stroke();
    }
  });
}
// A powder grain at distance, irregular aggregates near the eye. No regular
// six-point icons: light is collected on the lumpy flake, its edge stays soft.
export function snowStamp(doc,time,shape) {
  const color=time==='night'?'212,226,253':time==='evening'?'255,236,219':'249,252,255';
  return canvas(doc,'snow/'+color+'/'+shape,48,48,b=>{
    const puffs=shape===0?[[24,24,15]]:shape===1?[[19,23,13],[27,24,12],[24,18,8]]:[[18,24,12],[27,19,11],[28,28,9],[16,18,6]];
    for(const [x,y,r] of puffs) {
      const g=b.createRadialGradient(x-r*.16,y-r*.14,0,x,y,r);
      g.addColorStop(0,'rgba('+color+',.97)');g.addColorStop(.48,'rgba('+color+',.92)');
      g.addColorStop(.74,'rgba('+color+',.52)');g.addColorStop(1,'rgba('+color+',0)');
      b.fillStyle=g;b.fillRect(x-r,y-r,r*2,r*2);
    }
  });
}
