// The kiosk and the loan counter use the surveyed footprint next to the quay.
import {paintHarborSign} from './seaside-lettering.mjs';

export function mountTackleShop(T,scene,terrain,keep,shop){
  const root=new T.Group();
  root.name='coast:tackle-shop';
  const ground=terrain.surfaceY(shop.x,shop.z);
  root.position.set(shop.x,ground,-shop.z);
  scene.add(root);
  const shapes={box:new T.BoxGeometry(1,1,1),pole:new T.CylinderGeometry(1,1,1,8),ball:new T.SphereGeometry(1,8,6)};
  const pose=new T.Object3D(),v=new T.Vector3(),norm=new T.Matrix3(),tint=new T.Color();
  const xyz=[],normals=[],colors=[];
  function part(kind,color,x,y,z,sx,sy,sz,tilt=0){
    const geo=shapes[kind],index=geo.index;
    pose.position.set(x,y,z);pose.rotation.set(tilt,0,0);pose.scale.set(sx,sy,sz);pose.updateMatrix();
    norm.getNormalMatrix(pose.matrix);tint.set(color);
    for(let i=0;i<index.count;i++){
      const k=index.getX(i);v.fromBufferAttribute(geo.attributes.position,k).applyMatrix4(pose.matrix);
      xyz.push(v.x,v.y,v.z);v.fromBufferAttribute(geo.attributes.normal,k).applyNormalMatrix(norm);
      normals.push(v.x,v.y,v.z);colors.push(tint.r,tint.g,tint.b);
    }
  }
  const wood='#85694c',light='#d6b487',dark='#454a42',blue='#356c71',brass='#b4a375';
  // Planked cabinet extends into the sand at both ends of its surveyed base.
  part('box',dark,0,23,0,shop.width,64,shop.depth);
  for(let i=0;i<15;i++)part('box',i%3?wood:'#947454',i*11.2-78.4,25,-34.6,10.7,61,2.8);
  part('box',light,0,58,0,174,6,74);
  for(const x of [-78,78])for(const z of [-27,27])part('pole',wood,x,98,z,3.4,84,3.4);
  part('box','#b5a07b',0,91,31,158,65,4);
  for(const y of [76,107])part('box',wood,0,y,23,153,3,13);
  // Vertical rods, cork grips and round reels in a wall rack.
  for(let i=0;i<6;i++){
    const x=9+i*10;
    part('pole',wood,x,91,10,1.6,58+i*3,1.6,-.07);
    part('pole',dark,x,72,14,1.8,14,1.8,-.07);
    part('ball',brass,x+2,81,12,2.3,3.1,2.5);
  }
  for(let i=0;i<6;i++){
    const x=-63+i*10;
    part('pole',brass,x,85,19,4+i%2,7,4+i%2);
    part('ball',i%2?'#d18366':'#8ebdb1',x,114,18,2,4,2);
  }
  for(const y of [68,70])part('box',light,30,y,-9,54,2,17);
  for(let i=0;i<7;i++)part('box',i%2?blue:'#e4d6b1',i*26-78,142,-3,26.3,4,93,.12);
  for(let i=0;i<7;i++)part('box',i%2?blue:'#e4d6b1',i*26-78,128,-49,26,13,2);
  // A framed shop board sits above the eave so the stock stays visible.
  for(const x of [-53,53])part('box',dark,x,146,-36,4,31,5);
  part('box',wood,0,160,-37,141,45,5);
  // Painted net floats and spools by the front lip are visible at the child's eye level.
  for(let i=0;i<4;i++){
    const x=-51+i*12;
    part('ball',i%2?'#d46e48':'#4d9696',x,66,-23,3.2,6,3.2);
    part('ball','#f6e8c5',x,70.3,-23,2.4,2.3,2.4);
    part('pole',dark,x,73,-23,.6,5,.6);
  }
  for(let i=0;i<3;i++){
    const x=17+i*15;
    part('pole',i%2?blue:brass,x,67,-22,5,9,5);
    for(const y of [62,72])part('pole',wood,x,y,-22,6,2,6);
  }
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(g,keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.83})));
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  for(const shape of Object.values(shapes))shape.dispose();
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');paintHarborSign(c,'しおかぜ釣具店');
    const tex=keep(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(keep(new T.PlaneGeometry(133,40)),keep(new T.MeshLambertMaterial({map:tex})));
    sign.rotation.y=Math.PI;sign.position.set(0,160,-39.7);root.add(sign);
  }
  return root;
}
