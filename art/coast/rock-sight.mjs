// The cape is emitted in strips of neighbouring triangles, in world coordinates.
// Query the original faces even when the renderer has culled a strip this frame.
export function capeSightDistance(T, position){
  const blocks=[], point=new T.Vector3(), end=new T.Vector3(), segment=new T.Box3();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
  for(let first=0;first<position.count;first+=96){
    const last=Math.min(first+96,position.count),box=new T.Box3();
    for(let i=first;i<last;i++)box.expandByPoint(point.fromBufferAttribute(position,i));
    blocks.push({first,last,box});
  }
  const history=[],bounds=new T.Box3();
  for(const block of blocks)bounds.union(block.box);
  return (ray,limit,lane=0)=>{
    const previous=history[lane] ??= {ray:new T.Ray(),limit:-1,distance:0};
    if(limit===previous.limit && previous.ray.equals(ray))return previous.distance;
    previous.ray.copy(ray);previous.limit=limit;
    ray.at(limit,end);
    segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(end);
    let nearest=limit;
    if(segment.intersectsBox(bounds)){
      for(const block of blocks){
        if(!segment.intersectsBox(block.box) || !ray.intersectsBox(block.box))continue;
        for(let i=block.first;i<block.last;i+=3){
          a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1);c.fromBufferAttribute(position,i+2);
          if(ray.intersectTriangle(a,b,c,false,hit))nearest=Math.min(nearest,ray.origin.distanceTo(hit));
        }
      }
    }
    previous.distance=nearest;
    return nearest;
  };
}

// Test the walker's upright body against the same limestone faces used for
// rendering. A roof above the head and rock beneath the soles stay walkable.
export function capeBodyContact(position, walkY, height) {
  const cellSize = 120, buckets = new Map(), flat = position.array;
  const cell = n => Math.floor(n / cellSize);
  for (let i = 0; i < flat.length; i += 9) {
    const minX = cell(Math.min(flat[i], flat[i+3], flat[i+6]));
    const maxX = cell(Math.max(flat[i], flat[i+3], flat[i+6]));
    const minZ = cell(-Math.max(flat[i+2], flat[i+5], flat[i+8]));
    const maxZ = cell(-Math.min(flat[i+2], flat[i+5], flat[i+8]));
    for (let z = minZ; z <= maxZ; z++) {
      let row = buckets.get(z);
      if (!row) buckets.set(z, row = new Map());
      for (let x = minX; x <= maxX; x++) {
        let faces = row.get(x);
        if (!faces) row.set(x, faces = []);
        faces.push(i);
      }
    }
  }
  const seen = new Uint32Array(flat.length / 9), outline = new Float64Array(12);
  let query = 0;
  return (x, z, radius, push) => {
    let best = 0, dx = 0, dz = 0, low, high;
    if (++query === 0xffffffff) { seen.fill(0); query = 1; }
    for (let iz = cell(z-radius); iz <= cell(z+radius); iz++) {
      const row = buckets.get(iz);
      if (!row) continue;
      for (let ix = cell(x-radius); ix <= cell(x+radius); ix++) {
        const faces = row.get(ix);
        if (!faces) continue;
        if (low === undefined) {
          const floor = walkY(x,z);
          low = floor + 9;
          high = floor + height;
        }
        for (const i of faces) {
          if (seen[i/9] === query) continue;
          seen[i/9] = query;
          if (Math.min(flat[i],flat[i+3],flat[i+6]) > x+radius ||
              Math.max(flat[i],flat[i+3],flat[i+6]) < x-radius ||
              Math.min(flat[i+2],flat[i+5],flat[i+8]) > -z+radius ||
              Math.max(flat[i+2],flat[i+5],flat[i+8]) < -z-radius ||
              Math.min(flat[i+1],flat[i+4],flat[i+7]) > high ||
              Math.max(flat[i+1],flat[i+4],flat[i+7]) < low) continue;
          // Clip each triangle to the occupied height interval, then project
          // its convex outline onto the ground. This also handles sloping jambs.
          let n = 0;
          for (let k = 0; k < 3; k++) {
            const a = i+k*3, b = i+(k+1)%3*3, ya = flat[a+1], yb = flat[b+1];
            if (ya >= low && ya <= high) { outline[n++] = flat[a]; outline[n++] = -flat[a+2]; }
            if (ya === yb) continue;
            for (let cut = 0; cut < 2; cut++) {
              const cutsLowFirst = yb > ya;
              const y = cut === (cutsLowFirst ? 0 : 1) ? low : high;
              const t = (y-ya)/(yb-ya);
              if (t <= 0 || t >= 1) continue;
              outline[n++] = flat[a]+t*(flat[b]-flat[a]);
              outline[n++] = -flat[a+2]-t*(flat[b+2]-flat[a+2]);
            }
          }
          if (n < 4) continue;
          let inside = false, nearest = Infinity, nx = 0, nz = 0;
          for (let a = n-2, b = 0; b < n; a = b, b += 2) {
            const ax = outline[a], az = outline[a+1], ex = outline[b]-ax, ez = outline[b+1]-az;
            const length2 = ex*ex+ez*ez;
            if (length2 < 1e-12) continue;
            if ((az > z) !== (outline[b+1] > z) && x < ax+(z-az)*ex/ez) inside = !inside;
            const t = Math.max(0, Math.min(1, ((x-ax)*ex+(z-az)*ez)/length2));
            const vx = x-ax-t*ex, vz = z-az-t*ez, d = vx*vx+vz*vz;
            if (d < nearest) {
              nearest = d;
              if (d > 1e-12) { nx = vx/Math.sqrt(d); nz = vz/Math.sqrt(d); }
              else { nx = -ez/Math.sqrt(length2); nz = ex/Math.sqrt(length2); }
            }
          }
          if (!Number.isFinite(nearest)) continue;
          const gap = Math.sqrt(nearest), penetration = inside ? radius+gap : radius-gap;
          if (penetration > best) {
            best = penetration; dx = inside ? -nx : nx; dz = inside ? -nz : nz;
          }
        }
      }
    }
    if (push && best > 0) { push.x += dx*best; push.z += dz*best; }
    return best;
  };
}
