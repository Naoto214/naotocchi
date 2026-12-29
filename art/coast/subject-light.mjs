// Sample the openings that already light the furnished rooms. Positions are in
// renderer space (the walking map's north is -Z). Only the sea trial uses this.
export function subjectLightField(THREE){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89,side:THREE.DoubleSide});
  const exposure={value:new THREE.Vector4()},windowLight={value:new THREE.Vector4()},lamp={value:new THREE.Vector3()},key={value:new THREE.Vector3()};
  material.customProgramCacheKey=()=>'coast-subject-irradiance-v1';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{coastExposure:exposure,coastLamp:lamp,coastWindow:windowLight,coastKey:key});
    shader.vertexShader='varying vec3 subjectPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nsubjectPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 subjectPoint;uniform vec4 coastExposure,coastWindow;uniform vec3 coastLamp,coastKey;\n'+shader.fragmentShader
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        vec3 outward=inverseTransformDirection(normal,viewMatrix);
        float indoors=coastExposure.x, opening=coastExposure.y;
        float under=1.-smoothstep(-.82,.34,outward.y);
        // The eaves shelter the sun. Openings admit cool sky; only the close
        // pendant lights the side of the animal that actually faces it.
        reflectedLight.directDiffuse*=1.-indoors*.35;
        reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.70,.75,.84)+vec3(.23,.25,.27)*opening,indoors);
        vec3 toOpening=coastWindow.xyz-subjectPoint;
        float portal=.5+.5*dot(outward,toOpening*inversesqrt(max(1.,dot(toOpening,toOpening))));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.20,.23,.27)*indoors*opening*portal;
        vec3 toLamp=coastLamp-subjectPoint;
        float lampSquare=max(dot(toLamp,toLamp),1.);
        float wrap=clamp(.32+.68*dot(outward,toLamp*inversesqrt(lampSquare)),0.,1.);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.57,.29)*coastExposure.z*indoors
             *wrap/(1.+lampSquare*.00015);
        // Indirect fill stays in the character's own palette. The warm edge
        // comes from the existing sun-lit diffuse term and disappears in shade.
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        float behind=.5+.5*dot(outward,coastKey);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.064+vec3(.073,.065,.048)*under)*(1.-.26*indoors);
        // Backlit silhouette gets a narrow skylight fringe at the shore and
        // a weaker one from the inside of an opening. It retains the albedo.
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*coastWindow.w*(.042+.18*rim)*(.32+.68*behind)
          *mix(1.,.42+.42*opening,indoors);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.20,.105,.042)*coastExposure.w
           *(.48+2.40*rim)*behind*(1.-indoors);
        reflectedLight.directDiffuse+=reflectedLight.directDiffuse*rim*behind*vec3(.25,.13,.05)*coastExposure.w;
      `);
  };
  function update(facilities,actor,env,air,sun){
    const night=env.time==='night',evening=env.time==='evening',cloud=Math.min(1,air?.cover||0);
    windowLight.value.set(actor.x,140,-actor.z+80,night?.24:evening?.9:1-.35*cloud);
    const light=exposure.value.set(0,1,0,evening?1-cloud:0);key.value.subVectors(sun.position,sun.target.position).normalize();
    for(const f of facilities){
      if(!f.fixtures?.length)continue;
      const east=f.width*.5-Math.abs(actor.x-f.x),along=actor.z-f.z;
      const edge=Math.min(east,f.depth*.5-Math.abs(along));
      if(edge<=-15)continue;
      // A continuous entrance transition, independent of the camera's room label.
      const t=Math.min(1,(edge+15)/40),depth=f.depth*.5+along;
      const door=Math.max(0,1-Math.hypot(actor.x-f.doorX,depth)/220);
      const window=1/(1+east*east*.00009+along*along*.00012);
      light.x=t*t*(3-2*t);light.y=(.62*window+.38*door)*(night?.08:evening?.67:1)*(1-.32*cloud);
      if(door>=window*.75)windowLight.value.set(f.doorX,106,-f.z+f.depth*.5,windowLight.value.w);
      else windowLight.value.set(f.x+(actor.x>=f.x?1:-1)*f.width*.5,113,-f.z,windowLight.value.w);
      light.z=night?1.18:evening?.79:.12+.18*cloud;
      const fixture=f.fixtures[0];lamp.value.set(fixture.x-4,f.eaveHeight-61,-fixture.z+(f.use==='fish'||f.spot==='hut'?22:-18));
      break;
    }
  }
  return {material,update};
}

// Sample the lowest vertices of each animated leg once. Characters with
// different rigs keep their usual body footprint. The same instanced contact
// mesh supplies all four paws, including while the animal turns or stops.
export function walkingPawContacts(T){
  const cache=new WeakMap(), point=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,1,0);
  const stamp=new T.Object3D();
  const feet=['legFL','legFR','legBL','legBR'];
  function pads(inst){
    const result=[];
    for(const name of feet){
      const mesh=inst.bones?.[name]?.children.find(child=>child.isMesh);
      if(!mesh)return [];
      const g=mesh.geometry; if(!g.boundingBox)g.computeBoundingBox();
      const {min,max}=g.boundingBox, cutoff=min.y+(max.y-min.y)*.13;
      let loX=Infinity,hiX=-Infinity,loZ=Infinity,hiZ=-Infinity;
      const pos=g.attributes.position;
      for(let i=0;i<pos.count;i++)if(pos.getY(i)<=cutoff){
        const x=pos.getX(i),z=pos.getZ(i);
        loX=Math.min(loX,x);hiX=Math.max(hiX,x);loZ=Math.min(loZ,z);hiZ=Math.max(hiZ,z);
      }
      if(!(hiX>loX && hiZ>loZ))return [];
      result.push({mesh,tip:new T.Vector3((loX+hiX)/2,min.y,(loZ+hiZ)/2),rx:(hiX-loX)*.64,rz:(hiZ-loZ)*.64});
    }
    return result;
  }
  return function contact(inst,player,terr,ground,shadows){
    if(!inst||!terr||player.coastFoot?.wet||player.coastDiningSeat||player.coastFireSeat||shadows.count+4>shadows.instanceMatrix.count)return;
    let bind=cache.get(inst);
    if(!bind){bind={pads:pads(inst),x:Infinity,z:Infinity,dx:0,dz:0};cache.set(inst,bind);}
    if(!bind.pads.length)return;
    const {x,z}=player;
    if(Math.hypot(x-bind.x,z-bind.z)>3 || bind.deck!==player.deckHeight){
      bind.x=x;bind.z=z;bind.deck=player.deckHeight;
      const floor=player.deckHeight!=null;
      bind.dx=floor?0:(terr.walkY(x+5,z)-terr.walkY(x-5,z))*.1;
      bind.dz=floor?0:(terr.walkY(x,z+5)-terr.walkY(x,z-5))*.1;
    }
    normal.set(-bind.dx,1,bind.dz).normalize();
    stamp.quaternion.setFromUnitVectors(up,normal);stamp.rotateY(inst.holder.rotation.y);
    for(const pad of bind.pads){
      pad.mesh.updateWorldMatrix(true,false);point.copy(pad.tip).applyMatrix4(pad.mesh.matrixWorld);
      const y=ground+(point.x-x)*bind.dx+(-point.z-z)*bind.dz;
      // A lifted foot loses its contact progressively; a raised deck takes
      // precedence over the slope of the beach below it.
      const light=Math.max(0,1-Math.max(0,point.y-y-3)/23);
      if(light<.12)continue;
      stamp.position.set(point.x,y+.12,point.z);
      stamp.scale.set(pad.rx*inst.scale*light,1,pad.rz*inst.scale*light);
      stamp.updateMatrix();shadows.setMatrixAt(shadows.count++,stamp.matrix);
    }
  };
}
