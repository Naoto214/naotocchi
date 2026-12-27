// Continue the measured grid with cells of the same size, winding and diagonal.
// The edge vertices are copied from the survey, including the sloping foreshore.
const clamp01=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp01(x);return t*t*(3-2*t);};
export function openCoastField(world,M,grid){
  const {x0,z0,cell,nx,nz,sample}=grid,east=x0+cell*nx,north=z0+cell*nz;
  const outside=(x,z)=>x<x0||x>east||z<z0||z>north;
  const relief=(x,z)=>.51+.23*Math.sin(x/2600+z/4200)+.22*Math.cos(z/1750-x/3800);
  const biome=(x,z)=>{
    const coast=x-M.shoreX(world,z);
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
    return base+(h-base)*ease(fromEdge/480);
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
  const water=keep(new T.MeshPhongMaterial({color:0x499995,specular:0xbacbc7,shininess:32,
    transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide}));
  const grids=12,cell=field.cell,tile=cell*grids,reach=3*tile;
  const hash=(i,j)=>{const n=Math.sin(i*127.1+j*311.7)*43758.5453;return n-Math.floor(n);};
  let key='',ground=null,sea=null;
  function clear(){
    for(const m of [ground,sea])if(m){root.remove(m);m.geometry.dispose();}
    ground=null;sea=null;
  }
  signal?.addEventListener('abort',clear,{once:true});
  return (player,env)=>{
    const x=player.x,z=player.z;
    // The western survey edge is offshore and already covered by the sea renderer.
    if(x>=field.x0&&x<field.east-reach&&z>field.z0+reach&&z<field.north-reach){
      if(key){key='';clear();}return;
    }
    const tx=Math.floor((x-field.x0)/tile),tz=Math.floor((z-field.z0)/tile);
    const next=tx+','+tz+','+env?.season;if(next===key)return;key=next;clear();
    const px=field.x0+tx*tile,pz=field.z0+tz*tile;root.position.set(px,0,-pz);
    const xyz=[],colors=[],indices=[],wet=[],surface=new Map(),shade=new T.Color();
    const sand=new T.Color('#cebb96'), grass=new T.Color(env?.season==='winter'?'#98977b':env?.season==='autumn'?'#a3a26b':'#889a66');
    const bluff=new T.Color('#98947b'), salt=new T.Color('#728576');
    const pos=(x,y,z,c)=>{xyz.push(x-px,y,-(z-pz));colors.push(c.r,c.g,c.b);return xyz.length/3-1;};
    function vertex(i,j){
      const k=i+','+j;if(surface.has(k))return surface.get(k);
      const wx=field.x0+i*cell,wz=field.z0+j*cell,h=field.vertex(wx,wz),d=wx-M.shoreX(world,wz);
      shade.copy(sand).lerp(grass,ease((d-80)/580)).lerp(bluff,ease((h-180)/160)*.65).lerp(salt,ease(-d/130))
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
      if(along<cell*2)wet.push(wx-px,2.2,pz-wz,wx+cell-px,2.2,pz-wz,wx-px,2.2,pz-wz-cell,
        wx+cell-px,2.2,pz-wz,wx+cell-px,2.2,pz-wz-cell,wx-px,2.2,pz-wz-cell);
      const density=.50+.20*Math.sin(wx/330)+.21*Math.cos(wz/213+.6*Math.sin(wx/540));
      const seed=hash(i+91,j-84);
      if(along<100 || seed>density*.42 || env?.season==='winter'&&seed>.11)continue;
      const cx=wx+cell*(.14+.72*hash(i+1,j+53)),cz=wz+cell*(.14+.72*hash(i+99,j));
      const y=field.height(cx,cz)-2,angle=seed*46,size=11+22*seed;
      for(let n=0;n<5;n++){
        const ang=angle+n*2.399,dx=Math.cos(ang),dz=Math.sin(ang);
        const start=pos(cx-dz*3,y,cz+dx*3,leaf),fold=pos(cx+dx*size*.3,y+size*.6,cz+dz*size*.3,leaf);
        const end=pos(cx+dx*size,y+size*(.6+.22*Math.sin(ang)),cz+dz*size,tip);
        const back=pos(cx+dz*3,y,cz-dx*3,leaf);indices.push(start,fold,end,end,fold,back);
      }
    }
    if(!indices.length)return;
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
    ground=new T.Mesh(geo,soil);ground.receiveShadow=true;root.add(ground);
    if(wet.length){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(wet,3));g.computeVertexNormals();
      sea=new T.Mesh(g,water);root.add(sea);
    }
  };
}
