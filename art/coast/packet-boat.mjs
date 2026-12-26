// Built in actor heights in the vessel's own coordinate frame. One static
// draw for the fittings on both sea charts, including while under way.
export function outfitPacketBoat(T,root,keep){
  let xyz=[],rgb=[],indices=[];
  const litPanes=[];
  const ink=new T.Color();
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function vertex(p,paint) {
    ink.set(paint);xyz.push(p.x,p.y,p.z);rgb.push(ink.r,ink.g,ink.b);
  }
  function triangle(a,b,c,paint){
    const first=xyz.length/3;
    for(const p of [a,b,c])vertex(p,paint);
    indices.push(first,first+1,first+2);
  }
  function quad(a,b,c,d,paint){
    const first=xyz.length/3;
    for(const p of [a,b,c,d])vertex(p,paint);
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  function pipe(a,b,r,paint,endR=r,n=8,cap=true){
    const axis=b.clone().sub(a).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.9?V(1,0,0):V(0,1,0)).normalize(),v=axis.clone().cross(u);
    const around=(p,rad,i)=>p.clone().addScaledVector(u,rad*Math.cos(i*2*Math.PI/n)).addScaledVector(v,rad*Math.sin(i*2*Math.PI/n));
    for(let i=0;i<n;i++){const p=around(a,r,i),q=around(a,r,i+1),s=around(b,endR,i),t=around(b,endR,i+1);
      quad(p,q,t,s,paint);if(cap)triangle(b,s,t,paint);}
  }
  function box(x,y,z,w,h,d,paint){
    const corners=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]
      .map(([u,v,t])=>V(x+u*w/2,y+v*h/2,z+t*d/2));
    for(const [a,b,c,e] of [[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]])
      quad(corners[a],corners[b],corners[c],corners[e],paint);
  }
  const rig={
    box,
    rod:(a,b,r,color,sides=5)=>pipe(V(...a),V(...b),r,color,r,sides,false),
    tri:(a,b,c,color)=>triangle(V(...a),V(...b),V(...c),color),
    quad:(a,b,c,d,color)=>quad(V(...a),V(...b),V(...c),V(...d),color)
  };
  const cream='#f3d99c',trim='#a56d45';
  // Clinker seams follow the actual sheer. Transom and foredeck stay open.
  const hull=[[-4,.035],[-3.72,.55],[-3.05,1.04],[-2.35,1.29],[-1,1.35],[1.9,1.35],[3.25,1.25],[3.88,1],[4,.79]];
  for(let j=1;j<hull.length;j++){
    const [za,wa]=hull[j-1],[zb,wb]=hull[j];
    for(const sign of [-1,1]){
      pipe(V(sign*wa*.995,.478,za),V(sign*wb*.995,.478,zb),.025,'#6a5040',.025,6);
      pipe(V(sign*wa*.997,.411,za),V(sign*wb*.997,.411,zb),.012,'#c2a36a',.012,5);
    }
    // Longitudinal planks narrow with the bow instead of crossing the gunwale.
    for(let i=0;i<17;i++){
      const a=(i/17*2-1)*.972,b=((i+.955)/17*2-1)*.972;
      quad(V(wa*a,.503,za),V(wa*b,.503,za),V(wb*b,.503,zb),V(wb*a,.503,zb),
        ['#a98561','#bc9b74','#b59673','#b08f6b'][(i+j*3)%4]);
    }
  }
  // Open-topped exhaust cap, vent cowls, and a rolled rim on the wheelhouse stack.
  pipe(V(0,3.60,-1.48),V(0,3.73,-1.48),.235,'#445354',.245);
  for(const x of [-.39,.39]){pipe(V(x,2.87,-1.24),V(x,3.05,-1.24),.092,'#b49765');pipe(V(x,3.04,-1.24),V(x,3.04,-1.4),.095,'#a68c61',.125);}
  for(const side of [-1,1]){
    // Painted moulding, wainscot and brass-rimmed cabin lights.
    for(const y of [.78,1.04,1.68]){
      pipe(V(side*.978,y,-2.66),V(side*.978,y,.20),.017,y===1.68?'#ac8b57':'#929b86',.017,5);
    }
    for(const z of [-2.35,-1.65,-.92])pipe(V(side*.967,.91,z),V(side*.987,.91,z),.082,'#b8a178',.082,12);
    for(const z of [-2.35,-1.65,-.92])pipe(V(side*.989,.91,z),V(side*.994,.91,z),.058,'#3d5e64',.058,12);
    // Slightly raked side visor supports, navigation lamps and their hoods.
    for(const z of [-2.48,-.87])pipe(V(side*.795,2.01,z),V(side*.915,2.79,z-.08),.028,'#a39776');
    pipe(V(side*.865,2.75,-2.27),V(side*.865,2.84,-2.27),.047,side<0?'#ba5241':'#538975');
  }
  // Warm reflected sky above the darker glass of the sea. Opaque glass keeps
  // the promenade and the cabin correctly occluded as the camera goes around.
  function pane(lowA,lowB,highB,highA,low,high,light) {
    const first=xyz.length/3;
    vertex(lowA,low);vertex(lowB,low);vertex(highB,high);vertex(highA,high);
    indices.push(first,first+1,first+2,first,first+2,first+3);
    litPanes.push({first,light});
  }
  for(const side of [-1,1]) {
    for(const z of [-2.36,-1.84,-1.32,-.8,-.28]) {
      const p=(y,d)=>V(side*.999,y,z+d);
      const cabinLamp=.46+.41*(.5+.5*Math.cos(z*4.8));
      pane(p(1.126,-.202),p(1.126,.202),p(1.618,.202),p(1.618,-.202),'#334e52','#819795',cabinLamp);
      pipe(p(1.09,-.24),p(1.09,.24),.021,'#bdac84',.021,5);
      quad(p(1.626,-.226),p(1.626,.226),p(1.66,.226),p(1.66,-.226),'#735e49');
    }
    // The wheelhouse flares upwards with the glass, supported by visible mullions.
    const sidePoint=(y,z)=>V(side*(.855+.09*(y-2.05)),y,z);
    quad(sidePoint(1.99,-2.59),sidePoint(1.99,-.744),sidePoint(2.79,-.744),sidePoint(2.79,-2.59),'#d2c7aa');
    for(let i=0;i<4;i++){
      const z=-2.54+i*.44;
      pane(sidePoint(2.25,z).add(V(side*.006,0,0)),sidePoint(2.25,z+.37).add(V(side*.006,0,0)),
        sidePoint(2.68,z+.37).add(V(side*.006,0,0)),sidePoint(2.68,z).add(V(side*.006,0,0)),'#31464c','#91a6a0',.18);
    }
    // A shallow crown and a shaded return soften the old square roofline.
    const roofClear=V(side*.99,2.837,-2.69),roofStern=V(side*.99,2.837,-.655);
    quad(roofClear,roofStern,V(side*.99,2.91,-.655),V(side*.99,2.91,-2.69),'#685641');
    quad(V(side*.99,2.91,-2.69),V(side*.99,2.91,-.655),V(0,3.008,-.655),V(0,3.008,-2.69), '#778780');
    for (const z of [-2.69,-.655])
      triangle(V(side*.99,2.91,z),V(0,2.91,z),V(0,3.008,z),'#7c735b');

  }
  // Window faces on the chart-room ends also catch the sky at oblique angles.
  for(const z of [-2.611,-.719]) {
    for(const x of [-.52,0,.52]) {
      const p=(y,dx)=>V(x+dx,y,z);
      pane(p(2.27,-.207),p(2.27,.207),p(2.67,.207),p(2.67,-.207),'#324d53','#8fa6a4',.18);
    }
  }
  // Cabin joinery and ventilators follow the moving ferry in actor units.
  for(const s of [-1,1]){
    for(const z of [-2.36,-1.84,-1.32,-.8,-.28]){
      rig.box(s*.999,1.36,z,.026,.54,.023,cream);
      rig.box(s*1.002,1.10,z,.045,.033,.45,trim);
    }
    for(const z of [-2.4,-1.85,-1.25,-.67])rig.box(s*.998,1.72,z,.025,.12,.075,'#68838a');
    for(const z of [-2.2,-1.18]){
      rig.box(s*.815,2.49,z,.034,.43,.028,cream);
    }
    // Shallow rubbing strips sit outside the hull, beneath the boarding edge.
    for(let j=0;j<5;j++){
      const z=-2.23+j*.9;
      rig.rod([s*1.275,.32,z],[s*1.286,.32,z+.88],.021,'#b58a63',5);
    }
  }
  // Turned lifebelts project from their teak cradles and remain on the
  // cabin sidewalls, well above the open brow. Quarter bands are woven line.
  for(const side of [-1,1]){
    for(const z of [-2.6,-.45]){
      const cx=side*1.013, cy=1.01, radius=.193;
      rig.box(cx,cy,z,.042,.39,.32,'#8a654a');
      for(let j=0;j<16;j++){
        const circle=i=>{
          const a=i*Math.PI/8;
          return [cx+side*.07,cy+radius*Math.cos(a),z+radius*Math.sin(a)];
        };
        rig.rod(circle(j),circle(j+1),.044,j%4===0?'#efe2ba':'#c25f36',6);
      }
    }
    // Raised bronze cabin lettering reads as a small gilded fish crest.
    const cx=side*1.016;
    rig.quad([cx,1.04,-1.68],[cx,1.10,-1.52],[cx,1.055,-1.33],[cx,.995,-1.51],'#d5ad68');
    rig.tri([cx,1.055,-1.35],[cx,1.115,-1.23],[cx,.995,-1.23],'#c49159');
  }
  // Aft-facing varnished doors, round glazed deadlights and rolled metal
  // drip-edge. Glazing lies against the cabin, clear of the playable deck.
  for(const x of [-.61,.61]){
    const ring=(r,j,z)=>[x+r*Math.cos(j*Math.PI/8),1.36+r*Math.sin(j*Math.PI/8),z];
    for(let j=0;j<16;j++){
      rig.quad(ring(.167,j,.257),ring(.167,j+1,.257),ring(.135,j+1,.266),ring(.135,j,.266),j<8?'#eed19a':'#917555');
      rig.tri([x,1.36,.264],ring(.135,j,.264),ring(.135,j+1,.264),j<8?'#87a9ad':'#557d84');
    }
  }
  for(const s of [-1,1])rig.box(s*.322,1.10,.301,.045,1.20,.043,'#98704e');
  for(const x of [-.24,.24])rig.box(x,.94,.303,.027,.50,.028,'#758274');
  rig.box(.18,1.13,.33,.14,.032,.032,'#dbb779');
  rig.rod([-1.07,1.93,.365],[1.07,1.93,.365],.043,'#ae855c',8);
  // The curved spray rail follows the bow stations instead of cutting
  // across the prow like a straight board.
  const fair=[[3.74,.49],[3.46,.73],[3.05,1.01],[2.65,1.13]];
  for(const s of [-1,1])for(let j=1;j<fair.length;j++){
    const [pz,pw]=fair[j-1],[z,w]=fair[j];
    rig.rod([s*pw,.55,-pz],[s*w,.55,-z],.029,'#e0c9a2',6);
  }
  for(let j=0;j<13;j++){
    const z=1.2+j*.195;
    const width=Math.min(1.96,2.18-.27*Math.max(0,z-2.4));
    rig.box(0,.5035,z,width,.008,.016,'#986b4b');
  }
  // A raised skylight on the wheelhouse catches the sunset from the pier.
  rig.box(0,2.93,-1.95,.71,.095,.49,'#745b46');
  for(const x of [-.17,.17])rig.box(x,2.988,-1.95,.30,.025,.41,'#789a9a');
  for(const z of [-2.4,-1.90,-.93]){
    rig.box(0,2.91,z,.94,.032,.20,'#bd8c63');
  }

  const mastBase=V(0,3.0,-2.30),mastTop=V(0,4.30,-2.19);
  pipe(mastBase,mastTop,.046,'#ac9168',.021,8);
  pipe(V(-.42,3.83,-2.22),V(.42,3.83,-2.22),.023,'#7d7763',.023,6);
  for(const side of [-1,1]) pipe(V(side*.86,2.90,-2.51),V(0,4.13,-2.20),.0075,'#76756b',.0075,4);
  const material=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // Opaque cabin glass shares its existing draw with the hull fittings. Only
  // window vertices receive lamplight; the wheelhouse stays dim for the pilot.
  const cabinLight={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.cabinLight=cabinLight;
    shader.vertexShader='attribute float lampMask; varying float cabinGlow;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n cabinGlow=lampMask;');
    shader.fragmentShader='uniform float cabinLight; varying float cabinGlow;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.90,.43,.13)*cabinLight*cabinGlow;');
  };
  material.customProgramCacheKey=()=>'packet-cabin-lights-v1';
  function finish(name){
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const mask=new Uint8Array(xyz.length/3);
    for(const {first,light} of litPanes){
      mask.fill(Math.round(120*light),first,first+2);
      mask.fill(Math.round(255*light),first+2,first+4);
    }
    g.setAttribute('lampMask',new T.Uint8BufferAttribute(mask,1,true));
    litPanes.length=0;
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;root.add(mesh);
    xyz=[];rgb=[];indices=[];
    return mesh;
  }
  finish('packet-boat:rigging-and-fittings');
  quad(V(0,0,0),V(.06,-.06,.31),V(.055,-.24,.31),V(0,-.21,0),'#b25442');
  triangle(V(.06,-.06,.31),V(.11,-.19,.57),V(.055,-.24,.31),'#d5b688');
  const pennant=finish('packet-boat:weather-pennant');
  pennant.position.set(0,4.27,-2.17);
  pennant.userData.cabinLight=cabinLight;
  return pennant;
}
