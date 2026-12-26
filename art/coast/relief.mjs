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
function chartLocation(data,anchors){
    let weight=0,x=0,z=0;
    for(const [local,region] of anchors){
      const site=data.world.spots.find(s=>s.id===local),geo=data.geo.regions[region];
      const dx=data.player.x-site.x,dz=data.player.z-site.z,d2=dx*dx+dz*dz;
      if(d2<1e-9){x=geo.mapX;z=geo.mapY;weight=1;break;}
      const w=1/(d2*d2);
      x+=w*(geo.mapX-dx*.00034);z+=w*(geo.mapY+dz*.00045);weight+=w;
    }
    return {x:x/weight,z:z/weight,label:'現在地',here:true};
}
export function atlasWorld(data){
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
  if(data.world.expeditionWetland){
    // Survey control points register this one physical watershed to the
    // approved regional chart. Between them the position moves continuously.
    const anchors=[['grove','forest'],['farmyard','countryside'],['gaugebeach','river_lake'],
      ['moraineseat','mountain'],['highsummit','snow']];
    markers.push(chartLocation(data,anchors));
  }else if(data.world.hinterland){
    const control=[['inland-apron','sea'],['inland-grove','forest'],['inland-farmyard','countryside'],
      ['inland-gaugebeach','river_lake'],['inland-moraineseat','mountain'],['inland-highsummit','snow']];
    markers.push(chartLocation(data,control));
  }else if(g?.layer==='ground'){
    const {rx,ry}=data.shape(data.world.regionId),angle=g.axis*Math.PI/180;
    const u=data.player.x/data.world.halfW*rx,v=(data.player.z/data.world.len*2-1)*ry;
    markers.push({x:g.mapX+u*Math.cos(angle)+v*Math.sin(angle),z:g.mapY-u*Math.sin(angle)+v*Math.cos(angle),label:'現在地',here:true});
  }
  const lines=data.geo.features.filter(f=>f.kind==='river').map(f=>f.points.map(p=>[p.x,p.y]));
  return {...m,markers,sample,lines,span:18,cx:-2,cz:-1.6};
}
const SURVEY_SCALE=1/560;
const shoreStops=['edgecamp','grove','reedbridge','springbank','reedbed','farmyard','lakeinlet','lakerise','gaugebeach','driftbay','westshore','treeline','springhead','moraineseat','snowtracks','ptarmigan','highsummit'];
const separation=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Start on the nearest surveyed stretch of path, split it at the player's
// perpendicular projection, and follow only edges present in the walking world.
export function shoreWalkingRoute(world,player,id){
  if(typeof id!=='string')return null;
  const coastStop=world.hinterland && (id.startsWith('inland-')||['dunes','fishmarket','quay','breakwater'].includes(id));
  if(!coastStop && (!world.expeditionWetland || !shoreStops.includes(id)))return null;
  const adjacency=new Map(),cost=new Map(),previous=new Map();
  let start=null;
  for(const seg of world.segments){
    for(const [a,b] of [[seg.a,seg.b],[seg.b,seg.a]]){
      if(!adjacency.has(a.id))adjacency.set(a.id,[]);
      adjacency.get(a.id).push(b);
    }
    const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,length2=dx*dx+dz*dz;
    if(!length2)continue;
    const t=Math.max(0,Math.min(1,((player.x-seg.a.x)*dx+(player.z-seg.a.z)*dz)/length2));
    const foot={x:seg.a.x+t*dx,z:seg.a.z+t*dz},d=separation(player,foot);
    if(d<=seg.half+26 && (!start || d<start.d))start={seg,foot,d};
  }
  if(!start)return null;
  for(const q of [start.seg.a,start.seg.b])cost.set(q.id,separation(start.foot,q));
  const pending=new Set(adjacency.keys());
  while(pending.size){
    let next=null,value=Infinity;
    for(const key of pending)if((cost.get(key)??Infinity)<value){next=key;value=cost.get(key);}
    if(next===null || next===id)break;
    pending.delete(next);
    const source=world.spots.find(s=>s.id===next);
    for(const target of adjacency.get(next)){
      const distance=value+separation(source,target);
      if(distance<(cost.get(target.id)??Infinity)){
        cost.set(target.id,distance);previous.set(target.id,next);
      }
    }
  }
  if(!cost.has(id))return null;
  const waypoints=[];
  for(let key=id;key;key=previous.get(key))waypoints.unshift(world.spots.find(s=>s.id===key));
  while(waypoints.length>1 && separation(player,waypoints[0])<30)waypoints.shift();
  return {foot:start.foot,waypoints};
}

