// The visible swimmer and the catch use the same measured length. Five cross
// sections share a vertex order so the whole shore school stays in one draw.
const outlines=[
  [[16,.1],[11,2.9],[4,4.4],[-4,4],[-10,2.1],[-13,.7],[-18,4.5],[-16,0]],
  [[14,.2],[10,3.1],[4,6.5],[-3,7.4],[-9,5.1],[-13,1],[-17,2.6],[-17.5,0]],
  [[17,.4],[11,1.5],[6,1.8],[3,3.5],[-2,5.6],[-10,4.7],[-15,2.4],[-18,0]],
  [[17,.1],[10,1.8],[4,2.9],[-4,2.8],[-11,1.2],[-13,.7],[-17,3],[-15,0]],
  [[14,.3],[11,3.7],[5,5.2],[-2,4.9],[-7,3.2],[-10,.9],[-16,3.5],[-15,.1]]
];

function bodyProfile(shape,form){
  const vertices=[];
  function rib(i,side){
    const [x,w]=shape[i];
    const height=Math.min(2.2,w*(form===1?.17:.52));
    return [x,height*(1-Math.abs(side)),w*side];
  }
  // The shoulder is shaded continuously between ridge and fin. Intermediate
  // points on those planes add no curvature and double the submitted triangles.
  const strips=[-1,0,1];
  for(let i=0;i<shape.length-1;i++){
    for(let j=1;j<strips.length;j++){
      const a=rib(i,strips[j-1]),b=rib(i,strips[j]),c=rib(i+1,strips[j-1]),d=rib(i+1,strips[j]);
      vertices.push(...a,...b,...c,...c,...b,...d);
    }
  }
  for(const side of [-1,1]){
    if(form===2){
      vertices.push(8,0,side*1.2,20,0,side*3.6,13,0,side*.4);
    }else{
      const width=shape[2][1];
      vertices.push(5,.4,side*width*.65,-3,-.6,side*(width+2.5),.2,.6,side*width*.9);
    }
  }
  return vertices;
}

// Use apparent underwater depth for the silhouette, and compare it against
// the first water surface on that viewing ray. This lets the opaque offshore
// batch keep writing depth, while piers, rocks and hulls still hide the fish.
export const waterProjection=`
  #include <project_vertex>
  vec4 swimWorld=modelMatrix*instanceMatrix*vec4(transformed,1.);
  float column=max(0.,2.2-swimWorld.y);
  mvPosition+=viewMatrix[1]*(column*.28);
  gl_Position=projectionMatrix*mvPosition;
  float apparentY=swimWorld.y+column*.28;
  if(cameraPosition.y>4.8 && apparentY<4.8){
    // The surface lies on the eye-to-fish ray. A vertical offset tests a
    // different pixel at grazing angles and buries fish behind opaque water.
    float surfaceT=(cameraPosition.y-4.8)/(cameraPosition.y-apparentY);
    vec4 surfaceClip=projectionMatrix*vec4(mvPosition.xyz*surfaceT,1.);
    gl_Position.z=min(gl_Position.z,surfaceClip.z/surfaceClip.w*gl_Position.w);
  }
`;

export function swimmerDepth(id,depth,phase){
  const wave=.5+.5*Math.sin(phase);
  let layer;
  switch(id){
    case 'hirame': layer=Math.min(34,depth*.84)-.8*wave;break;
    case 'kasago': layer=Math.min(29,depth*.75)-2*wave;break;
    case 'kisu': layer=Math.min(20,depth*.59)-1.4*wave;break;
    case 'kawahagi': layer=Math.min(18,depth*.53)-3.2*wave**2;break;
    case 'mebaru': layer=8+5.8*wave;break;
    case 'tachiuo': layer=6+8*wave;break;
    case 'suzuki': layer=5+7*wave;break;
    case 'ika': layer=5+5*wave**3;break;
    default: layer=4.8+2.4*wave;
  }
  return Math.max(3.4,Math.min(depth-2.1,layer));
}

