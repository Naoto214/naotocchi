import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {addVillage} from '../../../art/coast/village.mjs';

const at=path=>pathToFileURL(resolve(path));
const T=await import(at('vendor/three-0.170.0/three.module.min.js'));
const {default:harnessModule}=await import(at('tests/helpers/runtime-harness.cjs'));
const ctx=new Proxy({}, {get:(obj,k)=>k in obj?obj[k]:()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};

// Keep the real Float32 normals Three computed before final packing, while
// exercising the very same setup, morphs, materials, vertex bake and artwork.
class FullPrecisionGeometry extends T.BufferGeometry {
  setAttribute(name,attribute){
    if(name==='normal' && attribute.array instanceof Int16Array && this.hasAttribute(name))return this;
    return super.setAttribute(name,attribute);
  }
}
function makeVillage(trial,fullPrecision){
  const h=harnessModule.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search=trial?'?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1':'?coastArt=B&seaScenery=1';
  const M=h.api.meguruMod;
  const world=M.createSimulation({regionId:'sea',world3d:true,registry:M.buildRegistry()}).world;
  assert.equal(!!world.harbour.artStudy?.harborLife,trial);
  const api={...T,BufferGeometry:fullPrecision?FullPrecisionGeometry:T.BufferGeometry,
    TextureLoader:class{load(){return new T.Texture();}}};
  const scene=new T.Scene(),sun=new T.DirectionalLight();
  scene.add(sun);sun.position.set(.4,.5,-.7);
  const ferry=new T.Group();
  scene.add(ferry);
  addVillage(api,scene,world,M,{surfaceY:()=>0},obj=>obj,ferry);
  const meshes=new Map();
  scene.traverse(obj=>{if(obj.isMesh)meshes.set(obj.name,obj);});
  return meshes;
}
function bytes(array){
  return Buffer.from(array.buffer,array.byteOffset,array.byteLength);
}
const projection=(x,y,z)=>Math.abs(y)>.66 ? 'xz' : Math.abs(x)>Math.abs(z) ? 'zy' : 'xy';

test('harbor batches preserve baked lighting, grain projection, topology and morphs',()=>{
  const reference=makeVillage(true,true),trial=makeVillage(true,false);
  assert.deepEqual([...reference.keys()],[...trial.keys()]);
  let saving=0, packed=0, maxAngle=0;
  for(const [name,mesh] of trial){
    const g=mesh.geometry, original=reference.get(name).geometry;
    assert.equal(mesh.visible,reference.get(name).visible,name);
    assert.deepEqual(g.index?.array,original.index?.array,name);
    for(const [key,attribute] of Object.entries(g.attributes)){
      if(key!=='normal')assert.ok(bytes(attribute.array).equals(bytes(original.attributes[key].array)),name+' '+key);
    }
    assert.deepEqual(Object.keys(g.morphAttributes),Object.keys(original.morphAttributes),name);
    for(const [key,targets] of Object.entries(g.morphAttributes)){
      targets.forEach((t,i)=>assert.ok(bytes(t.array).equals(bytes(original.morphAttributes[key][i].array)),name));
    }
    const n=g.attributes.normal, f=original.attributes.normal;
    assert.ok(f.array instanceof Float32Array,name);
    if(n.array instanceof Float32Array){
      assert.ok(bytes(n.array).equals(bytes(f.array)),name);
      continue;
    }
    assert.ok(n.array instanceof Int16Array && n.normalized,name);
    assert.equal(n.count,f.count,name);
    saving+=f.array.byteLength-n.array.byteLength;
    packed++;
    const grain=mesh.material.customProgramCacheKey()==='coastal-joinery-grain-1';
    for(let i=0;i<n.count;i++){
      const x=f.getX(i), y=f.getY(i), z=f.getZ(i);
      const a=n.getX(i), b=n.getY(i), c=n.getZ(i);
      const cross=Math.hypot(y*c-z*b,z*a-x*c,x*b-y*a);
      maxAngle=Math.max(maxAngle,Math.atan2(cross,x*a+y*b+z*c)*180/Math.PI);
      if(grain)assert.equal(projection(x,y,z),projection(a,b,c),name);
    }
  }
  for(const name of ['coast:market-fishmonger','coast:market-quay-cook']){
    assert.ok(trial.get(name).geometry.attributes.normal.array instanceof Float32Array,name);
  }
  assert.ok(packed>=15);
  assert.ok(saving>300000);
  assert.ok(maxAngle<.002);
  console.log(JSON.stringify({packedAttributes:packed,normalArrayBytesSaved:saving,maxAngularErrorDegrees:maxAngle}));
});

test('standard harbor facade and ferry rigging keep their full-precision normals',()=>{
  const meshes=makeVillage(false,false);
  assert.ok(meshes.has('coast:port-facades') && meshes.has('coast:ferry-rigging'));
  for(const mesh of meshes.values()){
    assert.ok(mesh.geometry.attributes.normal.array instanceof Float32Array,mesh.name);
  }
});
