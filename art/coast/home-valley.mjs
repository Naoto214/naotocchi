import {settlementJoinery,CEDAR,STONE,SLATE,LIME,CLAY,WEAVE,PLAIN} from './farmstead.mjs';

const light='#ffe6b0',cedar='#9b7052',dark='#5e493e',paper='#f2e2bd';
function eaves(T,b,far){
  const kit=settlementJoinery(T),{face,block,beam}=kit, w=b.w,d=b.d;
  const open=b.kind==='engawa',store=b.kind==='shed',h=store?146:open?205:178;
  const colour=store?'#b78358':open?'#e9cf9f':'#ddd3bd',roof=store?'#a87551':open?'#69716b':'#697983';
  const half=w/2,deep=d/2,edge=deep+30,rise=store?59:94;
  // Tiled splayed eaves, a short ridge and hips folded back into the gables.
  const P=(x,y,z)=>[x,y,z],ridgeW=half-(store?24:63);
  const l=P(-half-23,h,edge),r=P(half+23,h,edge),lb=P(-half-23,h,-edge),rb=P(half+23,h,-edge);
  const a=P(-ridgeW,h+rise,0),c=P(ridgeW,h+rise,0);
  face([l,r,c,a],SLATE,roof);face([rb,lb,a,c],SLATE,roof);face([lb,l,a],SLATE,roof);face([r,rb,c],SLATE,roof);
  for(const z of [-edge,edge])block(0,h-6,z,w+49,6,8,CEDAR,dark);
  block(0,h+rise-2,0,ridgeW*2+17,10,12,SLATE,'#65716d');
  block(0,-14,0,w+16,24,d+16,STONE,'#978f7c');
  block(0,10,-deep+3,w,h-11,9,open?LIME:CEDAR,colour);
  for(const sign of [-1,1]){
    block(sign*(half-4),10,0,9,h-10,d,LIME,colour);
    block(sign*(half-4),12,0,12,35,d,CEDAR,cedar);
  }
  if(!open)block(0,10,deep-1,w,h-10,10,store?CEDAR:LIME,colour);
  else{
    block(w*.30,10,d*.12,w*.37,h-19,8,LIME,colour);
    block(0,4,deep+8,w+15,6,34,CEDAR,'#aa8966');
  }
  for(const x of [-half+2,half-2])for(const z of [-deep,deep])block(x,6,z,10,h-6,11,CEDAR,dark);
  if(far)return kit.finish();
  for(let x=-half+12;x<half;x+=26){
    for(const z of [-edge,edge])block(x,h-9,z-Math.sign(z)*7,4,6,22,CEDAR,'#795d49');
  }
  for(let x=-ridgeW+8;x<ridgeW;x+=17){
    for(const side of [-1,1]){
      beam([x,h+rise+1,0],[x,h+31,side*edge*.72],2.15,'#79817b',4);
      beam([x,h+31,side*edge*.72],[x,h,side*edge],2.1,'#768079',4);
    }
  }
  for(const side of [-1,1]){
    const x=side*(half+2);
    for(const z of [-deep*.58,deep*.42]){
      block(x,h*.39,z,7,h*.36,d*.30,CEDAR,dark);
      block(x+side*4,h*.43,z,3,h*.28,d*.25,WEAVE,paper,135);
      for(let j=-1;j<=1;j++)block(x+side*6,h*.425,z+j*d*.063,2,h*.29,2,CEDAR,'#8d7457');
    }
  }
  if(open){
    block(0,12,0,w-12,4,d-7,WEAVE,'#c1bb87');
    for(let i=-1;i<=1;i++)block(i*w*.28,16,0,3,1,d-7,CEDAR,'#888868');
    block(0,h-27,deep,w-4,18,9,CEDAR,dark);
    for(const x of [-half+24,half-33]){
      block(x,17,deep-4,43,h-49,7,WEAVE,paper,145);
      for(let j=0;j<5;j++)block(x,33+j*27,deep+1,43,2,2,CEDAR,cedar);
      block(x,17,deep+1,2,h-49,2,CEDAR,cedar);
    }
    const tx=-w*.29,tz=-d*.23;
    for(const x of [tx-31,tx+31])for(const z of [tz-16,tz+16])block(x,14,z,5,22,5,CEDAR,dark);
    block(tx,36,tz,72,5,42,CEDAR,'#a97449');
    face([[tx-18,41.4,tz-13],[tx+4,41.4,tz-13],[tx+4,41.4,tz+4],[tx-18,41.4,tz+4]],PLAIN,'#f9e5b9');
    beam([tx+16,41,tz+3],[tx+16,49,tz+3],4,'#678e81',9);
    // Lamp suspended from the porch, laundry hung behind the back windows.
    beam([-half+52,h-16,deep+8],[-half+52,h-52,deep+8],1.7,dark);
    block(-half+52,h-78,deep+8,19,27,15,WEAVE,light,238);
    block(-half+52,h-80,deep+8,21,3,17,CEDAR,dark);
    for(let j=0;j<3;j++)block(-half+52,h-77+8*j,deep+8,20,2,16,CEDAR,'#896c4a');
  }else{
    block(-w*.16,10,deep+5,78,h*.72,6,CEDAR,cedar);
    block(w*.23,h*.41,deep+5,w*.28,h*.31,6,WEAVE,paper,100);
  }
  for(let i=0;i<4;i++)beam([half-16-i*12,12,-deep-12],[half-16-i*12,44+i*5,-deep-7],3,'#805f45');
  const rainX=half+24;
  for(let y=23;y<h;y+=8)beam([rainX,y,edge],[rainX+2,y+6,edge],1.2,'#8c806d',4);
  return kit.finish();
}

