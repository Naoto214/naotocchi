// The frontage belongs to the occupied house. These shallow fittings sit
// against the solid window bay, well to the side of its walkable doorway.
export function dressWindowBay(part,f,cx,front,width){
  const z=front+9;
  if(f.spot==='netHome'){
    // A net dries from two cleats below the sill. The loose edge hangs lower
    // on the left. Follow both diagonals across the same sagging surface.
    const point=(u,v)=>{
      const droop=Math.sin(Math.PI*u);
      return [cx+(u-.5)*width*.88,65-10*droop-v*(24+7*Math.sin(Math.PI*u+.7)),
        z+1.5+2*droop+v*1.4];
    };
    for(const u of [0,1]){
      const [x,y]=point(u,0);
      part.box(x,y,z,7.6,4,5,'#745d47');
    }
    for(let i=0;i<12;i++){
      part.rod(point(i/12,0),point((i+1)/12,0),1.05,'#b19c79',6);
      for(let j=0;j<3;j++)for(const d of [-1,1]){
        const next=i+d;
        if(next>=0&&next<=12)part.rod(point(i/12,j/3),point(next/12,(j+1)/3),.71,d<0?'#789a91':'#93ad98',4);
      }
      if(i%3===1){
        const [x,y,zz]=point(i/12,0);
        part.rod([x-2.6,y,zz],[x+2.6,y-.5,zz+.2],2.65,'#ccad75',8);
      }
    }
  }else if(f.spot==='capeHome'){
    // Sea thrift grows from a salt-bleached window box. Soil can be seen
    // below the leaf rosettes; four brackets support the box against the wall.
    const span=width*.81;
    part.box(cx,69,z+1,span,12,10,'#899787');
    part.box(cx,75,z+1,span-2,1,7.8,'#675746');
    part.box(cx,75.7,z+6,span+2,2.2,2.1,'#b2ae91');
    for(const u of [-.39,.39]){
      part.rod([cx+u*span,57,z-1],[cx+u*span,65,z+6],1.25,'#645f4d',5);
    }
    for(const [u,n,h] of [[-.40,7,8],[-.23,8,10],[-.05,9,6],[.13,6,10],[.36,8,9]]){
      const x=cx+u*span;
      for(let j=0;j<n;j++){
        const a=j*2.4+u*7,dx=3.9*Math.cos(a),dz=2.8*Math.sin(a);
        part.tri([x-.65,75.6,z+1],[x+.8,75.6,z+1],[x+dx,80.1+1.5*Math.sin(j),z+1+dz],j%3?'#73815c':'#8b9868');
      }
      for(const i of [-1,1]){
        const stalk=[x+i*2.2,76+h+(i===1?2:0),z+1.7];
        part.rod([x,76,z+1],stalk,.35,'#819064',4);
        const [px,py,pz]=stalk;
        for(let j=0;j<5;j++){
          const a=1.2566*j,xx=1.55*Math.cos(a),zz=1.55*Math.sin(a);
          part.tri([px,py-1,pz],[px+xx-zz*.5,py+1,pz+zz+xx*.5],[px+xx+zz*.5,py+1,pz+zz-xx*.5],
            j%2?'#bd8790':'#d0a1a1');
        }
      }
    }
  }else if(f.spot==='portHome'){
    // Prismatic bay lights catch the seaward sky above a deep lower rail.
    // The existing timber mullions still divide each of the small lights.
    const left=cx-width*.46,w=width*.92/4;
    for(let j=0;j<4;j++){
      const a=left+j*w+1.6,b=a+w-3.2,mid=(a+b)/2;
      const top=[mid,137,z+2.6],bottom=[mid,84,z+2.6],center=[mid,108,z+5.5];
      for(const [x,tone] of [[a,'#708f8b'],[b,'#537c7e']]){
        part.quad([x,85,z+.5],[x,136,z+.5],top,center,tone);
        part.tri([x,85,z+.5],center,bottom,'#547573');
      }
    }
    part.box(cx,77,z+2,width+1,4,11,'#b49e7a');
    for(const u of [-.39,.39])part.box(cx+width*u,71,z,4,9,6,'#645f4e');
  }
}
