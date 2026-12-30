import {houseMenu} from './beach-pantry.mjs';
// Furniture dimensions are also used by the coastal walking colliders.
export function paintedBoard(T,keep,parent,x,y,z,width,height,lines,dark,light,back=false,menu=false){
  if(!globalThis.document)return;
  const paper=document.createElement('canvas');paper.width=512;paper.height=Math.round(512*height/width);
  const ctx=paper.getContext('2d');
  ctx.fillStyle=dark;ctx.fillRect(0,0,paper.width,paper.height);
  ctx.strokeStyle=light;ctx.lineWidth=3;ctx.strokeRect(10,10,paper.width-20,paper.height-20);
  ctx.fillStyle=light;ctx.textAlign='center';ctx.textBaseline='middle';
  if(menu){
    const width=paper.width,height=paper.height;
    const top=height*.23,row=(height-top-17)/3;
    ctx.globalAlpha=.14;
    for(let i=0;i<90;i++){ctx.fillRect(13+(i*73)%480,14+(i*103)%(height-25),4+i%11,1.2);}
    ctx.globalAlpha=1;ctx.fillStyle='#e5c697';ctx.font='bold 65px serif';ctx.fillText(lines[0],width/2,top*.58,429);
    ctx.strokeStyle='#8aada1';ctx.beginPath();ctx.moveTo(37,top-2);ctx.quadraticCurveTo(167,top+5,278,top-2);ctx.lineTo(475,top+1);ctx.stroke();
    for(let i=0;i<3;i++){
      const yy=top+(i+.5)*row,xx=70;ctx.lineWidth=5;ctx.strokeStyle=i?'#c5b28b':'#a8c9bd';ctx.beginPath();
      if(i===0){
        ctx.moveTo(xx-28,yy);ctx.quadraticCurveTo(xx-7,yy-30,xx+25,yy-1);ctx.quadraticCurveTo(xx+1,yy+22,xx-28,yy);
        ctx.lineTo(xx-43,yy+11);ctx.lineTo(xx-41,yy-14);ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.arc(xx+12,yy-3,2.4,0,2*Math.PI);ctx.fill();
      }else{
        ctx.moveTo(xx-31,yy-1);ctx.quadraticCurveTo(xx+1,yy+52,xx+30,yy-1);ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.moveTo(xx-17,yy-8);ctx.quadraticCurveTo(xx-25,yy-16,xx-18,yy-25);
        ctx.moveTo(xx+3,yy-9);ctx.quadraticCurveTo(xx+12,yy-20,xx+4,yy-29);ctx.stroke();
        if(i===2){ctx.beginPath();ctx.moveTo(xx+14,yy-3);ctx.lineTo(xx+37,yy-31);ctx.stroke();}
      }
      ctx.fillStyle=light;ctx.textAlign='left';ctx.font='600 48px sans-serif';ctx.fillText(lines[i+1],126,yy,342);ctx.textAlign='center';
    }
  }else for(let i=0;i<lines.length;i++){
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
// The paper shade lights a small patch below it. Use the same position for
// the wood, ceramics and the selected fish, without a real-time point light.
export function supperPaint(T,scene,keep,table,grilled=false){
  const lamp=scene.userData.supperLamp??={value:0};
  const paint=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:grilled ? .72 : .81,
    side:grilled?T.DoubleSide:T.FrontSide}));
  paint.customProgramCacheKey=()=>grilled?'coast-supper-charcoal-v1':'coast-supper-lantern-v1';
  paint.onBeforeCompile=shader=>{
    shader.uniforms.supperLight=lamp;
    shader.uniforms.supperTable={value:new T.Vector2(table.x,-table.z)};
    shader.vertexShader='varying vec3 supperWorld,supperLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsupperWorld=(modelMatrix*vec4(transformed,1.)).xyz;supperLocal=position;');
    let fragment=shader.fragmentShader;
    if(grilled)fragment=fragment.replace('#include <color_fragment>',`#include <color_fragment>
      float flesh=smoothstep(.09,.28,dot(vColor,vec3(.28,.59,.13)));
      float skin=smoothstep(.6,3.8,supperLocal.y)*flesh;
      vec3 browned=mix(vec3(.36,.19,.071),vec3(.69,.45,.21),dot(vColor,vec3(.27,.59,.14)));
      float charLine=(1.-smoothstep(.16,.55,abs(sin(supperLocal.x*.76+supperLocal.z*.41+.24*sin(supperLocal.z*1.27)))))
        *smoothstep(-17.,-7.,supperLocal.x)*(1.-smoothstep(6.,11.,supperLocal.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,browned*(1.-.52*charLine),skin*.85);`);
    shader.fragmentShader='uniform float supperLight;uniform vec2 supperTable;varying vec3 supperWorld,supperLocal;\n'+
      fragment.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float pool=1.-smoothstep(11.,82.,distance(supperWorld.xz,supperTable));
        float bounce=mix(.18,.84,smoothstep(3.,54.,supperWorld.y));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.65,.32)*supperLight*pool*bounce;`);
  };
  return paint;
}

export function buildSupperRoom(T,scene,terr,keep,layout,part,batch){
  const {table,seat}=layout;
  // Room decking is level in the harbour, independently of the dunes beneath.
  const glazed=supperPaint(T,scene,keep,table);
  function roomBatch(point,name){const m=batch(point,name,glazed);m.position.y=3;return m;}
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
  part('teacup','#759d91',-14,50.0,10,3.65,6.3,3.65);
  part('cyl','#9a8054',-14,52.13,10,2.98,.12,2.98);
  part('ring','#d6ceb0',-14,52.88,10,3.49,3.49,.79,Math.PI/2);
  // Slip-trailed plum blossoms sit under the glaze on the aisle-facing side.
  for(let i=0;i<3;i++){
    const a=.52+i*.94;
    for(let j=0;j<5;j++){
      const petal=j*Math.PI*.4,arc=a+.14*Math.cos(petal);
      part('orb','#c5c7a5',-14+3.21*Math.cos(arc),50.55+.46*Math.sin(petal),10+3.21*Math.sin(arc),
        .23,.26,.23);
    }
  }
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
  const dishNames={grill:'塩焼き',broth:'浜汁',rice:'茶づけ'};
  const menuLines=houseMenu.map(course=>dishNames[course.recipe]+'　'+course.price+'枚');
  paintedBoard(T,keep,board,0,71,1.7,40,41,['波音食堂',...menuLines],'#36534d','#f6e9c3',false,true);
  // Three mutually exclusive spreads, so only the served dish is drawn.
  const servings={};
  for(const recipe of ['grill','broth','rice']){
    part('box','#80604b',0,47,-1,31,2.2,22);
    for(const z of [-11,9])part('box','#ab8d62',0,48.1,z,31,1.9,1.3);
    for(const x of [11,13])part('box','#d1b080',x,49,0,.9,1,15,0,-.08,0);
    if(recipe==='grill'){
      // A blue-rimmed oval plate leaves room for the selected grilled
      // species. A cut citrus shows its pale pith, wedges and green peel.
      part('orb','#608c91',-2,49.5,-1,14.6,1.56,8.2);
      part('orb','#d6d2b6',-2,50.6,-1,13.9,1.07,7.6);
      part('orb','#729148',7.4,52.3,3.8,2.8,2,2.65,0,-.2,-.3);
      part('cyl','#e7dda6',7.15,53.35,3.8,2.58,.33,2.37,0,0,-.30);
      for(let i=0;i<5;i++){
        const a=i*1.26;
        part('orb','#aebd69',7.15+1.25*Math.cos(a),53.75-.34*Math.cos(a),3.8+Math.sin(a),1.03,.33,.56,0,-a,-.30);
      }
      for(let j=0;j<4;j++)part('orb',j%2?'#668454':'#90a166',-10+j*.7,51.9,4.3,1.16,.71,2.8,0,(j-1.4)*.49,-.15);
    }else{
      const rice=recipe==='rice';
      part('cyl',rice?'#557477':'#71483d',-2,49.7,0,4.2,2.1,4.2);
      // An open-sided bowl with a rolled lip keeps the soup and rice visible
      // from the seated camera as well as directly above the table.
      part('bowl',rice?'#769997':'#a15e4c',-2,53.55,0,10,6.85,10);
      part('ring',rice?'#b3c8bb':'#673f32',-2,56.72,0,9.5,9.5,2.65,Math.PI/2);
      part('cyl',rice?'#cbad80':'#ba905a',-2,56.25,0,9.34,.81,9.34);
      if(rice){
        part('orb','#e9d7b7',-2,56.8,0,6.5,1.6,5.4);
        for(let i=0;i<10;i++){
          const a=i*2.39,r=1+i*.42;
          part('orb','#f1e1c3',-2+Math.cos(a)*r,57.7,Math.sin(a)*r,.91,.53,.49,0,a);
        }
        for(let i=0;i<4;i++)part('orb',i%2?'#d8b28d':'#bd9679',-3+i*1.4,58.6-i*.1,1+i*.15,1.76,.62,.85,0,-.32+i*.16);
        for(let i=0;i<4;i++)part('box','#50675b',-4+i*1.36,58.9,-.8+i*.3,.5,.24,4.2,0,.39-.1*i,.08);
      }else{
        // A section of skin-on rockfish, thick half-moon radish,
        // scallion spirals and carrot are different shapes in the broth.
        part('orb','#d6b68d',-4.8,56.95,-.3,3.7,1.25,2.01,0,-.41,.1);
        part('orb','#946545',-4.75,57.7,-.8,3.6,.51,.93,0,-.41,.1);
        part('cyl','#e4cf9e',1,56.95,3.6,2.6,1.03,2.32,0,0,.09);
        part('box','#cf8a56',1.2,57.08,-3.1,3.66,1.2,2.4,.09,.43);
        for(const [u,v] of [[-6,2],[-.5,-5.1],[2.4,-.6],[-4.8,3.5]]){
          part('ring','#91a459',u,57.55,v,.98,.9,.86,Math.PI/2,.18);
        }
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
    scene.userData.coastKitchen?.clearPlate();
  }
  return {seat:{...seat,y:29,angle:0},clear,
    serve(recipe,species){
      clear();
      if(!servings[recipe])return;
      servings[recipe].visible=true;served=true;
      if(recipe==='grill')scene.userData.coastKitchen?.plate(species,table);
    },
    finish(){if(served){clear();empty.visible=true;}},
    get served(){return served;}
  };
}
