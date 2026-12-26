import {relief,offsets} from './voyage-relief.mjs';

// Both ports look west in their own local survey. On the shared chart the
// island is turned by half a revolution. Express waves and celestial bearings
// in that chart so that crossing the streaming boundary cannot reverse them.
export function chartAtSea(fromIsland, progress) {
  const journey=fromIsland ? 1-progress : progress;
  const mainland=journey<.5, leg=2*(mainland?journey:1-journey);
  const out=leg*leg*(2-leg);
  const turning=Math.min(1,leg*3), slip=turning*turning*(3-2*turning);
  const fade=Math.max(0,Math.min(1,(out-.23)/.54));
  return {x:mainland ? -6500*out : -13000+6500*out,
    z:mainland ? -520*slip : -1040+520*slip, cover:fade*fade*(3-2*fade)};
}

const islandOrigin={x:-13000,z:-1040};

// Coordinates are shared with the walking surveys. Only their local axes differ.
export function toSeaChart(region,x,z){
  const berth=relief[region].berth;
  return region==='jungle' ? {x:islandOrigin.x-x+berth.x,z:islandOrigin.z+z-berth.z}
    : {x:x-berth.x,z:berth.z-z};
}
export function fromSeaChart(region,point){
  const berth=relief[region].berth;
  return region==='jungle' ? {x:berth.x+islandOrigin.x-point.x,z:berth.z+point.z-islandOrigin.z}
    : {x:berth.x+point.x,z:berth.z-point.z};
}
const chartPaper=p=>({x:241+p.x*.015,y:73+p.z*.015});
const stacks=[
  {name:'三つ岩',x:-4290,z:-2760,forms:[[-180,-46,173,135,165],[45,12,130,119,292],[151,-100,91,70,114]]},
  {name:'白波瀬',x:-8230,z:1500,forms:[[-168,65,140,90,84],[-19,0,220,137,182],[171,-32,127,86,103]]}
];

export function voyageNavigation(outerPort){
  const start=outerPort?toSeaChart('sea',relief.sea.outerBerth.x,relief.sea.outerBerth.z):{x:0,z:0};
  const position=(fromIsland,progress)=>{
    const point=chartAtSea(fromIsland,progress), mainlandWeight=1-point.x/islandOrigin.x;
    return {x:point.x+start.x*mainlandWeight,z:point.z+start.z*mainlandWeight,cover:point.cover};
  };
  const xy=p=>{const s=chartPaper(p);return s.x.toFixed(1)+' '+s.y.toFixed(1);};
  const shore=Object.entries(relief).map(([region,survey])=>{
    const rows=survey.rows, edge=rows.map(([z,x])=>toSeaChart(region,x,z));
    edge.push(toSeaChart(region,survey.maxX,rows.at(-1)[0]),toSeaChart(region,survey.maxX,rows[0][0]));
    return 'M'+edge.map(xy).join('L')+'Z';
  }).join(' ')+relief.sea.islets.map(rows=>{
    const rim=[...rows.map(r=>r[0]),...rows.map(r=>r.at(-1)).reverse()];
    return ' M'+rim.map(([x,,z])=>xy(toSeaChart('sea',x,z))).join('L')+'Z';
  }).join('');
  const route='M'+Array.from({length:65},(_,i)=>xy(position(false,i/64))).join('L');
  const marks=[...stacks,{...start,name:outerPort?'本土の外港':'本土の港'},{...islandOrigin,name:'島の港'}];
  const labels=marks.map(({name,x,z},index)=>{
    const p=chartPaper({x,z}),port=index>=stacks.length;
    const textX=p.x+(index===3?-23:6),textY=p.y+(port?-8:4);
    const symbol=port?'<rect x="'+(p.x-2)+'" y="'+(p.y-2)+'" width="4" height="4" fill="#734735"/>':
      '<path d="M'+p.x+' '+(p.y-2.5)+'l3 5h-6Z" fill="#665e4c"/>';
    return '<g role="button" tabindex="0" data-seamark="'+index+'" aria-label="'+name+'を甲板から見る" style="cursor:pointer">'+
      '<rect x="'+(textX-7)+'" y="'+(textY-19)+'" width="62" height="34" rx="8" fill="transparent"/>'+
      symbol+'<text x="'+textX+'" y="'+textY+'" text-decoration="underline">'+name+'</text></g>';
  }).join('');
  const chart='<path d="'+shore+'" fill="#94ad87" stroke="#507f71" stroke-width="1.4"/><path d="'+route+'" fill="none" stroke="#476e80" stroke-width="1.6" stroke-dasharray="4 3"/><g font-size="11" fill="#24494b">'+labels+'</g>';
  const bearing=(region,eye,index)=>{
    const target=marks[index],sign=region==='sea'?1:-1;
    if(!target || Math.hypot(target.x-eye.x,target.z-eye.z)<1)return null;
    return Math.atan2(sign*(target.x-eye.x),-sign*(target.z-eye.z));
  };
  return {position,local:fromSeaChart,paper:chartPaper,bearing,chart};
}

