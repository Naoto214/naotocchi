import {capeReflectionGLSL} from './cape-light.mjs';
import { marketTransect, reefGrid } from './intertidal.mjs';
import {soundShallows} from './continuous-sea.mjs';
import {swashShape,tidalSand} from './strand-material.mjs';
import {addGondolaValley} from './gondola-valley.mjs';
import {addSlipway} from './slipway.mjs';
import {addRainShadow} from './rainshadow.mjs';
import {addCityQuarter} from './city-quarter.mjs';
import {addHinterland} from './hinterland.mjs';
// The sea and sky sample the same angular radiance field. Only the sky hemisphere
// comes from photographs. Shore, islands, buildings, people and boats have depth.
import { partitionTidalSurface, bakeIslandCrests } from './breakwater.mjs';
import {addHomeValley} from './home-valley.mjs';
import {farmMaterial} from './farmstead.mjs';
import { addHeadland } from './headland.mjs';
import { createSurfaceCuller } from './visible-surface.mjs';
import { addGroves } from './groves.mjs';
import { addVillage } from './village.mjs';

const sunDisk = `
vec3 solarRadiance(vec3 ray) {
  #ifdef FACET_SUN
  if(dark<.5)return vec3(0.);
  #endif
  float orb=max(0.,dot(ray,solar));
  return (1.-cloud*.88)*mix(vec3(.9,.65,.39),vec3(.54,.68,.95),dark)*
      (pow(orb,350.)*.23+smoothstep(.99979,.99997,orb)*1.25);
}`;

const baseSkyLookup = `
uniform sampler2D noonSky, lowSky;
uniform vec3 solar;
uniform float late, dark, cloud, elapsed;
${sunDisk}
vec3 diffuseSky(vec3 ray) {
  ray=normalize(ray);
  float az=atan(ray.z,ray.x)-atan(solar.z,solar.x);
  float u=fract(.5+az/6.2831853+sin(elapsed*.001)*.003);
  vec2 uv=vec2(u,.5+asin(clamp(ray.y,.006,1.))/3.14159265);
  vec3 noon=texture2D(noonSky,uv).rgb;
  vec3 dusk=texture2D(lowSky,uv).rgb;
  float toward=pow(max(0.,dot(ray,solar)),5.);
  float band=exp(-max(0.,ray.y)*4.);
  dusk=dusk*mix(vec3(.69,.66,.82),vec3(1.04,.79,.62),band)
      + vec3(.60,.20,.046)*band*(.25+.75*toward);
  vec3 col=mix(noon,dusk,late);
  col=mix(col,vec3(dot(col,vec3(.22,.64,.14)))*vec3(.82,.91,1.02),cloud*.72);
  col*=1.-.29*cloud;
  col=mix(col,col*vec3(.045,.075,.16)+vec3(.002,.003,.011),dark);
  return col;
}
vec3 skyRadiance(vec3 ray) {return diffuseSky(ray)+solarRadiance(normalize(ray));}`;

// The diffuse sky and the sea share a slowly changing angular radiance field.
// Keep the compact sun disc analytical so it stays sharp in both reflections
// and the sky. The square-root encoding preserves low night-sky levels on RGBA8.
const sampledSky = `
uniform sampler2D skyField;
uniform vec3 solar;
uniform float late,dark,cloud,elapsed;
${sunDisk}
vec3 skyRadiance(vec3 ray) {
  ray=normalize(ray);
  vec2 uv=vec2(.5+atan(ray.z,ray.x)/6.2831853,
               .5+asin(clamp(ray.y,-1.,1.))/3.14159265);
  vec3 field=texture2D(skyField,uv).rgb;
  return field*field*2.+solarRadiance(ray);
}`;

// Most reflected rays graze the horizon. Squared elevation devotes more of the
// compact field to the lowest part of the sky; the sun disc stays analytical.
const waterSkyLookup = `
uniform sampler2D waterSkyField;
uniform vec3 solar;
uniform float late,dark,cloud,elapsed;
${sunDisk}
vec3 skyRadiance(vec3 ray) {
  ray=normalize(ray);
  vec2 uv=vec2(.5+atan(ray.z,ray.x)/6.2831853,sqrt(clamp(ray.y,0.,1.)));
  vec3 field=texture2D(waterSkyField,uv).rgb;
  return field*field*2.+solarRadiance(ray);
}`;

