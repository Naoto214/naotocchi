const clamp01 = value => Math.max(0, Math.min(1, value));
function smooth(value) {
  const t = clamp01(value);
  return t*t*(3-2*t);
}

export function birdSpecies(region, season) {
  if (['city','countryside'].includes(region) && season !== 'winter') return 'swallow';
  if (region === 'sea' || region === 'mountain' || region === 'desert') return 'soarer';
  return 'songbird';
}

// Wing stroke envelope. A soaring bird holds extension longer between bouts.
export function birdLift(beat, phase, species) {
  const soaring = species === 'soarer';
  const signal = Math.sin(phase + beat*(soaring ? 1.17 : 1.77));
  return .06 + .94*smooth((signal+(soaring ? .17 : .39))/.76);
}

// The animal inspects a small patch of vegetation mid-visit. Its wings and
// fine-scale flight continue moving during the pause; no painted perch is assumed.
export function insectVisit(progress, phase) {
  const station = .46 + .12*Math.sin(phase);
  const arrival = .40 + .055*Math.cos(phase);
  const departure = arrival + .17;
  if (progress < arrival) return station*smooth(progress/arrival);
  if (progress <= departure) return station;
  return station + (1-station)*smooth((progress-departure)/(1-departure));
}

export function schoolSpread(beat, phase, index) {
  return .90 + .20*Math.sin(beat*.68 + phase - index*.16);
}

// Swallows have swept primaries and a deeply forked tail. The bird is only a
// few pixels wide at normal scale, so its shape carries the species detail.
export function paintSwallow(ctx, cycle, lift, dusk) {
  const stroke = Math.sin(cycle)*lift;
  const wrist = -.23 - .31*stroke;
  ctx.fillStyle = dusk ? '#6e6871' : '#63788a';
  ctx.beginPath();
  ctx.moveTo(.13, -.02);
  ctx.quadraticCurveTo(.04, -.19, -.35, wrist*.98);
  ctx.quadraticCurveTo(-.23, wrist*.39, -.16, .04);
  ctx.fill();
  ctx.fillStyle = dusk ? '#423e4a' : '#344957';
  ctx.beginPath();
  ctx.moveTo(.43,-.05);
  ctx.lineTo(.32,-.08);
  ctx.quadraticCurveTo(.24,-.19,.12,-.09);
  ctx.quadraticCurveTo(-.11,-.07,-.28,-.017);
  ctx.lineTo(-.56,-.15);
  ctx.lineTo(-.40,.02);
  ctx.lineTo(-.58,.18);
  ctx.lineTo(-.28,.065);
  ctx.quadraticCurveTo(.12,.14,.30,.008);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(.11,.015);
  ctx.quadraticCurveTo(-.01,-.035,-.12,.12-.16*stroke);
  ctx.lineTo(-.52,.25-.51*stroke);
  ctx.quadraticCurveTo(-.29,.10-.17*stroke,-.18,.026);
  ctx.closePath();
  ctx.fill();
}
