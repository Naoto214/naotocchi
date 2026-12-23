// Exploration uses the home's resolved environment and the same gust/precipitation rules.
import { createClimate, layersFor } from './home-environment/home-climate.mjs';

const bodies = {
  morning: [0.91, 0.22, -0.35], day: [0.24, 0.87, -0.43],
  evening: [-0.89, 0.16, -0.43], night: [-0.56, 0.32, -0.76]
};
const exposure = { 'mild-coast': 1.25, alpine: 1.3, tropical: 0.72, 'cool-wet': 0.82 };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (a, b, t) => a + (b - a) * t;

export function localAir(env, world, geography, clock, seconds, overrides = {}) {
  const from = world.chartFrom || world.regionId, to = world.landscapeWeight ? 'countryside' : world.corridorTo || from;
  const t = world.landscapeWeight ? world.biomeMix || 0 : world.corridor ? clamp(world.progress || 0, 0, 1) : 0;
  const multiplier = id => exposure[geography?.regions?.[id]?.climate] || 1;
  const layers = layersFor({ ...env, region: t < 0.5 ? from : to });
  const wind = clock.wind(seconds, env, overrides) * mix(multiplier(from), multiplier(to), t);
  const angle = 0.38 + 0.48 * Math.sin(seconds / 85);
  const precipitation = layers.precipitation;
  const density = precipitation ? clock.density(precipitation, seconds, env, overrides) : 0;
  return { at: seconds, region: t < 0.5 ? from : to, rain: precipitation === 'rain' ? density : 0,
    density, current: .78 + .35 * wind + .22 * (precipitation === 'rain' ? density : 0), wind, x: Math.cos(angle), z: Math.sin(angle), layers,
    cover: clock.sky(seconds, env, overrides).cover, body: bodies[env.time] || bodies.day };
}

// Three waves travel as a group. The same phase drives the beach mesh and the surf mix.
export function shorelinePulse(seconds) {
  return .55 * Math.sin(seconds * .94 + .72 * Math.sin(seconds * .16))
    + .30 * Math.sin(seconds * 1.42) + .15 * Math.sin(seconds * .51 + .8);
}

export function waterPresence(distance) {
  return .16 + .84 / (1 + (Math.max(0, distance) / 300) ** 2);
}

