// Hand-drawn silhouettes in a 100-unit coordinate system. Path2D retains the
// outlines between visits and rasterizes at the actual zoom, including 10x.

const paths=new Map();
const washes=new WeakMap();
// Small gradients follow the local drawing transform just like their outlines.
// Lazily retain only the finite palette a particular canvas has actually used.
function wash(ctx,top,mid,bottom,upper,lower) {
  if(typeof ctx.createLinearGradient!=='function')return mid;
  let cache=washes.get(ctx);
  if(!cache){cache=new Map();washes.set(ctx,cache);}
  const key=top+mid+bottom+upper+','+lower;
  let g=cache.get(key);
  if(!g){
    g=ctx.createLinearGradient(0,upper,0,lower);
    if(!g)return mid;
    g.addColorStop(0,top);g.addColorStop(.54,mid);g.addColorStop(1,bottom);
    cache.set(key,g);
  }
  return g;
}
function shape(ctx,ink,d) {
  let p=paths.get(d);
  if(!p){p=new Path2D(d);paths.set(d,p);}
  ctx.fillStyle=ink;ctx.fill(p);
}
function dot(ctx,ink,x,y,rx,ry) {
  ctx.fillStyle=ink;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}
function line(ctx,ink,width,points) {
  ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();
  ctx.moveTo(points[0],points[1]);ctx.bezierCurveTo(...points.slice(2));ctx.stroke();
}

const mothWing='M 9 -3 C 21 -16 42 -51 27 -67 C 11 -60 -12 -48 -20 -30 C -41 -47 -55 -32 -43 -16 Q -37 -6 -51 12 Q -34 9 -25 0 Q -14 4 1 -2 Z';
const morphoWing='M 12 -3 C 30 -23 37 -57 24 -70 C 8 -77 -17 -55 -22 -28 C -37 -46 -58 -40 -53 -19 Q -48 0 -27 3 Q -15 2 0 -2 Z';
const gardenWing='M 10 -3 C 25 -26 36 -49 26 -61 C 7 -62 -14 -51 -24 -29 C -40 -37 -51 -30 -46 -17 Q -43 -11 -48 0 L -39 -6 Q -34 5 -17 2 Z';
const insectPalettes={
  morpho:['#263f4f','#327f9d','#77cacf','#d9e8cb'],
  lunar:['#484269','#9d9ec8','#cad5d4','#f3deaa'],
  spring:['#5b5445','#dac584','#eddda9','#fff0be'],
  amber:['#62473e','#b7744c','#ddaf72','#f6dda4'],
  dusk:['#514652','#a68b80','#c7ad92','#d9c5ab']
};

