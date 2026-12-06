// Wind erodes the bare lee slopes in the seasonal desert paintings. Coordinates
// are in the 1000 × 1500 art plane, below the sea and outside the scrub patches.
const lanes = [
  {x:120,y:554,run:191,drop:39,spread:6,depth:.54},
  {x:391,y:634,run:242,drop:26,spread:9,depth:.70},
  {x:370,y:956,run:226,drop:18,spread:14,depth:1}
];
const smooth = v => {const t = Math.max(0,Math.min(1,v)); return t*t*(3-2*t);};
const frac = x=>x-Math.floor(x);
const seeded = i => frac(Math.sin(i*78.31+47.3)*47817.33);
const grains = Array.from({length:30},(_,i)=>({
  across:seeded(i*5), scatter:seeded(i*5+1)-.5, phase:seeded(i*5+2),
  bounce:2+seeded(i*5+3)*3, size:.7+seeded(i*5+4)*1.4
}));
const colors = {morning:'#ffdeae',day:'#fff2ce',evening:'#ffc690',night:'#a4bbd9'};

export function sandActivity(scene, weather, wind, seconds, visit) {
  if (scene.region !== 'desert' || !['sunny','cloudy'].includes(weather)) return 0;
  const gust = Math.sin(seconds*.237+visit*17)*.72 + Math.sin(seconds*.113+visit*29)*.28;
  return smooth((wind-.80)/.57) * smooth((gust-.03)/.58);
}

export function paintDuneSand(ctx, scene, weather, wind, seconds, visit, quality) {
  if (quality >= 3 || !scene.season) return;
  ctx.save();
  ctx.strokeStyle = colors[scene.time];
  ctx.lineCap = 'round';
  const daylight = scene.time === 'night' ? .43 : 1;
  const dryness = scene.season === 'winter' ? .65 : 1;
  for (let j=0;j<lanes.length;j++) {
    const lane = lanes[j];
    const gust = sandActivity(scene,weather,wind,seconds-j*1.3,visit);
    if (gust <= .01) continue;
    const travel = (seconds+visit*41)/(5.6-j*.65)+j*.38;
    const p = frac(travel);
    const opacity = daylight*dryness*gust*smooth(p/.2)*smooth((1-p)/.37);
    globalThis.homeSoundSignals?.sand(seconds,opacity);
    // A patch of grains repeatedly lifts and settles while advancing downslope.
    // Both ends of its traverse fade before the source moves to the next patch.
    const start = seeded(Math.floor(travel)*23+j)*46;
    const count = quality > 1 ? 12 : grains.length;
    for (let i=0;i<count;i++) {
      const g = grains[i];
      const offset = g.across-.5;
      const hop = Math.abs(Math.sin((p*g.bounce+g.phase)*Math.PI));
      const x = lane.x + start + p*lane.run + offset*(64+76*p)*lane.depth;
      const y = lane.y + p*lane.drop + offset*lane.drop*.24 + g.scatter*lane.spread
        - hop*hop*(3+6*p)*gust*lane.depth;
      ctx.globalAlpha = opacity*(.36+.37*g.across);
      ctx.lineWidth = g.size*lane.depth;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+lane.depth*(1.8+3.7*hop),y-.4*hop); ctx.stroke();
    }
  }
  ctx.restore();
}
