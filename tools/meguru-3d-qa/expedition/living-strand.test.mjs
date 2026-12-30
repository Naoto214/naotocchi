import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {addHeadland} from '../../../art/coast/headland.mjs';
import {addStrandLighthouse,addStrandDeposits} from '../../../art/coast/strand-masonry.mjs';

const h=harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1&coastGondola=1&coastCity=1&coastShipyard=1&coastRainshadow=1&coastValley=1';
const M=h.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const art=world.harbour.artStudy,objects=M.worldObjects3d(world).objects;
const tower=objects.find(o=>o.type==='lm_lighthouse');
const visibleProps=objects.filter(o=>o.pi!=null && !world.props[o.pi]?.hinterlandProp);
const T={...THREE,TextureLoader:class{load(){return new THREE.Texture();}}};

test('legacy plank decks stay off dry dunes while both surveyed working piers remain',()=>{
  const legacy=world.props.map((p,i)=>({p,i})).filter(({p})=>p.struct==='pier' && p.x-M.shoreX(world,p.z)>p.size);
  assert.ok(legacy.length>=3);
  assert.ok(legacy.every(({i})=>!objects.some(o=>o.pi===i) && !world.obstacles.some(o=>o.pi===i)));
  assert.equal(world.harbour.piers.length,2);
  for(const pier of world.harbour.piers)assert.equal(M.harbourDeckY(pier,pier.end+10,pier.z),pier.height);
});

test('mainland roots stand on real land, clear of the lighthouse stone and stranded logs',()=>{
  const roots=visibleProps.filter(o=>o.type==='palm');
  assert.ok(roots.length>40);
  for(const root of roots){
    assert.ok(root.x>=M.shoreX(world,root.z),'palm '+root.pi+' in water');
    assert.ok(Math.hypot(root.x-tower.x,root.z-tower.z)>tower.collision.hw+10,
      'palm '+root.pi+' inside masonry');
  }
  const rocks=visibleProps.filter(o=>o.kind==='bigrock'||o.kind==='searock');
  for(const log of visibleProps.filter(o=>o.type==='log')){
    const radius=log.parts[0].len*.5;
    for(const rock of rocks)assert.ok(Math.hypot(rock.x-log.x,rock.z-log.z)>radius+rock.parts[0].r,
      'driftwood '+log.pi+' intersecting boulder '+rock.pi);
  }
});

test('all sunshades have a matching socket and each seat has its own walkable surroundings',()=>{
  const shades=visibleProps.filter(o=>o.type==='parasol');
  assert.equal(art.parasolSites.length,shades.length);
  assert.ok(art.parasolSites.some(s=>s.permanent) && art.parasolSites.some(s=>!s.permanent));
  assert.ok(art.parasolSites.some(s=>s.rest?.chair) && art.parasolSites.some(s=>s.rest && !s.rest.chair));
  for(const site of art.parasolSites){
    const post=world.obstacles.find(o=>o.kind==='parasol-post' && o.x===site.x && o.z===site.z);
    assert.equal(post.hw,site.permanent?16:7);
    if(!site.rest)continue;
    const {x,z,chair}=site.rest;
    const seat=world.obstacles.find(o=>o.kind==='beach-chair' && o.x===x && o.z===z);
    assert.equal(!!seat,chair);
    assert.ok(Math.hypot(x-site.x,z-site.z)>50);
    if(chair)assert.ok(M.collidesAt(world,x,z,M.RULES.bodyRadius));
  }
});

test('the old ridge beside the parasol clearing is part of the continuous walkable terrain',()=>{
  const terrain=terrainGrid(world,M,objects),x=1314,z=1000;
  const landforms=world.props.map((p,pi)=>p.coastLandform?pi:-1).filter(pi=>pi>=0);
  assert.ok(landforms.length>8);
  assert.ok(!world.obstacles.some(o=>landforms.includes(o.pi)));
  assert.ok(art.duneHeight(x,z)>25);
  const player={x:x-94,z};
  for(let i=0;i<190;i++){
    M.moveWithCollision(player,player.x+1,player.z,world,M.RULES.bodyRadius,false);
    assert.equal(terrain.walkY(player.x,player.z),terrain.surfaceY(player.x,player.z));
  }
  assert.ok(player.x>x+80);
});

