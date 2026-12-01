const waterColors = {
  ocean:  { back: '#3c7187', flank: '#9ccace', light: '#def3ed' },
  river:  { back: '#3d5c57', flank: '#819b82', light: '#cad3b4' },
  lake:   { back: '#43596a', flank: '#8a9ba4', light: '#ced6d0' },
  autumn: { back: '#66615f', flank: '#b2a18e', light: '#e3cfaa' },
  winter: { back: '#40576d', flank: '#93a8b6', light: '#d4e5ea' },
  abyss:  { back: '#48768a', flank: '#8cc4cf', light: '#c8f5ef' },
  dusk:   { back: '#494a66', flank: '#968ca8', light: '#dec6d2' },
  night:  { back: '#344956', flank: '#708998', light: '#a6c5c9' },
  glow:   { back: '#365575', flank: '#75b8c9', light: '#b5efed' },
};

function palette({region, season, time}) {
  if (time === 'night') return region === 'deepsea' ? waterColors.glow : waterColors.night;
  if (time === 'evening') return waterColors.dusk;
  if (season === 'winter') return waterColors.winter;
  if (season === 'autumn' && region !== 'deepsea') return waterColors.autumn;
  if (region === 'deepsea') return waterColors.abyss;
  if (region === 'memory_lake') return waterColors.lake;
  if (region === 'river_lake' || region === 'countryside') return waterColors.river;
  return waterColors.ocean;
}

function fish(ctx, phase, variant, color, opacity, underwater) {
  // The snout holds its course while the peduncle and tail tip beat out of phase.
  const peduncle = .06 * Math.sin(phase - .9);
  const tail = .17 * Math.sin(phase - 1.9);
  const height = (underwater ? .14 : .10) + (variant % 3) * .012;
  ctx.fillStyle = color.back;
  ctx.globalAlpha = opacity * .86;
  ctx.beginPath();
  ctx.moveTo(.52, -.006);
  ctx.bezierCurveTo(.44, -height, .17, -height * 1.22, -.05, -height * .82);
  ctx.quadraticCurveTo(-.26, peduncle - .06, -.35, peduncle - .023);
  ctx.quadraticCurveTo(-.44, tail - .085, -.58, tail - .13);
  ctx.quadraticCurveTo(-.54, tail - .047, -.49, tail);
  ctx.quadraticCurveTo(-.54, tail + .052, -.59, tail + .11);
  ctx.quadraticCurveTo(-.48, tail + .083, -.35, peduncle + .022);
  ctx.bezierCurveTo(-.2, peduncle + .055, .03, height * 1.17, .22, height * .87);
  ctx.quadraticCurveTo(.43, height * .72, .52, -.006);
  ctx.fill();

  // A narrow taper lets the surrounding painting show through the flank.
  ctx.fillStyle = color.flank;
  ctx.globalAlpha = opacity * (underwater ? .9 : .57);
  ctx.beginPath();
  ctx.moveTo(-.36, peduncle);
  ctx.bezierCurveTo(-.10, peduncle - .012, .18, -height * .68, .48, -.011);
  ctx.bezierCurveTo(.27, height * .72, .15, height * .96, -.04, height * .65);
  ctx.quadraticCurveTo(-.21, peduncle + .034, -.36, peduncle);
  ctx.moveTo(-.36, peduncle);
  ctx.quadraticCurveTo(-.47, tail - .047, -.58, tail - .13);
  ctx.lineTo(-.49, tail);
  ctx.lineTo(-.58, tail + .105);
  ctx.quadraticCurveTo(-.45, tail + .055, -.36, peduncle + .012);
  ctx.fill();

  ctx.fillStyle = color.light;
  ctx.globalAlpha = opacity * (underwater ? .8 : .44);
  ctx.beginPath();
  ctx.moveTo(-.23, peduncle * .63);
  ctx.quadraticCurveTo(.16, -height * .62, .39, -height * .36);
  ctx.quadraticCurveTo(.19, -height * .07, -.23, peduncle * .63);
  ctx.fill();
}

function jelly(ctx, phase, variant, color, opacity, luminous) {
  const beat = .5 + .5 * Math.sin(phase);
  const width = .21 + .075 * beat + .012 * (variant % 3);
  const crown = -.40 + .045 * beat;
  const rim = -.13 - .03 * beat;
  const length = .52 + .07 * (variant % 4);
  ctx.strokeStyle = color.flank;
  ctx.globalAlpha = opacity * (luminous ? .8 : .63);
  ctx.lineWidth = .028;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let strand = -1; strand <= 1; strand++) {
    const root = strand * width * .63;
    const drift = Math.sin(phase - 1.9 + strand * .86);
    const tip = length - Math.abs(strand) * .13;
    ctx.moveTo(root, rim);
    ctx.bezierCurveTo(root + .07 * Math.sin(phase + strand), .06,
      root - .1 * drift, tip * .61, root + .14 * drift, tip);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-width, rim);
  ctx.bezierCurveTo(-width * .93, crown - .10, width * .69, crown - .17, width, rim);
  ctx.bezierCurveTo(width * .73, rim + .068, -width * .58, rim + .07, -width, rim);
  ctx.fillStyle = color.flank;
  ctx.globalAlpha = opacity * .44;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-width * .95, rim - .02);
  ctx.bezierCurveTo(-width * .82, crown - .09, width * .5, crown - .17, width * .93, rim - .027);
  ctx.moveTo(-width * .68, rim + .018);
  ctx.quadraticCurveTo(-width * .77, crown + .018, width * .02, crown - .033);
  ctx.moveTo(-width * .93, rim);
  ctx.quadraticCurveTo(0, rim + .086, width * .87, rim + .01);
  ctx.strokeStyle = color.light;
  ctx.lineWidth = .04;
  ctx.globalAlpha = opacity * (luminous ? .91 : .74);
  ctx.stroke();
}

// The caller supplies position, heading, body length and any visibility fade.
export function paintSwimmer(ctx, kind, phase, variant, style) {
  const depth = Math.max(0, Math.min(1, style.depth ?? .5));
  const opacity = ctx.globalAlpha * (.56 + .40 * depth);
  const color = palette(style);
  const underwater = style.region === 'deepsea';
  ctx.save();
  if (kind === 'fish') fish(ctx, phase, Math.abs(variant), color, opacity, underwater);
  if (kind === 'jelly') jelly(ctx, phase, Math.abs(variant), color, opacity, underwater && style.time === 'night');
  ctx.restore();
}
