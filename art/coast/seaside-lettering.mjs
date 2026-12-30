import {fish} from './beach-pantry.mjs';
// Brush-painted shop marks. Names remain real Japanese type at phone size.
const palette = {
  market:['#345a65','#faf0cf','#eea387','fish'], inn:['#9b553f','#fff0ce','#d8ba75','bowl'],
  jetty:['#315765','#f5e6ba','#e4a878','boat'], rod:['#446a62','#f2e6bd','#a5cfc3','rod'],
  beach:['#d7bd85','#493d33','#579995','shell'], cape:['#567266','#fff1ce','#c6ad72','leaf'],
  net:['#676551','#ffedc7','#a4c6a6','net'], home:['#567677','#fff2d4','#dfaa84','house'],
  path:['#507971','#fff0cf','#c3d6a2','dune'], flag:['#50716c','#fff2d1','#ddb77e','hand']
};
const kindFor=text=>/魚市|鮮魚/.test(text)?'market':/海の家|食堂/.test(text)?'inn':
  /行き|のりば|港の家/.test(text)?'jetty':/釣/.test(text)?'rod':/砂浜|しお|磯/.test(text)?'beach':
  /小道/.test(text)?'path':/じゃんけん/.test(text)?'flag':/岬/.test(text)?'cape':/網/.test(text)?'net':'home';

// Paint the surface once into the existing sign map. Long, uneven runs follow
// a plank's grain; the hanging flag has short crossings and a stitched hem.
function paintSurface(g,text,cloth){
  const seed=Array.from(text).reduce((sum,c)=>sum+c.codePointAt(0),0);
  g.save();
  if(cloth){
    g.fillStyle='rgba(245,230,195,.085)';
    for(let x=0;x<640;x+=5)g.fillRect(x,0,1,196);
    for(let y=2;y<196;y+=5)g.fillRect(y%3,y,640,1);
    g.strokeStyle='rgba(250,226,173,.55)';g.setLineDash([9,5]);
    g.strokeRect(7,7,626,182);
  }else{
    for(let i=0;i<38;i++){
      const x=((seed+i*193)%853)-134, y=(seed+31*i)%192;
      const lift=3.7*Math.sin(seed+i*1.8),length=54+(i*67)%176;
      g.strokeStyle=i%3?'rgba(249,223,177,.12)':'rgba(63,45,35,.18)';
      g.lineWidth=i%4===0?2.2:1.1;
      g.beginPath();g.moveTo(x,y);
      g.bezierCurveTo(x+length*.32,y+lift,x+length*.68,y-lift*1.5,x+length,y+lift*.45);
      g.stroke();
    }
    const edge=g.createLinearGradient(0,0,0,196);
    edge.addColorStop(0,'rgba(248,223,173,.24)');edge.addColorStop(.095,'rgba(248,223,173,0)');
    edge.addColorStop(.91,'rgba(65,49,32,0)');edge.addColorStop(1,'rgba(65,49,32,.22)');
    g.fillStyle=edge;g.fillRect(0,0,640,196);
  }
  g.restore();
}

