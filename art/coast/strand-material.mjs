// Phase, pocket orientation and sign are shared by the breaking wash and the
// moisture it leaves on exposed quartz. Coordinates are Three world X/Z.
export const swashShape=`
  vec3 swashFront(float along,float elapsed,float surf,vec2 pocket,float exposure){
    float inlet=sin(along*.018+8.*pocket.x)+.44*sin(along*.043+5.*pocket.y);
    // Waves arrive in groups. A brief advancing sheet gives way to a
    // longer, slower drawdown, with quiet gaps between neighbouring tongues.
    float group=.5+.5*sin(elapsed*.153-along*.0027+pocket.y*5.);
    float phase=elapsed*.78+along*.0047+4.*pocket.x+.54*sin(elapsed*.233-along*.0034);
    float uprush=sin(phase+.46*cos(phase));
    float run=(6.+12.*pocket.y)*(.57+.70*group);
    return vec3(7.-(7.+10.*exposure)*surf-run*uprush-12.*inlet,uprush,inlet);
  }`;

// Only the narrow upper swash zone pays for the two reads of the existing
// bay-floor atlas. Dry ground and the far inland relief keep their material.
export function tidalSand(shader,uniforms,baked,windward=false){
  Object.assign(shader.uniforms,{strandBed:uniforms.bayFloor,strandClock:uniforms.elapsed,
    strandSurf:uniforms.surf,strandSolar:uniforms.solar,strandNight:uniforms.dark,strandRain:uniforms.rainfall});
  shader.vertexShader='varying vec3 strandPoint;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nstrandPoint=position;');
  shader.fragmentShader=`varying vec3 strandPoint; uniform vec3 strandSolar;
    uniform float strandClock,strandSurf,strandNight,strandRain;
    uniform sampler2D strandBed; ${swashShape}\n`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb=sand*shell;',`
    float strandFilm=0., lastWash=0., filmGrain=0.;
    ${windward?`// The wind builds asymmetric ripples on exposed dry sand. Their slip
    // faces share the same low sun as the large dune. Drifting ends, tracks,
    // paths and wet ground interrupt the rows before they become stripes.
    if(sandInland>38. && sandInland<870.){
      vec2 p=strandPoint.xz;
      vec2 windward=normalize(vec2(.87,.35));
      float along=dot(p,windward),across=dot(p,vec2(-windward.y,windward.x));
      float shoal=.5+.28*cos(across*.033+1.8*sin(along*.009))+.22*sin(p.y*.017-p.x*.012);
      float phase=.138*along+2.9*sin(.029*across)+2.1*sin(.009*across-.012*along);
      float flank=sin(phase)+.36*sin(2.*phase+.56);
      float coverage=smoothstep(42.,108.,sandInland)*(1.-smoothstep(630.,870.,sandInland));
      coverage*=smoothstep(.22,.68,shoal)*(1.-smoothstep(.32,1.55,fwidth(phase)));
      float sunward=dot(windward,strandSolar.xz);
      float direct=(1.-.82*sandCloud)*(1.-strandNight)*(1.-.72*strandRain);
      sand*=1.+.18*flank*sunward*direct*coverage;
      float sorted=smoothstep(.60,1.16,flank)*smoothstep(.35,.84,shell)*coverage;
      sand=mix(sand,sand*vec3(.88,.81,.72),.53*sorted);
    }`:''}
    if(sandInland<155.){
      vec2 p=strandPoint.xz;
      float drift=strandClock*.0029;
      vec2 pocket=texture2D(strandBed,vec2(p.y*.00111+drift+.26,p.y*.00031-drift*.4+.41)).br;
      vec2 floorUV=vec2(.0015*p.x+.00032*p.y,.00122*p.y-.0004*p.x);
      float relief=texture2D(strandBed,floorUV).b;
      vec3 front=swashFront(p.y,strandClock,strandSurf,pocket,smoothstep(.24,.75,relief));
      float runup=front.x-sandInland;
      // Pores stay damp well beyond the bright moving edge. High grains
      // emerge before the shallow channels running diagonally up the beach.
      float rillPhase=.036*p.y+.014*p.x+3.1*relief+1.5*pocket.x;
      float rill=pow(.5+.5*cos(rillPhase),6.)*smoothstep(-28.,21.,sandInland);
      rill*=smoothstep(.19,.63,pocket.y+.23*cos(.023*p.x+.008*p.y));
      filmGrain=mix(relief,sandRipple,.42);
      float channel=8.*(pocket.y-.5)+5.*(sandRipple-.5)+8.*rill;
      float damp=1.-smoothstep(19.,106.+27.*relief+strandRain*9.,sandInland+channel);
      strandFilm=damp*clamp(.34+.56*smoothstep(-41.,-5.,runup+channel)
                 +.15*(1.-front.y)*.5+.12*strandRain,0.,1.)*(.68+.32*relief);
      sand=mix(sand,vec3(.35,.249,.153),damp*(.40+.42*strandFilm));
      // The last wash sorts darker grains into sparse, intersecting runnels.
      float settled=damp*(1.-smoothstep(63.,119.,sandInland))*(1.-.53*strandFilm);
      sand*=1.-.16*rill*settled;
      // The upper sand stays porous. Only the last few wet footsteps below
      // the retreating front can reflect a directional sliver of sky.
      // During the drawdown the film breaks into low pools and sandbars
      // emerge first. They catch different lengths of the same sunset path.
      float lowPatch=smoothstep(.24,.76,relief+.17*cos(rillPhase*.62));
      lastWash=smoothstep(-36.-13.*lowPatch,4.,runup+channel+10.*front.y)
        *(.36+.46*lowPatch+.21*sandRipple+.19*rill);
    }
    diffuseColor.rgb=sand*shell;`);
  if(!baked)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,strandFilm);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    if(strandFilm>.001){
      vec3 eye=normalize(cameraPosition-strandPoint);
      float fresnel=.026+.65*pow(1.-clamp(eye.y,0.,1.),4.);
      float sunward=clamp(dot(normalize(eye.xz+vec2(.0001)),-normalize(strandSolar.xz+vec2(.0001))),0.,1.);
      vec3 horizon=mix(vec3(.38,.56,.65),vec3(.92,.49,.27),sandDusk*pow(sunward,3.)*(1.-sandCloud));
      horizon=mix(horizon,vec3(.041,.060,.081),strandNight);
      reflectedLight.indirectDiffuse+=horizon*strandFilm*fresnel*.78;
      float filmGlint=lastWash*pow(sunward,31.+17.*filmGrain)*(1.-.94*sandCloud)*(1.-strandNight);
      reflectedLight.indirectDiffuse+=mix(vec3(.20,.23,.22),vec3(.81,.43,.18),sandDusk)
        *filmGlint*(.16+.84*fresnel);
    }`);
}
