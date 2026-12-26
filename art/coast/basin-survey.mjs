import {palette,shores} from './basin-survey-data.mjs';
import {fromSeaChart,toSeaChart,voyageNavigation} from './offshore-passage.mjs';
import {relief} from './voyage-relief.mjs';
import {REEF_DROP} from './reef-passage.mjs';

// The chart uses one scale on all three axes. Its north points up; the deck
// navigator uses the same horizontal space with south pointing down the page.
const scale=1/560;
export const basinPoint=point=>({x:point.x*scale,z:-point.z*scale});
export function surveyedPoint(region,x,z,height=0){
  return {...basinPoint(toSeaChart(region,x,z)),h:height*scale};
}
function onMap(region,x,z){
  return basinPoint(toSeaChart(region,x,z));
}

function rowHeight(survey,row,x){
  const col=Math.max(0,Math.min(survey.columns,(x-row[1])/(survey.maxX-row[1])*survey.columns));
  const i=Math.floor(col),heights=row[3];
  return heights[i]+((heights[i+1]??heights[i])-heights[i])*(col-i);
}
export function surveyedHeight(region,x,z){
  const s=shores[region];
  if(z<0||z>s.len||x>s.maxX)return null;
  let lower=0,upper=s.rows.length-1;
  while(upper-lower>1){
    const mid=(lower+upper)>>1;
    if(s.rows[mid][0]<=z)lower=mid;else upper=mid;
  }
  const a=s.rows[lower],b=s.rows[upper],t=(z-a[0])/(b[0]-a[0]);
  if(x<a[1]+(b[1]-a[1])*t)return null;
  return rowHeight(s,a,x)*(1-t)+rowHeight(s,b,x)*t;
}

