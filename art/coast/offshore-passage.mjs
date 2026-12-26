// Both ports look west in their own local survey. On the shared chart the
// island is turned by half a revolution. Express waves and celestial bearings
// in that chart so that crossing the streaming boundary cannot reverse them.
export function chartAtSea(fromIsland, progress) {
  const journey=fromIsland ? 1-progress : progress;
  const mainland=journey<.5, leg=2*(mainland?journey:1-journey);
  const out=leg*leg*(2-leg);
  const turning=Math.min(1,leg*3), slip=turning*turning*(3-2*turning);
  const fade=Math.max(0,Math.min(1,(out-.23)/.54));
  return {x:mainland ? -6500*out : -13000+6500*out,
    z:mainland ? -520*slip : -1040+520*slip, cover:fade*fade*(3-2*fade)};
}

export function openSeaPassage(T,scene,keep) {
  const uniforms={
    chart:{value:new T.Vector4()},sun:{value:new T.Vector3()},blend:{value:0},clock:{value:0},
    sunset:{value:0},night:{value:0},cover:{value:0},wind:{value:.5}
  };
  const material=keep(new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`varying vec3 bearing;
      void main(){bearing=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 bearing;
    uniform vec4 chart;
    uniform vec3 sun;
    uniform float blend,clock,sunset,night,cover,wind;
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.103,.111,.097));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float heave(vec2 p){
      float bank=noise(p*.0047);
      vec2 reach=p+vec2(bank,noise(.011*p+13.5))*40.;
      return sin(dot(reach,vec2(.041,.014))+clock*.88+bank*7.)*(.39+.64*bank)+
        .43*sin(dot(reach,vec2(-.023,.079))-clock*.80+4.*bank);
    }
    vec3 lightField(vec3 r){
      float h=max(0.,r.y),orient=dot(r,sun);
      vec3 low=mix(vec3(.55,.74,.81),vec3(1.20,.63,.35),sunset);
      vec3 high=mix(vec3(.12,.43,.67),vec3(.26,.24,.46),sunset);
      vec3 sky=mix(low,high,1.-exp(-h*4.6));
      vec2 cloudUV=r.xz/(.36+h)*1.8+vec2(clock*.0011,0.);
      float cloud=noise(cloudUV)+.32*noise(cloudUV*3.1);
      vec3 clouds=mix(vec3(.84,.90,.92),vec3(1.03,.74,.66),sunset);
      sky=mix(sky,clouds,smoothstep(.63,.98,cloud)*smoothstep(0.,.18,h)*.59);
      sky=mix(sky,vec3(dot(sky,vec3(.24,.61,.15)))*vec3(.77,.84,.90),cover*.77);
      sky*=1.-.28*cover;
      sky=mix(sky,sky*vec3(.035,.051,.12)+vec3(.002,.003,.009),night);
      float orb=max(0.,orient);
      return sky+mix(vec3(1.35,.96,.58),vec3(.43,.50,.63),night)*
          (.17*pow(orb,180.)+smoothstep(.99973,.99994,orb))*(1.-.86*cover);
    }
    void main(){
      vec3 ray=normalize(bearing);ray.xz*=chart.z;
      vec3 colour=lightField(ray);
      if(ray.y<.001){
        float t=max(0.,cameraPosition.y-2.2)/max(.004,-ray.y);
        vec2 p=chart.xy+ray.xz*t;
        float nearWave=1.-smoothstep(380.,5300.,t);
        vec2 slopes=vec2(heave(p),heave(p.yx+217.));
        float detail=noise(p*.103+clock*.21)-.5;
        vec3 n=normalize(vec3((.027*slopes.x+.092*detail)*nearWave,1.,
                              (.024*slopes.y+.068*detail)*nearWave)*(vec3(1.)+vec3(.36,0.,.36)*wind));
        vec3 reflected=reflect(ray,n);
        float fres=.045+.71*pow(1.-max(0.,dot(-ray,n)),4.);
        vec3 water=mix(vec3(.018,.147,.191),vec3(.007,.017,.032),night);
        vec3 sky=lightField(vec3(reflected.x,max(.0,reflected.y),reflected.z));
        water=mix(water,sky,fres);
        float sparkle=pow(max(0.,dot(normalize(sun-ray),n)),320.);
        water+=vec3(1.54,.94,.43)*sparkle*(1.-.90*cover)*(1.-night);
        colour=mix(water,colour,smoothstep(2200.,11200.,t)*.65);
      }
      gl_FragColor=vec4(colour,blend);
      #include <colorspace_fragment>
    }`}));
  // The dome provides the open-ocean light beyond the ship. Nearby solid
  // geometry keeps its depth. Hull, wake and deck remain in the walking scene.
  const horizon=new T.Mesh(keep(new T.SphereGeometry(1150,32,16)),material);
  horizon.name='voyage:open-water';horizon.visible=false;horizon.frustumCulled=false;
  horizon.renderOrder=1040;scene.add(horizon);
  const tint=new T.Color(),ground=new T.Color(),direction=new T.Vector3();
  let originalGround=false;
  let native=null,order=0,opaque=null,write=false;
  return (view,camera,air,built)=>{
    const motion=view.sailing, trip=motion?.passage;
    const path=trip && chartAtSea(trip.fromIsland,trip.progress);
    const amount=path?.cover||0;
    built.passageCover=amount;
    if(!amount && !horizon.visible)return;
    // Inland ground fill normally stays constant. Restore that fill on the
    // final approach, including frames when the packet's deck is still active.
    if(!built.coast?.scenery){
      if(!originalGround){ground.copy(built.hemi.groundColor);originalGround=true;}
      built.hemi.groundColor.copy(ground);
    }
    if(!native){
      // Layer 1 is the small set genuinely visible from the open-sea deck.
      // Shore meshes keep their regular layer and regain it on approach.
      for(const part of [horizon,built.ferry.root,built.ferry.wake,built.hemi,built.amb,built.sun,built.shadows])
        part.traverse(node=>node.layers.enable(1));
      native=scene.getObjectByName('water:sea');
      if(native){
        order=native.renderOrder;
        opaque=Array.isArray(native.material)?native.material.find(m=>!m.transparent):null;
        write=opaque?.depthWrite;
      }
      built.ferry?.wake.traverse(m=>{if(m.isMesh)m.renderOrder=1041;});
      scene.traverse(m=>{if(m.isPoints && m.material?.uniforms?.snowfall){m.renderOrder=1042;m.layers.enable(1);}});
    }
    horizon.visible=amount>0;
    if(native){
      // At partial blend keep the local sea above its own sky; disable its
      // open-water depth until the common chart has drawn the ship's backdrop.
      if(opaque)opaque.depthWrite=amount?false:write;
      native.renderOrder=amount?1001:order;
      native.visible=amount<1;
    }
    if(!amount)return;
    const sign=view.world.regionId==='jungle'?-1:1,env=view.env;
    horizon.position.copy(camera.position);
    uniforms.chart.value.set(path.x+sign*(camera.position.x-motion.x),
      path.z+sign*(camera.position.z+motion.z),sign,0);
    uniforms.blend.value=amount;uniforms.clock.value=built.atmosphere.clock.value;
    uniforms.sunset.value=env.time==='evening'||env.time==='morning'?1:0;
    uniforms.night.value=env.time==='night'?1:0;
    uniforms.cover.value=env.weather==='rain'?.87:env.weather==='snow'?.75:env.weather==='cloudy'?.62:.10;
    // The shared wind follows the voyage's departure state on both surveys.
    uniforms.wind.value=trip.wind;
    const sun=uniforms.sun.value;
    if(env.time==='evening')sun.set(-.835,.077,.545).normalize();else sun.set(...air.body).normalize();
    direction.set(sun.x*sign,sun.y,sun.z*sign);
    const target=built.sun.target.position, pos=built.sun.position;
    const length=Math.max(1,pos.distanceTo(target));
    pos.sub(target).normalize().lerp(direction,amount).normalize().multiplyScalar(length).add(target);
    const clear=1-uniforms.cover.value;
    built.hemi.color.lerp(tint.set(env.time==='night'?'#839cc5':'#bfcee0'),amount);
    built.hemi.groundColor.lerp(tint.set(env.time==='night'?'#565f72':'#d9af8f'),amount);
    built.sun.color.lerp(tint.set(env.time==='night'?'#b4c5e4':env.time==='evening'?'#ffdaa2':'#f2f1dd'),amount);
    const power=env.time==='night'?.32:1;
    built.hemi.intensity+=(power*.99-built.hemi.intensity)*amount;
    built.amb.intensity+=(power*.17-built.amb.intensity)*amount;
    built.sun.intensity+=(power*(.62+1.05*clear)-built.sun.intensity)*amount;
  };
}
