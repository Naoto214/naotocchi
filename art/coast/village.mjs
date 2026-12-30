import {paintedBoard} from './harbor-supper.mjs';
import {dressWindowBay,marketEntrance} from './house-fronts.mjs';
import {coverCoastalPitch,roofFinish} from './roof-tiles.mjs';
import {roomSurface} from './house-light.mjs';
import {addFishingRounds,quayService,supperKitchen} from './harbor-day.mjs';
import {displayCatch} from './market-stock.mjs';
import { worktopCatch } from './fish-counter.mjs';
import { counterCards } from './seaside-lettering.mjs';
import { coastGrain } from './groves.mjs';
import { furnishCoastalRoom } from './room-carpentry.mjs';
import { addMarketPavilion, fitMarketHall } from './market-pavilion.mjs';

// Salt-tolerant groundcover grows along the dune contour. The free width
// of the walking routes includes the whole spread of each rosette.
export function capeBermColonies(world,home,terr){
  const west=home.x-home.width/2,rows=[];
  const paths=[...(world.segments||[]),...(world.harbour?.artStudy?.quayRoad||[])];
  const banks=[[-342,237,80,28],[-298,318,86,35],[-228,385,118,32],[-433,132,64,29],
    [-69,-28,48,21],[-77,26,40,18],[-391,384,70,20]];
  for(const [patch,[dx,dz,long,short]] of banks.entries())for(let i=0;i<9;i++){
    const angle=i*2.39996+patch*.83,r=Math.sqrt(i/9);
    const u=Math.cos(angle)*r*long,v=Math.sin(angle)*r*short;
    const x=west+dx+u+v*.36,z=home.z+dz+.34*u-v,y=terr.surfaceY(x,z);
    if(y<14 || y>128)continue;
    const onRoad=paths.some(({a,b,half=55})=>{
      const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz||1;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len));
      return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<half+29;
    });
    if(!onRoad)rows.push({x,y,z,i,patch});
  }
  return rows;
}

