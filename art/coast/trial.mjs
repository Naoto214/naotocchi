// World Z increases toward the bow of the pier map; Three uses -Z.

const finds = [
  {x: -56, z: -79, name: 'サクラガイ', color: '#f5a69e', note: '光が肩を透かす、薄桃色の二枚貝。'},
  {x: 96, z: 26, name: 'タカラガイ', color: '#ce9564', note: '波に磨かれた背中に、小さなまだら模様。'},
  {x: -123, z: 45, name: 'ホタテガイ', color: '#f8d7a4', note: '扇の骨のような筋に、白い砂が残っている。'}
];

// Cut a scalloped basin into a series of weathered ledges. Share the rings
// between faces so the pool stays watertight at every viewing angle.
function proceduralPool(T, parent, keep) {
  const positions=[], colors=[], index=[];
  const color=new T.Color();
  const rings=[[.02,1,'#458779'], [.43,2,'#66a89b'], [.66,3,'#83c6af'],
    [.72,7,'#5c7666'], [.84,15,'#66534b'], [.95,11,'#96785f'], [1.04,-4,'#82715e']];
  const n=64;
  for (const [r,h,tint] of rings) {
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n, rough=1+.09*Math.sin(3*a+.7)+.05*Math.cos(7*a);
      const relief=r>.7 ? Math.sin(a*3+.5)*5+Math.cos(a*7)*2 : 0;
      positions.push(-30+133*r*rough*Math.cos(a),h+relief,63*r*rough*Math.sin(a));
      color.set(tint).multiplyScalar(.94+.07*Math.cos(a*4+r));
      colors.push(color.r,color.g,color.b);
    }
  }
  for(let j=0;j<rings.length-1;j++) for(let i=0;i<n;i++) {
    const k=j*n+i,l=j*n+(i+1)%n;
    index.push(k,l,k+n,l,l+n,k+n);
  }
  const geo=keep(new T.BufferGeometry());
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index); geo.computeVertexNormals();
  const mat=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.67,side:T.DoubleSide}));
  parent.add(new T.Mesh(geo,mat));

  // An overturned hand basket on the high side, built from bent hoops.
  const wicker=keep(new T.MeshStandardMaterial({color:'#bd905a',roughness:.9}));
  const hoop=keep(new T.TorusGeometry(19,1.7,5,28,Math.PI));
  for(let i=0;i<6;i++) {
    const rib=new T.Mesh(hoop,wicker);rib.rotation.y=Math.PI/2;
    rib.position.set(88+i*9,1,-19);parent.add(rib);
  }
  const lath=keep(new T.CylinderGeometry(1,1,48,5));
  for(let i=0;i<9;i++) {
    const a=i*Math.PI/8, slat=new T.Mesh(lath,wicker);
    slat.rotation.z=Math.PI/2; slat.position.set(110,1+19*Math.sin(a),-19+19*Math.cos(a));parent.add(slat);
  }
}

// Same sampling spots and collecting rules for both art pipelines.
function strandShell(T, id, keep) {
  const positions=[],colors=[],indices=[], color=new T.Color();
  const n=30;
  for(let row=0;row<6;row++) for(let i=0;i<=n;i++) {
    const t=row/5,u=i/n, a=(u-.5)*(id===1?Math.PI*1.94:2.15);
    const ridge=.8+.2*Math.cos(i*Math.PI), scale=id===1?12:16;
    positions.push(Math.sin(a)*scale*t,1+Math.sin(t*Math.PI)*4*ridge+t*ridge,
      Math.cos(a)*t*scale*(id===1?.67:1.12));
    color.set(finds[id].color).multiplyScalar(.7+.3*ridge+.12*t); colors.push(color.r,color.g,color.b);
    if(row&&i){const k=row*(n+1)+i;indices.push(k-1,k,k-n-2,k,k-n-1,k-n-2);}
  }
  const g=keep(new T.BufferGeometry());
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return new T.Mesh(g,keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.38,side:T.DoubleSide})));
}

