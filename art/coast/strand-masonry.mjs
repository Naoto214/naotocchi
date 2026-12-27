// Local coordinates have the original tower footprint and lantern height.
// Crews can see the panelled door on the beach approach and the gallery from
// the other side. All exterior joinery shares one opaque, shadow-casting mesh.
export function addStrandLighthouse(T,scene,keep,tower,ground) {
  if(!tower)return;
  const pos=[],colors=[],tint=new T.Color(),tau=Math.PI*2;
  const face=(a,b,c,color,light=1)=>{
    tint.set(color).multiplyScalar(light);
    for(const v of [a,b,c]){pos.push(...v);colors.push(tint.r,tint.g,tint.b);}
  };
  const quad=(a,b,c,d,color,light)=>{face(a,b,c,color,light);face(a,c,d,color,light);};
  const radial=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const tube=(sections,palette,n=32)=>{
    for(let j=1;j<sections.length;j++)for(let k=0;k<n;k++){
      const [r,y]=sections[j-1],[s,h]=sections[j],a=k*tau/n,b=(k+1)*tau/n;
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
  tube([[base,-21],[base,3],[base*.98,40],[radius(h*.30),h*.30],[radius(h*.36),h*.36],
    [radius(h*.62),h*.62],[radius(h*.68),h*.68],[radius(h*.94),h*.94]],
    ['#9b9582','#a6a292','#e3d9bb','#bd6650','#e9dfc7','#b9644f','#e7dcc3']);
  // Cut stone courses follow the round footprint, staggering vertical joints.
  for(let j=0;j<4;j++)for(let k=0;k<17;k++){
    const y0=2+j*8.4,y1=y0+7.4,a=tau*(k+.5*(j%2))/17,b=a+tau/17-.012;
    quad(radial(a,base+.33,y0),radial(a,base+.45,y1),radial(b,base+.45,y1),
      radial(b,base+.33,y0),['#b8aa93','#c3b79d','#b1a48f','#c2b7a4'][(j*7+k*3)%4],
      .98+.08*Math.cos(a*4+j*1.7));
  }
  // Slight curvature across the boarding keeps the recessed blue door clear
  // of the round shaft. Ground ties and stone jambs are inside its foundation.
  const door=2.28,z=base*.982;
  board(door,-23,23,2,72,z-7,z+1,'#6a716a');
  for(let j=0;j<6;j++)board(door,-17+j*5.75,-11.7+j*5.75,3,65,z,z+2,['#48777a','#4f7d7a','#527e7a'][j%3]);
  for(const [u,v] of [[-22,-17],[17,22]])board(door,u,v,3,68,z-4,z+4.5,'#cbbba0');
  board(door,-24,24,67,73,z-5,z+6,'#daceb2');
  board(door,-25,25,1,4,z,z+8,'#9c9788');
  for(const y of [17,54])board(door,-16,-6,y,y+2,z+1,z+2.6,'#535952');
  board(door,10,13,32,36,z+1,z+4,'#d2ae6c');
  for(const [angle,y] of [[door,165],[door+2.1,274],[door+4.25,389],[door+1.05,496],[door+3.2,611]]){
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
}
