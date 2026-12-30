import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {addGroves} from '../../../art/coast/groves.mjs';

const api={...THREE,TextureLoader:class{load(){return new THREE.Texture();}}};
const terrain={surfaceY:()=>0}, shore={shoreX:()=>0,ACTOR_SIZE:110}, environment={season:'summer',time:'evening'};

function grove(shadeTrees,palms){
  const world={regionId:'sea',len:0,halfW:2500,terrain:{side:-1},harbour:{
    artStudy:{harborLife:true,shadeTrees},dock:{z:4800,ramp:125},facilities:[]
  }};
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1,20,12000);
  const update=addGroves(api,scene,world,shore,terrain,x=>x,palms);
  const trees=scene.children.filter(mesh=>mesh.isInstancedMesh && /^groves:(palm|laurel)/.test(mesh.name));
  // The panorama also marks the instanced palm stems and fans as sun casters.
  for(const mesh of trees)if(mesh.name.startsWith('groves:palm'))mesh.castShadow=true;
  return {camera,trees,update};
}

function palm(x,z,height){
  return {x,z,type:'palm',parts:[{shape:'crown',y:height+2}]};
}

test('crossing each canopy LOD threshold always draws one copy and keeps the 75-unit hysteresis',t=>{
  const root={x:305,z:3700,h:440},matrix=new THREE.Matrix4();
  const offsets=[-54,18,62,84,44,-6,56,90,25,-40,71,81,-8];
  const original=Object.getOwnPropertyDescriptor(globalThis,'location');
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'location',original);
    else delete globalThis.location;
  });
  for(const compact of [false,true]){
    const search=compact?'?coastBudget=mobile':'';
    Object.defineProperty(globalThis,'location',{configurable:true,value:{search}});
    for(const kind of ['palm','laurel']){
      // The first deliberately distant laurel is the market specimen. The
      // second tree uses the ordinary laurel prototype at our test position.
      const palms=kind==='palm'?[palm(root.x,root.z,root.h)]:[];
      const laurels=kind==='laurel'?[{x:2300,z:6100,h:400},root]:[];
      const {camera,trees,update}=grove(laurels,palms);
      const limit=kind==='palm'?(compact?385:475):(compact?530:710);
      const shoulder=root.h*(kind==='palm'?.40:.48);
      let near=false;
      for(const [frame,offset] of offsets.entries()){
        const distance=limit+shoulder+offset;
        camera.position.set(root.x,140,-root.z+distance);
        camera.lookAt(root.x+(frame%2?24:-24),140,-root.z);
        camera.updateMatrixWorld();
        update({},frame/60,environment,{x:root.x,z:root.z-distance*.46},camera);
        const visible=[];
        for(const tree of trees.filter(mesh=>mesh.visible)){
          tree.onBeforeRender();
          for(let i=0;i<tree.count;i++){
            tree.getMatrixAt(i,matrix);
            if(matrix.elements[12]===root.x && -matrix.elements[14]===root.z)
              visible.push(tree.name.endsWith(':far')?'far':'near');
          }
          tree.onAfterRender();
        }
        near=offset<(near?75:0);
        assert.deepEqual(visible,[near?'near':'far'],JSON.stringify({kind,compact,offset}));
      }
    }
  }
});

test('offscreen trees remain in the shadow pass and reappear in the colour pass after a half turn',()=>{
  const cameraZ=3300, palms=[];
  for(const z of [2630,3950])for(const x of [740,790,840,890,940,990])palms.push(palm(x,z,164));
  const {camera,trees,update}=grove([],palms),matrix=new THREE.Matrix4();
  camera.position.set(860,115,-cameraZ);
  for(const facing of [3950,2630]){
    camera.lookAt(860,105,-facing);camera.updateMatrixWorld();
    update({},facing/100,environment,{x:860,z:cameraZ},camera);
    const colour=new Set(),shadow=new Set();
    for(const mesh of trees.filter(tree=>tree.visible)){
      const inspect=destination=>{
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix);
          destination.add(matrix.elements[12]+','+(-matrix.elements[14]));
        }
      };
      const whole=mesh.count;
      mesh.onBeforeRender();inspect(colour);
      mesh.onAfterRender();assert.equal(mesh.count,whole);
      mesh.onBeforeShadow();inspect(shadow);
    }
    const ids=group=>new Set(group.map(p=>p.x+','+p.z));
    assert.deepEqual(colour,ids(palms.filter(p=>p.z===facing)));
    assert.deepEqual(shadow,ids(palms));
  }
});
