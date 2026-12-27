// A small school rolls through the surface at the fishing pier. The lateral
// stripe, belly and forked tail share one geometry and one draw for all fish.
export function addPierShoal(T, scene, keep, pier) {
  const positions = [], colors = [];
  const tint = new T.Color();
  function triangle(a, b, c, color) {
    tint.set(color);
    for (const point of [a, b, c]) {
      positions.push(...point);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const rings = [[-8, .4, .7], [-4.5, 1.5, 2.1], [.8, 2, 2.9], [5.7, 1.55, 2], [8, .25, .45]];
  function point([x, width, height], i) {
    const angle = i * Math.PI / 4;
    return [x, height * Math.cos(angle), width * Math.sin(angle)];
  }
  const bands = ['#426c71', '#638e91', '#e3dcb1', '#b9ccc8', '#b9ccc8', '#e3dcb1', '#638e91', '#426c71'];
  for (let i = 1; i < rings.length; i++) {
    for (let k = 0; k < 8; k++) {
      const a = point(rings[i - 1], k), b = point(rings[i], k);
      const c = point(rings[i], k + 1), d = point(rings[i - 1], k + 1);
      triangle(a, b, c, bands[k]);
      triangle(a, c, d, bands[k]);
    }
  }
  triangle([-7.5, 0, 0], [-12, 3.4, 0], [-10.1, 0, 0], '#678886');
  triangle([-7.5, 0, 0], [-10.1, 0, 0], [-12, -3, 0], '#819a99');
  triangle([-3, 1.7, 0], [-3.4, 4.3, 0], [1.2, 2.7, 0], '#62837a');
  const geometry = keep(new T.BufferGeometry());
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const school = new T.InstancedMesh(geometry, keep(new T.MeshLambertMaterial({
    vertexColors: true, side: T.DoubleSide
  })), 8);
  school.name = 'life:pier-silverbait';
  school.instanceMatrix.setUsage(T.DynamicDrawUsage);
  school.position.set(pier.x, 0, -pier.z + 122);
  // All swimming and leaping happens inside this school-local culling volume.
  school.boundingSphere = new T.Sphere(new T.Vector3(), 165);
  scene.add(keep(school));
  const body = new T.Object3D();
  let gathering = 0, previousTime = null;
  return function update(seconds, nearby, cast, environment, lure) {
    school.visible = nearby;
    school.boundingSphere.radius=lure ? 320 : 165;
    const dt = previousTime === null ? 0 : Math.min(.2, Math.max(0, seconds - previousTime));
    previousTime = seconds;
    if (!nearby) {
      gathering = 0;
      return;
    }
    gathering += ((cast ? 1 : 0) - gathering) * (1 - Math.exp(-dt * 1.6));
    school.count = environment.time === 'night' || environment.season === 'winter' ? 4 : 8;
    for (let i = 0; i < school.count; i++) {
      const phase = seconds * .58 + i * .27;
      const radius = 67 - 48 * gathering + 6 * Math.sin(i * 4.1);
      const x = radius * Math.sin(phase) + 10 * Math.sin(i * 5.9);
      const z = (35 - 18 * gathering) * Math.cos(phase) - 19 * gathering + 5 * Math.cos(i * 2.6);
      const crest = Math.max(0, Math.sin(seconds * 1.62 - i * .66) - .55) / .45;
      const surface = 2.2 + Math.sin((school.position.x + x) * .009 + (school.position.z + z) * .004 + seconds);
      body.position.set(x+(lure ? lure.x-pier.x : 0)*gathering, surface - 3.8 + crest * (7 + 7 * gathering),
        z+(lure ? -lure.z-school.position.z+19 : 0)*gathering);
      body.rotation.set(crest * .45, Math.atan2((35 - 18 * gathering) * Math.sin(phase), radius * Math.cos(phase)),
        crest * Math.cos(seconds * 1.62 - i * .66) * .95, 'YXZ');
      body.scale.setScalar(.78 + (i % 4) * .11);
      body.updateMatrix();
      school.setMatrixAt(i, body.matrix);
    }
    school.instanceMatrix.needsUpdate = true;
  };
}