export function paintHarborSign(canvas,text){
  const [paint,ink,accent,motif]=palette[kindFor(text)];
  canvas.width=640;canvas.height=196;
  const g=canvas.getContext('2d');
  g.fillStyle=paint;g.fillRect(0,0,640,196);
  paintSurface(g,text,motif==='hand');
  // Dye, letterpress and carved boards use different borders as well as shop marks.
  // Keep the middle of every board free for the reading distance on a phone.
  if(motif==='bowl'){
    g.fillStyle=accent;g.fillRect(0,6,640,7);g.fillRect(0,180,640,5);
    for(let x=22;x<635;x+=24){g.fillStyle=ink;g.fillRect(x,16,11,2);g.fillRect(x,172,11,2);}
  }else if(motif==='fish'){
    for(let i=0;i<20;i++){
      g.strokeStyle=accent;g.lineWidth=3;g.beginPath();g.arc(16+32*i,164,15,Math.PI,Math.PI*2);g.stroke();
      g.beginPath();g.arc(16+32*i,164,8,Math.PI,Math.PI*2);g.stroke();
    }
    g.fillStyle=ink;g.fillRect(19,19,603,3);
  }else if(motif==='boat'||motif==='rod'){
    g.lineWidth=5;g.strokeStyle=accent;
    for(const y of [16,179])for(let x=13;x<622;x+=16){g.beginPath();g.moveTo(x,y+2);g.lineTo(x+11,y-2);g.stroke();}
  }else if(motif!=='hand'){
    g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(9,9,622,178);
    for(const y of [23,171])for(let i=0;i<5;i++){
      g.strokeStyle=accent;g.lineWidth=1.5;g.beginPath();g.moveTo(30+i*116,y);
      g.quadraticCurveTo(77+i*116,y+(i%2?4:-4),121+i*116,y-1);g.stroke();
    }
  }
  function line(points,color=ink,width=5,fill=false){
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.strokeStyle=color;g.fillStyle=color;g.lineWidth=width;
    if(fill){g.closePath();g.fill();}else g.stroke();
  }
  function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  g.lineJoin='round';g.lineCap='round';
  g.fillStyle=ink;g.beginPath();g.arc(94,98,57,0,Math.PI*2);g.fill();
  g.save();g.translate(94,98);
  if(motif==='fish'){
    g.fillStyle=paint;g.beginPath();g.ellipse(4,0,29,14,-.17,0,Math.PI*2);g.fill();
    line([[-17,-4],[-38,-15],[-34,13],[-17,4]],paint,1,true);dot(20,-5,3.7,ink);
    line([[-6,-8],[-1,-1],[-4,7]],accent,3);
  }else if(motif==='shell'){
    line([[-30,-12],[-23,-25],[-11,-31],[4,-33],[20,-25],[31,-12],[27,1],[4,23],[-6,23],[-28,0]],paint,1,true);
    for(const u of [-22,-11,2,15,26])line([[0,17],[u,-18]],ink,2.6);
  }else if(motif==='boat'){
    line([[-34,5],[35,5],[23,20],[-22,20]],paint,1,true);line([[-18,3],[-12,-10],[16,-10],[22,3]],paint,4);
    line([[-4,-12],[-4,-33],[17,-25],[-3,-19]],paint,4);line([[-28,26],[-14,29],[1,25],[15,29],[28,26]],accent,3);
  }else if(motif==='bowl'){
    g.fillStyle=paint;g.beginPath();g.arc(0,0,30,0,Math.PI);g.fill();
    line([[-33,-1],[32,-1]],paint,5);for(const x of [-15,0,15])line([[x,-9],[x-3,-17],[x+2,-26]],paint,3);
  }else if(motif==='rod'){
    line([[-30,28],[-16,-5],[0,-24],[18,-31],[29,-31]],paint,5);
    line([[29,-31],[29,10],[20,19],[16,13]],paint,2.5);dot(-18,4,6,accent);
  }else if(motif==='leaf'){
    line([[-24,25],[-9,-4],[13,-24],[31,-29],[22,-3],[0,13]],paint,1,true);
    line([[-25,26],[19,-15]],accent,3);
  }else if(motif==='net'){
    line([[-29,-24],[29,-24],[19,16],[0,29],[-20,14],[-29,-24]],paint,4);
    for(const x of [-18,-4,10]){line([[x,-23],[x+9,12]],paint,2);line([[x+9,-17],[x-2,11]],paint,2);}
  }else if(motif==='dune'){
    // The coastal footpath bends behind dune grasses. It is a direction sign.
    line([[-36,17],[-24,8],[-6,7],[4,10],[22,6],[34,7]],paint,3);
    g.beginPath();g.moveTo(-11,29);g.bezierCurveTo(16,20,-12,18,8,10);
    g.strokeStyle=paint;g.lineWidth=6;g.stroke();
    for(const [x,y] of [[-25,9],[19,5]]){
      line([[x-7,y-10],[x,y],[x+2,y-18]],paint,2.8);
      line([[x+1,y],[x+9,y-13]],paint,2.8);
    }
    line([[-12,-16],[-3,-17],[6,-21],[20,-20]],accent,3);
  }else if(motif==='hand'){
    g.beginPath();g.moveTo(-15,22);g.lineTo(-27,-1);g.quadraticCurveTo(-32,-13,-23,-10);
    g.lineTo(-15,-2);g.lineTo(-18,-24);g.quadraticCurveTo(-16,-31,-11,-25);
    g.lineTo(-6,-7);g.lineTo(-7,-31);g.quadraticCurveTo(-4,-37,0,-31);
    g.lineTo(3,-8);g.lineTo(6,-27);g.quadraticCurveTo(10,-33,13,-25);
    g.lineTo(13,-6);g.lineTo(19,-17);g.quadraticCurveTo(27,-23,25,-14);
    g.lineTo(22,7);g.quadraticCurveTo(20,21,11,25);g.closePath();g.fillStyle=paint;g.fill();
    line([[-12,7],[-4,3],[6,4]],accent,2.8);
  }else{
    line([[-29,0],[0,-25],[29,0]],paint,6);line([[-20,-2],[-20,24],[20,24],[20,-2]],paint,5);line([[-3,24],[-3,6],[9,6],[9,24]],paint,3);
  }
  g.restore();
  g.fillStyle=ink;g.font='bold 76px "Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif';
  g.textAlign='center';g.textBaseline='middle';g.fillText(text,382,101,434);
  if(motif!=='hand')for(const x of [25,615])for(const y of [24,172])dot(x,y,3,accent);
}

