// Compare the actual packaged files with the reviewed #613 checkout.
// Only the exact egg-display and sound changes can reconstruct old bytes.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync, readdirSync} = require('node:fs');
const path = require('node:path');
const {restorePerformanceRelease} = require('../tests/helpers/approved-notation-v6.cjs');

const [approved, artifact] = process.argv.slice(2);
const manifest = 'tools/pages/allowlist.json';
const current = readFileSync(manifest);
const original = readFileSync(path.join(approved, manifest));
assert.ok(restorePerformanceRelease(manifest, current).equals(original), 'approved release manifest');
const originalFiles = new Set(JSON.parse(original).files);
const {files: currentFiles, reviewed_runtime_sources: runtimeHashes} = JSON.parse(current);
const shipped = readdirSync(artifact, {recursive: true, withFileTypes: true})
  .filter(entry => !entry.isDirectory())
  .map(entry => path.relative(artifact, path.join(entry.parentPath, entry.name)));
assert.deepEqual(shipped.sort(), [...currentFiles, '.nojekyll'].sort(), 'complete package inventory');
assert.equal(readFileSync(path.join(artifact, '.nojekyll')).length, 0);

const extra = createHash('sha256');
for (const file of [...currentFiles].sort()) {
  const bytes = readFileSync(path.join(artifact, file));
  if (runtimeHashes[file]) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), runtimeHashes[file], file);
  }
  if (originalFiles.delete(file)) {
    const prior = readFileSync(path.join(approved, file));
    assert.ok(restorePerformanceRelease(file, bytes).equals(prior), file);
  } else {
    const reviewed = restorePerformanceRelease(file, bytes);
    const digest = createHash('sha256').update(reviewed).digest('hex');
    extra.update(file + '\0' + digest + '\n');
  }
}
assert.equal(originalFiles.size, 0, 'all #613 files are still present');
// Covers the module and all 26 MP3s, including their exact paths.
assert.equal(extra.digest('hex'), '35d8e64ec9c33946b5b476431a48b88f2b6aa64570d03bf5b8369d946e718d32');
console.log('Verified all ' + shipped.length + ' packaged files against the approved releases.');
