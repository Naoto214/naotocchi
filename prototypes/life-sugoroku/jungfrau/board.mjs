import {board,width,height,route,transport} from './board-data.mjs';
export * from './board-data.mjs';

const paints={
 walk:[['#fff3cb',7],['#906743',2.4,'2 5']],
 rail:[['#fff1c8',9],['#66554c',8,'2 6'],['#765647',4],['#f4c991',1.6]],
 tunnel:[['#fff3ca',6],['#6c6864',2.8,'5 6']],
 cable:[['#fff3ca',5],['#485558',2.2]],
};
// Two small named lakes sit beside their paths; the painted panorama omits
// these shorelines at its regional scale. Each outline faces its trail.
function lakeShore(id,outline,ripples,offset){
 const p=board[id];
 const reflection=id===39?`<g clip-path="url(#lake-${id})" opacity=".30"><image href="./jungfrau/valleys.webp" width="1536" height="1024" transform="matrix(.25 0 0 -.13 -246 105)"/></g>`:'';
 return `<g transform="translate(${p.x+offset[0]} ${p.y+offset[1]})"><defs><clipPath id="lake-${id}"><path d="${outline}"/></clipPath></defs><path d="${outline}" fill="none" stroke="#9aab80" stroke-width="10" opacity=".39"/><path d="${outline}" fill="url(#alpine-water)" stroke="#b9bb99" stroke-width="2.5"/>${reflection}<path d="${ripples}" fill="none" stroke="#e1e8d5" opacity=".72" stroke-width="1.5" stroke-linecap="round"/></g>`;
}
let painting;
export function landscape(){
 if(painting)return painting;
 const segments=new Map();
 for(const n of board)for(const to of n.next){
  const points=route(n.id,to);
  let mode=transport(n.id,to).mode;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   // Keep vehicles on the correct portion of a through journey.
   if(mode==='mixed')mode=n.id===6||n.id===30||n.id===46?'rail':'walk';
   if(n.id===6&&a===board[4]||n.id===30&&a===board[29]||n.id===46&&a===board[4])mode='walk';
   const xy=p=>p.x.toFixed(1)+','+p.y.toFixed(1);
   const key=[xy(a),xy(b)].sort().join(' ')+mode;
   if(!segments.has(key))segments.set(key,paints[(n.id===29&&to===30||n.id===30&&mode==='rail')?'tunnel':mode].map(([color,weight,dash])=>
    `<path d="M${xy(a)} L${xy(b)}" fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" ${dash?'stroke-dasharray="'+dash+'"':''}/>`).join(''));
  }
 }
 const labels=board.map(n=>`<text x="${n.x}" y="${n.y+39}" font-size="14" text-anchor="middle" font-weight="bold" fill="#37453a" stroke="#fff8e0" stroke-width="4" paint-order="stroke">${n.label}</text>`);
 const districts=[[660,245,'インターラーケン'],[510,1305,'滝の谷'],[1430,1015,'メンリッヒェン'],[2450,860,'グリンデルワルト'],[2110,1880,'ユングフラウヨッホ']];
 const overview='<g class="swiss-overview" style="display:none">'+districts.map(([x,y,name])=>
  `<text x="${x}" y="${y}" font-size="100" text-anchor="middle" font-weight="bold" fill="#2d413c" stroke="#fff6dc" stroke-width="15" paint-order="stroke">${name}</text>`).join('')+'</g>';
 const waters='<defs><linearGradient id="alpine-water" x2=".25" y2="1"><stop stop-color="#426d72"/><stop offset=".6" stop-color="#6b9f9a"/><stop offset="1" stop-color="#b0c5a7"/></linearGradient></defs>'
  +lakeShore(39,'M-90 6Q-81-5-68-7Q-49-7-38-13Q-16-26 6-20Q26-14 49-16Q69-14 74-7Q85-3 76 1Q61 2 54 8Q45 11 29 10Q15 17-4 17Q-24 13-40 15Q-63 16-78 11Z','m-74 5 9-1m5-2 16-2m18-6 5-1m5-2 13-1m9 3h7m15 5 12-2m4 0h7m-55 7 12-1m-27 3 6 1',[0,-34])
  +lakeShore(28,'M-42 4Q-35-6-21-8Q-9-17 5-13Q15-9 29-9Q44-8 45-3Q39 3 25 5Q9 13-12 12Q-28 11-42 4Z','m-24 2 13-1m16-5 15-2',[8,50]);
 painting=`<image href="./jungfrau/valleys.webp" width="${width}" height="${height}" preserveAspectRatio="none"/>`+[waters,...segments.values(),...labels,overview].join('');
 return painting;
}
