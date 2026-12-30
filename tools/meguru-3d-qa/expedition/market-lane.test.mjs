import test from 'node:test';
import assert from 'node:assert/strict';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';
import { terrainGrid } from '../../../meguru-3d.mjs';
import { capeBermColonies } from '../../../art/coast/village.mjs';

test('the cape bank plants follow the sampled sand and clear the full widths of the walking routes',()=>{
  const h=harnessModule.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod,run=M.createSimulation({world3d:true,regionId:'sea'});
  const {world}=run,f=world.harbour.facilities.find(home=>home.spot==='capeHome');
  const ground=terrainGrid(world,M,M.worldObjects3d(world).objects);
  const plants=capeBermColonies(world,f,ground);
  assert.ok(plants.length>=20);
  const trails=[...world.segments,...world.harbour.artStudy.quayRoad];
  for(const {x,y,z} of plants){
    assert.equal(y,ground.surfaceY(x,z));
    for(const {a,b,half=55} of trails){
      const dx=b.x-a.x,dz=b.z-a.z;
      const ratio=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      assert.ok(Math.hypot(x-a.x-ratio*dx,z-a.z-ratio*dz)>=half+29);
    }
  }
  const groundAtLip=ground.surfaceY(f.x-f.width/2-74,f.z);
  assert.ok(149-groundAtLip>M.ACTOR_SIZE+26,'the hood clears the ordinary player at its outer edge');
  const door=f.doorX,front=f.z-f.depth/2;
  run.setPlayer(900,5290);
  for(const [x,z] of [[900,5475],[1040,5550],[1110,5695],[1172,5790],[1140,5655],[1200,5550],[door,front-67],[door,front+58],[door,front-67]]){
    for(let i=0;i<650;i++){
      const dx=x-run.player.x,dz=z-run.player.z;
      if(Math.hypot(dx,dz)<11)break;
      if(i%14===0)run.step(.02,{x:0,y:0},true);
      run.camera.yaw=Math.atan2(dx,dz);
      assert.ok(!run.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
    }
    assert.ok(Math.hypot(x-run.player.x,z-run.player.z)<11);
  }
});
