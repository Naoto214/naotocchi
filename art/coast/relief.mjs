import {featureStrokes,regionalHeights} from './chart-terrain.mjs';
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
      if(!site || !geo)continue;
      const dx=data.player.x-site.x,dz=data.player.z-site.z,d2=dx*dx+dz*dz;
      if(d2<1e-9){x=geo.mapX;z=geo.mapY;weight=1;break;}
      const w=1/(d2*d2);
      x+=w*(geo.mapX-dx*.00034);z+=w*(geo.mapY+dz*.00045);weight+=w;
    }
    return {x:x/weight,z:z/weight,label:'現在地',here:true};
}
export function atlasWorld(data){
  const record=data.discovery;
  const known=record && new Set(record.regions.map(r=>r.id));
  const regions=Object.entries(data.geo.regions).filter(([id,g])=>g.layer==='ground' && (!known||known.has(id)));
  const features=record?.features??data.geo.features;
  const sample=regionalHeights(regions,features,biome,data.shape);
  const m=mesh(49,53,[-9.2,5.4,-10.2,7],sample);
  const markers=regions.map(([id,g])=>({id,x:g.mapX,z:g.mapY,label:data.label(id)}));
  const layers=[];
  for(const [key,anchor] of Object.entries(record?.axis??{})){
    if(!anchor.on)continue;
    const ground=sample(anchor.x,anchor.y).h;
    const sky=key==='sky',height=sky?ground+2.6:-1.45;
    const linked=record.links.some(l=>l.a===anchor.region || l.b===anchor.region);
    const marker={id:anchor.region,x:anchor.x,z:anchor.y,h:height,label:anchor.short,layer:key};
    layers.push({marker,ground,linked,sky});
    if(data.world.regionId===anchor.region)markers.push({...marker,label:'現在地',here:true});
  }
  const g=data.geo.regions[data.world.regionId];
  if(data.world.expeditionWetland){
    // Survey control points register this one physical watershed to the
    // approved regional chart. Between them the position moves continuously.
    const anchors=[['grove','forest'],['farmyard','countryside'],['gaugebeach','river_lake'],
      ['moraineseat','mountain'],['highsummit','snow']];
    markers.push(chartLocation(data,anchors));
  }else if(data.world.hinterland){
    const control=[['inland-apron','sea'],['inland-grove','forest'],['inland-farmyard','countryside'],
      ['inland-gaugebeach','river_lake'],['inland-moraineseat','mountain'],['inland-highsummit','snow'],
      ['inland-city-square','city'],['inland-dry-oasis','desert'],['inland-home-yard','home']];
    markers.push(chartLocation(data,control));
  }else if(g?.layer==='ground'){
    const {rx,ry}=data.shape(data.world.regionId),angle=g.axis*Math.PI/180;
    const u=data.player.x/data.world.halfW*rx,v=(data.player.z/data.world.len*2-1)*ry;
    markers.push({x:g.mapX+u*Math.cos(angle)+v*Math.sin(angle),z:g.mapY-u*Math.sin(angle)+v*Math.cos(angle),label:'現在地',here:true});
  }
  const lines=featureStrokes(features,'river');
  const routes=(record?.links??[]).filter(l=>l.layer==='ground' || l.special==='sea')
    .map(l=>({sea:l.special==='sea',points:[[l.ax,l.ay],[l.bx,l.by]]}));
  markers.push(...layers.map(l=>l.marker));
  return {...m,markers,sample,lines,layers,routes,span:18,cx:-2,cz:-1.6};
}
const SURVEY_SCALE=1/560;
const shoreStops=['edgecamp','grove','reedbridge','springbank','reedbed','farmyard','lakeinlet','lakerise','gaugebeach','driftbay','westshore','treeline','springhead','moraineseat','snowtracks','ptarmigan','highsummit'];
const separation=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Start on the nearest surveyed stretch of path, split it at the player's
// perpendicular projection, and follow only edges present in the walking world.
export function shoreWalkingRoute(world,player,id){
  if(typeof id!=='string')return null;
  const coastStop=world.hinterland && (id.startsWith('inland-')||['dunes','fishmarket','quay','breakwater','seacave'].includes(id));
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
    const span=shelf?.spanAt?.(shore(world,z/scale)-x/scale);
    const onShelf=shelf && (span ? z/scale>=span[0] && z/scale<=span[1] : Math.abs(z/scale-shelf.z)<shelf.half) && x/scale>=shore(world,z/scale)-shelf.reach;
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
  const here={x:player.x*scale,z:player.z*scale,label:'現在地',here:true};
  if(data.walkingPierHeight!=null)here.h=data.walkingPierHeight*scale;
  markers.push(here);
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
  const cables=world.hinterland?.lift?[world.hinterland.lift.cable.map(p=>[p.x*scale,p.z*scale,p.height*scale])]:[];
  return {...m,markers,sample,lines,cables,contours,lakeBanks,valleyBanks,townBanks,span:Math.max(len,maxX-minX)*1.18,cx:(minX+maxX)/2,cz:len/2};
}
function shaded(hex,k){
  const n=parseInt(hex.slice(1),16);
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map(c=>Math.min(255,Math.round(c*k))).join(',')+')';
}
// Topology and face paint stay fixed while the player rotates the survey.
function terrainPainter(model,faces){
  const {points}=model,px=new Float64Array(points.length),py=new Float64Array(points.length);
  const depth=new Float64Array(points.length),centre=new Float64Array(faces.length);
  const order=Array.from({length:faces.length},(_,i)=>i);
  const paint=faces.map(([a,,c])=>shaded(points[a].color,Math.max(.74,Math.min(1.15,.96+(points[a].h-points[c].h)*.32))));
  return (ctx,w,h,k,co,si,cp,sp,cx,cz)=>{
    for(let i=0;i<points.length;i++){
      const p=points[i],x=p.x-cx,z=p.z-cz,d=-x*si+z*co;
      px[i]=w*.5+k*(x*co+z*si);py[i]=h*.52-k*(d*sp+p.h*cp);depth[i]=d*cp-p.h*sp;
    }
    for(let i=0;i<faces.length;i++){
      const [a,b,c]=faces[i];centre[i]=depth[a]+depth[b]+depth[c];
    }
    order.sort((a,b)=>centre[b]-centre[a]||a-b);
    ctx.lineWidth=.55;
    for(const i of order){
      const [a,b,c]=faces[i];
      if((px[a]<-1 && px[b]<-1 && px[c]<-1)||(px[a]>w+1 && px[b]>w+1 && px[c]>w+1) ||
         (py[a]<-1 && py[b]<-1 && py[c]<-1)||(py[a]>h+1 && py[b]>h+1 && py[c]>h+1))continue;
      ctx.fillStyle=ctx.strokeStyle=paint[i];
      ctx.beginPath();ctx.moveTo(px[a],py[a]);ctx.lineTo(px[b],py[b]);ctx.lineTo(px[c],py[c]);ctx.closePath();ctx.fill();ctx.stroke();
    }
  };
}
export function openRelief(host,data,onClose){
  const panel=document.createElement('section');
  panel.setAttribute('aria-label','立体地図');
  panel.style.cssText='position:absolute;inset:0;display:flex;flex-flow:column;background:#edf0de;color:#203f40;z-index:12;padding:8px;gap:6px';
  panel.innerHTML='<strong>世界の立体地図</strong><canvas aria-label="一本指で回転、二本指で移動と拡大" style="width:100%;height:0;flex:1;touch-action:none"></canvas><small></small><div style="display:flex;gap:4px"><button type="button">この地域</button><button type="button" aria-label="縮小">−</button><button type="button" aria-label="拡大">＋</button><button type="button">現在地</button><button type="button">地図に戻る</button></div>';
  host.appendChild(panel);
  const [switcher,minus,plus,locate,close]=panel.querySelectorAll('button'),canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
  const basin=data.basin,world=basin||atlasWorld(data),isShore=!data.atSea && !!(data.world.expeditionWetland||data.world.hinterland);
  let local=isShore?atlasLocal(data):null,model=local||world,yaw=-.18,pitch=.86,zoom=1,focus=null,route=null,selected='';
  let picker,walk,shipPin,updateShip;
  if(model===basin){yaw=-.57; pitch=.98;}
  if(data.atSea){
    switcher.hidden=true;
    shipPin=document.createElement('span');shipPin.setAttribute('aria-label',data.vehicleLabel||'航行中の船');
    shipPin.textContent='●';shipPin.style.cssText='position:absolute;color:#b94422;font:900 19px system-ui;line-height:1;text-shadow:0 0 2px white;transform:translate(-50%,-50%);pointer-events:none';
    panel.appendChild(shipPin);
  }
  if(isShore){
    picker=document.createElement('select');picker.setAttribute('aria-label','徒歩で向かう場所');
    picker.add(new Option('行き先を選ぶ',''));
    const stops=data.world.hinterland?['fishmarket','quay','breakwater','seacave','dunes','inland-apron','inland-grove','inland-reedbridge','inland-farmyard','inland-gaugebeach','inland-moraineseat','inland-snowtracks','inland-ptarmigan','inland-highsummit']:shoreStops;
    if(data.world.hinterland?.city)stops.push('inland-city-station','inland-city-bakery','inland-city-market','inland-city-eastbank','inland-city-tower');
    if(data.world.hinterland?.valley)stops.push('inland-home-yard','inland-home-house','inland-home-garden','inland-home-pond','inland-home-bigtree');
    if(data.world.hinterland?.dry)stops.push('inland-dry-windnotch','inland-dry-caravan','inland-dry-canyon','inland-dry-oasis');
    if(data.world.hinterland?.lift)stops.push('inland-lift-torii','inland-lift-platform');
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
  const painters=new WeakMap();
  function draw(){
    const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
    if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio||1),pixelsW=Math.round(w*dpr),pixelsH=Math.round(h*dpr);
    if(canvas.width!==pixelsW)canvas.width=pixelsW;
    if(canvas.height!==pixelsH)canvas.height=pixelsH;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineCap='butt';ctx.lineJoin='miter';ctx.setLineDash([]);ctx.fillStyle=model===basin?'#f3eedc':'#dbe8dd';ctx.fillRect(0,0,w,h);
    const k=Math.min(w,h)*zoom/model.span,co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const cx=focus?.x??model.cx,cz=focus?.z??model.cz;
    function project(x,z,e){
      x-=cx;z-=cz;const depth=-x*si+z*co;
      return [w*.5+k*(x*co+z*si),h*.52-k*(depth*sp+e*cp),depth*cp-e*sp];
    }
    if(model.channel){
      ctx.beginPath();
      model.channel.forEach(([x,z],i)=>{const [u,v]=project(x,z,0);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v);});
      ctx.closePath();ctx.fillStyle='#a3cbd0';ctx.fill();
    }
    const faces=zoom<1.55 && model.overviewFaces ? model.overviewFaces : model.faces;
    if(!painters.has(faces))painters.set(faces,terrainPainter(model,faces));
    painters.get(faces)(ctx,w,h,k,co,si,cp,sp,cx,cz);
    for(const banks of model.rivers??[model.lakeBanks,model.townBanks,model.valleyBanks]){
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
      ctx.beginPath();line.forEach(([x,z,e],i)=>{const [a,b]=project(x,z,e??(model.sample(x,z).h+.02));if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});ctx.stroke();
    }
    for(const line of model.coastlines??[])drawLine(line,'#6d9890',1);
    for(const line of model.lines)drawLine(line,model===world&&!basin?'#4e98a7':'#806f56',model===basin?.85:model===local&&isShore?1.5:2.4);
    for(const line of model.piers??[])drawLine(line,'#65492f',2.3);
    for(const cable of model.cables??[])drawLine(cable,'#725777',1.35);
    if(model===world){
      for(const r of model.routes){
        ctx.setLineDash(r.sea?[2,3]:[4,3]);
        drawLine(r.points,r.sea?'#315e77':'#826547',1.5);
      }
      ctx.setLineDash([]);
      for(const {marker,ground,linked,sky} of model.layers){
        const [x,y]=project(marker.x,marker.z,marker.h),[bx,by]=project(marker.x,marker.z,ground);
        ctx.strokeStyle=sky?'#695880':'#376779';ctx.lineWidth=1.2;
        ctx.setLineDash(linked&&sky?[]:[2,3]);ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([]);
        if(linked&&sky){
          ctx.fillStyle='#866f50';
          for(const t of [.3,.7])ctx.fillRect(x-2,y*t+by*(1-t),4,3);
        }
      }
    }
    if(model===local && route)drawLine(mapPath([route.foot,...route.waypoints]),'#ac4b25',3.5);
    const used=[];
    const regional={'sea-landing':'本土の港','jungle-landing':'ジャングル島の港','inland-highsummit':'雪嶺','inland-city-square':'庄内川の街','inland-dry-oasis':'砂漠のオアシス','inland-grove':'こなら林','inland-lift-platform':'山ろく駅','upper-platform':'星の上駅'};
    const priority=m=>m.here?5:m.id===selected||m.layer?4:(m.id?.endsWith('-landing')||m.id==='upper-platform')?3:regional[m.id]?2:0;
    let walkingPin=null;
    function labelAt(label,x,y){
      ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#fbf6e9';
      ctx.strokeText(label,x,y-8);ctx.fillText(label,x,y-8);
    }
    for(const m of [...model.markers].sort((a,b)=>priority(b)-priority(a))){
      if(m.here && data.atSea)continue;
      const [x,y]=project(m.x,m.z,m.h??model.sample(m.x,m.z).h+.05);
      if(m.here){
        walkingPin={x,y,label:m.label};
      }else{
        ctx.beginPath();ctx.arc(x,y,2.7,0,Math.PI*2);ctx.fillStyle=m.layer==='sky'?'#685486':m.layer==='deep'?'#235b77':'#26494a';ctx.fill();
      }
      if(model===basin && zoom<1.45 && !m.here && !m.layer && !regional[m.id])continue;
      const label=model===basin && zoom<1.45 && regional[m.id] ? (m.id==='sea-landing'?m.label:regional[m.id]):m.label;
      ctx.font='bold 12px system-ui';
      const width=ctx.measureText(label).width+12;
      if(!m.here){
        if(used.some(p=>Math.abs(x-p.x)<(width+p.width)/2&&Math.abs(y-p.y)<18))continue;
        // A label above a nearby landmark may extend into the location dot
        // even when it clears the location label higher up.
        if(walkingPin && Math.abs(x-walkingPin.x)<width/2+6 && y-22<walkingPin.y+6 && y-5>walkingPin.y-6)continue;
      }
      used.push({x,y,width});
      if(!m.here)labelAt(label,x,y);
    }
    if(walkingPin){
      const {x,y,label}=walkingPin;
      ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.strokeStyle='#fff8e5';ctx.lineWidth=2.5;ctx.stroke();
      ctx.fillStyle='#b94422';ctx.fill();labelAt(label,x,y);
    }
    if(model===basin){
      const ox=25,oy=30,dx=si,dy=-co*sp,length=Math.hypot(dx,dy);
      const nx=dx/length,ny=dy/length;
      ctx.beginPath();ctx.arc(ox,oy,18,0,Math.PI*2);ctx.fillStyle='#f7f3e5';ctx.fill();
      ctx.strokeStyle='#899a91';ctx.lineWidth=1;ctx.stroke();
      ctx.beginPath();ctx.moveTo(ox+11*nx,oy+11*ny);ctx.lineTo(ox-7*nx-4*ny,oy-7*ny+4*nx);ctx.lineTo(ox-7*nx+4*ny,oy-7*ny-4*nx);ctx.closePath();ctx.fillStyle='#38585b';ctx.fill();
      ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.fillText('北',ox+23*nx,oy+23*ny+3);
    }
    if(shipPin){
      updateShip=()=>{
        const pos=data.shipPosition();
        if(!pos){dispose();return;}
        const [x,y]=project(pos.x,pos.z,pos.h??0);
        shipPin.hidden=x<0 || x>w || y<0 || y>h;
        shipPin.style.left=(canvas.offsetLeft+x)+'px';shipPin.style.top=(canvas.offsetTop+y)+'px';
      };
      updateShip();
    }
  }
  function refresh(){
    const shore=isShore && model===local;
    panel.querySelector('strong').textContent=shore?(data.world.hinterland?'港・水鏡湖・雪嶺の立体地図':'森・水鏡湖・雪嶺の立体地図'):model===basin?'本土と島の立体地図':model===world?'世界の立体地図':'足もとの立体地図';
    panel.querySelector('small').textContent=shore
      ? route?'道順　'+route.waypoints.map(q=>q.label).join(' → '):selected?'現在地は小道の外です。茶色の道に戻ると道順を案内できます。':'茶色は歩ける小道、青緑は水辺です。'
      : model===basin?'茶色は道、破線は船の航路、紫はゴンドラ。余白は測量範囲外です。':model===world?'見つけた地域の山並みと水系。破線は記録した経路です。なぞって回転。':'歩いている地形の高さと現在地。なぞって回転。';
    if(picker){picker.parentElement.style.display=shore?'flex':'none';walk.disabled=!route;}
    locate.disabled=!model.markers.some(m=>m.here);
    locate.textContent=focus?'全景':'現在地';
    if(data.vehicleLabel)close.textContent='ゴンドラへ戻る';
    switcher.textContent=model===world?'この地域':basin?'本土と島':'世界全体';draw();
  }
  switcher.onclick=()=>{if(!local)local=atlasLocal(data);model=model===world?local:world;zoom=1;focus=null;if(model===basin){yaw=-.57;pitch=.98;}refresh();};
  minus.onclick=()=>{zoom=Math.max(.65,zoom/1.25);draw();};plus.onclick=()=>{zoom=Math.min(3.5,zoom*1.25);draw();};
  let pendingDraw=0;
  const invalidate=()=>{if(!pendingDraw)pendingDraw=requestAnimationFrame(()=>{pendingDraw=0;draw();});};
  locate.onclick=()=>{
    focus=focus?null:data.atSea?data.shipPosition():model.markers.find(m=>m.here);
    zoom=focus?2.5:1;refresh();
  };
  const fingers=new Map();
  function pinch(){
    const [a,b]=fingers.values();
    return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,gap:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  canvas.onpointerdown=e=>{
    if(fingers.size===2)return;
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  canvas.onpointermove=e=>{
    const last=fingers.get(e.pointerId);
    if(!last)return;
    const before=fingers.size===2?pinch():null;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before){
      const after=pinch(),k=Math.min(canvas.clientWidth,canvas.clientHeight)*zoom/model.span;
      const oldZoom=zoom;
      zoom=Math.max(.65,Math.min(3.5,zoom*after.gap/before.gap));
      const rect=canvas.getBoundingClientRect(),ratio=oldZoom/zoom;
      const side=((before.x-rect.left-rect.width*.5)-(after.x-rect.left-rect.width*.5)*ratio)/k;
      const forward=((after.y-rect.top-rect.height*.52)*ratio-(before.y-rect.top-rect.height*.52))/(k*Math.sin(pitch));
      const x=(focus?.x??model.cx)+side*Math.cos(yaw)-forward*Math.sin(yaw);
      const z=(focus?.z??model.cz)+side*Math.sin(yaw)+forward*Math.cos(yaw);
      focus={x:Math.max(model.cx-model.span*.6,Math.min(model.cx+model.span*.6,x)),
        z:Math.max(model.cz-model.span*.6,Math.min(model.cz+model.span*.6,z))};
      locate.textContent='全景';
    }else{
      yaw+=(e.clientX-last.x)*.009;pitch=Math.min(1.4,Math.max(.22,pitch+(e.clientY-last.y)*.008));
    }
    invalidate();
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  const shipClock=shipPin?setInterval(()=>updateShip?.(),160):null;
  let disposed=false;
  function dispose(){if(disposed)return;disposed=true;if(shipClock)clearInterval(shipClock);observer.disconnect();if(pendingDraw)cancelAnimationFrame(pendingDraw);panel.remove();onClose();}
  close.onclick=dispose;refresh();close.focus();return dispose;
}
