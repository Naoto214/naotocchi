// Continue the measured grid with cells of the same size, winding and diagonal.
// The edge vertices are copied from the survey, including the sloping foreshore.
const clamp01=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp01(x);return t*t*(3-2*t);};
// The surveyed headwater profile is shared by both near ground and distant ridges.
export function surveyRidgeHeight(base,x,z,d){
    const angular=Math.abs(Math.sin(x*.00094+z*.00058+.32));
    const timber=195+125*Math.sin(x*.00117+z*.00088)+68*Math.sin(x*.0022-z*.0017);
    const first=850*Math.exp(-(((d-1570-210*Math.sin(x*.0018+z*.0015))/630)**2))*(.38+.62*angular);
    const second=1210*Math.exp(-(((d-4030-490*Math.sin(x*.00074-z*.00093))/950)**2))*(.58+.42*Math.abs(Math.cos(x*.0013-z*.00087)));
    const rock=65*Math.cos(x*.0046+z*.0018)+36*Math.sin(x*.008-z*.003);
    const shoulder=Math.max(38,timber+first+second+rock);
    const elevation=base+(shoulder-base)*ease(d/760);
    const land=ease((x-760)/1690)*ease((z-1950)/1380);
    return base+(elevation*land-18*(1-land)-base)*ease(d/205);
}
export function openCoastField(world,M,grid){
  const {x0,z0,cell,nx,nz,sample}=grid,east=x0+cell*nx,north=z0+cell*nz;
  const outside=(x,z)=>x<x0||x>east||z<z0||z>north;
  const relief=(x,z)=>.51+.23*Math.sin(x/2600+z/4200)+.22*Math.cos(z/1750-x/3800);
  const biome=(x,z)=>{
    const coast=x-M.shoreX(world,z);
    if(coast>1200&&Math.max(x-east,z-north,0)>550&&vertex(x,z)>560)return '岬の背の山地';
    return coast<230?'潮風の砂浜':coast<760?'海浜草原':relief(x,z)>.65?'海を望む丘陵':'海沿いの牧草地';
  };
  function vertex(x,z){
    const dx=Math.max(x0-x,0,x-east),dz=Math.max(z0-z,0,z-north);
    const fromEdge=Math.hypot(dx,dz),bank=M.shoreX(world,z),shore=x-bank;
    const base=sample(x,z);
    if(!fromEdge)return base;
    let h;
    if(shore<0)h=M.coastSandBed(M.coastShoreDistance(world,x,z,bank),z);
    else{
      const dunes=12+15*(.52+.48*Math.sin(z/240+x/142))**2;
      const hills=54+320*relief(x,z)**2+28*Math.sin(z/390)*Math.cos(x/580);
      h=ease(shore/210)*(dunes+(hills-dunes)*ease((shore-285)/1150));
    }
    const open=base+(h-base)*ease(fromEdge/480);
    const ridgeDistance=Math.max(x-east,z-north,0);
    if(ridgeDistance<=0||z<z0||shore<300)return open;
    const ridgeWeight=ease((shore-300)/700)*ease((z-1800)/1000)*(1-ease((ridgeDistance-5200)/2500));
    return open+(surveyRidgeHeight(base,x,z,ridgeDistance)-open)*ridgeWeight;
  }
  function height(x,z){
    const i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);
    const ax=x0+i*cell,az=z0+j*cell,u=(x-ax)/cell,v=(z-az)/cell;
    const b=vertex(ax+cell,az),c=vertex(ax,az+cell);
    return u+v<=1?vertex(ax,az)*(1-u-v)+b*u+c*v:b*(1-v)+vertex(ax+cell,az+cell)*(u+v-1)+c*(1-u);
  }
  return {outside,height,vertex,biome,x0,z0,east,north,cell,nx,nz};
}