test('lighthouse and reef remain real all-sided geometry at normal ground scale',()=>{
  const court=art.beaconCourt,scene=new THREE.Scene();
  addStrandLighthouse(T,scene,x=>x,tower,8,court);
  const beacon=scene.userData.strandBeacon;
  beacon.updateMatrixWorld(true);
  assert.ok(beacon.castShadow && beacon.receiveShadow);
  // At chest and shoulder height every wall has a physical counterpart.
  // The entrance ray can travel through the room but not its opposite wall.
  for(let j=0;j<32;j++){
    const a=court.bearing+(j+.5)*Math.PI/16,dx=Math.cos(a),dz=-Math.sin(a);
    const aim=new THREE.Vector3(-dx,0,dz),from=new THREE.Vector3(court.x+dx*250,129,-court.z-dz*250);
    const hit=new THREE.Raycaster(from,aim).intersectObject(beacon,false)[0];
    assert.ok(hit);
    if(j===0 || j===31)assert.ok(hit.distance>255,JSON.stringify({j,d:hit.distance}));
    if(j>=3 && j<29){
      assert.ok(hit.distance<109);
      assert.ok(M.collidesAt(world,court.x+dx*(court.radius-6),court.z+dz*(court.radius-6),3));
    }
  }
  const planted=objects.filter(o=>o.dressing).flatMap(o=>o.parts.map(p=>[o.x+(p.dx||0),o.z+(p.dz||0)]));
  assert.ok(planted.every(([x,z])=>Math.hypot(x-court.x,z-court.z)>court.radius));
  const dx=Math.cos(court.bearing),dz=-Math.sin(court.bearing);
  const traveller={x:court.x+dx*225,z:court.z+dz*225};
  for(let i=0;i<208;i++)M.moveWithCollision(traveller,traveller.x-dx,traveller.z-dz,world);
  assert.ok(Math.hypot(traveller.x-court.x,traveller.z-court.z)<23);
  assert.ok(!M.collidesAt(world,traveller.x,traveller.z));
  assert.equal(world.hinterland.observations.filter(o=>o.spot==='cape-bell').length,1);
  for(let i=0;i<215;i++)M.moveWithCollision(traveller,traveller.x+dx,traveller.z+dz,world);
  assert.ok(Math.hypot(traveller.x-court.x,traveller.z-court.z)>220);
  const deposited=new THREE.Scene(),cached={};
  addHeadland(T,deposited,world,M,{},x=>x,cached);
  const rock=deposited.getObjectByName('far-beach:arch-and-stacks');
  for(const v of rock.geometry.attributes.position.array)assert.ok(Number.isFinite(v));
  assert.ok(deposited.userData.caveSections.some(b=>b.max.x-b.min.x>325));
  const without={...world,harbour:{...world.harbour,artStudy:{...art,coastLiving:false}}};
  const baseline=new THREE.Scene(),key=cached.key;
  addHeadland(T,baseline,without,M,{},x=>x,cached);
  assert.notEqual(cached.key,key);
  // Survey transects through both abutments, the crown, and the open water
  // beneath it. These intersect the submitted triangles from front to back.
  const old=baseline.getObjectByName('far-beach:arch-and-stacks');
  function thickness(mesh,x,y,z){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,y,-z+900),new THREE.Vector3(0,0,-1),0,1800);
    const hits=ray.intersectObject(mesh,false);
    return hits.length?hits.at(-1).distance-hits[0].distance:0;
  }
  for(const [x,y,z] of [[-43,155,4275],[-484,145,4308],[-237,295,4308]]){
    const oldWidth=thickness(old,x,y,z),newWidth=thickness(rock,x,y,z);
    assert.ok(oldWidth>130 && newWidth>oldWidth*1.45,'width at '+[x,y,z]+': '+oldWidth+' -> '+newWidth);
  }
  assert.equal(thickness(old,-237,110,4308),0);
  assert.equal(thickness(rock,-237,110,4308),0);
});

test('the beach label follows a real parasol and yields to both working piers',()=>{
  const shade=art.parasolSites.find(site=>site.x===1050 && site.z===1180);
  assert.ok(shade);
  assert.equal(M.coastalParasolLabel(world,1072.48,1235),'パラソルの下');
  const canopy=M.ACTOR_SIZE*1.83*.66;
  assert.equal(M.coastalParasolLabel(world,shade.x+canopy+9,shade.z),'パラソルのそば');
  assert.equal(M.coastalParasolLabel(world,shade.x+canopy+M.RULES.bodyRadius+1,shade.z),'');
  for(const pier of world.harbour.piers){
    const site={x:pier.end+52,z:pier.z};
    const h={...world.harbour,artStudy:{...art,parasolSites:[site]}};
    assert.equal(M.coastalParasolLabel({harbour:h},site.x,site.z),'');
  }
  const previous={harbour:{...world.harbour,artStudy:{...art,coastLiving:false}}};
  assert.equal(M.coastalParasolLabel(previous,shade.x,shade.z),'');
  assert.equal(M.coastalParasolLabel({},shade.x,shade.z),'');
});


test('the coast has a continuous tidal margin and low beach stones where dry coral stamps stood',()=>{
  const terrain=terrainGrid(world,M,objects);
  const old=['tidepool','cove','bayhead','oysters','rockpool'];
  assert.ok(terrain.ponds.every(p=>!old.includes(p.id)));
  assert.ok(!objects.some(o=>o.type==='rockpool' && o.x>M.shoreX(world,o.z)+25));
  const exposed=art.strandDeposits.find(site=>site.x===-270 && site.z===1080);
  assert.ok(exposed && !exposed.drowned);
  assert.ok(!world.obstacles.some(o=>o.x===exposed.x && o.z===exposed.z && o.kind==='coralfan'));
  const scene=new THREE.Scene();
  addStrandDeposits(T,scene,[exposed],()=>0,x=>x);
  const shale=scene.getObjectByName('coast:intertidal-shingle');
  assert.ok(shale);
  shale.geometry.computeBoundingBox();
  assert.ok(shale.geometry.boundingBox.max.y<12);
  assert.ok(shale.geometry.boundingBox.min.y<0);
});

test('bookcases, selling hatches and the sorting bench have walkable clearances',()=>{
  const home=world.harbour.facilities.find(f=>f.spot==='portHome'),books=home.fixtures[1];
  const player={x:books.x,z:books.z-books.depth/2-96};
  for(let i=0;i<125;i++)M.moveWithCollision(player,player.x,player.z+1,world);
  const readingSpace=books.z-books.depth/2-player.z;
  assert.ok(readingSpace>=47.5 && readingSpace<=52);
  const hall=world.harbour.facilities.find(f=>f.use==='fish'),rear=hall.walls[2];
  const window=world.obstacles.find(o=>o.kind==='serving-window');
  assert.equal(window.z+window.hw,rear.z+26);
  assert.ok(!M.collidesAt(world,rear.x,rear.z+26+M.RULES.bodyRadius+2));
  const stall=art.marketStall,cs=Math.cos(stall.yaw),sn=Math.sin(stall.yaw);
  const x=stall.x-88*cs-54*sn,z=stall.z-88*sn+54*cs;
  assert.ok(M.collidesAt(world,x,z,1));
});