export async function mountCoast(T,scene,world,M,terr,keep,variant,trial,signal) {
  const site=world.harbour.artStudy;
  const {addForeshore}=await import('./foreshore.mjs');
  if(signal.aborted)return;
  const update=addForeshore(T,scene,world,M,terr,keep);
  const bed=new T.Group();
  const height=(x,z)=>terr.surfaceY(x,z);
  bed.position.set(site.x,height(site.x,site.z),-site.z);
  scene.add(bed);
  const pieces=finds.map((find,id)=>{
    const z=site.z+find.z;
    // Leave a standing place between each shell and the boat-only water.
    const x=Math.max(site.x+find.x,M.shoreX(world,z)+50);
    const shell=strandShell(T,id,keep);
    shell.position.set(x,height(x,z)+1,-z);shell.rotation.y=id*1.4;
    shell.visible=!trial.picked.has(id);
    scene.add(shell);return {x,z,shell,id,name:find.name,note:find.note};
  });
  const life=site.harborLife ? await import('./shore-life.mjs') : null;
  if(signal.aborted)return;
  const activities=life?.addShoreLife(T,scene,world,M,terr,keep,trial);
  trial.notes=activities?.notes;
  trial.near=(player)=>{
    const action=activities?.near(player);
    if(action)return action;
    let nearest=null,range=96;
    for(const p of pieces){
      const d=Math.hypot(player.x-p.x,player.z-p.z);
      if(p.shell.visible && d<range){nearest=p;range=d;}
    }
    if(nearest)return nearest;
    const r=site.rack;
    if(Math.hypot(player.x-r.x,player.z-r.z)<155)return {label:'干し網をしらべる',hint:'軒先で魚を干している。磯で拾った貝も見比べられる。',rack:true};
    return null;
  };
  trial.collect=(player)=>{
    const p=trial.near(player);
    if(!p)return null;
    if(p.life)return activities.act(p.life);
    if(p.rack)return trial.found===3 ? '拾った3種が揃った。市場ではサクラガイの薄桃色を「朝焼け色」と呼ぶ。' :
      '潮風で魚の開きが乾いていく。桟橋の手前の磯に、形の違う貝が3種あるそうだ。';
    trial.notes?.record(p.name);
    trial.picked.add(p.id);
    p.shell.visible=false;
    trial.found++;
    return p.name+'　'+p.note+'（磯の貝 '+trial.found+'/3）';
  };
  trial.update=(air,seconds,player,env)=>{update(air,seconds,env,player);activities?.update(seconds,player,env,air);};
  const rack=new T.Group();
  rack.position.set(site.rack.x,height(site.rack.x,site.rack.z),-site.rack.z);
  rack.rotation.y=Math.PI/2;scene.add(rack);
  function basicRack() {
    const wood=keep(new T.MeshStandardMaterial({color:'#987052',roughness:.86}));
    const fish=keep(new T.MeshStandardMaterial({color:'#93a8a4',roughness:.48}));
    const timber=keep(new T.BoxGeometry(1,1,1));
    function beam(x,y,z,w,h,d){const m=new T.Mesh(timber,wood);m.scale.set(w,h,d);m.position.set(x,y,z);rack.add(m);}
    for(const x of [-65,65]){beam(x,55,0,8,110,8);beam(x,3,0,17,6,48);}
    beam(0,108,0,143,6,7);
    const body=keep(new T.SphereGeometry(1,8,8));
    for(let i=0;i<7;i++){
      const m=new T.Mesh(body,fish);
      m.scale.set(5,13+i%3,3);m.position.set(-49+i*16,85,1);rack.add(m);
      beam(m.position.x,100,0,1,12,1);
    }
  }
  if(variant==='A'){
    proceduralPool(T,bed,keep);basicRack();trial.state='ready';return;
  }
  const {GLTFLoader}=await import('../../vendor/three-0.170.0/loaders/GLTFLoader.js');
  const loader=new GLTFLoader();
  const models=[
    {url:new URL('./tidepool.glb',import.meta.url),parent:bed,fallback:()=>proceduralPool(T,bed,keep)},
    {url:new URL('./drying-rack.glb',import.meta.url),parent:rack,fallback:basicRack}
  ];
  let failed=false;
  await Promise.all(models.map(async ({url,parent,fallback})=>{
    try{
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error('GLB '+response.status);
      const model=await loader.parseAsync(await response.arrayBuffer(),url.href);
      model.scene.traverse(node=>{
        if(!node.isMesh)return;
        if(signal.aborted){node.geometry.dispose();node.material.dispose();}
        else {keep(node.geometry);keep(node.material);}
      });
      if(!signal.aborted)parent.add(model.scene);
    }catch(error){
      if(!signal.aborted){fallback();failed=true;console.warn('Coast asset',error);}
    }
  }));
  trial.state=failed?'fallback':'ready';
}
