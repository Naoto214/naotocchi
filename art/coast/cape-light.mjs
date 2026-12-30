// Sea-cliff transfer, baked in Blender from the final opaque triangles. IDs
// follow the first appearance of each welded point, including hard edges.
// FNV is a geometry fingerprint; other shore layouts keep their live shading.
export function capeProbeIds(positions){
  if(positions.length!==58056*3)return null;
  const bits=new Uint32Array(positions.buffer,positions.byteOffset,positions.length);
  let signature=2166136261;
  for(const b of bits)signature=Math.imul(signature^b,16777619);
  if((signature>>>0)!==0x8567c1ab)return null;
  const ids=new Uint16Array(positions.length/3),unique=new Map();
  for(let i=0;i<ids.length;i++){
    const k=i*3,key=positions[k]+','+positions[k+1]+','+positions[k+2];
    let id=unique.get(key);
    if(id===undefined){id=unique.size;unique.set(key,id);}
    ids[i]=id;
  }
  return ids;
}

export function lightCape(shader,weather){
  shader.uniforms.capeIrradiance=weather.capeIrradiance;
  shader.uniforms.capeDusk=weather.sunsetWarm;
  shader.uniforms.capeNight=weather.dark;
  shader.uniforms.capeCloud=weather.cloud;
  shader.vertexShader='attribute float capeProbe; uniform sampler2D capeIrradiance; varying vec3 capeSky;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      int probe=int(capeProbe);
      capeSky=texelFetch(capeIrradiance,ivec2(probe%256,probe/256),0).rgb;`);
  shader.fragmentShader='varying vec3 capeSky; uniform float capeDusk,capeNight,capeCloud;\n'+shader.fragmentShader
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      // Sky access is a visibility survey, not a photograph of midday. Water
      // bounce in a deep vault is cool; at low sun, warm light still reaches
      // exposed shoulders independently of the soft blue sky from either end.
      float skyAccess=clamp(.78*capeSky.r+.22*capeSky.g,0.,1.);
      vec3 seaBounce=mix(vec3(.27,.39,.43),vec3(.36,.39,.42),capeCloud);
      reflectedLight.indirectDiffuse*=mix(seaBounce,vec3(1.04,1.03,1.),skyAccess);
      float lowSun=capeDusk*(1.-capeCloud)*(1.-capeNight);
      float sunAccess=mix(.54+.46*skyAccess,.26+.74*capeSky.b,lowSun);
      reflectedLight.directDiffuse*=sunAccess;
      reflectedLight.directSpecular*=sunAccess;`);
}

// A vertical sounding records the height of the foot and of the roof over
// the same patch of water. Empty intervals and open vaults transmit the sky.
// World positions are tested against a real volume, from any viewing azimuth.
export const capeReflectionGLSL=`
  uniform sampler2D capeElevation;
  uniform float capeSurveyActive;
  vec4 capeColumn(vec2 uv,float tile){
    // Half-texel insets prevent a ridge from leaking across the atlas seam.
    uv=clamp(uv,vec2(.5/256.,.5/128.),vec2(1.-.5/256.,1.-.5/128.));
    return texture2D(capeElevation,vec2(uv.x,(uv.y+tile)*.5));
  }
  vec2 hitCape(vec3 p,vec3 d,vec3 lo,vec3 hi,float tile){
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.0001));
    vec3 t0=(lo-p)*inv,t1=(hi-p)*inv;
    vec3 nearT=min(t0,t1),farT=max(t0,t1);
    float enter=max(0.,max(nearT.x,max(nearT.y,nearT.z))),leave=min(2000.,min(farT.x,min(farT.y,farT.z)));
    if(leave<=enter || enter>2000.)return vec2(0.);
    vec3 extent=hi-lo;
    float lengthInRock=0.,stone=.48;
    for(int i=0;i<8;i++){
      // One ray crosses up to eight filtered soundings. Form a soft silhouette
      // instead of snapping the whole shape to the nearest texture texel.
      float travel=mix(enter,leave,(float(i)+.5)/8.);
      vec3 q=(p+d*travel-lo)/extent;
      vec4 sounding=capeColumn(q.xz,tile);
      float within=min(q.y-sounding.r,sounding.g-q.y)*extent.y;
      float density=smoothstep(-2.,6.,within);
      lengthInRock+=density*(leave-enter)*.125;
      if(density>.5){stone=sounding.a;break;}
    }
    return vec2(smoothstep(1.1,27.,lengthInRock)*(1.-smoothstep(1400.,2000.,enter)),stone);
  }
  vec2 reflectionAtCape(vec3 p,vec3 ray){
    if(capeSurveyActive<.5 || ray.y<=.001)return vec2(0.);
    if(p.z>=-4740. || (p.z>-6740. && ray.z>=0.))return hitCape(p,ray,vec3(-850.,-80.,-4740.),vec3(350.,560.,-3920.),0.);
    return hitCape(p.zyx,ray.zyx,vec3(-8840.,-80.,-995.),vec3(-6740.,560.,480.),1.);
  }
  vec4 capeWaterColumn(vec2 world){
    if(capeSurveyActive<.5)return vec4(1.,0.,1.,1.);
    bool northern=world.y< -6350.;
    vec2 uv=northern?(world.yx-vec2(-8840.,-995.))/vec2(2100.,1475.):
      (world-vec2(-850.,-4740.))/vec2(1200.,820.);
    if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))return vec4(1.,0.,1.,1.);
    return capeColumn(uv,northern?1.:0.);
  }
  float foamAtCape(float toe,float grain,float beat){
    float wash=4.+3.7*beat+3.3*grain;
    float lip=1.-smoothstep(1.8,7.,abs(toe-wash));
    float runback=exp(-.082*max(0.,toe-wash))*(.34+.41*grain);
    return smoothstep(.08,3.5,toe)*max(.72*lip,runback)*smoothstep(.08,.78,grain);
  }`;
