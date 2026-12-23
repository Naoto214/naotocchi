import {panoramas} from './swiss/views.mjs';
import * as jungfrau from './jungfrau/full-stage.mjs';
import {events as regionalEvents,texts as regionalTexts} from './jungfrau/stories.mjs';
import {BOARD} from './tiles-v4.mjs';
import {board,width,height,landscape,route,transfers,forkNames,transport} from './swiss/board.mjs';
import {events} from './swiss/events.mjs';
import {texts} from './swiss/numeric.mjs';
export const stages=[
 {id:'meguru-japan',title:'日本編',name:'日本',flag:'🇯🇵',intro:'里山から町を抜けて海へ',thumbnail:'./japan-thumbnail.webp',board:BOARD,width:900,height:800},
 {id:'swiss',archived:true,title:'旧スイス全国編',startView:'local',panoramas,name:'スイス',flag:'🇨🇭',intro:'湖畔から赤い列車でアルプスへ',thumbnail:'./swiss/thumbnail.webp',board,width,height,landscape,route,transfers,forkNames,transport,events,texts},
 {...jungfrau,id:'jungfrau',countryId:'swiss',mapPin:[44.5,62],title:'スイス編・ユングフラウ地方',name:'ユングフラウ地方',flag:'🇨🇭',startView:'local',intro:'谷の村から鉄道で雪山へ',thumbnail:'./jungfrau/region-thumbnail.webp',events:regionalEvents,texts:regionalTexts}
];
export function stageFor(id='meguru-japan'){
 const stage=stages.find(entry=>entry.id===id);
 if(!stage)throw Error('未対応のステージです');
 return stage;
}
