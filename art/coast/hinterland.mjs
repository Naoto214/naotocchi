// The harbour and its leeward farm use the same coordinates, terrain and
// colliders. Repeated tree families share vertex-coloured meshes per grove.
function builder(T) {
  const points=[],colours=[],c=new T.Color();
  function tri(a,b,d,colour,light=1) {
    c.set(colour).multiplyScalar(light);
    const r=Math.round(255*c.r),g=Math.round(255*c.g),blue=Math.round(255*c.b);
    for(const p of [a,b,d]){points.push(...p);colours.push(r,g,blue);}
  }
  const quad=(a,b,d,e,colour,light=1)=>{tri(a,b,d,colour,light);tri(a,d,e,colour,light);};
  function box(x,y,z,w,h,d,color){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
    quad([a,y,r],[b,y,r],[b,t,r],[a,t,r],color);
    quad([b,y,l],[a,y,l],[a,t,l],[b,t,l],color,.90);
    quad([a,y,l],[a,y,r],[a,t,r],[a,t,l],color,.88);
    quad([b,y,r],[b,y,l],[b,t,l],[b,t,r],color,.95);
    quad([a,t,r],[b,t,r],[b,t,l],[a,t,l],color,1.07);
  }
  function limb(start,end,r0,r1,colour,n=6){
    const axis=new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(start)).normalize();
    const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
    const v=new T.Vector3().crossVectors(axis,u);
    function ring(p,r,angle){
      return new T.Vector3().fromArray(p).addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle)).toArray();
    }
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;
      quad(ring(start,r0,a),ring(start,r0,b),ring(end,r1,b),ring(end,r1,a),colour,.93+.08*Math.cos(a));
    }
  }
  function finish(smooth=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(colours,3,true));
    g.computeVertexNormals();
    if(smooth){
      const pos=g.attributes.position,norm=g.attributes.normal,vertices=new Map(),shared=[];
      const faceNormal=new T.Vector3();
      for(let i=0;i<pos.count;i++){
        const key=Math.round(pos.getX(i)*10000)+','+Math.round(pos.getY(i)*10000)+','+Math.round(pos.getZ(i)*10000);
        let n=vertices.get(key);
        if(!n){n=new T.Vector3();vertices.set(key,n);}
        n.add(faceNormal.fromBufferAttribute(norm,i));
        shared.push(n);
      }
      for(const n of vertices.values())n.normalize();
      for(let i=0;i<pos.count;i++){
        const n=shared[i];
        norm.setXYZ(i,n.x,n.y,n.z);
      }
    }
    const unit=g.attributes.normal.array,normals=new Int16Array(unit.length);
    for(let i=0;i<unit.length;i++)normals[i]=Math.round(32767*unit[i]);
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    return g;
  }
  return {tri,quad,limb,box,finish};
}
function crown(b,cx,cy,cz,r,h,seed,kind,near){
  const sides=near?9:7;
  const colours=kind===2?['#4a6241','#536d49','#69835d']:kind===1?['#647346','#78834d','#8e985e']:['#435d36','#607742','#7a8b50'];
  const rings=near?[[-.82,.24],[-.42,.83],[.03,1],[.52,.75],[.86,.22]]:[[-.74,.29],[.08,1],[.79,.32]];
  const point=(i,k)=>{
    const a=i/sides*2*Math.PI+seed*.8+k*.11;
    const ripple=1+.14*Math.sin(3*a+seed*12.12)+.08*Math.cos(5*a-seed+k*.42);
    const [y,w]=rings[k];
    return [cx+Math.cos(a)*r*w*ripple,cy+h*(y+.09*w*Math.sin(a*3+seed)),cz+Math.sin(a)*r*w*ripple*.91];
  };
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<sides;i++){
    const j=(i+1)%sides,col=colours[k===0?0:k===3?2:1];
    b.quad(point(i,k),point(i,k+1),point(j,k+1),point(j,k),col,.89+.12*Math.cos(i*1.7+seed));
  }
  for(let i=0;i<sides;i++)b.tri(point(i,rings.length-1),[cx,cy+h,cz],point((i+1)%sides,rings.length-1),colours[2]);
  if(near){
    // Folded outer sprays interrupt each lobe. Slightly brighter tips carry
    // the afternoon bounce while darker undersides stay opaque on approach.
    for(let i=0;i<13;i++){
      const a=i*2.4+seed,co=Math.cos(a),si=Math.sin(a),y=cy+h*(.57*Math.sin(i*1.84));
      const q=Math.sqrt(1-((y-cy)/h)**2),u=cx+co*r*q*.89,v=cz+si*r*q*.89;
      const tip=[u+co*r*.29,y-h*.16,v+si*r*.29],ridge=[u+co*r*.19,y+h*.044,v+si*r*.19];
      const left=[u-si*r*.083,y-h*.037,v+co*r*.083],right=[u+si*r*.083,y-h*.038,v-co*r*.083];
      b.tri(left,ridge,tip,colours[i%2+1],.98);b.tri(ridge,right,tip,colours[1],.92);
    }
  }
}
function canopy(T,kind,near){
  const b=builder(T),bark=kind===1?'#837b5e':'#66563f';
  b.limb([0,-.022,0],[.023,.42,.012],.048,.034,bark);
  b.limb([.023,.42,.012],[-.025,.76,0],.034,.015,bark);
  const n=kind===2?5:6;
  const levels=near?Array.from({length:n},(_,i)=>i):[0,2,n-1];
  for(const i of levels){
    const a=2.39*i+kind*.76,r=kind===2?.18-.028*i:.14+.031*(i%3);
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    const y=kind===2?.39+i*.113:.62+.12*Math.sin(i*2.7)+i*.031;
    if(near)b.limb([.02,.36+i*.039,0],[x,y,z],.017,.006,bark,5);
    crown(b,x,y,z,kind===2?.17-i*.022:.147,kind===2?.145:.155,i*1.34+kind,kind,near);
  }
  if(kind!==2)crown(b,-.018,.88,.01,.17,.139,3.3+kind,kind,near);
  return b.finish(true);
}
function farmhouse(T,barn){
  const b=builder(T),wood=barn?'#8d6150':'#765940',plaster=barn?'#ad8266':'#d3b99a';
  b.box(0,0,0,1,.55,1,plaster);
  for(const z of [-.501,.501]){
    b.tri([-.5,.545,z],[0,.94,z],[.5,.545,z],wood);
    for(const x of [-.47,0,.47])b.box(x,0,z,.047,.566,.039,wood);
    for(const side of [-1,1]){
      const x=side*.24;
      b.box(x,.233,z,.235,.223,.028,'#584f43');
      b.box(x,.251,z*1.04,.20,.18,.014,'#687f79');
      b.box(x,.25,z*1.062,.014,.18,.015,wood);
      b.box(x,.228,z*1.073,.25,.016,.042,'#876e51');
    }
    for(let j=0;j<9;j++)b.box((j-4)*.105,.548,z,.015,(1-Math.abs(j-4)/4.6)*.315,.035,'#9c8067');
  }
  for(const sign of [-1,1]){
    const x=sign*.61,ridge=[0,.99,-.61];
    b.quad(ridge,[x,.515,-.61],[x,.515,.61],[0,.99,.61],barn?'#94614e':'#a9694e');
    for(let i=0;i<10;i++){
      const z=-.56+i*.122;
      b.limb([0,.992,z],[x,.527,z],.013,.018,barn?'#ac7860':'#b4785d',4);
    }
    b.box(sign*.498,0,.06,.029,.51,.31,'#534537');
    for(let plank=0;plank<5;plank++){
      const z=-.068+.057*plank;
      b.box(sign*.517,.018,z,.023,.47,.053,barn?'#8e6651':'#967449');
    }
    for(const y of [.085,.372])b.box(sign*.531,y,.05,.023,.022,.31,'#755741');
    b.limb([sign*.541,.104,-.076],[sign*.541,.368,.178],.012,.012,'#775a42',4);
  }
  for(const sign of [-1,1]){
    for(const x of [-.45,-.21,.21,.45])b.box(x,0,sign*.575,.032,.48,.028,'#69513d');
    b.box(0,.40,sign*.55,1.07,.027,.20,'#886548');
    for(let i=0;i<8;i++)b.box((i-3.5)*.13,.392,sign*.585,.033,.037,.19,'#75543e');
    for(let j=0;j<6;j++)b.box(sign*.502,.063+j*.073,-.31,.016,.010,.31,'#9c8163');
  }
  b.box(0,.98,0,.058,.027,1.26,'#b78163');
  return b.finish();
}
function fieldRows(T) {
  const b=builder(T);
  for(let row=0;row<3;row++)for(let i=0;i<5;i++){
    const x=(row-1)*10+(i%2)*1.3,z=(i-2)*12,y=2+Math.sin(i+row);
    for(let n=0;n<5;n++){
      const a=n*2.4+i,c=Math.cos(a),s=Math.sin(a),r=3.8+(i+n)%3;
      const root=[x,0,z],tip=[x+r*c,y+2,z+r*s],mid=[x+c*2,y+4,z+s*2];
      b.tri(root,mid,[x+2*c-s*2,y+1.6,z+2*s+c*2],n%2?'#728447':'#587545');
      b.tri(mid,tip,[x+2*c-s*2,y+1.6,z+2*s+c*2],'#879652');
    }
  }
  return b.finish();
}
// Continue the actual perimeter heights into the distant headwater ranges.
// The two aprons meet along the NE diagonal. They never cover the walking
// grid, the ocean or the low western shoreline.
function distantWatershed(T,scene,world,terrain,keep){
  const {x0,z0,nx,nz,cell}=terrain,east=x0+nx*cell,north=z0+nz*cell;
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  function shoulder(x,z,d){
    const angular=Math.abs(Math.sin(x*.00094+z*.00058+.32));
    const timber=195+125*Math.sin(x*.00117+z*.00088)+68*Math.sin(x*.0022-z*.0017);
    const first=850*Math.exp(-(((d-1570-210*Math.sin(x*.0018+z*.0015))/630)**2))*(.38+.62*angular);
    const second=1210*Math.exp(-(((d-4030-490*Math.sin(x*.00074-z*.00093))/950)**2))*(.58+.42*Math.abs(Math.cos(x*.0013-z*.00087)));
    const rock=65*Math.cos(x*.0046+z*.0018)+36*Math.sin(x*.008-z*.003);
    return Math.max(38,timber+first+second+rock);
  }
  // Keep the shared north/east corner as a single-valued surface when the
  // independently culled strips meet.
  function height(x,z,d){
    const base=terrain.sample(Math.min(x,east),Math.min(z,north));
    const nearby=smooth(0,760,d),elevation=base+(shoulder(x,z,d)-base)*nearby;
    const land=smooth(760,2450,x)*smooth(1950,3330,z);
    return base+(elevation*land-18*(1-land)-base)*smooth(0,205,d);
  }
  const palette={tree:new T.Color('#798780'),shale:new T.Color('#89959b'),ice:new T.Color('#c5d2d1')};
  for(const isNorth of [true,false]){
    const positions=[],colors=[],indices=[];
    const start=isNorth?x0:z0,end=isNorth?east:north,along=Math.ceil((end-start)/cell);
    const rows=[0,100,270,470,710,930,1160,1370,1550,1720,1930,2180,2460,2830,3270,3670,4010,4530,5200,6600,8000];
    for(let j=0;j<rows.length;j++)for(let i=0;i<=along;i++){
      const d=rows[j],t=i/along,coord=start+(end-start)*t;
      const x=isNorth?coord+d*t:east+d,z=isNorth?north+d:coord+d*t;
      const y=height(x,z,d),rock=smooth(230,900,y),snow=smooth(720,1340,y+68*Math.sin(x*.0021-z*.0014));
      const c=palette.tree.clone().lerp(palette.shale,rock).lerp(palette.ice,snow);
      positions.push(x,y,-z);colors.push(c.r,c.g,c.b);
      if(i && j){const i0=j*(along+1)+i,i1=i0-along-1;
        if(isNorth)indices.push(i1-1,i0,i0-1,i1-1,i1,i0);
        else indices.push(i1-1,i0-1,i0,i1-1,i0,i1);}
    }
    const geom=keep(new T.BufferGeometry());
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geom.setIndex(indices);geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,mat);mesh.name='watershed:distant-'+(isNorth?'headwaters':'foothills');
    scene.add(mesh);
  }
}
// Only immutable CPU vertex arrays survive a ferry trip. Each visit owns
// fresh BufferAttributes, so disposing one scene also frees its GPU buffers.
const prototypeLibraries=new WeakMap();
function prototypeGeometry(T,key,make){
  let library=prototypeLibraries.get(T.BufferGeometry);
  if(!library){library=new Map();prototypeLibraries.set(T.BufferGeometry,library);}
  let layout=library.get(key);
  if(!layout){
    const fresh=make();
    layout=Object.entries(fresh.attributes).map(([name,a])=>[name,a.array,a.itemSize,a.normalized]);
    library.set(key,layout);
    return fresh;
  }
  const geometry=new T.BufferGeometry();
  for(const [name,data,size,normalized] of layout)geometry.setAttribute(name,new T.BufferAttribute(data,size,normalized));
  return geometry;
}
export function addHinterland(T,scene,world,terrain,keep,objects){
  const h=world.hinterland;
  distantWatershed(T,scene,world,terrain,keep);
  const timber=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const leaves=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const near=[],far=[];
  for(let species=0;species<3;species++){
    near.push(keep(prototypeGeometry(T,'near-'+species,()=>canopy(T,species,true))));
    far.push(keep(prototypeGeometry(T,'far-'+species,()=>canopy(T,species,false))));
  }
  const treeGroups=new Map(),lod=[],matrix=new T.Object3D(),speciesCounts=[0,0,0];
  const all=objects.filter(ob=>ob.pi!=null && world.props[ob.pi]?.hinterlandProp);
  for(const ob of all){
    if(!world.props[ob.pi].hinterlandTree)continue;
    const species=ob.type==='conifer'?2:ob.pi%4===1?1:0;
    const key=[Math.floor(ob.x/600),Math.floor(ob.z/600),species].join(',');
    if(!treeGroups.has(key))treeGroups.set(key,{species,trees:[]});
    treeGroups.get(key).trees.push(ob);speciesCounts[species]++;
  }
  const batches=[near,far].map(geometries=>geometries.map((g,i)=>{
    g.computeBoundingSphere();
    const group=keep(new T.InstancedMesh(g,leaves,speciesCounts[i]));
    group.name='watershed:canopy';group.frustumCulled=false;group.count=0;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(group);
    return {group,active:[],next:[]};
  }));
  // Preserve the original near/far boundary for every stand. Pool instances
  // by species and level, then submit only trees intersecting the actual view.
  for(const {species,trees} of treeGroups.values()){
    const samples=[];
    let x=0,z=0;
    for(const ob of trees){
      const ground=terrain.surfaceY(ob.x,ob.z),height=ob.height*(species===2?1.2:1.37);
      matrix.position.set(ob.x,ground,-ob.z);matrix.rotation.set(0,ob.pi*1.73,0);
      matrix.scale.set(height*(species===2?.8:1.03),height*(species===2?1.24:1.46),height*(species===2?.78:1.01));matrix.updateMatrix();
      const bounds=near[species].boundingSphere.clone().union(far[species].boundingSphere).applyMatrix4(matrix.matrix);
      samples.push({bounds,matrix:Float32Array.from(matrix.matrix.elements)});
      x+=ob.x;z+=ob.z;
    }
    lod.push({samples,species,x:x/trees.length,z:z/trees.length,level:0});
  }
  const frustum=new T.Frustum(),projection=new T.Matrix4();
  const previousSceneRender=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,root,camera,...rest){
    previousSceneRender.call(this,renderer,root,camera,...rest);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const chunk of lod){
      const next=batches[chunk.level][chunk.species].next;
      for(const tree of chunk.samples)if(frustum.intersectsSphere(tree.bounds))next.push(tree);
    }
    for(const level of batches)for(const batch of level){
      const {group,active,next}=batch;
      group.visible=next.length>0;group.count=next.length;
      if(next.length!==active.length || next.some((tree,i)=>tree!==active[i])){
        for(let i=0;i<next.length;i++)group.instanceMatrix.array.set(next[i].matrix,i*16);
        if(next.length){
          group.instanceMatrix.clearUpdateRanges();group.instanceMatrix.addUpdateRange(0,next.length*16);
          group.instanceMatrix.needsUpdate=true;
        }
      }
      batch.active=next;batch.next=active;active.length=0;
    }
  };
  const farmGeos=[false,true].map(barn=>keep(prototypeGeometry(T,barn?'barn':'house',()=>farmhouse(T,barn))));
  for(const ob of all.filter(o=>o.type==='house' && o.collision)){
    const obj=new T.Mesh(farmGeos[ob.kind==='barn'?1:0],timber);
    obj.position.set(ob.x,terrain.surfaceY(ob.x,ob.z),-ob.z);
    obj.rotation.y=ob.rot||0;
    obj.scale.set(ob.collision.hw*2,Math.max(245,ob.height*.85),ob.collision.hd*2);
    obj.name='watershed:'+ob.kind;scene.add(obj);
  }
  const stand=builder(T),xx=h.farm.x+29,zz=h.farm.z+18;
  for(const x of [-19,19])for(const z of [-9,9])stand.box(x,0,z,2.3,13,2.3,'#775b40');
  stand.box(0,12.4,0,43,2.5,23,'#a18057');
  for(let i=0;i<3;i++){
    const x=(i-1)*12.3;
    stand.box(x,15,0,11,4.1,12,'#b58f59');
    for(let j=0;j<6;j++){
      const u=x+Math.cos(j*2.4)*3,v=Math.sin(j*2.4)*3;
      crown(stand,u,19,v,2.5,2.4,i+j,1,false);
    }
  }
  const table=new T.Mesh(keep(stand.finish()),timber);
  table.position.set(xx,terrain.surfaceY(xx,zz),-zz);table.scale.setScalar(2.1);scene.add(table);
  const cropGeo=keep(prototypeGeometry(T,'crops',()=>fieldRows(T))),patch=[];
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=h.farm.x-295+i*34,z=h.farm.z+76+j*61;
    if(terrain.segD(x,z)<35)continue;
    patch.push([x,z]);
  }
  const crop=keep(new T.InstancedMesh(cropGeo,leaves,patch.length));
  patch.forEach(([x,z],i)=>{matrix.position.set(x,terrain.surfaceY(x,z),-z);matrix.rotation.set(0,.07,0);matrix.scale.setScalar(1);matrix.updateMatrix();crop.setMatrixAt(i,matrix.matrix);});
  crop.computeBoundingSphere();crop.name='watershed:crops';scene.add(crop);
  let season;
  return (player,environment)=>{
    for(const chunk of lod){
      const d2=(chunk.x-player.x)**2+(chunk.z-player.z)**2;
      chunk.level=d2<1200**2?0:1;
    }
    if(season===environment.season)return;
    season=environment.season;
    leaves.color.set(season==='autumn'?'#efbc84':season==='winter'?'#b7c4b7':'#ffffff');
    crop.visible=season!=='winter';
  };
}
