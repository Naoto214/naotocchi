const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const hash = value => createHash('sha256').update(value).digest('hex');
const {restorePerformanceRelease, restoreApprovedEnvironment, restoreStartupRelease} = require('../../helpers/approved-notation-v6.cjs');
const startupManifest = () => {
  const file = 'tools/pages/allowlist.json';
  return JSON.parse(restoreStartupRelease(file, readFileSync(file)));
};
const liveManifest = JSON.parse(readFileSync('tools/pages/allowlist.json'));
function verifyEnvironmentSource(file, expected) {
  const shipped = readFileSync(file);
  assert.equal(liveManifest.files.filter(path => path === file).length, 1, file);
  assert.equal(hash(shipped), liveManifest.reviewed_runtime_sources[file], file);
  assert.equal(hash(restorePerformanceRelease(file, shipped)), expected, file);
}
const registryPath = 'tests/helpers/approved-home-environment.json';
const environmentFiles = JSON.parse(readFileSync(registryPath));
const v14RegistryPath = 'tests/helpers/home-environment-v14.json';
const v14Files = JSON.parse(readFileSync(v14RegistryPath));
const v15RegistryPath = 'tests/helpers/home-environment-v15.json';
const v15Files = JSON.parse(readFileSync(v15RegistryPath));
const v16RegistryPath = 'tests/helpers/home-environment-v16.json';
const v16Files = JSON.parse(readFileSync(v16RegistryPath));
const v15Inventory = files => files.filter(file => !Object.hasOwn(v16Files, file));
const v14Inventory = files => v15Inventory(files).filter(file => !Object.hasOwn(v15Files, file));
const v13Inventory = files => v14Inventory(files).filter(file => !Object.hasOwn(v14Files, file));

test('v16 sources match their reviewed bytes and extend the complete v15 inventory', () => {
  const manifest = startupManifest();
  assert.equal(hash(readFileSync(v16RegistryPath)), '6dbd42b770554b245e8a4228f1a67980a42cda79befea474c28ed9bf354ba5b7');
  assert.equal(hash(v15Inventory(manifest.files).sort().join('\n') + '\n'),
    '9f14a492c01216e72b707ef7cbad53f2186999516d487a9c6581d8b1a133e8dd');
  for (const [file, digest] of Object.entries(v16Files)) {
    assert.equal(manifest.files.filter(entry => entry === file).length, 1, file);
    verifyEnvironmentSource(file, digest);
    assert.equal(manifest.reviewed_runtime_sources[file], digest, file);
  }
});

test('v16 deltas restore the approved v15 deployment and reject independent byte edits', () => {
  const {restoreV15} = require('../../helpers/approved-notation-v6.cjs');
  const approved = {
    'index.html': 'f487305a3666d997e7ae54d87fce89c5e70ef26beb56187aff5739f6341f22e3',
    'tools/pages/allowlist.json': 'feca547017b16b095364defc985295fe3208e34c5c004353dcaa623e16343ca4',
    'home-production-diorama.js': 'da9a2647ec8df4e529f27ff8f0e5090cf72362e3e189b3e622843da1e5be4598',
    'home-production-touch.js': '4b70951f62b995ace2c8eed7cc432e71cbae3dc833600dd983285e0bd54b20d0',
    'home-production-world.mjs': '18092d6829db64b6b0c6ae9d7e5aa0ad1682b05ca3b3c4af5e349ec5755c24a8',
  };
  for (const [file, digest] of Object.entries(approved)) {
    const bytes = readFileSync(file);
    assert.equal(hash(restoreV15(file, bytes)), digest, file);
    const changed = Buffer.from(bytes);
    changed[0] ^= 1;
    assert.notEqual(hash(restoreV15(file, changed)), digest, file);
    const extra = Buffer.concat([bytes, Buffer.from([0xff])]);
    assert.notEqual(hash(restoreV15(file, extra)), digest, file);
  }
});

test('the v15 additions match their reviewed bytes and retain the entire v14 inventory', () => {
  const manifest = startupManifest();
  assert.equal(hash(readFileSync(v15RegistryPath)), 'aad9871fa9cc317409377924353496ad31fdf6e2d1abacbae1648ae02d281b59');
  assert.equal(hash(v14Inventory(manifest.files).sort().join('\n') + '\n'),
    '861481e6028f86858c281b99fabb338055ffd2d3f0a1dd7dd4cd23a95feeec1f');
  for (const [file, digest] of Object.entries(v15Files)) {
    assert.equal(manifest.files.filter(entry => entry === file).length, 1, file);
    verifyEnvironmentSource(file, digest);
    assert.equal(manifest.reviewed_runtime_sources[file], digest, file);
  }
});

