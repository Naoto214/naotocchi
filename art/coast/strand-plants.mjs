// Rings follow a centreline in a transported frame. The radial derivative also
// includes the widening roots so highlights flow down the bole into the soil.
export function barkSweep(T,face,knots,{sides=10,subdivisions=1,palm=false,root=0,phase=0,fluted=false,color='#897662',rootTips,footRing}={}) {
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
      // Mature wood carries its flutings well above the root plate. As the
      // bole tapers they become shallow and twist towards the next fork.
      const ridges=fluted?(Math.sin(3*a+phase+1.8*t)+.46*Math.sin(5*a-.93*phase-2.1*t))*(.032+.062*Math.exp(-t*4.5)):0;
      const radius=r*(knurl+ridges)+flare*ribs**3;
      const p=centre.clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(side,radius*Math.sin(a));
      ring.push(p);
    }
    rounds.push(ring); frames.push(arc);
  }
  if(rootTips)rootTips.push(...rounds.at(-1));
  if(footRing)footRing.push(...rounds[0]);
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

// Low ballast is batched separately from the upright canopy: on a sloping
// beach its feet follow the sand while the mast stays plumb.
export function strandSocket(face,permanent) {
  const quad=(a,b,c,d,color)=>{face(a,b,c,color);face(a,c,d,color);};
  function collar(r,y,top,h,tint){
    for(let i=0;i<12;i++){
      const ring=(j,rise,radius)=>[radius*Math.cos(j*Math.PI/6),rise,radius*Math.sin(j*Math.PI/6)];
      const a=ring(i,y,r),b=ring(i+1,y,r),c=ring(i+1,h,top),d=ring(i,h,top);
      quad(a,d,c,b,tint);face(d,[0,h,0],c,tint);
    }
  }
  function block(cx,cz,width,length,base,top,finish,edge,turn){
    const point=(x,y,z)=>[cx+x*Math.cos(turn)-z*Math.sin(turn),y,cz+x*Math.sin(turn)+z*Math.cos(turn)];
    const rim=(w,l,y)=>[[-w,-l],[w,-l],[w,l],[-w,l]].map(([x,z])=>point(x,y,z));
    const foot=rim(width,length,base),lip=rim(width,length,top-.012),cap=rim(width-.007,length-.007,top);
    quad(cap[3],cap[2],cap[1],cap[0],finish);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;quad(foot[i],lip[i],lip[j],foot[j],edge);quad(lip[i],cap[i],cap[j],lip[j],finish);
    }
  }
  if(permanent){
    // A galvanized cross joins four removable, bevelled stone weights.
    // Rails remain visible in the slots between weights.
    block(0,0,.034,.264,-.078,.043,'#667d79','#495951',0);
    block(0,0,.034,.264,-.078,.043,'#667d79','#495951',Math.PI/2);
    for(const x of [-.131,.131])for(const z of [-.131,.131]){
      block(x,z,.100,.100,-.085,.059,'#b7aa91','#938772',0);
      // Recessed handhold with a lip on the seaward side of every slab.
      block(x,z,.032,.012,.058,.062,'#776f60','#8c806c',0);
    }
    collar(.071,.034,.050,.091,'#566d67');
    collar(.040,.082,.027,.166,'#73918d');
    collar(.035,.146,.033,.164,'#b5baab');
  }else{
    // A deep screw-in sand anchor with a broad, pegged canvas ballast apron.
    // The top of the screw, carrying straps and fabric are above the sand.
    for(const sign of [-1,1]){
      const cx=.122*sign;
      const ring=(i,r,y)=>[cx+Math.cos(i*Math.PI/4)*r*1.34,y,.01*sign+Math.sin(i*Math.PI/4)*r*.74];
      for(let i=0;i<8;i++){
        quad(ring(i,.080,-.067),ring(i,.091,.020),ring(i+1,.091,.020),ring(i+1,.080,-.067),'#97865f');
        quad(ring(i,.091,.020),ring(i,.067,.046),ring(i+1,.067,.046),ring(i+1,.091,.020),'#bfaa7c');
        face(ring(i,.067,.046),[cx,.053,.01*sign],ring(i+1,.067,.046),'#cdb784');
      }
      block(cx,0,.016,.087,.020,.052,'#6e8177','#526d64',0);
      block(.060*sign,0,.051,.012,.021,.042,'#7b8b79','#586b60',0);
    }
    collar(.064,-.055,.043,.044,'#9d957c');collar(.041,.042,.026,.14,'#698582');
    block(0,0,.081,.010,.103,.124,'#a7ada0','#777a6e',0);
  }
}

