// The sea and sky sample the same angular radiance field. Only the sky hemisphere
// comes from photographs. Shore, islands, buildings, people and boats have depth.
import { addHeadland } from './headland.mjs';
import { addGroves } from './groves.mjs';
import { addVillage } from './village.mjs';

const baseSkyLookup = `
uniform sampler2D noonSky, lowSky;
uniform vec3 solar;
uniform float late, dark, cloud, elapsed;
vec3 skyRadiance(vec3 ray) {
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
  float orb=max(0.,dot(ray,solar));
  return col+(1.-cloud*.88)*mix(vec3(.9,.65,.39),vec3(.54,.68,.95),dark)*
      (pow(orb,350.)*.23+smoothstep(.99979,.99997,orb)*1.25);
}`;

export function composeCoast(T,scene,world,M,terr,keep,objects,ferry,atmosphere) {
  const harborLife=!!world.harbour?.artStudy?.harborLife;
  const skyLookup=harborLife ? baseSkyLookup.replace('vec3 col=mix(noon,dusk,late);', `
    float high=smoothstep(.025,.44,ray.y);
    float sunward=smoothstep(-.75,.96,dot(normalize(ray.xz+.00001),normalize(solar.xz+.00001)));
    vec3 warm=mix(vec3(.83,.32,.13),vec3(1.75,.60,.16),sunward);
    vec3 violet=mix(vec3(.30,.17,.32),vec3(.21,.25,.48),high);
    vec3 duskGradient=mix(warm,violet,smoothstep(.015,.28,ray.y));
    float cloudTone=dot(dusk,vec3(.24,.62,.14));
    dusk=mix(duskGradient,dusk,.27+high*.20)*(.92+.14*min(1.,cloudTone));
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
  const sky=new T.Mesh(keep(new T.SphereGeometry(10300,40,16)),keep(new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray; ${skyLookup}
      void main(){gl_FragColor=vec4(skyRadiance(ray),1.);
      #include <colorspace_fragment>
      }`
  })));
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
  // Photographic sand colour and detail normals follow world coordinates, with
  // coarser tonal variation baked into the underlying continuous heightfield.
  const terrain=scene.getObjectByName('terrain');
  if(terrain){
    const albedo=image(new URL('./surfaces/sand.webp',import.meta.url),true,true);
    const normal=image(new URL('./surfaces/sand-normal.webp',import.meta.url),false,true);
    albedo.repeat.setScalar(1.7);normal.repeat.copy(albedo.repeat);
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
    const granular=keep(new T.MeshStandardMaterial({map:albedo,normalMap:normal,normalScale:new T.Vector2(.62,.62),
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
      granular.normalScale.set(.24,.24);
      const contactPass=surface.onBeforeCompile;
      granular.customProgramCacheKey=()=> 'tidal-harbor-quartz-v2';
      granular.onBeforeCompile=(shader,renderer)=>{
        contactPass(shader,renderer);
        shader.vertexShader='attribute float shoreInland; varying float sandInland;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nsandInland=shoreInland;');
        shader.fragmentShader='varying float sandInland;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            #include <map_fragment>
            float grit=dot(diffuseColor.rgb,vec3(.27,.59,.14));
            float shell=clamp(.72+.88*grit,.66,1.06);
            float moisture=1.-smoothstep(7.,104.,sandInland);
            vec3 sand=mix(vec3(.94,.81,.62),vec3(.60,.475,.33),moisture);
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
    for(let i=0;i<p.count;i++)d[i]=M.shoreX(world,-p.getZ(i))-p.getX(i);
    g.setAttribute('shoreDistance',new T.BufferAttribute(d,1));
    water.material=keep(new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`attribute float shoreDistance; varying float depthM; varying vec3 point;
        uniform float elapsed,surf;uniform vec2 gust;
        void main(){depthM=shoreDistance;point=position;
          point.x-=surf*10.*exp(-abs(depthM)*.008);
          point.y+=sin(point.x*.009+point.z*.004+elapsed)*(1.+.7*length(gust));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
      fragmentShader:`varying float depthM;varying vec3 point;uniform vec2 gust;uniform float surf;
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
          ${harborLife ? `
            // Clear shallows reveal ribbons of sunlight over a mottled floor.
            float shelf=1.-smoothstep(80.,410.,depthM);
            float sunken=sin(p.x*.019+sin(p.y*.016)*1.6)*cos(p.y*.018-.65);
            float caustic=1.-smoothstep(.028,.17,abs(a+b*.72+c*.32));
            vec3 bottom=mix(vec3(.16,.40,.35),vec3(.36,.64,.50),.5+.5*sunken);
            bottom+=caustic*vec3(.18,.20,.105)*atten;
            col=mix(col,bottom*(1.-dark*.89)*(1.-cloud*.28),shelf*(1.-fres)*.67);
            float rolls=sin(depthM*.060+t*1.22+p.y*.009+sin(p.y*.028-t*.30));
            float lace=smoothstep(.76,.96,rolls)*(.50+.5*sin(p.y*.105+a*1.5));
            col+=vec3(.23,.24,.20)*lace*shelf*atten*(1.-dark*.85);
          ` : ''}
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
  return (air,seconds,env,player,camera)=>{
    sky.position.copy(camera.position);
    uniforms.solar.value.set(...air.body).normalize();
    if(harborLife && env.time==='evening')uniforms.solar.value.set(-.70,.105,.70).normalize();
    uniforms.late.value=env.time==='morning'||env.time==='evening'?1:0;
    uniforms.dark.value=env.time==='night'?1:0;
    uniforms.cloud.value=Math.min(1,air.cover);
    trees(air,seconds,env,player);town(air,seconds,env,player);
  };
}
