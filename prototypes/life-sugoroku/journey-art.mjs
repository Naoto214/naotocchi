// The vehicle is part of the moving pawn, so it follows the board's own route.
const railCar = `
 <path d="M-27-10 Q-27-17-18-17 H17 Q25-17 27-9 L29 0 Q29 4 24 4 H-23 Q-28 4-28 0Z" fill="#c4493d"/>
 <path d="M-26-6 H27 V-2 H-26Z" fill="#f8dc96" stroke="none"/>
 <path d="M-22-12 H-14 V-7 H-23Z M-9-12 H-2 V-7 H-9Z M3-12 H10 V-7 H3Z M15-12 H21 L23-7 H15Z" fill="#b9e3dc" stroke-width="1.2"/>
 <path d="M-19 5 H19" stroke-width="3"/><circle cx="-17" cy="4" r="3" fill="#615649"/><circle cx="17" cy="4" r="3" fill="#615649"/>
 <path d="M-28 0 H-24 M24 0 H28" stroke="#ffedac"/>`;
const cableCabin = `
 <path d="M0-23 V-32 L7-37" fill="none" stroke-width="3"/>
 <rect x="-19" y="-24" width="38" height="29" rx="8" fill="#c4493d"/>
 <path d="M-13-19 H-3 V-9 H-14Z M2-19 H12 L14-9 H2Z" fill="#b9e3dc"/>
 <path d="M-14-3 H14" stroke="#f8dc96"/>`;

export function journeyVehicle(mode, x, y) {
 const vehicle = mode === 'rail' ? railCar : mode === 'cable' ? cableCabin : '';
 if (!vehicle) return '';
 return `<g aria-hidden="true" class="journey-vehicle" transform="translate(${x} ${y})" fill="none" stroke="#594837" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${vehicle}</g>`;
}

// Mixed journeys can change vehicles without resolving a second landing.
// Offsets use the same waypoint intervals as the pawn and camera animations.
export function animateJourney(pawn, legs, x, y, duration) {
 if(!pawn || !legs?.length)return;
 const count=legs.reduce((sum,leg)=>sum+leg.points.length-1,0);
 if(count<=0)return;
 let start=0;
 for(const {mode,points} of legs){
  const end=start+(points.length-1)/count;
  const art=journeyVehicle(mode,x,y);
  if(art){
   pawn.insertAdjacentHTML('beforeend',art);
   const vehicle=pawn.lastElementChild;
   vehicle.style.opacity='0';
   vehicle.animate([{opacity:1},{opacity:1}],{delay:duration*start,duration:duration*(end-start)});
  }
  if(mode==='walk' && duration>=240){
   const time=duration*(end-start);
   pawn.querySelector('image')?.animate([
    {transform:'translateY(0)'},{transform:'translateY(-2.5px)'},{transform:'translateY(0)'}
   ],{delay:duration*start,duration:time/Math.max(1,Math.round(time/240)),iterations:Math.max(1,Math.round(time/240))});
  }
  start=end;
 }
}
