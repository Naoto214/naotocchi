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
    // The planter hangs on the outer edge of the wooden sill. Its soil is
    // above the rail so the leaf cushions are visible from the street below.
    const span=width*.81,soil=80,boxZ=z+9;
    part.box(cx,soil-7,boxZ,span,13,14,'#92a294');
    part.box(cx,soil,boxZ,span-2,1.8,11.2,'#645441');
    part.box(cx,soil+.9,boxZ+7,span+2,2.4,2.4,'#c0b69a');
    for(const u of [-.39,.39]){
      part.rod([cx+u*span,56,z-1],[cx+u*span,68,boxZ+6],1.45,'#75634e',5);
    }
    for(const [u,n,h] of [[-.40,11,10],[-.23,13,14],[-.05,14,8],[.13,11,12],[.36,13,9]]){
      const x=cx+u*span;
      for(let j=0;j<n;j++){
        const a=j*2.4+u*7,dx=6.9*Math.cos(a),dz=4.8*Math.sin(a);
        const foot=[x+.15*dx,soil+.4,boxZ+.15*dz],tip=[x+dx,soil+4+2*Math.sin(j),boxZ+dz];
        const bladeY=soil+5.5+Math.cos(a),edge=[x+.6*dx,bladeY,boxZ+.6*dz];
        part.tri(foot,[edge[0]-.30*dz,bladeY,edge[2]+.30*dx],tip,'#91a369');
        part.tri(foot,tip,[edge[0]+.26*dz,bladeY-1,edge[2]-.26*dx],'#667f50');
      }
      for(const i of [-1,1]){
        const px=x+i*3.4,py=soil+h+(i===1?3:0),pz=boxZ+i*1.9;
        part.rod([x,soil+1,boxZ],[px,py,pz],.56,'#839959',5);
        // Small, papery five-petal florets form a cushion at the stalk tip.
        for(let flower=0;flower<8;flower++){
          const angle=flower*2.4+u,spread=flower===0?0:1.5+.6*Math.sin(flower);
          const fx=px+spread*Math.cos(angle),fy=py+(flower===0?2.7:1.3)+.5*Math.cos(angle),fz=pz+spread*Math.sin(angle);
          for(let petal=0;petal<5;petal++){
            const turn=petal*2*Math.PI/5+angle,dx=Math.cos(turn),dz=Math.sin(turn);
            const left=[fx+1.35*dx-.72*dz,fy+.7,fz+1.35*dz+.72*dx];
            const right=[fx+1.35*dx+.72*dz,fy+.7,fz+1.35*dz-.72*dx];
            const tip=[fx+1.95*dx,fy+.52,fz+1.95*dz];
            part.quad([fx,fy-.65,fz],left,tip,right,(flower+petal)%4?'#dda6b4':'#f1c9cf');
          }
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
