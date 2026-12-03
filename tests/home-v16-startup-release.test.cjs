// The release delta starts at the exact Pages manifest deployed by PR #609.
// Each prior digest comes from that manifest, including runtime paths that did
// not change in #609 itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const registryPath = 'tests/helpers/home-startup-grounding-pins.json';
const manifestPath = 'tools/pages/allowlist.json';
const reviewedDelta = '8eefae0690fa7b9b91bda397505f0461f90128bca3d08ab5937d7f42d1ba4de7';
const deployedManifest = '8456b51418cf64bbd432e9d1a72eaac9aa670aebfd427e3e9721055217da6629';

test('startup changes restore every reviewed #609 source and its full deployment manifest', () => {
  const delta = readFileSync(registryPath);
  assert.equal(sha256(delta), reviewedDelta);
  const files = Object.keys(JSON.parse(delta));
  assert.ok(files.includes(manifestPath));
  const {restoreStartupRelease, restoreForestRelease} = require('./helpers/approved-notation-v6.cjs');

  const current = restoreStartupRelease(manifestPath, readFileSync(manifestPath));
  const manifest = JSON.parse(current);
  const prior = restoreForestRelease(manifestPath, current);
  assert.equal(sha256(prior), deployedManifest);
  const deployed = JSON.parse(prior);
  const priorPins = {...manifest.reviewed_runtime_sources};
  for (const file of files) {
    const bytes = restoreStartupRelease(file, readFileSync(file));
    const expected = file === manifestPath ? deployedManifest : deployed.reviewed_runtime_sources[file];
    if (file !== manifestPath) {
      assert.equal(manifest.files.filter(path => path === file).length, 1, file);
      assert.equal(sha256(bytes), manifest.reviewed_runtime_sources[file], file);
      priorPins[file] = expected;
    }
    assert.notEqual(sha256(bytes), expected, file + ' contains its reviewed change');
    assert.equal(sha256(restoreForestRelease(file, bytes)), expected, file);
    const edited = Buffer.from(bytes);
    edited[Math.floor(edited.length / 2)] ^= 1;
    for (const modified of [edited, bytes.subarray(0, -1), Buffer.concat([bytes, Buffer.from([0xff])])]) {
      assert.notEqual(sha256(restoreForestRelease(file, modified)), expected, file);
    }
  }
  assert.deepEqual({...manifest, reviewed_runtime_sources: priorPins}, deployed);
});
