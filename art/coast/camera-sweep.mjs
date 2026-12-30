// Select the stationary scenery in a camera boom's swept footprint. The final
// hit still uses the rendered triangles and each of the original shoulder rays.
export function coastalCameraSweep(T,grid,cellSize){
  const seen=new Set(),candidates=[],boxes=new WeakMap();
  const transform=new T.Object3D(),point=new T.Vector3(),padded=new T.Box3();
  let lastLeft,lastRight,lastFront,lastBack;
  function along(a,b,radius){
    const left=Math.floor((Math.min(a.x,b.x)-radius)/cellSize);
    const right=Math.floor((Math.max(a.x,b.x)+radius)/cellSize);
    const front=Math.floor((Math.min(a.z,b.z)-radius)/cellSize);
    const back=Math.floor((Math.max(a.z,b.z)+radius)/cellSize);
    if(left===lastLeft && right===lastRight && front===lastFront && back===lastBack)return candidates;
    lastLeft=left;lastRight=right;lastFront=front;lastBack=back;
    seen.clear();candidates.length=0;
    for(let x=left;x<=right;x++)for(let z=front;z<=back;z++){
      const entries=grid.get(x+','+z);
      if(entries)for(const entry of entries){
        if(seen.has(entry))continue;
        seen.add(entry);candidates.push(entry);
      }
    }
    return candidates;
  }
  function intersects(instance,geometry,ray,length,radius){
    let data=boxes.get(instance);
    if(!data){
      data={bounds:new T.Box3()};boxes.set(instance,data);
    }
    // The ray tests use these same source transforms, also for faded scenery.
    if(data.geometry!==geometry || data.x!==instance.x || data.y!==instance.y || data.z!==instance.z ||
       data.rx!==instance.rx || data.ry!==instance.ry || data.rz!==instance.rz ||
       data.sx!==instance.sx || data.sy!==instance.sy || data.sz!==instance.sz){
      transform.position.set(instance.x,instance.y,instance.z);
      transform.rotation.set(instance.rx||0,instance.ry,instance.rz||0);
      transform.scale.set(instance.sx,instance.sy,instance.sz);transform.updateMatrix();
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      data.bounds.copy(geometry.boundingBox).applyMatrix4(transform.matrix);
      Object.assign(data,{geometry,x:instance.x,y:instance.y,z:instance.z,rx:instance.rx,ry:instance.ry,rz:instance.rz,sx:instance.sx,sy:instance.sy,sz:instance.sz});
    }
    padded.copy(data.bounds);
    padded.min.x-=radius;padded.min.z-=radius;padded.max.x+=radius;padded.max.z+=radius;
    return padded.containsPoint(ray.origin) || (ray.intersectBox(padded,point)!==null && ray.origin.distanceToSquared(point)<=length*length+.0001);
  }
  return {along,intersects};
}