// Working bays on the two walls that actually face the market lane. The
// sorting bench and tree trunks fit inside the original solid foundation.
// Only roofs, branches and lines above head height project over the lane.
function addMarketWorkfront(layer,home,terr,world) {
  const cape=home.spot==='capeHome';
  const west=home.x-home.width/2, z=home.z, half=home.depth/2;
  const pt=(out,y,along)=>[west-out,y,-z-along];
  const board=(out,y,along,width,height,len,paint)=>layer.box(west-out,y,-z-along,width,height,len,paint);
  const rod=(a,b,r,t,n=5)=>layer.rod(pt(...a),pt(...b),r,t,n);
  const skin=(a,b,c,d,col)=>layer.quad(pt(...a),pt(...b),pt(...c),pt(...d),col);
  const ground=(out,along)=>terr.surfaceY(west-out,z+along);
  const cedar='#88694e',edge='#b69a70',blue=cape?'#566e66':'#536b72',dim='#554e3f';
  const span=cape?90:108,lip=cape?68:48;
  // A real sloping hood over the work surface. Its deeper shade and three
  // brackets can be seen from the beach as well as along the opposite side.
  const top=178,bottom=cape?153:158;
  const cols=cape?9:8;
  const shades=cape?['#82908b','#91988c','#7e8981']:['#777f77','#828a83','#737f7c'];
  for(let j=0;j<cols;j++){
    const l=-span+j*2*span/cols,r=l+2*span/cols;
    skin([7,top,l],[lip,bottom,l],[lip,bottom,r],[7,top,r],shades[(j*7)%3]);
    skin([7,top-4,r],[lip,bottom-4,r],[lip,bottom-4,l],[7,top-4,l],j%2?'#ac8551':'#a2825a');
    if(j)rod([7,top+.6,l],[lip,bottom+.6,l],1.1,'#a3a89a',4);
  }
  board(lip,bottom-3,0,5.5,7,2*span+8,cedar);
  board(8,top,0,9,7,2*span+9,dim);
  for(const v of [-span+4,0,span-4]){
    rod([9,139,v],[lip-8,bottom-4,v],3.2,cedar,4);
    rod([8,top-5,v],[lip+3,bottom-4,v],3.2,'#af9068',4);
  }
  if(cape){
    // The shed has grown out in two stages. An offset gable above the
    // mending light sits across the pent roof: from the quay the roofline
    // now has a working attic, rather than one flat strip below a dormer.
    const center=-24,wide=46,high=235,ledge=172,over=74;
    for(const side of [-1,1]){
      const v=center+side*wide;
      skin([5,ledge+2,v],[over,ledge-4,v],[over,high-8,center],[5,high,center],'#697c77');
      skin([over,high-12,center],[over,ledge-8,v],[5,ledge-2,v],[5,high-4,center],'#a98760');
      rod([over,ledge-6,v],[over,high-9,center],3.1,cedar);
      for(let j=1;j<=3;j++){
        const t=j/4;
        rod([6,ledge+2+(high-ledge-2)*t,v+(center-v)*t],[over,ledge-4+(high-ledge-4)*t,v+(center-v)*t],.92,'#91a197',4);
      }
    }
    layer.tri(pt(over-4,ledge-4,center-wide),pt(over-4,high-11,center),pt(over-4,ledge-4,center+wide),'#b7956b');
    board(over,ledge-4,center,6,6,wide*2+7,dim);
    board(over-1,192,center,4,28,25,'#4f5047');
    for(let j=0;j<4;j++)board(over+1,182+6*j,center,3,2.7,23,'#aa9069');
    for(const side of [-1,1]){
      rod([8,157,center+side*wide],[over-2,168,center+side*wide],3.2,cedar);
      board(over+1,192,center+side*15,4,32,3.4,cedar);
    }
    rod([4,high+1,center],[over+3,high-7,center],3,'#738077',7);
  }
  // Continuous shadow-lapped weatherboards carry the window and side
  // workbench. From farther down the lane the dry gray ends and the dark
  // base are legible even before the narrow net can be seen.
  const stain=cape?['#7e7665','#948475','#947e65','#887d6a']:['#78817a','#8c8b78','#837f6d','#777b6d'];
  for(let j=0;j<8;j++){
    const y=6+j*8.2;
    skin([12.8,y,-half+8],[12.8,y,half-8],[9.3,y+8.1,half-8],[9.3,y+8.1,-half+8],stain[j%4]);
  }
  board(12,70,0,8,6,2*half-11,'#a19176');
  for(const side of [-1,1]){
    board(12,94,side*(half-8),11,182,9,cedar);
    rod([10,177,side*(half-12)],[10,211,side*(half-44)],3.3,'#907450',4);
  }
  // Recessed glazing sits behind the jambs and inner sash. The two hinged
  // cedar shutters open towards the weather without occluding the entrance.
  const length=cape?146:181,sill=76,head=149;
  board(9,(head+sill)/2,0,5,head-sill+9,length+8,dim);
  const bays=cape?4:5;
  for(let j=0;j<bays;j++){
    const left=-length/2+j*length/bays+2,right=left+length/bays-3;
    skin([12,sill+3,left],[12,sill+3,right],[12,head-3,right],[12,head-3,left],j%2?'#6f8b84':'#80958b');
    skin([12.35,sill+3,left],[12.35,sill+3,right],[12.35,sill+17+j%3*2,right],[12.35,sill+13,left],'#596e65');
    board(15,(head+sill)/2,left-2,5.4,head-sill,3.7,cedar);
  }
  for(const sign of [-1,1]){
    const hinge=sign*(length/2+2),far=hinge+sign*(cape?26:23);
    const end=cape?25:22;
    skin([14,sill,hinge],[end,sill,far],[end,head,far],[14,head,hinge],blue);
    for(let j=0;j<8;j++){
      const y=sill+4+j*8.1;
      skin([15,y,hinge],[end+1,y,far],[end+3,y+3.1,far],[17,y+3.1,hinge],j%3?'#819387':'#96a08e');
    }
    rod([end+2,sill,far],[end+2,head,far],1.8,'#b19a73',4);
  }
  board(15,head-18,0,6.4,4.1,length+2,cedar);
  board(19,sill-3,0,24,6,length+13,edge);
  // Raised sills are used for different jobs at the two houses. A net is
  // stretched between the cape's two battens, with a few cork floats at
  // the seam. The fish hall instead has shallow slatted delivery boxes.
  if(cape){
    const left=-68,right=8,cap=119;
    for(const v of [left,right])rod([25,sill+1,v],[26,cap+3,v],1.9,cedar);
    rod([26,cap,left],[26,cap,right],1.3,dim);
    for(let k=-4;k<=12;k++){
      const v=left+k*9.5;
      for(const sign of [-1,1]){
        const a=Math.max(0,sign===1?left-v:v-right),b=Math.min(34,sign===1?right-v:v-left);
        if(b-a>2)rod([26,cap-a,v+sign*a],[26,cap-b,v+sign*b],.63,'#aaa384',4);
      }
    }
    for(let j=0;j<4;j++)rod([26,cap,left+8+j*18],[26,cap,left+13+j*18],2.2,'#d59d62',6);
    board(26,sill+3,32,9,4,28,'#aa8b5c');
    rod([23,sill+8,20],[26,sill+9,46],2,'#d4b98b',4);
  }else{
    for(let j=0;j<3;j++){
      const v=-53+j*45;
      board(21,sill+4,v,15,3,34,'#bea278');
      for(const s of [-1,1])board(21,sill+8,v+s*17,15,9,2.4,cedar);
      for(const y of [sill+5,sill+10])board(28,y,v,2.5,3.5,34,'#b39973');
      board(20,sill+7,v,9,3.5,17,j===0?'#8d9690':'#aa8b64');
    }
  }
  // Graded footings and a low planted verge follow the sand on each side
  // of the bay. Closely fitted inclined courses read as load-bearing masonry.
  let i=0;
  for(let v=-half+7;v<half-5;){
    const next=Math.min(half-5,v+23+(i*19%16)),y=ground(20,(v+next)*.5);
    const col=['#a49172','#8d8870','#b2a387','#94917a'][i%4];
    skin([22,y-.8,v],[22,y-.8,next-.8],[17,y+13,next-.6],[17,y+14,v+.7],col);
    skin([17,y+14,v+.7],[17,y+13,next-.6],[7,y+15,next-1.7],[7,y+16,v+1.5],'#baab8e');
    v=next;i++;
  }
  // One espalier is trained to a cane at the cape's rear corner. Thick
  // limbs remain against the wall, while crown tips follow the wind over
  // the verge. Light and dark sides are folded solid leaves, not alpha cards.
  const leaf=(start,dx,dy,dz,width,upper,lower)=>{
    const [px,py,pz]=start,dist=Math.hypot(dx,dz)||1,wx=-dz/dist*width,wz=dx/dist*width;
    const a=pt(px,py,pz),b=pt(px+dx,py+dy,pz+dz);
    const m=pt(px+dx*.53,py+dy*.50+2.2,pz+dz*.53);
    const l=pt(px+dx*.43+wx,py+dy*.45,pz+dz*.43+wz),r=pt(px+dx*.43-wx,py+dy*.45,pz+dz*.43-wz);
    layer.tri(a,m,l,upper);layer.tri(l,m,b,upper);layer.tri(a,r,m,lower);layer.tri(r,b,m,lower);
  };
  const patch=(along,count,height,paint)=>{
    const base=ground(19,along)+5;
    for(let j=0;j<count;j++){
      const a=2.39996*j+.27,around=Math.sin(a),len=height*(.66+.33*Math.abs(Math.cos(j*2.12)));
      const v=along+(j%3-1)*4.3;
      leaf([16+(j%2)*3,base+1,v],4+7*Math.cos(a),len,around*len*.63,4.2+1.5*(j%3),paint[j%3],paint[(j+1)%3]);
    }
  };
  for(const [u,h] of [[-.91,39],[-.78,52],[-.60,39],[.63,44],[.81,53],[.92,35]])
    patch(half*u,12,h,cape?['#68855a','#87965c','#a0ac77']:['#708b74','#91a48a','#748166']);
  if(!cape)return;
  const rootV=half*.81;
  const y0=ground(18,rootV),bark='#8f7e60';
  // Curved tapered cross-sections share the same ring at each bend.
  // Branches only fan out once they clear a dog walking on the actual sand.
  const treePoint=([u,h,v])=>[u,
    Math.max(y0+h,(u>30 || rootV+v>half+8)?ground(u,rootV+v)+135:-100),
    rootV+v];
  function limb(knots,radii){
    const rings=knots.map((q,i)=>{
      const current=new Array(6),center=treePoint(q);
      const a=knots[Math.max(0,i-1)],b=knots[Math.min(knots.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[2]-a[2],dy=b[1]-a[1];
      const length=Math.hypot(dx,dz)||1,whole=Math.hypot(dx,dy,dz)||1;
      const ux=-dz/length,uz=dx/length;
      const vx=dy*uz/whole,vy=(dz*ux-dx*uz)/whole,vz=-dy*ux/whole;
      for(let j=0;j<6;j++){
        const t=j*Math.PI/3,co=Math.cos(t)*radii[i],si=Math.sin(t)*radii[i];
        current[j]=pt(center[0]+ux*co+vx*si,center[1]+vy*si,center[2]+uz*co+vz*si);
      }
      return current;
    });
    for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++){
      const k=(j+1)%6;layer.quad(rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j],j%3?'#80765a':bark);
    }
  }
  limb([[16,-1,-2],[18,32,0],[21,86,10],[21,123,21],[38,160,45],[59,204,72]],[8.8,7.3,6.1,4.8,3.4,1.8]);
  limb([[21,86,10],[20,114,-7],[27,144,-11],[44,164,4]],[4,3.5,2.8,1.5]);
  for(const [mag,v] of [[-6,-12],[6,13],[-4,16]])limb([[17,16,0],[17+mag,4,v*.55],[17+mag,0,v]],[4.1,3,1]);
  const bunches=[
    [21,117,-5,25,140,-26],[26,143,-8,44,157,-15],[35,153,39,49,178,24],
    [46,177,55,70,181,39],[54,187,63,83,202,67],[58,200,70,75,219,91],
    [57,199,67,49,217,107],[38,154,41,30,179,74],[47,164,6,68,170,1]
  ];
  for(const [j,b] of bunches.entries()){
    const [ax,ay,av,x,h,v]=b;
    limb([[ax,ay,av],[(ax+x)*.5,(ay+h)*.5+3,(av+v)*.5],[x,h,v]],[2.6,2,1]);
    for(let k=0;k<5;k++){
      const a=k*2.39996+j*.64,dx=Math.cos(a)*13,dv=Math.sin(a)*19;
      const tx=x+dx,th=h+(k%3)*4-3,tv=v+dv;
      limb([[x,h,v],[tx,th,tv]],[1.2,.65]);
      const start=treePoint([tx,th,tv]);
      for(let n=0;n<4;n++){
        const direction=a+n*1.72+j*.3,reach=11+4*Math.sin(j+k+1.1*n);
        const palette=['#58764e','#688754','#859a62','#7f9959','#485f46'];
        leaf(start,Math.cos(direction)*reach,2+7*Math.cos(direction+1),Math.sin(direction)*reach,
          4.6+1.5*(n%2),palette[(k+n+j)%5],palette[(j+n)%5]);
      }
    }
  }
  // Low vitex runners hold the sand on the slip face; pale salt sedge
  // bends along the outer edges. Open sand separates the colonies.
  for(const {x,y,z:wz,i,patch:bed} of capeBermColonies(world,home,terr)){
    const center=west-x,along=wz-z,sedge=bed%2===1 && i%3!==0;
    const size=.80+.35*Math.sin(i*2.96+bed);
    for(let j=0;j<(sedge?9:6);j++){
      const a=j*2.39996+bed+i,u=Math.cos(a),v=Math.sin(a),reach=size*(17+5*Math.sin(j*3.4));
      const mid=[center+u*reach*.46,y+size*(sedge?22+4*Math.sin(j):8+4*Math.cos(a)),along+v*reach*.46];
      if(sedge){
        const w=1.6+size,l=pt(mid[0]-v*w,mid[1],mid[2]+u*w),r=pt(mid[0]+v*w,mid[1]-.7,mid[2]-u*w);
        layer.tri(pt(center,y+1,along),l,r,j%3?'#77834e':'#92955d');
        layer.tri(l,pt(center+u*reach,y+size*(12+4*Math.cos(j)),along+v*reach),r,j%2?'#b2aa6a':'#939961');
      }else{
        const tip=[center+u*reach,y+size*12,along+v*reach];
        rod([center,y+1.3,along],mid,1.05,'#89875a',3);
        const palette=['#6a8255','#758b5c','#8d9e72','#61794e'];
        leaf(mid,u*8-v*4,size*(4+5*Math.cos(a)),v*8+u*4,size*4.9,palette[(j+bed)%4],palette[(j+1)%4]);
        leaf(tip,u*5+v*6,size*(4+6*Math.sin(a)),v*5-u*6,size*4,palette[(j+i)%4],palette[(j+3)%4]);
        if(j===2 && i%3===0){
          rod(mid,[mid[0]+2,mid[1]+8,mid[2]+2],.8,'#819473',4);
          rod([mid[0]+2,mid[1]+8,mid[2]+2],[mid[0]+2.5,mid[1]+14,mid[2]+3],1.7,'#9c92a1',5);
        }
      }
    }
  }
}