// One atlas and draw for the four handwritten cards, leaning toward the aisle.
// The fish under each card is also the fish offered at the counter.
export function counterCards(T,keep,doc,f){
  const c=doc.createElement('canvas');c.width=768;c.height=384;
  const g=c.getContext('2d'),pos=[],uv=[],indices=[];
  const stock=['aji','mebaru','ika','suzuki'];
  const counter=f.fixtures[0];
  stock.forEach((id,i)=>{
    const {name,price}=fish[id];
    const sx=i%2*384,sy=Math.floor(i/2)*192;
    g.fillStyle=['#f5e5bd','#f2d9b3','#f1e4ca','#e5dfbd'][i];g.fillRect(sx,sy,384,192);
    g.fillStyle='#405e5c';g.textAlign='center';g.textBaseline='middle';
    g.font='bold 60px sans-serif';g.fillText(name,sx+192,sy+66,347);
    g.fillStyle='#8f5038';g.font='bold 43px sans-serif';g.fillText('浜券 '+price+'枚',sx+192,sy+135,340);
    g.strokeStyle='#af8d66';g.lineWidth=3;g.strokeRect(sx+7,sy+7,370,178);
    const z=-counter.z+(i-1.5)*counter.depth/4, x=counter.x-28;
    const lean=[2.2,3.1,2.5,1.7][i],tilt=[.4,-.2,.15,-.35][i];
    // This face points to -X. +Z is the reader's right when looking into the stall.
    pos.push(x,63,z-10.8,x,63,z+10.8,x+lean,74+tilt,z+10.8,x+lean,74-tilt,z-10.8);
    const left=sx/768+.002,right=(sx+384)/768-.002,top=1-sy/384-.003,bottom=1-(sy+192)/384+.003;
    uv.push(left,bottom,right,bottom,right,top,left,top);
    const n=i*8;indices.push(n,n+1,n+2,n,n+2,n+3);
    // The price is painted on both faces of the board. Reverse the UVs on
    // the back so a shopper can read it from the opposite end of the aisle.
    pos.push(...pos.slice(-12));uv.push(right,bottom,left,bottom,left,top,right,top);
    indices.push(n+4,n+6,n+5,n+4,n+7,n+6);
  });
  const tex=keep(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;
  const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,keep(new T.MeshLambertMaterial({map:tex})));
  mesh.name='coast:market-price-cards';return mesh;
}
