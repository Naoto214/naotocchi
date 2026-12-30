// Inner edges of the actual cedar rails. The bass needs more room than the
// paired horse mackerel, while the four aisle-facing prices keep their places.
export function stockTray(counter,kind){
  return {x:counter.x,z:-counter.z+(kind-1.5)*counter.depth/4,halfWidth:24.5,
    halfDepth:Math.min(counter.depth/8-2.1,[18.4,19.1,18.5,20][kind])};
}

// One four-species atlas and one indexed mesh for the whole stock case. Each
// animal is on its side to expose its eye, gill and lateral line to the aisle.
export function displayCatch(T,keep,f,climate){
  const counter=f.fixtures[0],pos=[],uv=[],colour=[],indices=[];
  const pigments=new Map();
  const atlas=typeof document!=='undefined'?keep(new T.TextureLoader().load(new URL('./surfaces/market-skins.webp',import.meta.url).href)):null;
  if(atlas){atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=2;}
  // A tiny neutral swatch inside each body is used under the solid-colour eye
  // and membrane geometry, so both can share the draw with the patterned skin.
  function fish(kind,dx,dz,angle,len,width,thick){
    const tray=stockTray(counter,kind),cx=tray.x+dx,cz=tray.z+dz,base=65.9,start=pos.length;
    const c=Math.cos(angle),s=Math.sin(angle),ox=(kind%2)*128,oy=Math.floor(kind/2)*80;
    const point=(x,y,z)=>[cx+x*c-z*s,base+y,cz+x*s+z*c];
    const vert=(xyz,u,v,tone='#ffffff')=>{
      const idx=pos.length/3,[x,y,z]=xyz;pos.push(...point(x,y,z));uv.push((ox+u)/256,1-(oy+v)/160);
      if(!pigments.has(tone))pigments.set(tone,new T.Color(tone));
      const rgb=pigments.get(tone);colour.push(rgb.r,rgb.g,rgb.b);return idx;
    };
    // Body rings share vertices around the flank, avoiding flat cross-section
    // bands in raking light. Width is asymmetric at the cheek and tail stalk.
    const squid=kind===2;
    const sections=squid?[[0,.03],[.09,.44],[.24,.83],[.49,1],[.67,.85],[.72,.64],[.79,.67],[.86,.47],[.90,.15]]:
      [[0,.04],[.04,.27],[.105,.60],[.23,.91],[.35,1],[.53,.95],[.69,.72],[.81,.44],[.9,.18],[.94,.11]];
    const sideCount=16;
    for(let i=0;i<sections.length;i++){
      const [t,g]=sections[i];
      for(let j=0;j<sideCount;j++){
        const a=2*Math.PI*j/sideCount,w=Math.sin(a),belly=.56-.13*Math.cos(t*Math.PI),bend=.07*width*Math.sin(t*Math.PI*1.65);
        const lateral=w*g*width*(w<0?belly:1-belly)+bend;
        const y=thick*.51+thick*.49*g*Math.cos(a);
        const n=vert([(0.5-t)*len,y,lateral],1+125*t,1+(1-w)*34.5);
        if(i){const next=j===sideCount-1?n-j:n+1;indices.push(n-sideCount,n,next-sideCount,next-sideCount,n,next);}
      }
    }
    // A small ruled membrane and its darker end can be read from both sides.
    function fin(outline,tone){
      const center=outline.reduce((p,v)=>p.map((a,i)=>a+v[i]/outline.length),[0,0,0]);
      center[1]+=.65;
      const hub=vert(center,62,74,tone),ring=outline.map((v,j)=>vert(v,2+j*118/outline.length,78,tone));
      for(let j=0;j<ring.length;j++)indices.push(hub,ring[j],ring[(j+1)%ring.length]);
    }
    if(squid){
      for(const d of [-1,1])fin([[.40*len,thick*.46,0],[.25*len,thick*.57,d*width*.61],[-.08*len,thick*.42,d*width*.83],[-.17*len,thick*.40,d*width*.35]],'#d6b7a5');
      for(let k=0;k<10;k++){
        const root=(k-4.5)*width*.068;
        const reach=len*((k===1||k===8) ? .41 : .20+.053*Math.cos(k));
        let last=null;
        for(let i=0;i<=5;i++){
          const t=i/5,spread=root*(1+t*.6)+Math.sin(t*4.3+k*1.4)*1.8*t;
          const v=[-len*.36-reach*t,1.2+1.45*(1-t),spread],pair=[];
          for(const side of [-1,1])pair.push(vert([v[0],v[1],v[2]+side*(1.2-.89*t)],83+20*t,59,'#eee0c5'));
          if(last)indices.push(last[0],pair[0],last[1],last[1],pair[0],pair[1]);last=pair;
        }
      }
    }else{
      const fork=kind===1?.53:.47;
      fin([[-.38*len,thick*.40,-.07*width],[-.64*len,2.1,-.49*width],[-fork*len,2.4,-.04*width],[-.63*len,2.6,.46*width],[-.38*len,thick*.5,.08*width]],kind===1?'#b28b78':'#c4b88c');
      fin([[.24*len,thick*.52,.29*width],[.17*len,thick*.49,.61*width],[.09*len,thick*.36,.67*width],[-.12*len,thick*.38,.60*width],[-.23*len,thick*.44,.32*width]],kind===1?'#b37c67':'#94a59b');
      fin([[-.12*len,thick*.39,-.36*width],[-.24*len,1.4,-.51*width],[-.31*len,thick*.34,-.20*width]],'#baad87');
    }
    // Glassy cornea, iris and pupil rise from the actual cheek. Position and
    // size vary between a round-eyed rockfish, a slender bass and a squid.
    const ex=len*(squid?-.284:.338),ez=width*(squid?.18:.13),ey=thick*(squid?.82:.85),radius=(kind===1?1.95:squid?1.8:1.55)*len/36;
    let previous;
    for(const [size,lift,swatch] of [[1,.04,'#413f34'],[.87,.20,'#e7ce8e'],[.54,.45,'#272c2e'],[.02,.56,'#20282b']]){
      const ring=[];
      for(let k=0;k<12;k++){const a=k*Math.PI/6;ring.push(vert([ex+size*radius*Math.cos(a),ey+lift,ez+size*radius*Math.sin(a)],47,67,swatch));}
      if(previous)for(let k=0;k<12;k++){const j=(k+1)%12;indices.push(previous[k],ring[k],previous[j],previous[j],ring[k],ring[j]);}previous=ring;
    }
    const gleam=[[-.40,.17],[-.13,.19],[-.17,.41],[-.42,.37]].map(([u,v])=>vert([ex+radius*u,ey+.60,ez+radius*v],68,67,'#ffffff'));
    indices.push(gleam[0],gleam[2],gleam[1],gleam[2],gleam[0],gleam[3]);
    // Settle the complete catch inside its own tray, including the squid's
    // two long feeding tentacles. Keep a real gap at the wooden lip.
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let i=start;i<pos.length;i+=3){
      minX=Math.min(minX,pos[i]);maxX=Math.max(maxX,pos[i]);
      minZ=Math.min(minZ,pos[i+2]);maxZ=Math.max(maxZ,pos[i+2]);
    }
    const scale=Math.min(1,(2*tray.halfDepth-.8)/(maxZ-minZ),(2*tray.halfWidth-.8)/(maxX-minX));
    const fittedX=T.MathUtils.clamp(cx,tray.x-tray.halfWidth+.4+(cx-minX)*scale,tray.x+tray.halfWidth-.4-(maxX-cx)*scale);
    const fittedZ=T.MathUtils.clamp(cz,tray.z-tray.halfDepth+.4+(cz-minZ)*scale,tray.z+tray.halfDepth-.4-(maxZ-cz)*scale);
    for(let i=start;i<pos.length;i+=3){
      pos[i]=fittedX+(pos[i]-cx)*scale;
      pos[i+1]=base+(pos[i+1]-base)*scale;
      pos[i+2]=fittedZ+(pos[i+2]-cz)*scale;
    }
  }
  fish(0,-6,-1.8,.79,29,9.1,5.1);fish(0,8,1.2,Math.PI+.98,24,7.6,4.1);
  fish(1,.4,-.9,Math.PI-1.03,32,15.5,7.2);fish(2,0,.2,.96,26.7,12.0,5.9);fish(3,-1.4,.1,Math.PI+.79,38.5,12.2,6.25);
  const geom=keep(new T.BufferGeometry());geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setAttribute('color',new T.Uint8BufferAttribute(colour.map(x=>Math.round(x*255)),3,true));geom.setIndex(indices);geom.computeVertexNormals();geom.computeBoundingSphere();
  const mat=keep(new T.MeshPhongMaterial({map:atlas,vertexColors:true,side:T.DoubleSide,shininess:32,specular:'#afc7ba'}));
  mat.customProgramCacheKey=()=>'market-wet-stock-1';
  mat.onBeforeCompile=s=>{
    s.uniforms.fishRoom=climate;s.uniforms.iceBed={value:new T.Vector3(counter.x,66,-counter.z)};
    s.vertexShader='varying vec3 stockP,stockN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstockP=position;stockN=normal;');
    s.fragmentShader='uniform vec2 fishRoom;uniform vec3 iceBed;varying vec3 stockP,stockN;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 n=normalize(stockN),eye=normalize(cameraPosition-stockP);
      vec3 light=normalize(iceBed+vec3(-90.,72.,8.)-stockP);
      float gloss=pow(max(0.,dot(n,normalize(eye+light))),19.);
      float flank=(.44+.56*max(0.,n.y));
      totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.44,.57,.62)*fishRoom.x+vec3(.43,.30,.17)*fishRoom.y)*flank;
      totalEmissiveRadiance+=gloss*(vec3(.27,.33,.35)*fishRoom.x+vec3(.24,.17,.09)*fishRoom.y);`);
  };
  const mesh=new T.Mesh(geom,mat);mesh.name='coast:market-day-catch';mesh.receiveShadow=true;return mesh;
}