export function makeSwimmers(T,keep,capacity){
  const geo=keep(new T.BufferGeometry());
  outlines.forEach((shape,i)=>geo.setAttribute(i?'shape'+i:'position',
    new T.Float32BufferAttribute(bodyProfile(shape,i),3)));
  const forms=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('fishForm',forms);
  const mat=keep(new T.MeshBasicMaterial({color:'#2d5051',transparent:true,opacity:.84,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true}));
  const time={value:0},night={value:0},overcast={value:0};
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{shoalTime:time,shoalNight:night,shoalOvercast:overcast});
    shader.vertexShader='varying vec4 fishSkin; varying vec3 fishLight; uniform float shoalTime; attribute vec2 fishForm; attribute vec3 shape1,shape2,shape3,shape4;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float form=fishForm.x;
        if(form>.5)transformed=form<1.5?shape1:form<2.5?shape2:form<3.5?shape3:shape4;
        float beat=shoalTime*(form>2.5?4.:2.9)+instanceMatrix[3].z*.043;
        vec3 eye=normalize(cameraPosition-instanceMatrix[3].xyz);
        vec2 flank=normalize(instanceMatrix[2].xz);
        float turn=dot(eye.xz,flank);
        fishSkin=vec4(transformed.x/17.,transformed.z/6.,transformed.y/2.2,fishForm.y);
        fishLight=vec3(turn,.5+.5*sin(beat*.43+turn*2.4),eye.y);
        float tail=smoothstep(0.,1.,-transformed.x/17.);
        if(form>1.5&&form<2.5)transformed.z*=1.+.10*sin(beat);
        else transformed.z+=tail*tail*1.65*sin(beat+tail*.88);
      `).replace('#include <project_vertex>',waterProjection);
    shader.fragmentShader='varying vec4 fishSkin; varying vec3 fishLight; uniform float shoalNight,shoalOvercast;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float flank=fishSkin.y*sign(fishLight.x+.001);
        float shoulder=smoothstep(-.83,-.31,fishSkin.x)*(1.-smoothstep(.47,.94,fishSkin.x));
        float scaleBand=(1.-smoothstep(.10,.61,abs(flank-.32)))*shoulder;
        float roll=.32+.68*smoothstep(.08,.93,abs(fishLight.x)*.67+fishLight.y*.46);
        float bottomShadow=step(7.5,fishSkin.w);
        float dusty=1.-step(.5,abs(fishSkin.w-1.));
        float mantle=1.-step(.5,abs(fishSkin.w-2.));
        float silver=1.-step(.5,abs(fishSkin.w-3.));
        vec3 back=mix(vec3(.018,.068,.074),vec3(.065,.094,.069),dusty);
        vec3 pearl=mix(vec3(.146,.234,.192),vec3(.23,.32,.30),silver+.55*mantle);
        float spots=.5+.5*sin(fishSkin.x*25.+fishSkin.y*14.);
        float reflection=scaleBand*roll*(.65+.33*silver)+.14*fishSkin.z;
        reflection*=1.-.26*dusty*spots;
        vec3 skin=mix(back,pearl,clamp(reflection,0.,1.));
        // A turn exposes the softer flank even under cloud. The dorsal ridge
        // remains ink-dark. There is no outline or permanently glowing animal.
        vec3 moon=mix(vec3(.011,.026,.034),vec3(.125,.210,.219),
          clamp((scaleBand*.92+.15*fishSkin.z)*(.56+.44*roll),0.,1.));
        diffuseColor.rgb=mix(skin,moon,shoalNight)*(1.-.13*shoalOvercast);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.027,.081,.074),bottomShadow);
        diffuseColor.a*=mix(1.,.32,bottomShadow);
        diffuseColor.a*=mix(.57,.92,smoothstep(.12,.72,fishLight.z))
          *(.81+.19*shoulder);
      `);
  };
  const mesh=keep(new T.InstancedMesh(geo,mat,capacity));
  mesh.name='coast:swimming-shadows';mesh.frustumCulled=false;mesh.renderOrder=4;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return {mesh,forms,light(t,env){
    time.value=t;night.value=env.time==='night'?1:env.time==='evening'?.18:0;
    overcast.value=env.weather==='sunny'||env.weather==='clear'?0:1;
  }};
}
