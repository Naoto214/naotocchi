import {stockTray} from './market-stock.mjs';
import {supperPaint} from './harbor-supper.mjs';
// Fishmonger's trays face up toward the aisle. Coordinates are millimetre-like
// world units in a single existing room batch, including the eyes and ice.
const indigo='#496670', pearl='#d8d0b4';
const kinds=[
  {skin:'#829998',edge:'#566f74',belly:'#dacfb5',length:38,width:12.6,height:6,fin:'#adb189'},
  {skin:'#a17d60',edge:'#715949',belly:'#d6ac7b',length:31,width:16,height:7,fin:'#9a7154'},
  {skin:'#bd9c82',edge:'#927a74',belly:'#e9d6bf',length:31,width:15,height:6,fin:'#d6aea3'},
  {skin:'#839a92',edge:'#526c6b',belly:'#dcd6b9',length:44,width:13,height:6.8,fin:'#8d9a87'}
];

const localColours={
  iwashi:{skin:'#6f939f',edge:'#486777',belly:'#d1d0bb',fin:'#92a39a'},
  tachiuo:{skin:'#9fb2bf',edge:'#899ca7',belly:'#d6ddd5',fin:'#99aab3'},
  saba:{skin:'#527f87',edge:'#38565f',belly:'#d2ceba',fin:'#708f8c'},
  hirame:{skin:'#8c8668',edge:'#6b6e55',belly:'#b2aa83',fin:'#938e6b'},
  kisu:{skin:'#bca988',edge:'#9e937c',belly:'#e8d7b7',fin:'#d7c49f'},
  kurodai:{skin:'#7e8987',edge:'#596966',belly:'#c4c7b7',fin:'#7a8883'},
  kasago:{skin:'#ab795b',edge:'#865b48',belly:'#cd9b74',fin:'#a86b50'},
  kawahagi:{skin:'#9c997b',edge:'#787961',belly:'#c4b78f',fin:'#aba182'}
};
function wholeCatch(part,kind,x,z,angle,scale,species=null){
  const s=species?{...kinds[kind],...localColours[species]}:kinds[kind],c=Math.cos(angle),sn=Math.sin(angle);
  const point=(u,v,h)=>[x+scale*(u*c-v*sn),65.8+h*scale,z+scale*(u*sn+v*c)];
  const face=(a,b,c,color)=>part.tri(point(...a),point(...b),point(...c),color);
  const line=(a,b,r,color)=>part.rod(point(...a),point(...b),r*scale,color,6);
  if(species==='tachiuo'){
    // A single silver ribbon tapers to a whip tip. The dorsal edge follows
    // the slight curve that lets this long catch fit the cutting board.
    function ringAt(i,j){
      const t=i/12,u=22-45*t,curve=4*Math.sin(t*Math.PI*1.5)-1;
      const girth=i===0?.52:Math.max(.05,1-Math.pow(t,1.7)),a=j*Math.PI*.25;
      return [u,curve+Math.cos(a)*4.1*girth,3.3+Math.sin(a)*2.7*girth];
    }
    for(let i=1;i<=12;i++)for(let j=0;j<8;j++){
      part.quad(point(...ringAt(i-1,j)),point(...ringAt(i,j)),point(...ringAt(i,j+1)),point(...ringAt(i-1,j+1)),j<2?s.belly:j<5?s.skin:s.edge);
    }
    for(let i=2;i<11;i++){
      const edge=ringAt(i,4),next=ringAt(i+1,4);
      face(edge,[edge[0]-1.7,edge[1]-2,edge[2]+.45],next,s.fin);
    }
    line([19,-1,5.1],[19,-1,5.7],1.25,'#485d67');
    line([16,2,4.5],[21,1,3.6],.35,'#657782');
    return;
  }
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
  if(species==='iwashi'){
    for(let i=0;i<6;i++){
      const u=-9+i*3.5;line([u,1.5,5.8],[u+.1,1.5,6.1],.67,'#41596d');
    }
  }else if(species==='hirame'){
    line([eyeX+2,1.6,4.9],[eyeX+2,1.6,6.4],1.4,'#ddc69a');
    line([eyeX+2,1.6,6.4],[eyeX+2,1.6,6.8],.85,'#38483f');
    for(let i=0;i<8;i++){const u=-8+i*2.5,v=Math.sin(i*2)*2.4;line([u,v,5.8],[u+.5,v,6.2],.94,'#b0a483');}
  }else if(species==='saba'||species==='kurodai'){
    for(let i=0;i<6;i++){
      const u=-10+i*3.2;
      line([u,-4,5.1],[u-.7,-2,5.9],.62,s.edge);
      line([u-.7,-2,5.9],[u+.9,0,6.2],.65,s.edge);
    }
  }else if(species==='kasago'){
    for(let i=0;i<8;i++){
      const u=-10+i*2.7,v=Math.sin(i*1.7)*3.1;
      line([u,v,5.8],[u+.3,v,6.2],1.05,i%2?'#cc9b62':'#7b584c');
    }
  }else if(species==='kawahagi'){
    face([7,-5,4.9],[9,-11,4.9],[8.6,-4.2,4.9],'#777868');
    line([13,-1.8,5.3],[17.9,0,4.2],.6,'#6f705c');
  }
}