test('the v14 additions must ship exactly once with their reviewed bytes', () => {
  const manifest = startupManifest();
  assert.equal(hash(readFileSync(v14RegistryPath)), 'e3029ac92988cd5b77fed2454ff6d1e0b9e4fb900fe11e5bb7f0ea6804c140c2');
  for (const [file, digest] of Object.entries(v14Files)) {
    assert.equal(manifest.files.filter(entry => entry === file).length, 1, file);
    verifyEnvironmentSource(file, digest);
    assert.equal(manifest.reviewed_runtime_sources[file], digest, file);
  }
});

// Frozen before the private BEST integration. A second runtime addition must
// receive its own review even if every individual source digest is current.
const priorFiles = 'd3bfa21b6eeb6910d11f047eb2a6c37b71aa10809a28183afbf8ad18e7edbc82';
const archivedLeaves = '059657479bfee0d2732a67f2b6dc5874df65a718a2468dea5bb3fe5138be0b15';
// Second reviewed addition (Draft, awaiting the owner's approval): the
// view-only pinch zoom camera. Its exact bytes are pinned here as well.
const pinchZoom = 'home-pinch-zoom.js';
const pinchZoomDigest = '21e721f028b09c84c6375fbd53398e0a540857f353b4b6a1c24a7614072986da';

test('the seasonal renderer adds the reviewed archived source to the pinned package', () => {
  const file = 'home-autumn-leaves.mjs';
  const manifest = startupManifest();
  assert.equal(manifest.files.filter(entry => entry === file).length, 1);
  // Compare exactly the pre-BEST inventory against its original frozen digest.
  // Only the individually pinned additions may leave this projection.
  const existing = v13Inventory(manifest.files).filter(entry =>
    entry !== file && entry !== pinchZoom && !Object.hasOwn(environmentFiles, entry)).sort();
  assert.equal(hash(existing.join('\n') + '\n'), priorFiles);
  assert.equal(hash(readFileSync(file)), archivedLeaves);
  assert.equal(manifest.reviewed_runtime_sources[file], archivedLeaves);
  assert.ok(readFileSync('home-production-world.mjs', 'utf8').includes(file + '?v=' + archivedLeaves.slice(0,12)));
});

test('the integrated home ships every approved painting, mask and renderer byte for byte', () => {
  const manifest = startupManifest();
  assert.equal(hash(readFileSync(registryPath)), 'd498665d2a0edcc88bc8603c3f70b620707aa42ba4f561b52470523cfcacdb43');
  assert.equal(hash(v13Inventory(manifest.files).sort().join('\n') + '\n'),
    '28a4f84d639168f33e38e3babbb54036ea0f67c67163491727614fdd8f6d581c');
  const currentSources = JSON.parse(readFileSync('tools/pages/allowlist.json')).reviewed_runtime_sources;
  const shipped = new Set(manifest.files);
  for (const [file, expected] of Object.entries(environmentFiles)) {
    assert.ok(shipped.has(file), 'missing approved file: ' + file);
    const bytes = readFileSync(file);
    assert.equal(hash(restoreApprovedEnvironment(file, bytes)), expected, file);
    if (file.endsWith('.mjs')) {
      assert.equal(manifest.reviewed_runtime_sources[file], expected, file);
      assert.equal(hash(bytes), currentSources[file], file);
    }
  }
});

