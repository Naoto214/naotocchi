// Four soundings on each shore-normal section are enough to describe the
// shallow walking shelf. Store whole world units (one byte per sounding) on
// the existing water vertices; they interpolate along the surveyed coastline.
function soundSection(profile, world, bank, z, first, end) {
  const depth=off=>Math.round(Math.min(255,Math.max(0,2.2-world.harbour.wadeGround(bank-off,z))));
  const bankDepth=depth(0),ankle=depth(48),chest=depth(144),shelf=depth(336);
  for(let i=first;i<end;i++)profile.setXYZW(i,bankDepth,ankle,chest,shelf);
}

export function soundShallows(T,world,M,geometry){
  const pos=geometry.getAttribute('position');
  const profile=new T.Uint8BufferAttribute(new Uint8Array(pos.count*4),4);
  for(let first=0;first<pos.count;){
    const z=-pos.getZ(first);
    let end=first+1;
    while(end<pos.count && -pos.getZ(end)===z)end++;
    soundSection(profile,world,M.shoreX(world,z),z,first,end);
    first=end;
  }
  geometry.setAttribute('shoreSoundings',profile);
}

// Keep one water surface from the surveyed strand out to the continuing coast.
// The offshore, swash and reflection passes all use the same survey vertices.
export function continuousSeaRows(world, M, far) {
  const stations=world.terrain.pts,measured=[stations[0]],step=160,sector=step*12;
  for(let i=1;i<stations.length;i++){
    const [ax,az]=stations[i-1],[bx,bz]=stations[i],dx=bx-ax,dz=bz-az;
    // At a sharp turn the offshore distance to a neighbouring beach can
    // change within a single station. Subdivide the same straight shoreline;
    // the water vertices and the optical sounding follow it together.
    const slices=Math.abs(dx)>.63*Math.abs(dz)?Math.max(1,Math.ceil(Math.hypot(dx,dz)/82)):1;
    for(let k=1;k<slices;k++)measured.push([ax+dx*k/slices,az+dz*k/slices]);
    measured.push(stations[i]);
  }
  const count=Math.ceil((far*2+sector+2*step)/step);
  const ends=[{edge:measured[0][1],direction:-1,shift:0},
              {edge:measured.at(-1)[1],direction:1,shift:0}];
  const sample=z=>[M.shoreX(world,z),z];
  const rows=[];
  for(let n=count;n>0;n--)rows.push(sample(ends[0].edge-n*step));
  for(const [,z] of measured)rows.push(sample(z));
  for(let n=1;n<=count;n++)rows.push(sample(ends[1].edge+n*step));
  function follow(geometry,z) {
    const pos=geometry.getAttribute('position'),profile=geometry.getAttribute('shoreSoundings'),lanes=pos.count/rows.length;
    let changed=false;
    for(const end of ends){
      // A gap to the survey can only open behind the camera's far plane.
      // Moving by whole rows leaves every visible shore sample in place.
      const distance=(z-end.edge)*end.direction;
      const shift=Math.max(0,Math.floor((distance-far-step)/sector))*sector;
      if(shift===end.shift)continue;
      for(let n=1;n<=count;n++){
        const row=end.direction<0?count-n:count+measured.length+n-1;
        const newZ=end.edge+end.direction*(shift+n*step);
        const newX=M.shoreX(world,newZ),oldX=rows[row][0];
        for(let lane=0;lane<lanes;lane++){
          const i=row*lanes+lane;
          // Preserve the existing swash run-up as well as the offshore lanes.
          pos.setXYZ(i,pos.getX(i)+(newX-oldX),pos.getY(i),-newZ);
        }
        if(profile)soundSection(profile,world,newX,newZ,row*lanes,(row+1)*lanes);
        rows[row][0]=newX;rows[row][1]=newZ;
      }
      end.shift=shift;changed=true;
    }
    if(changed){
      pos.needsUpdate=true;
      if(profile)profile.needsUpdate=true;
      geometry.computeBoundingSphere();
    }
  }
  return {rows,follow};
}
