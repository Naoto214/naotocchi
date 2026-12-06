const clamp = (value, high = 1) => Math.max(0, Math.min(high, value));

export function windAt(air, signals) {
  const motion = signals?.motion(air.at);
  return clamp(.65 * clamp((air.wind - .20) / 1.28) + .65 * (motion?.plant ?? 0) + .20 * (motion?.leaf ?? 0));
}

export function stripSway(at, wind) {
  return clamp((wind - .09) / .91) * (.70 * Math.sin(at * 1.94) + .30 * Math.sin(at * 2.81 + .42));
}

// Seconds after the decoded Miyajidake excerpt starts playing.
const light = {name:'miyajidake', hits:[.078, .370, .848]};
const gust = {name:'miyajidake-gust', hits:[.078, .220, .358, .632, .788, 1.032]};

export function ringing(random = Math.random) {
  let previousTime, previousWind, charge = 0, threshold, after;
  return function ring({env, air}, mix, audioTime, busy) {
    if (env.region !== 'home' || env.season !== 'summer') return;
    // V10 accelerates wind charge and the post-phrase rest, keeping the real strip clock.
    const now = audioTime * 1.8;
    const wind = mix.windExposure;
    if (previousTime === undefined) {
      previousTime = now;
      previousWind = wind;
      threshold = 1.5 + random() * 2;
      after = now + 2.5;
    }
    const dt = clamp(now - previousTime, .65), rising = clamp(wind - previousWind, .22);
    previousTime = now;
    previousWind = wind;
    if (air.layers?.precipitation === 'snow' || now < after) return;
    const drive = clamp((wind - .22) / .78);
    charge = drive > 0 ? charge + (drive * dt + 2.5 * rising) * (mix.rain > .02 ? .70 : 1)
      : Math.max(0, charge - dt * .7);
    if (busy || charge < threshold || drive <= 0 || Math.abs(stripSway(air.at, wind)) < .12) return;

    charge = 0;
    threshold = 1.5 + random() * 2;
    after = now + 18 + random() * 21;
    const level = (.33 + .13 * random()) * 1.4;
    const phrase = random() < clamp((wind - .27) / .50) ? gust : light;
    return {...phrase, level, cutoff: 4400 + 700 * wind, pan: .27, rate: 1};
  };
}