export function createWorldAtmosphere(THREE, world, scene, keep, geography) {
  const rid = world.chartFrom || world.regionId;
  if (['deepsea', 'star_stop', 'memory_lake'].includes(rid)) return null;
  const climate = createClimate(214);
  const wind = { value: new THREE.Vector2() }, clock = { value: 0 };
  const pulse = { value: 0 }, rainfall = { value: 0 };
  let flow = 0;
  const target = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const group = new THREE.Group();
  scene.add(group);
  const disc = new THREE.Sprite(keep(new THREE.SpriteMaterial({
    map: discTexture(), color: 0xffffff, transparent: true, depthWrite: false, fog: false
  })));
  function discTexture() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.56, '#fff'); g.addColorStop(.60, 'rgba(255,255,255,.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    return keep(new THREE.CanvasTexture(canvas));
  }
  group.add(disc);
  disc.visible=!world.harbour?.artStudy?.panorama;
  const stars = [], count = 190;
  for (let i = 0; i < count; i++) {
    const y = (i + .5) / count, angle = i * 2.3999632297, r = Math.sqrt(1 - y * y);
    stars.push(Math.cos(angle) * r * 8300, y * 8300, Math.sin(angle) * r * 8300);
  }
  const starGeo = keep(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  const starField = new THREE.Points(starGeo, keep(new THREE.PointsMaterial({
    color: '#ffeed7', size: 17, transparent: true, depthWrite: false, fog: false
  })));
  group.add(starField);
  const cloudGeometry = keep(new THREE.IcosahedronGeometry(1, 0));
  const cloudMaterial = keep(new THREE.MeshLambertMaterial({ color: '#fff6eb', fog: false }));
  const clouds = keep(new THREE.InstancedMesh(cloudGeometry, cloudMaterial, 30));
  const lobe = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    const bank = Math.floor(i / 3), offset = i % 3 - 1, angle = bank * 2.39996;
    lobe.position.set(5800 * Math.cos(angle) + offset * 270, 620 + 130 * (bank % 4) - Math.abs(offset) * 45, 5800 * Math.sin(angle));
    lobe.scale.set(340 + 90 * (bank % 3), 100 + 45 * (1 - Math.abs(offset)), 220);
    lobe.updateMatrix(); clouds.setMatrixAt(i, lobe.matrix);
  }
  clouds.computeBoundingSphere(); group.add(clouds);
  const cloudOffset = new THREE.Vector2();
  const drops = createPrecipitation(THREE, scene, keep);
  let previous, sampleAt, air, key, screenDrift = 0;
  return {
    wind, clock, pulse, rainfall,
    get flow() { return flow; },
    get screenDrift() { return screenDrift; },
    update(env, now, camera, light, animationLevel, overrides) {
      const active = animationLevel > 0;
      const seconds = now / 1000, nextKey = [env.time, env.weather, env.season, overrides?.wind, world.regionId].join('/');
      const dt = previous == null ? 0 : clamp(seconds - previous, 0, .25);
      if (key !== nextKey || sampleAt == null || Math.abs(seconds - sampleAt) >= .25) {
        air = localAir(env, world, geography, climate, seconds, overrides);
        key = nextKey; sampleAt = seconds;
      }
      target.set(...air.body).normalize();
      if (previous == null) direction.copy(target);
      else direction.lerp(target, 1 - Math.exp(-dt * 1.25)).normalize();
      previous = seconds;
      light.position.copy(direction);
      group.position.copy(camera.position); disc.position.copy(direction).multiplyScalar(8100);
      disc.scale.setScalar(env.time === 'night' ? 475 : 625);
      disc.material.color.set(env.time === 'night' ? '#dce9ff' : env.time === 'evening' ? '#ffcb7d' : '#fff2c6');
      disc.material.opacity = clamp(1 - air.cover * 1.2, .05, 1);
      starField.visible = air.layers.twinkle > 0;
      starField.material.opacity = air.layers.twinkle * (1 - air.cover * .7);
      if (active) {
        clock.value += dt;
        flow += dt * air.current;
        pulse.value = shorelinePulse(clock.value);
        const m = camera.matrixWorld.elements;
        screenDrift += dt * air.wind * (air.x * m[0] + air.z * m[2]);
        cloudOffset.x += dt * air.wind * air.x * 0.0017;
        cloudOffset.y += dt * air.wind * air.z * 0.0017;
      }
      clouds.position.set(800 * Math.sin(cloudOffset.x), 0, 800 * Math.sin(cloudOffset.y));
      clouds.count = 3 * Math.round(2 + 8 * air.cover);
      clouds.visible = env.time !== 'night' && !world.harbour?.artStudy?.panorama;
      wind.value.set(air.x, air.z).multiplyScalar(active ? air.wind : 0);
      rainfall.value = active ? air.rain : 0;
      drops.update(camera, air, animationLevel, dt);
      return air;
    }
  };
}

// Bend along a world-space wind vector after instancing; keep the stem or leaf base fixed.
export function windMaterial(material, atmosphere, kind) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.airWind = atmosphere.wind; shader.uniforms.airSeconds = atmosphere.clock;
    shader.vertexShader = 'uniform vec2 airWind; uniform float airSeconds;\n' + shader.vertexShader;
    const weight = kind === 'frond' ? 'clamp(position.x,0.,1.)' : kind === 'crown' ? 'smoothstep(-.65,1.,position.y)' : 'clamp(position.y,0.,1.)';
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vec2 base = instanceMatrix[3].xz;
        float gust = .68*sin(airSeconds*1.6 + dot(base,vec2(.008,.005))) + .32*sin(airSeconds*2.37 + dot(base,vec2(-.011,.009)) + position.y);
        float weight = ${weight};
        vec2 drift = airWind * gust * weight * weight * ${kind === 'frond' ? '7.' : '3.'};
        float flutter = ${kind === 'frond' ? 'sin(airSeconds*3.2+position.x*5.+instanceMatrix[0].z*.07) * abs(position.z) * weight * min(1.6,length(airWind)) * 2.7' : '0.'};
        mvPosition.xyz += mat3(viewMatrix) * vec3(drift.x,flutter,drift.y);
        gl_Position = projectionMatrix * mvPosition;
      #endif`);
  };
  material.customProgramCacheKey = () => 'meguru-air-' + kind;
}