export function layFishTrays(part,counter){
  for(let i=0;i<4;i++){
    const {x,z:middle,halfDepth}=stockTray(counter,i);
    // The ice beds are continuous and sit inside the existing cedar rails.
    // Each shard has a clear blue edge and a wet cut face rather than looking
    // like a triangle printed on the bottom of an empty tray.
    part.finishAs?.(4);
    const bed=(col,row)=>{
      const seed=Math.sin(col*9.15+row*7.72+i*6.13);
      return [x-22.5+col*6.40+seed*.62,64.85+.52*Math.cos(col*8.6+row*2.8+i)+.27*Math.sin(row*7.3),middle-halfDepth+.7+row*(halfDepth-.9)*.5+.65*seed];
    };
    for(let col=0;col<7;col++)for(let row=0;row<4;row++){
      const a=bed(col,row),b=bed(col+1,row),c=bed(col+1,row+1),d=bed(col,row+1);
      const tint=['#7c9491','#91a4a0','#839d9c','#98aaa5'];
      part.tri(a,d,b,tint[(row+col*7+i)%4]);part.tri(d,c,b,tint[(row*7+col+i)%4]);
    }
    for(let j=0;j<42;j++){
      const col=j%9,row=Math.floor(j/9);
      const dx=-22+col*5.1+.65*Math.sin(j*4+i);
      const dz=-halfDepth+1.3+row*(2*halfDepth-5)/4+.5*Math.cos(j*3.7+i);
      const a=[x+dx,65.0,middle+dz],b=[a[0]+3.2,65.0,a[2]-.7],c=[a[0]+3.1,65.0,a[2]+2.15],d=[a[0]+.25,65.0,a[2]+2.9];
      const top=[a[0]+1.1,65.8+.83*Math.cos(j*3),a[2]+1.2];
      part.tri(a,top,d,'#8ca3a1');part.tri(d,top,c,'#becac1');part.tri(c,top,b,'#a2b5b1');part.tri(b,top,a,'#79908d');
    }
    part.finishAs?.(0);
  }
}

export function fitFilletingBench(part,rack){
  const x=rack.x,z=-rack.z;
  part.box(x-8,120,z+3,68,4,30,'#bf935f');
  for(let j=0;j<4;j++)part.rod([x-36+j*13,122.2,z+3],[x-28+j*13,122.2,z+8],.36,'#ab825d',4);
  // A narrow rack at the dry edge receives the movable knife after serving.
  part.box(x-7,122.6,z-9.8,40,1.2,3.4,'#8f7357');
  // Half a citrus on the board and a folded three-layer indigo towel.
  part.rod([x+19,122.6,z+6],[x+19,124.6,z+6],3.7,'#a6a557',9);
  part.rod([x+19,124.65,z+6],[x+19,125,z+6],3.25,'#ded69a',9);
  for(let j=0;j<3;j++)part.box(x+44+j*.5,119.3+j*2,z-1,21,1.7,24,j%2?'#c8c9ad':'#527d7d');
}

