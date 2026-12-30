// City lots are authored as independent, flat-shaded triangles. Consecutive
// triangles of a planar quad have identical corner attributes at the join.
// Keep folds split, including their face normals, and omit collapsed cap faces.
export function indexCityQuads(T,geometry){
  const attrs=Object.entries(geometry.attributes),normal=geometry.attributes.normal.array;
  const count=geometry.attributes.position.count;
  if(count===0)return geometry;
  const arrays=attrs.map(([,a])=>new a.array.constructor(a.array.length));
  const indices=count<=65535?new Uint16Array(count):new Uint32Array(count);
  let vertices=0,used=0;
  function copy(i){
    for(let n=0;n<attrs.length;n++){
      const a=attrs[n][1],size=a.itemSize;
      for(let k=0;k<size;k++)arrays[n][vertices*size+k]=a.array[i*size+k];
    }
    return vertices++;
  }
  for(let v=0;v<count;v+=6){
    const i=v*3,j=i+9;
    const first=normal[i]!==0||normal[i+1]!==0||normal[i+2]!==0;
    const second=normal[j]!==0||normal[j+1]!==0||normal[j+2]!==0;
    const join=first&&second&&normal[i]===normal[j]&&normal[i+1]===normal[j+1]&&normal[i+2]===normal[j+2];
    const offset=vertices;
    if(first)for(let k=0;k<3;k++)indices[used++]=copy(v+k);
    if(second){
      indices[used++]=join?offset+1:copy(v+3);
      indices[used++]=copy(v+4);
      indices[used++]=join?offset+2:copy(v+5);
    }
  }
  for(let n=0;n<attrs.length;n++){
    const [name,a]=attrs[n];geometry.setAttribute(name,new T.BufferAttribute(arrays[n].slice(0,vertices*a.itemSize),a.itemSize,a.normalized));
  }
  geometry.setIndex(new T.BufferAttribute(indices.slice(0,used),1));
  return geometry;
}