function skyField(T,renderer,keep,uniforms,skyLookup,waterOnly=false) {
  const target=keep(new T.WebGLRenderTarget(waterOnly?256:768,waterOnly?32:256,{depthBuffer:false,stencilBuffer:false}));
  target.texture.wrapS=T.RepeatWrapping;
  uniforms[waterOnly?'waterSkyField':'skyField']={value:target.texture};
  const pass=new T.Scene(), camera=new T.Camera();
  const mat=keep(new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 skyUV;
      void main(){skyUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 skyUV;
      ${skyLookup}
      void main(){
        float az=(skyUV.x-.5)*6.2831853;
        ${waterOnly?`float height=skyUV.y*skyUV.y, radius=sqrt(1.-height*height);
          vec3 ray=vec3(radius*cos(az),height,radius*sin(az));`:
          `float elev=(skyUV.y-.5)*3.14159265;
          vec3 ray=vec3(cos(elev)*cos(az),sin(elev),cos(elev)*sin(az));`}
        gl_FragColor=vec4(sqrt(max(vec3(0.),diffuseSky(ray))*.5),1.);
      }`
  }));
  const screen=new T.Mesh(keep(new T.PlaneGeometry(2,2)),mat);
  screen.frustumCulled=false;pass.add(screen);
  let at=-Infinity,lastTime,lastCover=-1,lastSources=-1;
  const lastSun=new T.Vector3();
  return (seconds,env)=>{
    const cover=uniforms.cloud.value;
    const sources=uniforms.noonSky.value.version+uniforms.lowSky.value.version+uniforms.cloudField.value.version+(uniforms.summerSky?.value?.version||0)+(uniforms.starVisibility?.value||0);
    if(env.time===lastTime && Math.abs(lastCover-cover)<.04 && lastSources===sources &&
        seconds>=at && seconds-at<(waterOnly?4.5:2.2) && lastSun.distanceToSquared(uniforms.solar.value)<.0001)return;
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try{renderer.render(pass,camera);}finally{renderer.setRenderTarget(previous);}
    at=seconds;lastTime=env.time;lastCover=cover;lastSources=sources;
    lastSun.copy(uniforms.solar.value);
  };
}

function harborSea(skyLookup,baked,facets,wading) {
  // The atlas stores two independent horizontal slopes plus a cellular foam
  // mask. Its mip chain filters out distant ripples without shimmer.
  return `${facets?'#define FACET_SUN 1\n':''}varying float depthM; varying vec3 point;
    uniform sampler2D rippleAtlas, bayFloor, islandCrests;
    uniform float rainfall;
    ${wading?'uniform vec3 footWash[3]; uniform vec3 wader; varying vec4 bedSection;':''}
    uniform vec4 ridgeBounds;
    uniform float ridgeHeight;
    #ifdef FACET_SUN
    uniform sampler2D reefContact;
    uniform vec4 reefBounds;
    uniform vec2 reefRange;
    #endif
    float reflectedIslands(vec3 origin,vec3 ray) {
      if(abs(ray.x)<.18 || ray.y<0. || ray.y>.48)return 0.;
      float range=(ridgeBounds.x+.50*ridgeBounds.y-origin.x)/ray.x;
      if(range<0.)return 0.;
      // Estimate the shore crossing, then refine its range at the actual crest.
      float v=(origin.z+range*ray.z-ridgeBounds.z)/ridgeBounds.w;
      vec4 sampleRidge=texture2D(islandCrests,vec2(v,.5));
      range=(ridgeBounds.x+ridgeBounds.y*sampleRidge.r-origin.x)/ray.x;
      v=(origin.z+range*ray.z-ridgeBounds.z)/ridgeBounds.w;
      if(v<0. || v>1. || range<0.)return 0.;
      sampleRidge=texture2D(islandCrests,vec2(v,.5));
      range=(ridgeBounds.x+ridgeBounds.y*sampleRidge.r-origin.x)/ray.x;
      float top=sampleRidge.g*ridgeHeight, hit=origin.y+range*ray.y;
      float penumbra=20.+min(110.,.025*range);
      float visibility=1.-.76*smoothstep(2300.,6900.,range);
      return visibility*sampleRidge.a*(1.-smoothstep(top-penumbra,top+penumbra,hit))*
             smoothstep(-.002,.021,ray.y);
    }
    uniform vec4 vessel; uniform float vesselUnit;
    float boxHit(vec3 origin,vec3 direction,vec3 center,vec3 radius) {
      vec3 inv=sign(direction)/max(abs(direction),vec3(.0001));
      vec3 a=(center-radius-origin)*inv,b=(center+radius-origin)*inv;
      vec3 lo=min(a,b),hi=max(a,b);
      float near=max(lo.x,max(lo.y,lo.z)),far=min(hi.x,min(hi.y,hi.z));
      return far>=max(.0,near)?max(.001,near):1.e4;
    }
    uniform vec2 gust; uniform float surf;
    ${wading&&facets?capeReflectionGLSL:''}
    ${skyLookup}
    ${swashShape}
    void main() {
      vec3 eye=normalize(cameraPosition-point);
      float dist=distance(cameraPosition,point);
      float reach=1.-smoothstep(950.,5300.,dist);
      vec2 wind=normalize(gust+vec2(.54,.23));
      vec2 uv=point.xz*.006;
      vec3 wave=texture2D(rippleAtlas,uv+elapsed*(wind*.017+vec2(.007,0.))).rgb;
      vec2 slope=wave.rg-.5;
      float pawRing=0.;
      ${wading?`
      if(dist<800. && elapsed-footWash[0].z<1.45 && distance(point.xz,footWash[0].xy)<190.){
        for(int i=0;i<3;i++){
          float age=elapsed-footWash[i].z;
          if(age<0. || age>1.45)continue;
          vec2 foot=point.xz-footWash[i].xy;
          float radius=length(foot),band=(radius-5.-age*34.)*.27;
          float pulse=exp(-band*band)*(1.-smoothstep(.15,1.45,age));
          slope+=foot/max(1.,radius)*band*pulse*.85;
          pawRing+=pulse*(.24+.19*wave.b);
        }
      }`:''}
      float raindrop=0.;
      if(rainfall>.01 && dist<950.){
        // Each raindrop expands within its own world-space cell and dies before
        // crossing its edge. Neighbouring impacts have different phases.
        vec2 dropUV=point.xz*.021;
        vec2 cell=floor(dropUV);
        vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
        vec2 offset=fract(dropUV)-(.27+.46*seed.xy);
        float radius=length(offset), age=fract(elapsed*(.62+.43*seed.y)+seed.z);
        float band=(radius-.24*age)*29.;
        raindrop=(1.-smoothstep(.58,1.,age))*exp(-band*band)*
                 smoothstep(.035,.17,age)*rainfall*(1.-smoothstep(470.,950.,dist));
        slope+=.62*raindrop*band*offset/max(.003,radius);
      }
      ${baked ? '' : `
        vec2 counter=vec2(uv.y*.77+uv.x*.39,uv.x*-.77+uv.y*.39);
        slope+=.66*(texture2D(rippleAtlas,counter*1.87-elapsed*.020*wind).rg-.5);
      `}
      // Broad, crossing swell tilts the short capillary ripples into small
      // windward facets; the distant surface stays quiet under mip filtering.
      vec2 weathered=texture2D(bayFloor,point.xz*.00079+elapsed*vec2(.0007,-.0005)).rb;
      vec2 swell=sin(vec2(dot(point.xz,vec2(.014,.005)) + elapsed*.68,
                           dot(point.xz,vec2(-.006,.017)) - elapsed*.87)
                           + weathered*7.);
      ${wading?`// Incoming swells turn parallel to the changing shoreline and steepen
      // above the sandy shelf. Open sea keeps the original swell and sunset.
      float shoaling=(1.-smoothstep(85.,385.,depthM))*smoothstep(-18.,45.,depthM)
                     *(1.-smoothstep(390.,2100.,dist));
      float phase=.076*depthM+.0055*point.z+elapsed*1.58+1.65*sin(.016*point.z-elapsed*.23)+5.*weathered.y;
      float shoulder=cos(phase)-.32*cos(2.*phase+.75);
      slope+=vec2(.19,-.044)*shoaling*shoulder*(.71+.29*swell.y);
      `:''}
      float swellReach=1.-smoothstep(220.,2600.,dist);
      vec3 n=normalize(vec3((slope.x*.43+(.019*swell.x+.015*swell.y)*swellReach)*reach,
                            1.,(slope.y*.31+.020*swell.y*swellReach)*reach));
      vec3 reflected=reflect(-eye,n);
      float grazing=1.-clamp(dot(n,eye),.0,1.);
      float fr=.025+.83*pow(grazing,4.);
      vec3 sea=vec3(.011,.185,.223);
      vec3 bedData=vec3(.5);
      ${wading&&facets?'vec4 capeBed=capeWaterColumn(point.xz);':''}
      // Pale sediment tongues run out between the submerged olive ledges.
      // Refracted sunlight stays attached to the floor, with a small oscillation
      // driven by the surface; it fades with depth, clouds and nightfall.
      if(depthM<550.){
        ${wading?`// depthM measures the oblique survey strip along X, not water depth.
        // The soundings come from the same inclined sand on which the feet land.
        float width=max(0.,depthM);
        float height= width<48. ? mix(bedSection.x,bedSection.y,width/48.) :
          width<144. ? mix(bedSection.y,bedSection.z,(width-48.)/96.) :
          mix(bedSection.z,bedSection.w,clamp((width-144.)/192.,0.,1.));
        vec3 through=refract(-eye,n,.75188);
        float pathLength=height/max(.45,-through.y);
        vec2 floorPoint=point.xz+through.xz*pathLength;
        `:'vec2 floorPoint=point.xz;'}
        vec2 floorUV=vec2(.0015*floorPoint.x+.00032*floorPoint.y,.00122*floorPoint.y-.0004*floorPoint.x);
        bedData=texture2D(bayFloor,floorUV).rgb;
        float rock=smoothstep(.48,.76,bedData.r+.055*(wave.b-.5));
        vec3 bottom=mix(vec3(.63,.552,.35),vec3(.105,.18,.124),rock);
        vec2 rayUV=floorPoint*.0027+slope*.033+vec2(elapsed*.0026,-elapsed*.0011);
        ${wading?`rayUV+=swell*.032+vec2(wave.g,-wave.r)*.047+(bedData.rb-.5)*.062;`:''}
        float caustic=texture2D(bayFloor,rayUV).g;
        ${wading?`// Sand waves and their fine lee shadows remain fixed to the bed. The
        // light net travels across them independently as waves turn overhead.
        float flank=dot(floorPoint,vec2(.087,.039))+7.3*bedData.b;
        float ripple=.5+.5*sin(flank+.65*sin(flank*.51+bedData.r*4.));
        float rippledSand=(1.-rock)*(1.-smoothstep(330.,940.,dist));
        bottom*=1.+.22*(ripple-.48)*rippledSand;
        float sunlit=(1.-.90*cloud)*(1.-dark)*(.45+.55*clamp(solar.y,0.,1.));
        float focusing=smoothstep(.20,.71,wave.b*.67+bedData.b*.38+.13*swell.y);
        bottom+=vec3(.24,.27,.16)*caustic*sunlit*(.20+.80*focusing)*(.56+.44*ripple);
        // Red light disappears before blue/green. A deep side of a cove can
        // read cool right beside a bright sandbar at the same X coordinate.
        vec3 transmission=exp(-pathLength*vec3(.024,.013,.010));
        vec3 body=mix(vec3(.022,.345,.315),vec3(.010,.215,.240),smoothstep(22.,119.,pathLength));
        ${facets?`// Wet slabs replace sand only where the baked solid actually rises
        // above the sandy bottom and its top remains below the water surface.
        float rockTop=-80.+640.*capeBed.g;
        float rockFloor=(1.-step(capeBed.g,capeBed.r))*smoothstep(-height,-height+8.,rockTop)
          *(1.-smoothstep(-2.,3.,rockTop));
        vec3 submerged=mix(vec3(.15,.20,.14),vec3(.39,.35,.24),capeBed.a)*(.81+.32*bedData.b);
        bottom=mix(bottom,submerged,.78*rockFloor);
        transmission=mix(transmission,exp(-max(0.,2.2-rockTop)/max(.45,-through.y)*vec3(.024,.013,.010)),rockFloor);
        `:''}
        vec3 floorColor=mix(body,bottom,transmission);
        `:`bottom+=vec3(.27,.31,.19)*caustic*(1.-cloud*.86)*(1.-dark);
        float pool=smoothstep(-8.,480.,depthM+22.*(bedData.b-.5));
        vec3 lagoon=mix(vec3(.038,.44,.38),vec3(.015,.27,.276),pool);
        vec3 floorColor=mix(bottom,lagoon,.29+.71*smoothstep(-8.,284.,depthM));`}
        sea=mix(floorColor,sea,smoothstep(170.,550.,depthM));
      }
      sea=mix(sea,vec3(.006,.087,.126),smoothstep(430.,1800.,depthM));
      ${wading&&facets?`// Sky is occluded above the tunnel, but the open sea seen through
      // it keeps its own brightness. This touches transmitted light only.
      float vault=smoothstep(.15,.25,capeBed.r)*smoothstep(.017,.09,capeBed.g-capeBed.r);
      sea*=mix(vec3(1.),vec3(.53,.77,.81),vault*(.58+.33*max(0.,solar.y)));`:''}
      sea*=1.-.90*dark; sea*=1.-.26*cloud;
      vec3 horizon=mix(mix(vec3(.51,.71,.79),vec3(1.35,.65,.32),late),
        vec3(.047,.060,.084),dark);
      vec3 refl=${baked?'horizon': 'skyRadiance(vec3(reflected.x,max(.008,reflected.y),reflected.z))'};
      // A distant patch covers many differently tilted facets. Integrate the
      // broad, azimuth-dependent skylight there instead of reflecting every
      // saturated cloud band with mirror sharpness.
      float towardSun=max(0.,dot(normalize(reflected.xz+.00001),normalize(solar.xz+.00001)));
      vec3 roughDusk=mix(vec3(.285,.35,.48),vec3(.95,.62,.43),towardSun*towardSun);
      vec3 roughSky=mix(mix(vec3(.37,.58,.66),roughDusk,late),vec3(.018,.032,.061),dark);
      refl=mix(refl,roughSky,.60*smoothstep(280.,2750.,dist));
      float hills=reflectedIslands(point,reflected);
      vec3 islandTone=mix(mix(vec3(.12,.27,.27),vec3(.26,.235,.25),late),
                          vec3(.012,.018,.031),dark);
      // Distant terrain reaches the water through the same warm haze as its
      // visible peaks. Small tilted facets interrupt its shadowed reflection.
      float facet=mix(.53,1.,smoothstep(.20,.77,wave.r+.22*weathered.y));
      refl=mix(refl,mix(roughSky*.73,islandTone,.45),hills*facet*.48);
      ${wading&&facets?`
      // Daylight over the limestone meets sea-blue shade under the span.
      // This reflection travels across ripples; the actual sky remains in
      // the aperture. Crossing vessels are composited over it below.
      vec2 cape=reflectionAtCape(point,reflected);
      vec3 stone=mix(vec3(.09,.106,.102),vec3(.43,.382,.299),cape.y);
      stone*=mix(vec3(1.),vec3(1.24,.90,.73),late*(1.-cloud));
      stone*=1.-.80*dark;
      refl=mix(refl,stone,cape.x*(.71+.20*facet));`:''}
      // Approximate the actual sailing hull's reflection with the same local
      // dimensions as the 3D vessel. Its wake breaks up the edges naturally.
      vec2 delta=(point.xz-vessel.xy)/vesselUnit;
      vec2 forward=vessel.zw,right=vec2(forward.y,-forward.x);
      vec3 shipSpace=vec3(dot(delta,right),.025,dot(delta,forward));
      float skirt=length(shipSpace.xz/vec2(1.52,4.05));
      float hullShade=(1.-smoothstep(.82,1.47,skirt));
      sea*=1.-.44*hullShade;
      float sunVisibility=1.-.85*hullShade;
      ${wading&&facets?'sunVisibility*=1.-.83*cape.x;':''}
      ${baked ? '' : `
        if(length(delta)<22. && reflected.y>0.){
          vec3 ray=vec3(dot(reflected.xz,right),reflected.y,dot(reflected.xz,forward));
          float hull=boxHit(shipSpace,ray,vec3(0.,.25,.06),vec3(1.21,.24,3.71));
          float cabin=boxHit(shipSpace,ray,vec3(0.,1.20,-1.23),vec3(.97,.69,1.47));
          float bridge=boxHit(shipSpace,ray,vec3(0.,2.36,-1.67),vec3(.80,.42,.875));
          float closest=min(hull,min(cabin,bridge));
          if(closest<27.){
            vec3 hit=shipSpace+closest*ray;
            vec3 paint=vec3(.046,.098,.106);
            if(closest!=hull){
              float glass=step(.24,fract((hit.z+hit.x)*1.92))*
                (1.-smoothstep(.23,.30,abs(hit.y-(closest==cabin?1.37:2.38))));
              paint=mix(vec3(.56,.47,.36),vec3(.077,.145,.147),glass);
            }
            #ifdef FACET_SUN
            // Portions of the unresolved hull reflection sparkle through other
            // tilted facets. Keep its registration underneath the actual ship.
            float reflectedHull=.19+.52*smoothstep(.21,.80,wave.r+.17*swell.x);
            vec3 hullPaint=mix(paint*.72,roughSky*.65,.18);
            refl=mix(refl,hullPaint*(1.-dark*.85),reflectedHull);
            sunVisibility*=1.-.85*reflectedHull;
            #else
            refl=mix(refl,paint*(1.-dark*.85),.82);
            #endif
          }
        }`}
      vec3 col=mix(sea,refl,fr*.86)+vec3(.04,.058,.066)*raindrop*(1.-.88*dark);
      ${wading&&facets?`// Foam clings to the actual exposed toes and recedes into the bay.
      // The clear water and fish under the high arch remain free of shore foam.
      float footFoam=foamAtCape(capeBed.b*75.,wave.b,.55*swell.x+.45*swell.y);
      col=mix(col,mix(vec3(.77,.82,.73),vec3(.055,.080,.085),dark),footFoam*.79);`:''}
      #ifdef FACET_SUN
      // Short wind waves ride the long swell; only the suitably tilted faces
      // show the sun. Integrate unresolved faces into a muted far-field glow.
      vec2 sunDir=normalize(solar.xz+vec2(.00001));
      vec2 facing=-normalize(eye.xz+vec2(.00001));
      float bearing=dot(facing,vec2(-sunDir.y,sunDir.x));
      vec2 onshore=normalize(vec2(.85,.22)+.30*wind);
      float lateral=dot(point.xz,vec2(-onshore.y,onshore.x));
      float wavePhase=dot(point.xz,onshore)*.145+elapsed*1.73
        +1.32*sin(lateral*.034+elapsed*.28)+weathered.y*5.;
      float footprint=fwidth(wavePhase);
      // Derivatives are evaluated with all neighbouring fragments participating.
      // Outside the sun-facing sector the lobe is already below display precision.
      if(dark<.99 && abs(bearing)<.57 && dot(sunDir,facing)>.72){
        float resolved=1.-smoothstep(.36,1.94,footprint);
        float glints=.19;
        if(resolved>0.){
          float crossing=dot(point.xz,vec2(-.038,.078))-elapsed*1.25+weathered.x*6.;
          float facets=sin(crossing);
          float facetTilt=.31*dot(slope,sunDir)+.072*cos(wavePhase)+.058*facets+.041*swell.x;
          float mismatch=facetTilt-.50*(eye.y-solar.y);
          float roughness=.030+.011*min(1.,length(gust))+min(.021,.017*footprint);
          float sparkle=exp(-mismatch*mismatch/(roughness*roughness));
          float cluster=smoothstep(.24,.74,wave.r+.22*facets+.12*swell.y);
          glints=mix(glints,sparkle*(.18+.82*cluster),resolved);
        }
        float spread=.077+.065*clamp(eye.y,0.,1.)+.042*weathered.x;
        float skew=bearing-resolved*(.041*swell.y+.075*slope.y);
        float elevation=eye.y-solar.y;
        float path=exp(-skew*skew/(spread*spread)-6.5*elevation*elevation);
        vec3 skylit=mix(vec3(.92,.86,.68),vec3(1.32,.60,.19),late);
        ${wading?`// At low sun the unresolved facets join into a narrow copper
        // path beneath the disc. Nearer swells break that path into flashes.
        float core=exp(-skew*skew/(spread*spread*.36)-4.4*elevation*elevation);
        float distanceGlow=.23+.77*smoothstep(520.,2700.,dist);
        vec3 glimmer=skylit*(.052+glints*1.20)*path+
          vec3(1.45,.69,.26)*late*core*(.055+.16*distanceGlow)*(.65+.35*wave.r);
        col+=glimmer*sunVisibility*(1.-.94*cloud)*(1.-dark)*(1.-.86*hills);`:
        `col+=skylit*(.052+glints*1.20)*path*sunVisibility*(1.-.94*cloud)*(1.-dark)*(1.-.86*hills);`}
      }
      #else
      vec3 halfAngle=normalize(eye+solar);
      float spec=pow(max(0.,dot(halfAngle,n)),270.);
      col+=vec3(1.76,1.02,.44)*spec*(1.-.88*cloud)*(1.-dark)*(1.-.78*hills);
      #endif
      float coverage=1.;
      #ifndef OFFSHORE
      // Curving wavelets break over exposed outcrops first. On a protected
      // sandbar they dissolve into a thinner wash; gaps separate the crests.
      float exposure=smoothstep(.24,.75,bedData.b);
      float drift=elapsed*.0029;
      vec2 coastUV=vec2(point.z*.00111+drift,point.z*.00031-drift*.4);
      vec2 pocket=texture2D(bayFloor,coastUV+vec2(.26,.41)).br;
      // The water runs up the sloping sand along short, oblique arcs. A quiet
      // lee separates the breaking sections; the crest does not span the bay.
      float along=point.z;
      vec3 front=swashFront(along,elapsed,surf,pocket,exposure);
      float inlet=front.z;
      float lip=depthM+front.x,uprush=front.y;
      float film=smoothstep(-8.,6.,lip);
      vec2 frothUV=vec2(point.x*.010+along*.0027,along*.009)
          +vec2(elapsed*.014,elapsed*-.004)+slope*.11;
      ${wading?`// The lace stretches back from the wash in thinner, broken fingers.
      float drainage=smoothstep(0.,22.,lip)*(1.-smoothstep(28.,99.,lip))*(.5-.5*uprush);
      frothUV+=vec2(-.16,.037)*drainage+vec2(.039*swell.x,.033*swell.y);`:''}
      float cells=texture2D(bayFloor,frothUV).g;
      float lace=smoothstep(.20,.65,wave.b+.28*cells);
      float tongue=smoothstep(-.83,.56,inlet+.51*swell.x);
      float leading=(1.-smoothstep(1.5,7.+6.*tongue,abs(lip)))*(.42+.57*lace)*(.28+.72*tongue);
      float trail=exp(-max(lip,0.)*.070)*smoothstep(1.,7.,lip)*(.14+.68*cells)*lace;
      float alongPhase=along*.0092+elapsed*.51+4.7*pocket.y;
      float arc=sin(alongPhase);
      #ifdef FACET_SUN
      // Water moves shoreward as each packet shoals. Its leading face is
      // steep; foam drains through the gaps on the seaward side afterward.
      float age=fract(elapsed*.139+along*.00073+.41*pocket.y);
      float packet=smoothstep(.0,.14,age)*(1.-smoothstep(.82,1.,age));
      float crest=depthM-mix(112.,8.,age)-13.*arc-9.*inlet;
      float reefBreak=smoothstep(.20,.84,pocket.x*.50+.36*cos(alongPhase*.63)+.47*exposure);
      float face=exp(-abs(crest)*.095)*(.63+.37*lace);
      float backwash=smoothstep(-4.,5.,crest)*exp(-abs(crest)*.050)*(.18+.64*cells)*lace;
      float froth=max(leading+trail,(face+backwash)*packet*(.27+.70*reefBreak));
      ${wading?`float threads=smoothstep(.18,.68,cells)*(.4+.6*wave.b);
      froth+=drainage*threads*(.60+.17*exposure);
      froth*=mix(.79,1.09,smoothstep(.24,.78,wave.b+.36*cells));`:''}
      // A thin sheet carries the sand colour between the lace at its lip and
      // the darker wet strand. It deepens into the blue-green trough behind it.
      float waterSheet=smoothstep(3.,40.,lip)*(1.-smoothstep(73.,164.,depthM));
      float trough=smoothstep(-42.,-9.,crest)*(1.-smoothstep(-9.,-1.,crest))*packet;
      vec3 shallowBody=mix(vec3(.13,.47,.40),vec3(.036,.24,.225),trough);
      col=mix(col,shallowBody*(1.-.89*dark),waterSheet*(.15+.25*trough)*(1.-.42*cloud));
      #else
      float breaker=depthM-43.-19.*pocket.x-21.*arc-11.*sin(alongPhase*1.75+.82);
      float breaking=smoothstep(-.25,.59,cos(alongPhase)+.28*swell.x);
      float curl=(1.-smoothstep(2.,12.+5.*breaking,abs(breaker)))*breaking*(.56+.43*lace);
      float spill=smoothstep(-25.,-3.,breaker)*(1.-smoothstep(-3.,4.,breaker))
        *breaking*(.21+.38*cells)*lace;
      float froth=max(leading+trail,curl+spill);
      #endif
      vec3 wetFoam=mix(mix(vec3(.99,1.,.92),vec3(.90,.79,.68),late*.52),vec3(.091,.135,.17),dark);
      col=mix(col,wetFoam*(1.-.16*cloud),min(.95,froth));
      // A clear receding film lingers landward of the last white edge.
      float recede=(1.-film)*smoothstep(-33.,-12.,lip)*(.11+.13*(1.-uprush)*.5);
      coverage=recede+film*mix(.38,1.,smoothstep(-5.,130.,depthM));
      coverage=mix(coverage,.96,clamp(froth*1.2,0.,1.));
      #endif
      #ifdef FACET_SUN
      // The wash wraps the real, irregular waterline. A pulse breaks white on
      // its exposed face, then falls back through the sheltered channels.
      vec2 reefUV=(point.xz-reefBounds.xy)/reefBounds.zw;
      if(all(greaterThan(reefUV,vec2(0.))) && all(lessThan(reefUV,vec2(1.)))){
        vec2 edge=texture2D(reefContact,reefUV).rg;
        // Three local samples through the baked height field catch the dark
        // reflection on the camera side, including when the player turns.
        float rayLength=min(125.,30./max(.21,reflected.y)),hit=0.;
        for(int stepIndex=0;stepIndex<3;stepIndex++){
          float travel=rayLength*(float(stepIndex)+.44)/3.;
          vec2 rayUV=reefUV+reflected.xz*travel/reefBounds.zw;
          float stone=48.*texture2D(reefContact,rayUV).b;
          hit=max(hit,smoothstep(.8,5.6,stone-travel*max(.04,reflected.y)));
        }
        vec3 seaStone=mix(vec3(.064,.092,.092),vec3(.11,.092,.085),late)*(1.-.88*dark);
        col=mix(col,seaStone,hit*(.39+.21*wave.r)*(1.-.42*clamp(eye.y,0.,1.)));
        float shore=edge.r*reefRange.y-reefRange.x;
        float run=clamp(.51+.37*surf+.18*sin(elapsed*.78+point.z*.021),0.,1.);
        float slip=1.4+9.*run+2.1*swell.x+1.6*slope.x;
        float white=exp(-abs(shore-slip)*.17);
        float drain=(1.-smoothstep(3.,28.,shore))*smoothstep(-2.,8.,shore);
        float lace=smoothstep(.17,.77,wave.b+.7*abs(slope.x)+.15*swell.x);
        float scatter=(white*(.56+.64*run)+.45*drain*lace)*(.49+.62*edge.g)*(.43+.61*lace);
        vec3 light=mix(mix(vec3(.88,.98,.90),vec3(1.04,.84,.66),late*.57),vec3(.065,.105,.14),dark);
        col*=1.-.21*step(.001,edge.r)*(1.-smoothstep(0.,42.,shore))*(.65+.35*edge.g);
        col=mix(col,light*(1.-.21*cloud),min(.91,scatter));
        coverage=mix(coverage,1.,scatter);
      }
      #endif
      float haze=smoothstep(2100.,9700.,dist);
      col=mix(col,horizon,haze*.83);
      ${wading?`
        // Preserve a refracted view of submerged paws and their contact
        // shadow. Sample the sightline where it meets the sand, so the
        // transparent patch follows the actual feet at an oblique camera angle.
        if(wader.z>0. && distance(point.xz,wader.xy)<180.){
          vec2 foot=point.xz-.78*eye.xz*(wader.z/max(.22,eye.y))-wader.xy;
          float clearWater=1.-smoothstep(17.,51.,length(foot));
          coverage*=1.-.44*clearWater;
        }
        col=mix(col,vec3(.79,.92,.85)*(1.-.82*dark),min(.56,pawRing));
      `:''}
      gl_FragColor=vec4(col,coverage);
      #include <colorspace_fragment>
    }`;
}

// A few airborne drops share one draw while a paw is actually landing.
function makeFootSpray(T,scene,keep,uniforms){
  const count=18,positions=new Float32Array(count*3),geom=keep(new T.BufferGeometry());
  const attribute=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  geom.setAttribute('position',attribute);
  const material=keep(new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{night:uniforms.dark},
    vertexShader:`void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;gl_PointSize=clamp(490./max(1.,-p.z),1.,3.);}`,
    fragmentShader:`uniform float night;void main(){float r=length(gl_PointCoord-.5);
      if(r>.5)discard;gl_FragColor=vec4(mix(vec3(.78,.93,.92),vec3(.30,.42,.49),night),.80*(1.-smoothstep(.17,.5,r)));
      #include <colorspace_fragment>
    }`
  }));
  const drops=new T.Points(geom,material);drops.name='strand:wading-spray';drops.frustumCulled=false;
  drops.visible=false;drops.renderOrder=1100;scene.add(drops);
  return now=>{
    let n=0;
    for(const mark of uniforms.footWash.value){
      const age=now-mark.z;
      if(age<0 || age>.39)continue;
      for(let j=0;j<6;j++){
        const angle=j*2.39996+mark.x*.13,velocity=48+18*Math.sin(angle*1.6);
        const y=3+age*(velocity-age*151);
        if(y<3)continue;
        const r=3+age*(24+j*3);
        attribute.setXYZ(n++,mark.x+r*Math.cos(angle),y,mark.y+r*Math.sin(angle));
      }
    }
    drops.visible=n>0;
    if(n){attribute.needsUpdate=true;geom.setDrawRange(0,n);}
  };
}

export function composeCoast(T,scene,world,M,terr,keep,objects,ferry,atmosphere,renderer,headlandCache) {
  const harborLife=!!world.harbour?.artStudy?.harborLife;
  const options=new URLSearchParams(globalThis.location?.search);
  const baked=harborLife && options.get('coastLight')==='baked';
  const skyLookup=harborLife ? baseSkyLookup
    .replace('uniform sampler2D noonSky, lowSky;', 'uniform sampler2D noonSky, lowSky, cloudField, summerSky; uniform float sunsetWarm, starVisibility;')
    .replace('vec3 col=mix(noon,dusk,late);', `
    float high=smoothstep(.025,.44,ray.y);
    float sunward=smoothstep(-.75,.96,dot(normalize(ray.xz+.00001),normalize(solar.xz+.00001)));
    vec3 warm=mix(vec3(.83,.32,.13),vec3(1.75,.60,.16),sunward);
    vec3 violet=mix(vec3(.30,.17,.32),vec3(.21,.25,.48),high);
    vec3 duskGradient=mix(warm,violet,smoothstep(.015,.28,ray.y));
    float cloudTone=dot(dusk,vec3(.24,.62,.14));
    dusk=mix(duskGradient,dusk,.27+high*.20)*(.92+.14*min(1.,cloudTone));
    vec2 cloudUV=vec2(az/6.2831853+.662+elapsed*.00085,
      .19+.46*asin(clamp(ray.y,-.99,1.)) + .027*sin(az+1.));
    vec3 cloudData=texture2D(cloudField,cloudUV).rgb;
    float cloudBody=smoothstep(.18,.90,cloudData.r)*smoothstep(-.01,.15,ray.y);
    vec3 cloudShade=mix(vec3(.48,.29,.29),vec3(.72,.47,.43),sunward);
    vec3 fringe=vec3(1.25,.78,.53)*(.65+.55*sunward);
    vec3 eveningCloud=mix(cloudShade,fringe,smoothstep(.33,.72,cloudData.g));
    dusk=mix(dusk,eveningCloud,cloudBody*(.54+.24*cloud));
    noon=mix(noon,mix(vec3(.46,.54,.61),vec3(.92,.92,.84),cloudData.g),cloudBody*.30);
    // Sunset turns from peach near the disc to rose and then cool indigo
    // overhead. Water samples this same directional radiance.
    float belt=exp(-pow((ray.y-.14)*7.0,2.));
    float zenith=smoothstep(.05,.31,ray.y);
    vec3 twilight=dusk*mix(vec3(1.05,.69,.52),vec3(.48,.53,.87),zenith);
    twilight+=vec3(.16,.022,.051)*belt*(.30+.70*sunward);
    // The horizon glows around the real sun. The rest of the bay keeps a cool skylight.
    float glow=pow(max(0.,dot(ray,solar)),16.)*exp(-max(0.,ray.y)*9.);
    twilight+=vec3(.58,.24,.04)*glow;
    dusk=mix(dusk,twilight,sunsetWarm*(1.-.65*cloud));
    vec3 col=mix(noon,dusk,late);`)
    .replace('  return col;', `
      if(dark>.01 && starVisibility>.001){
        // Stars stay fixed as clouds drift. The moon and low atmospheric haze
        // wash the band out towards the horizon, also in the water's sky field.
        vec2 equatorial=vec2(.5+atan(ray.z,ray.x)/6.2831853,asin(clamp(ray.y,0.,1.))/1.5707963);
        vec3 nightField=texture2D(summerSky,equatorial).rgb;
        float clear=starVisibility*(1.-cloudBody*.92)*(1.-.90*cloud)*smoothstep(.015,.22,ray.y);
        clear*=1.-.77*pow(max(0.,dot(ray,solar)),8.);
        col+=clear*(nightField.r*vec3(.039,.044,.069)+nightField.g*vec3(.008,.014,.027)
          +pow(nightField.b,1.2)*vec3(.51,.60,.72));
      }
      return col;`) : baseSkyLookup;
  const loader=new T.TextureLoader();
  function image(url,isColor,repeat=false){
    const texture=keep(loader.load(url.href));
    if(isColor)texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=T.RepeatWrapping;
    if(repeat)texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=2;
    return texture;
  }
  const uniforms={
    noonSky:{value:image(new URL('./surfaces/day.webp',import.meta.url),true)},
    lowSky:{value:image(new URL('./surfaces/sunset.webp',import.meta.url),true)},
    solar:{value:new T.Vector3(-.89,.16,-.43).normalize()},
    late:{value:1},dark:{value:0},cloud:{value:0},elapsed:atmosphere.clock,
    gust:atmosphere.wind,surf:atmosphere.pulse
  };
  if(harborLife){
    uniforms.sunsetWarm={value:0};
    uniforms.starVisibility={value:0};
    uniforms.summerSky={value:null};
    uniforms.rainfall={value:0};
    if(world.harbour.artStudy.coastLiving){
      uniforms.footWash={value:Array.from({length:3},()=>new T.Vector3(0,0,-1000))};
      uniforms.wader={value:new T.Vector3(0,0,0)};
    }
    uniforms.vessel={value:new T.Vector4(1e7,1e7,0,1)};
    uniforms.vesselUnit={value:M.ACTOR_SIZE};
    uniforms.bayFloor={value:image(new URL('./surfaces/bay-floor.webp',import.meta.url),false,true)};
    uniforms.rippleAtlas={value:image(new URL('./surfaces/tidal-ripples.webp',import.meta.url),false,true)};
    uniforms.cloudField={value:image(new URL('./surfaces/cirrus-field.webp',import.meta.url),false,true)};
  }
  if(harborLife && world.hinterland){
    const texture=image(new URL('./surfaces/reef-contact.webp',import.meta.url),false);
    texture.wrapS=T.ClampToEdgeWrapping;
    texture.flipY=false;
    texture.generateMipmaps=false;
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.anisotropy=1;
    const side=world.terrain.side,x=M.shoreX(world,marketTransect);
    const [left,back,width,depth]=reefGrid;
    if(world.harbour.artStudy.coastLiving){
      const grid=image(new URL('./surfaces/cape-irradiance.webp',import.meta.url),false);
      grid.minFilter=grid.magFilter=T.NearestFilter;grid.generateMipmaps=false;
      grid.wrapS=grid.wrapT=T.ClampToEdgeWrapping;grid.flipY=false;grid.anisotropy=1;
      const elevation=image(new URL('./surfaces/cape-reflection.webp',import.meta.url),false);
      elevation.minFilter=elevation.magFilter=T.LinearFilter;elevation.generateMipmaps=false;
      elevation.wrapS=elevation.wrapT=T.ClampToEdgeWrapping;elevation.flipY=false;elevation.anisotropy=1;
      uniforms.capeIrradiance={value:grid};uniforms.capeElevation={value:elevation};uniforms.capeSurveyActive={value:0};
    }
    uniforms.reefContact={value:texture};
    uniforms.reefBounds={value:new T.Vector4(x-side*left,back,-side*width,depth)};
    uniforms.reefRange={value:new T.Vector2(14,64)};
  }
  const cacheSky=harborLife && renderer?.isWebGLRenderer && options.get('coastSky')==='atlas';
  const refreshSky=cacheSky ? skyField(T,renderer,keep,uniforms,skyLookup) : null;
  const visibleSky=refreshSky ? sampledSky : skyLookup;
  const cacheReflections=harborLife && !baked && !refreshSky && renderer?.isWebGLRenderer &&
    options.get('coastReflection')!=='direct';
  const refreshWaterSky=cacheReflections ? skyField(T,renderer,keep,uniforms,skyLookup,true) : null;
  const reflectedSky=refreshWaterSky ? waterSkyLookup : visibleSky;
  if(world.hinterland?.lift)uniforms.liftAltitude={value:0};
  if(world.hinterland){
    uniforms.ridgeHaze={value:scene.fog?.color || new T.Color('#b3bac3')};
    uniforms.ridgeSkyMix={value:0};
  }
  const sky=new T.Mesh(keep(new T.SphereGeometry(10300,40,16)),keep(new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,depthTest:harborLife,
    vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        ${harborLife?'gl_Position.z=gl_Position.w;':''}}`,
    fragmentShader:`varying vec3 ray; ${visibleSky}
      ${world.hinterland?'uniform vec3 ridgeHaze; uniform float ridgeSkyMix;':''}
      ${world.hinterland?.lift?'uniform float liftAltitude;':''}
      void main(){vec3 color=skyRadiance(ray);
      ${world.hinterland?'color=mix(color,ridgeHaze,ridgeSkyMix*(1.-smoothstep(.014,.16,normalize(ray).y)));':''}
      ${world.hinterland?.lift?`
        if(liftAltitude>.001){
          vec3 d=normalize(ray);
          vec3 cell=floor(d*530.);
          float field=fract(sin(dot(cell,vec3(31.3,47.17,9.87)))*15973.32);
          vec3 offset=fract(d*530.)-.5;
          float stars=smoothstep(.974,1.,field)*(1.-smoothstep(.075,.34,length(offset)));
          stars*=(.26+.25*late+.49*dark)*(1.-.96*cloud);
          vec3 band=mix(mix(vec3(.33,.52,.68),vec3(.41,.37,.54),late),vec3(.075,.065,.15),dark);
          vec3 pole=mix(mix(vec3(.06,.14,.27),vec3(.032,.052,.128),late),vec3(.009,.015,.045),dark);
          vec3 twilight=mix(band,pole,smoothstep(-.14,.64,d.y));
          twilight=mix(twilight,color,cloud*.56);
          color=mix(color,twilight+vec3(.84,.84,.96)*stars*smoothstep(-.12,.22,d.y),liftAltitude*.94);
          color=mix(color,ridgeHaze,(1.-smoothstep(-.29,.085,d.y))*liftAltitude);
        }
      `:''}
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
      }`
  })));
  sky.frustumCulled=false;// The far-depth sky shades only unoccupied pixels after opaque terrain
  // and buildings. Transparent water and foliage overlays still follow it.
  sky.renderOrder=harborLife?1000:-100;scene.add(sky);
  // Photographic sand colour and detail normals follow world coordinates, with
  // coarser tonal variation baked into the underlying continuous heightfield.
  const terrain=scene.getObjectByName('terrain');
  const strataTexture=terrain && (world.hinterland?.dry || world.hinterland?.lift) ?
    image(new URL('./surfaces/limestone-grain.webp',import.meta.url),false,true):null;
  if(terrain){
    const albedo=image(new URL('./surfaces/sand.webp',import.meta.url),true,true);
    const normal=baked?null:image(new URL('./surfaces/sand-normal.webp',import.meta.url),false,true);
    albedo.repeat.setScalar(1.7);normal?.repeat.copy(albedo.repeat);
    // The original ground colours already contain the sand albedo. Keep
    // their variation, while letting the photographed sand supply its hue.
    const colors=terrain.geometry.getAttribute('color');
    for(let i=0;i<colors.count;i++){
      const lum=.22*colors.getX(i)+.70*colors.getY(i)+.08*colors.getZ(i);
      colors.setXYZ(i,.71+.29*lum,.69+.31*lum,.65+.35*lum);
    }
    colors.needsUpdate=true;
    const surface=terrain.material;surface.map=albedo;surface.color.set('#fff0d5');
    // Lambert uses the existing contact-shadow shader. Upgrade only the response
    // to lighting and retain its uniforms and world-coordinate contact maps.
    const granular=keep(baked ? new T.MeshLambertMaterial({map:albedo,color:'#fff1d9',vertexColors:true}) :
      new T.MeshStandardMaterial({map:albedo,normalMap:normal,normalScale:new T.Vector2(.62,.62),
        color:'#fff1d9',roughness:.91,vertexColors:true}));
    granular.onBeforeCompile=surface.onBeforeCompile;granular.customProgramCacheKey=surface.customProgramCacheKey;
    if(harborLife) {
      // The source photograph contains a dark brown mineral mixture. Reuse its
      // pore and ripple detail but grade dry quartz sand and wet sand separately.
      const shoreFade=new Float32Array(colors.count);
      const pos=terrain.geometry.getAttribute('position');
      for(let i=0;i<pos.count;i++)
        shoreFade[i]=Math.max(0,pos.getX(i)-M.shoreX(world,-pos.getZ(i)));
      terrain.geometry.setAttribute('shoreInland',new T.BufferAttribute(shoreFade,1));
      if(world.hinterland){
        const inlandTint=new Float32Array(colors.count*3),alpine=new Float32Array(colors.count*2),urban=new Float32Array(colors.count),dry=world.hinterland.dry?new Float32Array(colors.count*4):null;
        const cartRoad = world.harbour.artStudy.quayRoad || [];
        // A signed trail weight fits in the existing ground vertex field. The
        // coastal lane and upland footpaths do not overlap in world space.
        function roadWear(x,z) {
          let best = Infinity;
          for (const {a,b,len} of cartRoad) {
            if (z<Math.min(a.z,b.z)-105 || z>Math.max(a.z,b.z)+105 ||
                x<Math.min(a.x,b.x)-105 || x>Math.max(a.x,b.x)+105) continue;
            const dx=b.x-a.x,dz=b.z-a.z;
            const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(len*len),0,1);
            best=Math.min(best,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));
          }
          return 1-T.MathUtils.smoothstep(best,34,96);
        }
        for(let i=0;i<colors.count;i++){
          const x=pos.getX(i),z=-pos.getZ(i),weight=world.hinterland.mask(x,z);
          const u=x-world.hinterland.dx,v=z-world.hinterland.dz;
          const meadow=.5+.5*Math.tanh((u-70*Math.sin(v/260))/360);
          const trail=weight ? weight*(1-T.MathUtils.smoothstep(terr.segD(x,z),-8,26))
            : cartRoad.length ? -roadWear(x,z) : 0;
          inlandTint.set([weight,meadow,trail],i*3);
          const home=world.hinterland.valley?.weight(x,z)||0;
          urban[i]=(world.hinterland.city?.weight(x,z)||0)*(1-home);
          if(dry){
            const plateau=world.hinterland.dry,w=plateau.weight(x,z);
            if(w)dry.set([w,Math.min(1,plateau.rock(x,z)/65),Math.max(0,1-plateau.riverbed(x,z)/112),pos.getY(i)],i*4);
          }
          if(weight && v>1850 && urban[i]<1){
            const height=world.hinterland.survey.expeditionWetland.rise(u,v);
            const slope=Math.hypot(terr.sample(x+40,z)-terr.sample(x-40,z),terr.sample(x,z+40)-terr.sample(x,z-40))/80;
            const drift=36*Math.sin(v*.006+u*.009)+14*Math.sin(.018*u+.009*v);
            alpine[i*2]=(1-home)*T.MathUtils.smoothstep(height,125,395);
            alpine[i*2+1]=(1-home)*T.MathUtils.smoothstep(height+drift,365,520)*(1-T.MathUtils.smoothstep(slope,.55,1.2));
          }
        }
        if(dry)terrain.geometry.setAttribute('dryCountry',new T.BufferAttribute(dry,4));
        terrain.geometry.setAttribute('urbanLand',new T.BufferAttribute(urban,1));
        terrain.geometry.setAttribute('watershedLand',new T.BufferAttribute(inlandTint,3));
        terrain.geometry.setAttribute('alpineLand',new T.BufferAttribute(alpine,2));
      }
      granular.normalScale?.set(.32,.32);
      const contactPass=surface.onBeforeCompile;
      granular.customProgramCacheKey=()=> 'tidal-harbor-quartz-'+(baked?'baked':'lit')+(world.hinterland?'-watershed':'')+(world.hinterland?.dry?'-plateau':'')+(world.harbour.artStudy.quayRoad?'-quay-road':'');
      granular.onBeforeCompile=(shader,renderer)=>{
        contactPass(shader,renderer);
        shader.vertexShader='attribute float shoreInland; varying float sandInland;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nsandInland=shoreInland;');
        // The opaque-foreground camera can advance its near plane behind a
        // tree. Sand closer than that plane still covers its true screen
        // footprint. Preserve x/y/w and all lighting, without moving the eye
        // or bringing the character closer when skirting a cottage or a palm.
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
          `#include <project_vertex>
           float shoreNear=projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
           if(shoreInland<2350. && shoreNear>20.01 && gl_Position.w>0.)
             gl_Position.z=max(gl_Position.z,-gl_Position.w+.0001);`);
        const tidalBed=world.harbour.artStudy.coastLiving;
        if(tidalBed){
          shader.uniforms.coastRain=uniforms.rainfall;
          shader.uniforms.coastSwash=uniforms.surf;
          shader.vertexShader='varying vec2 seaBedXY;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\nseaBedXY=position.xz;');
          shader.fragmentShader='varying vec2 seaBedXY; uniform float coastRain,coastSwash;\n'+shader.fragmentShader;
          if(!baked)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.53,clamp((1.-smoothstep(4.,72.,sandInland))*.64+coastRain*.23,0.,1.));');
        }
        shader.fragmentShader='varying float sandInland;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            float grit=dot(diffuseColor.rgb,vec3(.27,.59,.14));
            float shell=clamp(.53+1.72*grit,.49,1.12);
            float sandRipple=.5+.5*sin(vMapUv.y*34.+1.52*sin(vMapUv.x*8.7)+vMapUv.x*17.);
            shell*=.966+.050*sandRipple;
            float moisture=1.-smoothstep(7.,104.,sandInland);
            vec3 sand=mix(vec3(.99,.795,.55),vec3(.55,.392,.258),moisture);
            ${tidalBed?`
              // The heavier mineral fraction settles in thin, broken arcs as
              // the swash drains. Keep this contour on the sand underfoot.
              float bend=8.*sin(seaBedXY.y*.019)+4.*sin(seaBedXY.y*.057+seaBedXY.x*.012);
              float runout=sandInland-bend;
              float fringe=1.-smoothstep(1.2,5.5,abs(runout-31.));
              float islands=smoothstep(.31,.81,grit+.17*sin(seaBedXY.y*.041));
              float damp=1.-smoothstep(5.+coastSwash*2.,36.,runout);
              sand*=1.-.105*damp-.079*coastRain;
              sand=mix(sand,vec3(.32,.278,.219),.24*fringe*islands);
            `:''}
            diffuseColor.rgb=sand*shell;
            ${world.hinterland?`
              float fleck=.88+.12*sin(vMapUv.x*4.1+1.9*sin(vMapUv.y*2.8));
              vec3 woodland=mix(vec3(.114,.137,.068),vec3(.206,.28,.112),vWatershed.y)*fleck;
              woodland=mix(woodland,vec3(.32,.235,.137),vWatershed.z*.74);
              vec3 upland=mix(woodland,vec3(.245,.253,.213)*fleck,vAlpine.x);
              upland=mix(upland,vec3(.80,.875,.90),vAlpine.y);
              vec3 verge=mix(vec3(.175,.253,.145),vec3(.31,.345,.175),fleck*.85);
              vec3 street=mix(vec3(.33,.295,.242),vec3(.42,.394,.326),shell);
              upland=mix(upland,mix(verge,street,vWatershed.z),vUrban);
              ${world.hinterland.dry?`
                float ripple=.96+.04*sin(vMapUv.x*52.+vMapUv.y*31.+2.1*sin(vMapUv.y*3.2));
                float mineral=texture2D(leeStone,vMapUv*1.64+vDry.w*vec2(.0008,.0026)).r;
                float inclined=vDry.w*.088+vMapUv.y*1.9+1.7*sin(vMapUv.x*2.);
                float bedding=.92+.08*smoothstep(.41,.79,sin(inclined+.69*sin(inclined*.46))+mineral*.4);
                float flecks=.79+.37*mineral;
                vec3 leeSand=mix(vec3(.58,.373,.196),vec3(.83,.635,.349),ripple*shell);
                vec3 bluff=mix(vec3(.46,.204,.121),vec3(.78,.478,.286),mineral*.65);
                vec3 wash=mix(leeSand,vec3(.59,.474,.352),vDry.z*.84);
                upland=mix(upland,mix(wash,bluff*bedding*flecks,vDry.y),vDry.x);
              `:''}
              ${world.harbour.artStudy.quayRoad?`
                float cartWear=smoothstep(.025,.95,-vWatershed.z+(.5-sandRipple)*.14);
                vec3 wornSand=mix(vec3(.64,.475,.306),vec3(.72,.55,.37),fleck);
                diffuseColor.rgb=mix(diffuseColor.rgb,wornSand*(.66+.37*shell),cartWear);
              `:''}
              diffuseColor.rgb=mix(diffuseColor.rgb,upland*(.70+.37*shell),vWatershed.x);
            `:''}
          `);
        // Quartz grains present small sunward faces above the broad beach plane.
        // Preserve the actual shadowed direct light, with cooler clear-sky fill
        // on dry ground. The existing shadow-map sample is reused by this pass.
        shader.uniforms.sandDusk=uniforms.sunsetWarm;
        shader.uniforms.sandCloud=uniforms.cloud;
        shader.fragmentShader='uniform float sandDusk, sandCloud;\n'+shader.fragmentShader
          .replace('#include <lights_fragment_end>',`
            #include <lights_fragment_end>
            float shoreLight=sandDusk*(1.-sandCloud*.90)
              *(1.-smoothstep(430.,760.,sandInland));
            float dryQuartz=smoothstep(12.,96.,sandInland);
            reflectedLight.directDiffuse*=1.+shoreLight*mix(1.55,2.65,dryQuartz);
            reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.91,.94,.98),shoreLight*dryQuartz);
          `);
        if(world.hinterland)tidalSand(shader,uniforms,baked,tidalBed);
        if(world.hinterland){
          shader.vertexShader='attribute vec3 watershedLand; attribute vec2 alpineLand; attribute float urbanLand; varying vec3 vWatershed; varying vec2 vAlpine; varying float vUrban;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWatershed=watershedLand;vAlpine=alpineLand;vUrban=urbanLand;');
          shader.fragmentShader='varying vec3 vWatershed; varying vec2 vAlpine; varying float vUrban;\n'+shader.fragmentShader;
          if(world.hinterland.dry){
            shader.vertexShader='attribute vec4 dryCountry; varying vec4 vDry;\n'+shader.vertexShader.replace('vUrban=urbanLand;','vUrban=urbanLand;vDry=dryCountry;');
            shader.uniforms.leeStone={value:strataTexture};
            shader.fragmentShader='uniform sampler2D leeStone; varying vec4 vDry;\n'+shader.fragmentShader;
          }
        }
      };
      const wetStrip=scene.getObjectByName('water:wetsand');
      if(wetStrip)wetStrip.visible=false;
    }
    terrain.material=granular;
  }
  const water=scene.getObjectByName('water:sea');
  if(water){
    const g=water.geometry,p=g.attributes.position,d=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i), depth=M.shoreX(world,-z)-x;
      // Allow the wash to thin out over the beach. The old first row ended at
      // the nominal shore, clipping the advancing wave into a hard edge.
      const runup=harborLife && Math.abs(depth)<1 ? 46 : 0;
      if(runup)p.setX(i,x+runup);
      d[i]=depth-runup;
    }
    if(harborLife){p.needsUpdate=true;g.computeBoundingSphere();}
    g.setAttribute('shoreDistance',new T.BufferAttribute(d,1));
    if(uniforms.footWash)soundShallows(T,world,M,g);
    water.material=keep(new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`attribute float shoreDistance; varying float depthM; varying vec3 point;
        ${uniforms.footWash?'attribute vec4 shoreSoundings; varying vec4 bedSection;':''}
        uniform float elapsed,surf;uniform vec2 gust;
        void main(){depthM=shoreDistance;point=position;
          ${uniforms.footWash?'bedSection=shoreSoundings;':''}
          point.x-=surf*10.*exp(-abs(depthM)*.008);
          point.y+=sin(point.x*.009+point.z*.004+elapsed)*(1.+.7*length(gust));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
      fragmentShader:harborLife ? harborSea(reflectedSky,baked,!!world.hinterland,!!uniforms.footWash) : `varying float depthM;varying vec3 point;uniform vec2 gust;uniform float surf;
        ${skyLookup}
        void main(){
          vec2 p=point.xz;
          float t=elapsed; float chop=.64+.3*length(gust);
          float a=sin(p.x*.028+p.y*.013+t*1.3+sin(p.y*.021-t*.48));
          float b=cos(p.y*.059-p.x*.012-t*1.75+cos(p.x*.025+t*.55));
          float c=cos(p.x*.009+p.y*.018+t*.63);
          float atten=1.-smoothstep(1300.,4900.,distance(cameraPosition,point));
          vec3 normal=normalize(vec3((a*.087+c*.044)*chop,1.,(b*.076-c*.03)*chop)*vec3(atten,1.,atten));
          vec3 eye=normalize(cameraPosition-point);
          vec3 bounce=reflect(-eye,normal);bounce.y=max(.006,bounce.y);
          vec3 waterColor=mix(vec3(.07,.58,.47),vec3(.007,.153,.205),smoothstep(0.,510.,depthM));
          waterColor=mix(waterColor,vec3(.005,.060,.115),smoothstep(500.,3600.,depthM));
          waterColor*=mix(1.,.17,dark)*(1.-.3*cloud);
          float fres=.10+.74*pow(1.-max(0.,dot(eye,normal)),3.1);
          vec3 col=mix(waterColor,skyRadiance(bounce),fres);
          float glint=pow(max(dot(bounce,solar),0.),185.)*(.24+.76*max(a*b,0.));
          col+=mix(vec3(1.5,.81,.27),vec3(.5,.67,.94),dark)*glint*(1.-cloud*.86);
          float crest=depthM+5.*sin(p.y*.039)+9.*sin(p.y*.011)-surf*10.;
          float foam=(1.-smoothstep(1.,9.,abs(crest-12.)))+.37*(1.-smoothstep(2.,11.,abs(crest-45.-5.*sin(t*.83))));
          col=mix(col,vec3(.93,.94,.83)*mix(1.,.31,dark),min(.85,foam*(.72+.28*b)));
          float haze=smoothstep(2400.,10000.,distance(cameraPosition,point));
          col=mix(col,skyRadiance(vec3(-eye.x,.01,-eye.z)),haze*.86);
          gl_FragColor=vec4(col,mix(.58,1.,smoothstep(0.,240.,depthM)));
          #include <colorspace_fragment>
        }`
    }));
    if(harborLife && renderer?.isWebGLRenderer && options.get('coastWater')!=='layered' && partitionTidalSurface(g,149.5)){
      const intertidal=water.material;
      const offshore=keep(new T.ShaderMaterial({
        uniforms,vertexShader:intertidal.vertexShader,fragmentShader:intertidal.fragmentShader,
        side:intertidal.side,defines:{OFFSHORE:1}
      }));
      water.material=[intertidal,offshore];
    }
    const foam=scene.getObjectByName('water:foam');if(foam)foam.visible=false;
  }
  addHeadland(T,scene,world,M,terr,keep,headlandCache,uniforms,strataTexture);
  if(harborLife && water){
    const ridge=scene.getObjectByName('far-beach:offshore-ridges');
    if(ridge){
      const crest=bakeIslandCrests(ridge.geometry);
      const map=keep(new T.DataTexture(crest.data,crest.samples,1));
      map.minFilter=map.magFilter=T.LinearFilter;
      map.needsUpdate=true;
      uniforms.islandCrests={value:map};
      uniforms.ridgeBounds={value:new T.Vector4(...crest.bounds)};
      uniforms.ridgeHeight={value:crest.height};
    }
  }
  const sharedCraft=world.hinterland?.valley || world.hinterland?.lift ? farmMaterial(T,keep) : null;
  const gondola=world.hinterland?.lift ? addGondolaValley(T,scene,world.hinterland.lift,terr,keep,sharedCraft,strataTexture) : null;
  const homeValley=world.hinterland?.valley?addHomeValley(T,scene,world.hinterland.valley,terr,keep,sharedCraft):null;
  const plateau=world.hinterland?.dry ? addRainShadow(T,scene,world.hinterland.dry,terr,keep) : null;
  const city=world.hinterland?.city ? addCityQuarter(T,scene,world.hinterland.city,terr,keep) : null;
  const shipyard=world.harbour?.artStudy?.shipyard ? addSlipway(T,scene,world.harbour.artStudy.shipyard,terr,keep) : null;
  const inland=world.hinterland ? addHinterland(T,scene,world,terr,keep,objects,(x,z,r)=>M.collidesAt(world,x,z,r),sharedCraft) : null;
  const trees=addGroves(T,scene,world,M,terr,keep,objects);
  const town=addVillage(T,scene,world,M,terr,keep,ferry?.root);
  // These surfaces receive light but do not cast into other patches.
  // Shadow casters use the light's frustum and must not share this culler.
  const cullSurfaces=harborLife && options.get('coastSurface')!=='whole';
  const pending=cullSurfaces ? ['terrain','far-beach:arch-and-stacks','foreshore:granite'] : [];
  const orderedStrand=world.harbour?.artStudy?.coastLiving ?
    new Set(['far-beach:wind-pines','far-beach:offshore-ridges','groves:rootshade']) : null;
  if(cullSurfaces && orderedStrand)pending.push(...orderedStrand);
  const visibleSurfaces=[];
  const spray=uniforms.footWash ? makeFootSpray(T,scene,keep,uniforms) : null;
  let previousFoot=null;
  return (air,seconds,env,player,camera)=>{
    // The intertidal shelf and the headland arrive from independent modules.
    for(let i=pending.length-1;i>=0;i--){
      const mesh=scene.getObjectByName(pending[i]);
      if(!mesh)continue;
      if(!mesh.castShadow && !mesh.isInstancedMesh){
        const ordered=orderedStrand?.has(pending[i]) ? 96 : 0;
        visibleSurfaces.push(createSurfaceCuller(T,mesh,480,ordered));
      }
      pending.splice(i,1);
    }
    for(const update of visibleSurfaces)update(camera);
    if(spray){
      const foot=player.coastFoot,now=uniforms.elapsed.value,marks=uniforms.footWash.value;
      if(foot!==previousFoot){
        previousFoot=foot;
        if(foot?.wet && player.deckHeight==null){
          marks[2].copy(marks[1]);marks[1].copy(marks[0]);marks[0].set(foot.x,-foot.z,now);
        }
      }
      const depth=player.deckHeight==null?M.coastWadeDepth(world,player.x,player.z):0;
      uniforms.wader.value.set(player.x,-player.z,depth);
      spray(now);
    }
    gondola?.(player,env,air,seconds);
    if(uniforms.liftAltitude)uniforms.liftAltitude.value=player.deckHeight==null?0:T.MathUtils.smoothstep(camera.position.y,1100,4400);
    inland?.(player,env,air,seconds);
    city?.(player,env,air,seconds);
    homeValley?.(player,env,air,seconds);
    plateau?.(player,env,air,seconds);
    shipyard?.(player,env,air,seconds);
    if(world.hinterland && scene.fog){
      // Looking down from a high saddle exposes the sky below the physical
      // horizon. Let it meet the same haze as the distant valley ground.
      uniforms.ridgeHaze.value=scene.fog.color;
      uniforms.ridgeSkyMix.value=world.hinterland.mask(player.x,player.z)*T.MathUtils.smoothstep(camera.position.y,290,730);
    }
    if(harborLife && env.time==='night'){
      if(!uniforms.summerSky.value)
        uniforms.summerSky.value=image(new URL('./surfaces/summer-sky.webp',import.meta.url),false);
      uniforms.starVisibility.value=uniforms.summerSky.value.version>0 ? (env.season==='summer'?1:.48) : 0;
    }else if(harborLife)uniforms.starVisibility.value=0;
    sky.position.copy(camera.position);
    if(harborLife && ferry?.root){
      const boat=ferry.root;
      uniforms.vessel.value.set(boat.position.x,boat.position.z,Math.sin(boat.rotation.y),Math.cos(boat.rotation.y));
    }
    uniforms.solar.value.set(...air.body).normalize();
    if(harborLife && env.time==='evening')uniforms.solar.value.set(-.835,.077,.545).normalize();
    uniforms.late.value=env.time==='morning'||env.time==='evening'?1:0;
    uniforms.dark.value=env.time==='night'?1:0;
    uniforms.cloud.value=Math.min(1,air.cover);
    if(harborLife){
      uniforms.sunsetWarm.value=env.time==='evening'?1:0;
      uniforms.rainfall.value=air.rain;
    }
    refreshSky?.(seconds,env);
    refreshWaterSky?.(seconds,env);
    trees(air,seconds,env,player,camera,uniforms.solar.value);town(air,seconds,env,player,camera);
    return uniforms.solar.value;
  };
}
