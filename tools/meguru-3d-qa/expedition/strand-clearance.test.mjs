import assert from 'node:assert/strict';
import test from 'node:test';
import harness from '../../../tests/helpers/runtime-harness.cjs';

const h=harness.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastShipyard=1&coastValley=1&coastRainshadow=1&coastFishing=shoal&coastGondola=1&coastOuterPort=1';
const M=h.api.meguruMod;
const world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const objects=M.worldObjects3d(world).objects;
const radius=M.RULES.bodyRadius;

test('all mainland shade canopies have one narrow post and space to pass under the cloth',()=>{
  const shades=objects.filter(o=>o.type==='parasol');
  const posts=world.obstacles.filter(o=>o.kind==='parasol-post');
  assert.ok(shades.length>0);
  assert.equal(posts.length,shades.length);
  for(const tree of shades){
    const post=posts.find(o=>o.x===tree.x && o.z===tree.z);
    assert.ok(post);
    assert.ok(M.colliderPenetration(post,tree.x,tree.z,radius)>0);
    assert.equal(M.colliderPenetration(post,tree.x+38,tree.z,radius),0);
    assert.ok(M.collidersAt(world,tree.x,tree.z).includes(post));
  }
});
test('rooted coastal trunks stay out of visible boulders and agree with their physical anchors',()=>{
  const blocks=objects.filter(o=>['searock','bigrock'].includes(o.kind));
  const roots=objects.filter(o=>o.type==='palm' && o.collision && !world.props[o.pi]?.hinterlandProp && o.x>=M.shoreX(world,o.z));
  assert.ok(blocks.length && roots.length);
  for(const root of roots){
    const body=world.obstacles.find(obstacle=>obstacle.pi===root.pi);
    assert.deepEqual([root.x,root.z],[body.x,body.z]);
    for(const rock of blocks){
      const toe=rock.parts.find(part=>part.shape==='mound')?.r;
      if(!toe)continue;
      assert.ok(Math.hypot(root.x-rock.x,root.z-rock.z)>=toe+15,'root growing through rock '+root.pi+'/'+rock.pi);
    }
  }
});
test('the strand reaches the visible shore while dry land beyond the pier remains continuous',()=>{
  for(const z of [1700,4050,5450,5510,7050]){
    const bank=M.shoreX(world,z);
    const pose=M.clampToWorld({x:bank-300,z},world);
    assert.equal(pose.x,bank);
  }
  const f=world.harbour.facilities.find(f=>f.spot==='portHome');
  const x=f.doorX-f.opening/2+38,z=f.z-f.depth/2, p={x,z:z-64};
  for(let step=0;step<130;step++)M.moveWithCollision(p,x,p.z+1,world,radius,false);
  assert.ok(p.z>z+60 && Math.abs(p.x-x)<.01);
  assert.ok(M.collidesAt(world,f.x+f.width/2,f.z,radius));
});
