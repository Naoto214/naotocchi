import {habitats} from '../living/wildlife-habitats.mjs';
import {paintAnimal, regionalBird} from './wildlife-art.mjs';
import {perchSites, perchFor, approachPerch} from './wildlife-perches.mjs';

import {birdLift, insectVisit, schoolSpread} from '../v14/wildlife-motion.mjs';
import {sampleWaterOffset} from '../living/painted-water-v14.mjs';

const width = 1024, height = 1536;
const twoPi = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
const smooth = x => { const t = clamp(x, 0, 1); return t*t*(3-2*t); };
const aquatic = kind => kind === 'fish' || kind === 'jelly';
const clips = new WeakMap();

const perchingHabitats = new Map(perchSites.map(site=>{
  const [l,t,r,b]=site.bounds;
  const zone=[[l/width,t/height],[r/width,t/height],[r/width,b/height],[l/width,b/height]];
  const size=site.kind==='kingfisher'?22:site.kind==='bird'?10:site.kind==='dragonfly'?14:17;
  return [site,{kind:site.kind,zone,size,depth:site.kind==='bird'?.12:.70}];
}));

function random(seed, index) {
  let x = Math.imul(index + 1, 0x9e3779b1) ^ seed;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

function frequency(h, env) {
  const {region, season, time, weather} = env;
  if (h.seasons && !h.seasons.includes(season) || h.hours && !h.hours.includes(time)) return 0;
  const wet = weather === 'rain' || weather === 'snow';
  const night = time === 'night', dusk = time === 'evening';
  switch (h.kind) {
    case 'jelly':
      return (season === 'winter' ? .55 : .85) * (night || dusk ? 1.25 : .8);
    case 'fish':
      return (season === 'winter' ? .46 : season === 'summer' ? 1.25 : .8) *
        (region === 'deepsea' ? (night ? .75 : 1) : (night ? .12 : wet ? .52 : 1));
    case 'bird':
      if (night || wet) return 0;
      return (season === 'winter' ? .42 : .88) * (time === 'morning' ? 1.2 : dusk ? .64 : 1);
    case 'dragonfly':
      if (night || wet || season === 'winter') return 0;
      return (season === 'autumn' ? 1.1 : season === 'summer' ? 1 : .12) * (dusk ? .65 : 1);
    case 'butterfly':
      if (region === 'star_stop') return season === 'winter' ? .35 : night ? 1.1 : .8;
      if (night || wet || season === 'winter' && region !== 'jungle') return 0;
      return (season === 'spring' ? 1.25 : season === 'summer' ? 1 : .38) * (dusk ? .22 : 1);
    default:
      return 0;
  }
}

function geometry(h) {
  if (clips.has(h)) return clips.get(h);
  const points = h.zone.map(([x,y]) => [x*width,y*height]);
  const path = new Path2D();
  points.forEach(([x,y],i) => i ? path.lineTo(x,y) : path.moveTo(x,y));
  path.closePath();
  const xs = points.map(p => p[0]);
  const shape = {path, points, left:Math.min(...xs), right:Math.max(...xs)};
  clips.set(h,shape);
  return shape;
}

// At each x the convex habitat supplies one continuous column of open air or water.
function columnY(points, x, fraction) {
  let top = Infinity, bottom = -Infinity;
  for (let i=0, j=points.length-1; i<points.length; j=i++) {
    const [ax,ay] = points[j], [bx,by] = points[i];
    if (ax === bx || x < Math.min(ax,bx) || x > Math.max(ax,bx)) continue;
    const y = ay + (by-ay) * (x-ax)/(bx-ax);
    top = Math.min(top,y);
    bottom = Math.max(bottom,y);
  }
  return top + (bottom-top)*fraction;
}

function encounter(track, index, env) {
  const {choices, total, seed, spacing, firstDelay} = track;
  const pick = n => random(seed,index*97+n);
  const immediate = index === 0 && firstDelay < 3 && total >= .4;
  if (!immediate && pick(0) > Math.min(.94,.09+.73*total)) return null;
  let choice = pick(1)*total;
  let h = (choices.find(item => (choice -= item.weight) <= 0) || choices.at(-1)).h;
  const kind = h.kind;
  const species = kind === 'kingfisher' ? kind : kind === 'bird' ? regionalBird(env.region,env.season) : null;
  // Keep ordinary crossings beside registered visits. The nearest fish school
  // remains free to pass the lake shore while a kingfisher is resting.
  const site = (kind==='kingfisher' || pick(12)<.64) && perchFor(env,kind);
  if(site) h=perchingHabitats.get(site);
  const flock = !site && kind === 'bird' && env.season === 'autumn' &&
    ['countryside','sea','city','mountain'].includes(env.region) && pick(10) < .48;
  const count = flock ? 2 + Number(pick(11) > .55) : kind === 'fish' ? 2 + Math.floor(pick(2)*(env.season === 'summer' ? 5 : 3)) : 1;
  const duration = site ? 10+pick(3)*3 : kind === 'jelly' ? 13+pick(3)*6 : kind === 'bird' ? 4+pick(3)*3 : 7+pick(3)*5;
  // Each school shares a heading, but individual beats, depth offsets and lengths persist for its entire pass.
  const members = Array.from({length: count}, (_,i) => ({
    phase:pick(16+i*5)*twoPi, pace:.9+.23*pick(17+i*5), lane:.055*(pick(18+i*5)-.5),
    scale:.91+.18*pick(19+i*5), variant:Math.floor(pick(20+i*5)*4096)
  }));
  return {h, shape:geometry(h), members, duration, species, site,
    turning:kind==='fish' && ['sea','deepsea','memory_lake'].includes(env.region) && pick(13)<.48,
    start:index === 0 ? Math.min(firstDelay,spacing-duration-1) : pick(4)*(spacing-duration-1),
    right:pick(5)>.5, lane:.32+.36*pick(6), phase:pick(7)*twoPi, speed:.85+.38*pick(8),
    bend:pick(9)*twoPi, style:{region:env.region,season:env.season,time:env.time,depth:h.depth,glide:false}};
}

// A shallow U-turn seen from the side. Horizontal velocity changes sign
// at its apex, with a depth arc and foreshortening instead of a sprite flip.
export function schoolTurn(progress,index) {
  const t=clamp((progress-index*.018)/.96,0,1);
  return {u:.18+.53*Math.sin(Math.PI*t),depth:.19*(1-Math.cos(Math.PI*t))/2,
    heading:clamp(Math.cos(Math.PI*t)*3,-1,1)};
}

function paintVisit(ctx,rect,visit,age,limit,opacity,seconds,wind,weather) {
  const {h,shape,members,duration,phase,speed,right,style} = visit, kind = h.kind;
  const progress = age/duration;
  const fade = smooth(age/.7)*smooth((duration-age)/.9)*opacity;
  if (!(fade > 0)) return;
  const isAquatic = aquatic(kind);
  const drift = isAquatic
    ? sampleWaterOffset(style.region,h.depth,seconds,wind,weather,style.time,style.season) : null;
  const n = Math.min(members.length,limit);
  ctx.save();
  ctx.translate(rect.left,rect.top);
  ctx.scale(rect.width/width,rect.height/height);
  ctx.clip(shape.path);
  ctx.globalAlpha *= fade * (.55+.38*h.depth);
  for (let i=0;i<n;i++) {
    const member = members[i];
    const offset = (i-(members.length-1)/2), beat = age*speed;
    let u = .13+.74*progress, v = visit.lane, angle = 0;
    let cycle = phase + beat*6, lift = 1, heading = 1;
    switch (kind) {
      case 'kingfisher':
      case 'bird': {
        const individualBeat = beat*member.pace, turn = visit.bend+progress*Math.PI;
        lift = birdLift(individualBeat,member.phase,['eagle','tern'].includes(visit.species)?'soarer':'songbird');
        u += offset*.073+.008*Math.sin(turn+member.phase);
        v += Math.abs(offset)*.085+.14*Math.sin(turn)+.031*Math.sin(individualBeat*1.4+member.phase);
        angle = .095*Math.cos(turn)+.035*lift*Math.sin(individualBeat+member.phase);
        cycle = member.phase+individualBeat*(['tern','eagle'].includes(visit.species) ? 10 : 15);
        break;
      }
      case 'butterfly': {
        const path = insectVisit(progress, phase);
        const hovering = Math.exp(-Math.pow((progress-.48-.055*Math.cos(phase))/.15,2));
        u = .13+.74*path+(.036-.027*hovering)*Math.sin(beat*2.1+phase);
        v += (.16-.11*hovering)*Math.sin(beat*1.6+phase)+.048*Math.sin(beat*2.85);
        angle = (.29-.14*hovering)*Math.cos(beat*1.6+phase);
        cycle = phase+beat*22;
        break;
      }
      case 'dragonfly': {
        const leg = progress*4;
        u = .12+.76*(Math.floor(leg)+smooth((leg%1-.32)/.55))/4;
        v += .13*Math.sin(u*11+phase)+.011*Math.sin(beat*9);
        angle = .075*Math.cos(u*11+phase);
        cycle = phase+beat*38;
        break;
      }
      case 'fish':
        const spread = schoolSpread(beat,phase,i);
        if(visit.turning) {
          const turn=schoolTurn(progress,i);
          u=turn.u; v+=turn.depth; heading=turn.heading;
        }
        u += offset*spread*Math.max(.046,1.4*h.size/(shape.right-shape.left))+.012*Math.sin(beat*1.25+member.phase);
        v += offset*.045*spread+member.lane+.09*Math.sin(beat*.7+phase)+.055*Math.sin(beat*1.55+member.phase);
        angle = .08*Math.cos(beat*.7+phase)+.05*Math.cos(beat*1.55+member.phase);
        cycle = member.phase+beat*6.5*member.pace;
        break;
      case 'jelly':
        u = .45+.14*Math.sin(progress*3+phase)+.08*progress;
        v = .76-.48*progress+.024*Math.sin(beat*1.85+phase);
        angle = .07*Math.sin(beat*.53+phase);
        cycle = phase+beat*1.85;
        break;
    }
    if (!right) u = 1-u;
    if (!isAquatic) {
      // A bird trims its course in gusts. The lighter insects drift farther.
      u += Math.min(2.5,wind)*(kind === 'bird' ? .004 : .012)*
        (.6+.4*Math.sin(beat*.8+member.phase));
    }
    let x = shape.left+(shape.right-shape.left)*clamp(u,.025,.975);
    let y = columnY(shape.points,x,clamp(v,.09,.91));
    if (!Number.isFinite(y)) continue;
    const size = h.size * member.scale;
    let rest=0;
    if(visit.site) {
      const pose=approachPerch(visit.site,progress,member.phase,wind);
      const foot=kind==='bird'||kind==='kingfisher'?.14:kind==='dragonfly'?.07:.06;
      x=pose.x; y=pose.y-foot*size; rest=pose.rest;
      angle*=1-rest;
    }
    ctx.save();
    ctx.translate(x+(drift ? drift.x*width/320 : 0),y+(drift ? drift.y*height/480 : 0));
    ctx.scale(visit.site || right || kind==='jelly' ? size : -size,size);
    if(visit.turning){
      const frontal=1-Math.abs(heading);
      if(frontal>.03){
        ctx.save();ctx.globalAlpha*=frontal*.64;ctx.fillStyle='#73989b';
        ctx.beginPath();ctx.ellipse(0,0,.085,.11,0,0,twoPi);ctx.fill();ctx.restore();
      }
      ctx.scale(heading,1);
    }
    ctx.rotate(angle);
    paintAnimal(ctx,kind,visit.species,cycle,lift,rest,member.variant,style);
    ctx.restore();
  }
  ctx.restore();
}

function sceneTracks(env, seed) {
  const choices = [[],[]];
  for (const h of habitats[env.region] || []) {
    const weight = frequency(h,env);
    if (weight > 0) choices[h.secondTrack ? 1 : 0].push({h,weight});
  }
  const kingfisher = perchFor(env,'kingfisher');
  if(kingfisher) choices[0].push({h:perchingHabitats.get(kingfisher),weight:.77});
  const tracks = choices.filter(group => group.length).map((group,i) => {
    const total = group.reduce((sum,item) => sum+item.weight,0);
    const trackSeed = (random(seed,4103+i)*4294967296) >>> 0;
    const quiet = Math.min(2.5,1/Math.max(.1,total));
    const spacing = 19 + 7*quiet + random(trackSeed,85)*8 + (env.weather === 'cloudy' ? 3 : 0);
    return {choices:group, total, spacing, seed:trackSeed, lastIndex:-1, visit:null};
  });
  // Either occupied habitat may be the first to appear. Their later visits run on independent periods.
  if (tracks.length === 2 && random(seed,83) < tracks[1].total/(tracks[0].total+tracks[1].total)) tracks.reverse();
  tracks.forEach((track,i) => {
    track.firstDelay = i === 0 ? .65+random(track.seed,84)*1.8 : 4+random(track.seed,84)*14;
  });
  return tracks;
}

// A frame under load first drops school members, then the accompanying visit, then all wildlife.
const singleTrackLimits = [6,3,2];
const pairedTrackLimits = [[4,2],[2,1],[2,0]];

export function createWildlife(seed) {
  let region, season, time, weather, began = 0, tracks = [];
  return function paintWildlife(ctx,rect,env,seconds,quality=0,opacity=1,air={}) {
    if (quality >= 3 || env.reducedMotion || !(opacity > 0)) return;
    if (region !== env.region || season !== env.season || time !== env.time || weather !== env.weather) {
      ({region,season,time,weather} = env);
      let sceneSeed = seed|0;
      for (const ch of [region,season,time,weather].join('/')) sceneSeed = Math.imul(sceneSeed,31)+ch.charCodeAt(0)|0;
      tracks = sceneTracks(env,sceneSeed);
      began = seconds;
    }
    const elapsed = Math.max(0,seconds-began);
    const tier = clamp(Math.floor(quality),0,2);
    for (let i=0; i<tracks.length; i++) {
      const limit = tracks.length === 1 ? singleTrackLimits[tier] : pairedTrackLimits[tier][i];
      if (!limit) continue;
      const track = tracks[i];
      const index = Math.floor(elapsed/track.spacing);
      if (index !== track.lastIndex) {
        track.visit = encounter(track,index,env);
        track.lastIndex = index;
      }
      if (!track.visit) continue;
      const age = elapsed-index*track.spacing-track.visit.start;
      if (age>0 && age<track.visit.duration) paintVisit(ctx,rect,track.visit,age,limit,opacity,seconds,air.wind ?? 1,weather);
    }
  };
}
