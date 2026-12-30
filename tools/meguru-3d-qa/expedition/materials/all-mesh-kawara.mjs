// QA-only alternative. Point the village roof import at this module to replay
// the full-geometry trial on the same port, keeping the same climate shader.
export {roofFinish} from '../../../../art/coast/roof-tiles.mjs';

const rollPitch=21;
function roll(z){const wave=.5+.5*Math.cos(2*Math.PI*z/rollPitch);return rollPitch*(.038+.058*wave+.142*wave**3);}

export function coverCoastalPitch(roof,kind,pt,z,depth,tiles,house,rows,columns){
  const clay=kind==='ceramic',metal=kind==='copper';
  // Each sheet of standing-seam metal runs from eave to ridge. Tile and wood
  // have individual staggered courses, and the cut edges remain their natural size.
  const count=metal?1:rows;
  for(let row=0;row<count;row++){
    const start=row/count,end=(row+1)/count,shift=metal?0:(row%2)*.5;
    for(let j=-1;j<columns;j++){
      const near=Math.max(-depth,-depth+(j+shift)*2*depth/columns),far=Math.min(depth,-depth+(j+1+shift)*2*depth/columns);
      if(far<=near)continue;
      const shade=tiles[Math.abs((j+11)*19+row*7+house*3+Math.floor(Math.sin(j*8.3+row)*7))%tiles.length];
      roof.finishAs(clay?1:metal?3:0);
      if(clay){
        const sections=Math.ceil((far-near)/(rollPitch/6));
        for(let k=0;k<sections;k++){
          const a=near+(far-near)*k/sections,b=near+(far-near)*(k+1)/sections;
          const at=v=>pt(start,v,roll(z+v)+1.1);
          roof.quad(at(a),at(b),pt(end,b,roll(z+b)),pt(end,a,roll(z+a)),shade);
          roof.finishAs(0);
          roof.quad(at(b),at(a),pt(start,a,-1),pt(start,b,-1),tiles[0]);
          roof.finishAs(1);
        }
      }else{
        const lip=metal?0:2.25;
        roof.quad(pt(start,near,lip),pt(start,far,lip),pt(end,far,.8),pt(end,near,.8),shade);
        if(metal){
          roof.rod(pt(start,near,1.3),pt(end,near,1.3),1.25,tiles[2],4);
        }else{
          roof.finishAs(0);
          roof.quad(pt(start,far,lip),pt(start,near,lip),pt(start,near,-.4),pt(start,far,-.4),tiles[0]);
        }
      }
    }
  }
  roof.finishAs(0);
}
