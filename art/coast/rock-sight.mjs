// The cape is emitted in strips of neighbouring triangles, in world coordinates.
// Query the original faces even when the renderer has culled a strip this frame.
export function capeSightDistance(T, position){
  const blocks=[], point=new T.Vector3(), end=new T.Vector3(), segment=new T.Box3();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
  for(let first=0;first<position.count;first+=96){
    const last=Math.min(first+96,position.count),box=new T.Box3();
    for(let i=first;i<last;i++)box.expandByPoint(point.fromBufferAttribute(position,i));
    blocks.push({first,last,box});
  }
  const previous=new T.Ray(),bounds=new T.Box3();
  for(const block of blocks)bounds.union(block.box);
  let previousLimit=-1,previousDistance=0;
  return (ray,limit)=>{
    if(limit===previousLimit && previous.equals(ray))return previousDistance;
    previous.copy(ray);previousLimit=limit;
    ray.at(limit,end);
    segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(end);
    let nearest=limit;
    if(segment.intersectsBox(bounds)){
      for(const block of blocks){
        if(!segment.intersectsBox(block.box) || !ray.intersectsBox(block.box))continue;
        for(let i=block.first;i<block.last;i+=3){
          a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1);c.fromBufferAttribute(position,i+2);
          if(ray.intersectTriangle(a,b,c,false,hit))nearest=Math.min(nearest,ray.origin.distanceTo(hit));
        }
      }
    }
    previousDistance=nearest;
    return nearest;
  };
}
