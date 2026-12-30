// A larger visitor follows the bait through the existing school. Bites begin
// when its snout reaches the float. The player's catch is still determined by
// the existing tide/weather rules, and the trial adds no price or consumable.
const looks={
  'アジ':{span:21,girth:4.1,height:5.8,back:'#577b79',belly:'#e5ddb6',stripe:'#c7af66'},
  'スズキ':{span:32,girth:5.3,height:7.1,back:'#4c7166',belly:'#d7d4b1',stripe:'#819a89'},
  'メバル':{span:19,girth:6.8,height:8.1,back:'#745342',belly:'#b7a16e',stripe:'#7a7059'},
  'アオリイカ':{span:23,girth:5.4,height:4.2,back:'#987d74',belly:'#e3d0a6',stripe:'#a4ac9b'},
  'シロギス':{span:21,girth:3.0,height:3.9,back:'#a89c73',belly:'#eee3c6',stripe:'#c4af86'},
  'ヒラメ':{span:28,girth:10.9,height:2.7,back:'#726d45',belly:'#ddd9bf',stripe:'#99916d'},
  'クロダイ':{span:27,girth:6.1,height:10.2,back:'#46565b',belly:'#bcc3ae',stripe:'#75857e'},
  'マイワシ':{span:17,girth:2.4,height:3.5,back:'#435d7c',belly:'#dce7e2',stripe:'#93b1b7'},
  'タチウオ':{span:38,girth:1.8,height:4.2,back:'#758ba7',belly:'#dce6e8',stripe:'#a6bbc8'},
  'マサバ':{span:27,girth:4.5,height:5.4,back:'#356f75',belly:'#d3d9bd',stripe:'#6a9a97'},
  'カサゴ':{span:19,girth:6.5,height:8,back:'#914f3d',belly:'#e7bb87',stripe:'#b8764b'},
  'カワハギ':{span:19,girth:3.7,height:10,back:'#8a8056',belly:'#d7c594',stripe:'#ac9765'}
};

