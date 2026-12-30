// A folded, curved envelope supports each original baked leaf spray. Near and
// far meshes use the same branch, extent and mask; only the bends are resampled.
export function canopySpray(T,face,point,steps,tile,tint,cohort=0){
  const section=steps<4?[-1,0,1]:[-1,-.36,0,.36,1];
  const rows=Array.from({length:steps+1},(_,i)=>section.map(q=>point(i/steps,q)));
  const along=new T.Vector3(),other=new T.Vector3();
  for(let i=0;i<=steps;i++){
    const row=rows[i],ahead=rows[Math.min(steps,i+1)],behind=rows[Math.max(0,i-1)];
    for(let j=0;j<row.length;j++){
      const vertex=row[j];
      along.fromArray(ahead[j]).sub(other.fromArray(behind[j]));
      const across=new T.Vector3().fromArray(row[Math.min(j+1,row.length-1)]).sub(other.fromArray(row[Math.max(0,j-1)]));
      vertex[4]=i/steps;vertex[5]=8+tile*2+.5*(section[j]+1);vertex[7]=across.cross(along).normalize();
    }
    if(i===0)continue;
    const previous=rows[i-1];
    for(let j=0;j<row.length-1;j++){
      face(previous[j],previous[j+1],row[j+1],tint,0,cohort);
      face(previous[j],row[j+1],row[j],tint,0,cohort);
    }
  }
}

// Each tile has a whole botanical branch. Texture mip levels average the
// coverage channel; surplus cutouts never introduce an extra blend or draw.
export const canopySampling=`
uniform sampler2D strandCanopy;
vec3 readCanopy(vec2 uv){
  float tile=floor((uv.y-8.)*.5+.01);
  vec2 local=clamp(vec2(uv.x,uv.y-8.-2.*tile),0.,1.);
  vec2 texel=.5/vec2(192.,96.);
  vec2 st=mix(texel,1.-texel,local);
  st+=vec2(mod(tile,2.),floor(tile*.5));
  return texture2D(strandCanopy,vec2(st.x*.5,1.-st.y*.5)).rgb;
}`;

// Each older limb divides into a spreading arm and a returning shoot. Their
// relative lengths describe six distinct forks, including the low lee limb.
// Young wood carries progressively smaller sprays and narrows into the buds.
export function coastalLaurelFrame(faceTube,leaves,axis,far){
  const paths=[
    [.32,-.44,.34,.27,.028],[.46,1.82,.27,.30,.025],[.56,3.79,.35,.21,.024],
    [.67,5.17,.24,.22,.020],[.76,.86,.24,.18,.016],[.85,3.06,.18,.17,.012]
  ];
  for(const [level,a,reach,rise,width] of paths){
    const base=axis(level),co=Math.cos(a),si=Math.sin(a),drift=.045*Math.sin(a*1.7);
    const limbAt=(f,up,veer)=>[base[0]+co*reach*f-si*veer,level+rise*up,base[2]+si*reach*f+co*veer];
    const shoulder=limbAt(.20,.30,-drift*.27),fork=limbAt(.61,.70,drift),outer=limbAt(.93,.81,drift*.5),end=limbAt(1.1,1.05,-drift*.14);
    const limb=(nodes,radii,sides,phase)=>faceTube(nodes.map((p,i)=>[...p,radii[i]]),sides,phase);
    if(far)limb([base,fork,outer,end],[width,width*.59,width*.28,.0032],4,a);
    else limb([base,shoulder,fork,outer,end],[width,width*.81,width*.59,width*.28,.0032],7,a);
    leaves(...end,a+.57,.78);
    for(const [n,side] of [-1,1].entries()){
      const pivot=n?outer:fork,angle=a+side*(.83+.38*Math.sin(a)),dir=[Math.cos(angle),Math.sin(angle)];
      const len=reach*(n?.32:.55),h=(n?.07:.12)+.028*Math.cos(2*a+side);
      const node=[pivot[0]+dir[0]*len*.47,pivot[1]+h*.34,pivot[2]+dir[1]*len*.47];
      const tip=[pivot[0]+dir[0]*len-side*dir[1]*.022,pivot[1]+h,pivot[2]+dir[1]*len+side*dir[0]*.022];
      if(far)limb([pivot,tip],[width*(n?.26:.45),.0018],3,angle);
      else limb([pivot,node,tip],[width*(n?.26:.45),width*.17,.0018],5,angle);
      leaves(...tip,angle,n?.57:.79);
    }
  }
}
