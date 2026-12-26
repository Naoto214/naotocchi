// Local vertical survey between the two authored mouths, in the world's units.
// Every wall, shaft of light and cluster stays in this frame on the way back.
export const REEF_DROP=1600;
const TAU=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function sectionRadius(a,y){
  return Math.max(595,880+158*Math.sin(3*a+.00066*y)+92*Math.cos(5*a-.00083*y)
    +83*Math.sin(a+.0013*y)+63*Math.cos(7*a+.0011*y)
    +40*Math.sin(y*.021+3*Math.sin(2*a)) + 26*Math.sin(y*.042-4*a));
}
export function columnMix(t){return smooth(t/.16)*smooth((1-t)/.19);}

export function createReefPassage(T){
  const scene=new T.Scene(),ridge=new T.Group();
  scene.add(ridge);
  const fog=new T.FogExp2('#285e66',.00072);scene.fog=fog;
  const surfaceTint=new T.Color('#57a797'),deepTint=new T.Color('#153f58');
  const hemi=new T.HemisphereLight('#b6efdf','#355a64',1.7);
  const shallowSky=new T.Color('#d7edce'),abyssSky=new T.Color('#729eb6');
  const shallowSun=new T.Color('#f7dab1'),abyssSun=new T.Color('#83b5c3');
  const sun=new T.DirectionalLight('#fbdfb5',1.8);sun.position.set(-.4,1,.25);scene.add(hemi,sun);
  const owned=[],keep=x=>(owned.push(x),x);
  function material(color){
    return keep(new T.MeshLambertMaterial({color,side:T.DoubleSide}));
  }
  const stone=material('#ffffff');stone.vertexColors=true;
  const verts=[],colors=[],faces=[],color=new T.Color();
  const sides=68,rows=45;
  for(let j=0;j<=rows;j++){
    const level=400-2400*j/rows;
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides, y=level+24*Math.sin(4*a+level*.002)+15*Math.sin(9*a);
      const r=sectionRadius(a,y), damp=clamp(-y/REEF_DROP);
      verts.push(r*Math.cos(a),y,r*Math.sin(a));
      const strata=.5+.5*Math.sin(y*.026+3*Math.sin(3*a)+.38*Math.sin(y*.09));
      const lichen=.5+.5*Math.sin(6*a+.004*y);
      color.setHSL(.128+.04*lichen+.029*damp,.17+.12*strata,.25+.23*strata+.08*lichen);
      colors.push(color.r,color.g,color.b);
      if(j<rows){const k=j*sides+i,n=j*sides+(i+1)%sides;faces.push(k,n,k+sides,n,n+sides,k+sides);}
    }
  }
  const rock=keep(new T.BufferGeometry());
  rock.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  rock.setAttribute('color',new T.Float32BufferAttribute(colors,3));rock.setIndex(faces);rock.computeVertexNormals();
  const wall=new T.Mesh(rock,stone);wall.name='reef:basalt-wall';ridge.add(wall);

  const time={value:0},strength={value:1};
  stone.onBeforeCompile=s=>{
    s.uniforms.reefTime=time;s.uniforms.reefLight=strength;
    s.vertexShader='varying vec3 shelfLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshelfLocal=position;');
    s.fragmentShader='varying vec3 shelfLocal; uniform float reefTime; uniform float reefLight;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 p=shelfLocal.xz*.012+shelfLocal.y*.004;
      float lines=abs(sin(p.x+sin(p.y*1.3+reefTime*.24))+sin(p.y*.83-reefTime*.16));
      float sunline=(1.-smoothstep(.025,.18,lines))*smoothstep(-1460.,80.,shelfLocal.y);
      float fissure=.5+.5*sin(shelfLocal.y*.043+sin(shelfLocal.x*.013)*1.7+sin(shelfLocal.z*.014)*1.3);
      float patina=sin(shelfLocal.z*.038+cos(shelfLocal.x*.062))*sin(shelfLocal.y*.071);
      diffuseColor.rgb*=(.74+.18*smoothstep(.11,.52,fissure)+.09*patina+.50*sunline*reefLight);`);
  };
  // Broken ledges leave dark gaps between the nearer basalt spurs and the outer wall.
  const spurs=[],spurFaces=[],spurColors=[];
  for(let i=0;i<19;i++){
    const az=i*2.399963,base=-2020,height=790+i*139%1560;
    const innerRadius=625+i*37%130;
    const rings=12,sides=15,offset=spurs.length/3;
    for(let row=0;row<=rings;row++)for(let side=0;side<sides;side++){
      const a=side*TAU/sides,t=row/rings;
      const taper=Math.pow(1-t,.55),rough=1+.13*Math.sin(a*3+i+.9*t)+.10*Math.cos(a*5-t*3)+.045*Math.sin(row*2);
      const w=(125+i*31%125)*rough*taper+3;
      const widthAtFoot=sectionRadius(az,base)-innerRadius;
      const r=innerRadius+widthAtFoot*(1-t)*(1-t),x=r*Math.cos(az),z=r*Math.sin(az);
      const px=x+w*Math.cos(a)+34*t*Math.sin(i),pz=z+w*.68*Math.sin(a)+51*t*Math.cos(i);
      const clearance=Math.max(1,595/Math.hypot(px,pz));
      spurs.push(px*clearance,base+height*t+10*taper*Math.sin(3*a+i),pz*clearance);
      color.setHSL(.15+.048*t,.17+.15*t,.12+.24*t+.055*Math.cos(a-1.1));spurColors.push(color.r,color.g,color.b);
      if(row<rings){
        const q=offset+row*sides+side,n=offset+row*sides+(side+1)%sides;
        spurFaces.push(q,q+sides,n,n,q+sides,n+sides);
      }
    }
  }
  const shelves=keep(new T.BufferGeometry());shelves.setAttribute('position',new T.Float32BufferAttribute(spurs,3));
  shelves.setAttribute('color',new T.Float32BufferAttribute(spurColors,3));shelves.setIndex(spurFaces);shelves.computeVertexNormals();
  const ledges=new T.Mesh(shelves,stone);ledges.name='reef:basalt-spurs';ridge.add(ledges);

  // Kelp beds grow where the natural light still reaches, on both sides of each spur.
  const blades=[],bladeColors=[],bladeIndices=[];
  for(let i=0;i<87;i++){
    const az=i*2.39996,y=-145-(i*41%960),d=sectionRadius(az,y)-90-(i%5)*19;
    const x=d*Math.cos(az),z=d*Math.sin(az),l=62+i*31%160;
    const offset=blades.length/3;
    for(let row=0;row<=9;row++){
      const t=row/9,ax=az+.9*Math.sin(t*3.1+i),bend=29*t*Math.sin(4.8*t+i);
      const width=(3.6+2*(i%3))*Math.sin(t*Math.PI*.97+.07);
      for(const side of [-1,1]){
        blades.push(x+bend*Math.cos(az)+width*side*Math.cos(ax),y+l*t,z+bend*Math.sin(az)+width*side*Math.sin(ax));
        color.setHSL(.19+.064*t,.40,.13+.18*t+.012*side);bladeColors.push(color.r,color.g,color.b);
      }
      if(row<9){const q=offset+2*row;bladeIndices.push(q,q+1,q+2,q+1,q+3,q+2);}
    }
  }
  const flora=keep(new T.BufferGeometry());flora.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  flora.setAttribute('color',new T.Float32BufferAttribute(bladeColors,3));flora.setIndex(bladeIndices);flora.computeVertexNormals();
  const kelpMat=material('#ffffff');kelpMat.vertexColors=true;
  const seaweed=new T.Mesh(flora,kelpMat);seaweed.name='reef:kelp';ridge.add(seaweed);

  // Narrow sea fans contrast with rounded sponges at the foot of the shelf.
  const branches=[],sponges=[],pose=new T.Object3D(),dir=new T.Vector3(),up=new T.Vector3(0,1,0);
  function fan(x,y,z,az,length,angle,width,depth){
    const dx=Math.cos(az)*Math.sin(angle)*length,dy=Math.cos(angle)*length,dz=Math.sin(az)*Math.sin(angle)*length;
    pose.position.set(x+dx/2,y+dy/2,z+dz/2);
    pose.quaternion.setFromUnitVectors(up,dir.set(dx,dy,dz).normalize());
    pose.scale.set(width,length,width);pose.updateMatrix();branches.push(pose.matrix.clone());
    if(depth<=0)return;
    for(const turn of [-1,1])fan(x+dx,y+dy,z+dz,az,length*.7,angle+turn*.37,width*.72,depth-1);
  }
  for(let i=0;i<38;i++){
    const a=i*2.39996, y=-815-(i*113%815),r=sectionRadius(a,y)-48;
    const x=r*Math.cos(a),z=r*Math.sin(a);
    fan(x,y,z,a+1.2,30+i%5*4,.18*Math.sin(i),5.5,3);
    for(let k=0;k<3;k++){
      pose.position.set(x+(k-1)*19,y+6,z+12*Math.sin(k*2+i));pose.rotation.set(.16*Math.cos(i),a,0);
      pose.scale.set(10+k*2,18+i%5*3,10+k*2);pose.updateMatrix();sponges.push(pose.matrix.clone());
    }
  }
  function batch(geometry,matrices,mat,name){
    const mesh=keep(new T.InstancedMesh(keep(geometry),mat,matrices.length));mesh.name=name;
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));ridge.add(mesh);return mesh;
  }
  batch(new T.CylinderGeometry(.47,.78,1,5),branches,material('#db826d'),'reef:sea-fans');
  batch(new T.CylinderGeometry(.65,.94,1,8),sponges,material('#b99c60'),'reef:tube-sponges');

  // A fixed surface opening with moving sun ripples, traced from the camera
  // towards a horizontal plane. Looking up and descending changes its size.
  const uniforms={waterColor:{value:new T.Color()},surfaceColor:{value:new T.Color('#bde5c9')},
    shaftOrigin:{value:new T.Vector3()},mouth:{value:new T.Vector3()},t:time,sunPower:strength};
  const haze=keep(new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 worldPoint;void main(){vec4 w=modelMatrix*vec4(position,1.);worldPoint=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 worldPoint;uniform vec3 waterColor,surfaceColor,shaftOrigin,mouth;uniform float t,sunPower;
      void main(){vec3 ray=normalize(worldPoint-cameraPosition);float climb=clamp(ray.y*.72+.40,0.,1.);
        float travel=(shaftOrigin.y+2.-cameraPosition.y)/max(.001,ray.y);
        vec2 hit=cameraPosition.xz+ray.xz*travel-shaftOrigin.xz-mouth.xy;
        float mouth=(1.-smoothstep(mouth.z*.58,mouth.z*1.53,length(hit)))*smoothstep(.035,.43,ray.y)*step(0.,travel);
        float ripple=.72+.28*cos(hit.x*.023+sin(hit.y*.018+t*.62))*cos(hit.y*.027-t*.44);
        vec3 c=mix(waterColor*.40,waterColor*1.36,climb);
        c=mix(c,surfaceColor,clamp(mouth*ripple*sunPower,0.,1.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}));
  const dome=new T.Mesh(keep(new T.SphereGeometry(5200,20,14)),haze);dome.renderOrder=-4;scene.add(dome);
  const bubbles=keep(new T.InstancedMesh(keep(new T.SphereGeometry(1,6,5)),material('#95cdcb'),58));
  bubbles.frustumCulled=false;ridge.add(bubbles);
  // Render whole, depth-tested scenes separately along the moving waterline.
  // A screen pixel belongs to one scene. Neither rocks nor the swimmer fade.
  let target=null;
  const bufferSize=new T.Vector2(),surface=new T.Scene(),screenCam=new T.Camera();
  const edge=keep(new T.ShaderMaterial({uniforms:{diveImage:{value:null},coverage:{value:0},clock:{value:0},nearSurface:{value:1}},
    depthTest:false,depthWrite:false,vertexShader:`varying vec2 screenUV;
    void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D diveImage;uniform float coverage,clock,nearSurface;varying vec2 screenUV;
    void main(){
      float ripple=(sin(screenUV.x*14.+clock*.6)*.006+sin(screenUV.x*29.-clock*.5)*.002)*sin(coverage*3.14159);
      float line=coverage+ripple-screenUV.y;
      if(line<0.)discard;
      vec3 c=texture2D(diveImage,screenUV).rgb;
      c+=vec3(.10,.23,.19)*(1.-smoothstep(0.,.007,line))*nearSurface;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}));
  surface.add(new T.Mesh(keep(new T.PlaneGeometry(2,2)),edge));
  function draw(renderer,camera,nativeScene,actors,trip,anchor,env,now){
    const cover=columnMix(trip.progress),depth=trip.depth, fraction=depth/REEF_DROP;
    if(cover<.999)renderer.render(nativeScene,camera);
    if(cover<.001)return;
    const sunFactor=env.time==='night'?.28:env.weather==='storm'?.57:env.time==='evening'?.84:1;
    strength.value=sunFactor;
    time.value=trip.reduced?0:now*.001;
    ridge.position.set(anchor.x,anchor.y+depth,-anchor.z);
    uniforms.shaftOrigin.value.copy(ridge.position);
    uniforms.mouth.value.set(trip.mouth?.dx??0,-(trip.mouth?.dz??0),trip.mouth?.r??124);
    dome.position.copy(camera.position);
    fog.color.copy(surfaceTint).lerp(deepTint,fraction).multiplyScalar(.67+.33*sunFactor);
    fog.density=.00072+fraction*.00033;
    uniforms.waterColor.value.copy(fog.color);scene.background=fog.color;
    hemi.color.copy(shallowSky).lerp(abyssSky,fraction);sun.color.copy(shallowSun).lerp(abyssSun,fraction);
    hemi.intensity=1.62-fraction*.70;sun.intensity=(1.85-fraction*1.18)*sunFactor;
    for(let i=0;i<bubbles.count;i++){
      const a=i*2.39996,r=122+(i*131%570);
      const y=-1860+(i*179+time.value*(20+i%8*3))%2210;
      pose.position.set(r*Math.cos(a)+7*Math.sin(y*.024+i),y,r*Math.sin(a)+6*Math.cos(y*.03));
      pose.rotation.set(0,a,.12*Math.sin(i));pose.scale.setScalar(2.1+(i%6)*.65);pose.scale.y*=1.25;
      pose.updateMatrix();bubbles.setMatrixAt(i,pose.matrix);
    }
    bubbles.instanceMatrix.needsUpdate=true;
    const parents=actors.map(o=>o.parent), clear=renderer.autoClear,previousTarget=renderer.getRenderTarget();
    try{
      actors.forEach(o=>scene.add(o));
      renderer.autoClear=true;
      const partial=cover<.999;
      if(partial){
        renderer.getDrawingBufferSize(bufferSize);
        const width=Math.max(1,Math.round(bufferSize.x*.85)),height=Math.max(1,Math.round(bufferSize.y*.85));
        if(!target)target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false});
        else if(target.width!==width || target.height!==height)target.setSize(width,height);
        renderer.setRenderTarget(target);
      }
      renderer.render(scene,camera);
      if(partial){
        renderer.setRenderTarget(previousTarget);renderer.autoClear=false;
        edge.uniforms.diveImage.value=target.texture;edge.uniforms.coverage.value=cover;
        edge.uniforms.clock.value=time.value;edge.uniforms.nearSurface.value=1-fraction;
        renderer.render(surface,screenCam);
      }
      // The complete diving frame is visible here.
    }finally{
      renderer.setRenderTarget(previousTarget);renderer.autoClear=clear;
      actors.forEach((o,i)=>parents[i]?.add(o));
    }
  }
  return {draw,dispose(){target?.dispose();for(const obj of owned)obj.dispose();scene.clear();surface.clear();}};
}
