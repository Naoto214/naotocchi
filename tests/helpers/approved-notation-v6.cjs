// Check current bytes first. Historical gates can then inspect their original
// input without accepting a different edit to the same file.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const files = require('./approved-notation-v6.json');
const homePins = require('./home-production-pins.json');

const environmentV14Pins = require('./home-environment-v14-pins.json');
const environmentV15Pins = require('./home-environment-v15-pins.json');

const environmentV16Pins = require('./home-environment-v16-pins.json');

const forestPins = require('./home-restored-forest-pins.json');

const startupPins = require('./home-startup-grounding-pins.json');

const approvedEnvironmentPins = require('./home-approved-environment-pins.json');

const performancePins = require('./home-performance-pins.json');

const eggDisplayPins = require('./egg-card-display-pins.json');

const ambiencePins = require('./home-ambience-pins.json');

const lifecyclePins = require('./home-ambience-lifecycle-pins.json');

const soundscapePins = require('./home-acoustic-observer-pins.json');

const transferPins = require('./home-ambience-transfer-pins.json');

const mazePins = require('./maze-release-pins.json');

const cardLayoutPins = require('./card-layout-release-pins.json');

const groundingPins = require('./meguru-grounding-pins.json');

const palmLeafPins = require('./meguru-leaf-pins.json');

const voyagePins = require('./meguru-voyage-pins.json');

const shoreSoundPins = require('./meguru-shore-sound-pins.json');

const seasonPins = require('./meguru-seasons-pins.json');

const atmospherePins = require('./meguru-atmosphere-pins.json');

const minigameQualityPins = require('./minigame-quality-release-pins.json');

const walkReviewPins = require('./walkReview-pins.json');

const mapBearingPins = require('./mapBearing-pins.json');

const portDirectionsPins = require('./portDirections-pins.json');

const woodlandMeadowPins = require('./woodlandMeadow-pins.json');

const coastalCameraPins = require('./coastalCamera-pins.json');

const coastalFallbackPins = require('./coastalFallback-pins.json');

const passengerHarbourPins = require('./passengerHarbour-pins.json');

const ferryLookPins = require('./ferryLook-pins.json');

const shopRoomsPins = require('./shopRooms-pins.json');

const interiorViewPins = require('./interiorView-pins.json');

const roomClearancePins = require('./roomClearance-pins.json');

const opaqueTreesPins = require('./opaqueTrees-pins.json');

const steadyCameraPins = require('./steadyCamera-pins.json');

const coastArtPins = require('./coastArt-pins.json');

const coastalPanoramaPins = require('./coastalPanorama-pins.json');

const harborLifePins = require('./harborLife-pins.json');

const expeditionPins = require('./expedition-pins.json');

const coastWatershedPins = require('./coastWatershed-pins.json');

