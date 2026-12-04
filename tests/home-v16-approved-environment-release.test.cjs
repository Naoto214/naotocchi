// PR #611, 91da064a7bec6cfadae27dd1f2dfcd3c64669d0e. The inventory digest
// covers every published source, including images, music and minigames.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { restoreApprovedEnvironment, restoreStartupRelease } = require('./helpers/approved-notation-v6.cjs');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestPath = 'tools/pages/allowlist.json';
const pinsPath = 'tests/helpers/home-approved-environment-pins.json';
const reviewedDelta = '0b2ba59e875e17a46026975a50587e081e1f71574ab0360e597f255632286994';
const baselineManifest = '8b4d198023779be3273fa64d46cd0dcf460a585541ddd4e7b7310bb5645f0069';
const baselineInventory = '17cf113fb46211e66dbf767c5ae33326f1ca83469e0bc1c084dca1ea6c1bb115';

test('approved environment edits and additions reconstruct the complete #611 deployment', () => {
  const delta = readFileSync(pinsPath);
  assert.equal(sha256(delta), reviewedDelta);
  const pins = JSON.parse(delta);
  const currentBytes = restoreApprovedEnvironment(manifestPath, readFileSync(manifestPath));
  const originalBytes = restoreStartupRelease(manifestPath, currentBytes);
  assert.equal(sha256(originalBytes), baselineManifest);
  const original = JSON.parse(originalBytes);
  const current = JSON.parse(currentBytes);
  const inventory = createHash('sha256');
  for (const file of original.files) {
    const bytes = restoreStartupRelease(file, readFileSync(file));
    inventory.update(file + '\0' + sha256(bytes) + '\n');
  }
  assert.equal(inventory.digest('hex'), baselineInventory);

  // Restore exactly the reviewed source entries and preserve every other
  // package setting, reference contract and file in its original order.
  const additions = [];
  const priorPins = {...current.reviewed_runtime_sources};
  for (const [file, pin] of Object.entries(pins)) {
    const bytes = restoreApprovedEnvironment(file, readFileSync(file));
    const prior = restoreStartupRelease(file, bytes);
    if (file !== manifestPath) {
      assert.equal(current.files.filter(entry => entry === file).length, 1, file);
      assert.equal(sha256(bytes), current.reviewed_runtime_sources[file], file);
    }
    if (pin.before === null) {
      assert.equal(prior, null, file);
      assert.equal(original.files.includes(file), false, file);
      additions.push(file);
      delete priorPins[file];
    } else {
      const originalDigest = file === manifestPath ? baselineManifest : original.reviewed_runtime_sources[file];
      assert.equal(sha256(prior), originalDigest, file);
      assert.notEqual(sha256(bytes), originalDigest, file);
      if (file !== manifestPath) priorPins[file] = originalDigest;
    }

    const edited = Buffer.from(bytes);
    edited[Math.floor(edited.length / 2)] ^= 1;
    for (const mutation of [edited, bytes.subarray(0, -1)]) {
      assert.notDeepEqual(restoreStartupRelease(file, mutation), prior, file);
    }
    const appended = Buffer.concat([bytes, Buffer.from([0xff])]);
    if (pin.before === null) {
      assert.throws(() => restoreStartupRelease(file, appended), /exact addition/, file);
    } else {
      assert.notDeepEqual(restoreStartupRelease(file, appended), prior, file);
    }
  }
  assert.deepEqual({...current, files: current.files.filter(file => !additions.includes(file)),
    reviewed_runtime_sources: priorPins}, original);
});
