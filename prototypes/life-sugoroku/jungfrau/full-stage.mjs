import {forkNames, transfers} from './board-data.mjs';
import {fullBoard, fullWidth, fullHeight, fullRoads, fullRoute, fullJourney, fullTransport} from './full-routes.mjs';
import {fullTerrain, fullLandmarks} from './full-terrain.mjs';

export {fullBoard as board, fullWidth as width, fullHeight as height, fullRoute as route,
  fullJourney as journey, fullTransport as transport, forkNames, transfers};
export const tileStyle = 'waystone';

let scenery;
export function landscape(){
  if (!scenery) {
    const districts = [[1,'インターラーケン'],[17,'滝の谷'],[24,'メンリッヒェン'],
      [30,'ユングフラウヨッホ'],[34,'グリンデルワルト'],[38,'フィルスト']];
    const signs = districts.map(([id,name])=>{
      const {x,y}=fullBoard[id];
      return `<text x="${x}" y="${y-52}" text-anchor="middle">${name}</text>`;
    }).join('');
    scenery = fullTerrain() + fullRoads() + fullLandmarks()
      + `<g class="swiss-overview" style="display:none" font-size="61" font-weight="700" fill="#304938" stroke="#fff5d9" stroke-width="9" paint-order="stroke">${signs}</g>`;
  }
  return scenery;
}
