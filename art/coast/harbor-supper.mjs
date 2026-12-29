// Furniture dimensions are also used by the coastal walking colliders.
function paintedBoard(T,keep,parent,x,y,z,width,height,lines,dark,light,back=false){
  if(!globalThis.document)return;
  const paper=document.createElement('canvas');paper.width=512;paper.height=Math.round(512*height/width);
  const ctx=paper.getContext('2d');
  ctx.fillStyle=dark;ctx.fillRect(0,0,paper.width,paper.height);
  ctx.strokeStyle=light;ctx.lineWidth=3;ctx.strokeRect(10,10,paper.width-20,paper.height-20);
  ctx.fillStyle=light;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<lines.length;i++){
    ctx.font='600 '+Math.floor(Math.min(425/lines[i].length,(paper.height-30)/lines.length*.72))+'px sans-serif';
    ctx.fillText(lines[i],256,15+(i+.5)*(paper.height-30)/lines.length,450);
  }
  const tex=keep(new T.CanvasTexture(paper));tex.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(keep(new T.PlaneGeometry(width,height)),keep(new T.MeshStandardMaterial({map:tex,roughness:.86})));
  face.position.set(x,y,z);if(back)face.rotation.y=Math.PI;parent.add(face);
}
export function buildCleanup(T,terr,keep,site,part,batch){
  const yaw=site.yaw??0,ground=terr.surfaceY(site.x,site.z);
  for(const z of [-8,8]){
    part('box','#897252',0,4.8,z,73,3.8,4.6);
    for(const x of [-31,0,31]){
      const px=site.x+x*Math.cos(yaw)+z*Math.sin(yaw),pz=site.z+x*Math.sin(yaw)-z*Math.cos(yaw);
      const foot=Math.min(3,terr.surfaceY(px,pz)-ground-1.1);
      part('box','#796649',x,(6+foot)/2,z,5.1,6-foot,4.8);
    }
  }
  // Reclaimed slatted crates with open tops and material-coloured rims.
  for(let i=-1;i<=1;i++){
    const x=i*24,paint=['#568c83','#aa8758','#668299'][i+1];
    part('box','#736048',x,7,0,22,4,21);
    for(const side of [-1,1]){
      part('box',paint,x,22,side*10,22,30,2.8);
      part('box','#a79974',x,36,side*10,23,3,3.3);
      part('box','#826e51',x+side*10,21,0,2.8,28,18);
      for(const h of [12,23,31])part('box','#b2a07b',x,h,side*11.5,21,1.2,1.2);
    }
  }
  for(const x of [-31,31])part('box','#796044',x,48,-10,5,89,5);
  part('box','#9a7e56',0,75,-10,76,26,5);
  const body=batch(site,'beach:cleanup-crates');body.rotation.y=yaw;body.castShadow=true;
  for(const back of [true,false])paintedBoard(T,keep,body,0,75,back?-12.7:-7.3,73,23,['浜そうじ 回収所'],'#456d68','#f4e5bb',back);
}
export function buildSupperRoom(T,scene,terr,keep,layout,part,batch){
  const {table,seat}=layout;
  // Room decking is level in the harbour, independently of the dunes beneath.
  function roomBatch(point,name){const m=batch(point,name);m.position.y=3;return m;}
  const wood='#86674a',light='#b99b70';
  // A faded reversible mat and a single warm paper pendant mark the dining
  // corner without narrowing the aisle to the rear counter.
  part('box','#ad8d68',0,.6,-27,72,.9,127);
  for(const side of [-1,1])part('box','#698681',side*31,1.15,-27,2.4,.34,125);
  for(const z of [-64,-61,7,10,30,33])part('box','#796c58',0,1.19,z,68,.34,1.2);
  part('cyl','#5d5043',0,178,0,.9,44,.9);
  part('cyl','#8b6c4d',0,155,0,5.3,3,5.3);
  part('orb','#efcc8a',0,145,0,10.8,10.5,10.8);
  for(const y of [138.2,142,146,150.2])part('ring','#b48f65',0,y,0,y===138.2?8.5:10.4,y===138.2?8.5:10.4,7,Math.PI/2);
  for(const x of [-14,14])for(const z of [-14,14])part('cyl',wood,x,22,z,2.8,44,2.8,0,0,x*.004);
  part('cyl',light,0,43,0,27,4.5,27);
  // Indigo linen, woven stripe, cup and saucer at the far edge.
  part('box','#587d82',0,45.4,-1,22,.7,41);
  for(const x of [-9,9])part('box','#cccab0',x,45.9,-1,1,.3,41);
  part('cyl','#c8c1a2',-14,46.5,10,5.3,.9,5.3);
  part('cyl','#62938c',-14,49.8,10,3.2,6.3,3.2);
  part('cyl','#876944',-14,53.1,10,2.55,.34,2.55);
  part('orb','#aa755b',12,49.7,12,3.9,4.2,3.9);
  for(let j=0;j<3;j++){
    part('cyl','#879073',12+j*1.1,54.6,12,0.42,7.8,0.42,0,0,j*.21-.21);
    part('orb','#768469',13.8+j,55.8+j*.6,12,1.8,.55,1.05,0,0,-.36);
  }
  const bench=roomBatch(table,'beach:window-table');bench.castShadow=true;
  for(const x of [-9,9])for(const z of [-7,7])part('box',wood,x,11,z,3,22,3);
  part('cyl',wood,0,22,0,14.5,4,14.5);part('cyl','#bca576',0,24.6,0,13,1.8,13);
  for(const x of [-8,8])part('box','#587e79',x,25.6,0,1.1,.45,16);
  roomBatch(seat,'beach:supper-stool').castShadow=true;
  const menu={x:table.x-33,z:table.z-39};
  part('box',wood,0,71,0,42,43,3);
  for(const x of [-16,16])part('box',wood,x,29,0,3,58,4);
  const board=roomBatch(menu,'beach:supper-chalkboard');board.rotation.y=.65;
  paintedBoard(T,keep,board,0,71,1.7,40,41,['波音食堂','塩焼き　２枚','浜汁　３枚','茶づけ　３枚'],'#36534d','#f6e9c3');
  // Three mutually exclusive spreads, so only the served dish is drawn.
  const servings={};
  for(const recipe of ['grill','broth','rice']){
    part('box','#80604b',0,47,-1,31,2.2,22);
    for(const z of [-11,9])part('box','#ab8d62',0,48.1,z,31,1.9,1.3);
    for(const x of [11,13])part('box','#d1b080',x,49,0,.9,1,15,0,-.08,0);
    if(recipe==='grill'){
      part('orb','#dbd1ab',-1,49.2,-1,11,1.3,6.6);
      part('orb','#a77d48',-1,50.8,-1,7.6,2.6,3.1);
      part('cone','#926e42',-8.1,50.8,-1,3.4,4.1,1.4,0,0,-Math.PI/2);
      for(const x of [-3,0,2])part('box','#795d3c',x,53,-1,.65,.8,2.8,0,.27);
      part('orb','#6a854f',6.8,50,3.6,2.3,1.6,2.2);
    }else{
      part('orb',recipe==='rice'?'#608b8c':'#a15e4c',-2,52,0,8.5,5.2,8.5);
      part('cyl','#e2c396',-2,54.4,0,8.1,.8,8.1);
      part('cyl',recipe==='rice'?'#e3cea8':'#a37e53',-2,55,0,7.45,.7,7.45);
      for(let i=0;i<8;i++){
        const a=i*2.39,r=2.4+i*.49;
        part('orb',['#77805f',recipe==='rice'?'#bd9a76':'#c7875c','#e3c69c'][i%3],-2+Math.cos(a)*r,55.8,Math.sin(a)*r,1.7,.8,1.1);
      }
    }
    const food=roomBatch(table,'beach:window-meal-'+recipe);food.visible=false;servings[recipe]=food;
  }
  part('box','#80604b',0,47,-1,31,2.2,22);
  part('orb','#dbd1ab',-1,49,-1,10,1,6.5);
  for(const x of [8,10])part('box','#c6a57a',x,49.4,.3,.9,1,14,0,-.16,0);
  const empty=roomBatch(table,'beach:window-cleared-tray');empty.visible=false;
  let served=false;
  function clear(){
    served=false;empty.visible=false;
    for(const food of Object.values(servings))food.visible=false;
  }
  return {seat:{...seat,y:29,angle:0},clear,
    serve(recipe){clear();if(servings[recipe]){servings[recipe].visible=true;served=true;}},
    finish(){if(served){clear();empty.visible=true;}},
    get served(){return served;}
  };
}