// The furniture rests independently of the parasol pole. Fabric stripes
// follow the sling all the way up the angled back of a folding deckchair.
export function strandRest(T,face,chair,bench=false) {
  const quad=(a,b,c,d,color)=>{face(a,b,c,color);face(a,c,d,color);};
  const strips=7, colors=['#c87758','#e7cdac','#e8debc','#587e7a','#e8debc','#e7cdac','#c87758'];
  if(bench){
    // A two-person backless bench with through-tenons, a low stretcher and three weathered boards.
    const timber=(x,y,z,w,h,d,color)=>{
      const pt=(u,v,t)=>[x+u*w/2,y+v*h/2,z+t*d/2];
      quad(pt(-1,1,1),pt(1,1,1),pt(1,1,-1),pt(-1,1,-1),color);
      for(const [a,b] of [[[-1,1],[1,1]],[[1,1],[1,-1]],[[1,-1],[-1,-1]],[[-1,-1],[-1,1]]])
        quad(pt(a[0],-1,a[1]),pt(b[0],-1,b[1]),pt(b[0],1,b[1]),pt(a[0],1,a[1]),color);
    };
    for(const side of [-1,1]){
      timber(side*.47,.10,0,.09,.29,.31,'#80634b');
      timber(side*.47,.23,0,.13,.069,.41,'#9e8262');
    }
    timber(0,.11,0,1.09,.056,.071,'#987652');
    for(let j=0;j<3;j++)timber(0,.273,(j-1)*.128,1.29-j*.012,.035,.121,['#ac9172','#b89a75','#b29a79'][j]);
    for(const side of [-1,1])for(const z of [-.13,.13])
      quad([side*.47-.024,.292,z-.014],[side*.47+.024,.292,z-.014],[side*.47+.024,.292,z+.014],[side*.47-.024,.292,z+.014],'#79644c');
  }else if(chair){
    const bamboo=(a,b,r,color)=>barkSweep(T,face,[[...a,r],[...b,r*.87]],{sides:6,color});
    for(const side of [-1,1]){
      const x=side*.22;
      bamboo([x,-.08,.23],[x,.59,-.24],.017,'#967458');
      bamboo([x,-.08,-.22],[x,.29,.19],.019,'#b09369');
      bamboo([x,.32,-.14],[x,.32,.13],.018,'#b4936c');
    }
    for(const [y,z] of [[.58,-.24],[.25,.18],[.23,-.08], [.035,-.18]])
      bamboo([-.22,y,z],[.22,y,z],.015,'#bb9970');
    const edge=(j,y,z)=>[(j/strips-.5)*.399,y,z];
    for(let j=0;j<strips;j++)for(const [y,z,ny,nz] of [[.58,-.24,.36,-.16],[.36,-.16,.21,-.083],[.21,-.083,.22,.066],[.22,.066,.25,.18]]){
      quad(edge(j,y,z),edge(j+1,y,z),edge(j+1,ny,nz),edge(j,ny,nz),colors[j]);
    }
  }else{
    const pos=(x,t)=>[x*1.30,.014+.015*Math.cos(t*12)*Math.abs(x)+.012*Math.sin(t*13+x*2),t*1.29];
    const knots=[-.43,-.365,-.343,-.303,-.283,-.254,.255,.279,.305,.349,.372,.429];
    for(let j=1;j<knots.length;j++)for(let k=0;k<3;k++){
      const x=-.24+.16*k;
      quad(pos(x,knots[j-1]),pos(x+.16,knots[j-1]),pos(x+.16,knots[j]),pos(x,knots[j]),['#d6b288','#ac7559','#d8c6a1','#6c9391','#e3cba3','#cdab81'][(j<=6?j:12-j)-1]);
    }
    for(const sign of [-1,1])for(let i=0;i<17;i++){
      const x=-.232+i*.028;
      face(pos(x,sign*.427),pos(x+.009,sign*.427),pos(x+.006*Math.sin(i*2.4),sign*(.447+.011*Math.sin(i))),'#ccb086');
    }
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
        // The seed pair and the culm must share a winter cohort. The
        // attachment lies on the submitted blade segment, not on an
        // unsampled point of its ideal curve.
        const lower=blade(.48,0),upper=blade(1,0);
        for(let k=0;k<4;k++){
          const t=.67+.082*k,q=(t-.48)/.52,side=k%2?1:-1;
          const p=lower.map((n,j)=>n+(upper[j]-n)*q);
          const sweep=(.050+.009*Math.cos(k+i))*side,rad=.018+.005*k;
          const grain=(u,w,up)=>[p[0]+u*(co*rad-si*sweep)+co*w,
            p[1]+up,p[2]+u*(si*rad+co*sweep)+si*w,p[3]];
          const neck=grain(0,0,0),left=grain(.51,.012,.015),right=grain(.48,-.008,.008),tip=grain(1,0,-.019);
          face(neck,left,tip,'#b8a76f',0,cohort);
          face(neck,tip,right,'#9e925f',0,cohort);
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
    // The shoot is bent, so its nodes must lie on the same polyline as the
    // leaf stalks. Alternating ages break up the repeated pairs at the tip.
    const nodes=[0,.26,.50,.74,.97];
    for(let j=1;j<nodes.length;j++){
      const lo=joint(nodes[j-1]),hi=joint(nodes[j]);
      const half=.012*(1-.73*nodes[j-1]);
      const rim=(p,w)=>[p[0]-si*w,p[1],p[2]+co*w,p[3]];
      face(rim(lo,-half),rim(lo,half),rim(hi,-half*.78),'#8a7853');
      face(rim(lo,half),rim(hi,half*.78),rim(hi,-half*.78),'#8a7853');
    }
    for(let j=1;j<nodes.length;j++)for(const side of [-1,1]){
      if(j===4 && (side===1 || i%2===1))continue;
      const p=joint(nodes[j]),yaw=a+side*(1.02+.26*Math.sin(j*2.14+i));
      const u=Math.cos(yaw),v=Math.sin(yaw),length=(.252+.033*Math.cos(i+j))*(j===4?.68:1);
      const tilt=.16+.27*Math.cos(i*2+j+side),roll=.17*Math.sin(i*1.7+j*2.31);
      const leaf=(f,width)=>{
        const w=width*length*.31;
        return [p[0]+u*f*length-v*w,p[1]+length*(f*tilt+.15*Math.sin(f*Math.PI))+
          roll*w-Math.abs(w)*.31,p[2]+v*f*length+u*w,p[3]+.008*f,f,width,.70+.29*f+.075*width];
      };
      const base=leaf(0,0),tip=leaf(1,0),bud=j===4,cohort=bud?4:2;
      const paint=bud?'#a5aa65':j===3?'#82995b':i%2?'#587b4c':'#69854e';
      // Rounded shoulders taper into the drip tip. A continuous midrib
      // and rolled edges read even when looking from beneath a small shrub.
      for(const w of [-1,1]){
        const shoulder=leaf(.29,w*.80),blade=leaf(.67,w);
        face(base,shoulder,blade,paint,0,cohort);face(base,blade,tip,paint,0,cohort);
      }
    }
  }
}

// Salt-forest litter and living understory occupy different height bands. A
// fallen frond follows the ground, its rachis twists and the dry pinnae curl.
export function strandForestFloor(face,fern) {
  if(fern){
    // A tuft has one furled central frond, upright inner blades and older
    // leathery blades bending back towards the dune. Every leaflet meets
    // the rib and has a sun-facing fold and a cooler underside.
    for(let j=0;j<5;j++){
      const a=j*2.39996+.26*Math.sin(1.72*j),c=Math.cos(a),s=Math.sin(a);
      const radius=[.47,.73,.62,.89,.67][j],height=[.65,.55,.54,.43,.62][j];
      const rows=j===0?5:7;
      function blade(t,offset=0,lift=0){
        const arc=height*Math.sin(t*(1.64+.18*j))+.01*t;
        const sweep=radius*(.67*t+.33*t*t);
        const turn=offset+.066*t*t*Math.sin(j*3.3+1.2);
        return [c*sweep-s*turn,arc+lift,s*sweep+c*turn,.007*t*t];
      }
      for(let i=0;i<rows;i++){
        const t=i/rows,n=(i+1)/rows,w=.011*(1-t)+.005;
        face(blade(t,-w),blade(t,w),blade(n,-w*.9),'#999756');
        face(blade(t,w),blade(n,w*.9),blade(n,-w*.9),'#929251');
        for(const side of [-1,1]){
          const fraction=.22+.09*side,b=t+fraction/rows;
          const fan=Math.sin(Math.PI*(.12+.86*b))**.76;
          const span=side*(j===0?.128:.236)*fan*(1+.14*Math.sin(i*1.64+j*2.7+side));
          const reach=(.11+.019*j)*(1-.45*t);
          const lowerJoint=blade(t),upperJoint=blade(n);
          const base=lowerJoint.map((v,k)=>v+fraction*(upperJoint[k]-v));
          const spine=blade(b+reach*.49,span*.50,.028);
          const upper=blade(b+reach*.49+.06*fan,span*.47,.014);
          const lower=blade(b+reach*.42-.046*fan,span*.45,.007);
          const tip=blade(b+reach,span,-.027);
          for(const [point,u,v,shade] of [[base,0,0,.74],[spine,.52,0,1.0],[upper,.5,1,.93],[lower,.5,-1,.81],[tip,1,0,1.05]]){
            point[4]=u;point[5]=v;point[6]=shade;
          }
          const tint=j===0?'#9baa62':j===3?'#637447':side===1?'#759454':'#789556';
          face(base,spine,upper,tint,0,2);face(spine,tip,upper,tint,0,2);
          face(base,lower,spine,tint,0,2);face(spine,lower,tip,tint,0,2);
        }
      }
    }
    return;
  }
  const sides=9,columns=2;
  for(let j=0;j<columns;j++){
    const a=(j*1.66)+.43,c=Math.cos(a),s=Math.sin(a);
    const radius=.76+.13*j;
    const origin=-.25,level=t=>
      .025+.078*Math.sin(t*Math.PI)+.022*Math.sin(t*11+j);
    const local=(along,left,up=0)=>{const v=along*radius+origin;
      return [c*v-s*left,level(along)+up,s*v+c*left];};
    const paint=['#b3a077','#998861','#b19a71'];
    for(let i=0;i<sides;i++){
      const u=i/sides,n=(i+1)/sides,r=.009*(1-u)+.004;
      face(local(u,-r),local(n,-r*.8),local(u,r),'#a69370');
      face(local(u,r),local(n,-r*.8),local(n,r*.8),'#a69370');
      for(const side of [-1,1]){
        const t=(i+.55)/sides,spread=side*.24*Math.sin(Math.PI*(.10+.86*t))**.70;
        const reach=.17*(1-.45*t),m=t+reach*.53;
        const base=local(t,0),fold=local(m,spread*.53,.022),tip=local(t+reach,spread,.008);
        const flank=local(m+.034,spread*.48,-.012);
        face(base,fold,tip,paint[(i+j)%3]);
        face(base,tip,flank,paint[(i+j+1)%3]);
      }
    }
  }
  for(let i=0;i<10;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a),u=.11+(i%4)*.105,len=.095+.03*(i%3);
    const b=[u*c,.024,u*s],tip=[(u+len)*c,.043,(u+len)*s];
    const mid=[(u+len*.54)*c,.056,(u+len*.54)*s];
    face(b,[mid[0]-.035*s,.024,mid[2]+.035*c],tip,'#986f51',0,5);
    face(b,tip,[mid[0]+.032*s,.025,mid[2]-.032*c],'#aa895a',0,5);
  }
}