function butterfly(ctx,phase,variant,style,rest) {
  const morpho=style.region==='jungle',lunar=style.region==='star_stop';
  const colors=lunar?insectPalettes.lunar:morpho?insectPalettes.morpho:
    style.time==='evening'?insectPalettes.dusk:style.season==='spring'?insectPalettes.spring:insectPalettes.amber;
  const flutter=(1+Math.sin(phase))*.5;
  // At rest the paired wings close upright, opening briefly with slow respiration.
  const spread=(1-rest)*flutter+rest*(.08+.075*(1+Math.cos(phase*.12)));
  const silhouette=lunar?mothWing:morpho?morphoWing:gardenWing;
  for(let side=0;side<2;side++) {
    ctx.save();
    ctx.transform(1,0,(side===0?-.10:.09)*spread,
      side===0?(.65-.27*spread):(.89-1.65*spread),0,0);
    shape(ctx,colors[0],silhouette);
    shape(ctx,wash(ctx,colors[2],colors[1],colors[0],-56,-4),'M 7 -8 Q 26 -33 24 -55 Q 1 -56 -17 -24 L -13 -14 Z M -7 -8 Q -27 -30 -40 -28 Q -43 -13 -24 -5 Z');
    shape(ctx,colors[2],'M 4 -10 Q 11 -32 18 -45 Q -2 -38 -14 -19 Z M -13 -11 Q -26 -22 -36 -21 Q -28 -12 -13 -11 Z');
    ctx.save();ctx.globalAlpha*=.57;
    line(ctx,colors[0],.8,[-5,-11,4,-22,16,-42,23,-51]);
    line(ctx,colors[0],.85,[-5,-11,-6,-26,0,-41,7,-52]);
    line(ctx,colors[0],.7,[-8,-10,-17,-21,-28,-25,-40,-27]);
    if(morpho){
      line(ctx,colors[2],1.15,[-12,-14,-7,-31,5,-44,16,-51]);
      line(ctx,colors[2],.85,[-13,-15,-24,-21,-30,-21,-36,-22]);
    }
    ctx.restore();
    if(lunar) {
      dot(ctx,colors[0],3,-33,6,6);dot(ctx,colors[3],4,-34,3.2,4);
      dot(ctx,colors[0],-30,-17,3.7,3.7);dot(ctx,colors[3],-30,-18,2,2);
    } else {
      for(const [x,y] of [[25,-52],[21,-58],[15,-55],[6,-54],[-36,-24],[-39,-21],[-35,-12]]) dot(ctx,colors[3],x,y,1.9,2.3);
    }
    ctx.restore();
  }
  shape(ctx,colors[0],'M -24 2 Q -18 -4 3 -4 Q 9 -10 16 -6 L 21 -3 L 13 0 Q 2 5 -24 2 Z');
  line(ctx,colors[0],1.3,[14,-4,19,-9,24,-15,28,-13]);
  line(ctx,colors[0],1.05,[13,-4,14,-10,21,-16,24,-17]);
  if(rest>.05){line(ctx,colors[0],1,[4,-1,4,3,7,6,11,6]);line(ctx,colors[0],1,[-2,0,-3,3,-4,5,-6,6]);}
}

const birds={
  kingfisher:['#254958','#418585','#93bac0','#bc8055'],
  tern:['#525e69','#a4b1b1','#e5dfc9','#7e7872'],
  eagle:['#51443e','#81745a','#ae9775','#88735e'],
  sandgrouse:['#645440','#ae976d','#d9bd8e','#9a7754'],
  bunting:['#564f53','#b0adb0','#d4d4c7','#afa894'],
  songbird:['#4a4b49','#8b826a','#c7bda0','#ad9c83'],
  swallow:['#364450','#627a87','#a8ae9d','#a28779'],
  dusk:['#48454f','#79747b','#aaa093','#998675']
};
export function regionalBird(region,season) {
  if(region==='sea')return 'tern';
  if(region==='mountain')return 'eagle';
  if(region==='desert')return 'sandgrouse';
  if(region==='snow')return 'bunting';
  if((region==='city'||region==='countryside')&&season!=='winter')return 'swallow';
  return 'songbird';
}

