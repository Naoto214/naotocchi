// A colony lives along the moist bank itself. Individuals use the same clock
// as the reeds and follow pulses from neighbouring males at different delays.
export function addMarshFireflies(T, scene, keep, inlet, surfaceY, camera) {
  const bands = [[365,-1,14],[930,-1,11],[1435,1,16]];
  const insects = [];
  const random = i => ((Math.sin(i * 73.14 + 4.96) * 43758.53) % 1 + 1) % 1;
  for (const [centre, side, count] of bands) {
    for (let i = 0; i < count + 4; i++) {
      const seed = centre + i;
      const opposite = i >= count;
      const along = opposite ? (i - count) / 3 : i / (count - 1);
      const dz = (along - .5) * (opposite ? 70 : 186) + 11 * random(seed);
      const z = inlet.dz + centre + dz;
      const bank = inlet.section(z);
      const x = bank.x + (opposite ? -side : side) * (bank.w + 3 + 34 * random(seed + 2));
      insects.push({x,z,y:surfaceY(x,z) + 14 + 34 * random(seed + 1),
        phase:random(seed + 3) * Math.PI * 2, delay:dz * .017 + random(seed + 4) * .9 + (opposite ? 2.1 : 0)});
    }
  }
  const geometry = keep(new T.BufferGeometry());
  const positions = new T.Float32BufferAttribute(new Float32Array(insects.length * 3), 3);
  const strengths = new T.Float32BufferAttribute(new Float32Array(insects.length), 1);
  geometry.setAttribute('position', positions.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('strength', strengths.setUsage(T.DynamicDrawUsage));
  const material = keep(new T.ShaderMaterial({
    transparent:true, depthTest:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{pixelScale:{value:1}},
    vertexShader:`attribute float strength;
      uniform float pixelScale;
      varying float light;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(2800./max(50.,-eye.z),2.4,13.)*pixelScale;
        light=strength;
      }`,
    fragmentShader:`varying float light;
      void main(){
        float d=length(gl_PointCoord*2.-1.);
        float halo=max(0.,1.-d), core=exp(-10.*d*d);
        gl_FragColor=vec4(mix(vec3(.42,.79,.18),vec3(1.,.97,.56),core),
          (core+.26*halo*halo)*light);
      }`
  }));
  const swarm = new T.Points(geometry,material);
  swarm.name='life:marsh-fireflies';
  // Each update submits just the nearby part of the bank.
  swarm.frustumCulled=false;
  swarm.visible=false;
  scene.add(swarm);
  const eye = new T.Vector3();
  let lastTime=null,prevX=0,prevZ=0,calm=0,watch=0,visibleFlash=false;
  function update(time,player,env,air) {
    const dt=lastTime===null?0:Math.min(.5,Math.max(0,time-lastTime));
    const moved=lastTime===null?0:Math.hypot(player.x-prevX,player.z-prevZ);
    lastTime=time;prevX=player.x;prevZ=player.z;
    const active=env.season==='summer' && (env.time==='night'||env.time==='evening')
      && !['rain','snow','storm','thunder'].includes(env.weather) && (air?.wind??0)<.84;
    let count=0,seen=false;
    if(active && Math.abs(player.x-inlet.dx)<730 && player.z>inlet.dz-20 && player.z<inlet.dz+1880) {
      // Motion close to the bank quiets the colony. On resting the first
      // scouts flash, then groups farther along the bank answer.
      if(moved>Math.max(1.1,dt*28)){calm=0;watch=0;}
      else calm=Math.min(5,calm+dt);
      const wind=(air?.wind??0)*4;
      for(const insect of insects){
        const d2=(insect.x-player.x)**2+(insect.z-player.z)**2;
        if(d2>340**2)continue;
        const a=insect.phase;
        const x=insect.x+Math.sin(time*.67+a)*9+Math.cos(time*.31+a)*wind;
        const y=insect.y+Math.sin(time*.84+a)*5;
        const z=insect.z+Math.cos(time*.53+a)*8;
        const pulse=Math.max(0,Math.sin(time*1.9-insect.delay+.35*Math.sin(time*.43+a)));
        const strength=(.042+.958*pulse**3)*(.20+.80*Math.min(1,calm/2.7))*
          (env.time==='night'?1.1:.92);
        positions.setXYZ(count,x,y,-z);strengths.setX(count,strength);count++;
        if(camera && !seen && d2<175**2 && strength>.39) {
          eye.set(x,y,-z).project(camera);
          seen=Math.abs(eye.x)<.88 && Math.abs(eye.y)<.84 && Math.abs(eye.z)<1;
        }
      }
    }
    swarm.visible=count>0;
    geometry.setDrawRange(0,count);
    if(count){
      positions.needsUpdate=true;strengths.needsUpdate=true;
      material.uniforms.pixelScale.value=Math.min(2,globalThis.devicePixelRatio||1);
    } else {calm=0;watch=0;}
    if(seen && calm>1)watch=Math.min(2,watch+dt);
    else if(!seen)watch=Math.max(0,watch-dt*.27);
    visibleFlash=count>0 && watch>.65 && calm>1.5;
  }
  return {update,watchable:()=>visibleFlash};
}
