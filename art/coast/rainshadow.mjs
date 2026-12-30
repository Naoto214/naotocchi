// Eroded sandstone, desert alluvium and an aquifer-fed spring grow out of the
// surveyed landform. No panoramic wall encloses the valley.
import {createWorldBatch} from './city-quarter.mjs';

const rand=(a,b)=>{const n=Math.sin(81.17*a+.739*b)*31645.31;return n-Math.floor(n);};

function stone(b,x,y,z,rx,h,rz,angle,sediment,seed){
  const n=7+(seed%4),co=Math.cos(angle),si=Math.sin(angle),rings=[];
  for(const [level,width] of [[-.07,.88],[.15,1],[.53,.90],[.61,.96],[.84,.89],[.98,.69]]){
    const ring=[];
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n+seed*.75,k=.8+.26*rand(seed,i);
      const u=rx*width*Math.cos(a)*k,v=rz*width*Math.sin(a)*k;
      ring.push([x+u*co-v*si,y+h*(level+.038*Math.cos(a*2+seed)),z+u*si+v*co]);
    }
    rings.push(ring);
  }
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const next=(i+1)%n;
    b.quad(rings[j-1][i],rings[j-1][next],rings[j][next],rings[j][i],sediment[j-1],.88+.1*Math.cos(i));
  }
  const top=rings.at(-1);for(let i=1;i<n-1;i++)b.quad(top[0],top[i],top[i+1],top[i+1],sediment[4]);
}
const red=['#aa6847','#b87550','#cd9168','#a76948','#db9c72'];
const pale=['#a17f62','#ba9271','#d9b68a','#b89878','#d9b58f'];

function palm(b,x,y,z,h,seed){
  const n=10,angle=rand(seed,5)*6.28,drift=(.17+rand(seed,3)*.17)*h;
  const tx=x+drift*Math.cos(angle),tz=z+drift*Math.sin(angle);
  const rings=[];
  for(let j=0;j<=10;j++){
    const t=j/10,r=h*(.043-.020*t)*(1+.32*(1-t)**7);
    const ring=[];
    for(let k=0;k<9;k++){
      const a=k*6.283/9;ring.push([x+(tx-x)*t*t+Math.cos(a)*r,y+t*h,z+(tz-z)*t*t+Math.sin(a)*r]);
    }
    rings.push(ring);
  }
  for(let j=0;j<10;j++)for(let k=0;k<9;k++)b.quad(rings[j][k],rings[j][(k+1)%9],rings[j+1][(k+1)%9],rings[j+1][k],
    j>8?'#8b8256':'#927b5b',.93+.055*Math.cos(k));
  for(let i=0;i<n;i++){
    const a=angle+i*2.399,f=.88+.27*rand(i,seed),len=h*.62*f,ux=Math.cos(a),uz=Math.sin(a);
    const frond=t=>[tx+ux*t*len,y+h+h*(Math.sin(t*Math.PI)*.21+.045-t*t*(.19+i%3*.045)),tz+uz*t*len];
    for(let j=0;j<10;j++){
      const t=(j+.3)/10,p=frond(t),q=frond((j+1)/10);
      b.bar(frond(j/10),q,h*.008*(1-j/12),h*.0065*(1-j/13),'#9d9b60',4);
      const spread=h*(.028+.13*Math.sin(Math.PI*t)),forward=len*(.074+.083*t);
      for(const side of [-1,1]){
        const xx=p[0]+side*uz*spread,zz=p[2]-side*ux*spread,leafWidth=h*(.011+.009*Math.sin(Math.PI*t));
        const tip=[xx+ux*forward,p[1]-spread*(.43+.45*t),zz+uz*forward];
        const middle=[p[0]*.49+tip[0]*.51,p[1]*.64+tip[1]*.36,p[2]*.49+tip[2]*.51];
        const edge=[middle[0]-ux*leafWidth,middle[1]-leafWidth*.48,middle[2]-uz*leafWidth];
        const other=[middle[0]+ux*leafWidth,middle[1]-leafWidth*.38,middle[2]+uz*leafWidth];
        b.quad(p,edge,tip,middle,['#778f66','#91a06c','#809865'][(i+j)%3]);
        b.quad(p,middle,tip,other,['#537b61','#648467','#718e62'][(i+j)%3]);
      }
    }
  }
}
function tent(b,x,y,z,scale,front,col){
  const w=172*scale,d=124*scale;
  const at=(u,v,h)=>[x+u*w,y+h*scale,z+v*d*front];
  for(const s of [-1,1]){
    b.bar(at(s*.52,.51,0),at(s*.52,.51,101),3.7*scale,2.4*scale,'#83694e',7);
    b.bar(at(s*.52,-.52,0),at(s*.52,-.52,89),3.6*scale,2.3*scale,'#806549',7);
    b.bar(at(s*.52,.51,91),at(s*.81,.81,2),.9*scale,.9*scale,'#b09b7b',4);
    b.bar(at(s*.52,-.52,84),at(s*.78,-.74,3),.9*scale,.9*scale,'#b09b7b',4);
  }
  const arch=(u,v)=>106+37*(1-Math.abs(u)*1.8)-13*(1-(v*1.8)**2);
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){
    const a=-.55+i*1.1/9,c=a+1.1/9,e=-.55+j*.275,f=e+.275;
    b.quad(at(a,e,arch(a,e)),at(c,e,arch(c,e)),at(c,f,arch(c,f)),at(a,f,arch(a,f)),i%3===1?'#d9bd8a':col);
  }
  b.quad(at(-.5,-.5,6),at(.5,-.5,9),at(.5,-.5,90),at(-.5,-.5,90),col,.88);
  b.quad(at(-.51,-.48,8),at(-.51,.30,22),at(-.51,.45,94),at(-.51,-.48,88),col,.8);
  b.box(x,y,z,98*scale,2.5*scale,68*scale,'#aa7f58');
  for(let i=0;i<5;i++)b.leaf(x+w*.3+i%2*12*scale,y+9*scale,z+(i-2)*10*scale,12*scale,12*scale,9*scale,i%2?'#c2a065':'#9d805b',7);
}

