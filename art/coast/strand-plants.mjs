// Rings follow a centreline in a transported frame. The radial derivative also
// includes the widening roots so highlights flow down the bole into the soil.
export function barkSweep(T,face,knots,{sides=10,subdivisions=1,palm=false,root=0,phase=0,color='#897662'}={}) {
  const curve=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const segments=knots.length-1,steps=segments*subdivisions,rounds=[],frames=[];
  let axis=new T.Vector3(1,0,0),arc=0,prev;
  for(let i=0;i<=steps;i++){
    const t=i/steps,centre=curve.getPoint(t),up=curve.getTangent(t).normalize();
    if(prev)arc+=prev.distanceTo(centre);
    prev=centre;
    axis.addScaledVector(up,-axis.dot(up));
    if(axis.lengthSq()<.01)axis.set(0,0,1).addScaledVector(up,-up.z);
    axis.normalize();
    const side=new T.Vector3().crossVectors(axis,up).normalize(),ring=[];
    const sector=Math.min(segments-1,Math.floor(i/subdivisions)),fraction=i/subdivisions-sector;
    const r=knots[sector][3]*(1-fraction)+knots[sector+1][3]*fraction;
    const flare=root*Math.exp(-Math.max(0,centre.y)*19);
    for(let j=0;j<sides;j++){
      const a=j*2*Math.PI/sides;
      const ribs=.5+.5*Math.cos(5*a+phase+.4*Math.sin(2*a-phase));
      const knurl=1+.028*Math.sin(3*a+phase+.8*t)+.018*Math.sin(5*a-1.4*t);
      const radius=r*knurl+flare*ribs**3;
      const p=centre.clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(side,radius*Math.sin(a));
      ring.push(p);
    }
    rounds.push(ring); frames.push(arc);
  }
  const wrap=palm?3:Math.max(1,Math.round(knots[0][3]*32));
  const rings=rounds.map((ring,i)=>Array.from({length:sides+1},(_,j)=>{
    const k=j%sides,p=ring[k];
    const rise=rounds[Math.min(steps,i+1)][k].clone().sub(rounds[Math.max(0,i-1)][k]);
    const edge=ring[(k+1)%sides].clone().sub(ring[(k+sides-1)%sides]);
    const normal=rise.cross(edge).normalize();
    return [p.x,p.y,p.z,0,(palm?-16:-2)-j/sides*wrap,frames[i]*(palm?2.6:3.7),
      .83+.14*Math.min(1,Math.max(0,p.y)*5)+.026*Math.cos(k*2*Math.PI/sides+phase),normal];
  }));
  for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
    const l=rings[i-1],h=rings[i];face(l[j],h[j],h[j+1],color);face(l[j],h[j+1],l[j+1],color);
  }
}

// A bathing beach parasol is scaled against the standing dog. Each sewn panel
// spans two ribs: the loose outer hem dips BETWEEN the ribs rather than
// describing a solid hemisphere. The inside is visible from the walking camera.
export function strandParasol(T,face,coral) {
  const panels=10,radius=.66,peak=1.13,eave=.94;
  const accent=coral?'#b95745':'#3c8188',cream='#eadaba',binding=coral?'#983f33':'#33646c';
  const top=[0,peak,0],pole=(x,y,z,r)=>[x,y,z,r];
  barkSweep(T,face,[pole(0,-.05,0,.015),pole(0,.7,0,.012),pole(0,peak+.018,0,.012)],{sides:8,color:'#aa865a'});
  const point=(i,f,r)=>{
    const a=(i+f)*2*Math.PI/panels,bulge=Math.sin(f*Math.PI);
    const horiz=radius*r*(1-.036*bulge*r);
    return [Math.cos(a)*horiz,peak-(peak-eave)*r**1.18+bulge*.017*r,Math.sin(a)*horiz];
  };
  for(let i=0;i<panels;i++){
    const color=i%2===0?accent:cream;
    for(let k=0;k<2;k++){
      const left=k/2,right=(k+1)/2, a=point(i,left,.5),b=point(i,right,.5),c=point(i,left,1),d=point(i,right,1);
      face(top,b,a,color);face(a,b,c,color);face(b,d,c,color);
      const hem=(p,f)=>[p[0]*.995,p[1]-.034-.033*Math.sin(Math.PI*f),p[2]*.995];
      const e=hem(c,left),f=hem(d,right);
      face(c,d,f,color);face(c,f,e,color);
      face(e,f,[f[0],f[1]-.009,f[2]],binding);face(e,[f[0],f[1]-.009,f[2]],[e[0],e[1]-.009,e[2]],binding);
    }
    const a=point(i,0,1),b=point(i,0,.51),toKnot=(p,r)=>[p[0],p[1]-.006,p[2],r];
    barkSweep(T,face,[toKnot(top,.006),toKnot(b,.0055),toKnot(a,.003)],{sides:4,color:'#917557'});
    barkSweep(T,face,[[0,.77,0,.006],toKnot(b,.004)],{sides:3,color:'#8a755c'});
  }
}

