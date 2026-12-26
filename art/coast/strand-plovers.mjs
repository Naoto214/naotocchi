// The two feeding grounds are on dry sand along the same coastal walk.
// The bird runs upshore when a walker closes in, then flies to the other patch.
const feedingZ = 5435;
const turn = 2 * Math.PI;

export function ploverPatches(bank) {
  return [0, 1].map(side => {
    const z = feedingZ + side * 52;
    return {x: bank(z) + 87 + side * 26, z};
  });
}

export function spendsDayOnStrand(env) {
  return env.time !== 'night' && env.weather !== 'snow' && env.weather !== 'storm';
}

export function createPloverWalk(patches, individual) {
  let side = individual, elapsed = 0, airborne = false, previous = null, walked = 0;
  let perchedSince = 0, from = null, to = null;
  const pose = {x: 0, z: 0, height: 0, yaw: 0, peck: 0, flying: false, phase: 0};
  function feed(seconds) {
    const phase = seconds * .34 + individual * 2.6;
    pose.x = patches[side].x + 12 * Math.sin(phase);
    pose.z = patches[side].z + individual * 16 + 16 * Math.cos(phase * .64);
    pose.yaw = Math.atan2(-10.24 * Math.sin(phase * .64), 12 * Math.cos(phase));
    pose.height = .25 * Math.abs(Math.sin(phase * 4.8));
    pose.peck = Math.pow(Math.max(0, Math.sin(phase * 2.6)), 5);
  }
  return function step(seconds, player) {
    const dt = previous === null ? 0 : Math.min(.35, Math.max(0, seconds - previous));
    previous = seconds;
    walked += dt;
    if (!airborne) {
      feed(walked);
      if (walked - perchedSince > 1.1 && Math.hypot(player.x - pose.x, player.z - pose.z) < 53) {
        from = {x: pose.x, z: pose.z};
        side = 1 - side;
        // Use the foraging pose at landing time so the last wingbeat joins the walk.
        feed(walked + 2.65);
        to = {x: pose.x, z: pose.z};
        airborne = true;
        elapsed = 0;
      }
    }
    if (airborne) {
      elapsed += dt;
      const u = Math.min(1, elapsed / 2.65), arc = Math.sin(Math.PI * u);
      const sweep = side === 0 ? 1 : -1;
      pose.x = from.x + (to.x - from.x) * u + sweep * 29 * arc;
      pose.z = from.z + (to.z - from.z) * u;
      pose.yaw = Math.atan2(to.z - from.z, to.x - from.x + sweep * 29 * Math.PI * Math.cos(Math.PI * u));
      pose.height = 59 * arc;
      pose.peck = 0;
      pose.phase = elapsed * 3.6 * turn + individual;
      if (u === 1) { airborne = false; perchedSince = walked; feed(walked); }
    }
    pose.flying = airborne;
    return pose;
  };
}

function plumage(T, keep) {
  const points = [], lit = [], lifted = [], lowered = [], tint = new T.Color();
  function face(a,b,c,colour,wing = 0) {
    tint.set(colour);
    for (const p of [a,b,c]) {
      points.push(...p); lit.push(tint.r,tint.g,tint.b);
      for (const [dst,raised] of [[lifted,true],[lowered,false]]) {
        if (!wing) { dst.push(...p); continue; }
        // The folded primary feathers point aft. In flight they fan sideways from the shoulder.
        const drag = Math.max(0, 1.3 - p[0]) * .82;
        dst.push(p[0] + drag * .62,
          p[1] + drag * (raised ? .98 : -.52),
          p[2] + wing * drag * (raised ? 1.02 : 1.42));
      }
    }
  }
  function body(rows, shades) {
    const sides = 10;
    function vertex(row,k) {
      const a = k * turn / sides;
      return [row[0],row[1] + Math.cos(a) * row[2],Math.sin(a) * row[3]];
    }
    for(let i=1;i<rows.length;i++) for(let k=0;k<sides;k++) {
      const a=vertex(rows[i-1],k),b=vertex(rows[i],k),c=vertex(rows[i],k+1),d=vertex(rows[i-1],k+1);
      const colour = shades(i, Math.cos((k+.5)*turn/sides));
      face(a,b,c,colour); face(a,c,d,colour);
    }
  }
  body([[-12,8,.3,.3],[-7.5,8.1,2.9,3],[-2.2,8.9,4.3,4.5],[2.5,9.4,4.3,4.8],[5.6,10,2.5,3.5],[6.7,10,0,0]],
    (i,ny)=>ny>.22?'#9c9078':ny>-.32?'#bcaf92':'#f3e8d1');
  body([[2.2,13,.1,.1],[3.4,13.4,2.6,2.8],[5.8,14,3.1,3.25],[7.7,13.6,2.8,2.7],[9,13.2,1.2,1.6],[9.2,13,0,0]],
    (i,ny)=>ny>.36?'#ad9676':(ny>-.22&&i>=2&&i<=4?'#413b32':'#f0e4cd'));
  body([[8.4,13,.8,1.1],[11.8,12.8,.52,.65],[13.4,12.45,.08,.08]],()=> '#322f2e');
  for(const s of [-1,1]){
    const root=[1.5,12,2.2*s],wrist=[-2.8,10.8,4.85*s],tip=[-13,7.35,2.6*s],back=[-4.2,12.6,2.4*s],bar=[-6.2,10.6,3.95*s];
    face(root,back,wrist,'#a49375',s);face(wrist,back,bar,'#e9dbc4',s);face(bar,back,tip,'#675f54',s);face(wrist,bar,tip,'#8a7f69',s);
    face([1.6,7,2*s],[1.1,1,2*s],[.4,1,2*s],'#665c50');
    face([1,1.25,2*s],[3.4,.56,2.8*s],[.6,.62,1.9*s],'#665c50');
    face([5.6,14.4,3.13*s],[6.6,14,3.19*s],[6.25,14.96,3.08*s],'#171e1f');
  }
  const geom=keep(new T.BufferGeometry());
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(lit,3));
  geom.morphAttributes.position=[new T.Float32BufferAttribute(lifted,3),new T.Float32BufferAttribute(lowered,3)];
  geom.computeVertexNormals(); geom.computeBoundingSphere();
  return geom;
}