// Both strips share the same shoreline phase, so the foam stays on the advancing water.
export function shoreMaterial(material, atmosphere, side, foam) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.shorePulse = atmosphere.pulse; shader.uniforms.rainfall = atmosphere.rainfall;
    shader.uniforms.shoreTime = atmosphere.clock; shader.uniforms.shoreWind = atmosphere.wind;
    const coastVaryings = 'varying vec2 waterXZ; varying float offshore;\n';
    shader.vertexShader = coastVaryings + 'uniform float shorePulse; uniform float shoreTime; uniform vec2 shoreWind;\n' + shader.vertexShader;
    shader.fragmentShader = coastVaryings + 'uniform float shoreTime; uniform float rainfall; uniform vec2 shoreWind;\n' + shader.fragmentShader;
    if (foam) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float lace = .55 + .16*sin(waterXZ.y*.037 + shoreTime*.74)
          + .13*sin(waterXZ.y*.10 - shoreTime*.53);
        float edge = abs(offshore - lace);
        diffuseColor.a *= (1.-smoothstep(.04,.32,edge))
          * (.45 + .55*smoothstep(-.5,.7,sin(waterXZ.y*.072+shoreTime*.9)));
      `);
    } else {
      // Use metre-scale features; a texture stretched over the horizon forms long dark stripes.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '');
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float nearBank = 1.-smoothstep(.02,.48,offshore);
        float folds = sin(waterXZ.x*.06 + 1.7*sin(waterXZ.y*.041 + shoreTime*.5) - shoreTime*.83)
                    + sin(waterXZ.y*.056 + waterXZ.x*.023 + shoreTime*.63);
        outgoingLight += diffuseColor.rgb * nearBank * (.13 + .28*smoothstep(1.48,1.95,folds));
        #ifdef USE_FOG
          float grazing = pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
          outgoingLight = mix(outgoingLight, fogColor, .20*grazing);
        #endif
        diffuseColor.a *= mix(.71,1.,smoothstep(.0,.40,offshore));
        #include <opaque_fragment>`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float ripple = sin(dot(waterXZ,vec2(.045,.032)) - shoreTime*1.7 + 1.2*sin(waterXZ.y*.014 + shoreTime*.37));
        float swell = sin(dot(waterXZ,vec2(.018,-.026)) + shoreTime*1.3 + .9*sin(waterXZ.x*.011 - shoreTime*.28));
        vec2 slope = vec2(ripple*.07,swell*.09)*(0.4+length(shoreWind));
        if (rainfall > .01) {
          vec2 tile = waterXZ / 28.;
          float seed = fract(sin(dot(floor(tile),vec2(32.1,71.7)))*4375.54);
          vec2 delta = fract(tile)-.5 + .18*vec2(sin(27.*seed),cos(19.*seed));
          float age = fract(shoreTime*(.78+.3*seed)+seed);
          float radius = length(delta);
          float ring = 1.-smoothstep(.015,.09,abs(radius-.4*age));
          slope += delta/max(radius,.01)*ring*(1.-age)*rainfall*.30;
        }
        float detail = 1.-smoothstep(500.,2200.,vViewPosition.z);
        normal = normalize(normal + mat3(viewMatrix) * vec3(slope.x,0.,slope.y) * detail);`);
    }
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      waterXZ = position.xz; offshore = uv.x;
      float crest = shorePulse + .24*sin(shoreTime * 1.17 + position.z*.006);
      float offset = (7. + 4.*length(shoreWind)) * crest;
      transformed.x += ${side < 0 ? '-1.' : '1.'} * offset * ${foam ? '1.' : '(1.-smoothstep(0.,.28,uv.x))'};
      transformed.y += .38 * crest;`);
  };
  material.customProgramCacheKey = () => 'meguru-shore-' + side + '-' + foam;
}

export function environmentControls(doc, parent) {
  const panel = doc.createElement('details');
  const title = doc.createElement('summary');
  title.textContent = '環境を検証'; panel.append(title);
  const state = {};
  const groups = [
    ['time','時刻',{ morning:'朝', day:'昼', evening:'夕', night:'夜' }],
    ['season','季節',{ spring:'春', summer:'夏', autumn:'秋', winter:'冬' }],
    ['weather','天候',{ sunny:'晴れ', cloudy:'曇り', rain:'雨', snow:'雪' }],
    ['wind','風',{ 0:'無風', 0.6:'そよ風', 1.45:'強風' }]
  ];
  for (const [key, name, options] of groups) {
    const label = doc.createElement('label'), select = doc.createElement('select');
    select.setAttribute('aria-label', name);
    label.append(name, select); panel.append(label);
    const auto = doc.createElement('option'); auto.value = ''; auto.textContent = '自動'; select.append(auto);
    for (const [value, text] of Object.entries(options)) {
      const option = doc.createElement('option');
      option.value = value; option.textContent = text; select.append(option);
    }
    select.addEventListener('change', () => {
      if (!select.value) delete state[key];
      else state[key] = key === 'wind' ? Number(select.value) : select.value;
    });
  }
  parent.after(panel);
  return { state, panel };
}

