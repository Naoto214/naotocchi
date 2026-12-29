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
  const squid=species==='アオリイカ';
  const pos=[],rgb=[],tone=new T.Color();
  function tri(a,b,c,tint){
    tone.set(tint);
    for(const p of [a,b,c]){pos.push(...p);rgb.push(tone.r,tone.g,tone.b);}
  }
  function elliptic(x,r,a){
    return [span*x,height*r*Math.cos(a),girth*r*Math.sin(a)];
  }
  const ribbon=species==='タチウオ';
  const rings=ribbon?[[-1.12,.03],[-.88,.31],[-.48,.62],[.05,.84],[.50,1],[.73,.75],[.94,.22],[1,.10]]:squid?[[-.96,.04],[-.79,.73],[-.28,1],[.23,.82],[.44,.51],[.62,.55],[.70,.21]]:
    [[-.78,.16],[-.60,.39],[-.26,.85],[.12,1],[.5,.82],[.79,.43],[.97,.13]];
  for(let j=1;j<rings.length;j++){
    const [x,r]=rings[j-1],[xx,rr]=rings[j];
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6,b=(k+1)*Math.PI/6,up=Math.cos((a+b)/2);
      const c=up>.3?back:up<-.25?belly:stripe;
      const p=elliptic(x,r,a),q=elliptic(xx,rr,a),s=elliptic(x,r,b),t=elliptic(xx,rr,b);
      tri(p,q,t,c);tri(p,t,s,c);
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
      if(!ribbon)tri([-span*.73,1,0],[-span*1.10,sign*height*.98,.25],[-span*.98,0,0],back);
      tri([span*.17,-1,sign*girth*.93],[-span*.15,-height*.48,sign*girth*1.47],
        [-span*.12,2,sign*girth*.85],stripe);
    }
    const ex=span*(squid?.50:.59),ey=height*.24,ez=sign*girth*(squid?.58:.68),r=squid?1.42:1;
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,b=(k+1)*Math.PI/4;
      tri([ex,ey,ez+sign*.12],[ex+r*Math.cos(a),ey+r*Math.sin(a),ez],[ex+r*Math.cos(b),ey+r*Math.sin(b),ez],k===1?'#c1dcd2':'#242c31');
    }
  }
  if(ribbon){
    for(let i=1;i<rings.length-2;i++){
      const [x,r]=rings[i],[next,size]=rings[i+1];
      tri([x*span,r*height,0],[next*span,size*height*1.55,0],[next*span,size*height,0],'#8194ac');
      tri([x*span,r*height,0],[x*span,r*height*1.55,0],[next*span,size*height*1.55,0],'#a4b4c7');
    }
  }else if(!squid){
    tri([-span*.41,height*.64,0],[-span*.23,height*1.53,0],[span*.30,height*.87,0],back);
    if(species==='メバル')for(let i=0;i<4;i++)tri([-3+i*2,height*.8,0],[-4+i*2,height*1.37,0],[-1+i*2,height*.8,0],stripe);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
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
