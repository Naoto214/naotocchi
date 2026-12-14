import {BOARD} from './tiles-v4.mjs';
import {board,width,height,landscape,route,transfers,forkNames,transport} from './swiss/board.mjs';
import {events} from './swiss/events.mjs';
import {texts} from './swiss/numeric.mjs';
export const stages=[
 {id:'meguru-japan',name:'日本',flag:'🇯🇵',intro:'海と里山、町をめぐる旅',thumbnail:'./japan-thumbnail.webp',board:BOARD,width:900,height:800},
 {id:'swiss',name:'スイス',flag:'🇨🇭',intro:'湖畔から赤い列車でアルプスへ',thumbnail:'./swiss/thumbnail.webp',board,width,height,landscape,route,transfers,forkNames,transport,events,texts}
];
export function stageFor(id='meguru-japan'){
 const stage=stages.find(entry=>entry.id===id);
 if(!stage)throw Error('未対応のステージです');
 return stage;
}
