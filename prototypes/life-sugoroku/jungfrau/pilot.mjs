import {tileDefinition} from '../tiles-v4.mjs';
import {tileIllustration} from '../tile-art-v4.mjs';
import {pilotBoard, pilotRoads} from './pilot-routes.mjs';
import {pilotTerrain} from './pilot-terrain.mjs';
import {pilotLandmarks} from './pilot-assets.mjs';

export {pilotBoard, pilotRoute} from './pilot-routes.mjs';
export const width = 900;
export const height = 760;

// Low glazed waystones sit flush with the station forecourts and hiking paths.
// Keep the same effect colours, pictograms and accessible names as the game.
function waystone(stop) {
  const tile = tileDefinition(stop.type);
  const raisedEdge = 'M-19 0Q-19-9 0-10Q19-9 19 0V3Q17 12 0 13Q-18 12-19 3Z';
  return `<g data-node="${stop.id}" data-tile-type="${stop.type}"
    transform="translate(${stop.x} ${stop.y})" aria-label="${stop.label}・${tile.label}">
    <title>${stop.label}・${tile.label}</title>
    <ellipse cy="5" rx="21" ry="10" fill="#676947" opacity=".23"/>
    <path d="${raisedEdge}" fill="#b19d76" stroke="#847557" stroke-width="1.3"/>
    <ellipse cy="-1" rx="19" ry="10" fill="${tile.fill}" stroke="#f5e8c7" stroke-width="1.6"/>
    <g transform="translate(0 -3) scale(.71)">${tileIllustration(stop.type,{board:true})}</g>
  </g>`;
}

let scene;
export function pilotScene() {
  scene ??= pilotTerrain() + pilotRoads() + pilotLandmarks() + pilotBoard.map(waystone).join('');
  return scene;
}
