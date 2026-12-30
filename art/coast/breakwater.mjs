// Separate the fully covered sea from the translucent swash. Both batches use
// the original vertices so the moving shoreline, wake and horizon stay joined.
export function partitionTidalSurface(geometry, opaqueBeyond) {
  const index = geometry.index;
  const depth = geometry.getAttribute('shoreDistance');
  if (!index || !depth) return false;
  const original = index.array;
  const clear = [], opaque = [];
  for (let i = 0; i < original.length; i += 3) {
    const a = original[i], b = original[i + 1], c = original[i + 2];
    const batch = Math.min(depth.getX(a), depth.getX(b), depth.getX(c)) >= opaqueBeyond
      ? opaque : clear;
    batch.push(a, b, c);
  }
  if (!opaque.length || !clear.length) return false;
  original.set(clear, 0);
  original.set(opaque, clear.length);
  index.needsUpdate = true;
  geometry.clearGroups();
  geometry.addGroup(0, clear.length, 0);
  geometry.addGroup(clear.length, opaque.length, 1);
  return true;
}

// The offshore islands already have their relief in world coordinates. Slice
// their crests once along the bay, keeping the gaps as open water. The sea
// shader can then reflect their silhouette from a moving viewpoint without
// rendering this part of the scene into a second camera every frame.
export function bakeIslandCrests(geometry, samples = 512) {
  const positions = geometry.getAttribute('position');
  const index = geometry.index;
  const count = index ? index.count : positions.count;
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox;
  const length = max.z - min.z, width = max.x - min.x;
  const roof = new Float32Array(samples);
  const crestX = new Float32Array(samples);
  const data = new Uint8Array(samples * 4);
  for (let triangle = 0; triangle < count; triangle += 3) {
    // A horizontal cross-section of a planar face has its highest point at
    // one endpoint, so intersections with its three edges suffice.
    for (let edge = 0; edge < 3; edge++) {
      const a = index ? index.getX(triangle + edge) : triangle + edge;
      const next = triangle + (edge + 1) % 3;
      const b = index ? index.getX(next) : next;
      const az = positions.getZ(a), bz = positions.getZ(b);
      if (az === bz) continue;
      const start = Math.max(0, Math.ceil((Math.min(az,bz)-min.z)/length*samples-.5));
      const end = Math.min(samples-1, Math.floor((Math.max(az,bz)-min.z)/length*samples-.5));
      const ax = positions.getX(a), ay = positions.getY(a);
      const dx = positions.getX(b)-ax, dy = positions.getY(b)-ay;
      for (let i = start; i <= end; i++) {
        const z = min.z + (i+.5)/samples*length, t = (z-az)/(bz-az);
        const y = ay+t*dy;
        if (y > roof[i]) {
          roof[i] = y;
          crestX[i] = ax+t*dx;
        }
      }
    }
  }
  const height = Math.max(1,max.y);
  for (let i = 0; i < samples; i++) {
    if (!roof[i]) continue;
    data[4*i] = Math.round(255*(crestX[i]-min.x)/Math.max(1,width));
    data[4*i+1] = Math.round(255*roof[i]/height);
    data[4*i+3] = 255;
  }
  return {data, samples, height, bounds:[min.x,width,min.z,length]};
}