function backyard(T,v,ground,keep,scene,material){
  const meshes=[];
  function patch(id,at,draw){
    const kit=settlementJoinery(T);draw(kit,false);
    const m=new T.Mesh(keep(kit.finish()),material);m.position.set(at.x,ground.surfaceY(at.x,at.z),-at.z);
    m.name='valley:'+id;m.receiveShadow=true;scene.add(m);meshes.push(m);
    if(id==='waterside-elm'){
      const reduced=settlementJoinery(T);draw(reduced,true);
      m.userData.lods=[m.geometry,keep(reduced.finish())];
    }
    return m;
  }
  const tree=v.tree;
  patch('waterside-elm',tree,({beam,face},far)=>{
    const bark='#75654c';
    for(let j=0;j<8;j++){const a=j*.785;beam([Math.cos(a)*47,0,Math.sin(a)*44],[Math.cos(a)*9,82,Math.sin(a)*11],8,bark,6,4);}
    beam([0,2,0],[12,150,8],27,bark,11,20);beam([12,146,8],[-9,284,19],20,bark,9,12);
    for(let j=0;j<15;j++){
      const a=j*2.4,r=48+(j%5)*13,x=Math.cos(a)*r,z=Math.sin(a)*r,y=208+j*5;
      beam([5,132+j*5,9],[x*.6,y-41,z*.55],9,bark,6,6);beam([x*.6,y-41,z*.55],[x,y+14,z],6,bark,5,2);
      for(let k=0;k<3;k++){
        if(far && k===1)continue;
        const cx=x+27*Math.cos(a+k*2),cz=z+24*Math.sin(k*2+a),cy=y+17*k,rad=36+10*Math.cos(k+j);
        // An opaque irregular middle crown grounds the silhouette. Smaller
        // folded terminal sprays break the edges in every viewing direction.
        const tint=['#74935d','#879d61','#78985c','#809b5e'][(j+k)%4];
        const point=(theta,radius,yy)=>[cx+Math.cos(theta)*radius,yy,cz+Math.sin(theta)*radius*.91];
        for(let l=0;l<9;l++){
          const rim=idx=>{
            const n=idx%9,t=a+n*Math.PI*2/9;
            return point(t,rad*(.76+.14*Math.sin(n*5+j+k)),cy+3*Math.cos(2*t+k));
          };
          const inner=idx=>{
            const n=idx%9,t=a+n*Math.PI*2/9;
            return point(t,rad*(.43+.09*Math.cos(j+n)),cy+rad*(.39+.05*Math.sin(3*t)));
          };
          const aa=rim(l),bb=rim(l+1),cc=inner(l+1),dd=inner(l);
          face([aa,bb,cc,dd],PLAIN,tint);
          face([cc,dd,[cx+3,cy+rad*.52,cz-3]],PLAIN,tint);
          face([bb,aa,[cx,cy-rad*.35,cz]],PLAIN,'#58784e');
          if(far)continue;
          const t=a+l*.698+Math.sin(j*2+k)*.21,stem=point(t,rad*.45,cy+3);
          for(let leaf=0;leaf<5;leaf++){
            const az=t+(leaf-2)*.30,dx=Math.cos(az),dz=Math.sin(az);
            const length=rad*(.46+.22*Math.cos(l*3+leaf)),w=4+rad*.06;
            const sx=stem[0]+dx*(rad*.31),sz=stem[2]+dz*(rad*.31),sy=stem[1]+Math.sin(l+leaf*3)*5;
            const mid=[sx+dx*length*.5,sy+4,sz+dz*length*.5],tip=[sx+dx*length,sy-4-Math.abs(Math.sin(l))*4,sz+dz*length];
            face([[sx,sy,sz],[mid[0]-dz*w,sy,mid[2]+dx*w],tip,mid],PLAIN,['#80974e','#91a55b','#759455'][leaf%3]);
            face([[sx,sy,sz],mid,tip,[mid[0]+dz*w,sy,mid[2]-dx*w]],PLAIN,['#607c48','#698747','#617e43'][l%3]);
          }
        }
      }
    }
  });
  const garden=v.point('garden');
  patch('perennial-beds',garden,({block,beam,face})=>{
    // Timber edges, a well-used watering pail and a low pea trellis.
    for(const x of [-91,91])block(x,1,89,5,10,94,CEDAR,'#ba9975');
    for(const z of [43,133])block(0,1,z,187,10,5,CEDAR,'#ba9975');
    for(const x of [-77,-27,26,75])beam([x,3,129],[x+3,44,126],2.2,'#c4af81');
    for(const y of [19,32])beam([-79,y,128],[81,y,128],.9,'#c9ba92');
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      const rim=(angle,y,r)=>[111+r*Math.cos(angle),y,53+r*Math.sin(angle)];
      face([rim(a,5,9),rim(b,5,9),rim(b,23,12),rim(a,23,12)],PLAIN,'#9fa9a0');
      beam(rim(a,23,12),rim(b,23,12),1.3,'#c4c7b7');
    }
    for(let row=0;row<4;row++){
      const z=55+row*22;block(0,0,z,174,5,17,STONE,'#766449');
      for(let j=0;j<10;j++){
        const x=-78+j*17+4*Math.sin(j*5+row),h=13+4*Math.sin(row+j);
        beam([x,4,z],[x+2,h+2,z],1.4,'#648251',4);
        for(let k=0;k<4;k++){
          const a=k*Math.PI/2+.3*j,dx=Math.cos(a),dz=Math.sin(a);
          face([[x+2,h,z],[x+2+5*dx-2*dz,h+3,z+5*dz+2*dx],[x+2+7*dx,h+5,z+7*dz],[x+2+5*dx+2*dz,h+3,z+5*dz-2*dx]],PLAIN,['#d29781','#d6bd75','#b6a6c9','#e4c4a8'][row]);
        }
      }
    }
  });
  return meshes;
}

