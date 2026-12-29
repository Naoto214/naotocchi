import {buildSupperRoom,buildCleanup} from './harbor-supper.mjs';
import {buildBeachHearth} from './beach-hearth.mjs';
import {strandFinds,addStrandShells,sandNormalAt,sandSupportY} from './strand-shells.mjs';
import {paintHarborSign} from './seaside-lettering.mjs';
// Independent batches for the little things that disappear when picked up.
export function lifeLayout(world,M){
  const dry=(z,inset)=>({x:M.shoreX(world,z)+inset,z});
  const study=world.harbour.artStudy,stall=study.marketStall;
  const transform=(across,depth)=>({x:stall.x+across*Math.cos(stall.yaw)+depth*Math.sin(stall.yaw),
    z:stall.z+across*Math.sin(stall.yaw)-depth*Math.cos(stall.yaw)});
  return {camp:study.hearth,supper:study.supper,cleanup:study.cleanup,sellerYaw:stall.yaw,gameFlag:transform(stall.seller.across+31,stall.seller.depth+101),seller:transform(stall.seller.across,stall.seller.depth),pier:study.fishing,
    market:study.counterFront,beach:[
      {id:'bottle',spot:'strand-glass',...dry(4520,44)},
      {id:'spool',spot:'strand-twine',...dry(4890,75)},
      {id:'bottle',spot:'strand-green',...dry(6050,24)},
      {id:'spool',spot:'strand-cord',...dry(3250,52)},
      {id:'can',spot:'strand-can',...dry(4675,44)},
      {id:'bottle',spot:'strand-amber',...dry(3790,58)},
      {id:'can',spot:'strand-wrack',...dry(6785,39)},
      {id:'spool',spot:'strand-reel',...dry(5510,29)}],
    shells:strandFinds(world,M,[dry(4360,37),dry(4560,12),dry(4770,-7)])};
}
export function addBeachProps(T,scene,terr,keep,layout,packShoreFinds){
  const material=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));
  const shape={box:new T.BoxGeometry(1,1,1),stone:new T.IcosahedronGeometry(1,1),cyl:new T.CylinderGeometry(1,1,1,14),ring:new T.TorusGeometry(1,.11,5,24),cone:new T.ConeGeometry(1,1,9),orb:new T.SphereGeometry(1,12,8)};
  // Hollow wheel-thrown tea cup with a recessed foot and a rolled lip.
  if(layout.supper)shape.teacup=new T.LatheGeometry([
    [.48,-.50],[.62,-.50],[.64,-.40],[.60,-.36],[.78,-.23],[.90,.04],
    [.98,.39],[1,.46],[.96,.50],[.86,.48],[.84,.39],[.71,-.18],[.49,-.31],[0,-.31]
  ].map(([x,y])=>new T.Vector2(x,y)),18);
  shape.bowl=new T.CylinderGeometry(1,.46,1,20,1,true);
  const cube=new T.Object3D(),p=new T.Vector3(),n=new T.Vector3(),color=new T.Color(),normal=new T.Matrix3();
  let positions=[],normals=[],colors=[],indices=[];
  function part(form,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const g=shape[form],pi=g.attributes.position,ni=g.attributes.normal;
    cube.position.set(x,y,z);cube.scale.set(w,h,d);cube.rotation.set(rx,ry,rz);cube.updateMatrix();
    color.set(tint);normal.getNormalMatrix(cube.matrix);
    const base=positions.length/3;
    // Retain the source primitive's explicit seams and normals. Transform
    // each source vertex once and reuse it in its original triangle order.
    for(let i=0,len=g.index?.count??pi.count;i<len;i++)indices.push(base+(g.index?g.index.getX(i):i));
    for(let k=0;k<pi.count;k++){
      p.fromBufferAttribute(pi,k).applyMatrix4(cube.matrix);n.fromBufferAttribute(ni,k).applyNormalMatrix(normal);
      positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);
    }
  }
  function batch(origin,name,mat=material){
    const g=keep(new T.BufferGeometry());
    for(const [key,values] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(values,3));
    g.setIndex(indices);
    positions=[];normals=[];colors=[];indices=[];
    const m=new T.Mesh(g,mat);m.name=name;m.position.set(origin.x,terr.surfaceY(origin.x,origin.z),-origin.z);
    m.receiveShadow=true;scene.add(m);return m;
  }
  const debris=[],hidden=new T.Matrix4().makeScale(0,0,0);
  const up=new T.Vector3(0,1,0),sandNormal=new T.Vector3(),turn=new T.Quaternion();
  for(const id of new Set(layout.beach.map(point=>point.id))){
    if(id==='bottle'){
      const a=1.24;
      part('cyl','#528d76',-3,5,0,5,15,5,0,0,a);part('orb','#74a891',-10,7,0,3.5,5,4,0,0,a);
      part('cyl','#59967e',-15,9,0,2.1,8,2.1,0,0,a);part('cyl','#c3d5a5',-18,10.5,0,2.8,2,2.8,0,0,a);
      part('cyl','#e1cba0',-1,5,0,5.1,6,5.1,0,0,a);
    }else if(id==='can'){
      part('cyl','#668c96',0,6.9,0,7.1,17,7.1,0,.1,1.47);
      for(const side of [-1,1]){
        part('cyl','#c5c4ac',side*8.3,6.9-side*.8,0,7.6,1.5,7.6,0,.1,1.47);
        part('ring','#969e92',side*9.1,6.9-side*.8,0,6,6,6,0,1.46,0);
      }
      part('cyl','#d9ab70',0,7,0,7.3,4.8,7.3,0,.1,1.47);
      part('orb','#525f58',9.4,8.1,1.7,1.1,2.7,2);
    }else{
      part('cyl','#a89a68',0,5,0,5.3,12,5.3,0,0,1.4);
      for(const j of [-5,6])part('cyl','#9c7150',j,5-j*.11,0,7.4,2,7.4,0,0,1.4);
      for(let k=0;k<5;k++)part('ring','#597e79',k*1.7-3.4,5,0,5.4,5.4,5.4,0,1.5,0);
      part('ring','#5c7873',10,1,4,7.5,3.4,3.5,Math.PI/2);
    }
    const points=layout.beach.filter(point=>point.id===id);
    const proto=batch(points[0],'beach:tideline-prototype');scene.remove(proto);
    const instanced=new T.InstancedMesh(proto.geometry,material,points.length);
    instanced.name='beach:strand-debris-'+id;instanced.receiveShadow=true;scene.add(keep(instanced));
    points.forEach((point,i)=>{
      const anchor=new T.Object3D();anchor.name='beach:tideline-'+point.spot;
      sandNormalAt(terr,point.x,point.z,sandNormal);
      anchor.quaternion.setFromUnitVectors(up,sandNormal);
      anchor.quaternion.multiply(turn.setFromAxisAngle(up,point.z*.014));
      const restY=sandSupportY(terr,point.x,point.z,anchor,proto.geometry,sandNormal,p);
      anchor.position.set(point.x,restY-.55,-point.z);anchor.updateMatrix();scene.add(anchor);
      const matrix=anchor.matrix.clone();instanced.setMatrixAt(i,matrix);
      const handle={get visible(){return anchor.visible;},set visible(on){
        if(on===anchor.visible)return;
        anchor.visible=on;instanced.setMatrixAt(i,on?matrix:hidden);instanced.instanceMatrix.needsUpdate=true;
      }};
      debris.push({...point,mesh:handle});
    });
    instanced.computeBoundingSphere();instanced.instanceMatrix.needsUpdate=true;
    packShoreFinds?.(instanced);
  }
  // The seller faces the beach approach. Hang a two-sided flag beside the
  // counter rather than hovering text above the person's head.
  if(globalThis.document){
    const flag=layout.gameFlag;
    part('cyl','#7f5b40',0,74,0,2.3,149,2.3);
    part('cyl','#bda075',39,145,0,1.75,88,1.75,0,0,Math.PI/2);
    for(const x of [6,41,76])part('ring','#dad2aa',x,142,0,2.1,3.9,2.1,0,Math.PI/2);
    const post=batch(flag,'beach:janken-flagpole');post.rotation.y=layout.sellerYaw;
    const canvas=document.createElement('canvas');paintHarborSign(canvas,'じゃんけん');
    const tex=keep(new T.CanvasTexture(canvas));tex.colorSpace=T.SRGBColorSpace;
    const cloth=keep(new T.MeshStandardMaterial({map:tex,roughness:.97}));
    const vertices=[],uv=[],indices=[],columns=8;
    for(const back of [false,true]){
      const offset=vertices.length/3;
      for(const lower of [false,true])for(let i=0;i<=columns;i++){
        const u=i/columns,ripple=Math.sin(u*Math.PI*3+.4);
        vertices.push(1+80*u,lower?106+2*ripple+2.4*u:140-.9*Math.abs(Math.sin(u*Math.PI*2)),lower?1+4*ripple+1.4*u:.3*Math.sin(u*Math.PI*2));
        uv.push(back?1-u:u,lower?0:1);
      }
      for(let i=0;i<columns;i++){
        const a=offset+i,b=a+1,c=a+columns+1,d=c+1;
        if(back)indices.push(a,b,c,b,d,c);
        else indices.push(a,c,b,b,c,d);
      }
    }
    const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const banner=new T.Mesh(g,cloth);banner.name='beach:fishmonger-janken';post.add(banner);
  }
  const supper=layout.supper ? buildSupperRoom(T,scene,terr,keep,layout.supper,part,batch) : null;
  if(layout.cleanup)buildCleanup(T,terr,keep,layout.cleanup,part,batch);
  const hearth=buildBeachHearth(T,scene,terr,keep,layout.camp,part,batch);
  const shells=addStrandShells(T,scene,terr,keep,layout.shells,packShoreFinds);
  for(const geo of Object.values(shape))geo.dispose();
  return {...hearth,debris,shells,supper};
}
