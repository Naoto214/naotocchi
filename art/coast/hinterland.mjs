import {surveyRidgeHeight} from './coastal-uplands.mjs';
import {coastGrain} from './groves.mjs';
import {addWoodlandBirds} from './woodland-birds.mjs';
import {woodlandLitter,forestFloorLight,woodlandCrown,woodlandForks,woodlandMaterial,summerGeometryRange} from './woodland-crowns.mjs';
import {farmShell,farmMaterial,placeFarmShell,farmerDay} from './farmstead.mjs';
// The harbour and its leeward farm use the same coordinates, terrain and
// colliders. Repeated tree families share vertex-coloured meshes per grove.
function builder(T) {
  const points=[],colours=[],c=new T.Color();
  function tri(a,b,d,colour,light=1) {
    c.set(colour).multiplyScalar(light);
    const r=Math.round(255*c.r),g=Math.round(255*c.g),blue=Math.round(255*c.b);
    for(const p of [a,b,d]){points.push(...p);colours.push(r,g,blue);}
  }
  const quad=(a,b,d,e,colour,light=1)=>{tri(a,b,d,colour,light);tri(a,d,e,colour,light);};
  function box(x,y,z,w,h,d,color){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
    quad([a,y,r],[b,y,r],[b,t,r],[a,t,r],color);
    quad([b,y,l],[a,y,l],[a,t,l],[b,t,l],color,.90);
    quad([a,y,l],[a,y,r],[a,t,r],[a,t,l],color,.88);
    quad([b,y,r],[b,y,l],[b,t,l],[b,t,r],color,.95);
    quad([a,t,r],[b,t,r],[b,t,l],[a,t,l],color,1.07);
  }
  function limb(start,end,r0,r1,colour,n=6){
    const axis=new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(start)).normalize();
    const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize();
    const v=new T.Vector3().crossVectors(axis,u);
    function ring(p,r,angle){
      return new T.Vector3().fromArray(p).addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle)).toArray();
    }
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;
      quad(ring(start,r0,a),ring(start,r0,b),ring(end,r1,b),ring(end,r1,a),colour,.93+.08*Math.cos(a));
    }
  }
  function finish(smooth=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(colours,3,true));
    g.computeVertexNormals();
    if(smooth){
      const pos=g.attributes.position,norm=g.attributes.normal,vertices=new Map(),shared=[];
      const faceNormal=new T.Vector3();
      for(let i=0;i<pos.count;i++){
        const key=Math.round(pos.getX(i)*10000)+','+Math.round(pos.getY(i)*10000)+','+Math.round(pos.getZ(i)*10000);
        let n=vertices.get(key);
        if(!n){n=new T.Vector3();vertices.set(key,n);}
        n.add(faceNormal.fromBufferAttribute(norm,i));
        shared.push(n);
      }
      for(const n of vertices.values())n.normalize();
      for(let i=0;i<pos.count;i++){
        const n=shared[i];
        norm.setXYZ(i,n.x,n.y,n.z);
      }
    }
    const unit=g.attributes.normal.array,normals=new Int16Array(unit.length);
    for(let i=0;i<unit.length;i++)normals[i]=Math.round(32767*unit[i]);
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    return g;
  }
  return {tri,quad,limb,box,finish,get vertexCount(){return points.length/3;}};
}
function crown(b,cx,cy,cz,r,h,seed,kind,near){
  const sides=near?9:7;
  const colours=kind===2?['#4a6241','#536d49','#69835d']:kind===1?['#647346','#78834d','#8e985e']:['#435d36','#607742','#7a8b50'];
  const rings=near?[[-.82,.24],[-.42,.83],[.03,1],[.52,.75],[.86,.22]]:[[-.74,.29],[.08,1],[.79,.32]];
  const point=(i,k)=>{
    const a=i/sides*2*Math.PI+seed*.8+k*.11;
    const ripple=1+.14*Math.sin(3*a+seed*12.12)+.08*Math.cos(5*a-seed+k*.42);
    const [y,w]=rings[k];
    return [cx+Math.cos(a)*r*w*ripple,cy+h*(y+.09*w*Math.sin(a*3+seed)),cz+Math.sin(a)*r*w*ripple*.91];
  };
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<sides;i++){
    const j=(i+1)%sides,col=colours[k===0?0:k===3?2:1];
    b.quad(point(i,k),point(i,k+1),point(j,k+1),point(j,k),col,.89+.12*Math.cos(i*1.7+seed));
  }
  for(let i=0;i<sides;i++)b.tri(point(i,rings.length-1),[cx,cy+h,cz],point((i+1)%sides,rings.length-1),colours[2]);
  if(near){
    // Folded outer sprays interrupt each lobe. Slightly brighter tips carry
    // the afternoon bounce while darker undersides stay opaque on approach.
    for(let i=0;i<13;i++){
      const a=i*2.4+seed,co=Math.cos(a),si=Math.sin(a),y=cy+h*(.57*Math.sin(i*1.84));
      const q=Math.sqrt(1-((y-cy)/h)**2),u=cx+co*r*q*.89,v=cz+si*r*q*.89;
      const tip=[u+co*r*.29,y-h*.16,v+si*r*.29],ridge=[u+co*r*.19,y+h*.044,v+si*r*.19];
      const left=[u-si*r*.083,y-h*.037,v+co*r*.083],right=[u+si*r*.083,y-h*.038,v-co*r*.083];
      b.tri(left,ridge,tip,colours[i%2+1],.98);b.tri(ridge,right,tip,colours[1],.92);
    }
  }
}
function fieldRows(T,far=false) {
  const b=builder(T);
  // Broad formed beds with recessed irrigation furrows. Each planted row
  // reads at walking height; folded outer brassica leaves cradle a pale heart.
  for(let row=0;row<3;row++){
    const cx=(row-1)*10.7,lo=-29,hi=29;
    const colours=['#745b40','#876848','#766044'];
    for(let i=0;i<3;i++){
      const z=lo+(hi-lo)*i/3,zz=z+(hi-lo)/3,h=2+.32*Math.sin(row*4+i);
      b.quad([cx-5.4,-.8,z],[cx-5.4,-.8,zz],[cx-3.6,h,zz],[cx-3.6,h,z],colours[row],.9);
      b.quad([cx-3.6,h,z],[cx-3.6,h,zz],[cx+3.6,h,zz],[cx+3.6,h,z],colours[row]);
      b.quad([cx+3.6,h,z],[cx+3.6,h,zz],[cx+5.4,-.8,zz],[cx+5.4,-.8,z],colours[row],.88);
    }
    if(far){
      const colour=row===1?'#89965d':'#799063';
      b.quad([cx-2.8,2,lo+1],[cx-2.8,2,hi-1],[cx,6.6,hi-1],[cx,6.6,lo+1],colour);
      b.quad([cx,6.6,lo+1],[cx,6.6,hi-1],[cx+2.8,2,hi-1],[cx+2.8,2,lo+1],colour,1.16);
      continue;
    }
    for(let i=0;i<4;i++){
      const x=cx+1.1*Math.sin(i+row*4),z=-22+i*14.5+(row%2)*1.5,r=4.2+(i+row)%3;
      for(let n=0;n<5;n++){
        const a=n*2.4+i,c=Math.cos(a),s=Math.sin(a),w=1.1+r*.24,h=(row===1?9:5)+(n%2)*1.8;
        const root=[x,2,z],mid=[x+r*.55*c,h*.83,z+r*.55*s],tip=[x+r*c,h-1.4,z+r*s];
        const left=[mid[0]-s*w,h-1,mid[2]+c*w],right=[mid[0]+s*w,h-1,mid[2]-c*w];
        const shades=row===1?['#83934d','#a7ad63']:['#537447','#849766'];
        b.quad(root,left,tip,mid,shades[0]);b.quad(root,mid,tip,right,shades[1]);
      }
      if(row!==1){
        const h=6+i%2,top=[x,h+1.5,z],north=[x,4,z-2],east=[x+2,4,z],south=[x,4,z+2],west=[x-2,4,z];
        b.tri(north,top,east,'#afbd88');b.tri(east,top,south,'#8aa374');b.tri(south,top,west,'#7c976c');b.tri(west,top,north,'#a1b27e');
      }
    }
  }
  return b.finish();
}
// Continue the actual perimeter heights into the distant headwater ranges.
// The two aprons meet along the NE diagonal. They never cover the walking
// grid, the ocean or the low western shoreline.
function distantWatershed(T,scene,world,terrain,keep){
  const {x0,z0,nx,nz,cell}=terrain,east=x0+nx*cell,north=z0+nz*cell;
  const mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  const field=world.harbour?.walkBeyond;
  // A distant drawing must disappear exactly where the walkable terrain starts.
  if(field){
    const bounds=new T.Vector4();
    mat.onBeforeCompile=shader=>{
      shader.uniforms.surveyRing={value:bounds};
      shader.vertexShader='varying vec2 surveyXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surveyXZ=vec2(position.x,-position.z);');
      shader.fragmentShader='uniform vec4 surveyRing;varying vec2 surveyXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(all(greaterThanEqual(surveyXZ,surveyRing.xy))&&all(lessThan(surveyXZ,surveyRing.zw)))discard;');
    };
    mat.onBeforeRender=()=>{const r=field.coverage;if(r)bounds.set(r.left,r.low,r.right,r.high);else bounds.set(1,1,0,0);};
  }
  const palette={tree:new T.Color('#798780'),shale:new T.Color('#89959b'),ice:new T.Color('#c5d2d1')};
  for(const isNorth of [true,false]){
    const positions=[],colors=[],indices=[];
    const start=isNorth?x0:z0,end=isNorth?east:north,along=Math.ceil((end-start)/cell);
    const rows=[0,100,270,470,710,930,1160,1370,1550,1720,1930,2180,2460,2830,3270,3670,4010,4530,5200,6600,8000];
    for(let j=0;j<rows.length;j++)for(let i=0;i<=along;i++){
      const d=rows[j],t=i/along,coord=start+(end-start)*t;
      const x=isNorth?coord+d*t:east+d,z=isNorth?north+d:coord+d*t;
      const y=field?field.vertex(x,z):surveyRidgeHeight(terrain.sample(Math.min(x,east),Math.min(z,north)),x,z,d),rock=smooth(230,900,y),snow=smooth(720,1340,y+68*Math.sin(x*.0021-z*.0014));
      const c=palette.tree.clone().lerp(palette.shale,rock).lerp(palette.ice,snow);
      positions.push(x,y,-z);colors.push(c.r,c.g,c.b);
      if(i && j){const i0=j*(along+1)+i,i1=i0-along-1;
        if(isNorth)indices.push(i1-1,i0,i0-1,i1-1,i1,i0);
        else indices.push(i1-1,i0-1,i0,i1-1,i0,i1);}
    }
    const geom=keep(new T.BufferGeometry());
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geom.setIndex(indices);geom.computeVertexNormals();
    const mesh=new T.Mesh(geom,mat);mesh.name='watershed:distant-'+(isNorth?'headwaters':'foothills');
    scene.add(mesh);
  }
}
// Only immutable CPU vertex arrays survive a ferry trip. Each visit owns
// fresh BufferAttributes, so disposing one scene also frees its GPU buffers.
const prototypeLibraries=new WeakMap();
function prototypeGeometry(T,key,make){
  let library=prototypeLibraries.get(T.BufferGeometry);
  if(!library){library=new Map();prototypeLibraries.set(T.BufferGeometry,library);}
  let layout=library.get(key);
  if(!layout){
    const fresh=make();
    layout=Object.entries(fresh.attributes).map(([name,a])=>[name,a.array,a.itemSize,a.normalized]);
    library.set(key,layout);
    return fresh;
  }
  const geometry=new T.BufferGeometry();
  for(const [name,data,size,normalized] of layout)geometry.setAttribute(name,new T.BufferAttribute(data,size,normalized));
  return geometry;
}
// Two original frond silhouettes share an atlas. Write depth for the solid
// lamina only. The physical fold and downward tip give each frond volume.
let frondPigment;
function frondAtlas(T){
  const width=256,height=160;
  if(!frondPigment){
    const pixels=new Uint8Array(width*height*4);let i=0;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const t=(y+.5)/height,blade=x>=128,side=(x%128+.5)/64-1,u=Math.abs(side);
      const taper=Math.pow(Math.max(0,Math.sin(Math.PI*Math.max(0,(t-.13)/.87))),.71);
      const envelope=taper*(1.1-.41*t)*(1+.03*Math.sin(t*48));
      const d=u/Math.max(envelope,.001),vein=u<.016+.018*(1-t);
      const cycle=t*11.6-d*.66+(side<0?.26:0),phase=cycle-Math.floor(cycle);
      const serration=.96+.037*Math.cos(36*Math.PI*t+u*4);
      const pinna=Math.abs(phase-.50)<.17+.24*Math.sin(Math.min(1,d)*Math.PI);
      const green=vein || (d<(blade?serration:.97) && (blade||pinna));
      const rib=vein ? 1 : blade ? Math.max(0,1-9*Math.abs(phase-.48)) : Math.max(0,1-9*Math.abs(phase-.5));
      const grain=3*Math.sin(x*.7+y*.4)+2*Math.cos(x*.29-y*.81);
      pixels[i++]=(blade?80:94)+16*t+15*(side>.0)+rib*27+grain;
      pixels[i++]=(blade?115:123)+18*t+10*(side>.0)+rib*14+grain;
      pixels[i++]=(blade?49:63)+8*t+7*(side>.0)+rib*8+grain*.5;
      pixels[i++]=green?255:0;
    }
    frondPigment=pixels;
  }
  const texture=new T.DataTexture(frondPigment,width,height,T.RGBAFormat);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}