// One indexed draw for both surveyed shorelines, their tree crowns and the
// offshore stacks. Their positions and angular sizes always use chart units.
function passageRelief(T,scene,keep,common){
  const positions=[],colours=[],owners=[],indices=[];
  const bounds=Array.from({length:4},()=>new T.Box3());
  const sample=new T.Vector3();
  const vertex=(x,y,z,c,owner)=>{
    positions.push(x,y,z);colours.push(...c);owners.push(owner);
    bounds[owner===3?2:owner===4?3:owner].expandByPoint(sample.set(x,y,z));
    return owners.length-1;
  };
  function form(x,z,y,r,h,rz,c,owner,style,seed){
    const rings=style==='rock'?[[0,.98],[.12,1.04],[.21,.82],[.52,.77],[.72,.62],[.86,.63],[1,.28]] :
      style==='trunk'?[[0,1],[1,.48]] : style==='surf'?[[0,1],[.18,1.05],[.72,.88],[1,.71]] : style==='palm'?[[0,.24],[.59,.72],[.86,1],[1,.21]] : [[0,.62],[.46,1],[.79,.8],[1,.22]];
    const sides=style==='rock'?13:style==='trunk'?3:6,first=owners.length,bend=style==='rock'?.16:.055;
    for(let j=0;j<rings.length;j++){
      const [v,scale]=rings[j];
      for(let i=0;i<sides;i++){
        const a=2*Math.PI*i/sides+seed;
        const ridge=1+.14*Math.sin(3*a+seed)+.08*Math.sin(a*5-v*3);
        const sunward=.92+.13*Math.cos(a+1)+.08*v;
        const light=(style==='rock' && (j===1 || j===5) ? 1.18:1)*sunward;
        vertex(x+r*(Math.cos(a)*ridge*scale+bend*v),y+h*(v+v*(style==='tree'?.13:.035)*Math.sin(a*3+seed)),
          z+rz*Math.sin(a)*ridge*scale,c.map(k=>k*light),owner);
        if(j){const k=first+(j-1)*sides+i,n=first+(j-1)*sides+(i+1)%sides;indices.push(k,n,k+sides,n,n+sides,k+sides);}
      }
    }
    const tip=vertex(x+bend*r,y+1.03*h,z,c,owner),top=first+(rings.length-1)*sides;
    for(let i=0;i<sides;i++)indices.push(top+i,top+(i+1)%sides,tip);
  }
  let coastEnd,seaEnd,reefEnd;
  for(const [id,survey] of Object.entries(relief)){
    if(id==='jungle'){
      seaEnd=indices.length;
      // Keep the reefs between the two port index ranges: either coast can
      // omit its native duplicate on approach without another draw call.
      for(const reef of stacks)for(const [dx,dz,r,rz,h] of reef.forms){
        const seed=dx*.093+dz*.031;
        form(reef.x+dx,reef.z+dz,2,r,-h*.90,rz,[.067,.112,.116],3,'rock',seed);
        form(reef.x+dx,reef.z+dz,-4,r*1.24,8,rz*1.22,[.49,.62,.59],2,'surf',seed);
        form(reef.x+dx,reef.z+dz,-6,r,h,rz,[.215,.209,.19],2,'rock',seed);
      }
      reefEnd=indices.length;
    }
    const owner=id==='sea'?0:1;
    survey.rows.forEach(([z,coast,...heights],row)=>{
      offsets.forEach((distance,col)=>{
        const p=toSeaChart(id,Math.min(survey.maxX,coast+distance),z);
        const lower=survey.undergrowth?.[row][col] || 0;
        const golden=distance<90, hill=heights[col]>180;
        const light=.90+.08*Math.sin(z/230+distance/390)+.06*Math.cos(distance/180);
        const c=(lower>12?[.047,.118,.081]:golden?[.47,.43,.32]:hill?[.16,.24,.21]:[.106,.197,.15]).map(t=>t*light);
        const i=vertex(p.x,heights[col]+lower-1,p.z,c,owner);
        if(row && col){const prev=i-offsets.length;indices.push(prev-1,prev,i-1,prev,i,i-1);}
      });
    });
    for(const [x,z,base,height,radius,palm] of survey.crowns){
      const p=toSeaChart(id,x,z),seed=Math.cos(x*.12+z*.05),thickness=Math.min(height*.58,radius*1.48);
      const colour=[.043+seed*.007,.118+seed*.016,.084+seed*.009];
      // Even a tiny canopy needs a stem on the skyline. Tapering into
      // the same root/foliage positions prevents detached discs at sunset.
      form(p.x,p.z,base,Math.max(9,radius*(palm?.12:.18)),height-thickness*.55,
        Math.max(8,radius*.13),[.086,.094,.075],owner,'trunk',seed);
      form(p.x,p.z,base+height-thickness,radius,thickness,radius*.93,colour,owner,palm?'palm':'tree',seed);
      if(id==='jungle' && !palm && radius>145){
        // One offset bough breaks the skyline of the tall emergent trees.
        // Lower crowns have already been consolidated into the ground LOD.
        form(p.x+radius*.62*Math.sin(z),p.z+radius*.58*Math.cos(x),
          base+height-thickness*1.44,radius*.65,thickness*.90,radius*.70,colour,owner,'tree',seed+.86);
      }
    }
    if(id==='sea')coastEnd=indices.length;
    for(const rows of survey.islets || []){
      for(let i=0;i<rows.length;i++)for(let j=0;j<rows[i].length;j++){
        const [x,y,z]=rows[i][j],p=toSeaChart(id,x,z);
        const colour=j===0 || j===4?[.35,.36,.28]:j===1?[.22,.27,.20]:[.11,.195,.15];
        const k=vertex(p.x,y,p.z,colour,4),stride=rows[i].length;
        if(i && j)indices.push(k-stride-1,k-stride,k-1,k-stride,k,k-1);
      }
    }
  }
  const geom=keep(new T.BufferGeometry());
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geom.setAttribute('landOwner',new T.Float32BufferAttribute(owners,1));
  geom.setIndex(indices);
  const mat=keep(new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:true,
    uniforms:common,
    vertexShader:`attribute float landOwner;uniform vec4 chart;uniform vec3 sun;
      uniform float blend,cover,sunset,night,farClip;
      varying vec3 landColour,surveyPoint;varying float visibility,owner,haze;
      void main(){
        surveyPoint=position;owner=landOwner;
        vec3 offset=position-vec3(chart.x,cameraPosition.y,chart.y);
        float dist=length(offset);
        vec3 dir=offset/max(dist,.1);
        float light=dot(dir,sun)*.5+.5;
        vec3 mist=mix(vec3(.48,.64,.7),vec3(.73,.61,.51),sunset)*(.79+.21*light);
        mist=mix(mist,vec3(.36,.44,.49),cover*.66);
        float veil=1.-exp(-dist*(.000052+cover*.00009));haze=veil;
        landColour=mix(color*mix(vec3(1.),vec3(1.16,.91,.79),sunset),mist,veil);
        landColour=mix(landColour,landColour*vec3(.08,.12,.22),night);
        bool localLand=landOwner==(chart.z>0.?0.:1.) || (landOwner==4. && chart.z>0.);
        visibility=localLand?blend:1.;
        dir.xz*=chart.z;
        // Compress only GPU depth. Off-axis size, elevation and parallax
        // use the genuine 3-D direction; near deck objects keep their depth.
        float shell=min(dist,870.+160.*dist/(7600.+dist));
        vec3 projected=cameraPosition+dir*shell;
        gl_Position=projectionMatrix*viewMatrix*vec4(projected,1.);
        // The shell supplies bearings, not a foreground depth. Actual coast,
        // market roofs and ferry rails must still occlude the distant shore.
        float physical=-((viewMatrix*vec4(dir,0.)).z)*dist;
        float beyond=max(0.,physical-.70*farClip);
        float depth=min(physical,.70*farClip)+.28*farClip*(1.-exp(-beyond/(.28*farClip)));
        gl_Position.z=gl_Position.w*(-projectionMatrix[2][2]+projectionMatrix[3][2]/max(.01,depth));
      }`,
    fragmentShader:`varying vec3 landColour,surveyPoint;varying float visibility,owner,haze;
      uniform vec3 sun;uniform vec4 chart;uniform float clock,night,blend;
      void main(){
        if(visibility<.015)discard;
        vec3 eye=vec3(chart.x,cameraPosition.y,chart.y)-surveyPoint;
        vec3 n=normalize(cross(dFdx(surveyPoint),dFdy(surveyPoint)));
        if(dot(n,eye)<0.)n=-n;
        float incidence=dot(n,sun);
        vec3 colour=landColour*(1.+(.27*incidence+.1*max(0.,n.y))*(1.-haze));
        float alpha=visibility;
        if(owner<2. || owner==4.){
          float foliage=.5*sin(surveyPoint.x*.035+sin(surveyPoint.z*.025))+ .5*sin(surveyPoint.y*.037+surveyPoint.z*.028);
          colour*=1.+.105*foliage*(1.-haze);
        }else if(owner==2.){
          // Strata dip into the surf. Filter the bands by their projected
          // footprint to keep the gullies steady as the ferry recedes.
          float bed=surveyPoint.y*.18+surveyPoint.x*.022+sin(surveyPoint.z*.024);
          float beds=sin(bed)+.46*sin(2.*bed);
          float groove=smoothstep(.48,.9,beds)*(1.-smoothstep(.7,2.9,fwidth(bed)));
          float fissure=sin(surveyPoint.x*.067+surveyPoint.z*.046+sin(bed*.15));
          float wet=1.-smoothstep(10.,34.,surveyPoint.y);
          colour*=1.-(1.-haze)*(.19*groove+.08*smoothstep(.68,.98,fissure)+.20*wet);
          colour+=vec3(.058,.039,.019)*(1.-groove)*max(0.,incidence)*(1.-haze)*(1.-night);
        }else if(owner==3.){
          // The underside is the reflected shoulder of the same reef. A
          // shallow, moving ripple breaks up its reflection as the ship passes.
          float rip=sin(surveyPoint.y*.40+sin(surveyPoint.x*.05)+clock*1.85);
          alpha=blend*(.025+.08*smoothstep(-.7,.65,rip))*(1.-smoothstep(0.,168.,-surveyPoint.y));
          if(alpha<.008)discard;
        }
        gl_FragColor=vec4(colour,alpha);
        #include <colorspace_fragment>
      }`}));
  const farLand=new T.Mesh(geom,mat);
  farLand.name='voyage:surveyed-shores';farLand.frustumCulled=false;farLand.renderOrder=1040.5;
  farLand.layers.enable(1);scene.add(farLand);
  const frustum=new T.Frustum(),projection=new T.Matrix4();
  return (region,blend,eye,camera)=>{
    const own=region==='sea'?0:1,sign=own?-1:1;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let begin=indices.length,end=0;
    for(let owner=0;owner<bounds.length;owner++){
      if(!blend && (owner===own || (owner===3 && own===0)))continue;
      const b=bounds[owner];
      // Test the four sides at the physical chart position. The native far
      // plane is deliberately omitted so a distant island remains visible.
      let inFrame=true;
      for(let i=0;i<4;i++){
        const p=frustum.planes[i],n=p.normal;
        const x=(n.x*sign>=0?b.max.x:b.min.x)-eye.x;
        const z=(n.z*sign>=0?b.max.z:b.min.z)-eye.z;
        const y=(n.y>=0?b.max.y:b.min.y)-camera.position.y;
        if(p.distanceToPoint(camera.position)+n.x*sign*x+n.y*y+n.z*sign*z<0){inFrame=false;break;}
      }
      if(!inFrame)continue;
      begin=Math.min(begin,owner===0?0:owner===3?coastEnd:owner===2?seaEnd:reefEnd);
      end=Math.max(end,owner===0?coastEnd:owner===3?seaEnd:owner===2?reefEnd:indices.length);
    }
    farLand.visible=end>begin;
    if(farLand.visible)geom.setDrawRange(begin,end-begin);
  };
}

