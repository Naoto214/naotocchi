// Small coloured meshes share one material. A whole stationary insect, rock or
// tool is a single draw, with separate hinged wings only on the swallowtails.
function sculpt(T) {
  const pos=[],rgb=[],col=new T.Color(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  function face(a,b,c,tone) {
    col.set(tone);
    for(const p of [a,b,c]){pos.push(...p);rgb.push(col.r,col.g,col.b);}
  }
  function fan(points,tone) {for(let i=1;i+1<points.length;i++)face(points[0],points[i],points[i+1],tone);}
  function bead(center,r,tone) {
    const [x,y,z]=center,[rx,ry,rz]=r;
    const point=(i,j)=>{const a=i*Math.PI/5,b=j*Math.PI/4;return [x+rx*Math.sin(a)*Math.cos(b),y+ry*Math.cos(a),z+rz*Math.sin(a)*Math.sin(b)];};
    for(let i=0;i<5;i++)for(let j=0;j<8;j++){
      const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
      if(i<4)face(a,c,b,tone);if(i>0)face(a,d,c,tone);
    }
  }
  function twig(a,b,r,tone,tip=r) {
    const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();q.setFromUnitVectors(up,axis);
    const ring=(point,r,i)=>new T.Vector3(Math.cos(i*Math.PI/3)*r,0,Math.sin(i*Math.PI/3)*r).applyQuaternion(q)
      .add(new T.Vector3(...point)).toArray();
    for(let i=0;i<6;i++){const p=ring(a,r,i),s=ring(a,r,i+1),t=ring(b,tip,i+1),u=ring(b,tip,i);face(p,u,t,tone);face(p,t,s,tone);}
  }
  function finish(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return {face,fan,bead,twig,finish};
}
function insect(s,id) {
  if(id==='aburazemi'){
    s.bead([0,0,0],[5,4,10],'#653f31');s.bead([0,2,7],[6,3.4,3.5],'#945c3d');
    for(const side of [-1,1]){
      s.bead([side*4.8,3.4,7.5],[2,1.8,1.8],'#342b26');
      s.fan([[side,4,6],[side*6,4,4],[side*9,1,-9],[side*6,-.2,-18],[side*2,1,-14]],'#af7951');
      for(const z of [-13,-8,-3])s.twig([side*3,4,3],[side*(z===-3?7:6.5),1,z],.49,'#ecd0a2',.24);
      for(let i=0;i<3;i++)s.twig([side*3,0,3-i*2],[side*(7+i),-2.6,5-i*5],.59,'#573f30');
    }
  }else if(id==='tonosama'){
    s.bead([0,2,0],[3.3,3.2,11],'#74813b');s.bead([0,4.5,8],[4,4.4,3.6],'#b6bc66');
    for(const side of [-1,1]){
      s.bead([side*2.8,5.3,9.4],[1.3,1.5,1.1],'#55432a');
      s.twig([side*2,7,9],[side*4,12,16],.55,'#645336',.18);
      s.twig([side*2,2,3],[side*5,6,-9],1.6,'#b0a657',1);
      s.twig([side*5,6,-9],[side*7,-1,0],.82,'#9e7543',.5);
      s.twig([side*7,-1,0],[side*8,-1,5],.5,'#544731');
      s.twig([side,4,4],[side*1.7,2,-10],.7,'#cfcb7c',.23);
    }
  }else{
    s.bead([0,0,0],[2.2,2.5,7.7],'#413d36');s.bead([0,.2,6],[2.5,2.6,2.4],'#51463a');
    for(const side of [-1,1])s.twig([side,1,7],[side*3,5,11],.45,'#53453f',.23);
  }
}
function swallowtail(s,side){
  const shape=(points,tone,h=0)=>s.fan(points.map(([x,z])=>[side*x,h,z]),tone);
  shape([[0,4],[9,11],[19,14],[18,7],[14,1],[9,-3],[2,-2]],'#363a35');
  shape([[1,2],[10,0],[14,-4],[12,-7],[9,-8],[10,-14],[7,-9],[4,-10],[1,-5]],'#353c3a');
  for(let i=0;i<4;i++){
    const t=i*2.7;
    shape([[3+t,4+t*.44],[5.2+t,7+t*.39],[7+t,7.6+t*.39],[6+t,4+t*.45]],'#f5e0a1',.13);
  }
  shape([[3,-2],[10,-2],[12,-4],[9,-5],[4,-5]],'#81b9c1',.13);
  shape([[7,-6],[10,-5],[9,-7]],'#e8985d',.14);
}
function habitat(s,id){
  for(let i=0;i<13;i++){
    const a=i*2.4,r=13+19*((i*7)%11)/10,x=Math.sin(a)*r,z=Math.cos(a)*r;
    const tall=5+(i%4)*2.7;
    for(const lean of [-1,1])s.face([x-1.4,-.6,z],[x+1.6,-.6,z+.3],[x+lean*3,tall,z+lean*2],i%3?'#82914e':'#a5a66a');
    if(id==='bloom'&&i%3===0){
      s.twig([x,0,z],[x+1,tall+1,z],.65,'#6e8448',.28);
      for(let j=0;j<5;j++){
        const angle=j*Math.PI*.4,px=x+1+Math.sin(angle)*1.6,pz=z+Math.cos(angle)*1.6;
        s.face([x+1,tall+.8,z],[px-Math.cos(angle)*1.45,tall+1.9,pz+Math.sin(angle)*1.45],
          [x+1+Math.sin(angle)*3.5,tall+1.75,z+Math.cos(angle)*3.5],i%2?'#eee3c1':'#f0d5ac');
      }
    }
  }
}
function fossil(s,id) {
  s.bead([0,0,0],[15,3.8,11],'#a77f61');
  if(id==='hadrosaur-tooth'){
    s.fan([[-5,3,-5],[-5,5,1],[0,7,8],[4,4,1],[4,3,-5],[0,3,-9]],'#ddbe88');
    s.twig([0,3.7,-7],[0,7.6,6],.85,'#967447',.35);
  }else if(id==='theropod-track'){
    for(const side of [-1,0,1])s.twig([0,4,-4],[side*7.2,3.7,8-Math.abs(side)*3],1.7,'#554a3f',.55);
    s.bead([0,3.5,-3],[3.8,1,3.7],'#554a3f');
  }else{
    for(const side of [-1,1]){
      s.twig([0,3.6,-6],[side*8,4,-4],1.8,'#e0ca9d');
      s.twig([side*8,4,-4],[side*6,4,4],2,'#cfb78e');
      s.twig([side*6,4,4],[0,4.2,7],2,'#e4cda4');
      s.bead([side*5,4.3,5.3],[2.4,1.5,2.8],'#e1cfa8');
    }
    s.twig([0,4,-6],[0,4.6,7],1.4,'#e2cda6');
  }
}
function hollow(s){
  const lip=[],floor=[];
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=12.8+Math.cos(i*2.1)*1.3;
    lip.push([Math.cos(a)*r,1.5,Math.sin(a)*r*.7]);floor.push([Math.cos(a)*r*.59,.6,Math.sin(a)*r*.44]);
  }
  for(let i=0;i<10;i++){const j=(i+1)%10;
    s.face(lip[i],lip[j],floor[i],i%3?'#8b7053':'#9d7f60');s.face(floor[i],lip[j],floor[j],'#7e684e');s.face([0,.52,0],floor[i],floor[j],'#655543');
  }
}
function fieldMark(s){
  // A weathered crescent of laminated marl with a pale fossil seam at one
  // lip, like the edge of an oyster bed exposed by retreating water.
  const colors=['#ab8762','#d4b98b','#baa07b'];
  for(let i=0;i<9;i++){
    const a=-1.7+i*.38,r=14+2*Math.sin(i*4);
    s.bead([Math.sin(a)*r,1+Math.sin(i)**2,Math.cos(a)*r*.82],[4.4,1.7,3.8],colors[i%3]);
  }
  for(let i=0;i<3;i++)s.twig([-9+i*2,1.4,-6+i*4],[5+i*1.5,2,-9+i*4],.9,'#efe0ac',.3);
}
function tool(s,id){
  const wood='#a87549',thread='#ceb487';
  s.twig([0,0,-4],[0,0,id==='net'?56:43],2.25,wood,1.6);
  for(let i=0;i<5;i++)s.twig([0,0,i*1.7],[0,0,i*1.7+1.1],2.48,'#486f68');
  if(id==='shovel'){
    s.twig([0,0,39],[0,0,47],2.45,'#537478');
    const verts=[[-6,0,43],[-9,-.7,50],[-7,-1,57],[0,-1.8,64],[7,-1,57],[9,-.7,50],[6,0,43]];
    for(let i=0;i<verts.length;i++)s.face([0,1.9,50],verts[i],verts[(i+1)%verts.length],i<3?'#8fa9a6':'#648783');
  }else{
    const ring=a=>[Math.sin(a)*16,0,70+Math.cos(a)*15];
    const pocket=(a,d)=>[Math.sin(a)*16*(1-d*.76),-d*23,70+Math.cos(a)*15*(1-d*.76)-d*4];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
      s.twig(ring(a),ring(b),1.43,'#c18a53');
      if(i%2)continue;
      for(let k=0;k<3;k++){
        const from=pocket(a+k*Math.PI/8,k/3);
        for(const sign of [-1,1])s.twig(from,pocket(a+(k+sign)*Math.PI/8,(k+1)/3),.45,thread);
      }
    }
  }
}
export function fieldModels(T,keep){
  const table=new Map(),mat=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  return function model(id){
    if(!table.has(id)){
      const s=sculpt(T);
      if(id==='net'||id==='shovel')tool(s,id);
      else if(id==='mark')fieldMark(s);
      else if(id==='digging')hollow(s);
      else if(id==='grains')s.bead([0,0,0],[1.7,1.4,1.5],'#c9ac87');
      else if(id==='bloom'||id==='grass')habitat(s,id);
      else if(id.startsWith('wing'))swallowtail(s,id==='wingL'?-1:1);
      else if(id.includes('-'))fossil(s,id);
      else insect(s,id);
      table.set(id,keep(s.finish()));
    }
    const mesh=new T.Mesh(table.get(id),mat);mesh.receiveShadow=true;return mesh;
  };
}
