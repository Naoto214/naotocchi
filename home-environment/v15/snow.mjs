// Keep the individual trajectories and soft edges of the painted snow. On
// constrained devices, sample the snowfall intensity when a flake starts its
// journey. Its membership is then stable until it reaches the ground.
import {FALL_HEADROOM} from '../home-atmosphere-fx.mjs';
import {fallTrack} from '../v14/atmosphere.mjs';

const worlds = new WeakMap();
const colors = {
  morning:'250,250,246', day:'249,252,255',
  evening:'255,237,221', night:'209,222,244'
};

function brush(document, color) {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 32;
  const ink = stamp.getContext('2d');
  const light = ink.createRadialGradient(14,13,1,16,16,15);
  light.addColorStop(0,'rgba('+color+',1)');
  light.addColorStop(.46,'rgba('+color+',.88)');
  light.addColorStop(.76,'rgba('+color+',.50)');
  light.addColorStop(1,'rgba('+color+',0)');
  ink.fillStyle = light;
  ink.fillRect(0,0,32,32);
  return stamp;
}

function startTracks(count) {
  return Array.from({length:Math.ceil(count*FALL_HEADROOM)}, (_,i) => {
    const {born, duration} = fallTrack('snow',i,0,0);
    return {firstBirth:born, duration, cycle:null, present:false};
  });
}

export function paintLowSnow(ctx, rect, env, mood, seconds, options) {
  const {wind, seed=0, tier, amount, document} = options;
  const count = tier >= 2 ? 16 : 30;
  const color = colors[env.time] || colors.day;
  let world = worlds.get(ctx);
  if (!world || world.count!==count || world.color!==color || world.seed!==seed ||
      world.region!==env.region || world.season!==env.season) {
    const stamp = world?.color===color ? world.stamp : brush(document,color);
    world = {count,color,seed,region:env.region,season:env.season,stamp,tracks:startTracks(count)};
    worlds.set(ctx,world);
  }
  const scale = Math.min(1.5, rect.height/720);
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.left,rect.top,rect.width,rect.height);
  ctx.clip();
  for (let i=0; i<world.tracks.length; i++) {
    const track = world.tracks[i];
    const cycle = Math.floor((seconds-track.firstBirth)/track.duration);
    if (track.cycle!==cycle) {
      track.cycle = cycle;
      const born = track.firstBirth + cycle*track.duration;
      track.present = i < count*(amount ? amount('snow',born) : 1);
    }
    if (!track.present) continue;
    const flake = fallTrack('snow',i,seconds,wind,seed);
    if (flake.alpha<=0 || flake.x<-.03 || flake.x>1.03 || flake.y<-.03 || flake.y>1.03) continue;
    const x = rect.left+flake.x*rect.width;
    const y = rect.top+flake.y*rect.height;
    const size = (1.2+flake.depth*3.8)*scale;
    ctx.globalAlpha = flake.alpha*(.20+.5*flake.depth);
    ctx.drawImage(world.stamp,x-size,y-size*.85,2*size,1.7*size);
  }
  ctx.restore();
}