const kitchenFish={iwashi:0,tachiuo:3,aji:0,mebaru:1,ika:2,suzuki:3,kisu:0,hirame:3,kurodai:3,saba:0,kasago:1,kawahagi:3};
const proportions={iwashi:[.84,.84,.76],tachiuo:[1.13,1,.83],kisu:[1.04,.76,.65],hirame:[1.1,1.6,.48],kurodai:[.87,1.35,1.23],saba:[1.12,1,.92],kasago:[.98,1.18,1.17],kawahagi:[.77,1.25,1.23]};

// Only the selected catch occupies the cooking surface. Return the mesh to the
// cache when the serving slip closes or the player cancels without spending.
export function worktopCatch(T,scene,keep,batch,rack=null){
  const paint=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide}));
  const cache=new Map();
  const raw=new T.Color('#ffffff'),browned=new T.Color('#d49b5d');
  let current=null,recipe=null,turned=null,placed=0,spitY=0,spitZ=0,centre=0,cutAt=null;
  let knife=null,plated=null;
  function stowKnife(){
    cutAt=null;
    if(!knife)return;
    knife.position.set(rack.x-13,124.1,-rack.z-10);knife.rotation.set(0,.08,0);
  }
  if(rack){
    const steel=keep(paint.clone()),p=batch('market-fillet-knife',scene,steel);
    p.quad([0,0,0],[23,0,-2],[18,.25,4],[.8,.3,5.1],'#a5b2af');
    p.tri([.8,.34,5.1],[23,.15,-2],[18,.45,4],'#d5ddce');
    p.rod([-11,0,1.6],[0,0,1.6],1.7,'#776048',8);
    p.rod([-1.8,0,1.6],[0,0,1.6],1.86,'#536565',7);
    knife=p.finish();stowKnife();
  }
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
      wholeCatch(part,kitchenFish[key],0,0,0,1.05,key);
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
  function clear(){if(current)current.visible=false;current=null;turned=null;stowKnife();}
  return {
    clear,
    clearPlate(){if(plated)plated.visible=false;},
    plate(species,table){
      if(!Object.hasOwn(kitchenFish,species))return;
      let stock=cache.get(species);
      if(!stock){stock=build(species);stock.visible=false;}
      // Borrow the finished kitchen geometry. One service mesh covers every
      // order and shares its fish's profile and species-specific markings.
      if(!plated){
        plated=new T.Mesh(stock.geometry,supperPaint(T,scene,keep,table,true));
        plated.name='coast:plated-fish';plated.receiveShadow=true;scene.add(plated);
      }
      const geo=stock.geometry;
      if(!geo.boundingBox)geo.computeBoundingBox();
      const bounds=geo.boundingBox,scale=Math.min(23/(bounds.max.x-bounds.min.x),11/(bounds.max.z-bounds.min.z));
      plated.geometry=geo;plated.scale.setScalar(scale);plated.rotation.y=.14;
      const center=(bounds.max.x+bounds.min.x)*.5*scale;
      plated.position.set(table.x-3-center*Math.cos(.14),54.35-bounds.min.y*scale,-table.z-1.55+center*Math.sin(.14));
      plated.userData.species=species;plated.visible=true;
    },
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
    cut(){if(current && recipe==='fillet')cutAt=performance.now();},
    turn(){if(current && recipe==='grill' && turned==null)turned=performance.now();},
    serve(){
      if(!current)return;
      if(recipe==='fillet'){
        stowKnife();const {x,y,z}=current.position;current.visible=false;
        current=cache.get('fillets')||build('fillets');current.position.set(x,y,z);current.visible=true;
      }
    },
    update(){
      if(!current)return;
      if(recipe==='fillet'){
        if(knife && cutAt!==null){
          const step=Math.min(1,(performance.now()-cutAt)/730),stroke=Math.abs(Math.cos(step*Math.PI*2));
          knife.rotation.set(-1.15,.92,0);
          knife.position.set(current.position.x-9+step*12,current.position.y+2.8+stroke*9,current.position.z+stroke*4);
        }
        return;
      }
      if(recipe!=='grill')return;
      const now=performance.now(),t=turned==null?0:Math.min(1,(now-turned)/620);
      // The longitudinal axis remains threaded through the fork-supported spit.
      turnOnSpit((.46+t*t*(3-2*t))*Math.PI);
      paint.color.copy(raw).lerp(browned,.36*Math.min(1,(now-placed)/920)+.64*t);
    }
  };
}
