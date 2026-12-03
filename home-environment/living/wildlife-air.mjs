// Airborne animals face right. The caller sets their position, scale, heading and opacity.
const birdColors = {
  woodland: ['#354047', '#606a68', '#aba99a'],
  thrush: ['#4d4137', '#766754', '#c7ad87'],
  coast: ['#424e57', '#8c999b', '#d9d9c8'],
  mountain: ['#4b443c', '#706657', '#aa916e'],
  dusk: ['#403e45', '#605861', '#9d8c87'],
  night: ['#253641', '#405462', '#76858a'],
};

function birdWing(ctx, tipX, tipY, color, broad) {
  const elbowX = .07 + tipX * .33;
  const elbowY = tipY * .53;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(.12, -.025);
  ctx.quadraticCurveTo(elbowX + .10, elbowY, elbowX, elbowY * 1.19);
  ctx.quadraticCurveTo(elbowX - .09, tipY * .84, tipX, tipY);
  // The outer primaries taper behind the wrist. Broader wings have a second visible notch.
  if (broad) {
    ctx.lineTo(tipX + .025, tipY * .81);
    ctx.lineTo(tipX - .045, tipY * .86);
  }
  ctx.quadraticCurveTo(tipX + .03, tipY * .53, elbowX - .17, elbowY * .72);
  ctx.quadraticCurveTo(-.20, tipY * .20, -.17, .035);
  ctx.closePath();
  ctx.fill();
}

function bird(ctx, phase, variant, style) {
  const coastal = style.region === 'sea';
  const broad = style.region === 'mountain' || coastal;
  const colors = style.time === 'night' ? birdColors.night :
    style.time === 'evening' ? birdColors.dusk : coastal ? birdColors.coast :
    broad ? birdColors.mountain : variant % 2 ? birdColors.thrush : birdColors.woodland;
  const lift = style.glide ? .045 * Math.sin(phase) : .51 * Math.sin(phase);
  const sweep = style.glide ? 0 : .11 * Math.cos(phase - .32);
  birdWing(ctx, -.20 - sweep, -.23 - lift, colors[1], broad);
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.moveTo(-.08, -.052);
  ctx.quadraticCurveTo(.015, -.122, .135, -.09);
  ctx.bezierCurveTo(.19, -.20, .31, -.187, .324, -.093);
  ctx.lineTo(.443, -.057);
  ctx.lineTo(.314, -.034);
  ctx.bezierCurveTo(.225, .096, .014, .139, -.194, .049);
  ctx.lineTo(-.49, .096);
  ctx.lineTo(-.446, .029);
  ctx.lineTo(-.505, -.018);
  ctx.lineTo(-.232, -.004);
  ctx.closePath();
  ctx.fill();
  if (style.depth > .28 || coastal) {
    ctx.fillStyle = colors[2];
    ctx.beginPath();
    ctx.moveTo(-.12, .055);
    ctx.quadraticCurveTo(.058, .066, .258, -.036);
    ctx.quadraticCurveTo(.16, .143, -.12, .055);
    ctx.fill();
  }
  birdWing(ctx, -.51 - sweep, .235 - lift, colors[0], broad);
  if (style.depth > .45) {
    const shoulder = .235 - lift;
    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.moveTo(.07, 0);
    ctx.quadraticCurveTo(.005, shoulder * .54, -.33 - sweep, shoulder * .75);
    ctx.quadraticCurveTo(-.16, shoulder * .40, -.14, .023);
    ctx.quadraticCurveTo(-.012, -.039, .07, 0);
    ctx.fill();
  }
}

const butterflyColors = {
  spring: ['#625a42', '#ead997', '#fff0b8'],
  meadow: ['#664333', '#d9974c', '#f1d699'],
  blue: ['#3c4a52', '#7fa6b6', '#cbdcca'],
  jungle: ['#26464b', '#409c9c', '#a1d8bc'],
  jungleAmber: ['#513c31', '#d47f42', '#ecd390'],
  stars: ['#504c72', '#9c93c5', '#e7dcc3'],
  starsBlue: ['#394b70', '#809dc9', '#dce2ed'],
  dusk: ['#534749', '#ab856c', '#d6be98'],
  night: ['#3a4853', '#809098', '#c1c6b8'],
};