// Pale, forked impressions lead from the dry beach down to the feeding birds.
function addFootprints(T, scene, keep, patch, surfaceY) {
  const path = [];
  for (let step = 0; step < 22; step++) {
    const u = step/21, x = patch.x + 141 - 116*u + 5*Math.sin(step*.84);
    const z = patch.z - 89 + 63*u + 8*Math.sin(u*4);
    for (const toe of [-.76, 0, .76]) {
      const theta = 2.62+toe, dx=Math.cos(theta), dz=Math.sin(theta);
      const length = toe === 0 ? 4.2 : 3.2;
      for (const [vx,vz] of [[x+dz*.8,z-dx*.8],[x+dx*length,z+dz*length],[x-dz*.8,z+dx*.8]]) {
        path.push(vx, surfaceY(vx,vz)+.45, -vz);
      }
    }
  }
  const geometry=keep(new T.BufferGeometry());
  geometry.setAttribute('position',new T.Float32BufferAttribute(path,3));
  geometry.computeVertexNormals();
  const material=keep(new T.MeshLambertMaterial({color:'#a08b6e', side:T.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2}));
  const stamps = new T.Mesh(geometry,material);
  stamps.name = 'life:plover-tracks'; scene.add(stamps);
  return {stamps, tip:{x:patch.x+139,z:patch.z-86}};
}

export function addStrandPlovers(T, scene, keep, patches, surfaceY) {
  const {stamps,tip} = addFootprints(T,scene,keep,patches[0],surfaceY);
  const geometry = plumage(T,keep);
  const material = keep(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const group = new T.Group();
  group.name = 'life:strand-plovers'; group.visible = false; scene.add(group);
  const flock = patches.map((_,i)=>{
    const bird = new T.Mesh(geometry,material);
    bird.scale.setScalar(i ? 1.05 : 1.17);
    group.add(bird);
    return {bird,step:createPloverWalk(patches,i),pose:null};
  });
  function update(seconds,player,env){
    stamps.visible = Math.hypot(player.x-tip.x,player.z-tip.z)<530 && env.weather!=='snow';
    group.visible = spendsDayOnStrand(env) && Math.hypot(player.x-patches[0].x,player.z-patches[0].z)<1000;
    if (!group.visible) return;
    for(const member of flock) {
      const {bird,step}=member, p=member.pose=step(seconds,player);
      bird.position.set(p.x,surfaceY(p.x,p.z)+p.height,-p.z);
      bird.rotation.set(0,p.yaw,-.24*p.peck,'YXZ');
      const weight = p.flying ? Math.min(1,p.height*.15) : 0;
      const sweep = .5+.5*Math.sin(p.phase);
      bird.morphTargetInfluences[0]=weight*sweep;
      bird.morphTargetInfluences[1]=weight*(1-sweep);
    }
  }
  function watchable(player){
    return group.visible && flock.some(({pose:p})=>p && !p.flying && Math.hypot(player.x-p.x,player.z-p.z)<170);
  }
  function atTracks(p) { return stamps.visible && Math.hypot(p.x-tip.x,p.z-tip.z)<48; }
  return {update,watchable,atTracks};
}
