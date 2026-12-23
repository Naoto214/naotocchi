import '../../ui-symbol-art.js';
import '../../game-symbol-art.js';
import {tileDefinition} from './tiles-v4.mjs';

const ui=key=>globalThis.NaotocchiUISymbolArt[key][1];
const game=key=>globalThis.NaotocchiGameSymbolArt[key][1];
const path=(color,d)=>`<path fill="${color}" d="${d}"/>`;

// The bespoke pieces use the official pictograms' 24-unit grid and warm ink.
const drawings={
  sprout:path('#91b277','M12 18Q1 18 2 6q10 0 10 9Q12 4 22 2q1 12-10 15z')+path('#ae815c','M4 21q6-7 15-1l2 2H3z')+path('none','M12 20v-5L6 10m6 6 6-9'),
  leaf:path('#d79861','M2 19Q2 4 21 2q3 14-11 17z')+path('none','M2 23 18 6M7 17v-6m5 1 5-1'),
  yen:ui('💴'),wings:ui('💸'),handshake:ui('🤝'),suitcase:ui('💼'),
  heart:ui('💘'),broken:ui('💔'),
  lightning:path('#f4cc69','M14 1 3 14l8-1-2 10L22 8l-9 2z')+path('none','M3 4 1 2m19 16 3 2'),
  controller:path('#96b7c9','M8 6q4 2 8 0 4-1 6 7 3 11-4 6l-4-4h-4l-4 4q-6 5-4-4Q4 5 8 6z')+path('none','M7 9v6m-3-3h6')+'<circle cx="16" cy="12" r="1.3" fill="#dfaf70"/><circle cx="19" cy="10" r="1.3" fill="#d58b80"/>',
  letter:ui('📨'),parcel:game('📦'),shopfront:game('🏪'),hourglass:game('⏳'),
  butterfly:path('#b3a3cd','M11 16Q1 17 1 5q5-4 11 7Q18 1 23 5q0 11-10 11 10-3 8 4-4 5-9-2-5 7-9 2-2-6 8-4z')+path('#ead292','M11 10h2v9h-2z')+path('none','m12 11-3-5m3 5 3-5'),
};

export function tileIllustration(type,{board=false}={}){
  const def=tileDefinition(type),numeric=def.effect.money||def.effect.sodachi;
  const placement=board?`x="-14" y="${numeric?-18:-14}" width="28" height="28"`:'width="24" height="24"';
  return `<svg class="tile-illustration" data-tile-icon="${def.icon}" ${placement} viewBox="-1 -1 26 26" aria-hidden="true" focusable="false"><g stroke="#694d3b" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round">${drawings[def.icon]}</g></svg>`;
}