const washExtent={left:5180,right:8830,low:8630,high:11490};
const sectorWidth=940, drawDistance=3450;

export function addRainShadow(T,scene,land,terrain,keep){
  // A player at the fish market cannot see any plateau sector. Keep its
  // physical terrain, routes and spring coordinates live and wake the prop
  // meshes before even the most distant currently drawn sector comes in range.
  const p=land.pool,well=land.point('well');
  let left=Math.min(washExtent.left,p.x-2*p.rx,well.x+59),right=Math.max(washExtent.right,p.x+2*p.rx,well.x+59);
  let low=Math.min(washExtent.low,p.z-2*p.rz,well.z+18),high=Math.max(washExtent.high,p.z+2*p.rz,well.z+18);
  for(const sites of [land.palms,land.talus,land.tents])for(const site of sites){
    left=Math.min(left,site.x);right=Math.max(right,site.x);low=Math.min(low,site.z);high=Math.max(high,site.z);
  }
  const center=v=>(Math.floor(v/sectorWidth)+.5)*sectorWidth;
  left=center(left);right=center(right);low=center(low);high=center(high);
  let update=null;
  return (player,env,air,seconds)=>{
    if(!update){
      const dx=Math.max(0,left-player.x,player.x-right),dz=Math.max(0,low-player.z,player.z-high);
      if(dx*dx+dz*dz>(drawDistance+500)**2)return;
      update=buildPlateau(T,scene,land,terrain,keep);
    }
    update(player,env,air,seconds);
  };
}

