import {habitats} from './mix.mjs';

const profiles = {
  bird:      {gain:.61, hz:6600, gap:[16,39]},
  cicada:    {gain:.64, hz:8400, gap:[14,29]},
  higurashi: {gain:.59, hz:7900, gap:[18,35]},
  frog:      {gain:.62, hz:4100, gap:[12,30]},
  insect:    {gain:.56, hz:7600, gap:[16,32]},
  cricket:   {gain:.57, hz:7100, gap:[18,36]},
  tropic:    {gain:.75, hz:6500, gap:[17,37]},
  gull:      {gain:.72, hz:5600, gap:[22,49]}
};

export function speciesFor({region, season, time}, snow) {
  const evening = time === 'evening', dark = evening || time === 'night', summer = season === 'summer';
  const [, ...species] = habitats[region] || habitats.home;
  return species.filter(kind => {
    switch (kind) {
      case 'cicada': return summer && time === 'day' && !snow;
      case 'higurashi': return summer && evening && !snow;
      case 'frog': return summer && dark && !snow;
      case 'cricket': return season === 'autumn' && dark && !snow;
      case 'insect': return (season === 'autumn' || summer && time === 'night') && dark && !snow;
      default: return time !== 'night';
    }
  });
}

// Each scene has one foreground voice shared by wildlife, water contacts and the chime.
export function seasonalScheduler(random = Math.random) {
  const between = (a, b) => a + (b - a) * random();
  const due = new Map(), last = new Map(), take = new Map();
  let introUntil, quietUntil, contactAfter, priorShore = null, shoreUntil = 0;

  function wildlife(kind, bird, base) {
    const profile = profiles[kind], near = bird || random() < .32;
    const distance = near ? between(.74, .91) : between(.54, .74);
    let variant = random() < .5 ? 0 : 1;
    if (variant === take.get(kind) && random() < .82) variant = 1 - variant;
    take.set(kind, variant);
    return {name: kind === 'cricket' || kind === 'higurashi' ? kind : kind + variant,
      level: profile.gain * distance * (base === 'room' ? .54 : 1),
      cutoff: base === 'room' ? 2800 : profile.hz * (.90 + .12 * distance),
      pan: bird ? (bird.x - .5) * 1.30 : between(-.49, .49), rate: between(.985, 1.015)};
  }
  return function next({env, air}, mix, signals, now, busy) {
    const snow = air.layers?.precipitation === 'snow', wet = mix.rain > .02;
    if (introUntil === undefined) {
      introUntil = now + 7;
      quietUntil = now + 1.4;
      contactAfter = now + 3;
      for (const kind of speciesFor(env, snow)) {
        const lead = kind === 'cicada' || kind === 'higurashi' || kind === 'frog' && env.time === 'night'
          || kind === 'insect' && env.season === 'autumn' || kind === 'bird' && env.season === 'spring' && env.time === 'morning';
        due.set(kind, now + (lead ? between(3, 7) : between(9, 17)));
      }
    }
    if (priorShore !== null && mix.shore !== null && priorShore < .51 && mix.shore >= .51) shoreUntil = now + .5;
    priorShore = mix.shore;
    if (busy || now < quietUntil) return;
    if (now >= contactAfter) {
      if (shoreUntil > now) {
        shoreUntil = 0;
        if (random() < .50) {
          contactAfter = now + between(12, 21);
          quietUntil = now + 2;
          return {name:random() < .5 ? 'shore-a' : 'shore-b', expires:now + .70, level:.39 * (air.water ?? 1),
            cutoff:5600, pan:air.waterPan ?? between(-.42, .42), rate:between(.98, 1.02)};
        }
      }
      const impact = signals.takeImpact();
      if (impact && (impact.leaf || wet)) {
        contactAfter = now + between(7, 13);
        quietUntil = now + 1.3;
        return {name:impact.leaf ? 'canopy-drop' : 'water-drop', expires:now + .40, level:.25 + .12 * impact.depth,
          cutoff:4400 + 1000 * impact.depth, pan:(impact.x - .5) * 1.16, rate:between(.96, 1.04)};
      }
    }

    const seen = signals.takeBird();
    for (const kind of [...due.keys()].sort((a,b) => due.get(a) - due.get(b))) {
      const bird = seen && now >= introUntil && ['bird','gull','tropic'].includes(kind)
        && now - (last.get(kind) ?? -Infinity) > 11 ? seen : null;
      if (now < due.get(kind) && (!bird || now + 5 < due.get(kind))) continue;
      const springMorning = kind === 'bird' && env.season === 'spring' && env.time === 'morning';
      const habitatPause = ['desert','snow','home'].includes(env.region) ? 1.45 : 1;
      const seasonPause = env.season === 'winter' ? 1.6 : springMorning ? .70 : 1;
      const rainPause = wet || snow ? (kind === 'frog' ? 1.1 : 2.1) : 1;
      due.set(kind, now + between(...profiles[kind].gap) * seasonPause * habitatPause * rainPause);
      if ((wet || snow) && kind !== 'frog' && random() < .50) continue;
      quietUntil = now + between(3, 5.5);
      last.set(kind, now);
      const cue = wildlife(kind, bird, mix.base);
      if (wet || snow) cue.level *= kind === 'frog' ? .94 : .79;
      return cue;
    }
  };
}
