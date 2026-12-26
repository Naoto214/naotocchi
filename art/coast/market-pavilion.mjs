import { coastGrain } from './groves.mjs';

// Where does the boom's sightline enter the roof footprint? A camera on the
// street may be higher than the eaves while still looking through the doorway.
// Use the height at that edge, so the roof opens only for an overhead view.
export function belowEaves(eyeX,eyeY,eyeZ,playerX,playerZ,halfW,halfD,eave){
  const enter=(from,to,half)=>{
    if(Math.abs(from)<=half)return 0;
    return (from-Math.sign(from)*half)/(from-to);
  };
  const t=Math.max(enter(eyeX,playerX,halfW),enter(eyeZ,playerZ,halfD));
  const subjectY=61; // Aim through the centre of the 110-unit actor.
  return eyeY+(subjectY-eyeY)*Math.min(1,t)<eave;
}

// Fish auction shed. Coordinates are local to a post-and-beam bay; +Z is the
// waterfront counter. Its walk-through aisle is open from front to back-right.
export function addMarketPavilion(T,scene,world,terr,keep,batch,light) {
  const site=world.harbour.artStudy.marketStall;
  if(!site)return ()=>{};
  const root=new T.Group();root.name='coast:fish-auction-shed';
  root.position.set(site.x,terr.surfaceY(site.x,site.z),-site.z);
  root.rotation.y=site.yaw;scene.add(root);
  const timber=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // A grain field shared by all the joinery. Local coordinates keep the fibres
  // fixed to the moving shed's frame, without texture atlases or repeating seams.
  const grainMap=coastGrain(T,scene,keep);
  timber.customProgramCacheKey=()=>'cedar-auction-shed-v2';
  timber.onBeforeCompile=shader=>{
    shader.uniforms.cedarGrain={value:grainMap};
    shader.vertexShader='varying vec3 woodPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwoodPoint=position;');
    shader.fragmentShader='uniform sampler2D cedarGrain; varying vec3 woodPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=woodPoint;
      float a=sin(p.y*.044+p.z*.12);
      float grain=sin((p.x*.86+p.z*.88)+a+.16*sin(p.y*.23))*.5+.5;
      float fine=sin(p.x*3.13+p.y*.26+p.z*2.15);
      float fibre=texture2D(cedarGrain,vec2((p.x+p.z)*.011,p.y*.0032)).r;
      diffuseColor.rgb*=(.91+.09*grain+.019*fine)*(.57+.76*fibre);`);
  };
  const frame=batch('market-cedar',root,timber), detail=batch('market-fittings',root);
  const glow=batch('market-lanterns',root,light);
  const roof=batch('market-slate',root);
  const canopy=new T.Group();root.add(canopy);
  const awning=batch('market-noren',canopy);
  const vendor=new T.Group();vendor.position.set(31,7,51);vendor.rotation.y=-1.27;vendor.scale.setScalar(1.12);root.add(vendor);
  const clerk=batch('market-fishmonger',vendor);
  const armPivot=new T.Group();armPivot.position.set(5,71,6);vendor.add(armPivot);
  const arm=batch('market-serving-hand',armPivot);
  const tau=Math.PI*2;
  const wood='#875c3e', warm='#aa8055', end='#c69765', dark='#533d30', ivory='#f1dec1', indigo='#425b68';
  const slate=['#535e65','#627177','#787f7f','#646e71','#566b72','#768387'];
  function ellipse(layer,x,y,z,rx,ry,rz,paint,n=12,rows=6) {
    const pts=[];
    for(let i=0;i<=rows;i++){
      const lat=-Math.PI/2+Math.PI*i/rows;
      pts.push(Array.from({length:n},(_,j)=>[x+rx*Math.cos(lat)*Math.cos(j*tau/n),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(j*tau/n)]));
    }
    for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      if(i>0)layer.tri(pts[i][j],pts[i+1][j],pts[i][k],paint);
      if(i<rows-1)layer.tri(pts[i][k],pts[i+1][j],pts[i+1][k],paint);
    }
  }
  // The market sits on worn local beach stone. A shallow apron follows the
  // actual sand at each corner, so the stepping stones meet the shore and
  // the floor even when approached from the side. All walking surfaces sit
  // within two world units of the existing ground.
  const yawCos=Math.cos(site.yaw),yawSin=Math.sin(site.yaw);
  function grade(x,z){
    const wx=site.x+yawCos*x+yawSin*z,wz=site.z+yawSin*x-yawCos*z;
    return terr.surfaceY(wx,wz)-root.position.y;
  }
  const flags=['#b7ae93','#bbad95','#c6b8a0','#a59e87','#b2a990','#bcb397'];
  let order=0;
  for(let row=0;row<3;row++){
    const start=-152+row*7,last=149-row*34;
    for(let x=start;x<last-5;){
      const run=Math.min(last-x,21+11*(.5+.5*Math.sin((order+1)*37.1)));
      const a=x+.72,b=x+run-.72,near=85+row*13+(row?1.2*Math.sin(x*.52):0);
      const end=near+12+1.2*Math.sin(b*.79),chip=2+1.5*Math.cos(b);
      const corners=[[a+chip,near],[b-2,near-.4],[b,near+3],[b+.6,end-1.8],[b-3,end+.3],[a+2,end],[a-.4,end-3],[a,near+2.1]];
      const center=[(a+b)/2,0,(near+end)/2];center[1]=grade(center[0],center[2])+2;
      const contour=corners.map(([xx,zz])=>[xx,grade(xx,zz)+1.16,zz]);
      for(let j=0;j<8;j++){
        const c=contour[j],d=contour[(j+1)%8];
        detail.tri(center,d,c,flags[order%flags.length]);
      }
      order++;x+=run;
    }
  }
  // Footings under the two front posts: wide, split blocks and small packed
  // stones spread the load. No column protrudes into the selling aisle.
  for(const x of [-145,145]){
    for(const side of [-1,1]){
      const l=x+side*9;
      detail.box(l,4.7,78,17,6.5,23,side===-1?'#a89c83':'#b2a18a');
      detail.rod([l-6,6,66.4],[l+5,4,66.4],.6,'#766e5c',3);
    }
  }
  // Floor boards have a dark joint beneath rather than a luminous slit through to sand.
  frame.box(0,1,-1,303,6,174,'#795c46');
  for(let j=0;j<13;j++)frame.box(0,4.5,-81+j*13.5,301,2,13.1,j%3===0?'#b99d76':'#ad8d6a');
  for(const x of [-145,145]){
    for(const z of [-87,77]){
      frame.box(x,6,z,18,13,19,'#b2a58e');
      frame.box(x,96,z,12,178,12,wood);
      frame.box(x,14,z,13,9,13,dark);
      frame.box(x,172,z,16,7,16,end);
      frame.rod([x,142,z],[x-Math.sign(x)*37,179,z],3.6,wood,4);
      frame.rod([x,139,z],[x,177,z-Math.sign(z)*37],3.5,wood,4);
    }
    frame.box(x,180,-4,13,14,185,dark);
  }
  // Tall fixed shutters and an interior serving hatch in the rear wall.
  frame.box(0,89,-88,304,175,9,'#946e51');
  for(let j=-9;j<=9;j++){
    const x=j*16;
    frame.box(x,91,-82.3,15.1,164,3,j%4===0?'#bd966c':'#a27d58');
  }
  for(const x of [-107,-28,50,116]){
    detail.box(x,107,-79,52,69,3,'#384b4e');
    for(const xx of [-26,0,26])frame.box(x+xx,108,-75.9,4,71,4,wood);
    for(const yy of [-34,-11,12,34])frame.box(x,107+yy,-75.8,55,3,4,trimColor(yy));
  }
  function trimColor(i){return i>0?warm:wood;}
  frame.box(0,177,78,313,15,15,dark);
  roof.box(0,187,-4,302,10,178,'#6e5141');
  for(let j=-4;j<=4;j++)roof.box(j*34,174,-4,5,7,179,end);
  // Gabled street end, wide soffit, pale faceted limewash and projecting rafters.
  const eave=186,peak=273;
  for(const side of [-1,1]){
    const gable=side*88;
    roof.tri([-149,eave,gable],[0,peak,gable],[149,eave,gable],'#e4ca9f');
    for(let j=-2;j<=2;j++){
      const x=j*53,h=peak-eave-Math.abs(x)*.54;
      roof.box(x,eave+h/2,gable+side*2,6,h,7,wood);
    }
    roof.box(0,194,gable+side*2,283,5,7,wood);
    // Narrow boards run right up into the gable. Their shadow gaps, end
    // braces and timber sill make the loft readable through the shade.
    for(let j=-9;j<=9;j++){
      const x=j*15, top=peak-6-Math.abs(x)*.58;
      if(top<=201 || Math.abs(x%53)<5)continue;
      roof.quad([x-1.1,201,gable+side*1.5],[x+1.1,201,gable+side*1.5],
        [x+1.1,top,gable+side*1.5],[x-1.1,top,gable+side*1.5],'#bb9e79');
    }
    for(const sign of [-1,1])roof.rod([sign*128,eave+3,gable+side*3],
      [sign*53,eave+46,gable+side*3],3.2,'#956f4d',4);
    const louver=side===1?-37:32;
    roof.box(louver,220,gable+side*5,36,27,5,'#4b4237');
    for(let k=-2;k<=2;k++)roof.box(louver,220+k*5,gable+side*8,39,2,3,end);
  }
  for(const side of [-1,1]){
    const pt=(t,z,offset=0)=>[side*170*(1-t),182+92*t+offset,z];
    const rows=8,cols=15;
    for(let r=0;r<rows;r++){
      const t=r/rows,u=(r+1)/rows;
      for(let j=-1;j<cols;j++){
        const a=Math.max(-106,-106+(j+(r%2)*.5)*212/cols);
        const b=Math.min(106,-106+(j+1+(r%2)*.5)*212/cols);
        if(b<=a)continue;
        const n=(j+2)*31+r*61+(j*r)%13;
        roof.quad(pt(t,a,1.9),pt(t,b,1.9),pt(u,b),pt(u,a),slate[n%slate.length]);
      }
      roof.quad(pt(t,106,1.9),pt(t,-106,1.9),pt(t,-106,-.5),pt(t,106,-.5),'#505359');
    }
    for(const z of [-106,106])roof.rod(pt(0,z),pt(1,z),4.2,wood,5);
    roof.box(side*170,182,0,7,7,218,dark);
  }
  roof.rod([0,276,-109],[0,276,109],4.4,'#6e7779',8);

  // Two spans of sailcloth project from the selling floor. The ridge is tied
  // to the beam, the lower edge sags between brackets, and the parted centre
  // frames the vendor. All faces stay opaque even when seen from underneath.
  frame.rod([-157,179,90],[157,179,90],2.4,wood,7);
  for(const x of [-143,141]){
    frame.rod([x,154,77],[x,160,140],2.5,warm,6);
    frame.rod([x,174,77],[x,160,140],1.6,dark,5);
  }
  frame.rod([-147,160,140],[146,160,140],2.2,warm,7);
  for(let panel=0;panel<2;panel++){
    const left=panel===0?-151:9, width=panel===0?138:134;
    function cloth(u,v,offset=0){
      const drape=Math.sin(u*Math.PI),edge=u<.5?-1:1;
      const folds=Math.cos(u*17+panel*.8)+.45*Math.cos(u*31+v*1.3);
      return [left+width*u+v*v*(2.4*edge+1.3*folds),
        178-18*v-5.2*Math.sin(v*Math.PI)-3.5*drape*v+2.6*folds*v+offset,
        89+51*v-3.6*drape*v+.7*folds*v+offset*.34];
    }
    for(let j=0;j<18;j++){
      const a=j/18,b=(j+1)/18;
      const fabric=['#dfcdac','#e6d6b7','#eddfc0','#e8d9bb','#e0ceaf'][Math.round((Math.cos((a+b)*8.5)+1)*2)];
      for(let k=0;k<4;k++)awning.quad(cloth(a,k/4),cloth(b,k/4),cloth(b,(k+1)/4),cloth(a,(k+1)/4),fabric);
      const hem=(u,drop,ink=0)=>{const p=cloth(u,1);return [p[0],p[1]-drop*(10+5*Math.sin(u*Math.PI)),p[2]+drop*1.2+ink];};
      awning.quad(hem(a,0),hem(b,0),hem(b,1),hem(a,1),fabric);
      awning.quad(hem(a,.73,.35),hem(b,.73,.35),hem(b,.86,.35),hem(a,.86,.35),'#758788');
    }
    // Block-printed mackerel follows the folds. Its eye, gill and scales are
    // cut out in the same paper colour instead of using a transparent decal.
    const ink=panel?'#526c75':'#586f77';
    const mark=(u,v,up=.65)=>cloth(panel?1-u:u,v,up);
    const fish=[[.22,.52],[.35,.37],[.58,.36],[.70,.49],[.59,.64],[.39,.67],[.28,.6]];
    for(let j=1;j<fish.length-1;j++)awning.tri(mark(...fish[0]),mark(...fish[j]),mark(...fish[j+1]),ink);
    awning.tri(mark(.26,.54),mark(.12,.38),mark(.13,.67),ink);
    for(const t of [.36,.43,.5])awning.quad(mark(t,.39,.98),mark(t+.019,.39,.98),mark(t+.066,.51,.98),mark(t+.043,.52,.98),'#adb4a5');
    awning.tri(mark(.62,.455,1.0),mark(.645,.47,1.0),mark(.623,.505,1.0),'#eee0be');
  }

  function lantern(x,z){
    const y=143;
    detail.rod([x,y+21,z],[x,167,z],1.5,dark);
    // Folded mulberry paper, squat brass collar and rain hood. Nested rings
    // taper at both ends and the thin ribs cast real silhouettes against the glow.
    const shell=[[-15,6.2],[-12,9.0],[0,10.4],[12,9.0],[15,6.3]];
    for(let row=1;row<shell.length;row++)for(let j=0;j<10;j++){
      const pt=(k,j)=>{
        const [h,r]=shell[k],a=j*tau/10;
        return [x+r*Math.cos(a),y+h,z+r*Math.sin(a)];
      };
      glow.quad(pt(row-1,j),pt(row,j),pt(row,j+1),pt(row-1,j+1),
        row===1?'#dc9142':j%4===0?'#ffd185':'#ffe1a0');
    }
    detail.box(x,y+16.2,z,15,3.2,15,'#786143');
    detail.box(x,y+18.8,z,20,2,20,'#665644');
    detail.box(x,y-16,z,14,3,14,'#886a47');
    for(const sy of [-1,1]){
      detail.box(x,y+sy*13,z,18,4.5,18,dark);
      for(const sx of [-1,1])detail.box(x+sx*6.3,y,z+sy*6.3,1.5,25,1.5,'#735237');
    }
    detail.box(x,y+3,z,15,1.5,15,wood);
  }
  lantern(-126,81);lantern(124,69);

  // Sales counter sits on its existing collision footprint. Stock stays within
  // its frame; the opposite half of the entrance is full character width.
  const counterX=-63, counterZ=51, counterW=156, depth=45;
  frame.box(counterX,32,counterZ,counterW,54,depth,'#8e6746');
  for(let j=0;j<12;j++)frame.box(counterX-counterW/2+(j+.5)*counterW/12,33,counterZ+depth/2,12,48,3,j%3===0?'#ae865e':'#ba946b');
  // Mortised paired legs and small iron nailheads break up the long facade.
  for(let j=0;j<6;j++){
    const bx=counterX-counterW*.45+j*counterW*.18;
    for(const y of [13,52])detail.box(bx,y,counterZ+depth/2+3.2,1.9,1.8,1,'#5a5548');
  }
  for(const y of [12,51])frame.box(counterX,y,counterZ+depth/2+1,counterW+2,6,4,wood);
  for(const x of [-1,1])frame.box(counterX+x*(counterW/2-4),34,counterZ+depth/2+2,7,49,4,end);
  frame.box(counterX,60,counterZ,counterW+4,6,depth+3,'#b99a70');
  function crate(x,y,z,w,d,h){
    frame.box(x,y+2,z,w,4,d,'#9d805a');
    for(const side of [-1,1]){
      for(let row=0;row<2;row++){
        frame.box(x,y+4+(row+.5)*(h-4)/2,z+side*d/2,w+1,(h-5)/2,2.5,row?end:warm);
        frame.box(x+side*w/2,y+4+(row+.5)*(h-4)/2,z,2.5,(h-5)/2,d,row?end:warm);
      }
    }
  }
  function fish(x,y,z,size,angle,red){
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const pt=(u,h,v)=>[x+size*(u*ca-v*sa),y+h*size,z+size*(u*sa+v*ca)];
    const rings=[[-12,.4],[-8,2],[-4,3.2],[2,3.8],[7,3.1],[10,2.4],[12,.55]];
    const pattern=red?['#c2634e','#c58162','#e1af86','#e5b99a','#bb6e55','#a65642']:['#536b79','#76939b','#b7c9bf','#dce0c6','#9bb1aa','#607c85'];
    const hoop=(i,j)=>{
      const [u,r]=rings[i],a=tau*j/6;
      return pt(u,r*(.68+.64*Math.sin(a)),r*1.23*Math.cos(a));
    };
    for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++)detail.quad(hoop(i-1,j),hoop(i,j),hoop(i,j+1),hoop(i-1,j+1),pattern[j]);
    detail.tri(pt(-10,.5,0),pt(-16,2.2,-4.5),pt(-15,.9,0),pattern[0]);
    detail.tri(pt(-10,.5,0),pt(-15,.9,0),pt(-16,1.7,4.5),pattern[0]);
    detail.tri(pt(2,4.1,0),pt(-4,6.2,0),pt(-6,4.1,0),pattern[1]);
    // Three slim dorsal markings hug the back. The gill plate separates the
    // rounded snout from the body, and each fish catches one line of sky light.
    for(const u of [-4,0,4]){
      detail.tri(pt(u,4.1,-1.8),pt(u+.8,4.6,.2),pt(u+2.15,4.0,2.7),red?'#aa6155':'#566f76');
    }
    detail.quad(pt(4,4.0,.9),pt(4.6,3.75,2.1),pt(6,2.8,3.25),pt(5.9,3.1,2.8),'#d0c8a9');
    detail.tri(pt(-6.4,2.8,-.3),pt(.8,4.82,.15),pt(3.8,4.48,.45),'#e7dfc4');
    const eye=pt(8,3.1,1.7);ellipse(detail,...eye,1.0,.55,1,'#252e30',6,3);
  }
  for(let j=0;j<3;j++){
    const x=-113+j*51;crate(x,63,51,46,39,8);
    for(let k=0;k<5;k++){
      const xx=x-14+(k%3)*13, zz=40+Math.floor(k/3)*15;
      fish(xx,71,zz,.72+(k%2)*.09,1.05+(j+k)%3*.19,j===2);
    }
  }
  // Stacked supply boxes and rope reel, entirely behind the selling counter.
  crate(-112,6,-42,42,44,22);crate(-112,29,-42,40,41,20);
  crate(-66,6,-45,38,34,20);
  for(let i=0;i<3;i++){
    const points=[];
    for(let j=0;j<=12;j++){
      const a=j*tau/12,r=12+i*.25;
      points.push([-114+r*Math.cos(a),51+i*1.5,-43+r*.8*Math.sin(a)]);
    }
    for(let j=1;j<points.length;j++)detail.rod(points[j-1],points[j],.8,'#a58c5d',4);
  }

  // The seller leans toward the catch. Sleeves, scarf, apron and hand are
  // individually modelled so only the sorting arm moves during the idle loop.
  const coat='#566b71',apron='#c3ac87',skin='#c58e68';
  ellipse(clerk,0,56,0,14,25,10,coat);
  clerk.box(0,38,9,22,33,2.4,apron);
  clerk.box(0,55,8,20,4,6,'#81694d');
  clerk.quad([-8,79,5],[-4,80,7],[8,57,10],[5,55,10],'#798488');
  clerk.quad([8,78,5],[10,76,5],[-5,58,10],[-7,59,10],'#394f58');
  clerk.quad([-5,47,10.4],[4,47,10.4],[4,41,10.4],[-5,41,10.4],'#af916a');
  for(const side of [-1,1]){
    clerk.rod([side*6,39,0],[side*7,3,1],5.5,'#4c5656',8);
    ellipse(clerk,side*7,2,3,6,4,8,'#56483c',8,4);
  }
  ellipse(clerk,-1,86,4,10.3,13.4,9.5,skin);
  ellipse(clerk,0,86,12,2.7,3.3,3.6,skin,8,4);
  for(const x of [-4,4])ellipse(clerk,x,88,12.1,1.15,.95,.7,'#493a30',6,4);
  ellipse(clerk,-1,95,3,12,8,10.5,'#b9b7a5',12,5);
  clerk.box(-1,94,11,21,2.7,10,'#d4cdb7');
  clerk.tri([-9,93,-1],[-14,89,-4],[-10,83,-5],'#c0c7ba');
  clerk.tri([-8,93,-2],[-12,91,-7],[-15,88,-10],'#aea996');
  clerk.rod([-10,70,1],[-18,55,7],5.8,coat,8);
  clerk.rod([-18,55,7],[-12,54,18],4,skin,8);
  arm.rod([2,0,0],[12,-9,7],6,coat,8);
  arm.rod([12,-9,7],[10,-13,23],3.9,skin,8);
  ellipse(arm,10,-13,23,4,3.5,5.1,skin,9,4);

  // Painted cedar board spans the two center bays. Artwork is original, stays
  // legible at phone resolution, and never introduces a transparent surface.
  let nameboard;
  const canvas=globalThis.document?.createElement('canvas');
  if(canvas){
    canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#533c2e';ctx.fillRect(0,0,512,128);
    for(let j=0;j<18;j++){ctx.fillStyle=j%3?'#614635':'#4e392d';ctx.fillRect(5,(j*29)%125,502,1+j%2);}
    ctx.strokeStyle='#ba946e';ctx.lineWidth=3;ctx.strokeRect(9,9,494,110);
    ctx.font='600 73px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f2dfbc';
    ctx.fillText('海 辺 の 魚 市',256,68,455);
    const map=keep(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
    const surface=keep(new T.MeshLambertMaterial({map}));
    const geo=keep(new T.PlaneGeometry(100,25));
    nameboard=new T.Mesh(geo,surface);
    nameboard.position.set(15,200,94);root.add(nameboard);
    roof.box(15,200,91,105,29,5,dark);
  }
  frame.finish();detail.finish();const roofMesh=roof.finish();awning.finish();
  const lightGlass=glow.finish();clerk.finish();arm.finish();
  // Bake the common overhang's skylight, corner occlusion and lantern bounce
  // into the existing vertex colours. This costs no draws or per-frame rays.
  // Local coordinates also shade the seller and wares inside the same room.
  root.updateMatrixWorld(true);
  const fromWorld=root.matrixWorld.clone().invert(), p=new T.Vector3(), normal=new T.Vector3();
  const matrix=new T.Matrix4(),normalMatrix=new T.Matrix3();
  root.traverse(mesh=>{
    if(!mesh.isMesh || mesh===lightGlass || !mesh.material.vertexColors)return;
    const g=mesh.geometry,pos=g.attributes.position,col=g.attributes.color,norm=g.attributes.normal;
    if(!col)return;
    matrix.multiplyMatrices(fromWorld,mesh.matrixWorld);normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(norm,i).applyMatrix3(normalMatrix).normalize();
      const covered=p.y<185 && Math.abs(p.x)<155;
      const depth=T.MathUtils.smoothstep(101-p.z,9,160);
      const belowEave=T.MathUtils.smoothstep(p.y,122,182);
      const overhang=covered?(1-T.MathUtils.smoothstep(p.z,55,126))*(.35+.65*belowEave):0;
      const corner=covered?1-(.07+.25*depth+.20*depth*belowEave):1;
      const up=.89+.11*Math.max(0,normal.y),sky=corner*up*(1-.19*overhang);
      const lanternBounce=covered?.16*Math.max(0,1-Math.hypot(p.x+126,p.y-143,p.z-81)/90):0;
      const floorBounce=covered?.055*Math.max(0,1-p.y/98)*Math.max(0,1-depth):0;
      col.setXYZ(i,col.getX(i)*(sky+lanternBounce+floorBounce),col.getY(i)*(sky+.33*lanternBounce),
        col.getZ(i)*sky*(1+.09*overhang));
    }
    col.needsUpdate=true;
  });
  const cos=Math.cos(site.yaw),sin=Math.sin(site.yaw);
  return (air,seconds,player,camera)=>{
    if(player){
      const dx=player.x-site.x,dz=site.z-player.z;
      const localX=dx*cos-dz*sin,localZ=dx*sin+dz*cos;
      const eye=camera?.position;
      const ex=eye?eye.x-site.x:0,ez=eye?eye.z+site.z:0;
      roofMesh.visible=Math.abs(localX)>149 || Math.abs(localZ)>84 || (!!eye && belowEaves(
        ex*cos-ez*sin,eye.y-root.position.y+camera.near,ex*sin+ez*cos,localX,localZ,170,106,eave-6));
      if(nameboard)nameboard.visible=roofMesh.visible;
    }
    canopy.position.y=(Math.sin(seconds*1.32)+Math.sin(seconds*.73)*.4)*Math.min(1.3,(air?.wind??1)*.23);
    armPivot.rotation.x=-.16+.12*Math.sin(seconds*1.05)*Math.sin(seconds*.19+.8);
  };
}