function butterflyWing(ctx, projection, colors, detailed) {
  ctx.save();
  ctx.scale(1, projection);
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.moveTo(.10, -.025);
  ctx.bezierCurveTo(.23, -.21, .32, -.60, .18, -.67);
  ctx.bezierCurveTo(.018, -.71, -.18, -.43, -.221, -.29);
  ctx.bezierCurveTo(-.378, -.47, -.515, -.34, -.467, -.19);
  ctx.bezierCurveTo(-.445, -.077, -.275, -.001, -.05, -.025);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors[1];
  ctx.beginPath();
  ctx.moveTo(.044, -.08);
  ctx.bezierCurveTo(.13, -.245, .205, -.445, .158, -.54);
  ctx.bezierCurveTo(.017, -.54, -.128, -.30, -.163, -.18);
  ctx.closePath();
  ctx.moveTo(-.07, -.064);
  ctx.bezierCurveTo(-.195, -.22, -.30, -.332, -.40, -.303);
  ctx.bezierCurveTo(-.458, -.188, -.246, -.103, -.07, -.064);
  ctx.fill();
  if (detailed) {
    ctx.fillStyle = colors[2];
    ctx.beginPath();
    ctx.ellipse(.157, -.585, .045, .021, -.65, 0, Math.PI * 2);
    ctx.ellipse(.072, -.541, .025, .015, -.59, 0, Math.PI * 2);
    ctx.ellipse(-.363, -.273, .030, .018, .41, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = .011;
    ctx.beginPath();
    ctx.moveTo(.003, -.098);
    ctx.quadraticCurveTo(-.018, -.280, .150, -.500);
    ctx.moveTo(-.015, -.148);
    ctx.quadraticCurveTo(-.135, -.218, -.320, -.272);
    ctx.stroke();
  }
  ctx.restore();
}

function butterfly(ctx, phase, variant, style) {
  const odd = variant % 2 !== 0;
  const colors = style.region === 'star_stop' ? (odd ? butterflyColors.starsBlue : butterflyColors.stars) :
    style.region === 'jungle' ? (odd ? butterflyColors.jungleAmber : butterflyColors.jungle) :
    style.time === 'night' ? butterflyColors.night : style.time === 'evening' ? butterflyColors.dusk :
    style.season === 'spring' ? butterflyColors.spring : odd ? butterflyColors.blue : butterflyColors.meadow;
  const spread = .5 + .5 * Math.sin(phase);
  butterflyWing(ctx, .89 - .26 * spread, colors, false);
  butterflyWing(ctx, .76 - 1.43 * spread, colors, style.depth > .32);
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.ellipse(-.015, 0, .234, .038, -.10, 0, Math.PI * 2);
  ctx.ellipse(.191, -.037, .054, .047, 0, 0, Math.PI * 2);
  ctx.fill();
  if (style.depth > .44) {
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = .019;
    ctx.beginPath();
    ctx.moveTo(.208, -.055);
    ctx.quadraticCurveTo(.277, -.132, .321, -.152);
    ctx.moveTo(.21, -.052);
    ctx.quadraticCurveTo(.29, -.085, .351, -.079);
    ctx.stroke();
  }
}

function dragonflyWing(ctx, rootX, tipX, tipY, width) {
  ctx.moveTo(rootX, 0);
  ctx.bezierCurveTo(rootX + width, tipY * .37, tipX + width, tipY, tipX, tipY);
  ctx.bezierCurveTo(tipX - width * 1.15, tipY * .97, rootX - width, tipY * .29, rootX, 0);
}

function dragonfly(ctx, phase, variant, style) {
  const amber = style.season === 'autumn' || variant % 3 === 0;
  const lowLight = style.time === 'night' || style.time === 'evening';
  const veer = Math.cos(phase) * .045;
  const reach = .53 + Math.sin(phase) * .10;
  ctx.fillStyle = lowLight ? 'rgba(193,192,171,.47)' : 'rgba(201,220,211,.66)';
  ctx.strokeStyle = lowLight ? 'rgba(97,101,98,.74)' : 'rgba(95,120,115,.66)';
  ctx.lineWidth = .015;
  ctx.beginPath();
  dragonflyWing(ctx, .128, -.052 + veer, -reach, .052);
  dragonflyWing(ctx, .053, -.29 + veer, -.84 * reach, .077);
  dragonflyWing(ctx, .122, -.11 - veer, reach * .80, .056);
  dragonflyWing(ctx, .049, -.31 - veer, reach * .66, .081);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = lowLight ? '#4a514f' : amber ? '#864d37' : '#386465';
  ctx.beginPath();
  ctx.moveTo(.12, -.044);
  ctx.bezierCurveTo(-.035, -.046, -.365, -.02, -.553, .017);
  ctx.quadraticCurveTo(-.60, .031, -.555, .046);
  ctx.bezierCurveTo(-.306, .052, -.018, .016, .12, .048);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lowLight ? '#626d66' : amber ? '#ab6b48' : '#69948a';
  ctx.beginPath();
  ctx.ellipse(.104, 0, .112, .062, -.045, 0, 2 * Math.PI);
  ctx.ellipse(.24, -.005, .058, .071, 0, 0, 2 * Math.PI);
  ctx.fill();
  if (style.depth > .44) {
    ctx.fillStyle = lowLight ? '#94a29b' : amber ? '#d59c6e' : '#aac1a0';
    ctx.beginPath();
    ctx.ellipse(.098, -.028, .055, .013, -.12, 0, 2 * Math.PI);
    ctx.ellipse(.247, -.038, .027, .016, .08, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = .012;
    ctx.beginPath();
    ctx.moveTo(-.14, -.025);
    ctx.lineTo(-.14, .021);
    ctx.moveTo(-.289, -.008);
    ctx.lineTo(-.287, .030);
    ctx.stroke();
  }
}

export function paintFlier(ctx, kind, phase, variant, style) {
  ctx.save();
  if (kind === 'bird') bird(ctx, phase, variant, style);
  if (kind === 'butterfly') butterfly(ctx, phase, variant, style);
  if (kind === 'dragonfly') dragonfly(ctx, phase, variant, style);
  ctx.restore();
}
