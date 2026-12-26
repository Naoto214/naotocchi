// Capture a material-neutral, portable static frame. Freeze the *actual* game
// meshes, active instances, actor pose, camera and off-centre projection. Custom
// sky/water/foliage shaders, textures, animations and UI are outside this test.
export function captureFrame(T,scene,camera,renderer,variant="legacy") {
  const lit=variant==="lit";
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const gltf={asset:{version:'2.0',generator:'Meguru static-frame study'},extensionsUsed:['KHR_materials_unlit'],
    scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[],
    materials:[{doubleSided:true,extensions:{KHR_materials_unlit:{}},pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:1}}]};
  const materialIds=new Map();
  if(lit){
    gltf.materials=[];
    gltf.extensionsUsed=['KHR_lights_punctual'];
    const lights=[];
    gltf.extensions={KHR_lights_punctual:{lights}};
    // In glTF a directional light emits along its local -Z axis.
    const sourceAxis=new T.Vector3(0,0,-1);
    for(const [name,direction,color,intensity] of [
      ['HarborWest',[.72,-.48,-.45],[1,.87,.73],2.6],
      ['HarborEast',[-.72,-.48,.45],[1,.87,.73],0],
      ['HarborFill',[-.58,-.50,.78],[.75,.87,1],1.35],
      ['HarborSandBounce',[.16,.88,.37],[1,.82,.63],.43]
    ]){
      const rotation=new T.Quaternion().setFromUnitVectors(sourceAxis,new T.Vector3(...direction).normalize());
      const light=lights.push({name,type:'directional',color,intensity})-1;
      gltf.scenes[0].nodes.push(gltf.nodes.push({name,rotation:rotation.toArray(),extensions:{KHR_lights_punctual:{light}}})-1);
    }
  }
  function materialFor(mat,fallbackColor) {
    if(!lit)return 0;
    if(materialIds.has(mat))return materialIds.get(mat);
    const color=mat.color||fallbackColor;
    const pbr={baseColorFactor:[color.r,color.g,color.b,1],
      metallicFactor:mat.metalness??0,roughnessFactor:mat.roughness??.86};
    const material={name:mat.name||mat.type,pbrMetallicRoughness:pbr,doubleSided:true};
    if(mat.emissive && mat.emissiveIntensity>0){
      material.emissiveFactor=mat.emissive.toArray().map(value=>Math.min(1,value*mat.emissiveIntensity));
    }
    const id=gltf.materials.push(material)-1;
    materialIds.set(mat,id);return id;
  }
  const blobs=[];let bytes=0,triangles=0,instances=0;
  function accessor(data,type,componentType,target,min,max){
    const view={buffer:0,byteOffset:bytes,byteLength:data.byteLength,target};
    blobs.push(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
    bytes+=data.byteLength;
    const pad=(4-bytes%4)%4;blobs.push(new Uint8Array(pad));bytes+=pad;
    const a={bufferView:gltf.bufferViews.push(view)-1,type,componentType,count:data.length/({SCALAR:1,VEC3:3,VEC4:4}[type])};
    if(min){a.min=min;a.max=max;}
    if(data instanceof Uint8Array)a.normalized=true;
    return gltf.accessors.push(a)-1;
  }
  const matrix=new T.Matrix4(), local=new T.Matrix4(), normalMatrix=new T.Matrix3();
  const pos=new T.Vector3(),norm=new T.Vector3(),sphere=new T.Sphere(),tint=new T.Color();
  const sun=new T.Vector3(-.7,.35,.7).normalize();
  const cameraWorld=camera.getWorldPosition(new T.Vector3());
  const skinBase=new T.Vector3(),skinTip=new T.Vector3();
  scene.traverseVisible(node=>{
    if(!node.isMesh)return;
    const geo=node.geometry;
    const vertex=geo?.attributes.position;
    if(!vertex)return;
    if(variant!=='legacy' && node.material?.isShaderMaterial && geo.type==='SphereGeometry')return;
    const mats=Array.isArray(node.material)?node.material:[node.material];
    // Skip post-like or alpha-only layers, the sky shell and particles.
    if(mats.every(m=>!m.visible || !m.depthTest || m.opacity<.38))return;
    const col=geo.attributes.color,index=geo.index;
    let normal=geo.attributes.normal;
    if(lit && !normal){
      const surface=new T.BufferGeometry();
      surface.setAttribute('position',vertex);surface.setIndex(index);surface.computeVertexNormals();
      normal=surface.getAttribute('normal');
    }
    if(!geo.boundingSphere)geo.computeBoundingSphere();
    const groups=Array.isArray(node.material)?geo.groups:[{start:0,count:index?.count??vertex.count,materialIndex:0}];
    for(const group of groups){
      const mat=mats[group.materialIndex];
      if(!mat?.visible || !mat.depthTest || mat.opacity<.38)continue;
      const materialTint=mat.color?.clone()??new T.Color('#748e89');
      if(node.name==='water:sea')materialTint.set('#65999c');
      if(!lit && node.name==='terrain')materialTint.set('#c0aa86');
      const xyz=[],rgb=[],normals=[],idx=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      const start=Math.max(group.start,geo.drawRange.start);
      const end=Math.min(group.start+group.count,geo.drawRange.start+geo.drawRange.count,index?.count??vertex.count);
      for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
        if(node.isInstancedMesh){
          node.getMatrixAt(i,local);matrix.multiplyMatrices(node.matrixWorld,local);
          if(node.instanceColor)node.getColorAt(i,tint);else tint.set(0xffffff);
        }else{matrix.copy(node.matrixWorld);tint.set(0xffffff);}
        const determinant=matrix.determinant();
        if(!determinant)continue;
        sphere.copy(geo.boundingSphere).applyMatrix4(matrix);
        if(!frustum.intersectsSphere(sphere))continue;
        instances++;
        normalMatrix.getNormalMatrix(matrix);
        const byIndex=new Map();
        for(let ix=start;ix<end;ix++){
          const corner=(ix-start)%3;
          const ordered=variant!=='legacy' && determinant<0 && corner ? ix+(corner===1?1:-1) : ix;
          const source=index?index.getX(ordered):ordered;
          if(!byIndex.has(source)){
            const id=xyz.length/3;byIndex.set(source,id);
            node.getVertexPosition(source,pos);pos.applyMatrix4(matrix);
            xyz.push(pos.x,pos.y,pos.z);
            for(let k=0;k<3;k++){
              min[k]=Math.min(min[k],pos.getComponent(k));max[k]=Math.max(max[k],pos.getComponent(k));
            }
            if(normal){
              norm.fromBufferAttribute(normal,source);
              if(lit && node.isSkinnedMesh){
                skinBase.fromBufferAttribute(vertex,source);
                skinTip.copy(skinBase).add(norm);
                node.applyBoneTransform(source,skinTip);node.applyBoneTransform(source,skinBase);
                norm.subVectors(skinTip,skinBase);
              }
              norm.applyNormalMatrix(normalMatrix);
            }else norm.set(0,1,0);
            if(lit){
              // Collapsed pole/tip triangles have no geometric normal. glTF
              // still requires a unit NORMAL on those unshaded vertices.
              if(norm.lengthSq()<1e-12)norm.set(0,1,0);
              normals.push(norm.x,norm.y,norm.z);
            }
            const vertexChannel=k=>col&&mat.vertexColors?col.getComponent(source,k):1;
            const byte=value=>Math.round(255*T.MathUtils.clamp(value,0,1));
            if(lit){
              rgb.push(byte(tint.r*vertexChannel(0)),byte(tint.g*vertexChannel(1)),byte(tint.b*vertexChannel(2)),255);
            }else{
              const l=.56+.38*Math.max(0,norm.dot(sun))+.07*norm.y;
              const haze=T.MathUtils.smoothstep(pos.distanceTo(cameraWorld),1700,5500)*.65;
              const v=(attr,k,sky)=>byte(attr*vertexChannel(k)*l*(1-haze)+sky*haze);
              rgb.push(v(tint.r*materialTint.r,0,.59),v(tint.g*materialTint.g,1,.44),v(tint.b*materialTint.b,2,.38),255);
            }
          }
          idx.push(byIndex.get(source));
        }
      }
      if(!idx.length)continue;
      const a=accessor(new Float32Array(xyz),'VEC3',5126,34962,min,max);
      const colors=accessor(new Uint8Array(rgb),'VEC4',5121,34962);
      const ids=xyz.length/3>65535?new Uint32Array(idx):new Uint16Array(idx);
      const indices=accessor(ids,'SCALAR',ids.BYTES_PER_ELEMENT===2?5123:5125,34963);
      const name=node.name||('draw-'+gltf.meshes.length);
      const attributes={POSITION:a,COLOR_0:colors};
      if(lit)attributes.NORMAL=accessor(new Float32Array(normals),'VEC3',5126,34962);
      gltf.meshes.push({name,primitives:[{attributes,indices,material:materialFor(mat,materialTint)}]});
      gltf.scenes[0].nodes.push(gltf.nodes.push({name,mesh:gltf.meshes.length-1})-1);
      triangles+=ids.length/3;
    }
  });
  gltf.buffers=[{byteLength:bytes}];
  const json=new TextEncoder().encode(JSON.stringify(gltf));
  const jl=Math.ceil(json.length/4)*4, data=new Uint8Array(28+jl+bytes),view=new DataView(data.buffer);
  for(const [at,val] of [[0,0x46546c67],[4,2],[8,data.length],[12,jl],[16,0x4e4f534a],[20+jl,bytes],[24+jl,0x004e4942]])view.setUint32(at,val,true);
  data.fill(32,20,20+jl);data.set(json,20);let at=28+jl;
  for(const blob of blobs){data.set(blob,at);at+=blob.length;}
  const size=renderer.getSize(new T.Vector2());
  return {data,camera:{view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray(),
    width:size.x,height:size.y,triangles,draws:gltf.meshes.length,visibleInstances:instances,background:'#d5b8a8'}};
}