const longWing='M 9 -2 Q 4 -16 -12 -28 Q -30 -42 -52 -50 L -47 -40 L -54 -44 Q -36 -17 -17 -7 Z';
const raptorWing='M 10 -2 Q 1 -24 -18 -37 Q -34 -48 -53 -50 L -43 -38 L -55 -45 L -45 -32 L -54 -36 Q -33 -10 -16 -6 Z';
const shortWing='M 9 -3 Q 1 -26 -22 -35 Q -37 -38 -45 -34 Q -32 -13 -13 -6 Z';
function bird(ctx,species,phase,lift,style,rest) {
  const colors=style.time==='evening'?birds.dusk:birds[species];
  // Upright resting posture pivots at the feet so the contact never slips.
  ctx.translate(0,14);ctx.rotate(-.31*rest);ctx.translate(0,-14);
  const king=species==='kingfisher',long=species==='tern'||species==='swallow';
  const wing=long?longWing:species==='eagle'?raptorWing:shortWing;
  const stroke=Math.sin(phase)*lift,opened=1-rest;
  const folded='M 9 -5 C -3 -11 -18 -8 -28 -1 Q -13 7 7 2 Z';
  ctx.save();
  ctx.scale(1,(.41+.61*stroke)*opened+.09);
  shape(ctx,wash(ctx,colors[1],colors[1],colors[0],-47,0),wing);
  ctx.save();ctx.globalAlpha*=.57;
  line(ctx,colors[2],1.1,[-40,-36,-32,-25,-18,-18,-11,-10]);ctx.restore();
  ctx.restore();
  shape(ctx,colors[0],long?'M -12 2 L -46 13 L -35 1 L -49 -6 L -14 -4 Z':
    'M -13 -3 L -42 1 L -37 6 L -40 8 Q -24 8 -13 4 Z');
  if(species==='sandgrouse') shape(ctx,colors[0],'M -17 -1 L -54 9 L -40 4 L -51 4 Z');
  shape(ctx,wash(ctx,colors[0],colors[1],colors[2],-13,11),'M -25 0 Q -15 -12 7 -8 Q 12 -17 23 -15 Q 31 -13 31 -6 L 35 -2 Q 27 2 22 5 Q 3 15 -14 8 Z');
  shape(ctx,colors[3],'M -10 7 Q 7 5 19 -4 L 29 -1 Q 19 9 6 11 Q -3 12 -10 7 Z');
  shape(ctx,colors[0],king?'M 24 -8 L 55 -5 L 28 -2 Z':'M 25 -8 L 40 -5 L 28 -2 Z');
  if(king){
    shape(ctx,colors[1],'M 4 -7 L -1 -18 L 6 -16 L 3 -22 Q 23 -24 28 -11 Z');
    shape(ctx,colors[2],'M -24 -1 Q -9 -9 13 -8 Q -1 -3 -24 -1 Z');
  }
  shape(ctx,colors[2],'M 12 -8 Q 17 -5 23 -7 Q 22 -1 15 0 Z');
  if(king){
    shape(ctx,'#e4dbc8','M 17 -7 Q 24 -6 29 -7 Q 26 1 20 2 L 16 0 Z');
    shape(ctx,'#76b7bc','M -19 -2 Q -7 -10 4 -9 L 0 -6 Z');
    line(ctx,colors[2],1.1,[7,-19,13,-20,18,-20,21,-18]);
  }
  dot(ctx,colors[0],23,-10,1.9,1.9); dot(ctx,colors[2],23.5,-10.6,.58,.58);
  if(rest>.05){
    // Feet reach contact at +14 units. The caller positions the root accordingly.
    ctx.save();ctx.globalAlpha*=rest;
    line(ctx,colors[0],1.9,[4,7,4,9,3,13,0,14]);
    line(ctx,colors[0],1.7,[0,14,4,13,7,14,9,14]);
    line(ctx,colors[0],1.9,[-7,7,-7,10,-9,14,-11,14]);
    ctx.restore();
  }
  ctx.save();
  ctx.transform(1,0,.09*opened,(-.33+.82*stroke)*opened+.10*rest,0,0);
  shape(ctx,wash(ctx,colors[0],colors[1],colors[0],-47,-1),wing);
  ctx.save();ctx.globalAlpha*=.52;
  line(ctx,colors[2],1.1,[-36,-31,-29,-24,-21,-18,-13,-11]);
  line(ctx,colors[0],1.25,[-30,-29,-23,-23,-14,-16,-8,-12]);ctx.restore();ctx.restore();
  // Wing coverts are visible both in a bank and when the bird folds its wings.
  shape(ctx,wash(ctx,colors[0],colors[1],colors[0],-11,4),folded);
  shape(ctx,colors[2],'M -21 -1 Q -13 -6 1 -4 Q -9 -2 -21 -1 Z');
  if(species==='bunting') shape(ctx,colors[2],'M 7 -6 Q -2 -6 -12 -1 L -10 2 L 5 -2 Z');
  if(species==='sandgrouse') shape(ctx,colors[0],'M 11 -10 Q 17 -6 24 -8 Q 20 -3 14 -4 Z');
}

