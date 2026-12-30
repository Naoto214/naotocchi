import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {addGroves} from '../../../art/coast/groves.mjs';

const api={...T,TextureLoader:class{load(){return new T.Texture();}}};
const shore={shoreX:()=>0,ACTOR_SIZE:110},ground={surfaceY:()=>34};
const world={regionId:'sea',len:0,halfW:2100,terrain:{side:-1},harbour:{
  facilities:[],dock:{z:4700,ramp:200},artStudy:{harborLife:true}
}};
const palm={type:'palm',x:320,z:750,parts:[{shape:'crown',y:442}]};
const red={type:'parasol',x:302,z:730,parts:[{shape:'dome',color:'#e85a5a'}]};
const blue={...red,x:480,parts:[{shape:'dome',color:'#4f9ad8'}]};

test('the two tree LODs share a rooted trunk, wrapped bark and smooth radial normals',()=>{
  const sc=new T.Scene();
  const draw=addGroves(api,sc,world,shore,ground,x=>x,[palm]);
  draw({},0,{season:'summer'},{x:palm.x,z:palm.z});
  for(const name of ['groves:palm','groves:palm:far']){
    const g=sc.getObjectByName(name).geometry;
    const {position:p,normal:n,leafCoordinates:u,bladeFlex:w}=g.attributes;
    assert.ok(g.index && g.index.count>p.count);
    assert.ok(u.isFloat16BufferAttribute);
    const rings=new Map(),v=new T.Vector3(),seamNormal=new T.Vector3();
    for(let i=0;i<p.count;i++)if(u.getX(i)<=-16){
      const key=u.getY(i), ring=rings.get(key)??[];
      ring.push(i);rings.set(key,ring);
      assert.equal(w.getX(i),0,'wind must start above the bole');
    }
    assert.ok([...rings.values()].flat().some(i=>p.getY(i)<-.025));
    for(const indices of rings.values()){
      indices.sort((a,b)=>u.getX(b)-u.getX(a));
      const [first]=indices,last=indices.at(-1);
      assert.ok(v.fromBufferAttribute(p,first).distanceTo(new T.Vector3().fromBufferAttribute(p,last))<1e-6);
      assert.ok(v.fromBufferAttribute(n,first).dot(seamNormal.fromBufferAttribute(n,last))>.999);
      const directions=new Set(indices.map(i=>n.getX(i).toFixed(2)+','+n.getZ(i).toFixed(2)));
      assert.ok(directions.size>=7,'the ring cannot have the four normals of a square post');
    }
  }
});

test('shade cloth clears a standing actor and stays on both existing coloured parasol anchors',()=>{
  const sc=new T.Scene();
  const draw=addGroves(api,sc,world,shore,ground,x=>x,[red,blue]);
  draw({},0,{season:'summer'},{x:red.x,z:red.z});
  const shades=sc.children.filter(o=>o.name==='groves:parasol'), xs=[];
  assert.equal(shades.length,2);
  for(const mesh of shades){
    const g=mesh.geometry,matrix=new T.Matrix4();
    mesh.getMatrixAt(0,matrix);xs.push(matrix.elements[12]);
    assert.equal(matrix.elements[13],34);
    assert.ok(mesh.material.transparent===false && mesh.material.side===T.DoubleSide);
    assert.ok(mesh.castShadow);
    const p=g.getAttribute('position'),scale=matrix.elements[5];
    const crown=[];
    for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getZ(i))>.4)crown.push(p.getY(i)*scale);
    assert.ok(Math.min(...crown)>shore.ACTOR_SIZE*1.4,'an avatar can stand under the hem');
    assert.ok(Math.max(...crown)-Math.min(...crown)>12,'the sewn canopy has a valance');
  }
  assert.deepEqual(xs.sort((a,b)=>a-b),[red.x,blue.x]);
  const fallback=new T.Scene(),legacy={...world,harbour:{...world.harbour,artStudy:{}}};
  addGroves(api,fallback,legacy,shore,ground,x=>x,[red,blue]);
  assert.equal(fallback.getObjectByName('groves:parasol'),undefined);
});