// Beach morning-glory grows on long salt-tolerant runners above the wrack line.
// Kidney-shaped folded leaves stay close to the sand. The flared pink corollas
// open by daylight, leaving folded buds at dusk and papery seed cases in autumn.
export function beachBindweed(face, flowers, T) {
  const tau=Math.PI*2;
  function blade(x,y,z,a,size) {
    const c=Math.cos(a),s=Math.sin(a);
    const at=(u,v,lift)=>[x+size*(c*u-s*v),y+size*lift,z+size*(s*u+c*v),.001,u+.26,v,.83+.14*u];
    const base=at(0,0,0),ridge=at(.37,0,.18),tip=at(.83,0,.13);
    for(const side of [-1,1]){
      const lobe=at(-.21,.28*side,.04),edge=at(.20,.49*side,.10),lip=at(.59,.31*side,.14);
      const color=side===1?'#78925a':'#8c9e64';
      face(base,lobe,edge,color,0,9);face(base,edge,ridge,color,0,9);
      face(ridge,edge,lip,color,0,9);face(ridge,lip,tip,color,0,9);
    }
  }
  function flower(x,y,z,angle,scale) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const local=(r,theta,h)=>[x+scale*(r*Math.cos(theta)+.28*c*h),y+scale*h,
      z+scale*(r*Math.sin(theta)+.28*s*h)];
    // The fused, five-lobed corolla has a narrow tube and a thin,
    // undulating rim. Longitudinal folds widen towards the mouth.
    const count=20,levels=[[.024,.102],[.047,.170],[.103,.233],[.158,.267]];
    const rings=levels.map(([radius,height],row)=>Array.from({length:count},(_,i)=>{
      const a=angle+i*tau/count,fold=.5+.5*Math.cos(5*(a-angle));
      const open=row/(levels.length-1),curl=open*open;
      const point=local(radius*(1+.08*curl*fold),a,height+curl*(.018*fold+.011*Math.sin(a+.64)));
      point[6]=.83+.15*open+.11*fold;
      return point;
    }));
    if(T){
      const radial=new T.Vector3(),around=new T.Vector3(),start=new T.Vector3();
      for(let j=1;j<rings.length;j++)for(let i=0;i<count;i++){
        radial.fromArray(rings[Math.min(j+1,rings.length-1)][i]).sub(start.fromArray(rings[j-1][i]));
        around.fromArray(rings[j][(i+1)%count]).sub(start.fromArray(rings[j][(i+count-1)%count]));
        rings[j][i][7]=new T.Vector3().crossVectors(radial,around).normalize();
      }
    }
    const throat=local(0,0,.121),stem=local(0,0,.024);
    flowers?.push(local(0,0,.218));
    for(let i=0;i<count;i++){
      const next=(i+1)%count,fold=i%4,neck=rings[0][i];
      face(stem,neck,rings[0][next],'#8f9965',0,6);
      face(throat,neck,rings[0][next],'#eddb9b',0,6);
      for(let j=0;j<rings.length-1;j++){
        const lo=rings[j],hi=rings[j+1];
        const tone=j===0?'#f5dbca':fold===0?'#f3c8d1':fold===3?'#eeb9c7':j===1?'#d69ab6':'#e8acc1';
        face(lo[i],hi[i],hi[next],tone,0,6);
        face(lo[i],hi[next],lo[next],tone,0,6);
      }
      if(i%4!==0)continue;
      const a=angle+i*tau/count,b=a+tau/5;
      // Anthers sit well below the landing insect and above the pale throat.
      const stamen=local(.012,a,.126),tip=local(.019,a+.3,.183);
      face(stamen,local(.020,a,.127),tip,'#ffdf99',0,6);
      face(tip,local(.022,a+.3,.177),local(.026,a+.4,.181),'#d49d54',0,6);
      face(stem,local(.044,a,.165),local(.044,b,.165),'#82905a',0,7);
      face(local(.044,a,.165),local(.017,b+.8,.239),local(.044,b,.165),'#dca8ba',0,7);
      face(local(.044,a,.099),local(0,0,.156),local(.044,b,.099),'#9b7852',0,8);
    }
  }
  for(const [turn,length,phase] of [[.22,.93,.2],[2.18,.76,1.8],[4.66,.62,-.5]]){
    const point=(t,side)=>{const a=turn+.31*Math.sin(t*3.4+phase),r=t*length;
      return [r*Math.cos(a)-side*Math.sin(a),.030+.023*Math.sin(Math.PI*t),r*Math.sin(a)+side*Math.cos(a)];};
    for(let i=0;i<4;i++){
      const t=i/4,u=(i+1)/4,l=point(t,.010),r=point(t,-.010),q=point(u,-.008),p=point(u,.008);
      face(l,r,q,'#9b8766',0,9);face(l,q,p,'#9b8766',0,9);
      const j=point((i+.63)/4,0);
      blade(...j,turn+(i%2?-1:1)*1.53,.16+.048*Math.sin(i+phase));
      if(i===2 && length>.7)flower(...j,turn+phase,.85+.12*Math.cos(phase));
    }
  }
}
