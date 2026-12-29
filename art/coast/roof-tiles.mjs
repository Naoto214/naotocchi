// The raised rolls on the first clay course use the same cross-section as the
// baked relief. The lower lip and dark seat remain visible against the sky.
const rollPitch=21,courseDepth=23;
function roll(z){const wave=.5+.5*Math.cos(2*Math.PI*z/rollPitch);return rollPitch*(.038+.058*wave+.142*wave**3);}

export function roofFinish(T,keep,grain,climate){
  const paint=keep(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:22,specular:'#746c60'}));
  paint.userData.coastFinishes=true;
  const tile=typeof document!=='undefined'?keep(new T.TextureLoader().load(new URL('./surfaces/kawara-relief.webp',import.meta.url).href)):null;
  if(tile){tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.colorSpace=T.NoColorSpace;}
  paint.customProgramCacheKey=()=>'coast-kawara-and-timber-1';
  paint.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{bakedTile:{value:tile},weatheredTimber:{value:grain},skyLamp:climate});
    s.vertexShader='attribute float finishKind;varying float surfaceKind;varying vec3 surfacePoint,surfaceNormal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceKind=finishKind;surfacePoint=position;surfaceNormal=normal;');
    s.fragmentShader='uniform sampler2D bakedTile,weatheredTimber;uniform vec2 skyLamp;varying float surfaceKind;varying vec3 surfacePoint,surfaceNormal;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 surfaceN=normalize(surfaceNormal);vec3 axes=abs(surfaceN);
        vec2 face=axes.y>.66?surfacePoint.xz:vec2(axes.x>axes.z?surfacePoint.z:surfacePoint.x,surfacePoint.y);
        float wood=texture2D(weatheredTimber,face*vec2(.0033,.009)).r;
        vec2 tileUV=vec2(surfacePoint.z/${rollPitch}.,surfacePoint.x/${courseDepth}.);
        vec3 tileTex=vec3(.5,.5,1.);
        if(surfaceKind>1.5 && surfaceKind<2.5){
          tileTex=texture2D(bakedTile,tileUV).rgb;
          diffuseColor.rgb*=tileTex.b*(.88+.24*wood);
        }else if(surfaceKind>2.5&&surfaceKind<3.5){
          diffuseColor.rgb*=.83+.27*wood;
        }else if(surfaceKind>3.5){
          float lime=texture2D(weatheredTimber,face.yx*.0031).r;
          diffuseColor.rgb*=.83+.28*lime+.08*wood;
        }else diffuseColor.rgb*=.68+.57*wood;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(surfaceKind>1.5&&surfaceKind<2.5){
          vec3 across=normalize(mat3(viewMatrix)*vec3(0.,0.,1.));
          vec3 upSlope=normalize(cross(normal,across));
          vec2 slope=(tileTex.rg-.5)*3.2;
          normal=normalize(normal+slope.x*across+slope.y*upSlope);
        }`)
      .replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
        specularStrength*=surfaceKind>1.5&&surfaceKind<3.5?.42*(.44+.56*skyLamp.x):.08;`);
  };
  return paint;
}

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
      roof.finishAs(clay?2:metal?3:0);
      if(clay&&row===0){
        const sections=Math.ceil((far-near)/(rollPitch/6));
        for(let k=0;k<sections;k++){
          const a=near+(far-near)*k/sections,b=near+(far-near)*(k+1)/sections;
          const at=v=>pt(start,v,roll(z+v));
          roof.quad(at(a),at(b),pt(end,b,.8),pt(end,a,.8),shade);
          roof.finishAs(0);
          roof.quad(at(b),at(a),pt(start,a,-1),pt(start,b,-1),tiles[0]);
          roof.finishAs(2);
        }
      }else{
        const lip=metal?0:2.25;
        roof.quad(pt(start,near,lip),pt(start,far,lip),pt(end,far,.8),pt(end,near,.8),shade);
        if(metal){
          roof.rod(pt(start,near,1.3),pt(end,near,1.3),1.25,tiles[2],4);
        }
      }
    }
    // Past the rolled eave, each under-lap is a continuous dark slot. One
    // quad carries the slot across the pitch, including half-width cuts.
    if(!metal && (!clay || row>0)){
      roof.finishAs(0);
      roof.quad(pt(start,depth,2.25),pt(start,-depth,2.25),pt(start,-depth,-.4),pt(start,depth,-.4),tiles[0]);
    }
  }
  roof.finishAs(0);
}