function buildPlateau(T,scene,land,terrain,keep){
  const sectors=new Map(),visible=[];
  const part=(x,z)=>{
    const i=Math.floor(x/sectorWidth),j=Math.floor(z/sectorWidth),key=i+':'+j;
    if(!sectors.has(key))sectors.set(key,{x:(i+.5)*sectorWidth,z:(j+.5)*sectorWidth,b:createWorldBatch(T)});
    return sectors.get(key).b;
  };
  for(const q of land.talus)
    stone(part(q.x,q.z),q.x,terrain.sample(q.x,q.z)-8,q.z,q.w,q.h,q.d,q.ang,q.red?red:pale,q.seed);
  const {pool}=land;
  for(let i=0;i<262;i++){
    const x=washExtent.left+rand(i,7)*(washExtent.right-washExtent.left),z=washExtent.low+rand(i,3)*(washExtent.high-washExtent.low);
    const d=land.riverbed(x,z),damp=land.poolRadius(x,z);
    if(damp<1.6|| (land.weight(x,z)<.34))continue;
    const b=part(x,z),y=terrain.sample(x,z),r=4+rand(i,5)*8;
    if(d<135 || (i%3===0 && land.rock(x,z)<22)){
      if(i%3===0){
        // Dried inflorescences and xeric bunchgrass occupy the wash margins.
        for(let j=0;j<8;j++){
          const a=j*2.39+i,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;
          const tip=[xx+Math.cos(a)*12,y+8+rand(i,j)*16,zz+Math.sin(a)*12];
          b.quad([x-1,y,z],[x+2,y+2,z],tip,[xx,y+9,zz],j%2?'#b19d61':'#89925f');
        }
      }else stone(b,x,y-1,z,r,2+r*.39,r*.62,i*.62,pale,i);
    }
  }
  // Spring water is cut into the terrain. Its shelf, bed and bathymetric
  // gradient are anchored to the same ellipse as the walking boundary.
  const waterPos=[],waterUV=[],waterIndices=[],rings=9,slices=60;
  for(let r=0;r<=rings;r++)for(let j=0;j<=slices;j++){
    const a=j*Math.PI*2/slices,k=1.93*r/rings;
    waterPos.push(pool.x+Math.cos(a)*pool.rx*k,.88,-pool.z-Math.sin(a)*pool.rz*k);
    waterUV.push(Math.cos(a)*k,Math.sin(a)*k);
    if(r&&j){
      const i=r*(slices+1)+j;waterIndices.push(i-slices-2,i-slices-1,i-1,i-slices-1,i,i-1);
    }
  }
  const surface=keep(new T.BufferGeometry());surface.setAttribute('position',new T.Float32BufferAttribute(waterPos,3));
  surface.setAttribute('uv',new T.Float32BufferAttribute(waterUV,2));surface.setIndex(waterIndices);
  const waterUniforms={clock:{value:0},night:{value:0},sun:{value:new T.Vector3()}};
  const waterMaterial=keep(new T.ShaderMaterial({side:T.DoubleSide,uniforms:waterUniforms,
    vertexShader:`varying vec2 springUV;varying vec3 springWorld;void main(){springUV=uv;springWorld=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 springUV;varying vec3 springWorld;uniform float clock,night;uniform vec3 sun;
      void main(){
        float r=length(springUV),v=clock*.9;
        float aq=sin(springUV.x*37.+v+1.5*sin(springUV.y*15.+v*.4))*.54+sin(springUV.y*53.-v*1.42)*.32;
        float circles=length((springUV-vec2(-.49,.15))*vec2(1.6,1.));
        float ring=sin(circles*82.-v*2.6)*exp(-circles*6.);
        vec3 water=mix(vec3(.037,.174,.163),vec3(.234,.352,.211),smoothstep(.43,1.38,r));
        float shore=.045*smoothstep(.42,1.38,r)*(.5+.5*sin(springUV.x*53.+sin(springUV.y*31.)));
        vec3 norm=normalize(vec3(aq*.085,1.,(ring+sin(springUV.x*19.+v))*.07));
        vec3 eye=normalize(cameraPosition-springWorld);
        float sheen=pow(max(0.,dot(normalize(eye+sun),norm)),38.);
        gl_FragColor=vec4((water+shore+aq*.007+ring*.017+sheen*vec3(.088,.077,.055))*(1.-.68*night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  const spring=new T.Mesh(surface,waterMaterial);spring.name='rainshadow:spring';scene.add(spring);
  for(let j=0;j<91;j++){
    const a=j*2.399,r=1.06+rand(j,8)*.42,x=pool.x+Math.cos(a)*pool.rx*r,z=pool.z+Math.sin(a)*pool.rz*r;
    const b=part(x,z),y=terrain.sample(x,z);
    if(j%5===0){stone(b,x,y-3,z,11+rand(j,3)*18,6+rand(j,7)*11,12+rand(j,5)*9,a,pale,j);continue;}
    for(let k=0;k<7;k++){
      const theta=k*2.5+j,xx=x+Math.cos(theta)*8,zz=z+Math.sin(theta)*8,h=13+rand(k,j)*24;
      b.quad([x-1,y-1,z],[x+1,y-1,z],[xx+2,y+h*.64,zz],[xx,y+h,zz],k%2?'#788e65':'#8c9b62');
    }
  }
  for(const t of land.palms)palm(part(t.x,t.z),t.x,terrain.sample(t.x,t.z),t.z,t.h,t.seed);
  for(const p of land.tents)tent(part(p.x,p.z),p.x,terrain.sample(p.x,p.z),p.z,p.s,p.f,p.tint);
  const well=land.point('well'),wx=well.x+59,wz=well.z+18,y=terrain.sample(wx,wz),w=part(wx,wz);
  for(let i=0;i<16;i++){
    const a=i*2*Math.PI/16,c=(i+1)*2*Math.PI/16,q=(r,a,h)=>[wx+r*Math.cos(a),y+h,wz+r*Math.sin(a)];
    w.quad(q(32,a,0),q(32,c,0),q(32,c,34),q(32,a,34),i%3?'#c7aa82':'#b99b74');
    w.quad(q(32,a,34),q(32,c,34),q(24,c,34),q(24,a,34),'#ddc194');
    w.quad(q(24,a,34),q(24,c,34),q(24,c,1),q(24,a,1),'#92765c');
  }
  for(const side of [-1,1])w.bar([wx+side*32,y,wz],[wx+side*32,y+92,wz],3,2.5,'#806748');
  w.bar([wx-38,y+92,wz],[wx+38,y+92,wz],4,4,'#866d4c');
  w.bar([wx,y+91,wz],[wx,y+22,wz],1,1,'#b59c73',4);
  const insects=createWorldBatch(T);
  insects.bar([0,0,-5],[0,0,6],1.3,.6,'#3b8786',6);
  insects.leaf(0,0,-4,1.8,1.4,1.7,'#547c78',6);
  for(const side of [-1,1])for(const dz of [-1.6,1.6])
    insects.quad([side*.5,0,dz],[side*5,.7,dz-1.3],[side*9,1.2,dz+.3],[side*3,.6,dz+1.4],'#c0d8ca');
  const bodies=keep(new T.InstancedMesh(keep(insects.finish()),keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})),5));
  bodies.name='rainshadow:reed-dragonflies';bodies.frustumCulled=false;const pose=new T.Object3D();
  scene.add(bodies);
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  for(const {b,x,z} of sectors.values()){
    const mesh=new T.Mesh(keep(b.finish()),mat);mesh.receiveShadow=true;mesh.name='rainshadow:terrace:'+x+':'+z;
    scene.add(mesh);visible.push({x,z,mesh});
  }
  return (player,env,air,seconds)=>{
    const nearby=Math.hypot(player.x-pool.x,player.z-pool.z);
    spring.visible=nearby<2600;
    if(spring.visible){
      waterUniforms.clock.value=seconds;waterUniforms.night.value=env.time==='night'?1:0;waterUniforms.sun.value.set(...air.body).normalize();
    }
    bodies.visible=nearby<670 && land.insectHours(env);
    if(bodies.visible)for(let i=0;i<bodies.count;i++){
      const phase=seconds*(.76+i*.045)+i*2.58;
      const x=land.perch.x+Math.cos(phase)*33+i*6,z=land.perch.z+Math.sin(phase*.77)*26;
      pose.position.set(x,terrain.sample(x,z)+37+10*Math.sin(phase*.68+i),-z);pose.rotation.set(0,phase,Math.sin(phase*1.8)*.13);
      pose.updateMatrix();bodies.setMatrixAt(i,pose.matrix);
    }
    if(bodies.visible)bodies.instanceMatrix.needsUpdate=true;
    for(const p of visible)p.mesh.visible=(p.x-player.x)**2+(p.z-player.z)**2<drawDistance**2;
  };
}
