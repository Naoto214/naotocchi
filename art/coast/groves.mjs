// Coastal palms keep the existing trunk anchors used by navigation and camera collision.
// Geometry is built once, grouped in bands, and reused at two viewing distances.
export function addGroves(T,scene,world,M,terr,keep,objects) {
  if (world.regionId!=='sea') return () => {};
  const harborLife=!!world.harbour?.artStudy?.harborLife;
  const compact=harborLife && new URLSearchParams(globalThis.location?.search).get('coastBudget')==='mobile';
  const tau=2*Math.PI, temp=new T.Object3D();
  let state=5328997;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const yAt=(x,z)=>terr?.surfaceY(x,z) ?? terr?.sample(x,z) ?? 0;
  const clock={value:0}, breeze={value:new T.Vector2()}, bloom={value:1};
  const leafSun={value:new T.Vector3(-.70,.105,.70).normalize()}, leafLight={value:0};
  const foliage=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  foliage.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{groveTime:clock,groveBreeze:breeze,groveBloom:bloom});
    shader.vertexShader='attribute float bladeFlex; attribute float isBlossom; uniform float groveTime; uniform float groveBloom; uniform vec2 groveBreeze;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 centre=instanceMatrix[3].xyz;
      float phase=groveTime*1.24+centre.x*.010+centre.z*.008;
      float gust=.52*sin(phase+.6*sin(phase*.23))+.26*sin(phase*2.17+position.z*3.)+.2;
      vec2 localWind=vec2(dot(normalize(instanceMatrix[0].xz),groveBreeze),dot(normalize(instanceMatrix[2].xz),groveBreeze));
      transformed.xz+=bladeFlex*gust*localWind;
      if(isBlossom>.5 && groveBloom<.5)transformed=vec3(0.);
    `);
    if(harborLife){
      Object.assign(shader.uniforms,{groveLeafSun:leafSun,groveLeafLight:leafLight});
      shader.vertexShader='attribute vec2 leafCoordinates; varying vec2 leafVeins;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nleafVeins=leafCoordinates;');
      shader.fragmentShader='varying vec2 leafVeins; uniform vec3 groveLeafSun; uniform float groveLeafLight;\n'+shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(leafVeins.x>=0.){
          float axis=abs(leafVeins.y);
          float rib=1.-smoothstep(.016,.067,axis);
          float sideVein=cos((leafVeins.x-axis*.18)*48.);
          float edge=smoothstep(.35,.97,axis);
          diffuseColor.rgb*=.91+.13*leafVeins.x+.12*edge;
          diffuseColor.rgb+=vec3(.065,.055,.006)*(rib+.15*smoothstep(.81,.99,sideVein)*(1.-edge));
        }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Thin waxy leaves transmit low-angle sunlight through the blade.
        // Pigment and the existing daylight still control the colour in shade.
        if(leafVeins.x>=0.){
          float through=max(0.,-dot(normal,mat3(viewMatrix)*groveLeafSun));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.67,.49,.12)*through*groveLeafLight;
        }`);
    }
  };
  // All geometry uses one shared material. Leaf folds, bark scars and growth tips
  // have their own vertex colors, so close up the same plant is shaded on both sides.
  function model() {
    const xyz=[],rgb=[],flex=[],blossom=[],leafUV=[];
    const color=new T.Color();
    function face(a,b,c,tint,weight=0,flower=0) {
      color.set(tint);
      for(const p of [a,b,c]) {xyz.push(...p.slice(0,3));rgb.push(color.r,color.g,color.b);flex.push(p[3]??weight);blossom.push(flower);if(harborLife)leafUV.push(p[4]??-1,p[5]??0);}
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [attr,values,width] of [['position',xyz,3],['color',rgb,3],['bladeFlex',flex,1],['isBlossom',blossom,1]]) g.setAttribute(attr,new T.Float32BufferAttribute(values,width));
      if(harborLife)g.setAttribute('leafCoordinates',new T.Float32BufferAttribute(leafUV,2));
      g.computeVertexNormals();g.computeBoundingSphere();return keep(g);
    }
    return {face,finish};
  }
  function palm(seed,far) {
    const {face,finish}=model(), bend=.087+seed*.011;
    // Shared ring coordinates make a single continuous trunk, including the flared bole.
    const count=far?7:10, stations=far?[0,.1,.45,.8,1]:[0,.045,.12,.22,.34,.46,.58,.7,.81,.90,.96,1];
    let last;
    for(let k=0;k<stations.length;k++){
      const t=stations[k], ring=[];
      for(let j=0;j<count;j++){
        const a=tau*j/count, radius=(.037-.019*t+.019*(1-t)**11)*(.97+.04*Math.cos(a*3+seed));
        ring.push([bend*t*t+Math.cos(a)*radius,t,Math.sin(a)*radius]);
      }
      if(last)for(let j=0;j<count;j++){
        const q=(j+1)%count, bark=['#7c6b52','#8d7859','#9d8969','#947f60'][(j+seed)%4];
        face(last[j],ring[j],ring[q],bark);face(last[j],ring[q],last[q],bark);
        if(!far && k>1 && k<stations.length-1){
          const line=(i)=>[ring[i][0]+.001*Math.cos(i*tau/count),ring[i][1]-.003,ring[i][2]+.001*Math.sin(i*tau/count)];
          face(line(j),ring[j],ring[q],'#6d604c');
          face(line(j),ring[q],line(q),'#6d604c');
        }
      }
      last=ring;
    }
    const fans=far?8:11, steps=far?3:8;
    for(let f=0;f<fans;f++){
      const a=f*2.39996+seed*.66, ca=Math.cos(a), sa=Math.sin(a);
      const droop=f%4===1?.25:f%3===0?.17:.105, height=.09+.045*(f%3);
      const length=.34+.06*(f%3);
      function point(t,width=0,low=0) {
        const axis=length*t, sideways=.020*t*t*Math.sin(a*2);
        return [bend+ca*axis-sa*(width+sideways),1+height*Math.sin(t*Math.PI)-droop*t*t-low,
          sa*axis+ca*(width+sideways),t*t*.012];
      }
      const light=['#739d56','#578c4e','#90ad59','#5b9353'][(f+seed)%4];
      const dark=['#477b46','#356f49','#72934c','#3f7543'][(f+seed)%4];
      for(let i=0;i<steps;i++){
        const t=i/steps, end=(i+1)/steps, w=.0045*(1-.8*t);
        face(point(t,-w),point(t,w),point(end,w*.6),'#91a166');
        face(point(t,-w),point(end,w*.6),point(end,-w*.6),'#829564');
        for(const s of [-1,1]){
          const span=(far?.066:.074)*Math.sin((t*.85+.09)*Math.PI)*(1+.08*Math.sin(f+i)),
            start=point(t,s*w), back=point(end+.016,s*w), ridge=point(t+.073,s*span*.54,.013),
            tip=point(end+.084,s*span,.045+.024*t);
          if(harborLife){
            // The old pair of triangles missed the leaf root. Fill the fold and
            // let the leaflets overlap along the spine, like a real pinnate fan.
            for(const [p,u,v] of [[start,0,0],[back,.18,1],[ridge,.52,0],[tip,1,0]]){p[4]=u;p[5]=v;}
            face(start,ridge,back,dark);face(ridge,tip,back,light);
          }else{
            face(start,ridge,tip,light);face(ridge,back,tip,dark);
          }
        }
      }
    }
    return finish();
  }
  // Broadleaf sea laurels frame the old market. Each leaf pair grows from
  // a real branch; large close-up boughs make shade above the walking lane.
  function laurel(far,marketBough=false) {
    const {face,finish}=model();
    function limb(a,b,r0,r1,sides=7) {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], len=Math.hypot(dx,dy,dz);
      const across=Math.hypot(dx,dz)||1;
      const u=[dz/across,0,-dx/across],v=[-dx*dy/(across*len),across/len,-dz*dy/(across*len)];
      const point=(p,r,k)=>p.map((c,j)=>c+r*(u[j]*Math.cos(k*tau/sides)+v[j]*Math.sin(k*tau/sides)));
      for(let k=0;k<sides;k++) {
        const l=point(a,r0,k),r=point(a,r0,k+1),h=point(b,r1,k),i=point(b,r1,k+1);
        face(l,h,r,'#79664c');face(h,i,r,'#897359');
      }
    }
    function leaves(cx,cy,cz,phase) {
      const tones=marketBough?['#608244','#aab25c','#77934a','#4b7040','#a6a64c']:['#768d46','#698949','#8b9e4b','#587744','#80943e'];
      const n=far?6:marketBough?12:15;
      // Three woody shoots carry the alternating leaves. The leaf bases and
      // tapered shoots share the same coordinates at both viewing distances.
      const shoots=Array.from({length:3},(_,i)=>{
        const yaw=phase+i*tau/3, length=.19+.025*Math.sin(phase+i);
        const end=[cx+Math.cos(yaw)*length,cy+.05+.045*Math.cos(yaw),cz+Math.sin(yaw)*length];
        limb([cx,cy,cz],end,.0047,.0015,3);
        return {yaw,end};
      });
      for(let k=0;k<n;k++){
        const shoot=shoots[k%3], rank=Math.floor(k/3), fraction=(rank+.75)/(n/3);
        const x=cx+(shoot.end[0]-cx)*fraction, y=cy+(shoot.end[1]-cy)*fraction;
        const z=cz+(shoot.end[2]-cz)*fraction;
        const d=shoot.yaw+(rank%2?1:-1)*(.77+.19*Math.sin(k+phase));
        const co=Math.cos(d),si=Math.sin(d);
        const len=(far?.109:marketBough?.091:.068)*(1+.17*Math.sin(k+phase)),w=len*(marketBough?.33:.29),flex=.003;
        const a=[x,y,z,flex], l=[x+len*co*.48-w*si,y+.009,z+len*si*.48+w*co,flex],
          h=[x+len*co*.48,y+.024,z+len*si*.48,flex],right=[x+len*co*.48+w*si,y+.006,z+len*si*.48-w*co,flex],
          tip=[x+len*co,y-.014,z+len*si,flex*2];
        if(marketBough && !far){
          // Oval bay leaves with pointed tips. Three cross-sections turn the
          // underside toward the street and carry a sunlit line down the midrib.
          const tipLift=.032*Math.sin(phase+k*.52);
          function edge(t,width,lift){
            return [x+len*co*t-si*width,y+.024*Math.sin(t*Math.PI)+t*tipLift+lift,
              z+len*si*t+co*width,flex*t,t,width/w];
          }
          const section=[0,.26,.59,.82,1].map(t=>{
            const wide=w*Math.sin(t*Math.PI)**.80;
            return [edge(t,-wide,-.22*wide),edge(t,0,wide*.18),edge(t,wide,-.4*wide)];
          });
          for(let j=1;j<section.length;j++){
            const b=section[j-1],e=section[j];
            if(j>1){face(b[0],b[1],e[0],tones[k%5]);face(b[1],b[2],e[2],tones[k%5]);}
            if(j<4){face(b[1],e[1],e[0],tones[k%5]);face(b[1],e[2],e[1],tones[k%5]);}
          }
          continue;
        }
        if(far){face(a,l,tip,tones[k%5]);face(a,tip,right,tones[(k+2)%5]);continue;}
        face(a,h,l,tones[k%5]);face(h,tip,l,tones[(k+2)%5]);
        face(a,right,h,tones[(k+1)%5]);face(h,right,tip,tones[k%5]);
      }
    }
    const base=[0,0,0],crotch=[.031,.55,-.013],fork=[-.02,.78,.014];
    limb(base,crotch,.062,.046);limb(crotch,fork,.045,.027);
    for(let b=0;b<8;b++){
      const a=2.39996*b, r=.16+.14*(b%3)/2, arm=[Math.cos(a)*r,.68+.14*Math.sin(b),Math.sin(a)*r];
      const high=[arm[0]*1.32,arm[1]+.16,arm[2]*1.32];
      limb(b%2?fork:crotch,arm,.025,.016);limb(arm,high,.017,.009);
      leaves(high[0],high[1],high[2],a);
      if(!far && b%2===0){
        const side=[arm[0]+.095*Math.cos(a+1.4),arm[1]+.095,arm[2]+.095*Math.sin(a+1.4)];
        limb(arm,side,.010,.003);leaves(side[0],side[1],side[2],a+2);
      }
    }
    const leader=[fork[0]-.018,1.02,fork[2]+.032];
    limb(fork,leader,.023,.004);leaves(...leader,1);
    if(marketBough){
      // An old sea laurel has grown outward over the lane. Every leaf cluster
      // is attached to a tapered bough; this silhouette is shared by both LODs.
      const sweep=[crotch,[-.16,.50,.038],[-.32,.55,.09],[-.46,.57,.14],[-.63,.59,.205]];
      for(let i=1;i<sweep.length;i++)
        limb(sweep[i-1],sweep[i],.036-i*.0056,.031-i*.0056);
      for(let j=1;j<sweep.length;j++){
        const joint=sweep[j];
        for(const direction of [-1,1]){
          const lateral=[joint[0]-.048,joint[1]+.035,joint[2]+.083*direction];
          const tip=[lateral[0]-.073,lateral[1]+.045,lateral[2]+.057*direction];
          limb(joint,lateral,.012,.007);limb(lateral,tip,.007,.002);
          const hanging=[tip[0]-.035,tip[1]-.078,tip[2]+.009*direction];
          limb(tip,hanging,.0035,.002,4);leaves(...hanging,j+direction);
        }
      }
    }
    return finish();
  }
  function beachLily() {
    const {face,finish}=model();
    // Arched straps turn in the wind and bleach at the tip. The central fan
    // is compact; the older outer leaves curl down towards the sand.
    for(let i=0;i<12;i++) {
      const a=i*2.39996,co=Math.cos(a),si=Math.sin(a),radius=.065*(i%3);
      const len=.33+.24*(i%3),h=.45+.32*Math.cos(i*.67),twist=.9*Math.sin(2*a);
      const tone=['#7d974e','#6e913e','#98a858','#709051'][i%4];
      function edge(t,sg){
        const wave=Math.sin(Math.PI*t),width=.065*wave*sg,curl=t*t*twist,sweep=.15*t*t*Math.sin(a*2);
        return [co*(radius+t*len)-si*(width+sweep),h*Math.sin(Math.PI*(.64+.11*(i%3))*t)+wave*.024*(1-Math.abs(sg))+width*curl,
          si*(radius+t*len)+co*(width+sweep),.025*t*t,t,sg];
      }
      for(let j=0;j<4;j++)for(const sg of [-1,1]){
        const t=j*.25,e=t+.25,col=j===3 && i%3===2?'#b1ac6b':tone;
        if(j>0)face(edge(t,0),edge(t,sg),edge(e,sg),col);
        if(j<3)face(edge(t,0),edge(e,sg),edge(e,0),col);
      }
    }
    // Sea bindweed trails around the lily bulbs. Each of its five fused
    // petals forms a real folded corolla, visible from above and the side.
    for(let k=0;k<3;k++){
      const a=k*2.4+.35,x=.72*Math.cos(a),z=.68*Math.sin(a),h=.29+k*.055;
      const stalk=[x,h-.12,z,.015];
      const point=(j,r,y)=>{const t=j*tau/10+a;return [x+r*Math.cos(t),y+.042*Math.cos(t),z+r*Math.sin(t),.02];};
      face([x*.6,0,z*.6],[x*.6+.024,0,z*.6],stalk,'#79844c');
      for(let j=0;j<10;j++){
        const inner=point(j,.045,h-.055), rim=point(j,.19+(j%2)*.029,h+.055*(j%2));
        const next=point(j+1,.19+((j+1)%2)*.029,h+.055*((j+1)%2));
        const nextInner=point(j+1,.045,h-.055);
        face(stalk,inner,nextInner,'#e7bc97',0,1);
        face(inner,rim,next,j%2?'#eeb5c7':'#d290ae',0,1);
        face(inner,next,nextInner,j%2?'#e3aac0':'#c783a8',0,1);
      }
    }
    for(let k=0;k<3;k++){
      const x=(k-1)*.29,z=.29*Math.sin(k*2), h=.76+.12*k;
      face([x-.009,0,z],[x+.009,0,z],[x+.009,h,z],'#8c9951');
      for(let i=0;i<6;i++) {
        const a=i*tau/6+k,co=Math.cos(a),si=Math.sin(a);
        const root=[x,h-.07,z,.01],
          l=[x+co*.079-si*.039,h+.021,z+si*.079+co*.039,.02],
          r=[x+co*.079+si*.039,h+.021,z+si*.079-co*.039,.02],
          tip=[x+co*.17,h-.009,z+si*.17,.03],mid=[x+co*.076,h+.028,z+si*.076,.02];
        face(root,l,mid,'#ffeacb',0,1);face(root,mid,r,'#fff7df',0,1);
        face(mid,l,tip,'#ffedd3',0,1);face(mid,tip,r,'#fff9e5',0,1);
      }
    }
    return finish();
  }
  function groundKit(variant) {
    const {face,finish}=model();
    const grass=variant===0, shrub=variant===1, flower=variant===2;
    const n=grass?11:shrub?18:11;
    for(let i=0;i<n;i++){
      const a=i*2.39996+random()*.44, ca=Math.cos(a),sa=Math.sin(a), r=Math.sqrt(random())*.73;
      const h=(grass?.54:shrub?.85:.42)*(.5+random()*.7), spread=shrub?.39:.23;
      const bx=ca*r,bz=sa*r, width=shrub?.10:.035;
      const base=[bx,0,bz,0], l=[bx+ca*spread*.4-sa*width,h*.66,bz+sa*spread*.4+ca*width,.012],
        ridge=[bx+ca*spread*.42,h*.79,bz+sa*spread*.42,.014],right=[bx+ca*spread*.4+sa*width,h*.65,bz+sa*spread*.4-ca*width,.012],
        end=[bx+ca*spread,h*(shrub?.80:1.12),bz+sa*spread,.024];
      const tint=shrub?['#487957','#5f8e62','#749b66'][i%3]:['#8eaa70','#acb574','#829d62'][i%3];
      face(base,l,ridge,tint);face(base,ridge,right,'#68894f');face(l,end,ridge,tint);face(ridge,end,right,shrub?'#5f8b55':'#a4ae66');
      if(flower && i%3===0){
        const center=[bx,.50,bz,.019],size=.095;
        for(let p=0;p<5;p++) {
          const d=p*tau/5, u=Math.cos(d),v=Math.sin(d);
          const side=[bx+u*size*.7-v*size*.48,.52,bz+v*size*.7+u*size*.48,.019];
          const point=[bx+u*size*1.3,.55,bz+v*size*1.3,.019];
          const inner=[bx+u*size*.7+v*size*.48,.52,bz+v*size*.7-u*size*.48,.019];
          face(center,side,point,'#e5c5c4',0,1);face(center,point,inner,'#f0d6d2',0,1);
        }
      }
    }
    return finish();
  }
  const trunks=[0,1,2].map(i=>palm(i,false)), silhouettes=[0,1,2].map(i=>palm(i,true));
  const plants=[0,1,2].map(groundKit), rows=new Map();
  const crown=harborLife?[laurel(false),laurel(true),laurel(false,true),laurel(true,true)]:null;
  if(harborLife)plants.push(beachLily());
  function record(type,variant,x,z,scale,yaw) {
    const band=Math.floor(z/650), column=harborLife?Math.floor(x/480):0;
    const key=[type,variant,band,column].join('/');
    if(!rows.has(key)) rows.set(key,{type,variant,samples:[],band,column});
    rows.get(key).samples.push({x,z,y:yAt(x,z),scale,yaw});
  }
  const free=(x,z,r)=> {
    if ((x-M.shoreX(world,z))*(world.terrain?.side||-1)>-48) return false;
    if(world.harbour?.facilities?.some(f=>Math.abs(x-f.x)<f.width*.5+r+24 && Math.abs(z-f.z)<f.depth*.5+r+24)) return false;
    const dock=world.harbour?.dock;
    if(dock && Math.abs(z-dock.z)<r+100 && x<dock.ramp+r+40) return false;
    return !(world.segments||[]).some(s=>{
      const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z;
      const t=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-s.a.x-t*dx,z-s.a.z-t*dz)<s.half+r;
    });
  };
  for(const ob of objects){
    if(ob.type!=='palm') continue;
    const crown=ob.parts.find(p=>p.shape==='crown');
    if(!crown)continue;
    const h=crown.y-2;
    const type=harborLife && ob.z>4420 && ob.z<6150 && Math.sin(ob.x+ob.z)>.0 ? 'laurel' : 'palm';
    const variant=type==='palm'?Math.floor(random()*3):0;
    record(type,variant,ob.x,ob.z,h,Math.atan2(crown.dz||0,crown.dx||0));
  }
  for(const [i,tree] of (world.harbour.artStudy?.shadeTrees||[]).entries()){
    record('laurel',i===0?1:0,tree.x,tree.z,tree.h,i===0?0:tree.z*.07);
  }
  // Strand → grassy ridge → thicket. Leave long openings along dune crests,
  // and grow companions in patches instead of placing plants on a regular grid.
  const lo=world.minX??-world.halfW, hi=world.maxX??world.halfW;
  for(let z=110;z<world.len-105;z+=105) {
    const bank=M.shoreX(world,z), sign=-(world.terrain.side||-1);
    for(let p=0;p<7;p++){
      const inland=60+random()**1.4*1700, cx=bank+sign*inland,cz=z+random()*82;
      if(cx<lo+42||cx>hi-42||!free(cx,cz,28)) continue;
      const habitat=.48+.28*Math.sin(cz/275+cx/329)+.23*Math.cos(cx/182-cz/460);
      if(harborLife && cz>4350 && cz<5500 && inland<430 && habitat<.82)continue;
      const kind=inland<210?0:habitat>.63?1:habitat<.34?2:0;
      const members=3+Math.floor(random()*4);
      for(let i=0;i<members;i++){
        const x=cx+(random()-.5)*118, sz=cz+(random()-.5)*82;
        if(!free(x,sz,14))continue;
        record('grass',kind,x,sz,(kind===1?39:27)*(.47+random()*.81),random()*tau);
      }
    }
  }
  if(harborLife) {
    // Maritime lilies take root on the upper wrack line, out of the surf.
    // Leave the centre of the path and both ends of the gangway clear.
    for(let z=4250;z<5610;z+=118) {
      if(Math.abs(z-world.harbour.dock.z)<120)continue;
      const inland=68+random()*180, x=M.shoreX(world,z)+inland;
      if(!free(x,z,12))continue;
      for(let n=0;n<2;n++) {
        const xx=x+random()*32,zz=z+random()*27;
        record('grass',3,xx,zz,20+random()*14,random()*tau);
      }
    }
    // Fragrant lilies and sea oats collect in pockets above the active shoreline.
    // Leave a broad unplanted aisle along the market and the wet sand.
    const stall=world.harbour.artStudy.marketStall;
    for(const [cx,cz,scale] of [[1035,5290,1.05],[1080,5345,1.18],[1007,5380,.82],[857,5418,.91],[830,5460,1.2]]){
      for(let k=0;k<6;k++){
        const a=2.39996*k,x=cx+Math.cos(a)*Math.sqrt(k)*12,z=cz+Math.sin(a)*Math.sqrt(k)*10;
        if(x<M.shoreX(world,z)+17)continue;
        if(stall){
          const dx=x-stall.x,dz=stall.z-z;
          if(Math.abs(dx*Math.cos(stall.yaw)-dz*Math.sin(stall.yaw))<177 && Math.abs(dx*Math.sin(stall.yaw)+dz*Math.cos(stall.yaw))<117)continue;
        }
        record('grass',k%3?0:3,x,z,(k%3?20+k%3*4:55)*scale,a);
      }
    }
    const apron=world.harbour.facilities.find(f=>f.use==='fish');
    if(apron)for(const border of [-190])for(const dz of [-95,65,240]){
      const x=apron.x-apron.width/2+border,z=apron.z+dz;
      if(x<M.shoreX(world,z)+35 || Math.abs(z-world.harbour.dock.z)<120)continue;
      record('grass',3,x,z,22+random()*13,random()*tau);
    }
  }
  // The dark contact at the trunk remains legible on bright sand. Sample the
  // terrain around each root so the edge follows slopes instead of floating.
  const shadeXYZ=[], shadeRGBA=[], shadeIdx=[];
  const umber=new T.Color('#504433');
  for (const row of rows.values()) {
    if(row.type!=='palm' && row.type!=='laurel')continue;
    for (const tree of row.samples) {
      const start=shadeXYZ.length/3, r=.12*tree.scale;
      for (const ring of [0,.5,1]) for(let k=0;k<10;k++) {
        const a=k*tau/10, x=tree.x+ring*r*(Math.cos(a)*1.35+.35), z=tree.z+ring*r*(Math.sin(a)*.78+.15);
        shadeXYZ.push(x,yAt(x,z)+1.4,-z);
        shadeRGBA.push(umber.r,umber.g,umber.b, ring===0?.28:ring===.5?.14:0);
      }
      for(let k=0;k<10;k++){
        const n=(k+1)%10;
        shadeIdx.push(start+k,start+10+k,start+10+n,start+10+k,start+20+k,start+20+n,start+10+k,start+20+n,start+10+n);
      }
    }
  }
  if(shadeXYZ.length) {
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(shadeXYZ,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shadeRGBA,4)); g.setIndex(shadeIdx);
    const mat=keep(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
    const roots=new T.Mesh(g,mat); roots.name='groves:rootshade';scene.add(roots);
  }
  // Consolidate every visible band into a small fixed set of draw calls.
  // Crossing a 650-unit band only copies packed instance matrices; walking
  // within one never uploads foliage transforms again.
  const batches=[];
  for(const row of rows.values()){
    row.matrices=new Float32Array(row.samples.length*16);
    row.bounds=new T.Box3();
    const corner=new T.Vector3();
    row.samples.forEach((s,i)=>{
      temp.position.set(s.x,s.y,-s.z);temp.scale.setScalar(s.scale);temp.rotation.set(0,s.yaw,0);temp.updateMatrix();
      temp.matrix.toArray(row.matrices,i*16);
      const reach=s.scale*.95+12;
      row.bounds.expandByPoint(corner.set(s.x-reach,s.y-12,-s.z-reach));
      row.bounds.expandByPoint(corner.set(s.x+reach,s.y+1.65*s.scale+12,-s.z+reach));
    });
  }
  function batch(type,variant,geometry,far){
    const bands=Array.from(rows.values()).filter(r=>r.type===type&&r.variant===variant);
    const total=bands.reduce((n,r)=>n+r.samples.length,0);
    if(!total)return;
    const instances=keep(new T.InstancedMesh(geometry,foliage,total));
    instances.name='groves:'+type+(far?':far':'');
    // Only the single market specimen adds a cached canopy shadow.
    if(harborLife && type==='laurel' && variant===1)instances.castShadow=true;
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instances.count=0;scene.add(instances);
    batches.push({instances,bands,far,type});
  }
  for(let i=0;i<3;i++){batch('palm',i,trunks[i],false);batch('palm',i,silhouettes[i],true);batch('grass',i,plants[i],false);}
  if(harborLife){
    batch('laurel',0,crown[0],false);batch('laurel',0,crown[1],true);
    batch('laurel',1,crown[2],false);batch('laurel',1,crown[3],true);
    batch('grass',3,plants[3],false);
  }
  let lastBand,lastColumn;
  const frustum=new T.Frustum(),projection=new T.Matrix4(),cameraPose=new T.Vector3(Infinity,0,0),orientation=new T.Quaternion();
  let lastAspect;
  return (air,seconds,env,player,camera)=>{
    clock.value=seconds;breeze.value.set((air?.x??1)*(air?.wind??.4),-(air?.z??0)*(air?.wind??.4));
    if(harborLife){
      if(env?.time==='evening')leafSun.value.set(-.70,.105,.70).normalize();
      else if(air?.body)leafSun.value.set(...air.body).normalize();
      leafLight.value=env?.time==='night'?0:1-Math.min(.92,air?.cover??0);
    }
    bloom.value=env?.season==='winter'||env?.season==='autumn'?0:1;
    const band=Math.floor((player?.z??4450)/650);
    const column=harborLife?Math.floor((player?.x??1050)/480):0;
    const viewCull=harborLife && camera;
    const moved=viewCull && (camera.position.distanceToSquared(cameraPose)>36*36 ||
      camera.quaternion.angleTo(orientation)>.044 || lastAspect!==camera.aspect);
    if(band===lastBand && column===lastColumn && !moved)return;
    if(viewCull){
      cameraPose.copy(camera.position);orientation.copy(camera.quaternion);lastAspect=camera.aspect;
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    lastBand=band;lastColumn=column;
    for(const b of batches){
      const m=b.instances,active=[];
      for(const row of b.bands){
        const delta=Math.abs(row.band-band);
        if(harborLife){
          const lateral=Math.abs(row.column-column);
          const closeCell=delta<=1 && lateral<=1;
          // In the mobile profile reserve full leaves for specimens inside
          // two to three actor lengths. Further palms retain their full crowns
          // in the authored silhouette LOD; trunks keep their colliders.
          const near=closeCell && (!compact || b.type==='grass' || row.bounds.distanceToPoint(cameraPose)<310);
          if(b.type==='grass' && !near)continue;
          if(b.type!=='grass' && (b.far ? near || delta>6 || lateral>5 : !near))continue;
        } else if(b.far ? delta<2||delta>7 : delta>1)continue;
        if(viewCull && !frustum.intersectsBox(row.bounds)){
          // Keep nearby off-screen shadow casters. Relax each plane test
          // for the accumulated translation/rotation between cull updates.
          const reach=65+.065*camera.position.distanceTo(row.bounds.getCenter(temp.position));
          const outside=frustum.planes.some(plane=>{
            const n=plane.normal,min=row.bounds.min,max=row.bounds.max;
            return plane.distanceToPoint(temp.position.set(n.x>0?max.x:min.x,n.y>0?max.y:min.y,n.z>0?max.z:min.z)) < -reach;
          });
          const shadow=m.castShadow && Math.abs(row.band-band)<=2 && Math.abs(row.column-column)<=2;
          if(outside && !shadow)continue;
        }
        active.push(row);
      }
      if(b.active && b.active.length===active.length && active.every((r,i)=>r===b.active[i]))continue;
      b.active=active;let n=0;
      for(const row of active){
        m.instanceMatrix.array.set(row.matrices,n*16);n+=row.samples.length;
      }
      m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
      if(n)m.computeBoundingSphere();
    }
  };
}