const waterPalettes={
  abyss:['#345b71','#78acba','#bce8dc','#c8ebcf'],
  reef:['#486c78','#90b6b9','#dcd5a3','#d5e3cd'],
  channel:['#405b56','#91a190','#c4c6a4','#d7ddbf'],
  night:['#344757','#708995','#a1b5b7','#b3c6be'],
  dusk:['#565267','#a39ba6','#bfb4a7','#ddcbbb']
};
function fish(ctx,cycle,variant,style) {
  const deep=style.region==='deepsea',reef=style.region==='sea';
  const colors=deep?waterPalettes.abyss:style.time==='night'?waterPalettes.night:style.time==='evening'?waterPalettes.dusk:reef?waterPalettes.reef:waterPalettes.channel;
  ctx.globalAlpha*=deep?.87:.66;
  const waist=Math.sin(cycle-.7)*3,tail=Math.sin(cycle-1.3)*7;
  ctx.save();ctx.translate(-27,waist);ctx.transform(1,tail*.017,0,1,0,0);
  shape(ctx,colors[0],'M 7 -2 Q -10 -4 -23 -14 L -18 0 L -26 13 Q -11 8 7 2 Z');
  shape(ctx,colors[1],'M 2 0 L -20 -11 L -16 -1 L -21 10 Z');
  ctx.restore();
  // Lampfish have a slender abdomen and blue-green rows of ventral organs.
  // Shallow reef fish are laterally deep with slanted transverse markings.
  ctx.save();ctx.scale(1,deep?.82:reef?1.12:.67);
  shape(ctx,colors[0],'M -35 0 Q -16 -6 -7 -12 L -12 -19 Q -1 -17 7 -12 C 25 -15 42 -9 48 -2 Q 42 9 23 11 Q 4 14 -10 7 L -16 13 L -14 6 Z');
  shape(ctx,wash(ctx,colors[0],colors[1],colors[2],-11,11),'M -29 0 C -9 -3 5 -11 26 -9 Q 41 -8 44 -2 Q 31 10 11 9 Q -4 8 -29 0 Z');
  shape(ctx,colors[2],'M -22 1 Q 9 -1 38 -5 Q 24 1 6 4 Q -4 5 -22 1 Z');
  if(reef) {
    shape(ctx,colors[0],'M 1 -8 L 5 -8 L -2 4 L -5 4 Z M 13 -10 L 17 -10 L 10 3 L 7 4 Z');
  }else if(deep){
    for(let j=0;j<5;j++){const x=-10+j*7;dot(ctx,colors[3],x,4+3*Math.sin(j*.6),1.3+(variant%2)*.25,1.25);}
  }
  line(ctx,colors[0],.9,[29,-8,27,-5,28,0,31,3]);
  ctx.save();ctx.translate(24,2);ctx.rotate(.17*Math.sin(cycle-.7));
  shape(ctx,colors[1],'M 0 0 Q -9 13 -16 11 Q -13 3 0 0 Z');ctx.restore();
  dot(ctx,colors[0],37,-3,2.6,2.6);dot(ctx,colors[3],37.8,-3.7,.8,.8);
  ctx.restore();
}