// One camera-centred volume in world coordinates. Terrain and roofs occlude the drops.
function createPrecipitation(THREE, scene, keep) {
  const capacity = 320, points = new Float32Array(capacity * 3);
  let seed = 214;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < points.length; i++) points[i] = random();
  const geometry = keep(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const uniforms = {
    center: { value: new THREE.Vector3() }, drift: { value: new THREE.Vector3() },
    snowfall: { value: 0 }, windRight: { value: 0 }
  };
  const material = keep(new THREE.ShaderMaterial({
    uniforms, depthWrite: false, transparent: true,
    vertexShader: `
      uniform vec3 center, drift;
      uniform float snowfall;
      varying float fade;
      void main() {
        vec3 box = vec3(1260., 660., 1260.);
        vec3 travel = drift;
        float flake = fract(position.x * 73.41 + position.z * 17.37);
        travel.y *= mix(1., .58 + .74 * flake, snowfall);
        travel.xz += snowfall * vec2(8.*sin(travel.y*.035+position.z*53.), 5.*cos(travel.y*.047+position.x*39.));
        vec3 p = (fract(position + (travel-center)/box) - .5) * box + center;
        p.x += snowfall * 9. * sin(p.y*.02 + position.x*12.);
        vec4 eye = viewMatrix * vec4(p,1.);
        fade = smoothstep(28.,100.,-eye.z) * (1.-smoothstep(460.,740.,-eye.z));
        gl_Position = projectionMatrix * eye;
        float depth = max(20., -eye.z);
        gl_PointSize = mix(clamp(1700./depth,2.,13.),clamp((230.+420.*flake)/depth,.8,4.),snowfall);
      }`,
    fragmentShader: `
      uniform float snowfall, windRight;
      varying float fade;
      void main() {
        vec2 p = gl_PointCoord - .5;
        p.x -= windRight * p.y * .25;
        float shape = length(p * vec2(mix(3.9,1.,snowfall),1.));
        float alpha = (1.-smoothstep(.30,.49,shape)) * fade * mix(.58,.92,snowfall);
        if(alpha < .02) discard;
        gl_FragColor = vec4(mix(vec3(.65,.79,.90),vec3(.98),snowfall),alpha);
        #include <colorspace_fragment>
      }`
  }));
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return {
    update(camera, air, level, dt) {
      const kind = air.layers.precipitation;
      mesh.visible = !!kind && level > 0;
      if (!mesh.visible) return;
      geometry.setDrawRange(0, Math.round((level === 1 ? 120 : capacity) * clamp(air.density / 1.45, 0, 1)));
      const snow = kind === 'snow';
      uniforms.center.value.copy(camera.position);
      uniforms.snowfall.value = snow ? 1 : 0;
      uniforms.drift.value.x += air.x * air.wind * dt * 42;
      uniforms.drift.value.z += air.z * air.wind * dt * 42;
      uniforms.drift.value.y -= dt * (snow ? 12 + 4 * air.wind : 340);
      uniforms.windRight.value = air.wind * (air.x * camera.matrixWorld.elements[0] + air.z * camera.matrixWorld.elements[2]);
    }
  };
}

// Snow lies on the upper roof slopes. Instanced houses use different roof heights,
// so convert the world-space layer thickness into each instance's local units.
export function roofSnowMaterial(material, depth) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.snowDepth = depth;
    shader.vertexShader = 'uniform float snowDepth; varying float snowCover;\n' + shader.vertexShader;
    shader.fragmentShader = 'uniform float snowDepth; varying float snowCover;\n' + shader.fragmentShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      snowCover = smoothstep(.10,.65,normal.y);
      #ifdef USE_INSTANCING
        transformed.y += snowCover * snowDepth / max(1., length(instanceMatrix[1].xyz));
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.87,.93,.97),snowCover*clamp(snowDepth*.52,0.,1.));`);
  };
  material.customProgramCacheKey = () => 'meguru-roof-snow';
}

export function roofSnowDepth(climate, season, precipitation) {
  if (!['temperate', 'cool-wet', 'alpine', 'subarctic'].includes(climate)) return 0;
  if (climate === 'subarctic' || (season === 'winter' && climate === 'alpine')) return 4.5;
  return precipitation === 'snow' ? 2.8 : 0;
}
