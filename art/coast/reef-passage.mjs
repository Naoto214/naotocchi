// Local vertical survey between the two authored mouths, in the world's units.
// Every wall, shaft of light and cluster stays in this frame on the way back.
export const REEF_DROP=1600;
const TAU=Math.PI*2;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function sectionRadius(a,y){
  return 880+158*Math.sin(3*a+.00066*y)+92*Math.cos(5*a-.00083*y)
    +83*Math.sin(a+.0013*y)+63*Math.cos(7*a+.0011*y)
    +40*Math.sin(y*.021+3*Math.sin(2*a)) + 26*Math.sin(y*.042-4*a);
}
export function columnMix(t){return smooth(t/.16)*smooth((1-t)/.19);}

export function createReefPassage(T){
  const scene=new T.Scene(),ridge=new T.Group();
  scene.add(ridge);
  const fog=new T.FogExp2('#285e66',.00072);scene.fog=fog;
  const surfaceTint=new T.Color('#57a797'),deepTint=new T.Color('#153f58');
  const hemi=new T.HemisphereLight('#b6efdf','#355a64',1.7);
  const sun=new T.DirectionalLight('#fbdfb5',1.8);sun.position.set(-.4,1,.25);scene.add(hemi,sun);
  const owned=[],materials=[],keep=x=>(owned.push(x),x);
  function material(color){
    const m=keep(new T.MeshLambertMaterial({color,transparent:true,side:T.DoubleSide}));
    materials.push(m);return m;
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
  ridge.add(new T.Mesh(rock,stone));

  const time={value:0},strength={value:1};
  stone.onBeforeCompile=s=>{
    s.uniforms.reefTime=time;s.uniforms.reefLight=strength;
    s.vertexShader='varying vec3 shelfLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshelfLocal=position;');
    s.fragmentShader='varying vec3 shelfLocal; uniform float reefTime; uniform float reefLight;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 p=shelfLocal.xz*.012+shelfLocal.y*.004;
      float lines=abs(sin(p.x+sin(p.y*1.3+reefTime*.24))+sin(p.y*.83-reefTime*.16));
      float sunline=(1.-smoothstep(.025,.18,lines))*smoothstep(-1460.,80.,shelfLocal.y);
      diffuseColor.rgb*=.86+.40*sunline*reefLight;`);
  };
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
    shaftOrigin:{value:new T.Vector3()},t:time,cover:{value:1},sunPower:strength};
  const haze=keep(new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,transparent:true,
    vertexShader:`varying vec3 worldPoint;void main(){vec4 w=modelMatrix*vec4(position,1.);worldPoint=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 worldPoint;uniform vec3 waterColor,surfaceColor,shaftOrigin;uniform float t,cover,sunPower;
      void main(){vec3 ray=normalize(worldPoint-cameraPosition);float climb=clamp(ray.y*.72+.40,0.,1.);
        float travel=(shaftOrigin.y+340.-cameraPosition.y)/max(.001,ray.y);
        vec2 hit=cameraPosition.xz+ray.xz*travel-shaftOrigin.xz-vec2(-330.,150.);
        float mouth=(1.-smoothstep(250.,720.,length(hit)))*smoothstep(.035,.43,ray.y);
        float ripple=.72+.28*cos(hit.x*.023+sin(hit.y*.018+t*.62))*cos(hit.y*.027-t*.44);
        vec3 c=mix(waterColor*.40,waterColor*1.36,climb);
        c=mix(c,surfaceColor,clamp(mouth*ripple*sunPower,0.,1.));
        gl_FragColor=vec4(c,cover);
        #include <colorspace_fragment>
      }`}));
  const dome=new T.Mesh(keep(new T.SphereGeometry(5200,20,14)),haze);dome.renderOrder=-4;scene.add(dome);
  const bubbles=keep(new T.InstancedMesh(keep(new T.SphereGeometry(1,6,5)),material('#95cdcb'),58));
  bubbles.frustumCulled=false;ridge.add(bubbles);
  function draw(renderer,camera,nativeScene,actors,trip,anchor,env,now){
    const cover=columnMix(trip.progress),depth=trip.depth, fraction=depth/REEF_DROP;
    if(cover<.999)renderer.render(nativeScene,camera);
    if(cover<.001)return;
    const sunFactor=env.time==='night'?.28:env.weather==='storm'?.57:env.time==='evening'?.84:1;
    strength.value=sunFactor;
    time.value=trip.reduced?0:now*.001;
    ridge.position.set(anchor.x,anchor.y+depth,-anchor.z);
    uniforms.shaftOrigin.value.copy(ridge.position);dome.position.copy(camera.position);
    fog.color.copy(surfaceTint).lerp(deepTint,fraction).multiplyScalar(.67+.33*sunFactor);
    fog.density=.00072+fraction*.00033;
    uniforms.waterColor.value.copy(fog.color);uniforms.cover.value=cover;
    for(const m of materials)m.opacity=cover;
    hemi.intensity=1.55-fraction*.34;sun.intensity=(1.85-fraction*.94)*sunFactor;
    for(let i=0;i<bubbles.count;i++){
      const a=i*2.39996,r=122+(i*131%570);
      const y=-1860+(i*179+time.value*(20+i%8*3))%2210;
      pose.position.set(r*Math.cos(a)+7*Math.sin(y*.024+i),y,r*Math.sin(a)+6*Math.cos(y*.03));
      pose.rotation.set(0,a,.12*Math.sin(i));pose.scale.setScalar(2.1+(i%6)*.65);pose.scale.y*=1.25;
      pose.updateMatrix();bubbles.setMatrixAt(i,pose.matrix);
    }
    bubbles.instanceMatrix.needsUpdate=true;
    const parents=actors.map(o=>o.parent), clear=renderer.autoClear;
    try{
      actors.forEach(o=>scene.add(o));
      renderer.autoClear=false;
      if(cover>=.999)renderer.clear(true,true,false);else renderer.clearDepth();
      renderer.render(scene,camera);
    }finally{
      renderer.autoClear=clear;
      actors.forEach((o,i)=>parents[i]?.add(o));
    }
  }
  return {draw,dispose(){for(const obj of owned)obj.dispose();scene.clear();}};
}
