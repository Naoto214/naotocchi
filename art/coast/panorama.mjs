// The sea and sky sample the same angular radiance field. Only the sky hemisphere
// comes from photographs. Shore, islands, buildings, people and boats have depth.
import { addHeadland } from './headland.mjs';
import { createSurfaceCuller } from './visible-surface.mjs';
import { addGroves } from './groves.mjs';
import { addVillage } from './village.mjs';

const sunDisk = `
vec3 solarRadiance(vec3 ray) {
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

function skyField(T,renderer,keep,uniforms,skyLookup) {
  const target=keep(new T.WebGLRenderTarget(768,256,{depthBuffer:false,stencilBuffer:false}));
  target.texture.wrapS=T.RepeatWrapping;
  uniforms.skyField={value:target.texture};
  const pass=new T.Scene(), camera=new T.Camera();
  const mat=keep(new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 skyUV;
      void main(){skyUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 skyUV;
      ${skyLookup}
      void main(){
        float az=(skyUV.x-.5)*6.2831853,elev=(skyUV.y-.5)*3.14159265;
        vec3 ray=vec3(cos(elev)*cos(az),sin(elev),cos(elev)*sin(az));
        gl_FragColor=vec4(sqrt(max(vec3(0.),diffuseSky(ray))*.5),1.);
      }`
  }));
  const screen=new T.Mesh(keep(new T.PlaneGeometry(2,2)),mat);
  screen.frustumCulled=false;pass.add(screen);
  let at=-Infinity,lastTime,lastCover=-1,lastSources=-1;
  return (seconds,env)=>{
    const cover=uniforms.cloud.value;
    const sources=uniforms.noonSky.value.version+uniforms.lowSky.value.version+uniforms.cloudField.value.version;
    if(env.time===lastTime && Math.abs(lastCover-cover)<.04 && lastSources===sources &&
        seconds>=at && seconds-at<2.2)return;
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try{renderer.render(pass,camera);}finally{renderer.setRenderTarget(previous);}
    at=seconds;lastTime=env.time;lastCover=cover;lastSources=sources;
  };
}

