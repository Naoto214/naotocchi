// The limestone window follows the same surveyed surface that supports the dog.
// The undisturbed outer triangles meet the existing beach in its world frame.
export function mountGrotto(T,scene,site,terrain,keep,air){
  const group=new T.Group();group.name='coast:tidal-spring';
  group.position.set(site.x,0,-site.z);scene.add(group);
  const clock=air?.clock||{value:0},colour=new T.Color();
  const limestone=new T.Color('#c4ac8c'),mossTint=new T.Color('#849268'),sand=new T.Color('#ddc69c');
  const sides=100,rows=35,vertices=[],colours=[],index=[];
  for(let j=0;j<=rows;j++){
    const u=.68+j*(2.21-.68)/rows;
    for(let i=0;i<sides;i++){
      const a=Math.PI*2*i/sides,r=site.radius(a)*u;
      const x=r*Math.cos(a),z=r*Math.sin(a),y=terrain.surfaceY(site.x+x,site.z+z);
      const feather=Math.max(0,Math.min(1,(u-1.92)/.27));
      vertices.push(x,y+.58-1.9*feather,-z);
      const strata=.5+.5*Math.cos(y*.31+1.4*Math.sin(x*.016)-z*.022);
      const dry=Math.max(0,Math.min(1,(y-2)/35)),outer=Math.max(0,Math.min(1,(u-1.55)*1.9));
      const moss=Math.max(0,Math.sin(a*3-.8)*.55+Math.sin(x*.025)*.25)*dry;
      const sandTongue=(.5+.5*Math.cos(a+1.1+Math.sin(u*4)*.14))**6;
      colour.set('#425855').lerp(limestone,dry*(.60+.23*strata))
        .lerp(mossTint,moss*.54).lerp(sand,Math.min(1,outer*.96+.48*dry*sandTongue));
      colours.push(colour.r,colour.g,colour.b);
      if(j<rows){const cur=j*sides+i,n=j*sides+(i+1)%sides;index.push(cur,cur+sides,n,n,cur+sides,n+sides);}
    }
  }
  const rockGeo=keep(new T.BufferGeometry());
  rockGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));rockGeo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  rockGeo.setIndex(index);rockGeo.computeVertexNormals();
  const rockMat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  rockMat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 grottoP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngrottoP=position;');
    s.fragmentShader='varying vec3 grottoP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=grottoP;float bedding=sin(p.y*.32+sin(p.x*.064)*.32+p.z*.014);
      float pit=sin(p.x*.33+p.z*.18+cos(p.y*.27))*sin(p.z*.29+cos(p.x*.12));
      float chalk=smoothstep(.79,.98,bedding)*(.6+.4*cos(p.x*.07+p.z*.06));
      diffuseColor.rgb*=.88+.17*pit;diffuseColor.rgb+=vec3(.10,.085,.061)*chalk;`);
  };
  const lip=new T.Mesh(rockGeo,rockMat);lip.name='coast:walkable-limestone';lip.receiveShadow=true;group.add(lip);

  const disc=[],uv=[],tri=[];
  for(let j=0;j<=12;j++)for(let i=0;i<sides;i++){
    const a=i*Math.PI*2/sides,r=site.radius(a)*(j/12)*1.14;
    disc.push(r*Math.cos(a),site.waterY,-r*Math.sin(a));uv.push(Math.cos(a)*j/12,Math.sin(a)*j/12);
    if(j<12){const k=j*sides+i,n=j*sides+(i+1)%sides;tri.push(k,k+sides,n,n,k+sides,n+sides);}
  }
  const wetGeo=keep(new T.BufferGeometry());
  wetGeo.setAttribute('position',new T.Float32BufferAttribute(disc,3));wetGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  wetGeo.setIndex(tri);wetGeo.computeVertexNormals();
  const water=keep(new T.MeshPhongMaterial({color:'#ffffff',specular:'#93c3ba',shininess:47,side:T.DoubleSide}));
  water.onBeforeCompile=s=>{
    s.uniforms.grottoT=clock;
    s.vertexShader='uniform float grottoT;varying vec2 poolUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    poolUV=uv;transformed.y+=.75*sin(position.x*.043+grottoT*.74)*cos(position.z*.038-grottoT*.51);`);
    s.fragmentShader='uniform float grottoT;varying vec2 poolUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float t=grottoT;vec2 uv=poolUV;
      float edge=length(uv),ripple=sin(uv.y*59.+2.*sin(uv.x*12.+t*.49)-t*1.47)+.55*cos(uv.x*37.-uv.y*17.+t*.61);
      float ledge=smoothstep(.12,.89,edge+.025*ripple);
      vec3 blue=mix(vec3(.012,.130,.122),vec3(.133,.470,.344),ledge);
      float throat=1.-smoothstep(.08,.50,length((uv-vec2(-.16,.20))*vec2(1.0,1.3)));
      blue*=1.-.68*throat;
      float boil=sin(length((uv-vec2(-.16,.22))*vec2(1.,.8))*69.-t*2.05+.22*sin(uv.x*33.));
      float springRing=smoothstep(.87,.98,boil)*(1.-smoothstep(.08,.65,length(uv-vec2(-.16,.22))));
      float glint=smoothstep(1.03,1.44,ripple)*(.18+.34*ledge);
      diffuseColor.rgb=blue+vec3(.25,.40,.34)*glint+vec3(.072,.16,.14)*springRing;
    `);
  };
  const surface=new T.Mesh(wetGeo,water);surface.name='coast:tidal-water-eye';group.add(surface);
  // A mineral band continues behind the small wave-cut overhang at the far wall.
  const flank=[],flankColors=[],flankIndex=[];
  for(let i=0;i<=42;i++){
    const t=i/42,a=.12+t*2.00,r=site.radius(a);
    const breadth=Math.sin(Math.PI*t)**.7;
    for(let j=0;j<5;j++){
      const rr=r*(1.20+.085*j)-breadth*[3,15,17,6,0][j];
      const x=rr*Math.cos(a),z=rr*Math.sin(a);
      const floor=terrain.surfaceY(site.x+x,site.z+z);
      const y=floor+breadth*[1,20,32,14,0][j];
      flank.push(x,y+.8,-z);
      colour.set(j<2?'#49473c':j===2?'#927d5d':'#a19371').multiplyScalar(.88+.14*Math.sin(a*8));flankColors.push(colour.r,colour.g,colour.b);
      if(i<42 && j<4){const q=i*5+j;flankIndex.push(q,q+1,q+5,q+1,q+6,q+5);}
    }
  }
  const ledgeGeo=keep(new T.BufferGeometry());ledgeGeo.setAttribute('position',new T.Float32BufferAttribute(flank,3));
  ledgeGeo.setAttribute('color',new T.Float32BufferAttribute(flankColors,3));ledgeGeo.setIndex(flankIndex);ledgeGeo.computeVertexNormals();
  const overhang=new T.Mesh(ledgeGeo,rockMat);overhang.name='coast:undercut-limestone';group.add(overhang);
  const leaves=[],leafColours=[],leafIndex=[];
  for(let i=0;i<35;i++){
    const a=i*2.399963,r=site.radius(a)*(1.46+(i*13%31)*.014);
    // Salt-tolerant sedges root in cracks along both damp side shoulders.
    if(Math.cos(a+1.1)>.67)continue;
    const x=r*Math.cos(a),z=r*Math.sin(a),y=terrain.surfaceY(site.x+x,site.z+z)+1;
    for(let j=0;j<7;j++){
      const d=j*2.39996+a,h=6+(j*17+i*7)%11,len=7+(j*9+i)%8;
      const dx=Math.cos(d),dz=Math.sin(d),q=leaves.length/3;
      leaves.push(x+1.4*dz,y,-z+1.4*dx,x+dx*len*.38,y+h*.71,-z-dz*len*.38,
        x-1.4*dz,y,-z-1.4*dx,x+dx*len,y+h,-z-dz*len);
      for(const col of ['#4e5835','#98a663','#4d5736','#c1ba71']){colour.set(col);leafColours.push(colour.r,colour.g,colour.b);}
      leafIndex.push(q,q+1,q+2,q,q+3,q+1,q+1,q+3,q+2);
    }
  }
  const sedgeGeo=keep(new T.BufferGeometry());sedgeGeo.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
  sedgeGeo.setAttribute('color',new T.Float32BufferAttribute(leafColours,3));sedgeGeo.setIndex(leafIndex);sedgeGeo.computeVertexNormals();
  const grass=new T.Mesh(sedgeGeo,keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));group.add(grass);
  return group;
}
