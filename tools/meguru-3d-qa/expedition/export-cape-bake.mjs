// Export the same opaque triangles and shore coordinates that WebGL submits.
// Blender consumes these little-endian float triples, not a duplicate landform.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as Three from '../../../vendor/three-0.170.0/three.module.min.js';
import { harness } from '../../../tests/helpers/runtime-harness.cjs';
import { addHeadland } from '../../../art/coast/headland.mjs';
const h=harness({deterministic:true,fullDisplay:true});
h.sandbox.URLSearchParams=URLSearchParams;
h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1&coastShipyard=1&coastValley=1&coastRainshadow=1&coastFishing=shoal&coastGondola=1&coastHeadland=retained&coastOuterPort=1&coastLiving=1';
const M=h.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
const T={...Three,TextureLoader:class{load(){return new Three.Texture();}}};
const scene=new T.Scene();addHeadland(T,scene,world,M,{},x=>x,null);
const pos=scene.getObjectByName('far-beach:arch-and-stacks').geometry.attributes.position.array;
writeFileSync(join(process.argv[2],'cape.f32'),Buffer.from(pos.buffer,pos.byteOffset,pos.byteLength));
let signature=2166136261;
for(const b of new Uint32Array(pos.buffer,pos.byteOffset,pos.length))signature=Math.imul(signature^b,16777619);
console.log('Exported',pos.length/9,'opaque rock triangles. Probe signature', (signature>>>0).toString(16));