export function openSeaPassage(T,scene,keep) {
  const uniforms={
    farClip:{value:10000},chart:{value:new T.Vector4()},sun:{value:new T.Vector3()},blend:{value:0},clock:{value:0},
    sunset:{value:0},night:{value:0},cover:{value:0},wind:{value:.5}
  };
  const material=keep(new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`varying vec3 bearing;
      void main(){bearing=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 bearing;
    uniform vec4 chart;
    uniform vec3 sun;
    uniform float blend,clock,sunset,night,cover,wind;
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.103,.111,.097));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float heave(vec2 p){
      float bank=noise(p*.0047);
      vec2 reach=p+vec2(bank,noise(.011*p+13.5))*40.;
      return sin(dot(reach,vec2(.041,.014))+clock*.88+bank*7.)*(.39+.64*bank)+
        .43*sin(dot(reach,vec2(-.023,.079))-clock*.80+4.*bank);
    }
    vec3 lightField(vec3 r){
      float h=max(0.,r.y),orient=dot(r,sun);
      vec3 low=mix(vec3(.55,.74,.81),vec3(1.20,.63,.35),sunset);
      vec3 high=mix(vec3(.12,.43,.67),vec3(.26,.24,.46),sunset);
      vec3 sky=mix(low,high,1.-exp(-h*4.6));
      vec2 cloudUV=r.xz/(.36+h)*1.8+vec2(clock*.0011,0.);
      float cloud=noise(cloudUV)+.32*noise(cloudUV*3.1);
      vec3 clouds=mix(vec3(.84,.90,.92),vec3(1.03,.74,.66),sunset);
      sky=mix(sky,clouds,smoothstep(.63,.98,cloud)*smoothstep(0.,.18,h)*.59);
      sky=mix(sky,vec3(dot(sky,vec3(.24,.61,.15)))*vec3(.77,.84,.90),cover*.77);
      sky*=1.-.28*cover;
      sky=mix(sky,sky*vec3(.035,.051,.12)+vec3(.002,.003,.009),night);
      float orb=max(0.,orient);
      return sky+mix(vec3(1.35,.96,.58),vec3(.43,.50,.63),night)*
          (.17*pow(orb,180.)+smoothstep(.99973,.99994,orb))*(1.-.86*cover);
    }
    void main(){
      vec3 ray=normalize(bearing);ray.xz*=chart.z;
      vec3 colour=lightField(ray);
      if(ray.y<.001){
        float t=max(0.,cameraPosition.y-2.2)/max(.004,-ray.y);
        vec2 p=chart.xy+ray.xz*t;
        float nearWave=1.-smoothstep(380.,5300.,t);
        vec2 slopes=vec2(heave(p),heave(p.yx+217.));
        float detail=noise(p*.103+clock*.21)-.5;
        vec3 n=normalize(vec3((.027*slopes.x+.092*detail)*nearWave,1.,
                              (.024*slopes.y+.068*detail)*nearWave)*(vec3(1.)+vec3(.36,0.,.36)*wind));
        vec3 reflected=reflect(ray,n);
        float fres=.045+.71*pow(1.-max(0.,dot(-ray,n)),4.);
        vec3 water=mix(vec3(.018,.147,.191),vec3(.007,.017,.032),night);
        vec3 sky=lightField(vec3(reflected.x,max(.0,reflected.y),reflected.z));
        water=mix(water,sky,fres);
        float sparkle=pow(max(0.,dot(normalize(sun-ray),n)),320.);
        water+=vec3(1.54,.94,.43)*sparkle*(1.-.90*cover)*(1.-night);
        colour=mix(water,colour,smoothstep(2200.,11200.,t)*.65);
      }
      gl_FragColor=vec4(colour,blend);
      #include <colorspace_fragment>
    }`}));
  // The dome provides the open-ocean light beyond the ship. Nearby solid
  // geometry keeps its depth. Hull, wake and deck remain in the walking scene.
  const horizon=new T.Mesh(keep(new T.SphereGeometry(1150,32,16)),material);
  horizon.name='voyage:open-water';horizon.visible=false;horizon.frustumCulled=false;
  horizon.renderOrder=1040;scene.add(horizon);
  const tint=new T.Color(),ground=new T.Color(),direction=new T.Vector3();
  const land=passageRelief(T,scene,keep,uniforms);
  let originalGround=false;
  let native=null,order=0,opaque=null,write=false;
  return (view,camera,air,built)=>{
    const motion=view.sailing, trip=motion?.passage;
    const path=trip?.chart || (trip && chartAtSea(trip.fromIsland,trip.progress));
    const amount=path?.cover||0;
    built.passageCover=amount;
    const id=view.world.regionId,sign=id==='jungle'?-1:1,env=view.env;
    const eye=toSeaChart(id,camera.position.x,-camera.position.z);
    uniforms.farClip.value=camera.far;
    uniforms.chart.value.set(eye.x,eye.z,sign,0);
    uniforms.blend.value=amount;
    uniforms.sunset.value=env.time==='evening'||env.time==='morning'?1:0;
    uniforms.night.value=env.time==='night'?1:0;
    uniforms.cover.value=env.weather==='rain'?.87:env.weather==='snow'?.75:env.weather==='cloudy'?.62:.10;
    if(env.time==='evening')uniforms.sun.value.set(-.835,.077,.545).normalize();
    else uniforms.sun.value.set(...air.body).normalize();
    land(id,amount,eye,camera);
    if(!amount && !horizon.visible)return;
    // Inland ground fill normally stays constant. Restore that fill on the
    // final approach, including frames when the packet's deck is still active.
    if(!built.coast?.scenery){
      if(!originalGround){ground.copy(built.hemi.groundColor);originalGround=true;}
      built.hemi.groundColor.copy(ground);
    }
    if(!native){
      // Layer 1 is the small set genuinely visible from the open-sea deck.
      // Shore meshes keep their regular layer and regain it on approach.
      for(const part of [horizon,built.ferry.root,built.ferry.wake,built.hemi,built.amb,built.sun,built.shadows])
        part.traverse(node=>node.layers.enable(1));
      native=scene.getObjectByName('water:sea');
      if(native){
        order=native.renderOrder;
        opaque=Array.isArray(native.material)?native.material.find(m=>!m.transparent):null;
        write=opaque?.depthWrite;
      }
      built.ferry?.wake.traverse(m=>{if(m.isMesh)m.renderOrder=1041;});
      scene.traverse(m=>{if(m.isPoints && m.material?.uniforms?.snowfall){m.renderOrder=1042;m.layers.enable(1);}});
    }
    horizon.visible=amount>0;
    if(native){
      // At partial blend keep the local sea above its own sky; disable its
      // open-water depth until the common chart has drawn the ship's backdrop.
      if(opaque)opaque.depthWrite=amount?false:write;
      native.renderOrder=amount?1001:order;
      native.visible=amount<1;
    }
    if(!amount)return;
    horizon.position.copy(camera.position);
    uniforms.clock.value=built.atmosphere.clock.value;
    uniforms.wind.value=trip.wind;
    const sun=uniforms.sun.value;
    direction.set(sun.x*sign,sun.y,sun.z*sign);
    const target=built.sun.target.position, pos=built.sun.position;
    const length=Math.max(1,pos.distanceTo(target));
    pos.sub(target).normalize().lerp(direction,amount).normalize().multiplyScalar(length).add(target);
    const clear=1-uniforms.cover.value;
    built.hemi.color.lerp(tint.set(env.time==='night'?'#839cc5':'#bfcee0'),amount);
    built.hemi.groundColor.lerp(tint.set(env.time==='night'?'#565f72':'#d9af8f'),amount);
    built.sun.color.lerp(tint.set(env.time==='night'?'#b4c5e4':env.time==='evening'?'#ffdaa2':'#f2f1dd'),amount);
    const power=env.time==='night'?.32:1;
    built.hemi.intensity+=(power*.99-built.hemi.intensity)*amount;
    built.amb.intensity+=(power*.17-built.amb.intensity)*amount;
    built.sun.intensity+=(power*(.62+1.05*clear)-built.sun.intensity)*amount;
  };
}