// Sea oats bind the windward sand. The leeward strand instead carries woody
// salt shrubs with fleshy, opposite leaves and pale young growth.
export function strandGroundcover(face,shrub) {
  if(!shrub){
    for(let i=0;i<12;i++){
      const a=i*2.39996,co=Math.cos(a),si=Math.sin(a),young=i%3===0;
      const h=young?.88:.46+.19*Math.cos(i*2),reach=young?.20:.46+.13*Math.sin(i);
      const basal=.09+.13*(i%3),color=young?'#a1aa68':['#a8aa6e','#9ca368','#b5af76'][i%3];
      const blade=(t,side)=>{
        const width=.027*(1-t)*side,rad=basal+t*reach;
        return [co*rad-width*si,(-.05+.98*t-.38*t*t)*h+.012*(1-Math.abs(side)),
          si*rad+width*co,.019*t*t,t,side,.57+.43*t];
      };
      const cohort=young?4:2;
      for(const [s,e] of [[0,.48],[.48,1]]){
        face(blade(s,-1),blade(s,1),blade(e,1),color,0,cohort);
        if(e<1)face(blade(s,-1),blade(e,1),blade(e,-1),color,0,cohort);
      }
      if(young){
        // Grains occur as a short pendent panicle, distinct from a flower disc.
        for(let k=0;k<4;k++){
          const t=.67+.085*k,p=blade(t,0),dx=.065*(k%2?1:-1),tip=[p[0]+dx*si,p[1]+.034,p[2]+dx*co,.019];
          face([p[0],p[1]-.02,p[2],.017],tip,[tip[0]+.016,tip[1]-.05,tip[2]+.012,.019],'#ad9a67',0,2);
        }
      }
    }
    return;
  }
  for(let i=0;i<5;i++){
    const a=2.39996*i,co=Math.cos(a),si=Math.sin(a),length=.38+.12*Math.sin(i+.7);
    const h=.50+.21*Math.cos(i+.3),base=.09+.04*(i%2);
    const joint=t=>[co*(base+t*length),-.045+t*h+.09*Math.sin(Math.PI*t),
      si*(base+t*length)+.036*Math.sin(t*Math.PI+i),.006*t];
    const lower=joint(0),upper=joint(1);
    face([lower[0]-.02,lower[1],lower[2]-.012],upper,[lower[0]+.02,lower[1],lower[2]+.012],'#89794c');
    for(let rank=0;rank<4;rank++)for(const side of [-1,1]){
      const t=.26+rank*.23,p=joint(t),yaw=a+side*(1.03+.18*Math.sin(rank+i));
      const u=Math.cos(yaw),v=Math.sin(yaw),len=.24+.047*Math.cos(i+rank);
      const angle=.2+.24*Math.cos(i*2+rank+side);
      const leaf=(f,w)=>{
        const s=w*len*.32;
        return [p[0]+u*f*len-v*s,p[1]+len*(f*angle+.13*Math.sin(f*Math.PI))-.06*Math.abs(w),
          p[2]+v*f*len+u*s,.008*f,f,w,.65+.33*f+.07*w];
      };
      const b=leaf(0,0),l=leaf(.55,-1),r=leaf(.57,1),tip=leaf(1,0);
      const cohort=rank===3?4:2,paint=rank===3?'#97a554':rank===2?'#7d9855':i%2?'#5b8052':'#648652';
      // The two broad planes overlap and catch light differently as the
      // player circles a plant. The silhouette remains closed in winter.
      face(b,l,tip,paint,0,cohort);face(b,tip,r,paint,0,cohort);
    }
  }
}
