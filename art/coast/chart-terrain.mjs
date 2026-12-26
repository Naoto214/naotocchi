// Relief for the regional-scale chart uses the published geography, while the
// local survey samples gameplay terrain directly. A gap in an undiscovered
// feature must not join two otherwise visible sections of river or mountain.
export function featureStrokes(features,kind) {
  const lines=[];
  for(const feature of features.filter(f=>f.kind===kind)){
    let line=[];
    for(const p of feature.points){
      if(p.on===false){
        if(line.length>1)lines.push(line);
        line=[];
      }else line.push([p.x,p.y]);
    }
    if(line.length>1)lines.push(line);
  }
  return lines;
}
function polygonContains(x,z,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const p=points[i],q=points[j];
    if((p.y>z)!==(q.y>z) && x<(q.x-p.x)*(z-p.y)/(q.y-p.y)+p.x)inside=!inside;
  }
  return inside;
}
function segmentField(lines){
  const segments=[];
  for(const points of lines)for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az;
    segments.push({ax,az,dx,dz,inv:1/(dx*dx+dz*dz||1)});
  }
  return (x,z)=>{
    let shortest=Infinity;
    for(const e of segments){
      const px=x-e.ax,pz=z-e.az,t=Math.max(0,Math.min(1,(px*e.dx+pz*e.dz)*e.inv));
      shortest=Math.min(shortest,(px-t*e.dx)**2+(pz-t*e.dz)**2);
    }
    return shortest;
  };
}
export function regionalHeights(regions,features,biomes,shape){
  const land=regions.map(([id,g])=>{
    const {rx,ry}=shape(id),theta=g.axis*Math.PI/180;
    return {id,g,rx:rx+.95,ry:ry+.95,c:Math.cos(theta),s:Math.sin(theta)};
  });
  const ranges=segmentField(featureStrokes(features,'range'));
  const rivers=segmentField(featureStrokes(features,'river'));
  const shores=featureStrokes(features,'coast').flatMap(line=>line.slice(1).map((b,i)=>[line[i],b]));
  const polygons=features.filter(f=>['lake','bay','island'].includes(f.kind) && f.points.every(p=>p.on!==false));
  return (x,z)=>{
    let best=-Infinity,id=null;
    for(const {id:key,g,rx,ry,c,s} of land){
      const dx=x-g.mapX,dz=z-g.mapY,u=dx*c-dz*s,v=dx*s+dz*c;
      const h=(1-Math.hypot(u/rx,v/ry))*biomes[key][0];
      if(h>best){best=h;id=key;}
    }
    const poly=polygons.find(p=>polygonContains(x,z,p.points));
    if(poly?.kind==='lake')return {h:.38,color:'#69aaa9'};
    if(poly?.kind==='bay')return {h:0,color:'#95c8ba'};
    if(poly?.kind==='island'){
      const g=land.find(r=>r.id==='jungle')?.g;
      const height=g?Math.max(.12,1.55-Math.hypot(x-g.mapX,z-g.mapY)*1.65):.12;
      return {h:height,color:height>.5?'#54866a':'#95af80'};
    }
    if(id==='jungle')best=-1;
    for(const [[ax,az],[bx,bz]] of shores){
      if(x>=ax && x<=bx){
        const coastline=az+(bz-az)*(x-ax)/(bx-ax);
        if(z<coastline)return {h:0,color:z>coastline-.5?'#9bcfc4':'#669eab'};
        if(z<coastline+.8)best=Math.max(best,Math.min(.19,(z-coastline)*.52));
      }
    }
    const ridge=Math.exp(-ranges(x,z)*3.3)*(1.2+.27*Math.cos(z*6+x*1.4));
    let h=Math.max(0,Number.isFinite(best)?best:0)*.66+ridge;
    const valley=1-Math.exp(-rivers(x,z)*4.2);
    h*=.45+.55*valley;
    const color=h>.015?(ridge>.91?'#a9ad94':biomes[id]?.[1]||'#b5b99b'):best>-.27?'#8bc3bb':'#679fad';
    return {h,color};
  };
}
