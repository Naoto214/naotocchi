// Fishmonger's trays face up toward the aisle. Coordinates are millimetre-like
// world units in a single existing room batch, including the eyes and ice.
const indigo='#496670', pearl='#d8d0b4';
const kinds=[
  {skin:'#829998',edge:'#566f74',belly:'#dacfb5',length:38,width:12.6,height:6,fin:'#adb189'},
  {skin:'#a17d60',edge:'#715949',belly:'#d6ac7b',length:31,width:16,height:7,fin:'#9a7154'},
  {skin:'#bd9c82',edge:'#927a74',belly:'#e9d6bf',length:31,width:15,height:6,fin:'#d6aea3'},
  {skin:'#839a92',edge:'#526c6b',belly:'#dcd6b9',length:44,width:13,height:6.8,fin:'#8d9a87'}
];

function wholeCatch(part,kind,x,z,angle,scale){
  const s=kinds[kind],c=Math.cos(angle),sn=Math.sin(angle);
  const point=(u,v,h)=>[x+scale*(u*c-v*sn),65.8+h*scale,z+scale*(u*sn+v*c)];
  const face=(a,b,c,color)=>part.tri(point(...a),point(...b),point(...c),color);
  const line=(a,b,r,color)=>part.rod(point(...a),point(...b),r*scale,color,6);
  // Belly, cheek and caudal peduncle have distinct cross sections.
  const squid=kind===2;
  const sections=squid?[[.51,.04],[.34,.65],[.04,1],[-.22,.83],[-.33,.48],[-.43,.55],[-.49,.27]]:
    [[.49,.08],[.41,.56],[.26,.9],[.03,1],[-.24,.75],[-.43,.23],[-.50,.10]];
  const ring=(i,j)=>{
    const [along,girth]=sections[i],a=j*Math.PI/5;
    return [along*s.length,-Math.cos(a)*girth*s.width/2,
      s.height*.52+Math.sin(a)*girth*s.height*.5];
  };
  for(let i=1;i<sections.length;i++)for(let j=0;j<10;j++){
    const tint=j<=1?s.edge:j<4?s.skin:j<=6?s.belly:s.skin;
    part.quad(point(...ring(i-1,j)),point(...ring(i,j)),point(...ring(i,j+1)),point(...ring(i-1,j+1)),tint);
  }
  const eyeX=(squid?-.37:.34)*s.length;
  line([eyeX,-s.width*.12,s.height*.79],[eyeX,-s.width*.12,s.height*.99],squid?2.4:1.75,'#dfc38b');
  line([eyeX,-s.width*.12,s.height*.99],[eyeX,-s.width*.12,s.height*1.02],squid?1.65:1.14,'#283638');
  line([eyeX+.48,-s.width*.12-.42,s.height*1.02],[eyeX+.48,-s.width*.12-.42,s.height*1.08],.32,'#faf0dc');
  if(squid){
    for(const side of [-1,1]){
      face([s.length*.36,side*4,3],[.02*s.length,side*12,2],[-.25*s.length,side*4,2],s.fin);
    }
    for(let j=0;j<8;j++){
      const side=(j-3.5)*1.14,reach=j===0||j===7?16:8.6+j%3;
      line([-14,side,2],[-19.5,side*1.5,1.4],.84,s.belly);
      line([-19.5,side*1.5,1.4],[-16-reach,side*1.32+Math.sin(j)*1.6,1],.63,s.belly);
    }
    for(let j=0;j<8;j++){const u=-6+j*1.95;line([u,-2.1,5.7],[u+.7,-1,5.92],.40,'#97796b');}
    return;
  }
  for(const side of [-1,1])face([-.47*s.length,0,3],[-.69*s.length,side*(kind===0?7.3:6.5),1.4],[-.58*s.length,side*.6,2.4],s.fin);
  face([4,-4.6,4.4],[-2,-9.5,2.3],[-6,-6,3],s.edge);
  line([.23*s.length,-3.3,s.height*.83],[.21*s.length,1.7,s.height*.9],.50,s.edge);
  face([3,.4,s.height],[1.2,5.6,s.height*.55],[-3,5,s.height*.56],s.fin);
  if(kind===1){
    for(let j=0;j<6;j++){const u=-8+j*2.8;face([u,-4,3.8],[u-2,-9-j%2,2.9],[u-3.5,-4.8,3.8],s.edge);}
    for(let j=0;j<4;j++){const u=-6+3.7*j;line([u,-3.3,5.9],[u+.9,-1.6,6.7],.85,'#795f4e');}
  }else if(kind===0){
    for(let j=0;j<7;j++){const u=-12+j*1.6;line([u,-.4,5.5],[u-.35,1.2,5.4],.40,pearl);}
    line([6,-2.9,5.3],[6,-2.5,5.8],1.1,indigo);
  }else{
    for(let j=0;j<6;j++){const u=-8+j*2.9;line([u,-3.2,5.55],[u+.25,-2.7,5.75],.42,s.edge);}
    line([17,1.9,4.9],[20.6,.65,3.4],.57,s.edge);
  }
}

