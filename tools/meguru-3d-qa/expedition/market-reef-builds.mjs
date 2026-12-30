// Compare GPU input streams allocated by the foreshore builder before scene
// culling. Runtime textures, other scene objects and the driver are excluded.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import runtime from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {addForeshore} from '../../../art/coast/foreshore.mjs';

const ref='c4af19ad4f1346df887d2efbe7ba988317125451';
const root=new URL('../../../',import.meta.url);
const {stdout}=await promisify(execFile)('git',['show',ref+':art/coast/foreshore.mjs'],{cwd:fileURLToPath(root),encoding:'utf8'});
const old=stdout.replace('../../world-atmosphere.mjs',new URL('world-atmosphere.mjs',root).href);
const baseline=(await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'))).addForeshore;
const h=runtime.harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
const M=h.api.meguruMod,{world}=M.createSimulation({world3d:true,regionId:'sea'});
const terr=terrainGrid(world,M,M.worldObjects3d(world).objects);
function measure(builder){
  const scene=new T.Scene(),resources=[],info={meshes:{},totalBytes:0,draws:0};
  const step=builder(T,scene,world,M,terr,v=>{resources.push(v);return v});
  step({x:.8,z:.6,wind:1},16.8,{season:'summer'},{x:900,z:5290});
  for(const m of scene.children){
    const geometry=m.geometry;
    const attrs=Object.values(geometry.attributes);
    const bytes=attrs.reduce((total,a)=>total+a.array.byteLength,0)+(geometry.index?.array.byteLength||0)+(m.instanceMatrix?.array.byteLength||0);
    info.meshes[m.name]={vertices:geometry.attributes.position.count,instances:m.isInstancedMesh?m.count:null,bytes};
    info.totalBytes+=bytes;
    info.draws+=Number(m.visible && (!m.isInstancedMesh || m.count>0));
  }
  resources.forEach(r=>r.dispose());
  return info;
}
console.log(JSON.stringify({baseline:ref,method:'foreshore geometry attributes, indices and allocated instance matrices before culling',
  v37:measure(baseline),v38:measure(addForeshore)},null,2));