export function fishBody(T,species){
  const {span,girth,height,back,belly,stripe}=looks[species];
  const squid=species==='アオリイカ',flatfish=species==='ヒラメ';
  const diamond=species==='カワハギ',ribbon=species==='タチウオ';
  const pos=[],rgb=[],tone=new T.Color();
  function tri(a,b,c,tint){
    tone.set(tint);
    for(const p of [a,b,c]){pos.push(...p);rgb.push(tone.r,tone.g,tone.b);}
  }
  const rockfish=species==='カサゴ'||species==='メバル',silver=species==='アジ'||species==='マイワシ'||species==='マサバ';
  const rings=ribbon?[[-1.12,.02],[-.88,.31],[-.48,.62],[.05,.84],[.50,1],[.77,.84],[.96,.36],[1,.09]]:
    squid?[[-.96,.04],[-.79,.73],[-.28,1],[.23,.82],[.44,.51],[.62,.55],[.70,.21]]:
    diamond?[[-.86,.13],[-.62,.25],[-.35,.72],[-.04,1.11],[.26,1],[.57,.49],[.91,.20],[1,.07]]:
    flatfish?[[-.81,.12],[-.67,.25],[-.45,.72],[-.10,.98],[.31,1],[.61,.76],[.84,.41],[.94,.08]]:
    rockfish?[[-.85,.17],[-.62,.33],[-.35,.74],[.06,.99],[.40,.98],[.69,.73],[.84,.41],[.91,.14]]:
    [[-.86,.12],[-.67,.27],[-.39,.69],[-.02,.96],[.28,1],[.55,.83],[.80,.47],[.95,.14],[.99,.045]];
  const slopeAt=i=>{
    if(i===0||i===rings.length-1)return 0;
    const l=(rings[i][1]-rings[i-1][1])/(rings[i][0]-rings[i-1][0]);
    const r=(rings[i+1][1]-rings[i][1])/(rings[i+1][0]-rings[i][0]);
    return l*r<=0?0:2*l*r/(l+r);
  };
  function radius(x){
    let i=1;while(i<rings.length-1 && x>rings[i][0])i++;
    const [a,ra]=rings[i-1],[b,rb]=rings[i],width=b-a;
    const f=Math.min(1,Math.max(0,(x-a)/width)),g=1-f;
    return ra*g*g*(1+2*f)+rb*f*f*(3-2*f)+width*(slopeAt(i-1)*f*g*g-slopeAt(i)*f*f*g);
  }
  function skin(x,a,lift=0){
    const r=radius(x);
    return [x*span,Math.cos(a)*(r*height+lift),Math.sin(a)*(r*girth+lift)];
  }
  const bodyNormals=[],normal=new T.Vector3(),ink=new T.Color();
  const pigments=[back,stripe,belly].map(c=>new T.Color(c));
  function bodyVertex(x,a){
    const up=Math.cos(a),side=Math.sin(a),r=radius(x),dr=(radius(x+.001)-radius(x-.001))/.002;
    const shade=T.MathUtils.smoothstep(up,-.72,.34),crown=T.MathUtils.smoothstep(up,.07,.92);
    ink.copy(pigments[2]).lerp(pigments[1],shade*(flatfish?.85:.68)).lerp(pigments[0],crown);
    if(silver)ink.multiplyScalar(1+.16*(1-T.MathUtils.smoothstep(Math.abs(up-.05),0,.25)));
    pos.push(x*span,r*height*up,r*girth*side);rgb.push(ink.r,ink.g,ink.b);
    normal.set(-dr*girth*height,span*girth*up,span*height*side).normalize();
    bodyNormals.push(normal.x,normal.y,normal.z);
  }
  const sectors=16;
  for(let j=1;j<rings.length;j++)for(let half=0;half<2;half++){
    const xa=rings[j-1][0],xb=rings[j][0],x=xa+(xb-xa)*half/2,xx=xa+(xb-xa)*(half+1)/2;
    for(let k=0;k<sectors;k++){
      const a=k*2*Math.PI/sectors,b=(k+1)*2*Math.PI/sectors;
      bodyVertex(x,a);bodyVertex(xx,b);bodyVertex(xx,a);
      bodyVertex(x,a);bodyVertex(x,b);bodyVertex(xx,b);
    }
  }
  for(const sign of [-1,1]){
    if(squid){
      const a=[-span*.90,0,0],b=[-span*.45,1,sign*girth*2.24],c=[span*.29,0,sign*girth*.76];
      tri(a,b,c,stripe);
      for(let i=0;i<4;i++){
        const z=sign*(.7+i*.8),dx=span*(.84+.17*Math.cos(i));
        tri([span*.55,1.8,z],[dx+2,Math.sin(i)*2.8,z*1.41],[span*.54,-.6,z+.9],belly);
      }
    }else{
      if(!ribbon){
        const rounded=flatfish||rockfish||diamond;
        const fin=(along,h)=>flatfish?[span*along,.15,sign*girth*h]:[span*along,sign*height*h,0];
        const notch=fin(rounded?-1.03:-.94,0);
        const rim=rounded?[[-.80,.14],[-.97,.60],[-1.09,.54],[-1.14,.30],[-1.13,0]]:
          [[-.77,.15],[-.93,.45],[-1.17,1.00],[-1.16,.71],[-1.07,.29],[-.96,.03]];
        let prev=fin(-.76,0);
        for(const [along,h] of rim){
          const next=fin(along,h);
          tri(notch,prev,next,h>.70?back:stripe);prev=next;
        }
        tri(notch,prev,fin(-.79,0),stripe);
      }
      if(!flatfish){
        const root=skin(.31,sign*1.74,.13),elbow=skin(.19,sign*1.71,.3);
        const tip=[-span*.04,-height*.47,sign*girth*1.37],low=[span*.12,-height*.47,sign*girth*1.27];
        tri(root,elbow,tip,stripe);tri(root,tip,low,stripe);
      }
    }
  }
  // Each mark lies on the same cross section as the body, including on the top of
  // a flatfish. Markings, fins and both eyes are part of the one existing fish draw.
  function spot(x,a,rx,ra,color,lift=.13){
    const center=skin(x,a,lift);
    for(let j=0;j<8;j++){
      const u=j*Math.PI/4,v=u+Math.PI/4;
      tri(center,skin(x+rx*Math.cos(u),a+ra*Math.sin(u),lift),skin(x+rx*Math.cos(v),a+ra*Math.sin(v),lift),color);
    }
  }
  function slash(x,a,dx,da,w,color){
    const p=skin(x-w,a,.12),q=skin(x+w,a,.12),r=skin(x+dx+w,a+da,.12),t=skin(x+dx-w,a+da,.12);
    tri(p,q,r,color);tri(p,r,t,color);
  }
  for(const side of [-1,1]){
    if(!squid&&!flatfish){
      // The operculum meets the cheek at three angles; the mouth follows the snout.
      slash(.43,side*.87,-.06,side*.51,.009,back);
      slash(.37,side*1.38,.014,side*.35,.008,stripe);
      slash(.77,side*1.68,.16,side*.20,.008,back);
    }
    const eye=flatfish?side*.34:side*1.18;
    const ex=squid?.53:flatfish?.64+(side>0?.07:0):.62;
    spot(ex,eye,squid?.085:.07,flatfish?.18:.29,'#d8c38c',.18);
    spot(ex+.008,eye,squid?.055:.043,flatfish?.12:.20,'#26383d',.31);
    spot(ex+.027,eye-side*.05,.012,.054,'#fbf2cf',.38);
    if(species==='マイワシ')for(let j=0;j<6;j++)spot(-.46+j*.122,side*1.19,.026,.12,'#314e63');
    if(species==='アジ'){
      spot(.40,side*1.13,.048,.18,'#3e514a');
      for(let j=0;j<8;j++)slash(-.60+j*.076,side*1.61,.04,-side*.13,.009,'#caba85');
    }
    if(species==='マサバ')for(let j=0;j<7;j++){
      const x=-.53+j*.126,tilt=.056*Math.cos(j*1.41);
      slash(x,side*.25,tilt,side*.48,.019,'#325c65');
      slash(x+tilt,side*.73,.045-tilt,side*.39,.015,'#3b6973');
    }
    if(diamond||species==='クロダイ'||species==='メバル')for(let j=0;j<4;j++){
      const x=-.40+j*.235;
      slash(x,side*.70,.076,side*.55,.035,diamond?'#6f7055':'#5d6d68');
      slash(x+.076,side*1.25,-.02,side*.35,.029,diamond?'#818260':'#77847a');
    }
    if(flatfish||squid||species==='カサゴ')for(let j=0;j<12;j++){
      const x=-.54+((j*7)%12)*.081,a=side*(.18+((j*5)%11)*.13);
      spot(x,a,.024+(j%3)*.006,.08+(j%4)*.025,j%3?back:(squid?'#a47b70':flatfish?'#c0b77e':'#e4ad7c'));
    }
  }
  if(ribbon){
    for(let i=1;i<rings.length-2;i++){
      const [x,r]=rings[i],[next,size]=rings[i+1];
      tri([x*span,r*height,0],[next*span,size*height*1.55,0],[next*span,size*height,0],'#8194ac');
      tri([x*span,r*height,0],[x*span,r*height*1.55,0],[next*span,size*height*1.55,0],'#a4b4c7');
    }
  }else if(flatfish){
    for(const side of [-1,1])for(let i=1;i<rings.length-1;i++){
      const [x,r]=rings[i-1],[xx,rr]=rings[i],a=side*Math.PI/2;
      tri(skin(x,a),skin(xx,a),[xx*span-1,-.35,side*girth*rr*1.21],stripe);
      tri(skin(x,a),[xx*span-1,-.35,side*girth*rr*1.21],[x*span-1,-.35,side*girth*r*1.21],back);
    }
  }else if(diamond){
    tri([span*.33,height*.91,0],[span*.19,height*1.72,0],[span*.39,height*.87,0],'#656951');
  }else if(!squid){
    const first=skin(-.32,0),peak=[-.21*span,height*(rockfish?1.50:1.31),0],rear=skin(.24,0);
    tri(first,peak,[-.03*span,height*1.13,.18],back);tri(first,[-.03*span,height*1.13,.18],rear,back);
    if(species==='マサバ')for(let i=0;i<4;i++){
      const x=-.68+i*.063;
      tri(skin(x,0),[span*(x+.023),skin(x,0)[1]+height*.16,0],skin(x+.062,0),stripe);
    }
    if(species==='メバル')for(let i=0;i<4;i++)tri([-3+i*2,height*.8,0],[-4+i*2,height*1.37,0],[-1+i*2,height*.8,0],stripe);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
  const normals=g.getAttribute('normal');
  normals.array.set(bodyNormals);normals.needsUpdate=true;
  g.userData.jawX=span*(squid?.64:rings.at(-1)[0]);
  return g;
}

export function pierVisitor(T,scene,keep,pier,deckY){
  const geometries=new Map(),mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const guest=new T.Mesh(keep(new T.BufferGeometry()),mat);guest.name='life:pier-visitor';guest.visible=false;
  scene.add(guest);
  let floatX=pier.x,floatZ=-pier.z+103;
  let species=null,start=null,span=0,nibble=false,bitten=false,side=1,at=0,reeling=null;
  function reset(){
    start=null;nibble=false;bitten=false;reeling=null;guest.visible=false;
  }
  function cast(name,now,target,lengthScale=1){
    floatX=target?.x??pier.x;floatZ=target ? -target.z : -pier.z+103;
    reset();species=name;start=now;at=now;
    side=Math.sin(now*1.7)<0?-1:1;
    guest.scale.setScalar(lengthScale);span=looks[name].span*lengthScale;
    if(!geometries.has(name))geometries.set(name,keep(fishBody(T,name)));
    guest.geometry=geometries.get(name);
  }
  function lift(player){
    if(!guest.visible)return;
    const from=guest.position.clone();
    const dx=from.x-player.x,dz=from.z+player.z,range=Math.max(1,Math.hypot(dx,dz));
    // Finish beside the paws, clear of the character's body even with a large fish.
    const to=new T.Vector3(player.x+48*dx/range,deckY+34,-player.z+48*dz/range);
    reset();reeling={from,to,at:performance.now()};guest.visible=true;
  }
  function update(time,nearby,castSeconds){
    at=time;
    if(!nearby){reset();return;}
    if(reeling){
      const elapsed=Math.max(0,performance.now()-reeling.at),f=Math.min(1,elapsed/1040);
      if(elapsed>=1410){reset();return;}
      guest.position.lerpVectors(reeling.from,reeling.to,f);
      guest.position.y+=58*Math.sin(f*Math.PI);
      guest.rotation.z=-.65+Math.sin(f*15)*.24;
      return;
    }
    if(start===null)return;
    const t=Math.max(0,time-start),approach=2.4+span*.05;
    // Body motion follows the weather clock. A paused breeze or dropped frame
    // must still let the fish reach the hook after the same real wait.
    const progress=Math.min(1,Math.max(0,castSeconds)/approach),left=1-progress;
    const sway=Math.sin(t*2.6)*left;
    // The model faces +X. Its head and the float share an actual world target.
    const direction=side>0?Math.PI:0;
    guest.position.set(floatX+side*(span*.94+113*left),deckY-52-4*left+Math.sin(t*3)*1.3,
      floatZ+left*left*44+sway*6);
    guest.rotation.set(Math.sin(t*2.2)*.08,direction+sway*.18,Math.sin(t*3)*.05);
    guest.visible=true;
    const jawX=guest.position.x+Math.cos(guest.rotation.y)*span*.94;
    const jawZ=guest.position.z-Math.sin(guest.rotation.y)*span*.94;
    const gap=Math.hypot(jawX-floatX,jawZ-floatZ);
    nibble=gap<24;
    if(gap<4.5)bitten=true;
    // The hooked animal circles close enough that slower readers can still reel in.
    if(bitten){guest.position.z+=Math.sin(t*3.7)*2;guest.rotation.z+=.12*Math.sin(t*4);}
  }
  return {cast,lift,reset,update,get reeling(){return !!reeling;},get time(){return at;},get bite(){return bitten;},get nibble(){return nibble;}};
}
