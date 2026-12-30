import {canopySpray,canopySampling,coastalLaurelFrame} from './strand-canopy.mjs';
import { barkSweep, strandParasol, strandGroundcover, strandSocket, strandRest, strandForestFloor, beachBindweed } from './strand-plants.mjs';
import {dunePollinators} from './dune-pollinators.mjs';
import {addStrandLighthouse,addStrandDeposits} from './strand-masonry.mjs';

// Coastal palms keep the existing trunk anchors used by navigation and camera collision.
// Geometry is built once, grouped in bands, and reused at two viewing distances.
// Timber fittings share a neutral grain field. Live trunks have their own bark.
const grainByScene=new WeakMap();
export function coastGrain(T,scene,keep){
  let map=grainByScene.get(scene);
  if(!map){
    map=keep(new T.TextureLoader().load(new URL('./surfaces/cedar-grain.webp',import.meta.url).href));
    map.wrapS=map.wrapT=T.RepeatWrapping;
    grainByScene.set(scene,map);
  }
  return map;
}

export function addGroves(T,scene,world,M,terr,keep,objects) {
  if (world.regionId!=='sea') return () => {};
  const harborLife=!!world.harbour?.artStudy?.harborLife;
  const living=!!world.harbour?.artStudy?.coastLiving;
  const compact=harborLife && new URLSearchParams(globalThis.location?.search).get('coastBudget')==='mobile';
  const tau=2*Math.PI, temp=new T.Object3D();
  let state=5328997;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const yAt=(x,z)=>terr?.surfaceY(x,z) ?? terr?.sample(x,z) ?? 0;
  if(world.harbour?.artStudy?.coastLiving){
    const beacon=objects.find(o=>o.type==='lm_lighthouse');
    addStrandDeposits(T,scene,world.harbour.artStudy.strandDeposits||[],yAt,keep);
    if(beacon)addStrandLighthouse(T,scene,keep,beacon,yAt(beacon.x,beacon.z),world.harbour.artStudy.beaconCourt);
  }
  const clock={value:0}, breeze={value:new T.Vector2()}, bloom={value:1};
  const leafSun={value:new T.Vector3(-.70,.105,.70).normalize()}, leafLight={value:0};
  const growth={value:1}, flowering={value:1}, dampAndSnow={value:new T.Vector2()};
  const sight={value:new T.Vector4(0,0,0,0)};
  const boughOpening={value:0}, shoreBranches=[],branchBounds=new T.Box3(),nearBranch=new T.Vector3();
  const foliage=keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // A cached sun map must lose precisely the shoots that the winter canopy
  // sheds. Share one depth program for both species and both distances.
  let crownDepth,canopyMap;
  if(living){
    canopyMap=keep(new T.TextureLoader().load(new URL('./surfaces/strand-canopy.webp',import.meta.url).href,()=>{
      scene.traverse(o=>{if(o.isDirectionalLight && o.castShadow)o.shadow.needsUpdate=true;});
    }));
    canopyMap.anisotropy=2;
  }
  // One scalar per detailed tree extends its lowest root section to the
  // actual sand without shifting the crown, collision anchor or LOD.
  const seatRoots='transformed.y-=max(0.,rootSink)*smoothstep(.010,.028,-position.y);';
  if(living){
    crownDepth=keep(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}));
    crownDepth.defaultAttributeValues={rootSink:[0]};
    foliage.defaultAttributeValues={rootSink:[-1],shoreBough:[0]};
    crownDepth.onBeforeCompile=shader=>{
      shader.uniforms.groveSeason=growth;shader.uniforms.strandCanopy={value:canopyMap};
      shader.vertexShader='attribute float isBlossom,rootSink; attribute vec2 leafCoordinates; varying vec2 depthLeaf; uniform float groveSeason;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ndepthLeaf=leafCoordinates; if(groveSeason==3. && isBlossom==4.)transformed=vec3(0.);'+seatRoots);
      shader.fragmentShader=canopySampling+'\nvarying vec2 depthLeaf;\n'+(shader.fragmentShader??'').replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif(depthLeaf.y>=8. && readCanopy(depthLeaf).b<.36) discard;');
    };
    crownDepth.customProgramCacheKey=()=>'coast-seasonal-crown-depth-2';
  }
  let barkMap;
  if(harborLife){
    barkMap=keep(new T.TextureLoader().load(new URL('./surfaces/strand-bark.webp',import.meta.url).href));
    barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;
  }
  foliage.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{groveTime:clock,groveBreeze:breeze,groveBloom:bloom});
    shader.vertexShader='attribute float bladeFlex; attribute float isBlossom; uniform float groveTime; uniform float groveBloom; uniform vec2 groveBreeze;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 centre=instanceMatrix[3].xyz;
      float phase=groveTime*1.24+centre.x*.010+centre.z*.008;
      float gust=.52*sin(phase+.6*sin(phase*.23))+.26*sin(phase*2.17+position.z*3.)+.2;
      vec2 localWind=vec2(dot(normalize(instanceMatrix[0].xz),groveBreeze),dot(normalize(instanceMatrix[2].xz),groveBreeze));
      transformed.xz+=bladeFlex*gust*localWind;
      if(isBlossom==1. && groveBloom<.5)transformed=vec3(0.);
    `);
    if(harborLife){
      Object.assign(shader.uniforms,{groveLeafSun:leafSun,groveLeafLight:leafLight,groveBark:{value:barkMap},groveSeason:growth});
      if(living)Object.assign(shader.uniforms,{strandFlowering:flowering,strandWeather:dampAndSnow,strandCanopy:{value:canopyMap}});
      shader.vertexShader=(living?'attribute float rootSink; uniform float strandFlowering; uniform vec2 strandWeather;\n':'')+'attribute vec2 leafCoordinates; varying vec2 leafVeins; varying vec2 crownLight; uniform vec3 groveLeafSun; uniform float groveSeason;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          // Salt-tolerant trees keep a green core. Exposed shoots and dune
          // grasses flush in spring, weather in autumn and thin in winter.
          if(isBlossom>=2. && isBlossom<=5.){
            if(groveSeason==3. && isBlossom==4.)transformed=vec3(0.);
            #ifdef USE_COLOR
              if(groveSeason==0.)vColor.rgb=mix(vColor.rgb,vec3(.38,.45,.13),.24);
              if(groveSeason>=2.)vColor.rgb*=vec3(1.17,.92,.76);
            #endif
          }
          if(isBlossom==5. && groveSeason==2.){
            #ifdef USE_COLOR
              vColor.rgb*=vec3(1.18,.84,.66);
            #endif
          }
          ${living?`
          ${seatRoots}
          // The foliage, bud, flower and late seed case belong to the same runner.
          if((isBlossom==6. && strandFlowering<.5) ||
             (isBlossom==7. && (strandFlowering>.5 || groveSeason>=2.)) ||
             (isBlossom==8. && groveSeason!=2.) || (isBlossom==9. && groveSeason==3.) ||
             (isBlossom==10. && groveSeason!=1.))transformed=vec3(0.);
          #ifdef USE_COLOR
            if(leafCoordinates.x>=0. || isBlossom==9.){
              vColor.rgb*=mix(vec3(1.),vec3(.72,.82,.75),strandWeather.x);
              float sky=clamp(dot(normalize(mat3(instanceMatrix)*normal),vec3(0.,1.,0.)),0.,1.);
              float top=smoothstep(.42,.89,position.y)*smoothstep(.37,.88,sky);
              vColor.rgb=mix(vColor.rgb,vec3(.72,.77,.71),.58*strandWeather.y*top);
            }
          #endif`:''}
          leafVeins=leafCoordinates;
          crownLight=vec2(.75,0.);
          float treeHeight=instanceMatrix[1][1];
          if(leafCoordinates.x>=0. && treeHeight>115.){
            // Work at the crown's scale: outer shoots see open sky and the
            // side exposed to the actual sun catches light ahead of the core.
            vec3 arm=mat3(instanceMatrix)*vec3(position.x,(position.y-.70)*.88,position.z)/treeHeight;
            crownLight.x=clamp(.12+1.36*length(arm.xz)+.61*arm.y,0.,1.);
            crownLight.y=smoothstep(-.16,.33,dot(arm,groveLeafSun));
          }${living?` else if(leafCoordinates.x<=-2. && treeHeight>115.){
            // Bark shares this varying with leaves. Both LODs use the same
            // tree anchor, so a stem keeps its salt exposure and growth scars.
            crownLight=vec2(clamp(position.y,0.,1.),fract(dot(instanceMatrix[3].xz,vec2(.1732,.0471))));
          }`:''}`);
      shader.fragmentShader=(living?canopySampling:'')+'varying vec2 leafVeins; varying vec2 crownLight; uniform vec3 groveLeafSun; uniform float groveLeafLight; uniform sampler2D groveBark;\n'+(living?'uniform vec2 strandWeather;\n':'')+shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float barkRelief=0.;
        ${living?`if(leafVeins.y>=8.){
          vec3 sprig=readCanopy(leafVeins);
          if(sprig.b<.36)discard;
          diffuseColor.rgb*=mix(.63,1.41,sprig.r)*mix(.78,1.11,crownLight.x);
          diffuseColor.rgb+=vec3(.027,.030,.009)*smoothstep(.55,.76,sprig.g);
        }else`:''} if(leafVeins.x>=0.){
          float axis=abs(leafVeins.y), u=leafVeins.x;
          float midrib=1.-smoothstep(.008,.048,axis);
          float sideVein=abs(fract(u*8.-axis*(.55+.16*u)+sin(5.*u)*.12)-.5);
          float veins=(1.-smoothstep(.015,.09,sideVein))*(1.-axis)*smoothstep(.01,.15,axis);
          float margin=smoothstep(.51,.96,axis), tip=smoothstep(.58,1.,u);
          diffuseColor.rgb*=.76+.19*margin+.14*tip+.05*sin(u*12.+axis*4.);
          diffuseColor.rgb+=vec3(.062,.061,.015)*(midrib+.44*veins);
          diffuseColor.rgb*=mix(.73,1.09,crownLight.x);
        } else if(leafVeins.x<=-2.){
          bool palmStem=leafVeins.x<=-16.;
          float around=-leafVeins.x-(palmStem?16.:2.);
          vec2 tissueUV=vec2(around,leafVeins.y);
          ${living?`tissueUV+=vec2(crownLight.y,.73*crownLight.y);
          tissueUV.x+=.054*sin(leafVeins.y*5.+crownLight.y*6.2832);
          `:''}
          vec3 tissue=texture2D(groveBark,tissueUV).rgb;
          float fibre=palmStem?tissue.r:tissue.g;
          diffuseColor.rgb*=.49+.99*fibre;
          barkRelief=(fibre-.5)*(palmStem?1.25:2.40);
          float salt=smoothstep(.59,.83,tissue.b)*(palmStem?.16:.25);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.27,.16),salt);
          if(palmStem){
            // Leaf bases leave fine, irregular scars. Filter their width out
            // towards the horizon instead of layering dark polygons on a trunk.
            float height=leafVeins.y;
            ${living?`// Leaf bases leave overlapping scallops. Older scars open into
            // narrow fibre bundles, while a salt-bleached upper shaft stays light.
            float turn=around*6.2831853+crownLight.y*6.2831853;
            float node=height*(5.0+.66*crownLight.y)+.23*sin(height*3.9+turn)
              +.17*sin(turn*2.-height*3.2)+.20*(tissue.b-.5);
            float width=max(.024,.73*fwidth(node));
            float band=fract(node+.5)-.5;
            float scar=1.-smoothstep(.023,.023+width,abs(band));
            float heel=1.-smoothstep(.045,.18+width,abs(band+.10));
            float broken=smoothstep(.18,.65,tissue.b+.16*sin(turn+height*7.));
            float resolved=1.-smoothstep(.13,.52,width);
            diffuseColor.rgb*=1.+(.21*heel-.36*scar)*broken*resolved;
            barkRelief+=(.71*heel-.84*scar)*broken*resolved;
            `:`float node=height*5.3+.24*sin(height*4.6)+.09*sin(around*6.2832+height*1.7)+.05*tissue.g;
            float width=max(.018,.70*fwidth(node));
            float scar=1.-smoothstep(.014,.014+width,abs(fract(node+.5)-.5));
            float lip=1.-smoothstep(.024,.024+width,abs(fract(node+.54)-.5));
            diffuseColor.rgb*=1.+(.10*lip-.24*scar)*(1.-smoothstep(.12,.49,width));`}
          }
          ${living?`float collar=1.-smoothstep(.022,.162,crownLight.x+.025*(tissue.g-.5));
          // Wind and wet sand scour the exposed fibres while moss gathers
          // between the ribs on the sheltered foot of a woody tree.
          float fleck=smoothstep(.43,.71,tissue.b)*smoothstep(.41,.68,tissue.g);
          float foot=1.-smoothstep(.09,.38,crownLight.x);
          float scarLight=smoothstep(.38,.74,tissue.r);
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.27,1.16,.99),foot*scarLight*(palmStem?.57:.26));
          float damp=(.30+.48*collar)*strandWeather.x;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.68,.64),damp);
          diffuseColor.rgb*=1.-.17*collar*(.52+.48*tissue.b);
          if(!palmStem){
            // Salt-tolerant crusts settle in patches between vertical fissures.
            // No additional map or overlaid detail geometry is required.
            float crust=smoothstep(.60,.80,tissue.b)*(1.-smoothstep(.58,.77,tissue.g));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.251,.269,.172),crust*.54);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.113,.146,.065),foot*fleck*(.34+.27*strandWeather.x));
            barkRelief+=(crust*.32+foot*fleck*.28);
            // The old branch wound is on the bole itself. The same wood grain
            // continues across its callused edge; short roots and lateral
            // sticks have a different growth length and never inherit it.
            float shaft=1.-smoothstep(.10,.32,abs(leafVeins.y-(crownLight.x+.04)*3.7));
            float h=(crownLight.x-.29-.36*crownLight.y)/.059;
            float arc=(fract(around*.5+crownLight.y*.81+.16)-.5)/.092;
            float radius=length(vec2(arc+.17*h,h))+.09*(tissue.g-.5);
            float knot=shaft*(1.-smoothstep(.43,.80,radius));
            float callus=shaft*(1.-smoothstep(.06,.34,abs(radius-.91)));
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.49,.42),knot);
            diffuseColor.rgb*=1.+callus*(.07+.14*smoothstep(-1.,.35,h));
            barkRelief+=callus*1.05-knot*.72;
          }`:''}
        }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        // A shallow height field catches grazing evening light. Derivatives
        // use world-sized view vectors, so distant mip levels flatten naturally.
        if(leafVeins.x<=-2.){
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec3 s=cross(dy,normal),t=cross(normal,dx);
          float det=dot(dx,s);
          if(abs(det)>1.e-6){
            vec3 relief=(s*dFdx(barkRelief)+t*dFdy(barkRelief))/det;
            // Limit microrelief to a gentle angular deviation even when the
            // camera passes inches from the trunk on a low-resolution screen.
            normal=normalize(normal-relief*min(${living?'1.74,.23':'.30,.13'}/max(.0001,length(relief))));
          }
        }`).replace('#include <lights_fragment_end>',  `#include <lights_fragment_end>
        if(leafVeins.x>=0.){
          float through=max(0.,-dot(normal,mat3(viewMatrix)*groveLeafSun));
          float rim=crownLight.y*(.25+.75*crownLight.x);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*groveLeafLight*
            (through*vec3(.55,.48,.13)+rim*vec3(.52,.31,.075));
        }`);
      if(living){
        // A palm across the eye-to-player segment must clear as a single
        // stem. Cutting a disc out of the middle leaves an apparent floating
        // log and a stump. Sprays outside that stem still clear locally.
        shader.uniforms.strandSight=sight;shader.uniforms.shoreBoughOpening=boughOpening;
        shader.vertexShader='varying vec3 strandView; varying float stemOpening; uniform vec4 strandSight; uniform float shoreBoughOpening; attribute float shoreBough;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`#include <project_vertex>
          strandView=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition;
          stemOpening=-1.;
          if(rootSink>=0. && strandSight.w>1.){
            vec3 foot=(modelMatrix*instanceMatrix[3]).xyz-cameraPosition;
            vec3 ray=strandSight.xyz*strandSight.w;
            float height=instanceMatrix[1][1];
            // Compare the actual shaft at traveller height. Broadleaf forks
            // lean far less at this height than at their terminal growth.
            vec2 shaft=foot.xz+mat2(instanceMatrix[0].xz,instanceMatrix[2].xz)*vec2(.020,-.008);
            float along=dot(shaft,ray.xz)/max(dot(ray.xz,ray.xz),1.);
            float t=clamp(along,0.,1.);
            float clearance=length(shaft-t*ray.xz);
            float atHeight=t*ray.y-foot.y;
            float radius=mix(57.,32.,t)+height*.042;
            float between=smoothstep(-.10,.03,along)*(1.-smoothstep(.92,1.07,along));
            float level=smoothstep(-19.,9.,atHeight)*(1.-smoothstep(height*.92,height*1.15,atHeight));
            stemOpening=max((1.-smoothstep(radius*.72,radius,clearance))*between*level,shoreBough*shoreBoughOpening);
            // In a crowded stand the walking camera may move its near
            // plane far beyond the eye to remove another obstacle. Keep
            // physically visible stems standing beside that sightline.
            float walkNear=projectionMatrix[3][2]/(projectionMatrix[2][2]-1.);
            if(walkNear>20.01 && gl_Position.w>0.)
              gl_Position.z=max(gl_Position.z,-gl_Position.w+.0002);
          }`);
        shader.fragmentShader='varying vec3 strandView; varying float stemOpening; uniform vec4 strandSight;\n'+shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          float opening=max(0.,stemOpening);
          if(stemOpening<0. || leafVeins.x>=0.){
            float span=dot(strandView,strandSight.xyz);
            if(span>0. && span<strandSight.w-12.){
              float width=mix(79.,38.,clamp(span/max(1.,strandSight.w),0.,1.));
              float radial=max(0.,dot(strandView,strandView)-span*span);
              opening=max(opening,1.-smoothstep(width*width*.35,width*width,radial));
              opening=max(opening,1.-smoothstep(22.,64.,length(strandView)));
            }
          }
          if(opening>0.){
            float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
            if(grain<opening)discard;
          }`);
      }
    }
  };
  // All geometry uses one shared material. Leaf folds, bark scars and growth tips
  // have their own vertex colors, so close up the same plant is shaded on both sides.
  function model() {
    const xyz=[],rgb=[],flex=[],blossom=[],leafUV=[],surfaceNormals=[],indices=[];
    const smoothVertices=new WeakMap(),color=new T.Color();
    function face(a,b,c,tint,weight=0,flower=0) {
      color.set(tint);
      for(const p of [a,b,c]){
        // Wrap seams retain their own UV. Surfaced bark and leaf vertices are
        // shared across faces. Untagged leaves retain their folded edges.
        if(harborLife){
          const previous=p[7] && smoothVertices.get(p);
          if(previous!==undefined){indices.push(previous);continue;}
          const index=xyz.length/3;indices.push(index);
          if(p[7]){smoothVertices.set(p,index);surfaceNormals.push([xyz.length,p[7]]);}
          leafUV.push(p[4]??-1,p[5]??0);
        }
        xyz.push(p[0],p[1],p[2]);
        const shade=harborLife?(p[6]??1):1;
        rgb.push(color.r*shade,color.g*shade,color.b*shade);
        flex.push(p[3]??weight);blossom.push(flower);
      }
    }
    let boughStart=-1;
    function markBough(){boughStart=xyz.length/3;}
    function finish(){
      const g=new T.BufferGeometry();
      if(boughStart>=0){
        const mask=new Uint8Array(xyz.length/3);mask.fill(1,boughStart);
        g.setAttribute('shoreBough',new T.Uint8BufferAttribute(mask,1));
      }
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      if(harborLife){
        if(indices.length>xyz.length/3)g.setIndex(indices);
        g.setAttribute('color',new T.Uint8BufferAttribute(rgb.map(v=>Math.round(255*Math.min(1,v))),3,true));
        g.setAttribute('bladeFlex',new T.Uint16BufferAttribute(flex.map(v=>Math.round(v*65535)),1,true));
        g.setAttribute('isBlossom',new T.Uint8BufferAttribute(blossom,1));
        g.setAttribute('leafCoordinates',new T.Float16BufferAttribute(leafUV.map(T.DataUtils.toHalfFloat),2));
      }else{
        g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        g.setAttribute('bladeFlex',new T.Float32BufferAttribute(flex,1));
        g.setAttribute('isBlossom',new T.Float32BufferAttribute(blossom,1));
      }
      g.computeVertexNormals();
      if(harborLife){
        // Instanced foliage uses normalized normals. Preserve signed direction
        // and the zeros on degenerate tips without storing a float per axis.
        const original=g.getAttribute('normal').array;
        for(const [offset,vector] of surfaceNormals)vector.toArray(original,offset);
        const normal=new Int16Array(original.length);
        for(let i=0;i<normal.length;i++)normal[i]=Math.round(32767*original[i]);
        g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
      }
      g.computeBoundingSphere();return keep(g);
    }
    return {face,finish,markBough};
  }
  function palm(seed,far) {
    const {face,finish}=model(), rootTips=[];
    const bend=harborLife?[.108,-.126,.162][seed]:.087+seed*.011;
    const drift=harborLife?[.048,.083,-.038][seed]:0;
    const axisAt=t=>{
      const growth=Math.max(0,t),lean=growth*growth*(3-2*growth);
      return [bend*lean+Math.sin(growth*Math.PI)*(seed===1?-.045:.032),
        drift*growth*growth-.036*Math.sin(growth*Math.PI)];
    };
    if(harborLife){
      const stations=far?[-.035,.02,.14,.35,.60,.82,1]:[-.035,.006,.026,.065,.14,.25,.40,.57,.72,.84,.94,1];
      const knots=stations.map(t=>{
        const growth=Math.max(0,t),[x,z]=axisAt(t);
        const radius=(.034-.015*growth+.018*Math.exp(-growth*14))*(1+.047*Math.sin(growth*8+seed));
        return [x,t,z,radius];
      });
      barkSweep(T,face,knots,{sides:far?8:13,palm:true,root:.021,phase:seed+.43,color:'#93836e',footRing:living?rootTips:null});
    }else{
      // Legacy silhouette used by the earlier panorama.
      const count=far?7:10, stations=far?[0,.1,.45,.8,1]:[0,.045,.12,.22,.34,.46,.58,.7,.81,.90,.96,1];
      let last;
      for(let k=0;k<stations.length;k++){
        const t=stations[k], ring=[];
        for(let j=0;j<count;j++){
          const a=tau*j/count, radius=(.037-.019*t+.019*(1-t)**11)*(.97+.04*Math.cos(a*3+seed));
          ring.push([bend*t*t+Math.cos(a)*radius,t,Math.sin(a)*radius,0,-16-j/count*3,t*2.2]);
        }
        if(last)for(let j=0;j<count;j++){
          const q=(j+1)%count, bark=['#7c6b52','#8d7859','#9d8969','#947f60'][(j+seed)%4];
          face(last[j],ring[j],ring[q],bark);face(last[j],ring[q],last[q],bark);
          if(!far && k>1 && k<stations.length-1){
            const line=(i)=>[ring[i][0]+.001*Math.cos(i*tau/count),ring[i][1]-.003,ring[i][2]+.001*Math.sin(i*tau/count)];
            face(line(j),ring[j],ring[q],'#6d604c');
            face(line(j),ring[q],line(q),'#6d604c');
          }
        }
        last=ring;
      }
    }
    if(living && !far){
      // Small adventitious roots crowd the windward side of the foot.
      // The visible portion grows from the collar and travels below sand;
      // palm roots are fibrous and never form broad mangrove stilts.
      for(let j=0;j<5;j++){
        const a=j*2.39996+seed+.17*Math.sin(j*2.7+seed),co=Math.cos(a),si=Math.sin(a);
        const reach=.064+.016*Math.cos(a-seed),birth=.042+.016*Math.sin(j*1.31+seed);
        const tube=(r,y,splay,radius)=>[co*r-si*splay,y,si*r+co*splay,radius];
        barkSweep(T,face,[tube(.038,birth,0,.0063),tube(.051,birth*.45,.002,.0067),
          tube(reach,.004,.004,.0046),tube(reach+.009,-.074,.009,.0015)],
          {sides:4,phase:a,color:j%3===0?'#9a7960':'#897360',rootTips});
      }
    }
    if(harborLife && !far){
      for(let j=0;j<11;j++){
        const a=j*2.39996+seed,ca=Math.cos(a),sa=Math.sin(a);
        const h=.88+.104*j/10,stub=.023+.012*Math.sin(a*3);
        const shell=(t,width)=>{
          const r=.018+stub*t*t,w=width*(1-.55*t)*.012;
          const y=h+.048*t+.009*t*t,[x,z]=axisAt(Math.min(1,y));
          return [x+ca*r-sa*w,y,z+sa*r+ca*w,0,-1,0,.82+.18*t];
        };
        const tone=j<5?'#94816b':j<8?'#988c69':'#9b9b6c';
        face(shell(0,-1),shell(.55,-.8),shell(0,1),tone);
        face(shell(.55,-.8),shell(.6,.8),shell(0,1),tone);
        face(shell(.55,-.8),shell(1,.06),shell(.6,.8),tone);
      }
    }
    const fans=harborLife?(far?9:13):(far?8:11), steps=far?3:8;
    for(let f=0;f<fans;f++){
      const a=f*2.39996+seed*.66, ca=Math.cos(a), sa=Math.sin(a);
      const young=living && (f===1 || f===fans-3),rise=young?(f===1?.31:.20):0;
      const old=living && (f+seed)%5===2;
      const droop=((f%4===1?.25:f%3===0?.17:.105)+(harborLife?.055*Math.cos(f+seed):0))*
        (young?.22:old?1.36:1),height=.09+.045*(f%3);
      const length=(.34+.06*(f%3))*(harborLife?1.12+.095*Math.sin(1.4*f+seed):1);
      function point(t,width=0,low=0) {
        const axis=length*t*(young?.70:1);
        const sideways=.020*t*t*Math.sin(a*2)+(living?.032*t*t*t*Math.sin(1.4*f+seed):0);
        return [bend+ca*axis-sa*(width+sideways),1+height*Math.sin(t*Math.PI)+rise*t-droop*t*t-low,
          drift+sa*axis+ca*(width+sideways),t*t*.012];
      }
      const lastSeason=harborLife && f===(4+seed*3)%fans;
      const light=young?'#91ad60':lastSeason?'#96985d':['#739d56','#578c4e','#90ad59','#5b9353'][(f+seed)%4];
      const dark=young?'#658b4c':lastSeason?'#7c8150':['#477b46','#356f49','#72934c','#3f7543'][(f+seed)%4];
      if(living){
        // The folded bed bends twice across its width. The rachis arches
        // towards the light while older pinnae hang far below its outside edge.
        const breadth=(young?.050:.089)*(old?1.14:1.0),twist=.29*Math.sin(f*1.83+seed);
        function bed(t,q){
          const spread=breadth*(.51+.53*Math.sin((.05+.91*t)*Math.PI));
          const lancet=spread*q,fold=Math.abs(q)**1.48;
          const v=point(t,lancet,spread*(fold*(young?.46:old?1.13:.82)+twist*q*t));
          v[3]=.013*t*t+.002*fold*t;v[6]=.80+.13*t+.07*Math.abs(q);return v;
        }
        canopySpray(T,face,bed,far?3:7,(f+seed)%2,light);
        continue;
      }
      for(let i=0;i<steps;i++){
        const t=i/steps, end=(i+1)/steps, w=.0045*(1-.8*t);
        face(point(t,-w),point(t,w),point(end,w*.6),'#91a166');
        face(point(t,-w),point(end,w*.6),point(end,-w*.6),'#829564');
        for(const s of [-1,1]){
          const span=(far?.066:.074)*Math.sin((t*.85+.09)*Math.PI)*(1+.08*Math.sin(f+i));
          const start=point(t,s*w);
          if(harborLife && !far){
            // Each pinna has a curved leading rib and a trailing edge folded
            // underneath. Its base meets the rachis as the crown moves.
            const step=1/steps;
            const heel=point(t+step*.43,s*w);
            const keel=point(t+step*.36,s*span*.54,.006+.009*t);
            const rim=point(t+step*.92,s*span*.43,.016+.010*t);
            const end=point(t+step*1.29,s*span,.031+.051*t);
            for(const [p,u,v] of [[start,0,0],[heel,.06,1],[keel,.51,0],[rim,.49,1],[end,1,0]]){p[4]=u;p[5]=v;}
            face(start,keel,heel,dark);face(keel,rim,heel,light);face(keel,end,rim,light);
            continue;
          }
          const back=point(end+.016,s*w),ridge=point(t+.073,s*span*.54,.013);
          const tip=point(end+.084,s*span,.045+.024*t);
          if(harborLife){
            for(const [p,u,v] of [[start,0,0],[back,.18,1],[ridge,.52,0],[tip,1,0]]){p[4]=u;p[5]=v;}
            face(start,ridge,back,dark);face(ridge,tip,back,light);
          }else{
            face(start,ridge,tip,light);face(ridge,back,tip,dark);
          }
        }
      }
    }
    const g=finish();if(rootTips.length)g.userData.rootTips=rootTips;return g;
  }
  // Broadleaf sea laurels frame the old market. Each leaf pair grows from
  // a real branch; large close-up boughs make shade above the walking lane.
  function laurel(far,marketBough=false) {
    const {face,finish,markBough}=model(),rootTips=[],branchLines=[];
    function limb(a,b,r0,r1,sides=7) {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2], len=Math.hypot(dx,dy,dz);
      const across=Math.hypot(dx,dz)||1;
      const u=[dz/across,0,-dx/across],v=[-dx*dy/(across*len),across/len,-dz*dy/(across*len)];
      function point(p,r,k){
        const angle=k*tau/sides;
        const ridge=1+.047*Math.sin(3*angle+p[1]*1.7)+.026*Math.cos(5*angle+p[2]);
        const xyz=p.map((c,j)=>c+r*ridge*(u[j]*Math.cos(angle)+v[j]*Math.sin(angle)));
        // Keep the bark periodic at the seam, and scaled with branch radius.
        return [...xyz,0,-2-k/sides*Math.max(1,Math.round(r0*34)),(p[1]+p[0]*.55+p[2]*.26)*3.8];
      }
      for(let k=0;k<sides;k++) {
        const l=point(a,r0,k),r=point(a,r0,k+1),h=point(b,r1,k),i=point(b,r1,k+1);
        const tone=['#81705a','#8f7c60','#8c765e','#968267'][k%4];
        face(l,h,r,tone);face(h,i,r,tone);
      }
    }
    function leaves(cx,cy,cz,phase,size=1) {
      if(living){
        // On each terminal bough two older sprays shelter below the sun side,
        // while a younger pair rises into the open sky. All start at the joint.
        for(let j=0;j<(far?3:4);j++){
          const a=phase+j*2.39996+.31*Math.sin(phase*1.9+j),co=Math.cos(a),si=Math.sin(a);
          const u=.5+.5*Math.sin(phase*2.03+j*1.71),reach=(.185+.094*u)*size;
          const width=(.046+.016*u)*size,lift=reach*(j===2?.82:.18+.4*Math.cos(a+phase));
          const roll=.68*Math.sin(a*2.+j+.5),fall=.034*(1+u);
          const tint=['#678346','#819743','#607c46','#96a35b'][(j+Math.floor((phase+18)*3))%4];
          function bed(t,q){
            const side=q*width*(.65+.35*Math.sin(Math.PI*t)),along=reach*t;
            const lateral=side+.04*reach*Math.sin(t*Math.PI)*Math.sin(phase);
            return [cx+co*along-si*lateral,cy+lift*t+reach*.26*Math.sin(Math.PI*t)-fall*t*t+roll*side*t-.26*Math.abs(side),
              cz+si*along+co*lateral,.001+t*t*.007,0,0,.75+.21*t+.035*q];
          }
          canopySpray(T,face,bed,far?1:4,2+(j%2),tint,j===2?4:2);
        }
        return;
      }
      const tones=marketBough?['#69944c','#a3b855','#769646','#487b4b','#8ba14b']:['#768d46','#698949','#8b9e4b','#587744','#80943e'];
      const n=far?6:marketBough?18:15;
      // Three woody shoots carry the alternating leaves. The leaf bases and
      // tapered shoots share the same coordinates at both viewing distances.
      const shoots=Array.from({length:3},(_,i)=>{
        const yaw=phase+i*tau/3, length=(.19+.025*Math.sin(phase+i))*size;
        const end=[cx+Math.cos(yaw)*length,cy+.05+.045*Math.cos(yaw),cz+Math.sin(yaw)*length];
        // On the distant LOD these subpixel shoots sit inside the paired
        // leaf silhouettes. The carrying boughs are still drawn at both ranges.
        if(!far)limb([cx,cy,cz],end,.0047,.0015,3);
        return {yaw,end};
      });
      for(let k=0;k<n;k++){
        const shoot=shoots[k%3], rank=Math.floor(k/3), fraction=(rank+.75)/(n/3);
        const x=cx+(shoot.end[0]-cx)*fraction, y=cy+(shoot.end[1]-cy)*fraction;
        const z=cz+(shoot.end[2]-cz)*fraction;
        const d=shoot.yaw+(rank%2?1:-1)*(.93+.31*Math.sin(k+phase));
        const co=Math.cos(d),si=Math.sin(d);
        const len=(far?.124:marketBough?.077:.076)*size*(1+.21*Math.sin(k+phase)),w=len*(marketBough?.28:.33),flex=.003;
        const age=(rank+k)%4===0?4:2;
        const a=[x,y,z,flex], l=[x+len*co*.48-w*si,y+.009,z+len*si*.48+w*co,flex],
          h=[x+len*co*.48,y+.024,z+len*si*.48,flex],right=[x+len*co*.48+w*si,y+.006,z+len*si*.48-w*co,flex],
          tip=[x+len*co,y-.014,z+len*si,flex*2];
        if(!far){
          // A leaf on a low branch hangs under its own weight. Outer buds
          // unfold towards the light. Each whorl has a different plane;
          // the overlap remains legible from the side and from underneath.
          const loose=.5+.5*Math.sin(k*2.21+phase*.94);
          const reach=rank/(n/3-1),young=rank===n/3-1 && loose>.38;
          const lift=(young?.62:.15)-.96*loose;
          const roll=.34+.64*Math.cos(phase*.93+k*1.62);
          const stemShade=.69+.12*reach;
          const paint=young?(loose>.70?'#b2aa60':'#ada76b'):tones[(k+Math.floor(phase*8+36))%5];
          function edge(t,width){
            const arc=len*(.24*Math.sin(t*Math.PI)+lift*t);
            const camber=Math.abs(width)*(.29+.21*t);
            const p=[x+len*co*t-si*width,y+arc+width*roll*t-camber,
              z+len*si*t+co*width,flex*t,t,width/w,stemShade+.27*t+.075*width/w];
            if(!marketBough){
              // The curved blade shares its outline between triangles. Its
              // radial camber changes sign gently at the central vein.
              const rise=len*(.24*Math.PI*Math.cos(t*Math.PI)+lift)+width*roll-.21*Math.abs(width);
              const slope=roll*t-Math.sign(width)*(.29+.21*t);
              p[7]=new T.Vector3(-si,slope,co).cross(new T.Vector3(len*co,rise,len*si)).normalize();
            }
            return p;
          }
          const steps=[0,.30,.68,1];
          const section=steps.map(t=>{
            const wide=w*Math.sin(t*Math.PI)**.78;
            return [edge(t,-wide),edge(t,0),edge(t,wide)];
          });
          for(let j=1;j<section.length;j++){
            const b=section[j-1],e=section[j];
            if(j>1){face(b[0],b[1],e[0],paint,0,age);face(b[1],b[2],e[2],paint,0,age);}
            if(j<section.length-1){face(b[1],e[1],e[0],paint,0,age);face(b[1],e[2],e[1],paint,0,age);}
          }
          continue;
        }
        // Far crowns retain the folded centre and an olive-coloured edge.
        for(const [point,u,v] of [[a,0,0],[l,.48,1],[h,.48,0],[right,.48,-1],[tip,1,0]]){
          point[4]=u;point[5]=v;point[6]=.63+.36*u+.08*v;
        }
        if(far){face(a,l,tip,tones[k%5],0,age);face(a,tip,right,tones[k%5],0,age);continue;}
        face(a,h,l,tones[k%5],0,age);face(h,tip,l,tones[k%5],0,age);
        face(a,right,h,tones[k%5],0,age);face(h,right,tip,tones[k%5],0,age);
      }
    }
    const crotch=[.031,.55,-.013],fork=[-.02,.78,.014];
    const leader=[fork[0]-.018,1.02,fork[2]+.032];
    // One continuous bole from its root flares to the terminal bud. Rings
    // sample a *shared* surface at each change of curvature; branch breezes
    // cannot open gaps between cylinders.
    const centreline=[[0,living?-.040:-.015,0,.063],[.006,.055,-.003,.055],[.017,.22,-.012,.047],
      [.032,.42,-.02,.048],[...crotch,.044],[.011,.65,-.001,.035],[...fork,.026],
      [-.032,.9,.031,.014],[...leader,.004]];
    barkSweep(T,face,centreline,{sides:far?8:13,root:.043,phase:.68,fluted:living,color:'#8d7b66',footRing:living?rootTips:null});
    if(!far){
      for(let j=0;j<5;j++){
        const angle=.7+j*2.39996,co=Math.cos(angle),si=Math.sin(angle);
        const toe=.12+.018*Math.cos(2*angle);
        const root=[[.027*co,.081,.027*si,.030],[.049*co,.036,.049*si,.028],
          [.078*co-.007*si,.005,.078*si+.007*co,.019],[toe*co-.016*si,-.040,toe*si+.016*co,.006]];
        barkSweep(T,face,root,{sides:6,phase:angle,color:'#897860',rootTips:living?rootTips:null});
      }
    }
    if(!marketBough && !living){
      // A secondary leader hugs the bole at eye level, then branches into
      // smaller leaves at the canopy edge. Its toes share the old root socket.
      const low=[[.015,.24,-.008,.023],[.028,.39,-.019,.020],[.065,.54,-.042,.016],
        [.110,.65,-.070,.012],[.159,.75,-.102,.005]];
      barkSweep(T,face,low,{sides:far?5:7,subdivisions:far?1:2,phase:1.4});
      leaves(.159,.75,-.102,2.42,.69);
      const spur=[.201,.71,-.044];
      barkSweep(T,face,[[...low[2].slice(0,3),.013],[.13,.62,-.036,.009],[...spur,.004]],
        {sides:far?4:6,phase:.4});
      leaves(...spur,.47,.69);
    }
    if(living && !marketBough){
      const trunk=new T.CatmullRomCurve3(centreline.map(([x,y,z])=>new T.Vector3(x,y,z)));
      const centreAt=y=>{
        let lo=0,hi=1;
        for(let i=0;i<12;i++){
          const mid=(lo+hi)*.5;
          if(trunk.getPoint(mid).y<y)lo=mid;else hi=mid;
        }
        return trunk.getPoint((lo+hi)*.5).toArray();
      };
      coastalLaurelFrame((knots,sides,phase)=>barkSweep(T,face,knots,{sides,phase,fluted:true,color:'#8c7c67'}),leaves,centreAt,far);
    }else for(let b=0;b<(marketBough?8:7);b++){
      const a=2.39996*b, r=.16+.14*(b%3)/2,parent=b%2?fork:crotch;
      const arm=[Math.cos(a)*r,parent[1]+.09+.044*Math.sin(b*1.5),Math.sin(a)*r];
      const forward=a+.42*Math.sin(b*1.92),out=.069+.044*Math.cos(b*.72);
      const high=[arm[0]+out*Math.cos(forward),arm[1]+.088+.049*Math.cos(b*1.83),arm[2]+out*Math.sin(forward)];
      // A bough rises out of the collar, sweeps sideways and then turns
      // skyward at its woody tip. None meet as separate capped blocks.
      const collar=[parent[0]*.76+arm[0]*.24,parent[1]+.051,parent[2]*.76+arm[2]*.24];
      const elbow=[parent[0]*.39+arm[0]*.61,parent[1]*.37+arm[1]*.63+.043*Math.cos(a),parent[2]*.39+arm[2]*.61];
      barkSweep(T,face,[[...parent,.029],[...collar,.025],[...elbow,.020],[...arm,.014],[...high,.007]],
        {sides:far?5:8,subdivisions:far?1:2,phase:b});
      leaves(high[0],high[1],high[2],a);
      if(!far && b%2===0){
        const side=[arm[0]+.095*Math.cos(a+1.4),arm[1]+.095,arm[2]+.095*Math.sin(a+1.4)];
        limb(arm,side,.010,.003);leaves(side[0],side[1],side[2],a+2);
      }
    }
    leaves(...leader,1);
    if(marketBough){
      // An old sea laurel has grown outward over the lane. Every leaf cluster
      // is attached to a tapered bough; this silhouette is shared by both LODs.
      if(living)markBough();
      const sweep=[crotch,[-.16,.50,.038],[-.32,.55,.09],[-.46,.57,.14],[-.63,.59,.205]];
      barkSweep(T,face,sweep.map((p,i)=>[...p,.035-i*.0062]),{sides:far?6:9,subdivisions:far?1:2,phase:1.7});
      for(let j=1;j<sweep.length;j++){
        const joint=sweep[j];
        if(living && !far)branchLines.push([sweep[j-1],joint]);
        for(const direction of [-1,1]){
          const lateral=[joint[0]-.048,joint[1]+.035,joint[2]+.083*direction];
          const tip=[lateral[0]-.073,lateral[1]+.045,lateral[2]+.057*direction];
          limb(joint,lateral,.012,.007);limb(lateral,tip,.007,.002);
          const hanging=[tip[0]-.035,tip[1]-.078,tip[2]+.009*direction];
          if(living && !far)branchLines.push([joint,lateral],[lateral,tip],[tip,hanging]);
          limb(tip,hanging,.0035,.002,4);leaves(...hanging,j+direction);
        }
      }
    }
    const g=finish();
    if(rootTips.length)g.userData.rootTips=rootTips;
    if(branchLines.length)g.userData.branchLines=branchLines;
    return g;
  }
  function beachLily() {
    const {face,finish}=model();
    // Arched straps turn in the wind and bleach at the tip. The central fan
    // is compact; the older outer leaves curl down towards the sand.
    for(let i=0;i<9;i++) {
      const a=i*2.39996,co=Math.cos(a),si=Math.sin(a),radius=.042*(i%3);
      const len=.50+.23*(i%3),h=.36+.24*Math.cos(i*.67),twist=.82*Math.sin(2*a);
      const tone=['#628836','#668f47','#9bac57','#739343'][i%4];
      function edge(t,sg){
        const wave=Math.sin(Math.PI*t),width=.065*wave*sg;
        const sweep=.21*t*t*Math.sin(a*2),arc=h*Math.sin(Math.PI*(.67+.13*(i%3))*t);
        return [co*(radius+t*len)-si*(width+sweep),arc+wave*.038*(1-Math.abs(sg))+width*t*twist,
          si*(radius+t*len)+co*(width+sweep),.025*t*t,t,sg,.47+.53*t+.09*sg];
      }
      for(let j=0;j<5;j++)for(const sg of [-1,1]){
        const t=j/5,e=(j+1)/5,col=j===4 && i%3===2?'#adac62':tone;
        if(j>0)face(edge(t,0),edge(t,sg),edge(e,sg),col);
        if(j<4)face(edge(t,0),edge(e,sg),edge(e,0),col);
      }
    }
    // Older beach studies combined the two species into one display. The
    // living beach grows the creeper separately on its own salt-sand runners.
    if(!living){
      const bx=.37,bz=-.33,flowerH=.28;
      const cup=(j,ring)=>{
        const a=tau*j/15+.24;
        const scallop=.018*Math.cos(a*5),radius=ring===0?.026:ring===1?.10:.153+scallop;
        const y=ring===0?-.09:ring===1?-.015:.038+scallop*.88;
        return [bx+radius*Math.cos(a),flowerH+y+.04*Math.sin(a),bz+radius*Math.sin(a),.013,-1,0,.88+.18*ring];
      };
      for(let j=0;j<15;j++){
        for(let k=0;k<2;k++){
          const a=cup(j,k),b=cup(j+1,k),c=cup(j,k+1),d=cup(j+1,k+1);
          const tint=k===0?'#e4c9ae':j%3===1?'#dfabc1':'#f3d3dc';
          face(a,b,c,tint,0,1);face(b,d,c,tint,0,1);
        }
      }
    }
    // The cream spider lily has six slender, swept-back tepals. Two flowering
    // stems emerge from each bulb; summer flowers sit above the leaf fans.
    const lilyBloom=living?10:1;
    for(let k=0;k<2;k++){
      const x=(k-.5)*.34,z=.20*Math.sin(k*2+.4),h=.72+k*.20;
      for(let j=0;j<3;j++){
        const base=t=>[x*.28+.014*Math.cos(t*tau/3),0,z*.28+.014*Math.sin(t*tau/3)];
        const top=t=>[x+.007*Math.cos(t*tau/3),h-.03,z+.007*Math.sin(t*tau/3)];
        face(base(j),base(j+1),top(j),'#778c48',0,living?10:0);face(base(j+1),top(j+1),top(j),'#92a65a',0,living?10:0);
      }
      for(let j=0;j<6;j++){
        const a=j*tau/6+k*.49,co=Math.cos(a),si=Math.sin(a);
        const petal=(t,side)=>{
          const radius=t*(.23+.04*Math.sin(a)),width=.035*Math.sin(t*Math.PI)*side;
          const curl=t*t*.068*Math.cos(a*2);
          return [x+co*radius-si*(width+curl),h+.078*Math.sin(Math.PI*t)-t*t*(.041+.024*Math.sin(a))-.009*Math.abs(side),
            z+si*radius+co*(width+curl),.015+t*.010,-1,0,.72+.39*t];
        };
        for(let i=0;i<3;i++){
          const t=i/3,e=(i+1)/3;
          if(i>0)face(petal(t,-1),petal(t,1),petal(e,-1),'#fff3d8',0,lilyBloom);
          if(i<2)face(petal(t,1),petal(e,1),petal(e,-1),'#fff8e5',0,lilyBloom);
        }
        const end=[x+co*.112,h+.12+.022*Math.cos(a),z+si*.112,.023];
        face([x-.009,h,z,.013],[x+.009,h,z,.013],end,'#f5dd9b',0,lilyBloom);
        face([end[0]-.009,end[1]-.012,end[2],.023],[end[0]+.015,end[1]-.002,end[2],.023],
          [end[0],end[1]+.012,end[2]+.007,.023],'#d09d48',0,lilyBloom);
      }
    }
    return finish();
  }
  function groundKit(variant) {
    const {face,finish}=model();
    if(harborLife && variant<2){
      strandGroundcover(face,variant===1);
      return finish();
    }
    const grass=variant===0, shrub=variant===1, flower=variant===2;
    const n=grass?11:shrub?18:11;
    for(let i=0;i<n;i++){
      const a=i*2.39996+random()*.44, ca=Math.cos(a),sa=Math.sin(a), r=Math.sqrt(random())*.73;
      const h=(grass?.54:shrub?.85:.42)*(.5+random()*.7), spread=shrub?.39:.23;
      const bx=ca*r,bz=sa*r, width=shrub?.10:.035;
      const base=[bx,0,bz,0], l=[bx+ca*spread*.4-sa*width,h*.66,bz+sa*spread*.4+ca*width,.012],
        ridge=[bx+ca*spread*.42,h*.79,bz+sa*spread*.42,.014],right=[bx+ca*spread*.4+sa*width,h*.65,bz+sa*spread*.4-ca*width,.012],
        end=[bx+ca*spread,h*(shrub?.80:1.12),bz+sa*spread,.024];
      const tint=shrub?['#487957','#5f8e62','#749b66'][i%3]:['#8eaa70','#acb574','#829d62'][i%3];
      face(base,l,ridge,tint);face(base,ridge,right,'#68894f');face(l,end,ridge,tint);face(ridge,end,right,shrub?'#5f8b55':'#a4ae66');
      if(flower && i%3===0){
        const center=[bx,.50,bz,.019],size=.095;
        for(let p=0;p<5;p++) {
          const d=p*tau/5, u=Math.cos(d),v=Math.sin(d);
          const side=[bx+u*size*.7-v*size*.48,.52,bz+v*size*.7+u*size*.48,.019];
          const point=[bx+u*size*1.3,.55,bz+v*size*1.3,.019];
          const inner=[bx+u*size*.7+v*size*.48,.52,bz+v*size*.7-u*size*.48,.019];
          face(center,side,point,'#e5c5c4',0,1);face(center,point,inner,'#f0d6d2',0,1);
        }
      }
    }
    return finish();
  }
  const trunks=[0,1,2].map(i=>palm(i,false)), silhouettes=[0,1,2].map(i=>palm(i,true));
  const plants=[0,1,2].map(groundKit), rows=new Map();
  const shades=[], rests=[], bases=[];
  const crown=harborLife?[laurel(false),laurel(true),laurel(false,true),laurel(true,true)]:null;
  if(harborLife)plants.push(beachLily());
  if(living)for(const fern of [false,true]){
    const mesh=model();strandForestFloor(mesh.face,fern);plants.push(mesh.finish());
  }
  const flowerMouths=[],pollinatorPatches=[];
  if(living){
    const mesh=model();beachBindweed(mesh.face,flowerMouths,T);plants.push(mesh.finish());
  }
  const marketFloor=harborLife?world.harbour.artStudy.marketStall:null;
  const marketCos=Math.cos(marketFloor?.yaw??0),marketSin=Math.sin(marketFloor?.yaw??0);
  // Furnished cloth is on sand, at the terrain height. Test actual leaf triangles
  // in the cloth's plane when planting, preserving neighbours outside its edge.
  const mats=(world.harbour.artStudy?.parasolSites??[]).map(site=>site.rest)
    .filter(seat=>seat && !seat.chair && Number.isFinite(seat.width)).map(seat=>({
      ...seat,c:Math.cos(seat.yaw),s:Math.sin(seat.yaw),
      footprint:new T.Box3(new T.Vector3(-seat.width/2,-1,-seat.depth/2),new T.Vector3(seat.width/2,1,seat.depth/2))
    }));
  const leafTriangle=new T.Triangle();
  function growsThroughMat(geometry,x,z,scale,yaw){
    if(!mats.length)return false;
    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    const bounds=geometry.boundingSphere, reach=scale*(bounds.radius+bounds.center.length());
    const coord=geometry.getAttribute('position'),index=geometry.index;
    for(const mat of mats){
      const dx=x-mat.x,dz=mat.z-z,u=dx*mat.c-dz*mat.s,v=dx*mat.s+dz*mat.c;
      if(Math.abs(u)>mat.width/2+reach || Math.abs(v)>mat.depth/2+reach)continue;
      const c=Math.cos(yaw-mat.yaw)*scale,s=Math.sin(yaw-mat.yaw)*scale;
      const project=(point,i)=>{
        const j=index?index.getX(i):i,px=coord.getX(j),pz=coord.getZ(j);
        point.set(u+px*c+pz*s,0,v-px*s+pz*c);
      };
      for(let i=0;i<(index?.count??coord.count);i+=3){
        project(leafTriangle.a,i);project(leafTriangle.b,i+1);project(leafTriangle.c,i+2);
        if(mat.footprint.intersectsTriangle(leafTriangle))return true;
      }
    }
    return false;
  }
  function record(type,variant,x,z,scale,yaw) {
    if(type==='grass' && growsThroughMat(plants[variant],x,z,scale,yaw))return;
    const yard=world.harbour.artStudy?.beaconCourt;
    if(type==='grass' && yard && Math.hypot(x-yard.x,z-yard.z)<yard.r+scale*.32)return;
    if(type==='grass' && marketFloor){
      // The auction pavilion is a freestanding, rotated building. It is
      // outside the facilities array; dune plants must also clear its floor.
      const dx=x-marketFloor.x,dz=marketFloor.z-z,margin=.5*scale;
      if(Math.abs(dx*marketCos-dz*marketSin)<155+margin &&
         Math.abs(dx*marketSin+dz*marketCos)<92+margin)return;
    }
    const band=Math.floor(z/650), column=harborLife?Math.floor(x/480):0;
    // Keep the original distance bands for the outer silhouette, but avoid
    // uploading every plant in a 650×480 cell when only its corner is visible.
    const tile=harborLife?Math.floor(x/170)+','+Math.floor(z/170):'';
    const key=[type,variant,band,column,tile].join('/');
    if(!rows.has(key)) rows.set(key,{type,variant,samples:[],band,column});
    rows.get(key).samples.push({x,z,y:yAt(x,z),scale,yaw});
  }
  const free=(x,z,r,verge=false)=> {
    if ((x-M.shoreX(world,z))*(world.terrain?.side||-1)>-48) return false;
    if(world.harbour?.facilities?.some(f=>Math.abs(x-f.x)<f.width*.5+r+24 && Math.abs(z-f.z)<f.depth*.5+r+24)) return false;
    const dock=world.harbour?.dock;
    if(dock && Math.abs(z-dock.z)<r+100 && x<dock.ramp+r+40) return false;
    return !(world.segments||[]).some(s=>{
      const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z;
      const t=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz||1)));
      const aisle=verge?Math.max(52,s.half*.58):s.half;
      return Math.hypot(x-s.a.x-t*dx,z-s.a.z-t*dz)<aisle+r;
    });
  };
  for(const ob of objects){
    if(harborLife && ob.type==='parasol'){
      const canvas=ob.parts.find(p=>p.shape==='dome');
      if(canvas){
        const site=world.harbour.artStudy.parasolSites?.find(s=>s.x===ob.x && s.z===ob.z);
        const coral=canvas.color==='#e85a5a';
        const variant=(coral?1:0)+(site?.permanent?2:0);
        if(!shades[variant]){
          const mesh=model();strandParasol(T,mesh.face,coral);
          shades[variant]=mesh.finish();
        }
        if(site){
          const key=site.permanent?1:0;
          if(!bases[key]){const mesh=model();strandSocket(mesh.face,site.permanent);bases[key]=mesh.finish();}
          record('ballast',key,ob.x,ob.z,(M.ACTOR_SIZE||90)*1.83,ob.rot||0);
        }
        if(site?.rest){
          const {x,z,yaw,chair,bench}=site.rest,key=bench?2:chair?1:0;
          if(!rests[key]){const mesh=model();strandRest(T,mesh.face,chair,bench);rests[key]=mesh.finish();}
          record('seating',key,x,z,M.ACTOR_SIZE||110,yaw);
        }
        record('parasol',variant,ob.x,ob.z,(M.ACTOR_SIZE||90)*1.83,ob.rot||0);
      }
      continue;
    }
    if(harborLife && ob.type==='coral'){
      const inland=(ob.x-M.shoreX(world,ob.z))*-(world.terrain?.side||-1);
      if(inland>40){
        // These old relief markers were on dry sand. Keep their positions
        // legible with low native plants and leave the bird approach open.
        const angle=ob.x*.023+ob.z*.017;
        record('grass',3,ob.x,ob.z,free(ob.x,ob.z,10)?24:15,angle);
        for(const offset of [-1.2,1.1]){
          const x=ob.x+19*Math.cos(angle+offset),z=ob.z+16*Math.sin(angle+offset);
          if(free(x,z,9))record('grass',0,x,z,17,angle+offset);
        }
      }
      continue;
    }
    if(ob.type!=='palm') continue;
    const crown=ob.parts.find(p=>p.shape==='crown');
    if(!crown)continue;
    const form=living?world.harbour.artStudy.strandTrees?.get(ob.pi):null;
    let type,scale;
    if(form){type=form.broadleaf?'laurel':'palm';scale=form.scale;}
    else{
      const inland=harborLife?ob.x-M.shoreX(world,ob.z):0;
      const sheltered=.54+.24*Math.sin(ob.z/417+ob.x/288)+.21*Math.cos(ob.x/340-ob.z/581);
      const marketStand=ob.z>4420 && ob.z<6150 && Math.sin(ob.x+ob.z)>0;
      const inlandStand=inland>510 && sheltered>.69 && Math.sin(ob.x*.17+ob.z*.31)>-.32;
      type=harborLife && (marketStand || inlandStand)?'laurel':'palm';
      const exposure=living?1+.095*Math.sin(ob.z*.022+ob.x*.019)+.055*Math.cos(ob.x*.034-ob.z*.021):1;
      scale=(crown.y-2)*exposure;
    }
    const variant=type==='palm'?Math.floor(random()*3):0;
    record(type,variant,ob.x,ob.z,scale,Math.atan2(crown.dz||0,crown.dx||0));
  }
  for(const [i,tree] of (world.harbour.artStudy?.shadeTrees||[]).entries()){
    record('laurel',i===0?1:0,tree.x,tree.z,tree.h,i===0?0:tree.z*.07);
  }
  // Strand → grassy ridge → thicket. Leave long openings along dune crests,
  // and grow companions in patches instead of placing plants on a regular grid.
  const lo=world.minX??-world.halfW, hi=world.hinterland?2500:(world.maxX??world.halfW);
  for(let z=110;z<world.len-105;z+=105) {
    const bank=M.shoreX(world,z), sign=-(world.terrain.side||-1);
    for(let p=0;p<7;p++){
      const inland=60+random()**1.4*1700, cx=bank+sign*inland,cz=z+random()*82;
      if(cx<lo+42||cx>hi-42||!free(cx,cz,28)) continue;
      const habitat=.48+.28*Math.sin(cz/275+cx/329)+.23*Math.cos(cx/182-cz/460);
      if(harborLife && cz>4350 && cz<5500 && inland<430 && habitat<.82)continue;
      const kind=inland<210?0:habitat>.63?1:habitat<.34?2:0;
      const members=3+Math.floor(random()*4);
      for(let i=0;i<members;i++){
        const x=cx+(random()-.5)*118, sz=cz+(random()-.5)*82;
        if(!free(x,sz,14))continue;
        record('grass',kind,x,sz,(kind===1?39:27)*(.47+random()*.81),random()*tau);
      }
    }
  }
  if(harborLife) {
    // Salt-tolerant companions colonise the lee of existing trees: short
    // grasses on the exposed front, a cluster of waxy shrubs on the inland
    // side. Beds follow real tree anchors, safely clear of doors and paths.
    const beds=[...rows.values()].filter(r=>r.type==='palm'||r.type==='laurel');
    for(const row of beds)for(const tree of row.samples){
      const lee=tree.x-M.shoreX(world,tree.z);
      const island=.5+.28*Math.cos(tree.z/306+tree.x/231)+.22*Math.sin(tree.x/412-tree.z/328);
      if(living && lee>95){
        // Drift accumulates at the leeward foot of older trees. Young salt
        // ferns colonise moist pockets but leave sandy openings between beds.
        const angle=tree.z*.028+tree.x*.047;
        const cover=island>.37 || tree.scale>234, clumps=island>.67?4:2;
        if(cover)for(let i=0;i<clumps;i++){
          const a=angle+i*2.64,d=tree.scale*(.16+.07*i);
          const x=tree.x+Math.cos(a)*d,z=tree.z+Math.sin(a)*d;
          const fern=island>.48 && i%3!==0, size=fern?(35+36*island):(44+tree.scale*.095);
          if(free(x,z,fern?12:7,true) && !world.harbour.artStudy.parasolSites?.some(p=>Math.hypot(p.x-x,p.z-z)<85))
            record('grass',fern?5:4,x,z,size,a+.43);
        }
      }
      const market=tree.z>=3850 && tree.z<=6020;
      if(!market && (lee<120 || island<.48))continue;
      const angle=tree.x*.017+tree.z*.021;
      const shoots=market?5:3+Math.floor(island*4);
      for(let i=0;i<shoots;i++){
        const a=angle+i*2.39996,r=tree.scale*(.09+.047*(i%4));
        const x=tree.x+r*Math.cos(a),z=tree.z+r*.71*Math.sin(a);
        if(!free(x,z,16,true))continue;
        const shrub=i<2 && x>tree.x;
        record('grass',shrub?1:i===shoots-1&&island>.7?3:0,x,z,shrub?49+i*4:21+i*2.7,a);
        if(lee>380 && island>.63 && i===0){
          // Larger sheltered bushes occupy parts of a stand, tapering to
          // low salt grasses on the windward edge. The sand lane stays open.
          for(let j=0;j<4;j++){
            const angle=a+j*1.45,radius=29+19*j;
            const sx=x+Math.cos(angle)*radius,sz=z+Math.sin(angle)*radius;
            if(free(sx,sz,12,true))record('grass',j===3?0:1,sx,sz,j===3?27:73-j*9,angle);
          }
        }
      }
    }
    if(world.hinterland?.duneSaddle){
      // Sand binds around tussocks on the upwind shoulder. Woody leaves fill
      // sheltered pockets to leeward; leave the crest open between hummocks.
      for(let patch=0;patch<25;patch++){
        const z=5950+patch*42+37*Math.sin(patch*1.87);
        const lee=patch%3===1;
        const cx=lee?2290+130*Math.cos(patch*2.65):1955+120*Math.sin(patch*1.54);
        const angle=patch*2.39996, spread=15+patch%4*6;
        for(let i=0;i<4;i++){
          const a=angle+i*2.39996, x=cx+Math.cos(a)*spread*Math.sqrt(i);
          const pz=z+Math.sin(a)*spread*.7*Math.sqrt(i);
          if(free(x,pz,10))
            record('grass',lee && i<2?1:0,x,pz,(lee?39:29)+8*Math.sin(a),a);
        }
      }
    }
    if(living){
      // Small colonies follow warm, free-draining sand behind the drift line.
      // Gap sizes and the number of runners vary along the beach. The wet
      // strand, paths, furnished pitches and natural rock aprons stay open.
      for(let i=0;i<42;i++){
        const z=370+i*173+61*Math.sin(i*2.15), shore=M.shoreX(world,z);
        const cx=shore+104+48*Math.cos(i*1.83),count=2+i%4;
        for(let j=0;j<count;j++){
          const x=cx+17*j*Math.sin(i+j*1.38),pz=z+j*19*Math.cos(i*.71);
          if(yAt(x,pz)<5 || !free(x,pz,12,true))continue;
          if(world.harbour.artStudy.parasolSites?.some(p=>Math.hypot(p.x-x,p.z-pz)<94))continue;
          record('grass',6,x,pz,35+12*Math.cos(i+2.2*j),i*2.40+j*1.84);
        }
      }
    }
    // Maritime lilies take root on the upper wrack line, out of the surf.
    // Leave the centre of the path and both ends of the gangway clear.
    for(let z=4250;z<5610;z+=118) {
      if(Math.abs(z-world.harbour.dock.z)<120)continue;
      const inland=68+random()*180, x=M.shoreX(world,z)+inland;
      if(!free(x,z,12))continue;
      for(let n=0;n<2;n++) {
        const xx=x+random()*32,zz=z+random()*27;
        record('grass',3,xx,zz,20+random()*14,random()*tau);
      }
    }
    // Fragrant lilies and sea oats collect in pockets above the active shoreline.
    // Leave a broad unplanted aisle along the market and the wet sand.
    const stall=world.harbour.artStudy.marketStall;
    for(const [cx,cz,scale] of [[1035,5290,1.05],[1080,5345,1.18],[1007,5380,.82],[857,5418,.91],[830,5460,1.2]]){
      for(let k=0;k<6;k++){
        const a=2.39996*k,x=cx+Math.cos(a)*Math.sqrt(k)*12,z=cz+Math.sin(a)*Math.sqrt(k)*10;
        if(x<M.shoreX(world,z)+17)continue;
        if(stall){
          const dx=x-stall.x,dz=stall.z-z;
          if(Math.abs(dx*Math.cos(stall.yaw)-dz*Math.sin(stall.yaw))<177 && Math.abs(dx*Math.sin(stall.yaw)+dz*Math.cos(stall.yaw))<117)continue;
        }
        record('grass',k%3?0:3,x,z,(k%3?20+k%3*4:55)*scale,a);
      }
    }
    const apron=world.harbour.facilities.find(f=>f.use==='fish');
    if(apron)for(const border of [-190])for(const dz of [-95,65,240]){
      const x=apron.x-apron.width/2+border,z=apron.z+dz;
      if(x<M.shoreX(world,z)+35 || Math.abs(z-world.harbour.dock.z)<120)continue;
      record('grass',3,x,z,22+random()*13,random()*tau);
    }
  }
  // The dark contact at the trunk remains legible on bright sand. Sample the
  // terrain around each root so the edge follows slopes instead of floating.
  if(living){
    // Fallen leaves change the ground itself. Bake crown exposure to one
    // byte per terrain vertex, using only stands that grow there. No
    // transparent decals, separate shadow passes or texture fetches.
    const ground=scene.getObjectByName('terrain');
    if(ground?.geometry?.attributes.position && ground.material){
      const bins=new Map(),cell=210;
      for(const row of rows.values())if(row.type==='palm'||row.type==='laurel')for(const tree of row.samples){
        const radius=Math.min(205,tree.scale*(row.type==='palm'?.39:.48));
        for(let a=Math.floor((tree.x-radius)/cell);a<=Math.floor((tree.x+radius)/cell);a++)
          for(let b=Math.floor((tree.z-radius)/cell);b<=Math.floor((tree.z+radius)/cell);b++){
            const key=a+','+b;
            if(!bins.has(key))bins.set(key,[]);
            bins.get(key).push({tree,radius});
          }
      }
      const pos=ground.geometry.attributes.position,cover=new Uint8Array(pos.count);
      for(let i=0;i<cover.length;i++){
        const x=pos.getX(i),z=-pos.getZ(i),stand=bins.get(Math.floor(x/cell)+','+Math.floor(z/cell));
        if(!stand || x-M.shoreX(world,z)<125 || !free(x,z,4,true))continue;
        let shade=0;
        for(const {tree,radius} of stand){
          const dx=(x-tree.x)/radius,dz=(z-tree.z)/radius;
          const falloff=Math.max(0,1-dx*dx-dz*dz);
          shade+=falloff*falloff;
        }
        cover[i]=Math.round(255*Math.min(1,shade*.71));
      }
      ground.geometry.setAttribute('strandCover',new T.Uint8BufferAttribute(cover,1,true));
      const soil=ground.material,previous=soil.onBeforeCompile,key=soil.customProgramCacheKey();
      const duff=keep(new T.TextureLoader().load(new URL('./surfaces/grove-duff.webp',import.meta.url).href));
      duff.wrapS=duff.wrapT=T.RepeatWrapping;
      soil.customProgramCacheKey=()=>key+'-strand-duff-1';
      soil.onBeforeCompile=(shader,renderer)=>{
        previous(shader,renderer);
        shader.uniforms.strandSeason=growth;shader.uniforms.strandWeather=dampAndSnow;
        shader.uniforms.strandDuff={value:duff};
        shader.vertexShader='attribute float strandCover; varying vec3 forestFloor;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nforestFloor=vec3(position.xz,strandCover);');
        shader.fragmentShader='varying vec3 forestFloor; uniform float strandSeason; uniform vec2 strandWeather; uniform sampler2D strandDuff;\n'+shader.fragmentShader
          .replace('diffuseColor.rgb=sand*shell;',`diffuseColor.rgb=sand*shell;
            if(forestFloor.z>.007){
              vec2 p=forestFloor.xy;
              float cluster=.5+.25*sin(dot(p,vec2(.038,.025))+.9*sin(p.y*.012))+.25*sin(dot(p,vec2(-.022,.049)));
              float autumn=1.-step(.4,abs(strandSeason-2.));
              // Fallen blades, salt-carried fibres and moss are the size of
              // real groundcover. Warp the tile slowly across the understory.
              vec2 duffUV=p*.0073+vec2(.27*sin(p.y*.009),.21*cos(p.x*.011));
              vec3 duff=texture2D(strandDuff,duffUV).rgb;
              float relief=duff.r-.42;
              float moss=duff.b*smoothstep(.13,.76,forestFloor.z);
              vec3 soilColor=mix(vec3(.238,.187,.129),vec3(.291,.194,.117),autumn);
              vec3 peat=mix(soilColor,vec3(.221,.269,.114),moss*(.63+.16*strandWeather.x));
              vec3 blades=mix(vec3(.452,.353,.194),vec3(.517,.312,.151),autumn);
              vec3 mulch=mix(peat,blades,duff.g*(.83+.17*autumn))*(.94+.80*relief);
              mulch*=mix(vec3(1.),vec3(.68,.73,.65),strandWeather.x);
              // Only broken sky along a crown edge admits snow to the litter.
              float snow=strandWeather.y*smoothstep(.38,.80,cluster)*(1.-smoothstep(.55,.94,forestFloor.z));
              mulch=mix(mulch,vec3(.71,.73,.67),snow*.72);
              float litter=smoothstep(.02,.72,forestFloor.z*(.81+.60*cluster))*.92;
              diffuseColor.rgb=mix(diffuseColor.rgb,mulch*shell*(.89+.19*cluster),litter);
            }`);
      };
      soil.needsUpdate=true;
    }
  }
  const shadeXYZ=[], shadeRGBA=[], shadeIdx=[];
  const umber=new T.Color('#504433');
  for (const row of rows.values()) {
    if(row.type!=='palm' && row.type!=='laurel')continue;
    for (const tree of row.samples) {
      const start=shadeXYZ.length/3, r=.12*tree.scale;
      for (const ring of [0,.5,1]) for(let k=0;k<10;k++) {
        const a=k*tau/10, x=tree.x+ring*r*(Math.cos(a)*1.35+.35), z=tree.z+ring*r*(Math.sin(a)*.78+.15);
        shadeXYZ.push(x,yAt(x,z)+1.4,-z);
        shadeRGBA.push(umber.r,umber.g,umber.b, ring===0?.28:ring===.5?.14:0);
      }
      for(let k=0;k<10;k++){
        const n=(k+1)%10;
        shadeIdx.push(start+k,start+10+k,start+10+n,start+10+k,start+20+k,start+20+n,start+10+k,start+20+n,start+10+n);
      }
    }
  }
  if(shadeXYZ.length) {
    const g=keep(new T.BufferGeometry());
    g.setAttribute('position',new T.Float32BufferAttribute(shadeXYZ,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shadeRGBA,4)); g.setIndex(shadeIdx);
    const mat=keep(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
    const roots=new T.Mesh(g,mat); roots.name='groves:rootshade';scene.add(roots);
  }
  // Consolidate every visible band into a small fixed set of draw calls.
  // Crossing a 650-unit band only copies packed instance matrices; walking
  // within one never uploads foliage transforms again.
  const batches=[];
  // A 1.9-height square around every trunk included large amounts of empty
  // sky and sand. Reuse exact near/far asset bounds for the sea's living
  // plants, padded for vertex-shader wind. Culling never changes the LOD
  // threshold or the set of off-screen casters admitted to the sun map.
  function foliageBounds(geometries){
    const box=new T.Box3();let bend=0;
    for(const g of geometries){
      g.computeBoundingBox();box.union(g.boundingBox);
      const flex=g.getAttribute('bladeFlex');
      for(let i=0;i<flex.count;i++)bend=Math.max(bend,flex.getX(i));
    }
    box.expandByVector(new T.Vector3(bend*3+.016,.015,bend*3+.016));
    return box;
  }
  const plantBounds=living && harborLife?{
    palm:trunks.map((g,i)=>foliageBounds([g,silhouettes[i]])),
    laurel:[foliageBounds([crown[0],crown[1]]),foliageBounds([crown[2],crown[3]])],
    grass:plants.map(g=>foliageBounds([g]))
  }:{};
  const treeFeet=living && harborLife?{
    palm:trunks.map((g,i)=>g.userData.rootTips.concat(silhouettes[i].userData.rootTips)),
    laurel:[crown[0].userData.rootTips.concat(crown[1].userData.rootTips),
      crown[2].userData.rootTips.concat(crown[3].userData.rootTips)]
  }:{};
  const planted=new T.Box3();
  for(const row of rows.values()){
    const rootTips=treeFeet[row.type]?.[row.variant];
    if(rootTips)row.rootSink=new Float32Array(row.samples.length);
    row.matrices=new Float32Array(row.samples.length*16);
    row.bounds=new T.Box3();
    row.detail=new T.Box3();
    const corner=new T.Vector3();
    row.samples.forEach((s,i)=>{
      temp.position.set(s.x,s.y,-s.z);temp.scale.setScalar(s.scale);
      if(harborLife && (row.type==='palm'||row.type==='laurel')){
        const width=1+.105*Math.sin(s.z*.086+s.x*.073);
        temp.scale.x*=width;temp.scale.z*=.96+.10*Math.cos(s.x*.061-s.z*.035);
      }
      temp.rotation.set(0,s.yaw,0);temp.updateMatrix();
      if(living && row.type==='laurel' && row.variant===1){
        // Use the actual centreline of the old market tree's shoreward
        // bough, including its terminal twigs. Bark, tips and leaves clear
        // the eye together and the unbroken crown still casts its shade.
        for(const [a,b] of crown[2].userData.branchLines||[]){
          const start=new T.Vector3(...a).applyMatrix4(temp.matrix),end=new T.Vector3(...b).applyMatrix4(temp.matrix);
          shoreBranches.push(new T.Line3(start,end));branchBounds.expandByPoint(start);branchBounds.expandByPoint(end);
        }
      }
      if(row.type==='ballast' || row.type==='seating' && row.variant===0 || row.type==='grass' && (row.variant===4 || row.variant===6)){
        // The towel, ballast feet and fallen leaves lie along the local ground tangent.
        const dx=(yAt(s.x+16,s.z)-yAt(s.x-16,s.z))/32;
        const dz=(yAt(s.x,s.z+16)-yAt(s.x,s.z-16))/32, e=temp.matrix.elements;
        e[1]=dx*e[0]-dz*e[2];e[9]=dx*e[8]-dz*e[10];e[13]+=.75;
      }
      if(row.type==='grass' && row.variant===6 && i===0){
        // Nectar and wings share the same sloping transform as the visible flower.
        const pair=flowerMouths.map(([x,y,z])=>{
          const p=new T.Vector3(x,y,z).applyMatrix4(temp.matrix);
          return {x:p.x,y:p.y,z:-p.z};
        });
        pair.phase=(Math.abs(s.x*.13+s.z*.017)%2);pollinatorPatches.push(pair);
      }
      if(rootTips){
        let sink=0;
        for(const tip of rootTips){
          corner.copy(tip).applyMatrix4(temp.matrix);
          const weight=T.MathUtils.smoothstep(-tip.y,.010,.028);
          if(weight>0)sink=Math.max(sink,(corner.y+.25-yAt(corner.x,-corner.z))/(s.scale*weight));
        }
        row.rootSink[i]=sink;
      }
      temp.matrix.toArray(row.matrices,i*16);
      const reach=s.scale*.95+12;
      if(row.type==='palm' || row.type==='laurel'){
        const shoulder=s.scale*(row.type==='palm' ? .40 : .48);
        row.detail.expandByPoint(corner.set(s.x-shoulder,s.y,-s.z-shoulder));
        row.detail.expandByPoint(corner.set(s.x+shoulder,s.y+s.scale*1.14,-s.z+shoulder));
      }
      const botanical=plantBounds[row.type]?.[row.variant];
      if(botanical){
        planted.copy(botanical).applyMatrix4(temp.matrix).expandByScalar(2);
        if(rootTips)planted.min.y-=row.rootSink[i]*s.scale;
        row.bounds.union(planted);
      }else{
        row.bounds.expandByPoint(corner.set(s.x-reach,s.y-12,-s.z-reach));
        row.bounds.expandByPoint(corner.set(s.x+reach,s.y+1.65*s.scale+12,-s.z+reach));
      }
    });
  }
  function batch(type,variant,geometry,far){
    const bands=Array.from(rows.values()).filter(r=>r.type===type&&r.variant===variant);
    const total=bands.reduce((n,r)=>n+r.samples.length,0);
    if(!total)return;
    const instances=keep(new T.InstancedMesh(geometry,foliage,total));
    if(geometry.userData.rootTips){
      geometry.setAttribute('rootSink',new T.InstancedBufferAttribute(new Float32Array(total),1).setUsage(T.DynamicDrawUsage));
    }
    instances.name='groves:'+type+(far?':far':'');
    if(crownDepth && (type==='palm'||type==='laurel'))instances.customDepthMaterial=crownDepth;
    // Cloth shades the sand underneath; the shadow map is already cached
    // with the specimen tree as the player moves through the site.
    if(harborLife && (type==='parasol' || type==='laurel' && variant===1))instances.castShadow=true;
    if(living && (type==='palm' || type==='laurel')){
      // A broadleaf on the dune must shade its own bole and the floor. The
      // camera still culls visible instances separately from the cached sun pass.
      instances.receiveShadow=true;
      instances.castShadow=true;
    }
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(harborLife){
      // Visible transforms occupy the start of the shared matrix buffer.
      // The cached shadow pass can also read offscreen casters from its tail.
      instances.onBeforeRender=()=>{instances.count=instances.userData.visibleInstances;};
      instances.onAfterRender=()=>{instances.count=instances.userData.shadowInstances;};
    }
    instances.count=0;scene.add(instances);
    batches.push({instances,bands,far,type,variant});
  }
  for(let i=0;i<3;i++){batch('palm',i,trunks[i],false);batch('palm',i,silhouettes[i],true);batch('grass',i,plants[i],false);}
  if(harborLife){
    batch('laurel',0,crown[0],false);batch('laurel',0,crown[1],true);
    batch('laurel',1,crown[2],false);batch('laurel',1,crown[3],true);
    batch('grass',3,plants[3],false);
    if(living)for(const i of [4,5,6])batch('grass',i,plants[i],false);
    shades.forEach((geo,i)=>batch('parasol',i,geo,false));
    rests.forEach((geo,i)=>batch('seating',i,geo,false));
    bases.forEach((geo,i)=>batch('ballast',i,geo,false));
  }
  // Store contiguous index ranges once. A hidden leaf or petal then costs
  // neither a vertex invocation nor a shadow triangle. Switches reuse the
  // same GPU buffers, even after many changes of season or weather.
  const seasonalMeshes=[];
  if(living && crown)for(const g of [...crown,plants[6]]){
    const tag=g.getAttribute('isBlossom'),source=g.index?.array;
    const leaf=[],shed=[],petal=[],bud=[],seed=[];
    for(let i=0,n=source?.length??tag.count;i<n;i+=3){
      const a=source?source[i]:i,b=source?source[i+1]:i+1,c=source?source[i+2]:i+2;
      const type=tag.getX(a);
      const row=type===4?shed:type===6?petal:type===7?bud:type===8?seed:leaf;
      row.push(a,b,c);
    }
    let ranges;
    if(petal.length){
      const closedAt=leaf.length+petal.length,seedAt=closedAt+leaf.length+bud.length;
      g.setIndex(leaf.concat(petal,leaf,bud,leaf,seed));
      ranges=[[0,closedAt],[closedAt,leaf.length+bud.length],[seedAt,leaf.length+seed.length],[0,0]];
    }else if(shed.length){
      g.setIndex(leaf.concat(shed));
      ranges=[[0,leaf.length+shed.length],[0,leaf.length+shed.length],[0,leaf.length+shed.length],[0,leaf.length]];
    }
    if(ranges)seasonalMeshes.push({g,ranges});
  }
  const updateInsects=dunePollinators(T,scene,keep,pollinatorPatches);
  let previousBloom;
  let lastBand,lastColumn,lastWinter;
  const frustum=new T.Frustum(),projection=new T.Matrix4(),cameraPose=new T.Vector3(Infinity,0,0),orientation=new T.Quaternion();
  let lastAspect;
  return (air,seconds,env,player,camera,solar)=>{
    if(living && camera && player){
      const dx=player.x-camera.position.x,dy=yAt(player.x,player.z)+(M.ACTOR_SIZE||110)*.54-camera.position.y;
      const dz=-player.z-camera.position.z,d=Math.hypot(dx,dy,dz)||1;
      sight.value.set(dx/d,dy/d,dz/d,d);
      boughOpening.value=0;
      if(shoreBranches.length && branchBounds.distanceToPoint(camera.position)<154){
        let distance=154;
        for(const line of shoreBranches){
          line.closestPointToPoint(camera.position,true,nearBranch);
          distance=Math.min(distance,nearBranch.distanceTo(camera.position));
        }
        boughOpening.value=1-T.MathUtils.smoothstep(distance,102,154);
      }
    }
    clock.value=seconds;breeze.value.set((air?.x??1)*(air?.wind??.4),-(air?.z??0)*(air?.wind??.4));
    if(harborLife){
      if(solar)leafSun.value.copy(solar);
      else if(air?.body)leafSun.value.set(...air.body).normalize();
      leafLight.value=env?.time==='night'?0:1-Math.min(.92,air?.cover??0);
    }
    growth.value=({spring:0,summer:1,autumn:2,winter:3})[env?.season]??1;
    bloom.value=env?.season==='winter'||env?.season==='autumn'?0:1;
    if(living){
      dampAndSnow.value.set(Math.max(0,Math.min(1,air?.rain??0)),env?.season==='winter' && env?.weather==='snow'?1:0);
      flowering.value=growth.value<2 && (env?.time==='morning'||env?.time==='day') &&
        env?.weather!=='rain' && env?.weather!=='storm' && env?.weather!=='snow' && env?.weather!=='thunder'?1:0;
      const show=growth.value===3?3:growth.value===2?2:flowering.value?0:1;
      if(previousBloom!==show){
        previousBloom=show;
        for(const {g,ranges} of seasonalMeshes)g.setDrawRange(...ranges[show]);
      }
      if(player)updateInsects(seconds,player,flowering.value,air?.wind??0,camera);
    }
    const band=Math.floor((player?.z??4450)/650);
    const column=harborLife?Math.floor((player?.x??1050)/480):0;
    const viewCull=harborLife && camera;
    const moved=viewCull && (camera.position.distanceToSquared(cameraPose)>36*36 ||
      camera.quaternion.angleTo(orientation)>.044 || lastAspect!==camera.aspect);
    const winter=env?.season==='winter';
    if(band===lastBand && column===lastColumn && !moved && winter===lastWinter)return;
    if(living && lastWinter!==undefined && winter!==lastWinter){
      for(const light of scene.children)if(light.isDirectionalLight && light.castShadow)light.shadow.needsUpdate=true;
    }
    lastWinter=winter;
    if(viewCull){
      cameraPose.copy(camera.position);orientation.copy(camera.quaternion);lastAspect=camera.aspect;
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    lastBand=band;lastColumn=column;
    for(const b of batches){
      const m=b.instances,active=[],shadowOnly=[];
      for(const row of b.bands){
        const delta=Math.abs(row.band-band);
        if(harborLife){
          const lateral=Math.abs(row.column-column);
          const closeCell=delta<=1 && lateral<=1;
          let near=closeCell;
          if(viewCull && near && (b.type==='palm' || b.type==='laurel')){
            const hero=b.type==='laurel' && row.variant===1;
            // Preserve smaller, denser laurel leaves in street and
            // middle-distance canopy views. The taller palm fans read farther.
            const limit=hero ? 880 : b.type==='laurel' ? (compact?530:710) : (compact?385:475);
            near=row.detail.distanceToPoint(cameraPose)<limit+(row.fullLeaves?75:0);
            row.fullLeaves=near;
          }
          if(b.type==='grass' && !near)continue;
          if(b.type==='grass' && b.variant===6 &&
            (winter || viewCull && row.bounds.distanceToPoint(cameraPose)>(compact?405:590)))continue;
          if(b.type==='parasol'||b.type==='seating'||b.type==='ballast'){if(delta>4 || lateral>4)continue;}
          else if(b.type!=='grass' && (b.far ? near || delta>6 || lateral>5 : !near))continue;
        } else if(b.far ? delta<2||delta>7 : delta>1)continue;
        if(viewCull && !frustum.intersectsBox(row.bounds)){
          // Keep nearby off-screen shadow casters. Relax each plane test
          // for the accumulated translation/rotation between cull updates.
          const reach=65+.065*camera.position.distanceTo(row.bounds.getCenter(temp.position));
          const outside=frustum.planes.some(plane=>{
            const n=plane.normal,min=row.bounds.min,max=row.bounds.max;
            return plane.distanceToPoint(temp.position.set(n.x>0?max.x:min.x,n.y>0?max.y:min.y,n.z>0?max.z:min.z)) < -reach;
          });
          const shadow=m.castShadow && Math.abs(row.band-band)<=2 && Math.abs(row.column-column)<=2;
          if(outside){
            if(shadow)shadowOnly.push(row);
            continue;
          }
        }
        active.push(row);
      }
      const visibleBands=active.length;
      active.push(...shadowOnly);
      if(b.active && b.visibleBands===visibleBands && b.active.length===active.length && active.every((r,i)=>r===b.active[i]))continue;
      b.visibleBands=visibleBands;
      m.userData.visibleInstances=active.slice(0,visibleBands).reduce((n,row)=>n+row.samples.length,0);
      b.active=active;let n=0;
      const sink=m.geometry.getAttribute('rootSink');
      for(const row of active){
        m.instanceMatrix.array.set(row.matrices,n*16);
        if(sink)sink.array.set(row.rootSink,n);
        n+=row.samples.length;
      }
      if(sink)sink.needsUpdate=true;
      m.userData.shadowInstances=n;m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;
      if(n)m.computeBoundingSphere();
    }
  };
}