export function basinSurvey(world,player,outer=!!world.harbour?.fishingPier,visited={},walkingPierHeight=null){
  const points=[],faces=[],overviewFaces=[],lines=[],rivers=[],piers=[],routes=[],cables=[],markers=[],layers=[];
  const sample=(x,z)=>{
    const chart={x:x/scale,z:-z/scale};
    for(const region of ['sea','jungle']){
      const point=fromSeaChart(region,chart);
      const y=surveyedHeight(region,point.x,point.z);
      if(y!==null)return {h:y*scale,color:'#899c77'};
    }
    return {h:0,color:'#8bbcc4'};
  };
  function vertex(region,x,z,height,color){
    points.push({...onMap(region,x,z),h:height*scale,color});
    return points.length-1;
  }
  function linePoint(region,x,z,height){
    const p=onMap(region,x,z);
    return [p.x,p.z,(height??surveyedHeight(region,x,z)??0)*scale];
  }
  const nav=voyageNavigation(outer),coastlines={};
  for(const [region,s] of Object.entries(shores)){
    const first=points.length;
    const rowIndices=[0];
    for(let j=1;j<s.rows.length-1;j++){
      const [z,x]=s.rows[j],last=s.rows[rowIndices.at(-1)],next=s.rows[j+1];
      const linear=last[1]+(next[1]-last[1])*(z-last[0])/(next[0]-last[0]);
      // Keep every turn in the shore, landing and ridge. Long straight
      // stretches can share a row when the whole chart is smaller than 400px.
      if(z-last[0]>=220 || Math.abs(x-linear)>13 || s.paths.some(p=>p[1]===z))rowIndices.push(j);
    }
    rowIndices.push(s.rows.length-1);
    for(let j=1;j<rowIndices.length;j++){
      const a=first+rowIndices[j-1]*(s.columns+1),b=first+rowIndices[j]*(s.columns+1);
      for(let i=0;i<s.columns;i+=2){
        const next=Math.min(s.columns,i+2);
        overviewFaces.push([a+i,a+next,b+next],[a+i,b+next,b+i]);
      }
    }
    coastlines[region]=s.rows.map(([z,x])=>linePoint(region,x,z,0)).sort((a,b)=>a[1]-b[1]);
    for(const [j,[z,coast,paint,heights]] of s.rows.entries()){
      heights.forEach((height,i)=>{
        const x=coast+(s.maxX-coast)*i/s.columns;
        const k=vertex(region,x,z,height,palette[parseInt(paint[i],36)]);
        if(j&&i){const last=k-s.columns-1;faces.push([last-1,last,k],[last-1,k,k-1]);}
      });
    }
    if(s.shelf){
      let prev=[];
      for(const section of s.shelf){
        const row=section.map(([x,z,h])=>vertex(region,x,z,h,'#9a9983'));
        for(let i=1;i<row.length&&prev.length;i++)faces.push([prev[i-1],prev[i],row[i]],[prev[i-1],row[i],row[i-1]]);
        prev=row;
      }
    }
    for(const [ax,az,bx,bz] of s.roads){
      const n=Math.max(1,Math.ceil(Math.hypot(ax-bx,az-bz)/160));
      lines.push(Array.from({length:n+1},(_,i)=>linePoint(region,ax+(bx-ax)*i/n,az+(bz-az)*i/n)));
    }
    const useLocal=region===world.regionId;
    const docks=region==='sea'&&!outer?s.near.paths:s.paths;
    const physical=useLocal&&world.harbour?.piers;
    for(const [ax,az,bx,bz] of (physical?physical.map(p=>[p.ramp,p.z,p.end,p.z]):docks)){
      piers.push([linePoint(region,ax,az,55),linePoint(region,bx,bz,55)]);
    }
    for(const bank of s.water)rivers.push(bank.map(pair=>pair.map(([x,z,h])=>linePoint(region,x,z,h))));
    const cable=useLocal&&world.hinterland?.lift?.cable;
    if(region==='sea' && (s.line.length||cable))cables.push((cable?cable.map(p=>[p.x,p.z,p.height]):s.line).map(([x,z,h])=>linePoint(region,x,z,h)));
    if(region==='sea' && s.summit && (world.gondolaUpper||visited.sky)){
      const [x,z,h]=s.summit;
      markers.push({...surveyedPoint('sea',x,z,h),id:'upper-platform',label:'星の上駅'});
    }
    for(const [id,label,x,z] of s.pins){
      if(id==='sea-landing'&&!outer){
        const [nx,nz]=s.near.landing;
        markers.push({...onMap(region,nx,nz),id,label:'市場の桟橋'});
      }else markers.push({...onMap(region,x,z),id,label});
    }
  }
  // Only the water between measured shorelines is surveyed. The back and
  // ends of a terrain tile are map limits, never an invented coastline.
  const channel=[...coastlines.sea,...coastlines.jungle.slice().reverse()];
  const islandFaces=faces.length;
  for(const rows of relief.sea.islets){
    rows.forEach((row,j)=>row.forEach(([x,y,z],i)=>{
      const k=vertex('sea',x,z,y,y>50?'#929c88':'#a6ab94');
      if(j&&i){const prev=k-row.length;faces.push([prev-1,prev,k],[prev-1,k,k-1]);}
    }));
  }
  overviewFaces.push(...faces.slice(islandFaces));
  const ferry=[];
  for(let i=0;i<=64;i++){
    const p=basinPoint(nav.position(false,i/64));ferry.push([p.x,p.z,0]);
  }
  routes.push({sea:true,points:ferry});
  let here;
  const rockMouth=shores.sea.pins.find(pin=>pin[0]==='seacave');
  if(rockMouth && (world.regionId==='deepsea'||visited.deep)){
    const [, ,x,z]=rockMouth;
    const marker={...surveyedPoint('sea',x,z,-REEF_DROP),id:'deep-reef',label:'深海の浮上点',layer:'deep'};
    layers.push({marker,ground:(surveyedHeight('sea',x,z)??0)*scale,linked:true,sky:false});
    markers.push(marker);
  }
  if(world.regionId==='deepsea'){
    const mouth=world.spots.find(s=>s.id==='reef');
    // The authored sea and deep-sea frames have the same horizontal axes.
    // The trial lines up the player's two boarding points at the vertical seam.
    here=surveyedPoint('sea',rockMouth[2]+player.x-mouth.x,rockMouth[3]+player.z-mouth.z,-REEF_DROP);
  }else if(world.gondolaUpper){
    const platform=world.spots.find(s=>s.id==='stop'),summit=shores.sea.summit;
    here=surveyedPoint('sea',summit[0]+player.x-platform.x,summit[1]+player.z-platform.z,summit[2]);
  }else{
    here=onMap(world.regionId,player.x,player.z);
    if(walkingPierHeight!=null)here.h=walkingPierHeight*scale;
  }
  markers.push({...here,label:'現在地',here:true});
  const bounds=points.reduce((a,p)=>[Math.min(a[0],p.x),Math.max(a[1],p.x),Math.min(a[2],p.z),Math.max(a[3],p.z)],[Infinity,-Infinity,Infinity,-Infinity]);
  return {points,faces,overviewFaces,lines,rivers,piers,cables,markers,routes,channel,coastlines:Object.values(coastlines),layers,sample,
    span:Math.max(bounds[1]-bounds[0],bounds[3]-bounds[2])*1.1,cx:(bounds[0]+bounds[1])*.5,cz:(bounds[2]+bounds[3])*.5};
}