function millrace(T,scene,v,terrain,keep,mat){
  const positions=[],colors=[],indices=[],c=new T.Color();
  const vertex=(x,y,z,col)=>{positions.push(x,y,-z);c.set(col);colors.push(c.r,c.g,c.b);return positions.length/3-1;};
  for(let i=1;i<v.channel.length;i++){
    const a=v.channel[i-1],b=v.channel[i],before=v.channel[Math.max(0,i-2)],next=v.channel[Math.min(v.channel.length-1,i+1)];
    const ring=(p,prev,nxt)=>{const dx=nxt[0]-prev[0],dz=nxt[1]-prev[1],len=Math.hypot(dx,dz);
      return [-1,0,1].map((k)=>vertex(p[0]-dz/len*p[2]*k,p[3],p[1]+dx/len*p[2]*k,k?'#99baaa':'#548e8c'));};
    const aa=ring(a,before,b),bb=ring(b,a,next);
    for(let j=0;j<2;j++)indices.push(aa[j],aa[j+1],bb[j],bb[j],aa[j+1],bb[j+1]);
  }
  const pool=v.pool,center=vertex(pool.x,10.1,pool.z,'#477f7e');
  for(let i=0;i<=36;i++){const a=i*2*Math.PI/36,edge=1+.035*Math.sin(a*5);vertex(pool.x+108*edge*Math.cos(a),10.1,pool.z+83*edge*Math.sin(a),'#8baf9c');if(i)indices.push(center,center+i,center+i+1);}
  const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const time={value:0},rain={value:0};
  const water=keep(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:'#90beb8',shininess:66}));
  water.onBeforeCompile=s=>{
    s.uniforms.millTime=time;s.uniforms.millRain=rain;s.vertexShader='varying vec2 millUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmillUV=position.xz;');
    s.fragmentShader='varying vec2 millUV;uniform float millTime,millRain;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat swirl=sin(millUV.x*.054+millUV.y*.07+millTime*1.7+.7*sin(millUV.y*.12));diffuseColor.rgb*=.95+.07*swirl+.05*millRain*cos(length(fract(millUV*.013)-.5)*32.-millTime*7.);');
  };
  const river=new T.Mesh(g,water);river.name='valley:spring-to-lake';river.receiveShadow=true;scene.add(river);
  const a=v.channel[1],kit=settlementJoinery(T);
  for(const side of [-1,1])for(let i=0;i<18;i++){
    const t=i*Math.PI/9,n=t+Math.PI/9,rad=36,z=side*9;
    kit.beam([rad*Math.cos(t),rad*Math.sin(t),z],[rad*Math.cos(n),rad*Math.sin(n),z],3, '#966d46',6);
    if(i%3===0)kit.beam([0,0,z],[34*Math.cos(t),34*Math.sin(t),z],3.6,'#916b47',5);
    if(side===1)kit.face([[36*Math.cos(t),36*Math.sin(t),-12],[36*Math.cos(t),36*Math.sin(t),12],
      [43*Math.cos(t+.07),43*Math.sin(t+.07),12],[43*Math.cos(t+.07),43*Math.sin(t+.07),-12]],CEDAR,'#aa8255');
  }
  const wheel=new T.Mesh(keep(kit.finish()),mat);wheel.name='valley:waterwheel';wheel.position.set(a[0],a[3]+30,-a[1]);scene.add(wheel);
  const supports=settlementJoinery(T);
  for(const d of [-1,1]){
    supports.beam([-26,-29,d*17],[0,1,d*17],3.4,dark);supports.beam([22,-29,d*17],[0,1,d*17],3.4,dark);
  }
  supports.beam([0,0,-24],[0,0,24],4,dark);
  const frame=new T.Mesh(keep(supports.finish()),mat);frame.position.copy(wheel.position);scene.add(frame);
  const bank=v.frogs,plants=settlementJoinery(T);
  // Flowering marginal plants remain when the frogs have gone to shelter.
  for(let i=0;i<20;i++){
    const x=12*Math.sin(i*4.31)+i*.69,z=8*Math.cos(i*2.24),h=8+7*Math.cos(i*2.1);
    const stem=[x,0,z],tip=[x+5*Math.cos(i),h,z+5*Math.sin(i)];
    plants.face([stem,[x-2,h*.64,z+3],tip,[x+1,h*.45,z+1]],PLAIN,'#7c9e59');
    plants.face([stem,[x+1,h*.45,z+1],tip,[x+3,h*.58,z-1]],PLAIN,'#668551');
    if(i%4===0)plants.beam([x,3,z],[x+1,h+1,z],1.25,'#ebe6ab',6,.4);
  }
  const bankCover=new T.Mesh(keep(plants.finish()),mat);bankCover.position.set(bank.x,10.2,-bank.z);scene.add(bankCover);
  const frog=settlementJoinery(T);
  function body(x,y,z,w,h,d,c){
    const ring=(i,v,r)=>[x+Math.cos(i*Math.PI/4)*w*r,y+h*v,z+Math.sin(i*Math.PI/4)*d*r];
    for(let i=0;i<8;i++){
      frog.face([ring(i,0,.70),ring(i+1,0,.70),ring(i+1,.43,1),ring(i,.43,1)],PLAIN,c);
      frog.face([ring(i,.43,1),ring(i+1,.43,1),[x,y+h,z]],PLAIN,c);
    }
  }
  body(0,0,0,5.6,7,6.8,'#719f51');body(0,2,4,5.6,5.6,4.6,'#90ad60');
  for(const side of [-1,1]){
    body(side*3.8,5.3,5.7,1.6,2.4,1.6,'#c9bf76');body(side*3.8,6.7,6.4,.9,1.2,1,'#292b24');
    frog.beam([side*2.4,2.8,-3.1],[side*7.1,1.5,-6],1.6,'#699445',5);
    frog.beam([side*7.1,1.5,-6],[side*6.8,.9,.6],1.2,'#84a756',5);
    frog.beam([side*3.8,3,3.1],[side*5.8,0,5],1,'#8aa55e',5);
  }
  const actors=new T.InstancedMesh(keep(frog.finish()),mat,2),pose=new T.Object3D();
  actors.name='valley:tree-frogs';actors.position.copy(bankCover.position);scene.add(actors);
  actors.boundingSphere=new T.Sphere(new T.Vector3(-9,5,2),51);
  return (s,air,reduced,env,player)=>{
    time.value=s;rain.value=air.rain || 0;wheel.rotation.z=reduced?0:-s*.57;
    const close=Math.hypot(player.x-bank.x,player.z-bank.z)<900;
    bankCover.visible=close;actors.visible=close && bank.awake(env);
    if(!actors.visible)return;
    for(let i=0;i<2;i++){
      // Two resting reeds. Outward and return leaps use the same bank in
      // reverse; a frog never resets from the middle of its jump.
      const t=(s*.13+i*.39)%1,back=t>.5,beat=(t%.5)*2,jump=Math.min(1,Math.max(0,(beat-.77)/.23));
      const travel=back?1-jump:jump;
      pose.position.set(-19+travel*19+i*9,1+11*Math.sin(jump*Math.PI),5+i*18-travel*14);
      pose.rotation.set(-.09*Math.sin(jump*Math.PI*2),back?-1.15:2,0);
      pose.updateMatrix();actors.setMatrixAt(i,pose.matrix);
    }
    actors.instanceMatrix.needsUpdate=true;
  };
}

export function addHomeValley(T,scene,v,terrain,keep,atlas){
  const houses=v.plots.map(b=>{
    const near=keep(eaves(T,b,false)),far=keep(eaves(T,b,true)),m=new T.Mesh(near,atlas.mat);
    m.name='valley:'+b.kind;m.receiveShadow=true;m.castShadow=true;m.position.set(b.x,b.floor,-b.z);scene.add(m);return {m,near,far};
  });
  const gardens=backyard(T,v,terrain,keep,scene,atlas.mat);
  const updateMill=millrace(T,scene,v,terrain,keep,atlas.mat);
  return (player,env,air,seconds)=>{
    for(const {m,near,far} of houses){
      const d=Math.hypot(m.position.x-player.x,m.position.z+player.z);
      if(d<1410)m.geometry=near;else if(d>1630)m.geometry=far;
    }
    for(const g of gardens){
      const distance=Math.hypot(g.position.x-player.x,g.position.z+player.z),lods=g.userData.lods;
      if(lods){if(distance<1050)g.geometry=lods[0];else if(distance>1250)g.geometry=lods[1];}
      else g.visible=distance<2350;
    }
    updateMill(seconds,air,seconds===0,env,player);
  };
}
