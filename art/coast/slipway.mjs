// The boatwright's tidal cradle is one draw, built around the slip's working
// axis. The opened garboards reveal real bent frames and floor timbers.
import {boatyardSilhouette} from './shipyard-silhouette.mjs';
import {createWorldBatch} from './city-quarter.mjs';

export function addSlipway(T,scene,yard,terrain,keep){
  const b=createWorldBatch(T),{x,z,length,halfBeam}=yard;
  const rootY=(vx,vz)=>Math.max(-12,terrain.sample(x+vx,z+vz));
  const P=(u,y,v)=>[x+u,y,z+v];
  const box=(u,y,v,w,h,d,c)=>b.box(x+u,y,z+v,w,h,d,c);
  const beam=(a,c,r,t,col,n=7)=>b.bar(P(...a),P(...c),r,t,col,n);
  const quad=(a,c,d,e,col,shade=1)=>b.quad(P(...a),P(...c),P(...d),P(...e),col,shade);
  const keel=u=>38+.053*u+Math.max(0,-u-131)*.28;
  function shell(t,v,side,inset=0){
    const u=(t-.5)*length,h=79+21*(1-t)**2+7*t**3;
    const breadth=(halfBeam(t)-inset)*(.055+.945*Math.sin(v*Math.PI*.47)**.83);
    return [u,keel(u)+v*h,side*breadth];
  }
  const board=['#a7805e','#a88766','#b2936b','#9d775c','#ba9470','#ac8865'];
  // Sleepers and hauling rails lie directly on the grade and continue under
  // the water. The keel rides above them in upholstered transverse chocks.
  for(let i=0;i<=20;i++){
    const u=-219+i*23,yy=-4+.054*u;
    box(u,yy,0,9,7,141,i%2?'#796953':'#8f7860');
  }
  for(const side of [-1,1])beam([-223,-6,side*42],[242,19,side*42],3.5,3.5,'#5e6965',6);
  for(const u of [-121,-44,37,111]){
    const t=u/length+.5,yy=keel(u),width=halfBeam(t);
    box(u,yy-12,0,15,10,2*width+31,'#7c6048');
    for(const side of [-1,1]){
      beam([u,yy-13,side*(width+12)],[u,yy+31,side*width*.79],4.8,4.5,'#866b53');
      box(u,yy-21,side*36,15,11,20,'#77634e');
    }
  }
  beam([-181,keel(-181),0],[183,keel(183),0],5.5,6.2,'#75573e');
  // Narrow individual strakes change width through bow, bilge and transom.
  for(const side of [-1,1])for(let j=0;j<13;j++)for(let i=0;i<23;i++){
    if(side<0 && i>=7 && i<=16 && j>=5 && j<=10)continue;
    const t=i/23,tt=(i+1)/23,v=j/13+.002,w=(j+1)/13-.0024;
    const hue=j===12?'#bc8f61':j===11?'#d9ceb2':j>7?'#537c79':j>3?board[(j*3+Math.floor((i+j*2)/7))%board.length]:j%2?'#a16d5b':'#9b6654';
    quad(shell(t,v,side),shell(tt,v,side),shell(tt,w,side),shell(t,w,side),hue,.92+.08*Math.sin(t*Math.PI));
    if(j===12)beam(shell(t,1,side),shell(tt,1,side),3.1,3.1,'#bb9975');
  }
  // Frames are independent curved timbers. Their upper sweeps read clearly
  // through the longitudinal repair opening and when looking down from shore.
  for(let i=1;i<=14;i++){
    const t=i/15;
    for(const side of [-1,1])for(let j=0;j<7;j++)
      beam(shell(t,j/7,side,5.1),shell(t,(j+1)/7,side,5.1),3.8,3.5,i%2?'#bc9d76':'#cfac80',6);
    if(i%3===0){
      const a=shell(t,.35,-1,7),c=shell(t,.35,1,7);
      beam(a,c,4,4,'#a58c6b');
    }
  }
  // A solid transom has the same shape as the last section of the hull.
  for(let j=0;j<11;j++){
    const v=j/11,w=(j+1)/11;
    quad(shell(1,v,-1),shell(1,v,1),shell(1,w,1),shell(1,w,-1),j>8?'#67908b':board[j%6]);
  }
  for(const t of [.22,.65,.84]){
    const u=(t-.5)*length,a=shell(t,.69,-1,7),c=shell(t,.69,1,7);
    box(u,a[1],0,12,4,c[2]-a[2],'#c3a079');
  }
  const stem=[[-186,keel(-184)+13,0],[-189,66,0],[-187,101,0],[-180,141,0]];
  for(let i=1;i<stem.length;i++)beam(stem[i-1],stem[i],4.3,3.5,'#957455',8);
  for(const a of [-104,77])for(const side of [-1,1]){
    const v=side*90,yy=rootY(a,v);
    box(a,yy-3,v,27,10,24,'#8d8576');
    beam([a,yy+1,v],[a,214,side*11],5.9,4.9,'#91816a',7);
    beam([a,116,side*43],[a,164,-side*27],3.1,3.1,'#a48c6f',6);
  }
  beam([-122,206,0],[98,206,0],7.2,7.2,'#8e7257',7);
  // Two fall blocks run a pair of slings underneath the opened hull.
  for(const a of [-75,45]){
    beam([a,205,0],[a,177,0],1.3,1.3,'#b7a784',5);
    for(const side of [-1,1])box(a,167,side*3.8,11,16,2.8,'#736452');
    beam([a,174,-4],[a,174,4],5.2,5.2,'#62726d',9);
    for(const side of [-1,1]){
      const t=a/length+.5;
      const p=[a,169,side*3],q=shell(t,.80,side,-3),r=shell(t,.39,side,-3),u=shell(t,.1,side,-3);
      for(const [l,h] of [[p,q],[q,r],[r,u]])beam(l,h,1.7,1.7,'#c7b58c',5);
    }
  }
  const cy=rootY(221,7);
  box(221,cy,7,39,8,51,'#8f8070');
  for(const side of [-1,1])box(221,cy+5,7+side*20,12,41,7,'#776650');
  beam([221,cy+32,-19],[221,cy+32,34],14,14,'#6c756d',14);
  for(let i=0;i<9;i++)beam([221,cy+32,-12+i*3.8],[221,cy+32,-11+i*3.8],15.2,15.2,'#b7a37f',14);
  beam([221,cy+32,35],[221,cy+48,35],2.3,2.3,'#5c6864');
  beam([221,cy+48,35],[221,cy+48,45],2.6,2.6,'#9f7c58');
  beam([210,cy+23,4],[149,25,0],1.6,1.6,'#b39d77',5);
  const wy=rootY(152,136),table=wy+56;
  for(const u of [109,195])for(const v of [121,151])box(u,wy,v,6,56,7,'#8b7358');
  for(let i=0;i<5;i++)box(152,table,121+i*7.5,102,5,7,'#c2a580');
  // The shipwright transfers a rib curve off the boat onto this bench.
  for(let i=0;i<8;i++)beam([111+i*8,table+7,132+8*Math.cos(i*.39)],[119+i*8,table+7,132+8*Math.cos((i+1)*.39)],1.8,1.8,'#645441',5);
  for(let i=0;i<3;i++){box(183+i*6,table+5,131,3,4,14,'#78857c');box(183+i*6,table+6,141,4,4,7,'#8e6246');}
  const coil=[128,table+6,146];
  for(let i=0;i<43;i++){const a=i*.51,c=(i+1)*.51,r=3+i*.15,t=3+(i+1)*.15;
    beam([coil[0]+Math.cos(a)*r,coil[1]+i*.013,coil[2]+Math.sin(a)*r*.65],
      [coil[0]+Math.cos(c)*t,coil[1]+i*.013,coil[2]+Math.sin(c)*t*.65],1.1,1.1,'#b09b73',4);}
  // The removed port-side boards retain their camber on a low drying rack.
  for(const u of [113,183])box(u,wy+4,169,7,12,17,'#856a50');
  for(let j=0;j<3;j++)for(let i=0;i<7;i++){
    const u=97+i*15,v=164+j*4.7,yy=wy+16+j*.9;
    const camber=n=>Math.cos((n-3)*.36)*3;
    quad([u,yy+camber(i),v],[u+15,yy+camber(i+1),v],[u+15,yy+camber(i+1),v+4],
      [u,yy+camber(i),v+4],j?'#be9976':'#637e75');
  }
  // A narrow canvas shades the pattern bench, leaving all four sides open.
  for(const side of [-1,1])for(const ss of [-1,1])beam([152+ss*52,wy,136+side*25],[152+ss*52,wy+112+side*5,136+side*25],2.3,2.1,'#8d795e',5);
  const cv=(u,v)=>[152+u*58,wy+107+v*6+8*u*u+5*v*v,136+v*32];
  for(let i=0;i<8;i++)for(let j=0;j<3;j++){
    const u=i/4-1,uu=(i+1)/4-1,v=j/1.5-1,vv=(j+1)/1.5-1;
    quad(cv(u,v),cv(uu,v),cv(uu,vv),cv(u,vv),i%3?'#afaa8b':'#d9cbb0');
  }
  const wood=keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:.035,side:T.DoubleSide}));
  wood.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 yardLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyardLocal=position;');
    shader.fragmentShader='varying vec3 yardLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=yardLocal;float wiggle=sin(q.x*.044+q.y*.018)*.7+sin(q.x*.112)*.17;
      float cut=.5+.5*sin(q.y*2.31+q.z*.79+wiggle);
      float fibres=smoothstep(.70,.97,cut)*smoothstep(.17,.40,vColor.r-vColor.b+.19);
      diffuseColor.rgb*=.975+.050*sin(q.x*.036+q.z*.071+sin(q.y*.066))-.090*fibres;
    `);
  };
  const geometry=keep(b.finish());
  geometry.deleteAttribute('uv');geometry.deleteAttribute('lamp');
  const mesh=new T.Mesh(geometry,wood);mesh.name='coast:boatwright-slip';mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  const distant=new T.Mesh(keep(boatyardSilhouette(T,x,z,terrain)),wood);
  distant.name='coast:boatwright-silhouette';distant.visible=false;scene.add(distant);
  // Supply the same near-plane protection used by occupied premises. The
  // gantry legs do not make opaque boxes all the way to the overhead pulley.
  const solids=yard.solids.map(o=>{
    const ground=terrain.sample(o.x,o.z),top=o.kind==='slipway:hull'?o.top:ground+o.top;
    return new T.Box3(new T.Vector3(o.x-o.hd,-14,-o.z-o.hw),new T.Vector3(o.x+o.hd,top,-o.z+o.hw));
  });
  (scene.userData.cityCamera ||= []).push({x,z,r:265,solids});
  return player=>{
    const distance=(player.x-x)**2+(player.z-z)**2;
    const detailed=distance<(mesh.visible?2010:1800)**2;
    mesh.visible=detailed;
    distant.visible=!detailed && distance<((scene.fog?.far||6500)+750)**2;
  };
}
