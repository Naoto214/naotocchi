// The lantern retains its original height. The enlarged keepers’ room, yoke
// and masonry share a single opaque mesh with an open ground-level doorway.
export function addStrandLighthouse(T,scene,keep,tower,ground,court) {
  if(!tower)return;
  const pos=[],colors=[],tint=new T.Color(),tau=Math.PI*2;
  const face=(a,b,c,color,light=1)=>{
    tint.set(color).multiplyScalar(light);
    for(const v of [a,b,c]){pos.push(...v);colors.push(tint.r,tint.g,tint.b);}
  };
  const quad=(a,b,c,d,color,light)=>{face(a,b,c,color,light);face(a,c,d,color,light);};
  const radial=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const tube=(sections,palette,n=32,rotate=0,open=false)=>{
    for(let j=1;j<sections.length;j++)for(let k=0;k<n;k++){
      if(open && (k<3 || k>=n-3))continue;
      const [r,y]=sections[j-1],[s,h]=sections[j],a=rotate+k*tau/n,b=rotate+(k+1)*tau/n;
      quad(radial(a,r,y),radial(a,s,h),radial(b,s,h),radial(b,r,y),palette[j-1],
        .98+.026*Math.cos((a+b)*1.5)+.014*Math.sin(3*j+.8*k));
    }
  };
  const basis=(angle,u,y,r)=>[Math.cos(angle)*r-Math.sin(angle)*u,y,Math.sin(angle)*r+Math.cos(angle)*u];
  const board=(bearing,left,right,lo,hi,inner,outer,color)=>{
    const pt=(u,y,r)=>basis(bearing,u,y,r);
    quad(pt(left,lo,outer),pt(left,hi,outer),pt(right,hi,outer),pt(right,lo,outer),color);
    quad(pt(left,lo,inner),pt(left,hi,inner),pt(left,hi,outer),pt(left,lo,outer),color,.77);
    quad(pt(right,lo,outer),pt(right,hi,outer),pt(right,hi,inner),pt(right,lo,inner),color,.83);
    quad(pt(left,hi,outer),pt(left,hi,inner),pt(right,hi,inner),pt(right,hi,outer),color,1.08);
  };
  const base=tower.collision?.hw||73,h=tower.parts.find(p=>p.shape==='wstem')?.h||784;
  const radius=y=>base*(.98-.31*Math.min(1,Math.max(0,y/h)));
  const door=court?.bearing??2.28,R=court?.radius??base*2.15,inner=R-(court?.thickness??13);
  const doorHeight=181,ceiling=197,edge=door+(court?.doorHalfAngle??3*tau/32);
  const lipR=R*Math.cos(edge-door),opening=R*Math.sin(edge-door);
  // Lighthouse keepers widened the ground storey for the original fog bell.
  // The portal is absent from both shells, not a dark panel drawn over stone.
  tube([[R,-15],[R,11],[R,18],[R,doorHeight]],['#a8997c','#b6aa92','#e4d7b7'],32,door,true);
  tube([[inner,doorHeight],[inner,14],[inner,-2]],['#c9c2a3','#83918b'],32,door,true);
  tube([[R,doorHeight],[R,ceiling+7],[R+3,ceiling+12],[R+3,ceiling+16],
    [base*1.02,ceiling+49],[radius(h*.36),h*.36],[radius(h*.62),h*.62],
    [radius(h*.68),h*.68],[radius(h*.94),h*.94]],
    ['#e5d9bd','#cdbf9f','#bcb497','#89948d','#c17359','#ebe0c5','#ba6652','#e6dbc0'],32,door);
  for(let k=0;k<32;k++){
    const a=door+k*tau/32,b=door+(k+1)*tau/32;
    face([0,ceiling,0],radial(a,R,ceiling),radial(b,R,ceiling),'#b99a72',.89+.035*Math.cos(k*1.3));
    // Only a flush flagstone surface, with no raised threshold.
    face([0,.9,0],radial(b,R,.9),radial(a,R,.9),k%3?'#b6a78f':'#ae9d88');
    if(k<3 || k>=29)continue;
    for(let j=0;j<3;j++){
      const rise=j*11+2;
      quad(radial(a+.004,R+.34,rise),radial(a+.004,R+.34,rise+9.8),
        radial(b-.004,R+.34,rise+9.8),radial(b-.004,R+.34,rise),
        ['#b9aa8c','#c5b69b','#b9ab90'][(j+k)%3]);
    }
    if(k%3===1)board(door+(k+.5)*tau/32,-3,3,5,ceiling,inner-1,inner+1,'#8a8b74');
  }
  for(const a of [door-3*tau/32,edge]){
    quad(radial(a,inner,.8),radial(a,R,.8),radial(a,R,doorHeight),radial(a,inner,doorHeight),'#a59c83');
  }
  for(let k=-3;k<3;k++){
    const a=door+k*tau/32,b=a+tau/32;
    quad(radial(a,inner,doorHeight),radial(b,inner,doorHeight),radial(b,R,doorHeight),radial(a,R,doorHeight),'#c6b99a');
  }
  // Open blue shutters fold back along the reveal and leave the full width
  // clear. The leaf hangers and iron strap hinges identify a working door.
  for(const side of [-1,1]){
    const a=door+side*4.42*tau/32,rr=R-1;
    for(let i=-3;i<3;i++)board(a,i*7,(i+1)*7-.6,2,doorHeight-9,rr,rr+4,['#3d7375','#528383','#427579'][(i+3)%3]);
    for(const y of [32,138])board(a,-22,22,y,y+3,rr+4,rr+5.5,'#586157');
  }
  const beam=(left,right,lo,hi,depth,color)=>board(door,left,right,lo,hi,depth-3,depth+3,color);
  beam(-opening-8,-opening,1,doorHeight+5,lipR,'#c5aa84');
  beam(opening,opening+8,1,doorHeight+5,lipR,'#c5aa84');
  // An eight-point compass is carved into the apron at walking scale.
  for(let j=0;j<8;j++){
    const a=door+j*tau/8;
    face(radial(a,47,1.3),radial(a-.92,8,1.3),[0,1.3,0],'#bba66f');
    face(radial(a,47,1.3),[0,1.3,0],radial(a+.92,8,1.3),'#607a78');
  }
  // The old fog bell hangs from a pegged wooden yoke. Its flared mouth,
  // patinated shoulders, clapper and bell-rope can be seen from the doorway.
  const bellAt=-(R-49),bellOffset=27;
  const bellPoint=(a,r,y)=>basis(door,bellOffset+Math.sin(a)*r*1.13,y+37,bellAt+Math.cos(a)*r*1.13);
  function bellProfile(rings,colors){
    for(let n=1;n<rings.length;n++)for(let j=0;j<24;j++){
      const a=j*tau/24,b=(j+1)*tau/24,[r,y]=rings[n-1],[s,h]=rings[n];
      quad(bellPoint(a,r,y),bellPoint(a,s,h),bellPoint(b,s,h),bellPoint(b,r,y),colors[n-1],.90+.1*Math.cos(a+.55));
    }
  }
  for(const u of [-30,30])board(door,bellOffset+u-4,bellOffset+u+4,2,147,bellAt-7,bellAt+7,'#795e49');
  board(door,bellOffset-37,bellOffset+37,141,151,bellAt-8,bellAt+8,'#8b7052');
  bellProfile([[4,107],[6,99],[12,97],[15,92],[17,78],[22,72],[25,71],[25,68],[21,69],[13,82]],[
    '#9d9261','#b9a56c','#789488','#839784','#657e70','#a29359','#c4ad70','#716f49','#526252']);
  bellProfile([[1.4,84],[1.4,67],[3.9,65],[3,61],[0,60]],['#5e604d','#947e51','#b79a62','#827048']);
  // A short tarred pull descends from the clapper, ending with an eye splice.
  const pull=(u,y)=>basis(door,bellOffset+u,y,bellAt+6);
  for(const [u,y,v,h] of [[0,97,3,83],[3,83,8,63],[8,63,12,43],[12,43,9,34],[9,34,6,40],[6,40,10,46]]){
    quad(pull(u-.85,y),pull(u+.85,y),pull(v+.85,h),pull(v-.85,h),'#b99869');
  }
  for(const u of [-31,31])board(door,bellOffset+u-3,bellOffset+u+3,3,9,bellAt-11,bellAt+11,'#6f7770');
  for(const [angle,y] of [[door,329],[door+2.1,274],[door+4.25,389],[door+1.05,496],[door+3.2,611]]){
    const r=radius(y);
    board(angle,-10,10,y,y+27,r-3,r+1,'#8e927f');
    board(angle,-7,7,y+3,y+23,r,r+1.6,'#4c6665');
    board(angle,-1,1,y+3,y+23,r+1.6,r+2.4,'#b9b49e');
    board(angle,-7,7,y+12,y+14,r+1.6,r+2.4,'#b9b49e');
    board(angle,-13,13,y-2,y+1,r-3,r+4.5,'#c5bca6');
  }
  const gallery=h*.94;
  tube([[radius(gallery),gallery-8],[base*.86,gallery+3],[base*.93,gallery+9],[base*.94,gallery+15],[base*.63,gallery+15]],
    ['#a69d87','#c4b7a1','#637671','#c7c1ad']);
  // A walk-around cast-iron gallery around the many-sided glazed lantern.
  for(const yy of [gallery+32,gallery+45])tube([[base*.89,yy-1.2],[base*.89,yy+1.2]],['#586861']);
  for(let j=0;j<16;j++)board(j*tau/16,-1.25,1.25,gallery+14,gallery+45,base*.87,base*.90,'#50665f');
  tube([[base*.60,gallery+13],[base*.60,gallery+23],[base*.565,h+4],[base*.69,h+6],
    [base*.69,h+10],[base*.43,h+26],[base*.12,h+37],[2.5,h+42],[1,h+54],[0,h+55]],
    ['#475d5c','#adc8bc','#6b7770','#9a6956','#b55442','#b55e48','#715d51','#675f54','#675f54'],16);
  for(let j=0;j<12;j++)board(j*tau/12,-1.6,1.6,gallery+21,h+5,base*.55,base*.607,'#566564');
  // A timber cornice, a low painted dado and the plank ceiling return
  // around the room. All upright joints land on the curved masonry.
  tube([[inner-.7,11],[inner-.7,48],[inner-2,49],[inner-2,52]],['#788d83','#886c51','#9a805e'],32,door,true);
  tube([[inner,ceiling-8],[inner-5,ceiling-5],[inner-5,ceiling]],['#806b51','#94795b'],32,door);
  for(let j=-3;j<=3;j++){
    const u=j*36,end=Math.sqrt(inner*inner-u*u)-1;
    board(door,u-2.6,u+2.6,ceiling-3,ceiling,-end,end,'#93775e');
  }
  // Amber glass and brass can be recognised on both sides of the door.
  for(const a of [door-.78,door+.78,door+Math.PI*.70]){
    const interior=a===door+Math.PI*.70,r=interior?inner-8:R+3;
    board(a,-6,6,130,149,r-4,r+3,'#5e6c64');
    if(interior){
      quad(basis(a,-4.1,132,r-4.3),basis(a,4.1,132,r-4.3),
        basis(a,4.1,146,r-4.3),basis(a,-4.1,146,r-4.3),'#ffd68b');
    }else board(a,-4.1,4.1,132,146,r+3.2,r+4.1,'#ebc37c');
    board(a,-8,8,148,151,r-6,r+6,'#657369');
  }
  const geometry=keep(new T.BufferGeometry());
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Uint8BufferAttribute(colors.map(v=>Math.round(255*Math.min(1,v))),3,true));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}));
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 beaconLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbeaconLocal=position;');
    s.fragmentShader='varying vec3 beaconLocal;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float lintel=sin(dot(beaconLocal,vec3(.071,.039,.031))+.48*sin(beaconLocal.y*.043));
      float flecks=sin(dot(beaconLocal,vec3(.35,.78,.49)))*
        sin(dot(beaconLocal,vec3(.67,.48,-.59))+.48*lintel);
      float fine=1.-smoothstep(.65,4.,fwidth(beaconLocal.y)+fwidth(beaconLocal.x));
      diffuseColor.rgb*=.99+.031*lintel+.044*flecks*fine;`);
  };
  const mesh=new T.Mesh(geometry,material);
  mesh.name='coast:headland-lighthouse';mesh.position.set(tower.x,ground,-tower.z);
  mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);scene.userData.strandBeacon=mesh;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;
    const ink=canvas.getContext('2d');
    if(!ink)return;
    function label(left,width,name){
      ink.fillStyle='#445e58';ink.fillRect(left,0,width,192);
      ink.strokeStyle='#d0ba84';ink.lineWidth=5;ink.strokeRect(left+6,7,width-12,178);
      ink.fillStyle='#eee5c6';ink.font='bold 71px sans-serif';ink.textAlign='center';ink.textBaseline='middle';
      ink.fillText(name,left+width/2,101,width-34);
    }
    label(0,336,'岬の灯台');label(336,432,'帰り舟の鐘');
    const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
    const data=[],uv=[],indices=[];
    function placard(a,w,center,height,r,y,from,to){
      // Both signs face the entrance. +u is to the reader's left.
      const l=center+w/2,rt=2*center-l,n=data.length/3;
      for(const vertex of [[l,y],[rt,y],[rt,y+height],[l,y+height]])data.push(...basis(a,vertex[0],vertex[1],r));
      uv.push(from,.01,to,.01,to,.99,from,.99);indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    placard(door,86,0,24,R+3,186,.008,330/768);
    placard(door,75,bellOffset,20,bellAt+10,150,341/768,.994);
    const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(data,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const signs=new T.Mesh(g,keep(new T.MeshLambertMaterial({map,side:T.DoubleSide})));
    signs.name='coast:keepers-enamel-plates';mesh.add(signs);
  }
}


// Warm beach cobbles have broken strata, wet upper edges and a low profile.
// Where the surveyed site is below the break, a sea fan branches from stone.
export function addStrandDeposits(T,scene,sites,heightAt,keep){
  if(!sites.length)return;
  const pos=[],colors=[],color=new T.Color();
  function tri(a,b,c,tone,light){
    color.set(tone).multiplyScalar(light);
    pos.push(...a,...b,...c);
    for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
  }
  for(const site of sites){
    let state=(Math.round(site.x*17+site.z*11)>>>0)||1;
    const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    for(let j=0;j<6;j++){
      const x=site.x+(random()-.5)*59,z=site.z+(random()-.5)*49,y=heightAt(x,z);
      const size=j===0?18:5+8*random(),slope=.09+random()*.16,turn=random()*6.28;
      const corners=Array.from({length:8},(_,k)=>{
        const a=turn+k*Math.PI/4,rad=size*(.79+.22*random());
        return [Math.cos(a)*rad,Math.sin(a)*rad*.65];
      });
      const section=(k,r,h)=>[x+r*corners[k][0],y+h*size+corners[k][1]*slope,-z+corners[k][1]*r];
      const bands=[[.84,-.25],[1,.03],[.91,.21],[.88,.255],[.70,.42]];
      for(let n=1;n<bands.length;n++)for(let k=0;k<8;k++){
        const l=(k+1)%8,a=section(k,...bands[n-1]),b=section(l,...bands[n-1]),c=section(l,...bands[n]),d=section(k,...bands[n]);
        const tone=['#967662','#a98971','#c9ae89','#947762'][n-1],shade=.88+.11*Math.cos(turn+k*.785);
        tri(a,b,c,tone,shade);tri(a,c,d,tone,shade);
      }
      for(let k=0;k<8;k++)tri(section(k,.70,.42),section((k+1)%8,.70,.42),[x,y+size*.5,-z],'#b59b7e',.92+.08*Math.cos(k));
    }
    if(site.drowned){
      const y=heightAt(site.x,site.z),angle=random()*Math.PI;
      const point=(u,h,offset)=>[site.x+u*Math.cos(angle)+offset*Math.sin(angle),y+h,-site.z+u*Math.sin(angle)-offset*Math.cos(angle)];
      const twig=(u,v,up,top,r)=>{
        tri(point(u-r,v,0),point(up,top,.65),point(u+r,v,0),'#b77365',.93);
        tri(point(u+r,v,0),point(up,top,-.65),point(u-r,v,0),'#a66f61',1);
      };
      for(let k=-3;k<=3;k++){
        const spread=k*5,end=17+9*Math.cos(k*.46);twig(0,3,spread,end,1.5);
        twig(spread*.63,end*.72,spread*.86-3.2,end+4,.86);
        twig(spread*.78,end*.84,spread*1.13+3,end+5,.76);
      }
    }
  }
  const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(colors.map(c=>Math.round(c*255)),3,true));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  mesh.name='coast:intertidal-shingle';mesh.receiveShadow=true;scene.add(mesh);
}