export function layFishTrays(part,counter){
  const x=counter.x,z=-counter.z;
  for(let i=0;i<4;i++){
    const middle=z+(i-1.5)*counter.depth/4;
    for(let j=0;j<16;j++){
      const dx=Math.sin(j*7.13+i*1.83)*22,dz=Math.cos(j*3.7+i*.91)*10.5;
      const at=[x+dx,64.3,middle+dz],h=1.2+j%4*.3;
      part.tri(at,[at[0]+3.5,64.4,at[2]+.8],[at[0]+1.6,64.4+h,at[2]-2.1],j%3?'#b9c9bd':'#dbe0ca');
    }
    wholeCatch(part,i,x+[1,-2,2,0][i],middle+[-2,2,1,-1][i],[.21,Math.PI-.13,-.27,.09][i],[.90,1,.76,.84][i]);
    if(i===0)wholeCatch(part,0,x-3,middle+7,Math.PI+.14,.59);
  }
}

export function fitFilletingBench(part,rack){
  const x=rack.x,z=-rack.z;
  part.box(x-8,120,z+3,68,4,30,'#bf935f');
  for(let j=0;j<4;j++)part.rod([x-36+j*13,122.2,z+3],[x-28+j*13,122.2,z+8],.36,'#ab825d',4);
  // Broad deba blade, angled heel, wooden handle and metal collar.
  const heel=[x-15,123.4,z+2],tip=[x+12,123.4,z-4];
  part.quad(heel,tip,[x+7,123.7,z+2],[x-12,123.7,z+8],'#a7b2ad');
  part.tri([x-15,123.6,z+5],[x+12,123.6,z-4],[x+7,124,z+2],'#dce0ce');
  part.rod([x-30,124,z+9],heel,2,'#785339',8);part.rod([x-18,124,z+3.4],heel,2.1,'#505e58',8);
  // Half a citrus on the board and a folded three-layer indigo towel.
  part.rod([x+19,122.6,z+6],[x+19,124.6,z+6],3.7,'#a6a557',9);
  part.rod([x+19,124.65,z+6],[x+19,125,z+6],3.25,'#ded69a',9);
  for(let j=0;j<3;j++)part.box(x+44+j*.5,119.3+j*2,z-1,21,1.7,24,j%2?'#c8c9ad':'#527d7d');
}

const kitchenFish={aji:0,mebaru:1,ika:2,suzuki:3,kisu:0,hirame:3,kurodai:3,saba:0,kasago:1,kawahagi:3};
const proportions={kisu:[1.04,.76,.65],hirame:[1.1,1.6,.48],kurodai:[.87,1.35,1.23],saba:[1.12,1,.92],kasago:[.98,1.18,1.17],kawahagi:[.77,1.25,1.23]};

// Only the selected catch occupies the cooking surface. Return the mesh to the
// cache when the serving slip closes or the player cancels without spending.
export function worktopCatch(T,scene,keep,batch){
  const paint=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide}));
  const cache=new Map();
  const raw=new T.Color('#ffffff'),browned=new T.Color('#d49b5d');
  let current=null,recipe=null,turned=null,placed=0,spitY=0,spitZ=0,centre=0;
  function turnOnSpit(angle){
    current.rotation.x=angle;current.position.y=spitY-centre*Math.cos(angle);
    current.position.z=spitZ-centre*Math.sin(angle);
  }
  function build(key){
    const part=batch('worktop-'+key,scene,paint);
    if(key==='fillets'){
      // Five translucent-looking flakes with a thin strip of skin, fanned along the board.
      for(let i=0;i<5;i++){
        const x=i*4.2-8,z=Math.sin(i*.8)*2,y=.9+i%2*.65;
        part.quad([x-1,y,z-5],[x+5,y+.5,z-4],[x+1,y+1.8,z+6],[x-4,y+.5,z+4],i%2?'#efb6a5':'#e0a18a');
        part.quad([x-1,y,z-5],[x+5,y+.5,z-4],[x+4,y+1.2,z-3.5],[x-1,y+.8,z-4.1],'#807f78');
      }
    }else{
      wholeCatch(part,kitchenFish[key],0,0,0,1.05);
    }
    const mesh=part.finish();
    if(key!=='fillets'){
      mesh.geometry.translate(0,-65.8,0);
      if(proportions[key]){
        const [along,wide,tall]=proportions[key];mesh.geometry.scale(along,tall,wide);
      }
    }
    mesh.geometry.computeBoundingSphere();mesh.receiveShadow=true;
    cache.set(key,mesh);return mesh;
  }
  function clear(){if(current)current.visible=false;current=null;turned=null;}
  return {
    clear,
    place(kind,speciesId,x,y,z){
      clear();if(!Object.hasOwn(kitchenFish,speciesId))return;
      current=cache.get(speciesId)||build(speciesId);
      paint.color.copy(raw);current.visible=true;current.rotation.set(0,0,0);
      current.position.set(x,y,-z);recipe=kind;placed=performance.now();
      if(kind==='grill'){
        spitY=y;spitZ=-z;centre=kinds[kitchenFish[speciesId]].height*.55*(proportions[speciesId]?.[2]??1);
        turnOnSpit(Math.PI*.46);
      }
    },
    turn(){if(current && recipe==='grill' && turned==null)turned=performance.now();},
    serve(){
      if(!current)return;
      if(recipe==='fillet'){
        const {x,y,z}=current.position;current.visible=false;
        current=cache.get('fillets')||build('fillets');current.position.set(x,y,z);current.visible=true;
      }
    },
    update(){
      if(!current || recipe!=='grill')return;
      const now=performance.now(),t=turned==null?0:Math.min(1,(now-turned)/620);
      // The longitudinal axis remains threaded through the fork-supported spit.
      turnOnSpit((.46+t*t*(3-2*t))*Math.PI);
      paint.color.copy(raw).lerp(browned,.36*Math.min(1,(now-placed)/920)+.64*t);
    }
  };
}
