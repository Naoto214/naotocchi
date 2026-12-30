// These static, non-shadow-casting meshes span the beach. Keep their vertex attributes
// and one draw call per material, but submit indices only for visible patches.
export function createSurfaceCuller(T, mesh, cellSize = 480, orderedChunkTriangles = 0) {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  let index = geometry.index;
  const count = index ? index.count : position.count;
  const buckets = new Map();
  const point = new T.Vector3();
  for (let offset = 0; offset < count; offset += 3) {
    const a = index ? index.getX(offset) : offset;
    const b = index ? index.getX(offset + 1) : offset + 1;
    const c = index ? index.getX(offset + 2) : offset + 2;
    // Equal-depth leaves, contact shadows and overlapping facade trim must
    // keep their source order. Their authors already placed adjacent faces
    // around each physical object, so consecutive triangle groups are local.
    let key;
    if (orderedChunkTriangles) {
      key = Math.floor(offset / (3 * orderedChunkTriangles));
    } else {
      const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
      const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
      key = Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize);
    }
    let cell = buckets.get(key);
    if (!cell) {
      cell = {bounds: new T.Box3(), indices: [], visible: null, offset: -1};
      buckets.set(key, cell);
    }
    cell.indices.push(a, b, c);
    cell.bounds.expandByPoint(point.fromBufferAttribute(position, a));
    cell.bounds.expandByPoint(point.fromBufferAttribute(position, b));
    cell.bounds.expandByPoint(point.fromBufferAttribute(position, c));
  }
  if (!index) {
    const Type = position.count > 65535 ? Uint32Array : Uint16Array;
    index = new T.BufferAttribute(new Type(count), 1).setUsage(T.DynamicDrawUsage);
    geometry.setIndex(index);
  } else if (orderedChunkTriangles) {
    index.setUsage(T.DynamicDrawUsage);
  }
  const cells = Array.from(buckets.values());
  const IndexArray = index.array.constructor;
  for (const cell of cells) cell.indices = new IndexArray(cell.indices);
  const frustum = new T.Frustum();
  const matrix = new T.Matrix4();
  const previous = new T.Matrix4();
  let initialized = false;
  return camera => {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    if (initialized && previous.equals(matrix)) return;
    initialized = true;
    previous.copy(matrix);
    frustum.setFromProjectionMatrix(matrix);
    let changed = false;
    for (const cell of cells) {
      const visible = frustum.intersectsBox(cell.bounds);
      if (visible !== cell.visible) changed = true;
      cell.visible = visible;
    }
    if (!changed) return;
    let used = 0, firstWrite = Infinity, endWrite = 0;
    for (const cell of cells) {
      if (!cell.visible) {
        cell.offset = -1;
        continue;
      }
      if (cell.offset !== used) {
        index.array.set(cell.indices, used);
        cell.offset = used;
        firstWrite = Math.min(firstWrite, used);
        endWrite = used + cell.indices.length;
      }
      used += cell.indices.length;
    }
    geometry.setDrawRange(0, used);
    if (endWrite > firstWrite) {
      // A culled mesh can change twice before the renderer uploads it. Keep
      // pending writes as well as the interval that moved for this camera.
      for (const range of index.updateRanges) {
        firstWrite = Math.min(firstWrite, range.start);
        endWrite = Math.max(endWrite, range.start + range.count);
      }
      index.clearUpdateRanges();
      index.addUpdateRange(firstWrite, endWrite - firstWrite);
      index.needsUpdate = true;
    }
  };
}
