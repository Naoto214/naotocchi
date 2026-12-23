// Coastal palms keep the existing trunk anchors used by navigation and camera collision.
// Geometry is built once, grouped in bands, and reused at two viewing distances.
export function addGroves(T,scene,world,M,terr,keep,objects) {
  if (world.regionId!=='sea') return () => {};
  const tau=2*Math.PI, temp=new T.Object3D();
  let state=5328997;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const yAt=(x,z)=>terr?.surfaceY(x,z) ?? terr?.sample(x,z) ?? 0;
  const clock={value:0}, breeze={value:new T.Vector2()}, bloom={value:1};
  const foliage=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  foliage.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{groveTime:clock,groveBreeze:breeze,groveBloom:bloom});
    shader.vertexShader='attribute float bladeFlex; attribute float isBlossom; uniform float groveTime; uniform float groveBloom; uniform vec2 groveBreeze;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 centre=instanceMatrix[3].xyz;
      float phase=groveTime*1.24+centre.x*.010+centre.z*.008;
      float gust=.52*sin(phase+.6*sin(phase*.23))+.26*sin(phase*2.17+position.z*3.)+.2;
      vec2 localWind=vec2(dot(normalize(instanceMatrix[0].xz),groveBreeze),dot(normalize(instanceMatrix[2].xz),groveBreeze));
      transformed.xz+=bladeFlex*gust*localWind;
      if(isBlossom>.5 && groveBloom<.5)transformed=vec3(0.);
    `);
  };
  // All geometry uses one shared material. Leaf folds, bark scars and growth tips
  // have their own vertex colors, so close up the same plant is shaded on both sides.
  function model() {
    const xyz=[],rgb=[],flex=[],blossom=[];
    const color=new T.Color();
    function face(a,b,c,tint,weight=0,flower=0) {
      color.set(tint);
      for(const p of [a,b,c]) {xyz.push(...p.slice(0,3));rgb.push(color.r,color.g,color.b);flex.push(p[3]??weight);blossom.push(flower);}
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [attr,values,width] of [['position',xyz,3],['color',rgb,3],['bladeFlex',flex,1],['isBlossom',blossom,1]]) g.setAttribute(attr,new T.Float32BufferAttribute(values,width));
      g.computeVertexNormals();g.computeBoundingSphere();return keep(g);
    }
    return {face,finish};
  }
  function palm(seed,far) {
    const {face,finish}=model(), bend=.087+seed*.011;
    // Shared ring coordinates make a single continuous trunk, including the flared bole.
    const count=far?7:10, stations=far?[0,.1,.45,.8,1]:[0,.045,.12,.22,.34,.46,.58,.7,.81,.90,.96,1];
    let last;
    for(let k=0;k<stations.length;k++){
      const t=stations[k], ring=[];
      for(let j=0;j<count;j++){
        const a=tau*j/count, radius=(.037-.019*t+.019*(1-t)**11)*(.97+.04*Math.cos(a*3+seed));
        ring.push([bend*t*t+Math.cos(a)*radius,t,Math.sin(a)*radius]);
      }
      if(last)for(let j=0;j<count;j++){
        const q=(j+1)%count, bark=['#7c6b52','#8d7859','#9d8969','#947f60'][(j+seed)%4];
        face(last[j],ring[j],ring[q],bark);face(last[j],ring[q],last[q],bark);
        if(!far && k>1 && k<stations.length-1){
          const line=(i)=>[ring[i][0]+.001*Math.cos(i*tau/count),ring[i][1]-.003,ring[i][2]+.001*Math.sin(i*tau/count)];
          face(line(j),ring[j],ring[q],'#6d604c');
          face(line(j),ring[q],line(q),'#6d604c');
        }
      }
      last=ring;
    }
    const fans=far?8:11, steps=far?3:8;
    for(let f=0;f<fans;f++){
      const a=f*2.39996+seed*.66, ca=Math.cos(a), sa=Math.sin(a);
      const droop=f%4===1?.25:f%3===0?.17:.105, height=.09+.045*(f%3);
      const length=.34+.06*(f%3);
      function point(t,width=0,low=0) {
        const axis=length*t, sideways=.020*t*t*Math.sin(a*2);
        return [bend+ca*axis-sa*(width+sideways),1+height*Math.sin(t*Math.PI)-droop*t*t-low,
          sa*axis+ca*(width+sideways),t*t*.012];
      }
      const light=['#739d56','#578c4e','#90ad59','#5b9353'][(f+seed)%4];
      const dark=['#477b46','#356f49','#72934c','#3f7543'][(f+seed)%4];
      for(let i=0;i<steps;i++){
        const t=i/steps, end=(i+1)/steps, w=.0045*(1-.8*t);
        face(point(t,-w),point(t,w),point(end,w*.6),'#91a166');
        face(point(t,-w),point(end,w*.6),point(end,-w*.6),'#829564');
        for(const s of [-1,1]){
          const span=(far?.066:.074)*Math.sin((t*.85+.09)*Math.PI)*(1+.08*Math.sin(f+i)),
            start=point(t,s*w), back=point(end+.016,s*w), ridge=point(t+.073,s*span*.54,.013),
            tip=point(end+.084,s*span,.045+.024*t);
          face(start,ridge,tip,light);face(ridge,back,tip,dark);
        }
      }
    }
    return finish();
  }
  function groundKit(variant) {
    const {face,finish}=model();
    const grass=variant===0, shrub=variant===1, flower=variant===2;
    const n=grass?11:shrub?18:11;
    for(let i=0;i<n;i++){
      const a=i*2.39996+random()*.44, ca=Math.cos(a),sa=Math.sin(a), r=Math.sqrt(random())*.73;
      const h=(grass?.54:shrub?.85:.42)*(.5+random()*.7), spread=shrub?.39:.23;
      const bx=ca*r,bz=sa*r, width=shrub?.10:.035;
      const base=[bx,0,bz,0], l=[bx+ca*spread*.4-sa*width,h*.66,bz+sa*spread*.4+ca*width,.012],
        ridge=[bx+ca*spread*.42,h*.79,bz+sa*spread*.42,.014],right=[bx+ca*spread*.4+sa*width,h*.65,bz+sa*spread*.4-ca*width,.012],
        end=[bx+ca*spread,h*(shrub?.80:1.12),bz+sa*spread,.024];
      const tint=shrub?['#487957','#5f8e62','#749b66'][i%3]:['#8eaa70','#acb574','#829d62'][i%3];
      face(base,l,ridge,tint);face(base,ridge,right,'#68894f');face(l,end,ridge,tint);face(ridge,end,right,shrub?'#5f8b55':'#a4ae66');
      if(flower && i%3===0){
        const center=[bx,.50,bz,.019],size=.095;
        for(let p=0;p<5;p++) {
          const d=p*tau/5, u=Math.cos(d),v=Math.sin(d);
          const side=[bx+u*size*.7-v*size*.48,.52,bz+v*size*.7+u*size*.48,.019];
          const point=[bx+u*size*1.3,.55,bz+v*size*1.3,.019];
          const inner=[bx+u*size*.7+v*size*.48,.52,bz+v*size*.7-u*size*.48,.019];
          face(center,side,point,'#e5c5c4',0,1);face(center,point,inner,'#f0d6d2',0,1);
        }
      }
    }
    return finish();
  }
  const trunks=[0,1,2].map(i=>palm(i,false)), silhouettes=[0,1,2].map(i=>palm(i,true));
  const plants=[0,1,2].map(groundKit), rows=new Map();
  function record(type,variant,x,z,scale,yaw) {
    const band=Math.floor(z/650), key=[type,variant,band].join('/');
    if(!rows.has(key)) rows.set(key,{type,variant,samples:[],band});
    rows.get(key).samples.push({x,z,y:yAt(x,z),scale,yaw});
  }
  const free=(x,z,r)=> {
    if ((x-M.shoreX(world,z))*(world.terrain?.side||-1)>-48) return false;
    if(world.harbour?.facilities?.some(f=>Math.abs(x-f.x)<f.width*.5+r+24 && Math.abs(z-f.z)<f.depth*.5+r+24)) return false;
    const dock=world.harbour?.dock;
    if(dock && Math.abs(z-dock.z)<r+100 && x<dock.ramp+r+40) return false;
    return !(world.segments||[]).some(s=>{
      const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z;
      const t=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-s.a.x-t*dx,z-s.a.z-t*dz)<s.half+r;
    });
  };
  for(const ob of objects){
    if(ob.type!=='palm') continue;
    const crown=ob.parts.find(p=>p.shape==='crown');
    if(!crown)continue;
    const h=crown.y-2;
    record('palm',Math.floor(random()*3),ob.x,ob.z,h,Math.atan2(crown.dz||0,crown.dx||0));
  }
  // Strand → grassy ridge → thicket. Leave long openings along dune crests,
  // and grow companions in patches instead of placing plants on a regular grid.
  const lo=world.minX??-world.halfW, hi=world.maxX??world.halfW;
  for(let z=110;z<world.len-105;z+=105) {
    const bank=M.shoreX(world,z), sign=-(world.terrain.side||-1);
    for(let p=0;p<7;p++){
      const inland=60+random()**1.4*1700, cx=bank+sign*inland,cz=z+random()*82;
      if(cx<lo+42||cx>hi-42||!free(cx,cz,28)) continue;
      const habitat=.48+.28*Math.sin(cz/275+cx/329)+.23*Math.cos(cx/182-cz/460);
      const kind=inland<210?0:habitat>.63?1:habitat<.34?2:0;
      const members=3+Math.floor(random()*4);
      for(let i=0;i<members;i++){
        const x=cx+(random()-.5)*118, sz=cz+(random()-.5)*82;
        if(!free(x,sz,14))continue;
        record('grass',kind,x,sz,(kind===1?39:27)*(.47+random()*.81),random()*tau);
      }
    }
  }
  // The dark contact at the trunk remains legible on bright sand. Sample the
  // terrain around each root so the edge follows slopes instead of floating.
  const shadeXYZ=[], shadeRGBA=[], shadeIdx=[];
  const umber=new T.Color('#504433');
  for (const row of rows.values()) {
    if(row.type!=='palm')continue;
    for (const tree of row.samples) {
      const start=shadeXYZ.length/3, r=.12*tree.scale;
      for (const ring of [0,.5,1]) for(let k=0;k<10;k++) {
        const a=k*tau/10, x=tree.x+ring*r*(Math.cos(a)*1.35+.35), z=tree.z+ring*r*(Math.sin(a)*.78+.15);
        shadeXYZ.push(x,yAt(x,z)+1.4,-z);
        shadeRGBA.push(umber.r,umber.g,umber.b, ring===0?.28:ring===.5?.14:0);
      }
      for(let k=0;k<10;k++){
        const n=(k+1)%10;
        shadeIdx.push(start+k,start+10+k,start+10+n,start+10+k,start+20+k,start+20+n,start+10+k,start+20+n,start+10+n);
      }
    }
  }
  if(shadeXYZ.length) {
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(shadeXYZ,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shadeRGBA,4)); g.setIndex(shadeIdx);
    const mat=keep(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
    const roots=new T.Mesh(g,mat); roots.name='groves:rootshade';scene.add(roots);
  }
  // Consolidate every visible band into a small fixed set of draw calls.
  // Crossing a 650-unit band only copies packed instance matrices; walking
  // within one never uploads foliage transforms again.
  const batches=[];
  for(const row of rows.values()){
    row.matrices=new Float32Array(row.samples.length*16);
    row.samples.forEach((s,i)=>{
      temp.position.set(s.x,s.y,-s.z);temp.scale.setScalar(s.scale);temp.rotation.set(0,s.yaw,0);temp.updateMatrix();
      temp.matrix.toArray(row.matrices,i*16);
    });
  }
  function batch(type,variant,geometry,far){
    const bands=Array.from(rows.values()).filter(r=>r.type===type&&r.variant===variant);
    const total=bands.reduce((n,r)=>n+r.samples.length,0);
    if(!total)return;
    const instances=keep(new T.InstancedMesh(geometry,foliage,total));
    instances.name='groves:'+type+(far?':far':'');
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instances.count=0;scene.add(instances);
    batches.push({instances,bands,far,type});
  }
  for(let i=0;i<3;i++){batch('palm',i,trunks[i],false);batch('palm',i,silhouettes[i],true);batch('grass',i,plants[i],false);}
  let lastBand;
  return (air,seconds,env,player)=>{
    clock.value=seconds;breeze.value.set((air?.x??1)*(air?.wind??.4),-(air?.z??0)*(air?.wind??.4));
    bloom.value=env?.season==='winter'||env?.season==='autumn'?0:1;
    const band=Math.floor((player?.z??4450)/650);
    if(band===lastBand)return;
    lastBand=band;
    for(const b of batches){
      const m=b.instances;let n=0;
      for(const row of b.bands){
        const delta=Math.abs(row.band-band);
        if(b.far ? delta<2||delta>7 : delta>1)continue;
        m.instanceMatrix.array.set(row.matrices,n*16);n+=row.samples.length;
      }
      m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
      if(n)m.computeBoundingSphere();
    }
  };
}
