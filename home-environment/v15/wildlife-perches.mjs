// Contact points on the 1024 x 1536 seasonal paintings. The anchor is where
// feet touch the original surface, independent of an individual animal's size.
export const perchSites = [
  {region:'forest',season:'spring',time:'day',kind:'butterfly',contact:[243,1052],enter:[143,990],leave:[338,978],bounds:[123,957,364,1074]},
  {region:'forest',season:'spring',time:'morning',kind:'butterfly',contact:[209,1102],enter:[142,1022],leave:[326,1008],bounds:[122,985,348,1120]},
  {region:'countryside',season:'summer',time:'day',kind:'dragonfly',contact:[926,629],enter:[813,602],leave:[976,578],bounds:[788,548,995,649]},
  // The narrow mast top sits above the roof, with clear sky on both sides.
  {region:'city',season:'autumn',time:'day',kind:'bird',contact:[498,155],enter:[464,98],leave:[654,79],bounds:[451,49,674,168]},
  {region:'memory_lake',season:'spring',time:'day',kind:'kingfisher',contact:[809,656],enter:[706,675],leave:[891,598],bounds:[682,568,919,698]}
];

export function perchFor(env,kind) {
  if (!['sunny','clear','cloudy'].includes(env.weather)) return null;
  return perchSites.find(site=>site.region===env.region && site.season===env.season &&
    site.time===env.time && site.kind===kind) ?? null;
}

const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));

// A continuous approach decelerates into a hold; launch accelerates away.
// Wind acts only while airborne and cannot slide a foot along a perch.
export function approachPerch(site,progress,phase,wind) {
  const arrival=.38,launch=.63;
  const [cx,cy]=site.contact;
  if(progress>=arrival && progress<=launch) return {x:cx,y:cy,rest:1};
  const entering=progress<arrival;
  const t=clamp(entering ? (arrival-progress)/arrival : (progress-launch)/(1-launch));
  const travel=smooth(t);
  const [ex,ey]=entering ? site.enter : site.leave;
  const bow=Math.sin(Math.PI*t)*Math.min(1,t*4);
  return {
    x:cx+(ex-cx)*travel+bow*(2+Math.min(wind,2))*Math.sin(phase+t*3),
    y:cy+(ey-cy)*travel-bow*(entering ? 7 : 19),
    rest:1-smooth(clamp(t/.24))
  };
}
