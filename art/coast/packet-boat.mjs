// Built in actor heights in the vessel's own coordinate frame. One static
// draw for the fittings on both sea charts, including while under way.
export function outfitPacketBoat(T,root,keep){
  const xyz=[],rgb=[];const ink=new T.Color();
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function triangle(a,b,c,paint){
    ink.set(paint);
    for(const p of [a,b,c]){xyz.push(p.x,p.y,p.z);rgb.push(ink.r,ink.g,ink.b);}
  }
  function quad(a,b,c,d,paint){triangle(a,b,c,paint);triangle(a,c,d,paint);}
  function pipe(a,b,r,paint,endR=r,n=8){
    const axis=b.clone().sub(a).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.9?V(1,0,0):V(0,1,0)).normalize(),v=axis.clone().cross(u);
    const around=(p,rad,i)=>p.clone().addScaledVector(u,rad*Math.cos(i*2*Math.PI/n)).addScaledVector(v,rad*Math.sin(i*2*Math.PI/n));
    for(let i=0;i<n;i++){const p=around(a,r,i),q=around(a,r,i+1),s=around(b,endR,i),t=around(b,endR,i+1);
      quad(p,q,t,s,paint);triangle(b,s,t,paint);}
  }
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
  function pane(lowA,lowB,highB,highA,low,high) {
    for(const [point,color] of [[lowA,low],[lowB,low],[highB,high],[lowA,low],[highB,high],[highA,high]]) {
      ink.set(color); xyz.push(point.x,point.y,point.z); rgb.push(ink.r,ink.g,ink.b);
    }
  }
  for(const side of [-1,1]) {
    for(const z of [-2.36,-1.84,-1.32,-.8,-.28]) {
      const p=(y,d)=>V(side*.999,y,z+d);
      pane(p(1.126,-.202),p(1.126,.202),p(1.618,.202),p(1.618,-.202),'#334e52','#819795');
      pipe(p(1.09,-.24),p(1.09,.24),.021,'#bdac84',.021,5);
      quad(p(1.626,-.226),p(1.626,.226),p(1.66,.226),p(1.66,-.226),'#735e49');
    }
    // The wheelhouse flares upwards with the glass, supported by visible mullions.
    const sidePoint=(y,z)=>V(side*(.855+.09*(y-2.05)),y,z);
    quad(sidePoint(1.99,-2.59),sidePoint(1.99,-.744),sidePoint(2.79,-.744),sidePoint(2.79,-2.59),'#d2c7aa');
    for(let i=0;i<4;i++){
      const z=-2.54+i*.44;
      pane(sidePoint(2.25,z).add(V(side*.006,0,0)),sidePoint(2.25,z+.37).add(V(side*.006,0,0)),
        sidePoint(2.68,z+.37).add(V(side*.006,0,0)),sidePoint(2.68,z).add(V(side*.006,0,0)),'#31464c','#91a6a0');
    }
    // A shallow crown and a shaded return soften the old square roofline.
    const roofClear=V(side*.99,2.837,-2.69),roofStern=V(side*.99,2.837,-.655);
    quad(roofClear,roofStern,V(side*.99,2.91,-.655),V(side*.99,2.91,-2.69),'#685641');
    quad(V(side*.99,2.91,-2.69),V(side*.99,2.91,-.655),V(0,3.008,-.655),V(0,3.008,-2.69), '#778780');
    for (const z of [-2.69,-.655])
      triangle(V(side*.99,2.91,z),V(0,2.91,z),V(0,3.008,z),'#7c735b');
    const ringCenter=V(side*1.009,1.04,-1.15);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
      const rim=(angle,r)=>V(ringCenter.x,ringCenter.y+r*Math.cos(angle),ringCenter.z+r*Math.sin(angle));
      quad(rim(a,.134),rim(b,.134),rim(b,.201),rim(a,.201),i%4<2?'#bf543c':'#e9d9ad');
    }
  }
  // Window faces on the chart-room ends also catch the sky at oblique angles.
  for(const z of [-2.611,-.719]) {
    for(const x of [-.52,0,.52]) {
      const p=(y,dx)=>V(x+dx,y,z);
      pane(p(2.27,-.207),p(2.27,.207),p(2.67,.207),p(2.67,-.207),'#324d53','#8fa6a4');
    }
  }
  const mastBase=V(0,3.0,-2.30),mastTop=V(0,4.30,-2.19);
  pipe(mastBase,mastTop,.046,'#ac9168',.021,8);
  pipe(V(-.42,3.83,-2.22),V(.42,3.83,-2.22),.023,'#7d7763',.023,6);
  for(const side of [-1,1]) pipe(V(side*.86,2.90,-2.51),V(0,4.13,-2.20),.0075,'#76756b',.0075,4);
  quad(V(0,4.27,-2.17),V(.06,4.21,-1.86),V(.055,4.03,-1.86),V(0,4.06,-2.17),'#b25442');
  triangle(V(.06,4.21,-1.86),V(.11,4.08,-1.60),V(.055,4.03,-1.86),'#d5b688');
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  mesh.name='packet-boat:rigging-and-fittings';mesh.receiveShadow=true;root.add(mesh);
}