// The grain shader picks a projection plane from strict normal comparisons.
// Keep the entire batch at full precision if rounding can change either choice.
function packHarborNormals(T,mesh,grainMaterial){
  const geometry=mesh.geometry;
  const {position,normal}=geometry.attributes;
  if(Object.keys(geometry.morphAttributes).length || position.usage!==T.StaticDrawUsage || normal.usage!==T.StaticDrawUsage)return;
  const source=normal.array;
  const packed=new Int16Array(source.length);
  const projectedGrain=mesh.material===grainMaterial;
  for(let i=0;i<source.length;i+=3){
    const x=source[i], y=source[i+1], z=source[i+2];
    const lengthSquared=x*x+y*y+z*z;
    if(!Number.isFinite(lengthSquared) || Math.abs(lengthSquared-1)>.00002)return;
    const nx=Math.round(32767*x), ny=Math.round(32767*y), nz=Math.round(32767*z);
    if(projectedGrain && (
      (Math.abs(x)>Math.abs(z))!==(Math.abs(nx)>Math.abs(nz)) ||
      (Math.abs(y)>.66)!==(Math.abs(ny)>.66*32767)
    ))return;
    packed[i]=nx; packed[i+1]=ny; packed[i+2]=nz;
  }
  geometry.setAttribute('normal',new T.BufferAttribute(packed,3,true));
}

