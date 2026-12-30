// Inclined near-shore beds run across the sand below the fish market. Their
// surveyed waterline is used by the stone mesh and the tidal wash alike.
const beds = [
  // distance west of the market survey datum, station along beach, half-length, half-breadth, height, bearing
  [108, 5115, 62, 22, 25, .53], [153, 5083, 32, 10, 11, .62],
  [62, 5120, 26, 12, 8, .76], [149, 5148, 43, 13, 14, .47],
  [182, 5168, 25, 10, 8, .62], [281, 5220, 73, 24, 31, .30],
  [313, 5192, 38, 13, 14, .55], [253, 5240, 24, 12, 8, .72],
  [356, 5275, 47, 16, 19, .36], [391, 5256, 22, 10, 7, .92],
  [162, 4880, 38, 19, 17, .43], [136, 4897, 21, 10, 6, .78],
];

export const marketTransect=5115;
export function reefBeds(datumX=0,side=-1) {
  return beds.map(([off,along,rx,rz,height,bearing],id)=>{
    const x=datumX+side*off, z=-along;
    const c=Math.cos(bearing),s=Math.sin(bearing), outline=[];
    for(let i=0;i<16;i++){
      const a=2*Math.PI*i/16;
      const ca=Math.cos(a),sa=Math.sin(a);
      const joint=1+.084*Math.sin(a*3+id*2.1)+.080*Math.cos(a*5-id)+.054*Math.sin(a*7+id*1.7);
      const u=Math.sign(ca)*Math.pow(Math.abs(ca),.77)*joint;
      const v=Math.sign(sa)*Math.pow(Math.abs(sa),.71)*joint*(.90+.22*ca)-.13*Math.sin(Math.PI*u);
      outline.push([x-side*(u*rx*c-v*rz*s),z+u*rx*s+v*rz*c,u,v]);
    }
    return {x,z,rx,rz,height,c,s,id,outline};
  });
}

// Bounds relative to the x datum, in rendered coordinates. The lossless
// two-channel field is built from reefBeds by bake-reef-contact.mjs.
export const reefGrid=[-460,-5348,476,544];

// Repeated beds share a dip but break on independent joints. The widest ring
// is the actual 2.2-unit sea level, so the toe in the water and its foam agree.
export function addReefStone(reefs,triangle) {
  for(const r of reefs){
    const {x,z,rx,rz,height,c,s,id,outline}=r;
    const top=(u,v)=>height*(.49+.31*v-.15*u+.12*Math.sin(2.8*u+id*.8)+.07*Math.cos(v*4.6-id));
    const levels=[[-.44,.88],[0,1],[.28,.93],[.41,.86],[.72,.85],[1,.66]];
    const lime=['#455658','#66746e','#c0b6a1','#938f80','#c2b8a3'];
    const rings=levels.map(([level,radius])=>outline.map(([px,pz,u,v])=>{
      const shift=(.05*rx*u-.14*rz)*Math.max(level,0);
      return [x+(px-x)*radius-shift*s,2.2+(level<0?height*level:level*top(u,v)),z+(pz-z)*radius+shift*c];
    }));
    for(let j=1;j<rings.length;j++)for(let i=0;i<outline.length;i++){
      const k=(i+1)%outline.length;
      const tone=lime[j-1],shade=.96+.060*Math.sin(i*1.4+id)+.035*Math.cos(i*.59+j);
      triangle(rings[j-1][i],rings[j][i],rings[j][k],tone,shade);
      triangle(rings[j-1][i],rings[j][k],rings[j-1][k],tone,shade);
    }
    const crown=[x-rz*.21*s,2.2+top(0,.26)+.07*height,z+rz*.21*c];
    const rim=rings.at(-1);
    for(let i=0;i<rim.length;i++){
      triangle(rim[i],crown,rim[(i+1)%rim.length],'#baa98e',.97+.05*Math.sin(id+i*.91));
    }
  }
}