function harborSea(skyLookup,baked) {
  // The atlas stores two independent horizontal slopes plus a cellular foam
  // mask. Its mip chain filters out distant ripples without shimmer.
  return `varying float depthM; varying vec3 point;
    uniform sampler2D rippleAtlas;
    uniform vec4 vessel; uniform float vesselUnit;
    float boxHit(vec3 origin,vec3 direction,vec3 center,vec3 radius) {
      vec3 inv=sign(direction)/max(abs(direction),vec3(.0001));
      vec3 a=(center-radius-origin)*inv,b=(center+radius-origin)*inv;
      vec3 lo=min(a,b),hi=max(a,b);
      float near=max(lo.x,max(lo.y,lo.z)),far=min(hi.x,min(hi.y,hi.z));
      return far>=max(.0,near)?max(.001,near):1.e4;
    }
    uniform vec2 gust; uniform float surf;
    ${skyLookup}
    void main() {
      vec3 eye=normalize(cameraPosition-point);
      float dist=distance(cameraPosition,point);
      float reach=1.-smoothstep(950.,5300.,dist);
      vec2 wind=normalize(gust+vec2(.54,.23));
      vec2 uv=point.xz*.006;
      vec3 wave=texture2D(rippleAtlas,uv+elapsed*(wind*.017+vec2(.007,0.))).rgb;
      vec2 slope=wave.rg-.5;
      ${baked ? '' : `
        vec2 counter=vec2(uv.y*.77+uv.x*.39,uv.x*-.77+uv.y*.39);
        slope+=.66*(texture2D(rippleAtlas,counter*1.87-elapsed*.020*wind).rg-.5);
      `}
      float swell=sin(point.x*.019+point.z*.006+elapsed*.94);
      vec3 n=normalize(vec3((slope.x*.44+.037*swell)*reach,1.,slope.y*.34*reach));
      vec3 reflected=reflect(-eye,n);
      float grazing=1.-clamp(dot(n,eye),.0,1.);
      float fr=.025+.83*pow(grazing,4.);
      float depth=smoothstep(-12.,475.,depthM);
      float sandRipple=.5+.5*sin(point.z*.095+point.x*.041+3.*wave.r);
      vec3 bottom=mix(vec3(.33,.48,.40),vec3(.55,.63,.49),sandRipple*.67+.22*wave.b);
      vec3 shallows=mix(bottom,vec3(.03,.42,.38),smoothstep(-10.,147.,depthM)*.91);
      vec3 sea=mix(shallows,vec3(.012,.19,.238),depth);
      sea=mix(sea,vec3(.006,.087,.126),smoothstep(430.,1800.,depthM));
      sea*=1.-.90*dark; sea*=1.-.26*cloud;
      vec3 horizon=mix(mix(vec3(.51,.71,.79),vec3(1.35,.65,.32),late),
        vec3(.047,.060,.084),dark);
      vec3 refl=${baked?'horizon': 'skyRadiance(vec3(reflected.x,max(.008,reflected.y),reflected.z))'};
      // Approximate the actual sailing hull's reflection with the same local
      // dimensions as the 3D vessel. Its wake breaks up the edges naturally.
      vec2 delta=(point.xz-vessel.xy)/vesselUnit;
      vec2 forward=vessel.zw,right=vec2(forward.y,-forward.x);
      vec3 shipSpace=vec3(dot(delta,right),.025,dot(delta,forward));
      float skirt=length(shipSpace.xz/vec2(1.52,4.05));
      float hullShade=(1.-smoothstep(.82,1.47,skirt));
      sea*=1.-.44*hullShade;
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
            refl=mix(refl,paint*(1.-dark*.85),.82);
          }
        }`}
      vec3 col=mix(sea,refl,fr*.86);
      vec3 halfAngle=normalize(eye+solar);
      float spec=pow(max(0.,dot(halfAngle,n)),270.);
      col+=vec3(1.76,1.02,.44)*spec*(1.-.88*cloud)*(1.-dark);
      float shore=depthM+5.*sin(point.z*.037+wave.r)+3.*sin(point.z*.098)-surf*12.;
      float runup=-10.+sin(elapsed*.81+point.z*.013)*9.;
      runup+=7.*sin(point.z*.032+2.7*wave.b);
      float vertical=shore-runup;
      float front=exp(-abs(vertical)*.14);
      float film=smoothstep(-8.,6.,vertical);
      float wake=exp(-max(0.,vertical)*.067)*smoothstep(-1.,3.,vertical);
      float lace=smoothstep(.17,.66,wave.b+.19*sin(point.x*.12+point.z*.074));
      float froth=clamp(front*(.54+.50*lace)+lace*wake*.93,0.,1.);
      float breaker=shore-42.-11.*swell;
      froth=max(froth,exp(-abs(breaker)*.18)*wave.b*(.40+.42*length(gust)));
      col=mix(col,mix(vec3(.85,.91,.84),vec3(.24,.28,.34),dark),froth*.91);
      float haze=smoothstep(2100.,9700.,dist);
      col=mix(col,horizon,haze*.83);
      gl_FragColor=vec4(col,film*mix(.43,1.,smoothstep(-5.,130.,depthM))+froth*(1.-film)*.24);
      #include <colorspace_fragment>
    }`;
}

export function composeCoast(T,scene,world,M,terr,keep,objects,ferry,atmosphere,renderer) {
  const harborLife=!!world.harbour?.artStudy?.harborLife;
  const options=new URLSearchParams(globalThis.location?.search);
  const baked=harborLife && options.get('coastLight')==='baked';
  const skyLookup=harborLife ? baseSkyLookup
    .replace('uniform sampler2D noonSky, lowSky;', 'uniform sampler2D noonSky, lowSky, cloudField; uniform float sunsetWarm;')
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
    float belt=exp(-pow((ray.y-.16)*5.6,2.));
    vec3 twilight=dusk*mix(vec3(1.15,.78,.69),vec3(.83,.76,1.10),high);
    twilight+=vec3(.19,.025,.055)*belt*(.30+.70*sunward);
    dusk=mix(dusk,twilight,sunsetWarm*(1.-.65*cloud));
    vec3 col=mix(noon,dusk,late);`) : baseSkyLookup;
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
    uniforms.vessel={value:new T.Vector4(1e7,1e7,0,1)};
    uniforms.vesselUnit={value:M.ACTOR_SIZE};
    uniforms.rippleAtlas={value:image(new URL('./surfaces/tidal-ripples.webp',import.meta.url),false,true)};
    uniforms.cloudField={value:image(new URL('./surfaces/cirrus-field.webp',import.meta.url),false,true)};
  }
  const cacheSky=harborLife && renderer?.isWebGLRenderer && options.get('coastSky')==='atlas';
  const refreshSky=cacheSky ? skyField(T,renderer,keep,uniforms,skyLookup) : null;
  const visibleSky=refreshSky ? sampledSky : skyLookup;
  const sky=new T.Mesh(keep(new T.SphereGeometry(10300,40,16)),keep(new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,depthTest:harborLife,
    vertexShader:`varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        ${harborLife?'gl_Position.z=gl_Position.w;':''}}`,
    fragmentShader:`varying vec3 ray; ${visibleSky}
      void main(){gl_FragColor=vec4(skyRadiance(ray),1.);
      #include <colorspace_fragment>
      }`
  })));
  sky.frustumCulled=false;// The far-depth sky shades only unoccupied pixels after opaque terrain
  // and buildings. Transparent water and foliage overlays still follow it.
  sky.renderOrder=harborLife?1000:-100;scene.add(sky);
  // Photographic sand colour and detail normals follow world coordinates, with
  // coarser tonal variation baked into the underlying continuous heightfield.
  const terrain=scene.getObjectByName('terrain');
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
      granular.normalScale?.set(.32,.32);
      const contactPass=surface.onBeforeCompile;
      granular.customProgramCacheKey=()=> 'tidal-harbor-quartz-'+(baked?'baked':'lit');
      granular.onBeforeCompile=(shader,renderer)=>{
        contactPass(shader,renderer);
        shader.vertexShader='attribute float shoreInland; varying float sandInland;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nsandInland=shoreInland;');
        shader.fragmentShader='varying float sandInland;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            float grit=dot(diffuseColor.rgb,vec3(.27,.59,.14));
            float shell=clamp(.53+1.72*grit,.49,1.12);
            float sandRipple=.5+.5*sin(vMapUv.y*34.+1.52*sin(vMapUv.x*8.7)+vMapUv.x*17.);
            shell*=.966+.050*sandRipple;
            float moisture=1.-smoothstep(7.,104.,sandInland);
            vec3 sand=mix(vec3(.99,.795,.55),vec3(.55,.392,.258),moisture);
            diffuseColor.rgb=sand*shell;
          `);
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
    water.material=keep(new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`attribute float shoreDistance; varying float depthM; varying vec3 point;
        uniform float elapsed,surf;uniform vec2 gust;
        void main(){depthM=shoreDistance;point=position;
          point.x-=surf*10.*exp(-abs(depthM)*.008);
          point.y+=sin(point.x*.009+point.z*.004+elapsed)*(1.+.7*length(gust));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
      fragmentShader:harborLife ? harborSea(visibleSky,baked) : `varying float depthM;varying vec3 point;uniform vec2 gust;uniform float surf;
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
    const foam=scene.getObjectByName('water:foam');if(foam)foam.visible=false;
  }
  addHeadland(T,scene,world,M,terr,keep);
  const trees=addGroves(T,scene,world,M,terr,keep,objects);
  const town=addVillage(T,scene,world,M,terr,keep,ferry?.root);
  // These three meshes receive light but do not cast into other patches.
  // Shadow casters use the light's frustum and must not share this culler.
  const cullSurfaces=harborLife && options.get('coastSurface')!=='whole';
  const pending=cullSurfaces ? ['terrain','far-beach:arch-and-stacks','foreshore:granite'] : [];
  const visibleSurfaces=[];
  return (air,seconds,env,player,camera)=>{
    // The intertidal shelf and the headland arrive from independent modules.
    for(let i=pending.length-1;i>=0;i--){
      const mesh=scene.getObjectByName(pending[i]);
      if(!mesh)continue;
      if(!mesh.castShadow)visibleSurfaces.push(createSurfaceCuller(T,mesh));
      pending.splice(i,1);
    }
    for(const update of visibleSurfaces)update(camera);
    sky.position.copy(camera.position);
    if(harborLife && ferry?.root){
      const boat=ferry.root;
      uniforms.vessel.value.set(boat.position.x,boat.position.z,Math.sin(boat.rotation.y),Math.cos(boat.rotation.y));
    }
    uniforms.solar.value.set(...air.body).normalize();
    if(harborLife && env.time==='evening')uniforms.solar.value.set(-.70,.105,.70).normalize();
    uniforms.late.value=env.time==='morning'||env.time==='evening'?1:0;
    uniforms.dark.value=env.time==='night'?1:0;
    uniforms.cloud.value=Math.min(1,air.cover);
    if(harborLife)uniforms.sunsetWarm.value=env.time==='evening'?1:0;
    refreshSky?.(seconds,env);
    trees(air,seconds,env,player,camera);town(air,seconds,env,player);
  };
}