function restorePerformanceRelease(file, bytes) {
  bytes = restoreDelta(file, bytes, coastWatershedPins[file]);
  bytes = restoreDelta(file, bytes, expeditionPins[file]);
  bytes = restoreDelta(file, bytes, harborLifePins[file]);
  bytes = restoreDelta(file, bytes, coastalPanoramaPins[file]);
  bytes = restoreDelta(file, bytes, coastArtPins[file]);
  bytes = restoreDelta(file, bytes, steadyCameraPins[file]);
  bytes = restoreDelta(file, bytes, opaqueTreesPins[file]);
  bytes = restoreDelta(file, bytes, roomClearancePins[file]);
  bytes = restoreDelta(file, bytes, interiorViewPins[file]);
  bytes = restoreDelta(file, bytes, shopRoomsPins[file]);
  bytes = restoreDelta(file, bytes, ferryLookPins[file]);
  bytes = restoreDelta(file, bytes, passengerHarbourPins[file]);
  bytes = restoreDelta(file, bytes, coastalFallbackPins[file]);
  bytes = restoreDelta(file, bytes, coastalCameraPins[file]);
  bytes = restoreDelta(file, bytes, woodlandMeadowPins[file]);
  bytes = restoreDelta(file, bytes, portDirectionsPins[file]);
  bytes = restoreDelta(file, bytes, mapBearingPins[file]);
  bytes = restoreDelta(file, bytes, walkReviewPins[file]);
  bytes = restoreDelta(file, bytes, palmLeafPins[file]);
  bytes = restoreDelta(file, bytes, voyagePins[file]);
  bytes = restoreDelta(file, bytes, shoreSoundPins[file]);
  bytes = restoreDelta(file, bytes, seasonPins[file]);
  bytes = restoreDelta(file, bytes, atmospherePins[file]);
  bytes = restoreDelta(file, bytes, minigameQualityPins[file]);
  bytes = restoreDelta(file, bytes, groundingPins[file]);
  bytes = restoreDelta(file, bytes, cardLayoutPins[file]);
  bytes = restoreDelta(file, bytes, mazePins[file]);
  bytes = restoreDelta(file, bytes, transferPins[file]);
  bytes = restoreDelta(file, bytes, soundscapePins[file]);
  bytes = restoreDelta(file, bytes, lifecyclePins[file]);
  bytes = restoreDelta(file, bytes, ambiencePins[file]);
  return restoreDelta(file, bytes, eggDisplayPins[file]);
}

function restoreApprovedEnvironment(file, bytes) {
  bytes = restorePerformanceRelease(file, bytes);
  return restoreDelta(file, bytes, performancePins[file]);
}

function restoreStartupRelease(file, bytes) {
  return restoreDelta(file, restoreApprovedEnvironment(file, bytes), approvedEnvironmentPins[file]);
}

function restoreForestRelease(file, bytes) {
  return restoreDelta(file, restoreStartupRelease(file, bytes), startupPins[file]);
}

function restoreV16(file, bytes) {
  return restoreDelta(file, restoreForestRelease(file, bytes), forestPins[file]);
}

function restoreV15(file, bytes) {
  return restoreDelta(file, restoreV16(file, bytes), environmentV16Pins[file]);
}

function restoreV13(file, bytes) {
  const v14 = restoreDelta(file, restoreV15(file, bytes), environmentV15Pins[file]);
  return restoreDelta(file, v14, environmentV14Pins[file]);
}

function blob(bytes) {
  return crypto.createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}

function verifyCurrent() {
  for (const [file, entry] of Object.entries(files)) {
    assert.equal(blob(restoreDelta(file, restoreV13(file, fs.readFileSync(file)), homePins[file])), entry.after, 'approved V6 bytes: ' + file);
  }
}

function restoreDelta(file, bytes, entry) {
  if (!entry || !bytes || bytes.length < entry.size) return bytes;
  const prefix = bytes.subarray(0, entry.size);
  if (blob(prefix) !== entry.after) return bytes;
  if (entry.before === null) {
    assert.equal(bytes.length, entry.size, 'exact addition: ' + file);
    return null;
  }
  // Apply byte offsets from highest to lowest. Preserve any appended bytes so
  // a historical guard can still detect and reject an unrelated addition.
  let prior = prefix;
  for (const [start, end, previous] of entry.reverse) {
    prior = Buffer.concat([prior.subarray(0, start), Buffer.from(previous), prior.subarray(end)]);
  }
  assert.equal(blob(prior), entry.before, 'restored bytes: ' + file);
  return Buffer.concat([prior, bytes.subarray(entry.size)]);
}

function restoreBytes(file, bytes) {
  const beforeHome = restoreDelta(file, restoreV13(file, bytes), homePins[file]);
  return restoreDelta(file, beforeHome, files[file]);
}

function restore(file, text) {
  if (!files[file] || text === null) return text;
  const bytes = restoreBytes(file, Buffer.from(text));
  return bytes === null ? null : bytes.toString('utf8');
}

module.exports = {files, verifyCurrent, restore, restoreBytes, restoreV15, restoreV16, restoreForestRelease, restoreStartupRelease, restoreApprovedEnvironment, restorePerformanceRelease};
