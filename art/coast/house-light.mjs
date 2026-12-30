// Daylight from the two side windows and open door, and warm light from the
// pendant. One program serves all six rooms. Nothing outside the room is lit.
export function roomSurface(T,keep,grain,f,climate){
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const fitting=f.fixtures[0];
  const lamp=new T.Vector3(fitting.x-4,f.eaveHeight-61,-fitting.z+(f.use==='fish'||f.spot==='hut'?22:-18));
  const half=new T.Vector2(f.width*.5,f.depth*.5);
  mat.userData.coastFinishes=true;
  mat.customProgramCacheKey=()=>'coast-window-and-lamplight-2';
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{joineryGrain:{value:grain},roomCenter:{value:new T.Vector2(f.x,-f.z)},
      halfRoom:{value:half},doorOffset:{value:f.doorX-f.x},pendant:{value:lamp},skyAndLamp:climate});
    s.vertexShader='attribute float finishKind; varying float finish; varying vec3 roomPoint,roomNormal;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroomPoint=position;roomNormal=normal;finish=finishKind;');
    s.fragmentShader=`uniform sampler2D joineryGrain;uniform vec2 roomCenter,halfRoom,skyAndLamp;uniform float doorOffset;
      uniform vec3 pendant;varying float finish;varying vec3 roomPoint,roomNormal;\n`+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 local=roomPoint.xz-roomCenter;
        vec3 n=normalize(roomNormal);
        vec2 face=abs(n.y)>.65?local:vec2(abs(n.x)>abs(n.z)?local.y:local.x,roomPoint.y);
        vec2 uv=face*vec2(.008,.0025);
        float fibre=texture2D(joineryGrain,uv).r;
        diffuseColor.rgb*=mix(.72+.56*fibre, .97+.06*fibre, step(.5,finish));
        if(finish>1.5&&finish<2.5){
          // Fade the warp and weft before the threads fall below one pixel.
          vec2 loom=face*vec2(.65,.91);
          vec2 weave=cos(6.28318*loom)*(1.-smoothstep(vec2(.17),vec2(.5),fwidth(loom)));
          diffuseColor.rgb*=1.+.045*(weave.x+weave.y);
        }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 toLamp=pendant-roomPoint;
        float lampDist=length(toLamp);
        float pool=1./(1.+lampDist*lampDist*.00013);
        float ny=abs(n.y);
        vec2 toWindow=vec2(halfRoom.x-abs(local.x),local.y);
        float sash=1./(1.+dot(toWindow,toWindow*vec2(.00009,.00012))
                            +((roomPoint.y-113.)*.009)*((roomPoint.y-113.)*.009));
        vec2 toDoor=vec2(local.x-doorOffset,halfRoom.y-local.y);
        float door=1./(1.+dot(toDoor,toDoor)*.00008);
        vec3 reflected=vec3(.97,1.05,1.10)*(sash*.52+door*.28+.065)*skyAndLamp.x;
        reflected+=vec3(1.,.68,.38)*skyAndLamp.y*pool*(.52+.48*ny);
        totalEmissiveRadiance+=diffuseColor.rgb*reflected;
        if(finish>3.5){
          totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.08,.15,.18)*skyAndLamp.x+vec3(.09,.11,.12)*skyAndLamp.y);
        }
        if(finish>2.5){
          // A broken reflection of the actual window/lamp follows the curve of the glaze.
          vec3 eye=normalize(cameraPosition-roomPoint);
          vec3 win=normalize(vec3((local.x>0.?1.:-1.)*toWindow.x,113.-roomPoint.y,-local.y));
          vec3 sheen=normalize(eye+win);
          float glaze=pow(abs(dot(n,sheen)),22.)*sash*skyAndLamp.x;
          float glint=pow(abs(dot(n,normalize(eye+toLamp/max(1.,lampDist)))),25.)*pool*skyAndLamp.y;
          totalEmissiveRadiance+=vec3(.30,.40,.41)*glaze+vec3(.52,.33,.13)*glint;
        }`);
  };
  return mat;
}
