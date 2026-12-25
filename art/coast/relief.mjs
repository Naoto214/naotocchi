// An orthographic relief map rendered on demand. It shares the walking
// surface at local scale. World scale uses the approved geographical chart.
const biome = {
  sea:[.24,'#d9c38d'], jungle:[1.65,'#38896e'], desert:[1.32,'#dca975'],
  snow:[2.85,'#e1edef'], mountain:[3.65,'#9a9d8f'], forest:[1.2,'#56896c'],
  countryside:[.8,'#a0ab73'], city:[.48,'#b29681'], home:[.67,'#adbf8f'],
  river_lake:[.56,'#88a996']
};
function mesh(nx,nz,extent,sample) {
  const points=[],faces=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=extent[0]+(extent[1]-extent[0])*i/nx,z=extent[2]+(extent[3]-extent[2])*j/nz;
    points.push({x,z,...sample(x,z)});
    if(i&&j){
      const p=points.length-1;
      faces.push([p-nx-2,p-nx-1,p],[p-nx-2,p,p-1]);
    }
  }
  return {points,faces};
}
function atlasWorld(data){
  const regions=Object.entries(data.geo.regions).filter(([,g])=>g.layer==='ground');
  const sample=(x,z)=>{
    let best=-2,id='sea';
    for(const [k,g] of regions){
      const {rx,ry}=data.shape(k),angle=g.axis*Math.PI/180,dx=x-g.mapX,dz=z-g.mapY;
      const u=dx*Math.cos(angle)-dz*Math.sin(angle),v=dx*Math.sin(angle)+dz*Math.cos(angle);
      const d=Math.hypot(u/(rx+.86),v/(ry+.86));
      const h=(1-d)*biome[k][0];
      if(h>best){best=h;id=k;}
    }
    const h=Math.max(0,best*(.85+.15*Math.cos(x*3)*Math.sin(z*2.7)));
    return {h,color:h>0?biome[id][1]:'#70abae'};
  };
  const m=mesh(49,53,[-9.2,5.4,-10.2,7],sample);
  const markers=regions.map(([id,g])=>({x:g.mapX,z:g.mapY,label:data.label(id)}));
  const g=data.geo.regions[data.world.regionId];
  if(g?.layer==='ground'){
    const {rx,ry}=data.shape(data.world.regionId),angle=g.axis*Math.PI/180;
    const u=data.player.x/data.world.halfW*rx,v=(data.player.z/data.world.len*2-1)*ry;
    markers.push({x:g.mapX+u*Math.cos(angle)+v*Math.sin(angle),z:g.mapY-u*Math.sin(angle)+v*Math.cos(angle),label:'現在地',here:true});
  }
  const lines=data.geo.features.filter(f=>f.kind==='river').map(f=>f.points.map(p=>[p.x,p.y]));
  return {...m,markers,sample,lines,span:18,cx:-2,cz:-1.6};
}
function atlasLocal(data){
  const {world,player,ground,shore}=data,scale=1/560;
  const sample=(x,z)=>{
    const shelf=world.harbour?.artStudy?.reefWalk;
    const onShelf=shelf && Math.abs(z/scale-shelf.z)<shelf.half && x/scale>=shore(world,z/scale)-shelf.reach;
    const wet=!onShelf && world.terrain?.kind==='coast' && (x/scale-shore(world,z/scale))*world.terrain.side>0;
    const brook=world.expeditionWetland?.section(z/scale);
    const shallows=brook && Math.abs(x/scale-brook.x)<brook.w;
    const height=ground(x/scale,z/scale)*scale;
    return {h:wet?0:height,color:(wet||shallows)?'#64acb3':height>.42?'#879579':height>.16?'#b7b98d':'#dfc596'};
  };
  const half=world.halfW*scale,len=world.len*scale;
  const m=mesh(42,75,[-half,half,0,len],sample);
  const markers=(world.spots||[]).filter(s=>s.hub||['fishmarket','quay','breakwater','rockpool','farCape','islandPier','reedbed','reedbridge','springbank'].includes(s.id)).map(s=>({x:s.x*scale,z:s.z*scale,label:s.label||s.name||s.id}));
  markers.push({x:player.x*scale,z:player.z*scale,label:'現在地',here:true});
  const lines=[];
  if(world.expeditionWetland)lines.push(world.expeditionWetland.pts.map(p=>[p.x*scale,p.z*scale]));
  const shelf=world.harbour?.artStudy?.reefWalk;
  if(shelf){const bank=shore(world,shelf.z);lines.push([[bank*scale,shelf.z*scale],[(bank-shelf.reach)*scale,shelf.z*scale]]);markers.push({x:(bank-320)*scale,z:shelf.z*scale,label:'海食洞'});}
  if(world.harbour){const p=world.harbour.dock;lines.push([[p.ramp*scale,p.z*scale],[p.end*scale,p.z*scale]]);}
  return {...m,markers,sample,lines,span:Math.max(len,half*2)*1.18,cx:0,cz:len/2};
}
function shaded(hex,k){
  const n=parseInt(hex.slice(1),16);
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map(c=>Math.min(255,Math.round(c*k))).join(',')+')';
}
export function openRelief(host,data,onClose){
  const panel=document.createElement('section');
  panel.setAttribute('aria-label','立体地図');
  panel.style.cssText='position:absolute;inset:0;display:flex;flex-flow:column;background:#edf0de;color:#203f40;z-index:12;padding:8px;gap:6px';
  panel.innerHTML='<strong>世界の立体地図</strong><canvas aria-label="なぞって地形を回す" style="width:100%;height:0;flex:1;touch-action:none"></canvas><small></small><div style="display:flex;gap:4px"><button type="button">この地域</button><button type="button" aria-label="縮小">−</button><button type="button" aria-label="拡大">＋</button><button type="button">地図に戻る</button></div>';
  host.appendChild(panel);
  const [switcher,minus,plus,close]=panel.querySelectorAll('button'),canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
  const world=atlasWorld(data);let local=null,model=world,yaw=-.18,pitch=.77,zoom=1,last=null;
  function draw(){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#dbe8dd';ctx.fillRect(0,0,w,h);
    const k=Math.min(w,h)*zoom/model.span,co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    function project(x,z,e){
      x-=model.cx;z-=model.cz;const depth=-x*si+z*co;
      return [w*.5+k*(x*co+z*si),h*.52-k*(depth*sp+e*cp),depth*cp-e*sp];
    }
    const pts=model.points.map(p=>project(p.x,p.z,p.h));
    const faces=model.faces.map(f=>[f,pts[f[0]][2]+pts[f[1]][2]+pts[f[2]][2]]).sort((a,b)=>b[1]-a[1]);
    for(const [f] of faces){
      const [a,b,c]=f.map(i=>pts[i]),p=model.points[f[0]],q=model.points[f[2]];
      ctx.fillStyle=shaded(p.color,Math.max(.74,Math.min(1.15,.96+(p.h-q.h)*.32)));
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.55;ctx.stroke();
    }
    ctx.strokeStyle=model===world?'#4e98a7':'#755a41';ctx.lineWidth=2.4;
    for(const line of model.lines){ctx.beginPath();line.forEach(([x,z],i)=>{const [a,b]=project(x,z,model.sample(x,z).h+.02);if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});ctx.stroke();}
    let used=[];
    for(const m of [...model.markers].sort((a,b)=>!!b.here-!!a.here)){
      const [x,y]=project(m.x,m.z,model.sample(m.x,m.z).h+.05);
      ctx.beginPath();ctx.arc(x,y,m.here?5:2.7,0,Math.PI*2);ctx.fillStyle=m.here?'#b94422':'#26494a';ctx.fill();
      const width=ctx.measureText(m.label).width+12;
      if(!m.here&&used.some(p=>Math.abs(x-p.x)<(width+p.width)/2&&Math.abs(y-p.y)<18))continue;
      used.push({x,y,width});ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#fbf6e9';ctx.strokeText(m.label,x,y-8);ctx.fillText(m.label,x,y-8);
    }
  }
  function refresh(){panel.querySelector('strong').textContent=model===world?'世界の立体地図':'足もとの立体地図';panel.querySelector('small').textContent=model===world?'地域の位置と水系を示す鳥瞰図。なぞって回転。':'歩いている地形の高さと現在地。なぞって回転。';switcher.textContent=model===world?'この地域':'世界全体';draw();}
  switcher.onclick=()=>{if(!local)local=atlasLocal(data);model=model===world?local:world;zoom=1;refresh();};
  minus.onclick=()=>{zoom=Math.max(.65,zoom/1.25);draw();};plus.onclick=()=>{zoom=Math.min(3.5,zoom*1.25);draw();};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY,e.pointerId];};
  canvas.onpointermove=e=>{if(!last||last[2]!==e.pointerId)return;yaw+=(e.clientX-last[0])*.009;pitch=Math.min(1.4,Math.max(.22,pitch+(e.clientY-last[1])*.008));last=[e.clientX,e.clientY,e.pointerId];draw();};
  canvas.onpointerup=canvas.onpointercancel=()=>{last=null;};
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  function dispose(){observer.disconnect();panel.remove();onClose();}
  close.onclick=dispose;refresh();close.focus();return dispose;
}
