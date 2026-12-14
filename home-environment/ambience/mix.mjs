// Base recording followed by seasonal wildlife for each painting.
export const habitats = {
  forest: ['leaves', 'bird', 'cicada', 'higurashi', 'insect', 'cricket'],
  countryside: ['meadow', 'bird', 'cicada', 'higurashi', 'frog', 'insect', 'cricket'],
  river_lake: ['brook', 'bird', 'frog'], mountain: ['ridge', 'bird', 'higurashi'],
  home: ['room', 'bird'], city: ['traffic', 'bird'], jungle: ['jungle', 'tropic', 'frog'],
  snow: ['snow', 'bird'], desert: ['sand', 'bird'], sea: ['surf', 'gull'],
  memory_lake: ['lake', 'bird', 'insect', 'cricket'], deepsea: ['abyss'], star_stop: ['stars']
};

const windBeds = new Set(['leaves', 'meadow', 'ridge', 'snow', 'sand']);
const rustles = {river_lake:'leaves', city:'leaves', sea:'ridge', memory_lake:'leaves', home:'meadow', jungle:'leaves'};
const surfaces = {home:'window', forest:'leaves', jungle:'leaves', river_lake:'water', sea:'water'};
const beds = {leaves:.56, meadow:.49, brook:.57, ridge:.44, room:.42, traffic:.44, jungle:.54,
  snow:.39, sand:.45, surf:.60, abyss:.50, lake:.56, stars:.43};
const baseCutoffs = {room:1600, traffic:3000, abyss:2300, stars:4200};
const still = {plant:0, leaf:0, petal:0, grass:0, sand:0, current:.5, shore:null};
const clamp = (value, high = 1) => Math.max(0, Math.min(high, value));

export function soundscape({env, air}, signals) {
  const {region, season, time, weather} = env;
  const [base] = habitats[region] || habitats.home;
  const motion = signals?.motion(air.at) ?? still;
  const night = time === 'night', snow = air.layers?.precipitation === 'snow';
  const rain = air.layers?.precipitation === 'rain' ? air.rain : 0;
  const exposed = region !== 'deepsea' && region !== 'star_stop';
  const strength = clamp((air.wind - .20) / 1.28);
  const drift = Math.max(motion.leaf, .42 * motion.petal, motion.grass);
  // The 60% wind mix preserves the quiet floor of a landscape recording.
  const wind = exposed ? .60 * clamp(.62 * strength ** 1.65 + .48 * motion.plant
    + .32 * drift * (.2 + .8 * strength) + .28 * motion.sand, 1.08) : 0;
  const windExposure = exposed ? clamp(.65 * strength + .65 * motion.plant + .20 * drift) : 0;
  const cloudy = weather === 'cloudy' && exposed && region !== 'memory_lake';
  let level = beds[base] * (snow ? .62 : cloudy ? .90 : 1) * (night ? .89 : 1);
  if (windBeds.has(base)) level *= .09 + .96 * wind;
  if (base === 'brook') level *= .87 + .18 * (air.current ?? motion.current);
  const shore = air.shore ?? motion.shore;
  if (base === 'surf') level *= .57 + .50 * (shore ?? .45);
  if (base === 'surf' || base === 'brook') level *= air.water ?? 1;
  if (base === 'lake') level *= .90 + .10 * strength;

  return {base, level, wind, windBed: windBeds.has(base), windExposure, shore, rain,
    breeze: rustles[region], breezeLevel: (region === 'home' ? .22 : .34) * wind * (season === 'autumn' ? 1.12 : 1),
    surface: surfaces[region] || 'soil', rainLevel: (region === 'home' ? .34 : .39) * clamp(rain / 1.45) ** .83,
    cutoff: (baseCutoffs[base] || 7700) * (snow ? .70 : night ? .91 : 1),
    rustleCutoff: region === 'home' ? 900 : (season === 'autumn' ? 6200 : 4100) + 850 * strength,
    rainCutoff: region === 'home' ? 2500 : 6900};
}
