import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';

const repo=fileURLToPath(new URL('../../../',import.meta.url));
const art=new URL('../../../art/coast/',import.meta.url);
async function builders(revision){
  const modules=async directory=>{
    const groves=await import(new URL('groves.mjs',directory));
    const village=await import(new URL('village.mjs',directory));
    return {addGroves:groves.addGroves,addVillage:village.addVillage};
  };
  if(!revision)return modules(art);
  // Populate just the archived module graph. Relative ES imports and texture
  // URLs retain the same meaning as they have in a browser; no image is loaded
  // by the measurement's mock TextureLoader.
  const directory=mkdtempSync(join(tmpdir(),'meguru-coast-profile-')),written=new Set();
  function materialize(name){
    if(written.has(name))return;
    written.add(name);
    const source=execFileSync('git',['show',revision+':art/coast/'+name],{cwd:repo,encoding:'utf8'});
    writeFileSync(join(directory,name),source);
    for(const match of source.matchAll(/(?:from|import)\s*['"]\.\/([\w-]+\.mjs)['"]/g)){
      materialize(match[1]);
    }
  }
  try{
    materialize('groves.mjs');materialize('village.mjs');
    return await modules(pathToFileURL(directory+'/'));
  }finally{
    rmSync(directory,{recursive:true,force:true});
  }
}

// Record out-of-range values just before Three writes them to normalized bytes.
class MeasuredColor extends THREE.Uint8BufferAttribute{
  setXYZ(i,r,g,b){
    const peak=Math.max(r,g,b);
    if(peak>1){
      this.overflows=(this.overflows??0)+1;
      this.peak=Math.max(this.peak??0,peak);
    }
    return super.setXYZ(i,r,g,b);
  }
}
const api={...THREE,Uint8BufferAttribute:MeasuredColor,TextureLoader:class{load(){return new THREE.Texture();}}};
const ctx=new Proxy({},{get:(target,key)=>key in target?target[key]:()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const h=harnessModule.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
const M=h.api.meguruMod,world=M.createSimulation({regionId:'sea',world3d:true,registry:M.buildRegistry()}).world;
const objects=M.worldObjects3d(world).objects,terrain=terrainGrid(world,M,objects);

function bytes(geometries){
  const arrays=new Set();
  for(const g of geometries){
    for(const a of [...Object.values(g.attributes),g.index,...Object.values(g.morphAttributes).flat()]){
      if(a)arrays.add(a.array);
    }
  }
  return [...arrays].reduce((n,a)=>n+a.byteLength,0);
}
const result={};
for(const [label,revision] of [[process.argv[2]??'v37',process.argv[2]??'c4af19ad'],['candidate',null]]){
  const {addGroves,addVillage}=await builders(revision);
  const scene=new THREE.Scene(),villageGeometry=new Set(),vegetationGeometry=new Set();
  const collect=set=>resource=>{if(resource.isBufferGeometry)set.add(resource);return resource;};
  scene.add(new THREE.DirectionalLight());
  addVillage(api,scene,world,M,terrain,collect(villageGeometry),new THREE.Group());
  const overflows={};
  scene.traverse(object=>{
    const color=object.geometry?.attributes.color;
    if(color?.overflows)overflows[object.name]={vertices:color.overflows,peak:color.peak};
  });
  addGroves(api,new THREE.Scene(),world,M,terrain,collect(vegetationGeometry),objects);
  const prototypes=[...vegetationGeometry].filter(g=>g.hasAttribute('bladeFlex'));
  result[label]={
    overflows,architectureBytes:bytes(villageGeometry),vegetationBytes:bytes(prototypes),
    prototypes:prototypes.length,prototypeVertices:prototypes.reduce((n,g)=>n+g.attributes.position.count,0)
  };
}
process.stdout.write(JSON.stringify(result,null,2)+'\n');