function mapPath(points){
  const result=[];
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],steps=Math.max(1,Math.ceil(separation(a,b)/70));
    for(let j=0;j<steps;j++)result.push([(a.x+(b.x-a.x)*j/steps)*SURVEY_SCALE,(a.z+(b.z-a.z)*j/steps)*SURVEY_SCALE]);
  }
  const end=points.at(-1);result.push([end.x*SURVEY_SCALE,end.z*SURVEY_SCALE]);return result;
}

export function atlasLocal(data){
  const {world,player,ground,shore}=data,scale=SURVEY_SCALE;
  const sample=(x,z)=>{
    const shelf=world.harbour?.artStudy?.reefWalk;
    const onShelf=shelf && Math.abs(z/scale-shelf.z)<shelf.half && x/scale>=shore(world,z/scale)-shelf.reach;
    const wet=!onShelf && world.terrain?.kind==='coast' && (x/scale-shore(world,z/scale))*world.terrain.side>0;
    const height=ground(x/scale,z/scale)*scale;
    const forest=world.landscapeWeight?.(x/scale,z/scale)??1;
    const land=world.expeditionWetland && forest<.4?'#88a788':height>.42?'#879579':height>.16?'#b7b98d':'#dfc596';
    if(world.hinterland && world.hinterland.mask(x/scale,z/scale)>.4){
      const inland=world.hinterland;
      const valley=inland.valley;
      if(valley && valley.weight(x/scale,z/scale)>.52)return {h:height,color:'#a9b786'};
      const dry=inland.dry;
      if(dry && dry.weight(x/scale,z/scale)>.54)return {h:height,color:dry.poolRadius(x/scale,z/scale)<1?'#75aaa0':dry.rock(x/scale,z/scale)>65?'#b38766':'#d3b986'};
      const town=inland.city;
      if(town && town.weight(x/scale,z/scale)>.55)return {h:height,color:Math.abs(x/scale-town.riverX(z/scale))<town.riverWidth(z/scale)?'#73a8ae':height>.23?'#9da480':'#c2af94'};
      const region=inland.survey.expeditionWetland.region(x/scale-inland.dx,z/scale-inland.dz);
      return {h:height,color:region==='snow'?'#e1edea':region==='mountain'?'#a09b83':x/scale>inland.dx?'#b8b682':'#829e75'};
    }
    const upland=world.expeditionWetland?.region(x/scale,z/scale);
    return {h:wet?0:height,color:wet?'#64acb3':upland==='snow'?'#dfebe9':upland==='mountain'?'#a09b83':land};
  };
  const minX=(world.harbour?.mapMinX??world.minX??-world.halfW)*scale,maxX=(world.maxX??world.halfW)*scale,len=world.len*scale;
  const m=mesh(42,75,[minX,maxX,0,len],sample);
  const contours=[],lakeBanks=[];
  if(world.expeditionWetland){
    // Contours use the walking mesh. They expose the low rise and opposite
    // ridge even on a phone where the surveyed vertical scale is subtle.
    for(const face of m.faces){
      const tri=face.map(i=>m.points[i]);
      const min=Math.min(...tri.map(p=>p.h)),max=Math.max(...tri.map(p=>p.h)),step=45*scale;
      for(let h=Math.max(step,Math.ceil(min/step)*step);h<max;h+=step){
        const cut=[];
        for(let i=0;i<3;i++){
          const a=tri[i],b=tri[(i+1)%3];
          if((a.h<h)!==(b.h<h)){
            const t=(h-a.h)/(b.h-a.h);cut.push([a.x+t*(b.x-a.x),a.z+t*(b.z-a.z),h]);
          }
        }
        if(cut.length===2)contours.push(cut);
      }
    }
    // The shoreline is a cartographic overlay. Mixing long water triangles
    // into a painter sort of short land triangles would stripe the basin.
    const wet=world.expeditionWetland;
    const samples=[wet.section(0),...wet.pts.filter(q=>q.z>0 && q.z<world.len)];
    samples.forEach((q,i)=>{
      const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];
      const dx=b.x-a.x,dz=b.z-a.z,f=q.w*.88/(Math.hypot(dx,dz)||1);
      lakeBanks.push([-1,1].map(side=>[(q.x+side*dz*f)*scale,(q.z-side*dx*f)*scale,-9*scale]));
    });
  }
  if(world.hinterland){
    for(const q of world.hinterland.brook.pts)lakeBanks.push([-1,1].map(side=>[(q.x+side*q.w)*scale,q.z*scale,-9*scale]));
  }
  const valleyBanks=[];
  const tributary=world.hinterland?.valley;
  if(tributary){
    const channel=tributary.channel;
    for(let i=0;i<channel.length;i++){
      const p=channel[i],a=channel[Math.max(0,i-1)],b=channel[Math.min(channel.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],f=p[2]/Math.hypot(dx,dz);
      valleyBanks.push([-1,1].map(side=>[(p[0]-dz*f*side)*scale,(p[1]+dx*f*side)*scale,p[3]*scale]));
    }
  }
  const townBanks=[];
  if(world.hinterland?.city){
    const town=world.hinterland.city;
    for(let z=3340;z<8600;z+=44)townBanks.push([-1,1].map(side=>[(town.riverX(z)+side*town.riverWidth(z))*scale,z*scale,0]));
  }
  const markers=(world.spots||[]).filter(s=>(world.hinterland && s.id.startsWith('inland-'))||(world.expeditionWetland && shoreStops.includes(s.id))||s.hub||['fishmarket','quay','breakwater','rockpool','farCape','islandPier','reedbed','reedbridge','springbank'].includes(s.id)).map(s=>({id:s.id,x:s.x*scale,z:s.z*scale,label:s.label||s.name||s.id}));
  markers.push({x:player.x*scale,z:player.z*scale,label:'現在地',here:true});
  const lines=[];
  if(world.expeditionWetland||world.hinterland)for(const {a,b} of world.segments)lines.push(mapPath([a,b]));
  const shelf=world.harbour?.artStudy?.reefWalk;
  if(shelf){const bank=shore(world,shelf.z);lines.push([[bank*scale,shelf.z*scale],[(bank-shelf.reach)*scale,shelf.z*scale]]);markers.push({x:(bank-320)*scale,z:shelf.z*scale,label:'海食洞'});}
  if(world.harbour){
    for(const p of world.harbour.piers ?? [world.harbour.dock]){
      lines.push([[p.ramp*scale,p.z*scale],[p.end*scale,p.z*scale]]);
    }
    if(world.harbour.fishingPier){
      const p=world.harbour.artStudy.fishing;
      markers.push({x:p.x*scale,z:p.z*scale,label:'魚市場の釣り桟橋'});
    }
  }
  return {...m,markers,sample,lines,contours,lakeBanks,valleyBanks,townBanks,span:Math.max(len,maxX-minX)*1.18,cx:(minX+maxX)/2,cz:len/2};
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
  const world=atlasWorld(data),isShore=!!(data.world.expeditionWetland||data.world.hinterland);
  let local=isShore?atlasLocal(data):null,model=local||world,yaw=-.18,pitch=.86,zoom=1,last=null,route=null,selected='';
  let picker,walk;
  if(isShore){
    picker=document.createElement('select');picker.setAttribute('aria-label','徒歩で向かう場所');
    picker.add(new Option('行き先を選ぶ',''));
    const stops=data.world.hinterland?['fishmarket','quay','breakwater','dunes','inland-apron','inland-grove','inland-reedbridge','inland-farmyard','inland-gaugebeach','inland-moraineseat','inland-snowtracks','inland-ptarmigan','inland-highsummit']:shoreStops;
    if(data.world.hinterland?.city)stops.push('inland-city-station','inland-city-bakery','inland-city-market','inland-city-eastbank','inland-city-tower');
    if(data.world.hinterland?.valley)stops.push('inland-home-yard','inland-home-house','inland-home-garden','inland-home-pond','inland-home-bigtree');
    if(data.world.hinterland?.dry)stops.push('inland-dry-windnotch','inland-dry-caravan','inland-dry-canyon','inland-dry-oasis');
    for(const stop of stops){
      const spot=data.world.spots.find(s=>s.id===stop);
      if(spot)picker.add(new Option(spot.label,spot.id));
    }
    walk=document.createElement('button');walk.type='button';walk.textContent='道順を案内';
    const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:6px';
    row.append(picker,walk);panel.querySelector('small').after(row);
    picker.onchange=()=>{selected=picker.value;route=shoreWalkingRoute(data.world,data.player,selected);refresh();};
    walk.onclick=()=>{if(route)data.followShore?.(route.waypoints);};
  }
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
    for(const banks of [model.lakeBanks,model.townBanks,model.valleyBanks]){
      if(!banks?.length)continue;
      ctx.beginPath();ctx.moveTo(...project(...banks[0][0]).slice(0,2));
      for(const q of banks)ctx.lineTo(...project(...q[0]).slice(0,2));
      for(let i=banks.length-1;i>=0;i--)ctx.lineTo(...project(...banks[i][1]).slice(0,2));
      ctx.closePath();ctx.fillStyle='#72abb1';ctx.fill();
    }
    if(model.contours?.length){
      ctx.beginPath();
      for(const [a,b] of model.contours){
        const p=project(...a),q=project(...b);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      }
      ctx.strokeStyle='rgba(49,76,58,.32)';ctx.lineWidth=.65;ctx.stroke();
    }
    function drawLine(line,color,width){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.beginPath();line.forEach(([x,z],i)=>{const [a,b]=project(x,z,model.sample(x,z).h+.02);if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});ctx.stroke();
    }
    for(const line of model.lines)drawLine(line,model===world?'#4e98a7':'#806f56',model===local&&isShore?1.5:2.4);
    if(model===local && route)drawLine(mapPath([route.foot,...route.waypoints]),'#ac4b25',3.5);
    let used=[];
    const priority=m=>m.here?2:m.id===selected?1:0;
    for(const m of [...model.markers].sort((a,b)=>priority(b)-priority(a))){
      const [x,y]=project(m.x,m.z,model.sample(m.x,m.z).h+.05);
      ctx.beginPath();ctx.arc(x,y,m.here?5:2.7,0,Math.PI*2);ctx.fillStyle=m.here?'#b94422':'#26494a';ctx.fill();
      ctx.font='bold 12px system-ui';
      const width=ctx.measureText(m.label).width+12;
      if(!m.here&&used.some(p=>Math.abs(x-p.x)<(width+p.width)/2&&Math.abs(y-p.y)<18))continue;
      used.push({x,y,width});ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#fbf6e9';ctx.strokeText(m.label,x,y-8);ctx.fillText(m.label,x,y-8);
    }
  }
  function refresh(){
    const shore=isShore && model===local;
    panel.querySelector('strong').textContent=shore?(data.world.hinterland?'港・水鏡湖・雪嶺の立体地図':'森・水鏡湖・雪嶺の立体地図'):model===world?'世界の立体地図':'足もとの立体地図';
    panel.querySelector('small').textContent=shore
      ? route?'道順　'+route.waypoints.map(q=>q.label).join(' → '):selected?'現在地は小道の外です。茶色の道に戻ると道順を案内できます。':'茶色は歩ける小道、青緑は水辺です。'
      : model===world?'地域の位置と水系を示す鳥瞰図。なぞって回転。':'歩いている地形の高さと現在地。なぞって回転。';
    if(picker){picker.parentElement.style.display=shore?'flex':'none';walk.disabled=!route;}
    switcher.textContent=model===world?'この地域':'世界全体';draw();
  }
  switcher.onclick=()=>{if(!local)local=atlasLocal(data);model=model===world?local:world;zoom=1;refresh();};
  minus.onclick=()=>{zoom=Math.max(.65,zoom/1.25);draw();};plus.onclick=()=>{zoom=Math.min(3.5,zoom*1.25);draw();};
  let pendingDraw=0;
  const invalidate=()=>{if(!pendingDraw)pendingDraw=requestAnimationFrame(()=>{pendingDraw=0;draw();});};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY,e.pointerId];};
  canvas.onpointermove=e=>{if(!last||last[2]!==e.pointerId)return;yaw+=(e.clientX-last[0])*.009;pitch=Math.min(1.4,Math.max(.22,pitch+(e.clientY-last[1])*.008));last=[e.clientX,e.clientY,e.pointerId];invalidate();};
  canvas.onpointerup=canvas.onpointercancel=()=>{last=null;};
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  function dispose(){observer.disconnect();if(pendingDraw)cancelAnimationFrame(pendingDraw);panel.remove();onClose();}
  close.onclick=dispose;refresh();close.focus();return dispose;
}
