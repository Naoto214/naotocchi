// Keep one water surface from the surveyed strand out to the continuing coast.
// The offshore, swash and reflection passes all use the same survey vertices.
export function continuousSeaRows(world, M, far) {
  const measured=world.terrain.pts, step=160, sector=step*12;
  const count=Math.ceil((far*2+sector+2*step)/step);
  const ends=[{edge:measured[0][1],direction:-1,shift:0},
              {edge:measured.at(-1)[1],direction:1,shift:0}];
  const sample=z=>[M.shoreX(world,z),z];
  const rows=[];
  for(let n=count;n>0;n--)rows.push(sample(ends[0].edge-n*step));
  for(const [,z] of measured)rows.push(sample(z));
  for(let n=1;n<=count;n++)rows.push(sample(ends[1].edge+n*step));
  function follow(geometry,z) {
    const pos=geometry.getAttribute('position'),lanes=pos.count/rows.length;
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
        rows[row][0]=newX;rows[row][1]=newZ;
      }
      end.shift=shift;changed=true;
    }
    if(changed){
      pos.needsUpdate=true;
      geometry.computeBoundingSphere();
    }
  }
  return {rows,follow};
}