test('autumn and winter growth are driven by the existing season and stay opaque',()=>{
  const sc=new T.Scene(),withLaurel={...world,harbour:{...world.harbour,
    artStudy:{harborLife:true,shadeTrees:[{x:600,z:690,h:374}]}}};
  const draw=addGroves(api,sc,withLaurel,shore,ground,x=>x,[]);
  const tree=sc.getObjectByName('groves:laurel'), leaves=tree.geometry.getAttribute('isBlossom').array;
  assert.ok(leaves.includes(2) && leaves.includes(4),'evergreen crown and an outer shoot cohort');
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
  tree.material.onBeforeCompile(shader);
  for(const [code,season] of ['spring','summer','autumn','winter'].entries()){
    draw({},code,{season},{x:600,z:690});assert.equal(shader.uniforms.groveSeason.value,code);
  }
  assert.equal(tree.material.opacity,1);assert.equal(tree.material.transparent,false);
});

test('native groundcover does not grow through the freestanding market floor',()=>{
  const sc=new T.Scene();
  const stall={x:910,z:1300,yaw:-143*Math.PI/180};
  const bay={...world,harbour:{...world.harbour,artStudy:{harborLife:true,marketStall:stall}}};
  const plants=[{type:'coral',x:910,z:1300},{type:'coral',x:1120,z:1300}];
  const draw=addGroves(api,sc,bay,shore,ground,x=>x,plants);
  draw({},0,{season:'summer'},{x:910,z:1300});
  const m=new T.Matrix4(),positions=[];
  for(const row of sc.children.filter(o=>o.isInstancedMesh && o.name==='groves:grass')){
    for(let i=0;i<row.count;i++){row.getMatrixAt(i,m);positions.push([m.elements[12],-m.elements[14]]);}
  }
  assert.ok(positions.some(([x,z])=>x===1120 && z===1300));
  for(const [x,z] of positions){
    const dx=x-stall.x,dz=stall.z-z;
    assert.ok(Math.abs(dx*Math.cos(stall.yaw)-dz*Math.sin(stall.yaw))>=155 ||
      Math.abs(dx*Math.sin(stall.yaw)+dz*Math.cos(stall.yaw))>=92);
  }
});

test('the laid-out cloth clears intersecting leaves and retains planted neighbours beside it',()=>{
  const scene=new T.Scene(),mat={x:1120,z:1300,yaw:.59,width:69,depth:126,chair:false};
  const bay={...world,len:1500,harbour:{...world.harbour,artStudy:{
    harborLife:true,coastLiving:true,parasolSites:[{x:mat.x-97,z:mat.z,rest:mat}]
  }}};
  const anchors=[{type:'coral',x:mat.x,z:mat.z},{type:'coral',x:mat.x+125,z:mat.z}];
  const draw=addGroves(api,scene,bay,shore,ground,x=>x,anchors);
  draw({},0,{season:'summer'},{x:mat.x,z:mat.z});
  const matrix=new T.Matrix4(),locations=[];
  for(const mesh of scene.children.filter(o=>o.name==='groves:grass')){
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);locations.push([matrix.elements[12],-matrix.elements[14]]);
    }
  }
  assert.ok(locations.some(([x,z])=>x===mat.x+125 && z===mat.z));
  assert.ok(!locations.some(([x,z])=>x===mat.x && z===mat.z));
});

