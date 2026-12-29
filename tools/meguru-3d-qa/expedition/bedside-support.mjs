// Check the vertices that can actually be drawn. A hidden alternate face
// or accent must not be the mesh lifting the whole sleeping body off the bed.
import assert from 'node:assert/strict';
import {readdirSync, writeFileSync} from 'node:fs';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import bounds from '../../../cast-bounds.js';
import {animate, setEmotion} from '../../../character-3d/animate.mjs';
import {getTemplate, instantiate, fitScale, SPEC} from '../../../character-3d/runtime.mjs';
import {settleOnBed} from '../../../art/coast/bed-rest.mjs';

const output = process.argv[2];
assert.ok(output, 'Supply an output JSON path');
const species = readdirSync(new URL('../../../assets/characters/expressions/', import.meta.url));
const fixture = {width:65, depth:152, x:0, z:0};
const point = new T.Vector3();
const rows = [];
for (const id of species) {
  for (let stage=1; stage<=8; stage++) {
    const tpl = getTemplate(id, stage, 'C');
    assert.equal(tpl.status, 'ok', id+' '+stage);
    const rig = instantiate(tpl, 3);
    rig.holder.scale.setScalar(fitScale(tpl, bounds[SPEC.referenceAsset(id, stage)]?.box, 110));
    rig.accent = {visible:false};
    setEmotion(rig, 'sleeping');
    animate(rig, {moving:false, speed:0, dt:.016, animLv:2});
    settleOnBed(T, rig, {kind:'bed', fixture, began:0}, {x:-70, z:0}, 1200, false);
    rig.holder.updateMatrixWorld(true);
    let lowest = Infinity;
    let supportMesh = '';
    rig.root.traverseVisible(part=>{
      if (!part.isMesh) return;
      const vertices = part.geometry.getAttribute('position');
      for (let j=0; j<vertices.count; j++) {
        point.fromBufferAttribute(vertices, j).applyMatrix4(part.matrixWorld);
        if (point.y<lowest) {
          lowest=point.y;
          supportMesh=part.name;
        }
      }
    });
    rows.push({id, stage, supportMesh, gap:Math.round((lowest-49.5)*1000)/1000});
  }
}
writeFileSync(output, JSON.stringify(rows)+'\n');
assert.equal(rows.length, 248);
assert.ok(rows.every(r=>Math.abs(r.gap)<.025), 'See output for any gap above the mattress');
