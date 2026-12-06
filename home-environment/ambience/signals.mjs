// Painted motion uses the renderer clock. Wall time also expires observations when painting pauses.
const clamp = value => Math.max(0, Math.min(1, value));

export function seasonalSignals(wallClock = () => performance.now(), random = Math.random) {
  const frames = new Map();
  const petals = new Map();
  const impacts = new Map();
  let region, birds = new WeakMap(), pendingBird, pendingImpact;

  function record(key, at, value) {
    const frame = frames.get(key);
    if (frame?.at === at) frame.value = Math.max(frame.value, value);
    else frames.set(key, {at, value, wall: wallClock()});
  }
  function sample(key, at, fallback = 0) {
    const frame = frames.get(key);
    return frame && Math.abs(frame.at - at) < .6 && wallClock() - frame.wall < 650 ? frame.value : fallback;
  }
  function plant(id, at, stir) {
    if (id === region) record('plant', at, clamp((stir - .35) / 1.1));
  }
  return {
    setRegion(next) {
      if (next === region) return;
      region = next;
      frames.clear();
      petals.clear();
      impacts.clear();
      birds = new WeakMap();
      pendingBird = pendingImpact = null;
    },
    plant, bough: plant,
    sand(at, strength) { if (region === 'desert') record('sand', at, strength); },
    current(at, strength) { if (region === 'river_lake') record('current', at, strength); },
    grass(at, strength) { if (region === 'countryside') record('grass', at, clamp(strength)); },
    swash(at, offset) { if (region === 'sea') record('shore', at, clamp(.5 + 61 * offset)); },
    drift(id, at, gust) { if (id === region) record('leaf', at, clamp(gust)); },
    petal(id, at, lane, x) {
      if (id !== region) return;
      const last = petals.get(lane);
      if (last && at > last.at && at - last.at < .3) {
        const speed = Math.abs(x - last.x) / (at - last.at);
        if (speed < .18) record('petal', at, clamp(speed / .065));
      }
      petals.set(lane, {at, x});
    },
    bird(id, visit, x, rest) {
      if (id !== region) return;
      const stage = rest > .2 ? 2 : 1;
      if (stage <= (birds.get(visit) || 0)) return;
      if (random() < (stage === 2 ? .49 : .27)) {
        pendingBird = {x: clamp(x), until: wallClock() + 1500};
        birds.set(visit, 3);
      } else birds.set(visit, stage);
    },
    leafDrop(lane, turn, x) {
      const key = 1000 + lane;
      if (region !== 'jungle' || impacts.get(key) === turn) return;
      impacts.set(key, turn);
      if (random() < .35) pendingImpact = {leaf: true, x, depth: .7, until: wallClock() + 650};
    },
    impact(id, lane, turn, x, depth) {
      if (region !== id || impacts.get(lane) === turn) return;
      impacts.set(lane, turn);
      if (depth > .18 && random() < .20) pendingImpact = {x, depth, until: wallClock() + 650};
    },
    takeBird() {
      const bird = pendingBird;
      pendingBird = null;
      return bird?.until > wallClock() ? bird : null;
    },
    takeImpact() {
      const impact = pendingImpact;
      pendingImpact = null;
      return impact?.until > wallClock() ? impact : null;
    },
    motion(at) {
      return {plant: sample('plant', at), sand: sample('sand', at), current: sample('current', at, .5),
        grass: sample('grass', at), leaf: sample('leaf', at), petal: sample('petal', at), shore: sample('shore', at, null)};
    }
  };
}
