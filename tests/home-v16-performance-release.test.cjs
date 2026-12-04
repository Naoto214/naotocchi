// #612, 14e9b13af56c6cb6df32ebdeffb55e1df0d3d3b3, includes the approved
// seasonal paintings and motion. Its manifest and every shipped source are pinned.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {restoreApprovedEnvironment} = require('./helpers/approved-notation-v6.cjs');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestPath = 'tools/pages/allowlist.json';
const pinsPath = 'tests/helpers/home-performance-pins.json';
const reviewedDelta = '7c4355aad8a07c84b72bbc82a7766053a61889e567ee2ecd1a7b76db0e1ee948';
const approvedManifest = '3478e1b5de1da12e7bdbff0d12256bb09ec2af0660d48b960f86aa6d6d8fc797';
const approvedInventory = 'd1ba86093b066fb21bae0ebe9efd9e5f5b68687010a0e7e18a71fa35965717c8';

test('performance edits reconstruct the complete #612 deployment', () => {
  const delta = readFileSync(pinsPath);
  assert.equal(sha256(delta), reviewedDelta);
  const paths = Object.keys(JSON.parse(delta));
  assert.ok(paths.includes(manifestPath));
  const manifestBytes = readFileSync(manifestPath);
  const original = restoreApprovedEnvironment(manifestPath, manifestBytes);
  assert.equal(sha256(original), approvedManifest);
  const baseline = JSON.parse(original);
  const current = JSON.parse(manifestBytes);
  const priorSources = {...current.reviewed_runtime_sources};

  for (const file of paths) {
    const bytes = readFileSync(file);
    const priorDigest = file === manifestPath ? approvedManifest : baseline.reviewed_runtime_sources[file];
    assert.equal(sha256(restoreApprovedEnvironment(file, bytes)), priorDigest, file);
    assert.notEqual(sha256(bytes), priorDigest, file);
    if (file !== manifestPath) {
      assert.equal(current.files.filter(path => path === file).length, 1, file);
      assert.equal(sha256(bytes), current.reviewed_runtime_sources[file], file);
      priorSources[file] = priorDigest;
    }
    const edited = Buffer.from(bytes);
    edited[Math.floor(edited.length / 2)] ^= 1;
    for (const mutation of [edited, bytes.subarray(0, -1), Buffer.concat([bytes, Buffer.from([0xff])])]) {
      assert.notEqual(sha256(restoreApprovedEnvironment(file, mutation)), priorDigest, file);
    }
  }
  assert.deepEqual({...current, reviewed_runtime_sources: priorSources}, baseline);

  const inventory = createHash('sha256');
  for (const file of baseline.files) {
    const bytes = restoreApprovedEnvironment(file, readFileSync(file));
    inventory.update(file + '\0' + sha256(bytes) + '\n');
  }
  assert.equal(inventory.digest('hex'), approvedInventory);
});