export function mountUplands(T,scene,field,world,M,keep,signal){
  const root=new T.Group();root.name='歩いて続く海岸と丘';scene.add(root);
  const soil=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const followShore=scene.getObjectByName('water:sea')?.userData.followShore;
  const grids=12,cell=field.cell,tile=cell*grids,reach=3*tile;
  const hash=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n);};
  let key='',ground=null;
  function clear(){
    field.coverage=null;
    if(ground){root.remove(ground);ground.geometry.dispose();ground=null;}
  }
  signal?.addEventListener('abort',clear,{once:true});
  return (player,env)=>{
    const x=player.x,z=player.z;
    followShore?.(z);
    // The western survey edge is offshore and already covered by the sea renderer.
    if(x>=field.x0&&x<field.east-reach&&z>field.z0+reach&&z<field.north-reach){
      if(key){key='';clear();}return;
    }
    const tx=Math.floor((x-field.x0)/tile),tz=Math.floor((z-field.z0)/tile);
    const next=tx+','+tz+','+env?.season;if(next===key)return;key=next;clear();
    const px=field.x0+tx*tile,pz=field.z0+tz*tile;root.position.set(px,0,-pz);
    field.coverage={left:px-3*tile,right:px+4*tile,low:pz-3*tile,high:pz+4*tile};
    const xyz=[],colors=[],indices=[],surface=new Map(),shade=new T.Color();
    const sand=new T.Color('#cebb96'), grass=new T.Color(env?.season==='winter'?'#98977b':env?.season==='autumn'?'#a3a26b':'#889a66');
    const bluff=new T.Color('#a9aaa0'),snow=new T.Color(env?.season==='winter'?'#e2e5da':'#c2c5b8'), salt=new T.Color('#728576');
    const uvs=[];
    const pos=(x,y,z,c)=>{xyz.push(x-px,y,-(z-pz));uvs.push(x/295,z/295);colors.push(c.r,c.g,c.b);return xyz.length/3-1;};
    function vertex(i,j){
      const k=i+','+j;if(surface.has(k))return surface.get(k);
      const wx=field.x0+i*cell,wz=field.z0+j*cell,h=field.vertex(wx,wz),d=wx-M.shoreX(world,wz);
      shade.copy(sand).lerp(grass,ease((d-80)/580)).lerp(bluff,ease((h-170)/480)*.85).lerp(snow,ease((h-690)/420)*.9).lerp(salt,ease(-d/130))
        .multiplyScalar(.94+.09*hash(i,j));
      const id=pos(wx,h,wz,shade);surface.set(k,id);return id;
    }
    const leaf=new T.Color(env?.season==='autumn'?'#8c844e':'#617d52'), tip=new T.Color('#abb582');
    for(let j=(tz-3)*grids;j<(tz+4)*grids;j++)for(let i=(tx-3)*grids;i<(tx+4)*grids;i++){
      if(i>=0&&i<field.nx&&j>=0&&j<field.nz)continue;
      const wx=field.x0+i*cell,wz=field.z0+j*cell;
      const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1);
      indices.push(a,b,c,b,d,c);
      const along=wx-M.shoreX(world,wz);
      const density=.50+.20*Math.sin(wx/330)+.21*Math.cos(wz/213+.6*Math.sin(wx/540));
      const seed=hash(i+91,j-84);
      if(along<100 || seed>density*.42 || env?.season==='winter'&&seed>.11)continue;
      const cx=wx+cell*(.14+.72*hash(i+1,j+53)),cz=wz+cell*(.14+.72*hash(i+99,j));
      const y=field.height(cx,cz)-2,angle=seed*46,size=12+14*hash(j,i);
      // Salt-tolerant bushes grow in low clusters in sheltered hollows.
      // A small number of folded leaves share the ground buffer and draw call.
      if(seed<.047 && density>.43 && along>260 && y<540){
        const swell=17+20*hash(j,i+803),spread=swell*(1.5+.55*hash(i,j+73));
        for(let branch=0;branch<3;branch++){
          const wind=angle+branch*2.04;
          const bx=cx+Math.cos(wind)*spread*.43,bz=cz+Math.sin(wind)*spread*.43;
          const stem=pos(cx,y+1,cz,leaf),crown=pos(bx,y+swell*.62,bz,leaf);
          const bark=pos(cx+2,y+1,cz+2,leaf);indices.push(stem,bark,crown);
          for(let k=0;k<5;k++){
            const fan=wind+1.13*k,dx=Math.cos(fan),dz=Math.sin(fan);
            const ex=bx+dx*spread*.54,ez=bz+dz*spread*.54;
            const end=pos(ex,y+swell*(.78+.22*Math.cos(k+wind)),ez,leaf);
            const wide=spread*.14,midY=y+swell*1.06;
            const l=pos((bx+ex)*.5-dz*wide,midY,(bz+ez)*.5+dx*wide,leaf);
            const h=pos((bx+ex)*.5+dz*wide,midY,(bz+ez)*.5-dx*wide,tip);
            indices.push(crown,end,l,crown,h,end);
          }
        }
      }
      for(let n=0;n<5;n++){
        const ang=angle+n*2.399,dx=Math.cos(ang),dz=Math.sin(ang);
        const start=pos(cx-dz*3,y,cz+dx*3,leaf),fold=pos(cx+dx*size*.3,y+size*.6,cz+dz*size*.3,leaf);
        const end=pos(cx+dx*size,y+size*(.6+.22*Math.sin(ang)),cz+dz*size,tip);
        const back=pos(cx+dz*3,y,cz-dx*3,leaf);indices.push(start,fold,end,end,fold,back);
      }
    }
    if(!indices.length)return;
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
    // Borrow the authored surface grain without allocating another texture.
    const surveyMaterial=scene.getObjectByName('terrain')?.material;
    if(surveyMaterial?.map && !soil.map){soil.map=surveyMaterial.map;soil.needsUpdate=true;}
    ground=new T.Mesh(geo,soil);ground.name='連なる丘の地面';ground.receiveShadow=true;root.add(ground);
  };
}
