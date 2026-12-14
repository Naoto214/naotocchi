import {BOARD} from './tiles-v4.mjs';
import {board,width,height,landscape,route,transfers} from './swiss/board.mjs';
import {events} from './swiss/events.mjs';
import {texts} from './swiss/numeric.mjs';
export const stages=[
 {id:'meguru-japan',name:'日本',flag:'🇯🇵',intro:'海と里山、町をめぐる旅',thumbnail:'../../docs/life-sugoroku/qa/v3-japan-board.png',board:BOARD,width:900,height:800},
 {id:'swiss',name:'スイス',flag:'🇨🇭',intro:'湖畔から赤い列車でアルプスへ',thumbnail:'./swiss/map.jpg',board,width,height,landscape,route,transfers,events,texts}
];
export function stageFor(id='meguru-japan'){
 const stage=stages.find(entry=>entry.id===id);
 if(!stage)throw Error('未対応のステージです');
 return stage;
}