function fernRosette(T){
  const position=[],uv=[],indices=[];
  for(let i=0;i<6;i++){
    const angle=i*2.39996,co=Math.cos(angle),si=Math.sin(angle),blade=i%3===1;
    const length=blade?32+4*Math.cos(i):43+6*Math.sin(i),high=blade?37:25+(i%3)*4;
    for(let k=0;k<=3;k++){
      const t=[0,.27,.62,1][k],reach=length*(.25*t+.75*t*t),rise=high*Math.sin(t*(blade?1.93:2.56));
      const cx=co*reach,cz=si*reach,w=(blade?7.7:13)*(1+.12*Math.sin(angle));
      const edge=[.070,.74,1.03,.12][k];
      for(let j=-1;j<=1;j++){
        position.push(cx-j*si*w*edge,rise+(j?0:3.6*Math.sin(t*3.14)),cz+j*co*w*edge);
        uv.push(((blade?1:0)+(j*edge+1)/2)*.5,t);
      }
      if(k){const n=position.length/3-3;
        indices.push(n-3,n,n+1,n-3,n+1,n-2,n-2,n+1,n+2,n-2,n+2,n-1);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
// Alder roots on the wet margin, wood washed against the bank and fern beds
// on the drier shelves all follow the same stream and path as the bridge.
function alderMargins(T,scene,world,terrain,keep,timber,leaves,objects) {
  const inlet=world.hinterland,bridge=inlet.brook?.crossings.find(q=>q.spot==='inland-reedbridge');
  if(!bridge)return;
  let seed=91571;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const timberBed=builder(T),underleaf=builder(T),ferns=[],group=new T.Group();
  group.name='alder:bank';scene.add(group);
  const woodEnds=[],leafEnds=[],trees=new Set();
  let close=false;
  function endBed(){
    woodEnds.push(timberBed.vertexCount);leafEnds.push(underleaf.vertexCount);
  }
  function leaf(b,start,end,r,green,twist=0) {
    const [x,y,z]=start,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z;
    const d=Math.hypot(dx,dz)||1,px=-dz*r/d,pz=dx*r/d;
    const mx=x+dx*.46,my=y+dy*.46,mz=z+dz*.46;
    const l=[mx+px,my-twist,mz+pz],h=[mx,my+r*.3,mz],rr=[mx-px,my+twist,mz-pz];
    b.tri(start,l,h,green,.91);b.tri(l,end,h,green,.95);
    b.tri(start,h,rr,green);b.tri(h,end,rr,green,1.02);
  }
  function wood(x,z,angle,length,r) {
    const axis=[Math.cos(angle),Math.sin(angle)],s0=terrain.surfaceY(x,z),x1=x+length*axis[0],z1=z+length*axis[1];
    const rings=[];
    for(let j=0;j<=6;j++){
      const t=j/6,cx=x+(x1-x)*t,cz=z+(z1-z)*t;
      const y=terrain.surfaceY(cx,cz)+r*.37+1.3*Math.sin(t*3.9),rr=r*(1-.32*t);
      const ring=[];
      for(let n=0;n<9;n++){
        const a=n*Math.PI*2/9,nx=-axis[1]*Math.cos(a),nz=axis[0]*Math.cos(a),ry=Math.sin(a);
        ring.push([cx+rr*nx,y+rr*ry,-(cz+rr*nz)]);
      }
      rings.push(ring);
      if(j)for(let n=0;n<9;n++){
        const k=(n+1)%9;
        const col=n===2 || n===3?(j%3===1?'#78814a':'#687447'):['#584a39','#755b40','#806641'][n%3];
        timberBed.quad(rings[j-1][n],ring[n],ring[k],rings[j-1][k],col,.92+.1*rand());
      }
      if(j===0||j===6){
        const centre=[cx,y,-cz],inner=ring.map(p=>p.map((v,i)=>centre[i]+(v-centre[i])*.65));
        for(let n=0;n<9;n++){
          const k=(n+1)%9;timberBed.quad(ring[n],ring[k],inner[k],inner[n],'#9f8967');timberBed.tri(inner[n],inner[k],centre,'#78654c');
        }
      }
    }
    // The exposed root plate and broken forks interrupt the long bark contour.
    for(let j=0;j<6;j++){
      const a=angle+(j-2.5)*.63,reach=r*(1.2+rand()*1.3),y=s0+r*.84,mid=[x+Math.cos(a)*reach*.48,y+rand()*r*1.15,-z-Math.sin(a)*reach*.48];
      const end=[x+Math.cos(a)*reach,s0+rand()*r*2,-z-Math.sin(a)*reach];
      timberBed.limb([x,y,-z],mid,r*.41,r*.22,'#5c5141',5);timberBed.limb(mid,end,r*.24,.9,'#766549',4);
    }
    for(let j=0;j<8;j++){
      const t=j/9,xx=x+length*axis[0]*t,zz=z+length*axis[1]*t,gy=terrain.surfaceY(xx,zz),gr=r*(1-.32*t);
      const tip=[xx+axis[0]*19,gy+gr*.95,-zz-axis[1]*19];
      const l=[xx-axis[1]*gr*.65,gy+gr*1.08,-zz-axis[0]*gr*.65],rr=[xx+axis[1]*gr*.51,gy+gr*1.09,-zz+axis[0]*gr*.51];
      const summit=[xx+axis[0]*6,gy+gr*1.54,-zz-axis[1]*6];timberBed.tri(l,summit,tip,'#7a834d');timberBed.tri(summit,rr,tip,'#80905a');
    }
    for(let i=0;i<4;i++){
      const t=.14+i*.21,a=angle+(i%2?1.62:-1.23),cx=x+length*axis[0]*t,cz=z+length*axis[1]*t;
      const y=terrain.surfaceY(cx,cz)+r*.9,l=16+rand()*24;
      timberBed.limb([cx,y,-cz],[cx+Math.cos(a)*l,y+4+rand()*9,-cz-Math.sin(a)*l],r*.32,1.1,'#75614a',5);
    }
  }
  function thicket(x,z,size){
    const base=terrain.surfaceY(x,z);
    for(let j=0;j<4;j++){
      const a=rand()*6.28,co=Math.cos(a),si=Math.sin(a),h=size*(.65+.35*rand());
      const start=[x,base-2,-z],joint=[x+co*h*.17,base+h*.53,-z+si*h*.17];
      const head=[x+co*h*.39,base+h,-z+si*h*.39];
      timberBed.limb(start,joint,h*.017,h*.012,'#705c42',4);timberBed.limb(joint,head,h*.012,.3,'#816b46',4);
      for(let k=0;k<3;k++){
        const t=.15+k*.24,ax=a+(k%2===0?1.4:-.98),u=Math.cos(ax),v=Math.sin(ax);
        const at=joint.map((value,i)=>value+(head[i]-value)*t);
        const tip=[at[0]+u*h*.23,at[1]+h*.13,at[2]+v*h*.23];
        timberBed.limb(at,tip,.8,.25,'#8d7950',3);
        for(let side=-1;side<=1;side++){
          const b=ax+side*.61,sz=h*(.13+.06*rand());
          leaf(underleaf,tip,[tip[0]+Math.cos(b)*sz,tip[1]+sz*(side===0?.19:-.11),tip[2]+Math.sin(b)*sz],
            sz*.34,['#60784b','#79905a','#8b9e62'][(k+j+side+3)%3],sz*.045);
        }
      }
    }
  }
  function moss(x,z,r,ang) {
    const ring=[],c=Math.cos(ang),s=Math.sin(ang);
    const col=['#6a784b','#748258','#777b50'][Math.floor(rand()*3)];
    for(let i=0;i<7;i++){
      const a=i*.8976,v=r*(.74+rand()*.27),xx=x+v*(c*Math.cos(a)-s*.53*Math.sin(a)),zz=z+v*(s*Math.cos(a)+c*.53*Math.sin(a));
      ring.push([xx,terrain.surfaceY(xx,zz)-.3,-zz]);
    }
    const peak=[x+c*r*.08,terrain.surfaceY(x,z)+r*.17,-z-s*r*.08];
    for(let i=0;i<7;i++)timberBed.tri(ring[i],ring[(i+1)%7],peak,col,.87+.16*rand());
  }
  // An established alder has visible roots, dark bark ridges and a few low
  // boughs before the high crown. Anchor them to the existing solid tree.
  for(const ob of objects){
    if(ob.pi==null || !world.props[ob.pi]?.hinterlandTree || Math.hypot(ob.x-bridge.x,ob.z-bridge.z)>490)continue;
    const y=terrain.surfaceY(ob.x,ob.z),h=ob.height*1.42;
    const point=(dx,dy,dz)=>[ob.x+dx,y+dy,-ob.z+dz];
    if(world.props[ob.pi].alderBankTree){
      // Floodplain coppice. Three trunks emerge from one stool; the openings
      // between them keep the shallow water and bridge visible through the leaves.
      for(let stem=0;stem<3;stem++){
        const a=ob.pi*.79+stem*2.15,co=Math.cos(a),si=Math.sin(a),tall=h*(.86-stem*.12),r=h*(.035-stem*.003);
        const foot=point(co*r*.46,-3,si*r*.46),knee=point(co*tall*.065,tall*.32,si*tall*.065);
        const fork=point(co*tall*.16,tall*.66,si*tall*.16),top=point(co*tall*.24,tall*.92,si*tall*.24);
        timberBed.limb(foot,knee,r,r*.79,'#716f5a',7);timberBed.limb(knee,fork,r*.80,r*.49,'#888570',7);timberBed.limb(fork,top,r*.49,r*.08,'#91907a',6);
        for(let j=0;j<4;j++){
          const ang=a+1.9*(j-1),u=Math.cos(ang),v=Math.sin(ang);
          const root=point(u*r*1.7,terrain.surfaceY(ob.x+u*r*1.7,ob.z-v*r*1.7)-y+2,v*r*1.7);
          const toe=point(u*r*(3.3+j*.24),terrain.surfaceY(ob.x+u*r*(3.3+j*.24),ob.z-v*r*(3.3+j*.24))-y+.2,v*r*(3.3+j*.24));
          timberBed.limb(foot.map((n,i)=>n+(i===1?r*1.8:0)),root,r*.40,r*.23,'#77735a',5);
          timberBed.limb(root,toe,r*.24,.60,'#7a795b',4);
        }
        for(let j=0;j<5;j++){
          const k=j/5,base=knee.map((n,i)=>n+(top[i]-n)*(.18+j*.135));
          const ang=a+((j%2)?1.07:-1.35)+k*.35,u=Math.cos(ang),v=Math.sin(ang),len=tall*(.31-.064*k);
          const elbow=[base[0]+u*len*.45,base[1]+len*.27,base[2]+v*len*.45];
          const outer=[base[0]+u*len,base[1]+len*.59,base[2]+v*len];
          timberBed.limb(base,elbow,r*(.35-.14*k),r*.19,'#797963',5);
          timberBed.limb(elbow,outer,r*.19,.65,'#878366',4);
          for(let bud=0;bud<3;bud++){
            const tilt=ang+(bud-1)*.83,c=Math.cos(tilt),s=Math.sin(tilt),span=13+rand()*14;
            const sprig=[outer[0]+span*c,outer[1]+9+rand()*9,outer[2]+span*s];
            timberBed.limb(outer,sprig,.83,.27,'#807b55',3);
            for(let n=0;n<5;n++){
              const k=(n+1)/6,b=tilt+(n%2?1:-1)*1.03,mid=outer.map((value,i)=>value+(sprig[i]-value)*k);
              const length=13+rand()*10,col=['#688749','#82a256','#829e59','#557741'][Math.floor(rand()*4)];
              leaf(underleaf,mid,[mid[0]+Math.cos(b)*length,mid[1]+length*(.13-rand()*.43),mid[2]+Math.sin(b)*length],length*.43,col,1.1);
            }
          }
        }
      }
      trees.add(woodEnds.length);endBed();continue;
    }
    for(let j=0;j<5;j++){
      const a=ob.pi*1.47+j*1.256,co=Math.cos(a),si=Math.sin(a),r=h*(.11+.035*rand());
      const tip=[ob.x+co*r,terrain.surfaceY(ob.x+co*r,ob.z-si*r)+1,-ob.z+si*r];
      const mid=point(co*r*.47,h*.025,si*r*.47);
      timberBed.limb(point(co*3,h*.096,si*3),mid,h*.028,h*.014,'#6c6150',5);
      timberBed.limb(mid,tip,h*.014,.42,'#786f52',4);
      if(j%2)continue;
      const fork=point(co*h*.098,h*(.29+.08*j),si*h*.098),twig=point(co*h*.22,h*(.37+.08*j),si*h*.22);
      timberBed.limb(point(0,h*(.21+.08*j),0),fork,h*.020,h*.013,'#685d48',5);
      timberBed.limb(fork,twig,h*.013,h*.004,'#766a4e',4);
      for(let k=0;k<4;k++){
        const u=Math.cos(a+.8*(k%2?1:-1)),v=Math.sin(a+.8*(k%2?1:-1));
        const tip=[twig[0]+u*(12+k*3),twig[1]+8+k*1.5,twig[2]+v*(12+k*3)];
        timberBed.limb(twig,tip,1.15,.48,'#73674d',3);
        for(let m=0;m<4;m++){const d=a+m*1.1,S=9+rand()*6;
          leaf(underleaf,tip,[tip[0]+Math.cos(d)*S,tip[1]+3+rand()*4,tip[2]+Math.sin(d)*S],S*.36,'#79915d',.45);}
      }
    }
    endBed();
  }
  for(let row=-5;row<=5;row++)for(const side of [-1,1]){
    const centreZ=bridge.z+row*66+(side<0?14:-17);
    const sec=inlet.section(centreZ);
    const centreX=sec.x+side*(sec.w+49+rand()*52);
    if(terrain.segD(centreX,centreZ)<1)continue;
    if((row+side+7)%3===0)thicket(centreX,centreZ,40+rand()*32);
    for(let i=0;i<(row%3===0?6:5);i++){
      const x=centreX+(rand()-.5)*103,z=centreZ+(rand()-.5)*87;
      const s=inlet.section(z);
      if(terrain.segD(x,z)<0 || Math.abs(x-s.x)<s.w+18)continue;
      const scale=.47+rand()*(row%3===0?.89:.70);
      ferns.push([x,z,scale,rand()*6.28]);
      if(i%2===0){
        moss(x,z,(18+rand()*16)*scale,rand()*6.28);
        for(let j=0;j<4;j++){
          const ax=x+(rand()-.5)*38,az=z+(rand()-.5)*38,ay=terrain.surfaceY(ax,az)+.15,ang=rand()*6.28,len=5+rand()*5;
          leaf(timberBed,[ax,ay,-az],[ax+Math.cos(ang)*len,ay+1,-az+Math.sin(ang)*len],len*.30,'#927d56',.6);
        }
      }
    }
    endBed();
  }
  for(const [offset,side,length] of [[-163,1,126],[183,-1,108],[272,1,87],[-303,-1,95]]){
    const z=bridge.z+offset,s=inlet.section(z),x=s.x+side*(s.w+31);
    const next=inlet.section(z+60),ang=Math.atan2(60,next.x-s.x);
    if(terrain.segD(x,z)>9 && terrain.segD(x+length*Math.cos(ang),z+length*Math.sin(ang))>9)wood(x,z,ang,length,6+rand()*4);
    endBed();
  }
  const fallen=new T.Mesh(keep(timberBed.finish()),timber),leafy=new T.Mesh(keep(underleaf.finish()),leaves);
  fallen.name='alder:wood';leafy.name='alder:shoots';group.add(fallen,leafy);
  const texture=keep(frondAtlas(T));
  const frond=keep(new T.MeshLambertMaterial({map:texture,alphaTest:.43,side:T.DoubleSide}));
  const fern=keep(new T.InstancedMesh(keep(fernRosette(T)),frond,ferns.length)),dummy=new T.Object3D(),tint=new T.Color();
  const time={value:0},breeze={value:0};
  frond.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{alderTime:time,alderWind:breeze});
    shader.vertexShader='uniform float alderTime; uniform float alderWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float anchor=instanceMatrix[3].x*.023+instanceMatrix[3].z*.013;
      transformed.x+=sin(alderTime*1.55+anchor)*alderWind*uv.y*uv.y*1.9;
      transformed.z+=cos(alderTime*.96+anchor)*alderWind*uv.y*uv.y*.72;`);
  };
  frond.customProgramCacheKey=()=>'alder-bank-frond-1';
  const samples=[];
  fern.geometry.computeBoundingSphere();
  ferns.forEach(([x,z,size,ang],i)=>{
    dummy.position.set(x,terrain.surfaceY(x,z)-.8,-z);dummy.rotation.y=ang;dummy.scale.setScalar(size);dummy.updateMatrix();
    fern.setMatrixAt(i,dummy.matrix);fern.setColorAt(i,tint.setHSL(.14+.03*rand(),.08+.12*rand(),.82+.13*rand()));
    const bounds=fern.geometry.boundingSphere.clone().applyMatrix4(dummy.matrix);bounds.radius+=4*size;
    samples.push({bounds,matrix:Float32Array.from(dummy.matrix.elements),color:tint.toArray()});
  });
  fern.computeBoundingSphere();fern.name='alder:ferns';group.add(fern);
  fern.instanceMatrix.setUsage(T.DynamicDrawUsage);fern.instanceColor.setUsage(T.DynamicDrawUsage);
  let last=[],next=[];
  function bedIndex(mesh,ends) {
    const g=mesh.geometry,p=g.attributes.position,point=new T.Vector3(),beds=[];
    const attrib=new T.BufferAttribute(new Uint16Array(p.count),1).setUsage(T.DynamicDrawUsage);g.setIndex(attrib);
    let start=0,prev=[],next=[];
    for(const [i,end] of ends.entries()){
      if(end<=start)continue;
      const box=new T.Box3();
      for(let i=start;i<end;i++)box.expandByPoint(point.fromBufferAttribute(p,i));
      beds.push({box,start,end,tree:trees.has(i)});start=end;
    }
    return frustum=>{
      for(const bed of beds)if((close || bed.tree) && frustum.intersectsBox(bed.box))next.push(bed);
      mesh.visible=next.length>0;
      if(prev.length!==next.length || next.some((bed,i)=>bed!==prev[i])){
        let n=0;for(const bed of next)for(let i=bed.start;i<bed.end;i++)attrib.array[n++]=i;
        g.setDrawRange(0,n);
        if(n){attrib.clearUpdateRanges();attrib.addUpdateRange(0,n);attrib.needsUpdate=true;}
      }else if(!next.length)g.setDrawRange(0,0);
      const temp=prev;prev=next;next=temp;next.length=0;
    };
  }
  const presentWood=bedIndex(fallen,woodEnds),presentLeaves=bedIndex(leafy,leafEnds);
  function present(frustum){
    if(!group.visible)return;
    presentWood(frustum);
    if(leafy.userData.summer)presentLeaves(frustum);
    else leafy.visible=false;
    if(!fern.visible)return;
    for(const sample of samples)if(frustum.intersectsSphere(sample.bounds))next.push(sample);
    fern.count=next.length;
    if(next.length!==last.length || next.some((s,i)=>s!==last[i])){
      for(let i=0;i<next.length;i++){
        fern.instanceMatrix.array.set(next[i].matrix,i*16);fern.instanceColor.array.set(next[i].color,i*3);
      }
      if(next.length)for(const attr of [fern.instanceMatrix,fern.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,next.length*attr.itemSize);attr.needsUpdate=true;
      }
    }
    const reuse=last;last=next;next=reuse;next.length=0;
  }
  function update(player,season,air,seconds){
    const distance2=(player.x-bridge.x)**2+(player.z-bridge.z)**2;
    // This small riverbank lies below the wooded ridge seen from the summit.
    // Beyond the local valley only its landscape canopy needs to be submitted.
    group.visible=distance2<(group.visible?2550:2400)**2;
    close=distance2<(close?1280:1160)**2;
    leafy.userData.summer=season!=='winter';fern.visible=close && season!=='winter';
    if(group.visible){time.value=seconds||0;breeze.value=Math.min(1.5,air?.wind??.5);frond.color.copy(leaves.color);}
  }
  return {update,present};
}

export function addHinterland(T,scene,world,terrain,keep,objects,collides,sharedCraft){
  const h=world.hinterland;
  distantWatershed(T,scene,world,terrain,keep);
  const timber=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const leaves=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const margin=alderMargins(T,scene,world,terrain,keep,timber,leaves,objects);
  const foliage=woodlandMaterial(T,keep,typeof document==='undefined'?null:coastGrain(T,scene,keep));
  const near=[],far=[];
  for(let species=0;species<3;species++){
    near.push(keep(prototypeGeometry(T,'near-'+species,()=>woodlandCrown(T,species,true))));
    far.push(keep(prototypeGeometry(T,'far-'+species,()=>woodlandCrown(T,species,false))));
  }
  // The railway uses these same evergreen draw ranges, material and GPU buffers.
  if(h.lift)scene.userData.railwayCedars={near:near[2],far:far[2],foliage};
  const treeGroups=new Map(),lod=[],matrix=new T.Object3D(),speciesCounts=[0,0,0];
  const all=objects.filter(ob=>ob.pi!=null && world.props[ob.pi]?.hinterlandProp);
  for(const ob of all){
    if(!world.props[ob.pi].hinterlandTree || world.props[ob.pi].alderBankTree)continue;
    const species=ob.type==='conifer'?2:ob.pi%4===1?1:0;
    const key=[Math.floor(ob.x/600),Math.floor(ob.z/600),species].join(',');
    if(!treeGroups.has(key))treeGroups.set(key,{species,trees:[]});
    treeGroups.get(key).trees.push(ob);speciesCounts[species]++;
  }
  const grove=world.spots?.find(p=>p.id==='inland-grove'),borderTrees=[],crownShadows=[];
  const batches=[near,far].map(geometries=>geometries.map((g,i)=>{
    g.computeBoundingSphere();
    const group=keep(new T.InstancedMesh(g,foliage.material,speciesCounts[i]));
    group.name='watershed:canopy';group.frustumCulled=false;group.count=0;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(group);
    return {group,branchVertices:summerGeometryRange(g),active:[],next:[]};
  }));
  // Preserve the original near/far boundary for every stand. Pool instances
  // by species and level, then submit only trees intersecting the actual view.
  for(const {species,trees} of treeGroups.values()){
    const samples=[];
    let x=0,z=0;
    for(const ob of trees){
      const ground=terrain.surfaceY(ob.x,ob.z),height=ob.height*(species===2?1.2:1.37);
      matrix.position.set(ob.x,ground,-ob.z);matrix.rotation.set(0,ob.pi*1.73,0);
      matrix.scale.set(height*(species===2?.8:1.03),height*(species===2?1.24:1.46),height*(species===2?.78:1.01));matrix.updateMatrix();
      crownShadows.push({x:ob.x,z:ob.z,r:height*(species===2?.34:.49),conifer:species===2,phase:ob.pi*1.73});
      if(grove && species!==2){
        const distance=Math.hypot(ob.x-grove.x,ob.z-grove.z);
        if(distance<380)borderTrees.push({x:ob.x,z:ob.z,distance,
          forks:woodlandForks[species].map(p=>new T.Vector3().fromArray(p).applyMatrix4(matrix.matrix))});
      }
      const bounds=near[species].boundingSphere.clone().union(far[species].boundingSphere).applyMatrix4(matrix.matrix);
      samples.push({bounds,matrix:Float32Array.from(matrix.matrix.elements)});
      x+=ob.x;z+=ob.z;
    }
    lod.push({samples,species,x:x/trees.length,z:z/trees.length,level:0});
  }
  const floor=forestFloorLight(T,scene.getObjectByName('terrain'),keep,crownShadows);
  const litter=woodlandLitter(T,scene,keep,crownShadows,grove,terrain,collides);
  const birds=addWoodlandBirds(T,scene,keep,borderTrees,grove,terrain,collides);
  const frustum=new T.Frustum(),projection=new T.Matrix4();
  let presentCrops;
  const previousSceneRender=scene.onBeforeRender;
  scene.onBeforeRender=function(renderer,root,camera,...rest){
    previousSceneRender.call(this,renderer,root,camera,...rest);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    margin?.present(frustum);
    litter?.present(frustum);
    presentCrops?.(frustum);
    for(const chunk of lod){
      const next=batches[chunk.level][chunk.species].next;
      for(const tree of chunk.samples)if(frustum.intersectsSphere(tree.bounds))next.push(tree);
    }
    for(const level of batches)for(const batch of level){
      const {group,active,next}=batch;
      group.visible=next.length>0;group.count=next.length;
      if(next.length!==active.length || next.some((tree,i)=>tree!==active[i])){
        for(let i=0;i<next.length;i++)group.instanceMatrix.array.set(next[i].matrix,i*16);
        if(next.length){
          group.instanceMatrix.clearUpdateRanges();group.instanceMatrix.addUpdateRange(0,next.length*16);
          group.instanceMatrix.needsUpdate=true;
        }
      }
      batch.active=next;batch.next=active;active.length=0;
    }
  };
  const homes=all.filter(o=>o.type==='house' && o.collision);
  const shells=['kitchen','barn'].map(style=>keep(prototypeGeometry(T,'farm-'+style,()=>farmShell(T,style))));
  const craft=homes.length?(sharedCraft||farmMaterial(T,keep)):null;
  const dwellings=[],distantShells=[];
  let kitchens=0;
  for(const ob of homes){
    const style=ob.kind==='barn'?1:kitchens++===0?0:2;
    if(!shells[style])shells[style]=keep(prototypeGeometry(T,'farm-drying',()=>farmShell(T,'drying')));
    const name=['kitchen','barn','drying'][style];
    if(!distantShells[style])distantShells[style]=keep(prototypeGeometry(T,'farm-far-'+name,()=>farmShell(T,name,true)));
    const obj=new T.Mesh(shells[style],craft.mat);
    placeFarmShell(obj,ob,terrain.surfaceY(ob.x,ob.z));
    obj.name='farm:'+name;obj.castShadow=true;obj.receiveShadow=true;scene.add(obj);
    dwellings.push({obj,near:shells[style],far:distantShells[style]});
  }
  const workday=homes.length?farmerDay(T,scene,terrain,keep,h.farm,collides):null;
  const stand=builder(T),xx=h.farm.x+29,zz=h.farm.z+18;
  for(const x of [-19,19])for(const z of [-9,9])stand.box(x,0,z,2.3,13,2.3,'#775b40');
  stand.box(0,12.4,0,43,2.5,23,'#a18057');
  for(let i=0;i<3;i++){
    const x=(i-1)*12.3;
    stand.box(x,15,0,11,4.1,12,'#b58f59');
    for(let j=0;j<6;j++){
      const u=x+Math.cos(j*2.4)*3,v=Math.sin(j*2.4)*3;
      crown(stand,u,19,v,2.5,2.4,i+j,1,false);
    }
  }
  const table=new T.Mesh(keep(stand.finish()),timber);
  table.position.set(xx,terrain.surfaceY(xx,zz),-zz);table.scale.setScalar(2.1);scene.add(table);
  const cropGeo=keep(prototypeGeometry(T,'crops',()=>fieldRows(T))),patch=[];
  // Two contiguous kitchen gardens flank the through-road. Form the plots
  // on its actual shoulders; individual tiled beds no longer dot the lane.
  for(const [offX,offZ,nx,nz] of [[-440,80,4,3],[-61,270,3,4]]){
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const x=h.farm.x+offX+i*32.2,z=h.farm.z+offZ+j*58;
      if(terrain.segD(x,z)<10 || collides?.(x,z,22))continue;
      patch.push([x,z]);
    }
  }
  const farCrop=homes.length?keep(prototypeGeometry(T,'crops-far',()=>fieldRows(T,true))):cropGeo;
  const crop=keep(new T.InstancedMesh(cropGeo,leaves,patch.length));
  cropGeo.computeBoundingSphere();crop.frustumCulled=false;
  crop.name='watershed:crops';crop.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(crop);
  const planted=patch.map(([x,z])=>{
    matrix.position.set(x,terrain.surfaceY(x,z),-z);
    const tiltX=Math.atan((terrain.surfaceY(x,z+12)-terrain.surfaceY(x,z-12))/24);
    const tiltZ=Math.atan((terrain.surfaceY(x+12,z)-terrain.surfaceY(x-12,z))/24);
    matrix.rotation.set(tiltX,.04,tiltZ);matrix.scale.setScalar(1);matrix.updateMatrix();
    return {matrix:Float32Array.from(matrix.matrix.elements),bounds:cropGeo.boundingSphere.clone().applyMatrix4(matrix.matrix)};
  });
  let previous=[],visible=[];
  presentCrops=frustum=>{
    if(!crop.visible)return;
    for(const bed of planted)if(frustum.intersectsSphere(bed.bounds))visible.push(bed);
    crop.count=visible.length;
    if(visible.length!==previous.length || visible.some((bed,i)=>bed!==previous[i])){
      for(let i=0;i<visible.length;i++)crop.instanceMatrix.array.set(visible[i].matrix,i*16);
      if(visible.length){
        crop.instanceMatrix.clearUpdateRanges();crop.instanceMatrix.addUpdateRange(0,visible.length*16);
        crop.instanceMatrix.needsUpdate=true;
      }
    }
    const reuse=previous;previous=visible;visible=reuse;visible.length=0;
  };
  let season;
  return (player,environment,air,seconds)=>{
    floor?.(environment,air);
    litter?.update(player,environment);
    foliage.update(environment,air,seconds);
    birds?.(player,environment,air,seconds||0);
    margin?.update(player,environment.season,air,seconds);
    const fieldDist2=(player.x-h.farm.x)**2+(player.z-h.farm.z)**2;
    crop.geometry=fieldDist2<(crop.geometry===cropGeo?1050:930)**2?cropGeo:farCrop;
    if(craft){
      const level=environment.time==='night'?.80:environment.time==='evening'?.55:environment.weather==='rain'?.18:.04;
      craft.evening.value=level;craft.phase.value=(seconds||0)*2.1;craft.breeze.value=Math.min(1.5,air?.wind??.5);
      for(const {obj,near,far} of dwellings){
        const d2=(player.x-obj.position.x)**2+(player.z+obj.position.z)**2;
        obj.geometry=d2<(obj.geometry===near?1450:1320)**2?near:far;
      }
      workday(player,environment,seconds||0);
    }
    for(const chunk of lod){
      const d2=(chunk.x-player.x)**2+(chunk.z-player.z)**2;
      chunk.level=d2<1200**2?0:1;
    }
    if(season===environment.season)return;
    season=environment.season;
    for(const level of batches)for(let i=0;i<2;i++){
      const {group,branchVertices}=level[i];
      group.geometry.setDrawRange(0,season==='winter'?branchVertices:Infinity);
    }
    leaves.color.set(season==='autumn'?'#efbc84':season==='winter'?'#b7c4b7':'#ffffff');
    crop.visible=season!=='winter';
  };
}