function jelly(ctx,phase,variant,style) {
  const squeeze=.5+.5*Math.sin(phase),wide=22+5*squeeze;
  const night=style.time==='night';
  const low=night?'#77a9c3':'#97b8c8',high=night?'#bddbd6':'#d0d3be';
  ctx.globalAlpha*=.78;
  ctx.save();ctx.globalAlpha*=.74;
  for(let i=-2;i<=2;i++){
    const drift=phase-1.4+i*.9,tail=40+6*((i+variant+6)%3);
    line(ctx,low,i===0?2.9:1.5,[i*wide*.34,-8,i*7+Math.sin(drift)*7,10,
      i*8+Math.sin(drift-.8)*9,tail*.75,i*6+Math.sin(drift-1.8)*12,tail]);
  }
  ctx.restore();
  ctx.save();ctx.globalAlpha*=.44;
  for(const side of [-1,1]){
    const curl=Math.sin(phase-1+side)*4;
    line(ctx,high,3.5,[side*4,-9,side*14,3,curl,12,side*7,17]);
    line(ctx,high,2.6,[side*7,17,side*14+curl,22,side*3,29,side*8+curl,32]);
  }
  ctx.restore();
  ctx.save();ctx.translate(0,-7);ctx.scale(wide/25,1.12-.17*squeeze);
  ctx.globalAlpha*=.82;
  shape(ctx,wash(ctx,high,low,'#54788d',-36,4),'M -25 -3 C -24 -38 12 -52 23 -15 Q 26 -9 25 -3 Q 21 4 15 1 Q 8 7 2 3 Q -6 7 -12 2 Q -21 6 -25 -3 Z');
  ctx.globalAlpha*=.76;
  line(ctx,high,2.1,[-23,-5,-19,-28,-6,-37,7,-32]);
  line(ctx,high,1.2,[-14,0,-12,-14,-8,-28,1,-34]);
  line(ctx,high,1.3,[11,1,13,-13,11,-24,3,-34]);
  line(ctx,high,1.8,[-22,-3,-12,3,13,3,24,-4]);
  ctx.restore();
}

// A darter carries four independently hinged wings. On the rice blade they
// settle in an open, level posture, showing the brown pterostigma at each tip.
function dragonfly(ctx,phase,rest,variant,style) {
  const warm=style.season==='autumn'||variant%3===0;
  const dark=warm?'#754838':'#3c5b60', light=warm?'#bf8058':'#75a199';
  for(let n=0;n<4;n++){
    const front=n%2===0,far=n<2;
    const vib=Math.sin(phase+(front?0:.48))*(1-rest);
    ctx.save();ctx.translate(front?11:4,-1);
    ctx.scale(front?.78:1,far?(-.82-.10*vib):(.81+.13*vib));
    ctx.rotate((front?.36:-.40)+.075*vib);
    shape(ctx,'rgba(192,213,211,.69)','M 0 0 C -8 -19 -26 -54 -20 -56 C -9 -59 -1 -26 0 0 Z');
    line(ctx,'rgba(84,113,111,.67)',.9,[0,-1,-5,-22,-18,-49,-19,-54]);
    line(ctx,'rgba(104,136,129,.66)',.65,[-5,-17,-9,-20,-13,-27,-17,-37]);
    line(ctx,'rgba(104,136,129,.66)',.65,[-9,-34,-14,-38,-17,-40,-19,-45]);
    shape(ctx,dark,'M -21 -53 L -20 -56 L -16 -56 L -16 -53 Z');
    ctx.restore();
  }
  shape(ctx,dark,'M 19 -4 Q 0 -6 -18 -2 L -57 1 L -59 4 L -20 4 Q -1 7 20 4 Z');
  shape(ctx,light,'M -54 2 L -15 0 L 1 0 L -9 2 Z');
  dot(ctx,light,8,-1,10,5.5);dot(ctx,dark,22,-1,5.3,6);
  dot(ctx,light,23,-4,3.5,2.4);
  if(rest>.1){line(ctx,dark,1.3,[10,2,8,5,7,6,5,7]);line(ctx,dark,1.3,[12,2,14,5,14,7,17,7]);}
}

export function paintAnimal(ctx,kind,species,phase,lift,rest,variant,style) {
  ctx.save();ctx.scale(.01,.01);
  if(kind==='butterfly') butterfly(ctx,phase,variant,style,rest);
  else if(kind==='bird'||kind==='kingfisher') bird(ctx,species,phase,lift,style,rest);
  else if(kind==='dragonfly') dragonfly(ctx,phase,rest,variant,style);
  else if(kind==='fish') fish(ctx,phase,variant,style);
  else if(kind==='jelly') jelly(ctx,phase,variant,style);
  ctx.restore();
}