test('wide ballast contacts the actual slope while the shade pole remains upright',()=>{
  const sites=[{...red,permanent:true},{...blue,permanent:false}];
  const slope=(x,z)=>25+.21*x-.32*z;
  const layout={...world,harbour:{...world.harbour,artStudy:{harborLife:true,parasolSites:sites}}};
  const scene=new T.Scene();
  const draw=addGroves(api,scene,layout,shore,{surfaceY:slope},m=>m,sites);
  draw({},0,{season:'summer'},{x:red.x,z:red.z});
  const ballasts=scene.children.filter(o=>o.name==='groves:ballast');
  assert.equal(ballasts.length,2);
  for(const base of ballasts){
    const matrix=new T.Matrix4(),point=new T.Vector3();base.getMatrixAt(0,matrix);
    const pos=base.geometry.getAttribute('position'), buried=[], exposed=[];
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      const dx=point.x-matrix.elements[12],dz=point.z-matrix.elements[14];
      if(Math.hypot(dx,dz)<30)continue;
      const height=point.y-slope(point.x,-point.z);
      if(height<0)buried.push([dx,dz]);
      if(height>1)exposed.push([dx,dz]);
    }
    assert.ok(buried.some(([x])=>x < -30) && buried.some(([x])=>x > 30),'ballast bears on both sides of the mast');
    assert.ok(exposed.length>20,'the weight and its fastening can be seen above the sand');
    const shade=scene.children.filter(o=>o.name==='groves:parasol').find(o=>{
      const m=new T.Matrix4();o.getMatrixAt(0,m);return Math.abs(m.elements[12]-matrix.elements[12])<1;
    });
    const mast=new T.Matrix4();shade.getMatrixAt(0,mast);
    assert.equal(mast.elements[1],0);assert.equal(mast.elements[9],0);
  }
});

