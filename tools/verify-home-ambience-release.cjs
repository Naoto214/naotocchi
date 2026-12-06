// Every shipped byte must match the deployed #616 main checkout or an exact
// entry in the owner's soundscape review. Include the Pages manifest itself.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync, readdirSync} = require('node:fs');
const path = require('node:path');
const pins = require('../tests/helpers/home-ambience-release.json');

const [approved, artifact] = process.argv.slice(2);
assert.ok(approved && artifact, 'usage: node tools/verify-home-ambience-release.cjs MAIN_CHECKOUT PAGES_ARTIFACT');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = 'tools/pages/allowlist.json';
const oldManifest = readFileSync(path.join(approved, manifest));
assert.equal(sha256(oldManifest), 'f3bf2ff2fc5cfc9e5e660adc03f7cba6b6758c78be8b477072e6309a458bbab7', '#616 manifest');
const current = readFileSync(manifest);
assert.equal(sha256(current), pins.manifest, 'soundscape release manifest');

const existing = new Set(JSON.parse(oldManifest).files);
const expected = new Set([...existing, ...Object.keys(pins.files)]);
const {files, reviewed_runtime_sources: sources} = JSON.parse(current);
assert.deepEqual([...files].sort(), [...expected].sort(), 'manifest must retain all main files and add only reviewed paths');
expected.add('.nojekyll');
const shipped = readdirSync(artifact, {recursive: true, withFileTypes: true})
  .filter(entry => !entry.isDirectory())
  .map(entry => {
    assert.ok(entry.isFile(), 'non-regular package entry: ' + entry.name);
    return path.relative(artifact, path.join(entry.parentPath, entry.name));
  });
assert.deepEqual(shipped.sort(), [...expected].sort(), 'actual package inventory');
assert.equal(readFileSync(path.join(artifact, '.nojekyll')).length, 0);

for (const file of files) {
  const bytes = readFileSync(path.join(artifact, file));
  const prior = existing.has(file) ? readFileSync(path.join(approved, file)) : null;
  if (Object.hasOwn(pins.files, file)) {
    assert.equal(sha256(bytes), pins.files[file], 'reviewed soundscape change: ' + file);
    if (prior) assert.ok(!bytes.equals(prior), 'unnecessary exception for an unchanged file: ' + file);
  } else {
    assert.ok(bytes.equals(prior), '#616 byte comparison: ' + file);
  }
  if (Object.hasOwn(sources, file)) assert.equal(sha256(bytes), sources[file], 'runtime source: ' + file);
}
console.log('Verified ' + shipped.length + ' packaged files against #616 and ' +
  Object.keys(pins.files).length + ' individually pinned soundscape files.');
