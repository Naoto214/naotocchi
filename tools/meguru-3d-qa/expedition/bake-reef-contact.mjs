import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reefBeds, reefGrid, addReefStone } from '../../../art/coast/intertidal.mjs';

// Signed distance to the measured waterline, with the incident face in the
// green channel and the top heights in blue. Texels outside every apron are fast-filled. No second water
// pass, particle emitter, framebuffer or per-frame texture upload is needed.
function reefContactField(reefs) {
  const step=4, apron=50, submerged=14;
  const xs=reefs.flatMap(r=>r.outline.map(v=>v[0]));
  const zs=reefs.flatMap(r=>r.outline.map(v=>v[1]));
  const minX=Math.floor((Math.min(...xs)-apron)/step)*step;
  const minZ=Math.floor((Math.min(...zs)-apron)/step)*step;
  const w=Math.ceil((Math.max(...xs)+apron-minX)/step);
  const h=Math.ceil((Math.max(...zs)+apron-minZ)/step);
  const bytes=new Uint8Array(w*h*3);
  for(let i=0;i<bytes.length;i+=3)bytes[i]=255;
  for(const {outline:rim} of reefs){
    const from=(v,origin)=>Math.floor((Math.min(...rim.map(p=>p[v]))-apron-origin)/step);
    const to=(v,origin)=>Math.ceil((Math.max(...rim.map(p=>p[v]))+apron-origin)/step);
    const left=Math.max(0,from(0,minX)),right=Math.min(w,to(0,minX));
    const bottom=Math.max(0,from(1,minZ)),top=Math.min(h,to(1,minZ));
    const edges=rim.map(([x,z],i)=>{
      const next=rim[(i+1)%rim.length];
      const dx=next[0]-x,dz=next[1]-z,len=Math.hypot(dx,dz);
      // Swell comes ashore from the open west. Recesses on the other
      // side keep only the eddies draining back around the bed.
      return {x,z,dx,dz,length2:len*len,exposure:Math.max(0,(-dz-.20*dx)/(len*1.02))};
    });
    for(let j=bottom;j<top;j++)for(let i=left;i<right;i++){
      const x=minX+(i+.5)*step,z=minZ+(j+.5)*step;
      let closest=Infinity,exposure=0,inside=false;
      for(const edge of edges){
        const dx=x-edge.x,dz=z-edge.z;
        const t=Math.min(1,Math.max(0,(dx*edge.dx+dz*edge.dz)/edge.length2));
        const d=(dx-t*edge.dx)**2+(dz-t*edge.dz)**2;
        if(d<closest){closest=d;exposure=edge.exposure;}
        if((edge.z>z)!==(edge.z+edge.dz>z) && dx<edge.dx*dz/edge.dz)inside=!inside;
      }
      const signed=Math.sqrt(closest)*(inside?-1:1);
      const value=Math.round(255*Math.min(1,Math.max(0,(signed+submerged)/(apron+submerged))));
      const idx=3*(j*w+i);
      if(value<bytes[idx]){
        bytes[idx]=value;bytes[idx+1]=Math.round(255*exposure);
      }
    }
  }
  // The blue channel holds the true top of the same stone at each
  // texel centre. A reflected ray can therefore catch the actual outline.
  addReefStone(reefs,(a,b,c)=>{
    const minI=Math.max(0,Math.floor((Math.min(a[0],b[0],c[0])-minX)/step));
    const maxI=Math.min(w-1,Math.ceil((Math.max(a[0],b[0],c[0])-minX)/step));
    const minJ=Math.max(0,Math.floor((Math.min(a[2],b[2],c[2])-minZ)/step));
    const maxJ=Math.min(h-1,Math.ceil((Math.max(a[2],b[2],c[2])-minZ)/step));
    const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2];
    const area=dx*ez-ex*dz;
    if(Math.abs(area)<1e-6)return;
    for(let j=minJ;j<=maxJ;j++)for(let i=minI;i<=maxI;i++){
      const x=minX+(i+.5)*step-a[0],z=minZ+(j+.5)*step-a[2];
      const u=(x*ez-z*ex)/area,v=(dx*z-dz*x)/area;
      if(u<0 || v<0 || u+v>1)continue;
      const height=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])-2.2;
      const idx=3*(j*w+i)+2;
      bytes[idx]=Math.max(bytes[idx],Math.round(255*Math.min(1,height/48)));
    }
  });
  return {bytes,w,h,bounds:[minX,minZ,w*step,h*step],range:[submerged,apron+submerged]};
}


const field=reefContactField(reefBeds());
if(field.bounds.some((n,i)=>n!==reefGrid[i]))throw Error('Refresh reefGrid after moving the physical beds: '+field.bounds);
const check=process.argv.includes('--check');
const output=fileURLToPath(new URL('../../../art/coast/surfaces/reef-contact.webp',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'meguru-reef-'));
try{
  const input=join(temp,'field.rgb');
  writeFileSync(input,field.bytes);
  execFileSync('python3',['-c',`
import sys
from PIL import Image
w,h=int(sys.argv[1]),int(sys.argv[2])
image=Image.frombytes('RGB',(w,h),open(sys.argv[4],'rb').read())
if sys.argv[5]=='check':
    saved=Image.open(sys.argv[3]).convert('RGB')
    if saved.size!=image.size or saved.tobytes()!=image.tobytes():
        raise ValueError('The shipped reef field no longer matches the physical rock')
else:
    image.save(sys.argv[3],format='WEBP',lossless=True,method=6)
`,String(field.w),String(field.h),output,input,check?'check':'write'],{stdio:'inherit'});
}finally{
  rmSync(temp,{force:true,recursive:true});
}
console.log(check?'Verified':'Baked',field.w,'×',field.h,'texels:',output);