// Original littoral architecture. The occupied ground floors and their doorways
// belong to makeHarbour(); upper floors and fittings share those measured walls.
export function addVillage(T, scene, world, M, terr, keep, ferryRoot) {
  if (!world.harbour || world.regionId !== 'sea') return () => {};
  const wood = '#68432e', trim = '#a56d45', cream = '#f3d99c', glass = '#41676d';
  const rope = '#987d55', iron = '#475858', honey = '#ffcd74';
  const masonry = ['#ba9d7c','#c7ae89','#a78c72','#b6a38a'];
  const harborLife=!!world.harbour.artStudy?.harborLife;
  const colors = new Map();
  const mat = keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  if(harborLife){
    const grain=coastGrain(T,scene,keep);
    // Use object-space grain on real planks and mineral stipple on tile and
    // lime. Vertex colour remains in charge of highlights and dusk hues.
    mat.customProgramCacheKey=()=>'coastal-joinery-grain-1';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.facadeGrain={value:grain};
      shader.vertexShader='varying vec2 facadeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 faceN=abs(normal);
        vec2 elevation=faceN.x>faceN.z?position.zy:position.xy;
        facadeUV=(faceN.y>.66?position.xz:elevation)*vec2(.0045,.008);`);
      shader.fragmentShader='varying vec2 facadeUV; uniform sampler2D facadeGrain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float worn=texture2D(facadeGrain,facadeUV).r;
        diffuseColor.rgb*=.68+.54*worn;`);
    };
  }
  const light = keep(new T.MeshStandardMaterial({
    vertexColors:true,roughness:.48,emissive:'#ffb453',emissiveIntensity:0
  }));
  const normalBatches=[];
  const coastLiving=world.harbour.artStudy?.coastLiving===true;
  const indoorClimate={value:new T.Vector2(1,0)};
  const indoorGrain=coastLiving ? coastGrain(T,scene,keep) : null;
  const roofMaterial=coastLiving?roofFinish(T,keep,indoorGrain,indoorClimate):mat;
  function batch(name, owner=scene, paint=mat, mapFaceUV=null) {
    const p=[], c=[], indices=[], uv=mapFaceUV?[]:null;
    const finishes=paint.userData?.coastFinishes ? [] : null;
    let finishKind=0;
    function vertices(points,color) {
      if(!colors.has(color)) colors.set(color,new T.Color(color));
      const rgb=colors.get(color),first=p.length/3;
      if(mapFaceUV)mapFaceUV(points,uv);
      if(finishes)for(let i=0;i<points.length;i++)finishes.push(finishKind);
      for(const pt of points){p.push(...pt);c.push(rgb.r,rgb.g,rgb.b);}
      return first;
    }
    function tri(a,b,d,color) {
      const i=vertices([a,b,d],color);
      if(harborLife)indices.push(i,i+1,i+2);
    }
    function quad(a,b,d,e,color) {
      if(!harborLife){tri(a,b,d,color);tri(a,d,e,color);return;}
      const i=vertices([a,b,d,e],color);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function box(x,y,z,w,h,d,col) {
      const X=w/2,Y=h/2,Z=d/2;
      const points=[[-X,-Y,-Z],[X,-Y,-Z],[X,-Y,Z],[-X,-Y,Z],[-X,Y,-Z],[X,Y,-Z],[X,Y,Z],[-X,Y,Z]].map(([u,v,t])=>[x+u,y+v,z+t]);
      for(const [a,b,d,e] of [[0,1,2,3],[7,6,5,4],[4,5,1,0],[5,6,2,1],[6,7,3,2],[7,4,0,3]])quad(points[a],points[b],points[d],points[e],col);
    }
    function rod(a,b,r,col,n=5) {
      const va=new T.Vector3(...a), vb=new T.Vector3(...b);
      const t=vb.clone().sub(va).normalize();
      const u=new T.Vector3().crossVectors(t,Math.abs(t.y)<.84?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
      const v=new T.Vector3().crossVectors(t,u);
      const ring=Array.from({length:n},(_,i)=>u.clone().multiplyScalar(r*Math.cos(i*2*Math.PI/n)).addScaledVector(v,r*Math.sin(i*2*Math.PI/n)));
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        quad(va.clone().add(ring[i]).toArray(),va.clone().add(ring[j]).toArray(),vb.clone().add(ring[j]).toArray(),vb.clone().add(ring[i]).toArray(),col);
      }
    }
    function finish(){
      if(!p.length)return null;
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
      if(finishes)geometry.setAttribute('finishKind',new T.Uint8BufferAttribute(finishes,1));
      if(uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      if(harborLife){
        geometry.setIndex(indices);
        geometry.setAttribute('color',new T.Uint8BufferAttribute(c.map(v=>Math.round(255*v)),3,true));
      }else geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
      geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,paint);mesh.name='coast:'+name;owner.add(mesh);
      if(harborLife)normalBatches.push(mesh);
      return mesh;
    }
    return {tri,quad,box,rod,finish,finishAs(kind){finishKind=kind;}};
  }
  if(world.harbour.artStudy?.coastLiving){
    const rack=world.harbour.facilities.find(f=>f.use==='fish')?.fixtures[1];
    scene.userData.coastKitchen=worktopCatch(T,scene,keep,batch,rack);
  }
  const street=batch('port-facades'), lamps=batch('lantern-glass',scene,light);
  const fishing=addFishingRounds(T,scene,world.harbour,batch,street,keep);
  const diningRoom=world.harbour.facilities.find(f=>f.spot==='hut');
  const supper=world.harbour.artStudy?.supper;
  const kitchen=supper && diningRoom && supperKitchen(T,scene,diningRoom,supper.table,batch,keep);
  let lastWatch,lastWeather,lastSeason,lastRound;
  const roofs=[];
  const roomFittings=[];
  let animateHall;
  const animatePavilion=harborLife ? addMarketPavilion(T,scene,world,terr,keep,batch,light) : null;
  const roofColors=harborLife ? {
    terracotta:['#995b47','#a66750','#af7256','#a96950'],patina:['#627d77','#68827c','#708982','#66817b'],
    umber:['#986f54','#a5795d','#a88063','#a0765a'],sage:['#667868','#718171','#7a8876','#70816e']
  } : {
    terracotta:['#924c3a','#ab6148','#ba7054','#c9825d'],patina:['#4a716f','#638783','#70928c','#587b78'],
    umber:['#916648','#ae7858','#b88662','#996b51'],sage:['#636f60','#7c8978','#8b9582','#768574']
  };
  function window(layer,x,y,z,w,h) {
    layer.box(x,y,z,w+7,h+7,4,wood);
    layer.box(x,y,z+2.5,w,h,2,glass);
    layer.box(x,y,z+4,3,h+1,1.8,cream);
    layer.box(x,y+h*.10,z+4,w+1,3,1.8,cream);
    layer.box(x,y-h/2-5,z+2,w+14,4,10,trim);
  }
  // The harbour is seen from both sides of the jetty. Give the occupied
  // houses a working rear elevation: a glazed storm porch over tarred boards,
  // lime at the gable and a shallow copper hood. The joinery is inside their
  // existing collision margin and stays out of the front entrance.
  function addQuaysideHouse(f, roof, x, z, base, ridgeY, ridgeX) {
    const w=f.width, d=f.depth, face=z-d/2;
    const port=f.spot==='portHome', boards=port ? ['#758783','#7f928a','#87998f'] :
      ['#a27c5d','#ac896a','#b18b68'];
    const sash=port ? '#466463' : '#665144';
    const near=face-8, sill=79, head=151, windowWidth=w*.70;
    // Shiplap changes from damp dark stock at the base to sun-bleached paint.
    // Two faces per course make an actual shadow lip without stacking boxes.
    for(let j=0;j<12;j++){
      const y=16+j*14.7, depth=face-5.3, out=depth-2.5;
      const color=j<2 ? '#786a58' : boards[j%boards.length];
      street.quad([x-w/2+3,y,out],[x+w/2-3,y,out],[x+w/2-3,y+14.5,depth],[x-w/2+3,y+14.5,depth],color);
      street.quad([x+w/2-3,y,out],[x-w/2+3,y,out],[x-w/2+3,y,depth],[x+w/2-3,y,depth],'#776956');
    }
    street.box(x,(sill+head)/2,near-1,windowWidth+10,head-sill+12,5,'#574d42');
    const panes=port?6:4;
    for(let j=0;j<panes;j++){
      const left=x-windowWidth/2+j*windowWidth/panes+2,right=left+windowWidth/panes-4;
      const mid=near-5;
      // Two tones of opaque glass record sky and the darker room at its base.
      street.quad([left,sill,mid],[right,sill,mid],[right,head,mid],[left,head,mid],j%3?'#548082':'#597d7c');
      street.quad([left,sill,mid-.4],[right,sill,mid-.4],[right,sill+16+j*1.8,mid-.4],[left,sill+20+j*1.6,mid-.4],'#46696a');
      street.box(left-2,(sill+head)/2,mid-1,3.5,head-sill,3.5,sash);
    }
    street.box(x,head-20,near-7,windowWidth,3.5,4,sash);
    for(const y of [sill-3,head+3])street.box(x,y,near-5,windowWidth+17,6,13,wood);
    const edge=face-27;
    street.quad([x-windowWidth*.55,head+17,face-4],[x+windowWidth*.55,head+17,face-4],
      [x+windowWidth*.55,head+6,edge],[x-windowWidth*.55,head+6,edge],'#71928b');
    street.box(x,head+5,edge,windowWidth*1.1,4,4,'#816d51');
    for(const side of [-1,1]){
      street.rod([x+side*windowWidth*.43,head-7,face-6],[x+side*windowWidth*.43,head+5,edge],2.6,wood,5);
      street.box(x+side*(w/2-7),base*.47,near-1,8,base*.89,9,wood);
    }
    // Only the harbourmaster's home has the ridge lookout. Its tiled hip roof,
    // glazed band and gull vane mark the working port from the water.
    if(!port)return;
    const cx=ridgeX, cz=z-29, width=93, depth=81, bottom=ridgeY-6;
    roof.box(cx,bottom+27,cz,width,55,depth,'#627675');
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++){
        roof.box(cx+j*18,bottom+30,cz+side*(depth/2+1),13,30,3,'#acc2b5');
        roof.box(cx+side*(width/2+1),bottom+30,cz+j*15,3,30,11,'#8aa8a3');
      }
      roof.box(cx,bottom+9,cz+side*(depth/2+2),width+6,6,4,'#d0b78b');
    }
    const ring=(radiusX,radiusZ,y)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[cx+u*radiusX,y,cz+v*radiusZ]);
    const low=ring(61,55,bottom+54), lip=ring(60,54,bottom+58),cap=ring(19,15,bottom+84);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      roof.quad(low[j],low[k],lip[k],lip[j],'#624e40');
      roof.quad(lip[j],lip[k],cap[k],cap[j],['#657b72','#83968a','#75877e','#71847d'][j]);
    }
    roof.quad(...cap,'#887656');
    const y=bottom+85;
    roof.rod([cx,y,cz],[cx,y+26,cz],2.2,iron,6);
    roof.tri([cx-18,y+21,cz],[cx+16,y+20,cz],[cx-15,y+30,cz],'#977444');
  }
  function workingFront(f, roof, front, base, upper) {
    const {x,width:w}=f,top=base+upper, post='#76543e', pine='#bc9670';
    const fish=f.use==='fish',warehouse=f.spot==='warehouse';
    // Deep glazed transoms catch blue skylight above the dark entry. The old
    // building's actual opening and shuttered booth remain usable underneath.
    const wallZ=front+5, y0=base+5,y1=top-5, left=x-w*.47,right=x+w*.47;
    const count=fish?7:warehouse?4:5, bay=(right-left)/count;
    for(let j=0;j<count;j++){
      const a=left+j*bay+2,b=a+bay-4;
      const high=j%3===0?'#9aaea2':'#829d96',low=j%2?'#496969':'#506f70';
      if(warehouse || (f.use==='home'&&j===count-1)){
        roof.quad([a,y0,wallZ],[b,y0,wallZ],[b,y1,wallZ],[a,y1,wallZ],'#574d40');
        for(let h=y0+4;h<y1;h+=5)
          roof.quad([a,h,wallZ+3],[b,h,wallZ+3],[b,h+2.2,wallZ],[a,h+2.2,wallZ],pine);
      }else{
        roof.quad([a,y0,wallZ],[b,y0,wallZ],[b,y1,wallZ],[a,y1,wallZ],high);
        roof.quad([a,y0,wallZ+.3],[b,y0,wallZ+.3],[b,y0+(y1-y0)*.31,wallZ+.3],
          [a,y0+(y1-y0)*.39,wallZ+.3],low);
        roof.box((a+b)/2,(y0+y1)/2,wallZ+1.5,2.6,y1-y0,3,pine);
      }
      roof.box(a-2,(y0+y1)/2,wallZ+1.7,4,y1-y0+5,6,post);
    }
    roof.box(x,y1+3,wallZ+1,right-left+7,5,10,post);
    // A salt-stained copper drip hood, with a dark soffit. Its brackets
    // spring from the lintel, well above the dog's head.
    const lipZ=front+(fish?37:26), lipY=base-1;
    for(let j=0;j<count;j++){
      const a=left+j*bay-5,b=a+bay+.2, shade=['#627973','#74877e','#72877f','#657e79'][j%4];
      roof.quad([a,base+8,wallZ],[b,base+8,wallZ],[b,lipY,lipZ],[a,lipY,lipZ],shade);
      roof.quad([a,lipY-2,lipZ],[b,lipY-2,lipZ],[b,base+3,wallZ],[a,base+3,wallZ],'#84694f');
      roof.rod([a,base+8,wallZ],[a,lipY,lipZ],1.35,'#93a090',4);
    }
    roof.box(x,lipY-1,lipZ,right-left+12,3.6,4.5,post);
    for(const u of [-.42,0,.42])roof.rod([x+w*u,base-15,wallZ],[x+w*u,lipY-2,lipZ-1],2.2,post,4);
    if(!fish)return;
    // Indigo split curtains are tied back to the jambs. The opening between
    // them is wider than the physical doorway and never covers the player.
    for(const side of [-1,1]){
      const inner=f.doorX+side*(f.opening/2+6),outer=inner+side*Math.min(34,w*.085);
      for(let k=0;k<6;k++){
        const folded=(u,v)=>[inner+(outer-inner)*u+side*2*v,
          157-v*(21+5*Math.sin(u*3.14)),front+12+v*3+2.5*Math.sin(u*8)];
        const u=k/6,v=(k+1)/6;
        street.quad(folded(u,0),folded(v,0),folded(v,1),folded(u,1),
          ['#536d73','#627c80','#637e83','#506872','#405e66','#60787c'][k]);
        if(k===2||k===3)street.quad(folded(u,.58),folded(v,.44),folded(v,.53),folded(u,.66),'#ddcfac');
      }
    }
  }

  // A real roof opening behind the sheds breaks the repeated gable silhouettes.
  // The weather loft and drying vents fit entirely inside each occupied lot.
  function roofDormer(roof,x,z,side,rise,width,depth,base,warehouse) {
    const face=x+side*depth, back=x-side*depth*.36;
    const left=z-width/2,right=z+width/2, eave=base+rise*.57, apex=base+rise;
    const roofShade=warehouse?'#787c72':'#68827e';
    roof.quad([face,base,left],[face,base,right],[face,eave,right],[face,eave,left],'#beaa85');
    roof.tri([face,eave,left],[face,eave,right],[face,apex,z],'#caba97');
    for(const [edge,sg] of [[left,-1],[right,1]]){
      const lip=edge+sg*6;
      roof.quad([face+side*8,eave-2,lip],[back,eave-2,lip],[back,apex+2,z],[face+side*8,apex+2,z],roofShade);
      roof.quad([face,eave,edge],[back,eave,edge],[back,base,edge],[face,base,edge],'#9d886a');
      roof.rod([face+side*8,eave-2,lip],[face+side*8,apex+2,z],2.2,'#715740',4);
    }
    roof.box(face+side*2,base+rise*.33,z,5,rise*.58,width*.68,'#536865');
    for(const u of [-.34,-.11,.11,.34])roof.box(face+side*5,base+rise*.33,z+width*u,4,rise*.62,3.2,'#ac936f');
    roof.box(face+side*6,base+rise*.52,z,5,3,width*.69,'#c0a988');
  }
  for(const [i,f] of world.harbour.facilities.entries()) {
    const x=f.x,z=-f.z,w=f.width,d=f.depth,front=z+d/2,base=f.eaveHeight+13;
    const roof=batch('roof-'+f.spot,scene,roofMaterial);
    if(harborLife && f.fixtures?.length===2){
      const furnishing=coastLiving ? roomSurface(T,keep,indoorGrain,f,indoorClimate) : mat;
      const mesh=furnishCoastalRoom(name=>batch(name,scene,furnishing),f,coastLiving);
      roomFittings.push({f,mesh});
      if(coastLiving && f.spot==='hut'){
        paintedBoard(T,keep,mesh,x+w*.21,142,z-d/2+13.4,68,36,
          ['浜汁のしたく','魚・だいこん・ねぎ'],'#d7c9a6','#4c5a50');
      }
    }
    if(world.harbour.artStudy?.coastLiving && f.use==='home'){
      // An opal diffuser under the physical bedroom pendant uses the same
      // evening/night emission schedule as the port's existing lanterns.
      const bed=f.fixtures[0],lx=bed.x-4,lz=-bed.z-18;
      lamps.rod([lx,f.eaveHeight-62.6,lz],[lx,f.eaveHeight-61.4,lz],4.1,'#ffe0a9',10);
    }
    if(harborLife && (f.spot==='capeHome'||f.use==='fish'))addMarketWorkfront(street,f,terr,world);
    if(harborLife && f.use==='fish'){
      if(coastLiving){const fresh=displayCatch(T,keep,f,indoorClimate);scene.add(fresh);roomFittings.push({f,mesh:fresh});}
      animateHall=fitMarketHall(T,scene,batch,keep,f,coastLiving);
      if(world.harbour.artStudy?.coastLiving && typeof document!=='undefined'){
        const cards=counterCards(T,keep,document,f);
        scene.add(cards);roomFittings.push({f,mesh:cards});
      }
    }
    if(world.harbour.artStudy?.coastLiving && f.use==='fish'){
      // A flush sill reads from either side of the open portal. Broad
      // shell-limestone pavers meet the sand with staggered, weathered edges.
      const threshold=-f.z+f.depth*.5;
      street.box(f.doorX,2.7,threshold,f.opening-4,3.6,13,'#a78a68');
      for(let row=0;row<3;row++){
        const split=[.58,.39,.64][row],off=f.doorX-f.opening*.46;
        for(const [u,v] of [[0,split],[split,1]]){
          const left=off+u*f.opening*.92+1,right=off+v*f.opening*.92-1;
          const edge=threshold+7+row*16;
          street.quad([left,2.9-row*.65,edge],[right,2.9-row*.65,edge+.6],
            [right-1,2.4-row*.65,edge+15.2],[left+1.6,2.4-row*.65,edge+14.1],
            ['#bcaa8b','#c5b596','#b0a389'][(row+(u?1:0))%3]);
        }
      }
    }
    const upper=f.use==='fish'?52:f.use==='home'?35:19;
    const wallTop=base+upper, W=f.roofWidth/2+14,D=f.roofDepth/2+17;
    const ridgeX=x+(i%2?.055:-.035)*w, ridgeY=wallTop+w*(f.use==='fish'?.32:.29);
    const palette=f.use==='fish'?'terracotta':f.use==='hut'?'patina':i%2?'umber':'sage';
    const tiles=roofColors[palette];
    if(harborLife && f.use!=='hut'){
      workingFront(f,roof,front,base,upper);
      const warehouse=f.spot==='warehouse';
      if(warehouse||f.spot==='netHome'||f.spot==='capeHome'){
        const side=warehouse?1:-1, cz=z+(warehouse?d*.21:-d*.18),rise=warehouse?80:63;
        roofDormer(roof,x+side*w*.29,cz,side,rise,warehouse?106:82,w*.11,wallTop+w*.092,warehouse);
      }
    }
    if(harborLife && f.use==='home')addQuaysideHouse(f,roof,x,z,base,ridgeY,ridgeX);
    // The loft is closed on all four sides. The dormer and the ridge beam read
    // from the pier as well as from the front market lane.
    roof.finishAs(4);
    roof.box(x,base+upper/2,z,w+7,upper,d+7,f.use==='fish'?'#dfb688':'#eed5aa');
    for(const side of [-1,1]){
      const gable=z+side*(d/2+4), eave=z+side*D;
      roof.finishAs(4);
      roof.tri([x-w/2,wallTop,gable],[ridgeX,ridgeY,gable],[x+w/2,wallTop,gable],'#eac891');
      roof.finishAs(0);
      roof.box(x,wallTop,gable,w+8,7,9,wood);
      roof.rod([ridgeX,wallTop,gable],[ridgeX,ridgeY-2,gable],4,wood);
      for(const dir of [-1,1]){
        roof.rod([ridgeX+dir*w*.29,wallTop,gable],[ridgeX+dir*w*.12,ridgeY-w*.09,gable],2.8,trim);
        roof.rod([x+dir*W,wallTop-1,eave],[ridgeX,ridgeY+1,eave],6,wood);
      }
      const atticX=ridgeX+w*.19;
      roof.box(atticX,wallTop+upper*.38,gable+side*3,26,23,5,'#473e35');
      for(let s=-2;s<=2;s++)roof.box(atticX,wallTop+upper*.38+s*4.1,gable+side*6,27,1.8,3,trim);
    }
    // Overlapping tile courses, staggered half a tile; the slightly lifted lip
    // casts shade at each course. Painted variation follows tiles, not triangles.
    const rows=harborLife?8:10,columns=Math.ceil(D*2/(harborLife?30:24));
    for(const side of [-1,1]){
      const ex=x+side*W;
      const pt=(t,u,lip)=>[ex+(ridgeX-ex)*t,wallTop+(ridgeY-wallTop)*t+lip,z+u];
      if(coastLiving){
        const kind=f.use==='hut'?'copper':(f.use==='fish'||f.spot==='capeHome'||f.spot==='portHome')?'ceramic':'shingle';
        coverCoastalPitch(roof,kind,pt,z,D,tiles,i,rows,columns);
      }else for(let r=0;r<rows;r++){
        for(let j=-1;j<columns;j++){
          const offset=r%2*.5;
          const u0=Math.max(-D,-D+(j+offset)*2*D/columns);
          const u1=Math.min(D,-D+(j+1+offset)*2*D/columns);
          if(u1<=u0)continue;
          const t0=r/rows,t1=(r+1)/rows;
          const shade=tiles[Math.abs((j+11)*19+r*7+i*3+Math.floor(Math.sin(j*8.3+r)*7))%tiles.length];
          roof.quad(pt(t0,u0,2.5),pt(t0,u1,2.5),pt(t1,u1,0),pt(t1,u0,0),shade);
          if(!harborLife)roof.quad(pt(t0,u1,2.5),pt(t0,u0,2.5),pt(t0,u0,-.5),pt(t0,u1,-.5),tiles[0]);
        }
        if(harborLife){
          const t=r/rows;
          roof.quad(pt(t,D,2.5),pt(t,-D,2.5),pt(t,-D,-.5),pt(t,D,-.5),tiles[0]);
        }
      }
      roof.rod([ex,wallTop-2,z-D],[ex,wallTop-2,z+D],4,wood);
      // Along-side decorative gutter and downspout stay on the shell.
      street.rod([x+side*(w/2+6),base-5,z-d/2+4],[x+side*(w/2+6),8,z-d/2+4],2.8,iron);
    }
    roof.rod([ridgeX,ridgeY+2,z-D-2],[ridgeX,ridgeY+2,z+D+2],5.5,tiles[2],8);
    // Chimney intersects the slope at its base and has a ceramic cap.
    const chimneyX=x+w*.24, chimneyZ=z-d*.25;
    roof.box(chimneyX,ridgeY-10,chimneyZ,22,66,25,'#b78766');
    roof.box(chimneyX,ridgeY+22,chimneyZ,29,6,32,wood);
    roof.box(chimneyX,ridgeY+29,chimneyZ,14,10,17,'#a86549');

    // Front sunny balcony above the door. Its brackets spring from the wall;
    // everything over the entrance clears the existing 161-unit open portal.
    if(f.use!=='hut') {
      const bx=x+w*.14, by=base+4, bw=w*.47;
      roof.box(bx,by,front+18,bw,5,36,wood);
      for(let j=-3;j<=3;j++)roof.box(bx+j*bw/6,by+12,front+34,3.2,22,3.2,trim);
      roof.box(bx,by+24,front+34,bw+5,4.5,5,cream);
      for(const s of [-1,1]){
        roof.rod([bx+s*bw*.42,by-21,front+4],[bx+s*bw*.42,by,front+32],2.6,wood);
        window(roof,bx+s*bw*.2,by+20,front+4,bw*.21,23);
      }
    }
    if(harborLife){
      // The lane facade gets sheltered cedar wainscot below its window.
      // Split it at the two masonry piers so it cannot close the doorway.
      for(const panel of f.walls.slice(0,2)){
        const left=panel.x-panel.width/2+2,right=panel.x+panel.width/2-2;
        for(let j=0;j<6;j++){
          const y=18+j*8.8,depth=front+5.1;
          street.quad([left,y,depth+1.8],[right,y,depth+1.8],[right,y+8.7,depth],[left,y+8.7,depth],
            ['#8b6d53','#9b7d60','#98775b'][j%3]);
        }
        street.box(panel.x,71,front+6,panel.width,4,7,'#a48a69');
      }
      const sillX=f.x+f.width*.23,span=f.width*.39;
      street.box(sillX,76,front+6,span,7,16,wood);
      if(coastLiving)dressWindowBay(street,f,sillX,front,span);
      for(let j=-1;j<=1;j++)street.box(sillX+j*span*.23,111,front+10,3,58,3,'#75644e');
      street.box(sillX,124,front+10,span-12,3,3,'#75644e');
      street.box(f.doorX,162.5,front+8,f.opening+18,9,18,wood);
    }
    if(coastLiving && f.use==='fish')marketEntrance(roof,f,front);
    if(coastLiving && f.spot==='hut'){
      // A pair of dyed curtains hangs against the jambs. Even the point of
      // deepest drape stays on the solid side of the registered opening.
      const edge=f.opening*.5+4,rodY=155,poleZ=front+13;
      street.rod([f.doorX-edge-28,rodY,poleZ],[f.doorX+edge+28,rodY,poleZ],1.55,'#99815b',8);
      for(const side of [-1,1]){
        const cx=f.doorX+side*(edge+13);
        street.rod([cx+side*9,rodY+1,front+4],[cx+side*9,rodY+1,poleZ],1.8,'#716951',6);
        const hem=(u,v)=>{
          const fold=Math.cos(u*Math.PI*4);
          return [cx+side*(u-.5)*25.5,rodY-2-v*(36+.9*Math.sin(5*u)+1.7*u),
            poleZ+1+fold*(1.6+1.3*v)+2.4*v*v];
        };
        for(let j=0;j<9;j++){
          const a=j/9,b=(j+1)/9;
          street.quad(hem(a,0),hem(b,0),hem(b,1),hem(a,1),j%3?'#487981':'#537f80');
          for(const row of [.74,.88]){
            const hemPoint=(u,dy)=>{const q=hem(u,row+.036*Math.cos(u*Math.PI*3)+dy);q[2]+=.35;return q;};
            street.quad(hemPoint(a,0),hemPoint(b,0),hemPoint(b,.025),hemPoint(a,.025),'#e2d4ae');
          }
        }
      }
    }
    // Side-board siding, frame bands and quay-facing shutters. Keep it flush
    // with the physics shell; the lower side windows remain clear.
    for(const side of [-1,1]) {
      const wx=x+side*(w/2+5);
      for(let row=0;row<4;row++)street.box(wx,14+row*12,z,3,9,d-9,row%2?'#ac8060':'#ba916d');
      for(let j=-2;j<=2;j++)street.box(wx,base-35,z+j*d*.20,6,52,6,wood);
      street.box(wx,base-60,z,7,7,d+4,trim);
      for(let k=-1;k<=1;k+=2) {
        street.box(wx+side*3,116,z+k*d*.27,4,64,d*.11,'#66877b');
        for(let row=0;row<7;row++)street.box(wx+side*6,89+row*9,z+k*d*.27,2,2,d*.105,'#9ba897');
      }
    }
    // Masonry only covers existing solid walls on the front and back.
    for(const wall of f.walls.filter(wall=>wall.width>wall.depth)){
      const wz=-wall.z+(wall.z<f.z?5:-5),n=Math.max(1,Math.round(wall.width/38));
      for(let j=0;j<n;j++)street.box(wall.x-wall.width/2+(j+.5)*wall.width/n,9,wz,wall.width/n-.8,19,5,masonry[(i+j)%4]);
    }
    if(harborLife && f.use==='fish'){
      // The north face looks onto the market approach. The original rear wall
      // becomes two serving hatches over a continuous, solid waist-high sill.
      const north=z-d/2;
      const darkCedar='#5e4633',pine='#b08256',chalk='#e8d2a6';
      for(const side of [-1,1]){
        const cx=x+side*w*.25, width=w*.49;
        for(let j=0;j<13;j++){
          const bx=cx-width/2+(j+.5)*width/13;
          street.box(bx,40,north-6,width/13-1,52,5,j%3?'#ad8258':'#bc9367');
        }
        street.box(cx,66,north-9,width,6,15,darkCedar);
        street.box(cx,70,north-12,width-3,5,28,pine);
        street.box(cx,158,north-8,width+2,8,16,darkCedar);
        // Sliding shutters stack at the sides, leaving most of the opening clear.
        const shutterX=cx+side*width*.36;
        street.box(shutterX,112,north-6,width*.20,80,5,'#48676a');
        for(let j=-4;j<=4;j++)street.box(shutterX,113+j*8,north-9,width*.19,1.7,3,'#b49366');
        for(const u of [-1,1]){
          street.box(shutterX+u*width*.10,111,north-9,4,80,5,darkCedar);
          street.box(cx+u*(width*.47),112,north-3,5,85,14,pine);
        }
        for(let k=0;k<3;k++){
          const tx=cx+(k-1)*width*.19-side*10;
          street.box(tx,75,north-11,width*.17,4,20,'#d4b58a');
          for(const edge of [-1,1])street.box(tx,78,north-11+edge*10,width*.17,3,2,wood);
          for(let j=0;j<3;j++){
            const xx=tx-10+j*9,zz=north-12+(j%2)*4;
            const back=j%3===0?'#ba7057':'#6f8e94', belly=j%3===0?'#e2a381':'#b7c3b3';
            street.quad([xx-3,80,zz-5],[xx,83,zz-6],[xx+5,81,zz+3],[xx+4,80,zz+7],back);
            street.tri([xx-3,80,zz-5],[xx+4,80,zz+7],[xx,80,zz+6],belly);
            street.tri([xx-2,81,zz-5],[xx-4,81,zz-9],[xx+1,81,zz-8],back);
          }
        }
      }
      for(const bx of [x-w/2+3,x,x+w/2-3]){
        street.box(bx,110,north-6,10,96,17,wood);
        street.rod([bx,152,north-4],[bx,174,north-35],2.8,wood);
      }
      // Cantilevered, scalloped fabric sunshade leaves a clear view of the goods.
      const aw=w+15, start=north-4;
      for(let j=0;j<18;j++){
        const a=x-aw/2+j*aw/18,b=a+aw/18;
        const color=j%6===1?'#80969a':j%4===0?'#e1cba4':chalk;
        roof.quad([a,185,start],[b,185,start],[b,170,start-39],[a,170,start-39],color);
        roof.quad([a,170,start-39],[b,170,start-39],[b,164,start-39.8],[a,163-(j%3),start-40.2],color);
      }
      street.rod([x-aw/2,169,start-39],[x+aw/2,169,start-39],2.4,darkCedar,6);
      for(const side of [-1,1]){
        const bx=x+side*w*.39,bz=north-19;
        street.rod([bx,157,bz],[bx,166,bz],1.2,iron);
        lamps.box(bx,147,bz,11,19,11,honey);
        for(const sy of [-1,1])street.box(bx,147+sy*10.5,bz,15,3,15,darkCedar);
        for(const ux of [-1,1])for(const uz of [-1,1])street.box(bx+ux*5.2,147,bz+uz*5.2,1.4,19,1.4,wood);
      }
      // Eave-height loft glazing adds depth to the gable facing the pier.
      const gableZ=north-7;
      for(let j=-2;j<=2;j++) {
        const bx=x+j*w*.16;
        roof.box(bx,base+upper*.49,gableZ,47,26,4,'#655442');
        roof.box(bx,base+upper*.49,gableZ-3,40,19,3,'#94a69a');
        roof.box(bx,base+upper*.49,gableZ-5,2.5,23,2,cream);
        roof.box(bx,base+upper*.49-8,gableZ-6,43,2.5,3,pine);
      }
    }
    const lx=f.doorX+f.opening/2+12,ly=144;
    street.rod([lx,ly+18,front+4],[lx,ly+18,front+21],2.2,iron);
    street.rod([lx,ly+18,front+20],[lx,ly+9,front+20],1.4,iron);
    lamps.box(lx,ly,front+20,12,15,12,honey);
    for(const k of [-1,1]){
      street.box(lx,ly+k*8,front+20,16,3,16,iron);
      for(const j of [-1,1])street.box(lx+k*5.8,ly,front+20+j*5.8,1.6,15,1.6,iron);
    }
    roofs.push({f,mesh:roof.finish()});
  }

  for (const dock of world.harbour.piers ?? [world.harbour.dock]) {
    // Landward retaining stones and iron-banded rubbing piles under the deck.
    // The gangway side is clear over its entire boarding width.
    const edge=dock.z-dock.halfWidth+4, span=dock.ramp-dock.end;
    const piles=Math.max(2,Math.round(span/108));
    for(let i=0;i<=piles;i++){
      const x=dock.end+12+(span-24)*i/piles;
      street.rod([x,-32,-edge],[x,dock.height-1,-edge],8,'#6c5141',8);
      for(const h of [6,23,40])street.rod([x,h,-edge],[x,h+3,-edge],8.8,iron,8);
      if(i<piles)street.rod([x,-3,-edge],[x+(span-24)/piles,dock.height-13,-edge],3.4,wood);
    }
    if(harborLife){
      // Paired bronze-edged cleats and planked rub rails give the pier its own
      // silhouette. Keep the landward ramp and the boarding point entirely clear.
      for(let i=0;i<=piles;i+=2){
        const x=dock.end+15+(span-32)*i/piles,z=-edge+1;
        street.box(x,dock.height-1,z,26,4,13,'#776955');
        street.box(x,dock.height+2,z,9,6,7,'#655f51');
        street.rod([x-15,dock.height+5,z],[x+15,dock.height+5,z],2.7,'#9b8965',7);
      }
      // Mooring ropes hang along the outer face. The boarding edge and ramp keep
      // their full walkable width. Rust caps and salt stains sit below the planks.
      for(let i=0;i<piles;i++){
        const x=dock.end+12+(span-24)*i/piles,dx=(span-24)/piles,z=-edge+8;
        for(let j=0;j<6;j++){
          const point=k=>[x+dx*k/6,dock.height-7-13*Math.sin(k*Math.PI/6),z];
          street.rod(point(j),point(j+1),1.55,'#b89663',6);
        }
        for(const lift of [13,17])street.rod([x,lift,z-8],[x,lift+2.5,z-8],9.4,'#a38963',8);
        street.box(x,dock.height-2,z-7,20,3,19,'#697676');
      }
    }
  }
  street.finish();lamps.finish();

  let pennant=null;
  if(ferryRoot && !harborLife){
    const rig=batch('ferry-rigging',ferryRoot);
    rig.rod([0,2.87,-2.05],[0,4.18,-2.05],.029,cream,8);
    rig.rod([-.53,3.82,-2.05],[.53,3.82,-2.05],.025,cream);
    for(const side of [-1,1]){
      rig.rod([0,4.03,-2.05],[side*.77,2.91,-2.39],.009,rope,4);
      rig.rod([side*.52,3.82,-2.05],[side*.52,2.92,-1.88],.008,rope,4);
    }
    rig.finish();
    const bunting=batch('captains-pennant',ferryRoot);
    bunting.tri([0,0,0],[.58,-.055,.04],[0,-.17,0],'#ce503c');
    pennant=bunting.finish();pennant.position.set(0,4.14,-2.05);
  }
  // Bake market lighting from the full-precision normals before compacting.
  for(const mesh of normalBatches)packHarborNormals(T,mesh,mat);

  return (air,seconds,env,player,camera)=>{
    if(coastLiving){
      const night=env.time==='night',evening=env.time==='evening';
      const overcast=['rain','storm','snow'].includes(env.weather);
      indoorClimate.value.set((night?.06:evening?.6:1)*(overcast?.66:1),night?1.25:evening?.83:overcast?.34:.10);
    }
    const round=fishing?.update(seconds,player,env,air);
    if(round && (round.phase!==lastRound||env.time!==lastWatch||env.weather!==lastWeather||env.season!==lastSeason)){
      scene.userData.quayService=quayService(env,round);
      lastRound=round.phase;lastWatch=env.time;lastWeather=env.weather;lastSeason=env.season;
    }
    kitchen?.(seconds,player,env,!!player?.coastDiningSeat && scene.userData.hotSupper===true);
    if(animateHall)animateHall(env,player);
    if(animatePavilion)animatePavilion(air,seconds,player,camera,env,round);
    light.emissiveIntensity=env?.time==='night'?.82:env?.time==='evening'?.34:.03;
    if(pennant)pennant.rotation.y=.16*Math.sin(seconds*(1.6+.23*(air?.wind??1)));
    for(const {f,mesh} of roomFittings){
      mesh.visible=!player || Math.abs(player.x-f.x)<f.width/2+390 && Math.abs(player.z-f.z)<f.depth/2+390;
    }
    for(const {f,mesh} of roofs){
      const inside=player && Math.abs(player.x-f.x)<=f.width/2 && Math.abs(player.z-f.z)<=f.depth/2;
      mesh.visible=harborLife || !inside;
    }
  };
}
