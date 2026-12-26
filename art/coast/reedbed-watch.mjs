// Read the six actual flight transforms from the last rendered frame. Water,
// weather, time and the translated inland chart have one source of truth.
export function makeFlightWatch(T,{bodies,camera}){
  const matrix=new T.Matrix4(),point=new T.Vector3();
  return player=>{
    if(!bodies.parent.visible || !bodies.visible || !bodies.instanceMatrix.version)return false;
    for(let i=0;i<bodies.count;i++){
      bodies.getMatrixAt(i,matrix);
      point.setFromMatrixPosition(matrix).applyMatrix4(bodies.matrixWorld);
      const dx=point.x-player.x,dz=point.z+player.z;
      if(dx*dx+dz*dz>145*145)continue;
      point.project(camera);
      if(Math.abs(point.x)<.97 && Math.abs(point.y)<.97 && Math.abs(point.z)<1)return true;
    }
    return false;
  };
}