test('living strand runners follow the slope, close flowers at dusk or in rain and disappear in winter without moving the camera',()=>{
  const scene=new T.Scene(),layout={...world,harbour:{...world.harbour,artStudy:{harborLife:true,coastLiving:true}}};
  const surfaceY=(x,z)=>19+.06*x+.035*z;
  const sun=new T.DirectionalLight();sun.castShadow=true;scene.add(sun);
  const draw=addGroves(api,scene,layout,shore,{surfaceY},v=>v,[palm]);
  const runner=scene.children.find(o=>o.isInstancedMesh && o.geometry.attributes.isBlossom?.array.includes(6));
  assert.ok(runner);
  const stages=new Set(runner.geometry.attributes.isBlossom.array);
  assert.deepEqual(stages,new Set([6,7,8,9]));
  const program={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  runner.material.onBeforeCompile(program);
  const position={x:116,z:370};
  function climate(season,time,weather,rain=0){draw({rain},1,{season,time,weather},position);}
  climate('spring','morning','sunny');
  assert.equal(program.uniforms.strandFlowering.value,1);
  assert.ok(runner.visible && runner.count>0);
  const matrix=new T.Matrix4();runner.getMatrixAt(0,matrix);
  const e=matrix.elements;
  assert.ok(Math.abs(e[1]-(e[0]*.06-e[2]*.035))<1e-5);
  assert.ok(Math.abs(e[9]-(e[8]*.06-e[10]*.035))<1e-5);
  climate('summer','evening','sunny');
  assert.equal(program.uniforms.strandFlowering.value,0);
  climate('summer','day','rain',.83);
  assert.equal(program.uniforms.strandFlowering.value,0);
  assert.equal(program.uniforms.strandWeather.value.x,.83);
  const near=scene.getObjectByName('groves:palm'),far=scene.getObjectByName('groves:palm:far');
  assert.ok(near.customDepthMaterial.isMeshDepthMaterial);
  assert.equal(near.customDepthMaterial,far.customDepthMaterial);
  const depth={uniforms:{},vertexShader:'#include <begin_vertex>'};
  near.customDepthMaterial.onBeforeCompile(depth);
  assert.equal(depth.uniforms.groveSeason,program.uniforms.groveSeason);
  sun.shadow.needsUpdate=false;
  climate('winter','morning','snow');
  assert.equal(sun.shadow.needsUpdate,true);
  assert.equal(program.uniforms.strandWeather.value.y,1);
  assert.equal(runner.visible,false);
  assert.equal(runner.count,0);
  climate('summer','day','sunny');
  assert.equal(runner.visible,true);
  assert.ok(runner.count>0);
});

test('day visitors land in real flower mouths while unopened parts and winter leaves leave the GPU draw range',()=>{
  const scene=new T.Scene(),layout={...world,harbour:{...world.harbour,artStudy:{harborLife:true,coastLiving:true}}};
  const draw=addGroves(api,scene,layout,shore,{surfaceY:(x,z)=>19+.06*x+.035*z},v=>v,[palm]);
  const runner=scene.children.find(o=>o.isInstancedMesh && o.geometry.attributes.isBlossom?.array.includes(6));
  const butterflies=scene.getObjectByName('life:dune-coppers');
  const laurel=scene.children.find(o=>o.name==='groves:laurel');
  function climate(time,season='spring',weather='sunny'){draw({wind:.3},2,{season,time,weather},{x:116,z:370});}
  function tags(g){
    const t=g.attributes.isBlossom,ix=g.index.array,r=g.drawRange;
    return new Set(ix.slice(r.start,r.start+r.count).map(v=>t.getX(v)));
  }
  climate('morning');
  assert.deepEqual(tags(runner.geometry),new Set([9,6]));
  assert.ok(butterflies.isInstancedMesh && butterflies.visible && butterflies.count>0);
  const m=new T.Matrix4();butterflies.getMatrixAt(0,m);
  const [x,y,z]=m.elements.slice(12,15);
  assert.equal(scene.userData.butterflyNearby({x,z:-z}),true);
  assert.equal(scene.userData.butterflyNearby({x:x+10000,z:-z}),false);
  assert.ok(y>(19+.06*x-.035*z) && y<70+.06*x-.035*z,'the butterfly is above the tilted dune');
  climate('evening');
  assert.equal(butterflies.visible,false);assert.equal(scene.userData.butterflyNearby({x,z:-z}),false);
  assert.deepEqual(tags(runner.geometry),new Set([9,7]));
  climate('day','summer','rain');assert.equal(butterflies.visible,false);
  climate('day','autumn');assert.deepEqual(tags(runner.geometry),new Set([9,8]));
  climate('day','winter','snow');assert.equal(runner.geometry.drawRange.count,0);
  if(laurel)assert.ok(!tags(laurel.geometry).has(4));
  climate('day');assert.deepEqual(tags(runner.geometry),new Set([9,6]));
});


test('a clear-weather gust settles the butterfly without removing the observation',async()=>{
  const {dunePollinators}=await import('../../../art/coast/dune-pollinators.mjs');
  const flowers=[{x:110,y:9,z:320},{x:117,y:13,z:334}];flowers.phase=.1;
  const scene=new T.Scene(),walk={x:120,z:350};
  const step=dunePollinators(T,scene,v=>v,[flowers]),m=scene.getObjectByName('life:dune-coppers');
  for(let frame=0;frame<250;frame++){
    step(frame/30,walk,true,frame<24?.8:1.4);
    assert.ok(m.visible);assert.ok(scene.userData.butterflyNearby(walk));
  }
  assert.ok(m.geometry.attributes.foldAngle.getX(0)>1.37);
  const rest=flowers[flowers.shelteredAt],xyz=m.instanceMatrix.array;
  assert.ok(Math.hypot(xyz[12]-rest.x,xyz[13]-rest.y-1.1,-xyz[14]-rest.z)<.01);
});

test('the copper has an upward-painted dorsal face on both wings and one shared folding edge',async()=>{
  const {dunePollinators}=await import('../../../art/coast/dune-pollinators.mjs');
  const pair=[{x:10,y:2,z:30},{x:15,y:3,z:31}]; pair.phase=.1;
  const scene=new T.Scene();
  dunePollinators(T,scene,v=>v,[pair]);
  const {geometry:g,material}=scene.getObjectByName('life:dune-coppers');
  const p=g.getAttribute('position'),uv=g.getAttribute('wingMark'),wing=g.getAttribute('wingSide');
  const a=new T.Vector3(),e=new T.Vector3(),f=new T.Vector3(),panels=new Set();
  for(let i=0;i<p.count;i+=3){
    if(!uv.getZ(i))continue;
    const side=wing.getX(i);
    panels.add(side*uv.getZ(i));
    a.fromBufferAttribute(p,i);
    e.fromBufferAttribute(p,i+1).sub(a);f.fromBufferAttribute(p,i+2).sub(a);
    assert.ok(e.cross(f).y>0,'the bright dorsal wing must face the sky');
    for(let k=i;k<i+3;k++){
      assert.equal(wing.getX(k),side);
      assert.ok(uv.getX(k)>=0 && uv.getX(k)<=1 && uv.getY(k)>=0 && uv.getY(k)<=1);
    }
  }
  assert.deepEqual([...panels].sort((a,b)=>a-b),[-2,-1,1,2]);
  assert.equal(material.side,T.DoubleSide);
});

test('on steep sand the root tips enter the mesh while the tree keeps its original crown height',()=>{
  const sc=new T.Scene(),site={x:640,z:760,h:360};
  const bay={...world,harbour:{...world.harbour,artStudy:{harborLife:true,coastLiving:true,shadeTrees:[site]}}};
  const slope={surfaceY:(x,z)=>130+1.8*(x-350)-.46*(z-750)};
  const step=addGroves(api,sc,bay,shore,slope,v=>v,[palm]);
  step({},1,{season:'summer',time:'day',weather:'sunny'},{x:500,z:750});
  const seen=new Set(),matrix=new T.Matrix4(),point=new T.Vector3();
  for(const inst of sc.children){
    const g=inst.geometry,drop=g?.getAttribute('rootSink');
    if(!drop || !inst.count)continue;
    for(let i=0;i<inst.count;i++){
      inst.getMatrixAt(i,matrix);
      const e=matrix.elements;
      assert.ok(Math.abs(e[13]-slope.surfaceY(e[12],-e[14]))<.001,'the planting anchor must stay in place');
      const sink=drop.getX(i);
      if(!sink)continue;
      for(const tip of g.userData.rootTips){
        point.copy(tip);point.y-=sink*T.MathUtils.smoothstep(-tip.y,.010,.028);point.applyMatrix4(matrix);
        assert.ok(point.y<=slope.surfaceY(point.x,-point.z)-.24);
      }
      seen.add(inst.name);
    }
  }
  assert.deepEqual([...seen].sort(),['groves:laurel','groves:palm']);
});

test('sea oat spikelets follow the same winter visibility as their supporting stems',async()=>{
  const {strandGroundcover}=await import('../../../art/coast/strand-plants.mjs');
  const spikelets=[];
  strandGroundcover((a,b,c,color,weight,cohort)=>{
    if(color==='#b8a76f' || color==='#9e925f')spikelets.push({a,b,c,cohort});
  },false);
  assert.equal(spikelets.length,32);
  assert.ok(spikelets.every(s=>s.cohort===4 && s.a[3]===s.b[3] && s.b[3]===s.c[3]));
});

test('市場の張り出した枝だけが、カメラが葉の中に入ると幹から先まで一緒に透ける',()=>{
  const scene=new T.Scene();
  const coast={...world,harbour:{...world.harbour,artStudy:{
    harborLife:true,coastLiving:true,shadeTrees:[{x:1270,z:5395,h:412},{x:1165,z:5510,h:439}]
  }}};
  const draw=addGroves(api,scene,coast,shore,{surfaceY:()=>7.8},value=>value,[]);
  const marked=scene.children.filter(m=>m.geometry?.getAttribute('shoreBough'));
  assert.equal(marked.length,2,'both near and far geometries belong to the same shoreward branch');
  for(const mesh of marked){
    const mask=mesh.geometry.attributes.shoreBough.array;
    assert.ok(mask.includes(0)&&mask.includes(1),'the bole is present and only the old overhang clears');
    assert.ok(mesh.castShadow && mesh.customDepthMaterial,'the complete model still casts its shade');
  }
  const shader={uniforms:{},vertexShader:'',fragmentShader:''};
  marked[0].material.onBeforeCompile(shader);
  const cam=new T.PerspectiveCamera(),actor={x:687.28,z:5410},opening=shader.uniforms.shoreBoughOpening;
  cam.position.set(1076.99,291.72,-5410);cam.lookAt(actor.x,60,-actor.z);cam.updateMatrixWorld();
  draw({},1,{season:'summer'},actor,cam);
  assert.equal(opening.value,1,'the close bough was previously seen across the fishing water');
  cam.position.set(630,100,-5400);cam.updateMatrixWorld();
  draw({},2,{season:'summer'},actor,cam);
  assert.equal(opening.value,0,'the same bough is solid again when seen from outside its canopy');
});
