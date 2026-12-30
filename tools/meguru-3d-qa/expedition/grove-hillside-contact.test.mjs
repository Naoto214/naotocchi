import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {addGroves} from '../../../art/coast/groves.mjs';

test('downhill sides of the actual palm and laurel root collars reach the terrain triangles', () => {
  const host = harness({deterministic: true, fullDisplay: true});
  host.sandbox.URLSearchParams = URLSearchParams;
  const flags = ['harborLife','seaScenery','coastHinterland','coastOuterPort','coastLiving',
    'coastGondola','coastCity','coastShipyard','coastRainshadow','coastValley'];
  host.sandbox.location.search = '?coastArt=B&' + flags.map(flag => flag + '=1').join('&');
  const game = host.api.meguruMod;
  const {world} = game.createSimulation({world3d: true, regionId: 'sea', registry: game.buildRegistry()});
  const objects = game.worldObjects3d(world).objects;
  const ground = terrainGrid(world, game, objects);
  const scene = new THREE.Scene();
  const graphics = {...THREE, TextureLoader: class {load() {return new THREE.Texture();}}};
  const draw = addGroves(graphics, scene, world, game, ground, value => value, objects);
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();

  // Distinct steep sites found in the tree-by-tree audit, including the collar
  // that still floated after the first root-tip correction.
  for (const [species,x,z] of [['palm',1482.32,3981.66],['laurel',69.457,3147.284],['laurel',68.264,2846.976]]) {
    draw({}, 0, {season:'spring', time:'day', weather:'sunny'}, {x,z});
    let highest = -Infinity;
    for (const mesh of scene.children.filter(node => node.name === 'groves:' + species)) {
      const {position,rootSink} = mesh.geometry.attributes;
      for (let instance = 0; instance < mesh.count; instance++) {
        mesh.getMatrixAt(instance, matrix);
        if (Math.hypot(matrix.elements[12] - x, -matrix.elements[14] - z) > .02) continue;
        const sink = rootSink.getX(instance);
        for (let index = 0; index < position.count; index++) {
          point.fromBufferAttribute(position,index);
          const isTip = species === 'palm' ? point.y < -.065 : point.y < -.023 && Math.hypot(point.x,point.z) > .09;
          if (!isTip) continue;
          point.y -= sink * THREE.MathUtils.smoothstep(-point.y,.010,.028);
          point.applyMatrix4(matrix);
          highest = Math.max(highest, point.y - ground.surfaceY(point.x,-point.z));
        }
      }
    }
    assert.ok(Number.isFinite(highest), 'surveyed root must still be in the high-detail cohort at ' + [x,z]);
    assert.ok(highest <= -.24, 'an outer root broke through the downhill side at ' + [x,z] + ' by ' + highest);
  }
});