test('the pinch zoom camera is the only other addition and is pinned byte for byte', () => {
  const manifest = JSON.parse(readFileSync('tools/pages/allowlist.json'));
  assert.equal(manifest.files.filter(entry => entry === pinchZoom).length, 1);
  assert.equal(hash(readFileSync(pinchZoom)), pinchZoomDigest);
  assert.equal(manifest.reviewed_runtime_sources[pinchZoom], pinchZoomDigest);
  const currentHTML = readFileSync('index.html');
  const v15HTML = require('../../helpers/approved-notation-v6.cjs').restoreV15('index.html', currentHTML);
  assert.ok(v15HTML.toString('utf8').includes(pinchZoom + '?v=' + pinchZoomDigest.slice(0, 12)));
  const active = 'home-pinch-zoom-v16.js';
  const tokens = [...currentHTML.toString('utf8').matchAll(/<script src="(home-pinch-zoom[^"]*)"><\/script>/g)];
  assert.deepEqual(tokens.map(match => match[1]), [active + '?v=' + v16Files[active].slice(0, 12)]);
  // The camera never names the movement model, navigation or saved state.
  const sources = [pinchZoom, active].map(file => readFileSync(file, 'utf8'));
  for (const word of ['localStorage', 'sessionStorage', 'NaotocchiHomeDiorama', '.move(', '.sync(', 'navigation', 'saveState'])
    assert.ok(sources.every(source => !source.includes(word)), 'camera must not touch ' + word);
});

for (const file of ['home-recovered-navigation.mjs', 'tests/home-production-test.cjs']) {
  test('historical byte restoration rejects independent changes in ' + file, () => {
    const notation = require('../../helpers/approved-notation-v6.cjs');
    const pins = require('../../helpers/home-production-pins.json');
    const bytes = readFileSync(file);
    const blob = buffer => createHash('sha1').update('blob ' + buffer.length + '\0').update(buffer).digest('hex');
    const expected = notation.files[file]?.before || pins[file].before;
    assert.equal(blob(notation.restoreBytes(file, bytes)), expected);
    const mutated = Buffer.from(bytes);
    mutated[Math.floor(bytes.length / 2)] ^= 1;
    assert.notEqual(blob(notation.restoreBytes(file, mutated)), expected);
    const appended = Buffer.concat([bytes, Buffer.from('\n// independent change\n')]);
    assert.notEqual(blob(notation.restoreBytes(file, appended)), expected);
  });
}

test('the forest restoration retains the frozen v16 package and rejects independent byte changes', () => {
  const {restoreForestRelease, restoreV16} = require('../../helpers/approved-notation-v6.cjs');
  assert.equal(hash(readFileSync('tests/helpers/home-restored-forest-pins.json')),
    '3e39bcbc93168cafb6c904c499c838dadf602c699c6d572049d2765324f87eab');
  const approved = {
    'index.html': 'f0dbaef28667b6de5a5f44fc669cb66e8c5d923dafd38d6cb5f362ca638c65b2',
    'tools/pages/allowlist.json': '60673e3e6c7560b32b7b761ec089e07ecac27b5be4d75f968f8bfe96bbe54dfa',
    'home-production-diorama.js': '4913a64fea83fc764c59a8b13f72d10654dae67b23a23752c10bd4784e7bb187',
    'home-production-world.mjs': '5531dac826b94e176adfeff86a1e9d90328ed6427d865bcaf21eb6c1963347b8',
    'home-recovered-navigation.mjs': '57267701d610814d29edbb07129b7ddc96fd6ad779e595f328bdc1f7275ca23e',
  };
  const forestBytes = file => restoreForestRelease(file, readFileSync(file));
  const manifest = JSON.parse(forestBytes('tools/pages/allowlist.json'));
  const prior = JSON.parse(restoreV16('tools/pages/allowlist.json', readFileSync('tools/pages/allowlist.json')));
  const runtime = Object.keys(approved).filter(file => file !== 'tools/pages/allowlist.json');
  for (const file of runtime) {
    assert.equal(hash(forestBytes(file)), manifest.reviewed_runtime_sources[file], file);
    assert.equal(prior.reviewed_runtime_sources[file], approved[file], file);
    assert.equal(manifest.files.filter(entry => entry === file).length, 1, file);
  }
  // The four source digests are the only permitted changes to the release manifest.
  const originalPins = Object.fromEntries(runtime.map(file => [file, prior.reviewed_runtime_sources[file]]));
  assert.deepEqual({...manifest, reviewed_runtime_sources: {...manifest.reviewed_runtime_sources, ...originalPins}}, prior);
  for (const [file, digest] of Object.entries(approved)) {
    const bytes = readFileSync(file);
    assert.equal(hash(restoreV16(file, bytes)), digest, file);
    const changed = Buffer.from(bytes);
    changed[0] ^= 1;
    assert.notEqual(hash(restoreV16(file, changed)), digest, file);
    assert.notEqual(hash(restoreV16(file, Buffer.concat([bytes, Buffer.from([0xff])]))), digest, file);
  }
});
