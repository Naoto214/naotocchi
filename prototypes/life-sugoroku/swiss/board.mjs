import {scenery, waysides} from './scenery.mjs';
// WGS84, north up. The raster uses the same geographic bounding box.
const stops = `
チューリッヒ 8.540 47.378 shop
ツーク 8.516 47.173 growth-plus
ルツェルン 8.310 47.050 event
エンゲルベルク 8.403 46.819 growth-plus
ティトリス 8.426 46.770 time
ブリューニック峠 8.139 46.758 growth-minus
ブリエンツ 8.038 46.755 money-plus
インターラーケン 7.869 46.690 shop
ラウターブルンネン 7.908 46.599 partner
ヴェンゲン 7.921 46.605 growth-plus
クライネ・シャイデック 7.962 46.585 quick
ユングフラウヨッホ 7.985 46.548 transform
グリンデルワルト 8.034 46.624 event
トゥーン 7.629 46.755 money-plus
ベルン 7.439 46.948 shop
フリブール 7.151 46.803 event
ローザンヌ 6.630 46.517 item
モントルー 6.911 46.435 partner
シヨン城 6.927 46.414 event
マルティニー 7.079 46.105 quick
シオン 7.355 46.227 friend
フィスプ 7.881 46.294 money-plus
テッシュ 7.775 46.068 friend
ツェルマット 7.749 46.024 game
ゴルナーグラート 7.784 45.983 time
ブリーク 7.988 46.319 money-minus
アンデルマット 8.594 46.635 event
ゲシェネン 8.588 46.665 growth-minus
アイロロ 8.610 46.528 item
ベリンツォーナ 9.022 46.196 shop
ロカルノ 8.800 46.172 growth-plus
アスコーナ 8.769 46.155 partner
ルガーノ 8.946 46.005 quick
キアッソ 9.031 45.832 money-minus
ディセンティス 8.854 46.705 time
クール 9.528 46.854 event
トゥージス 9.441 46.698 money-plus
ティーフェンカステル 9.575 46.661 growth-plus
ランドヴァッサー橋 9.675 46.681 game
フィリズール 9.684 46.675 item
ベルギューン 9.748 46.630 friend
サンモリッツ 9.836 46.498 event
ベルニナ峠 10.020 46.409 transform
ポスキアーヴォ 10.078 46.324 quick
ダヴォス 9.821 46.792 money-minus
ラントクアルト 9.554 46.967 friend-farewell
ラッパースヴィール 8.816 47.225 partner-farewell
チューリッヒ帰還 8.546 47.366 growth-minus`.trim().split('\n');
const forks={2:5,7:12,21:25,26:34,35:44,41:44};
export const width=7200,height=4800;
// Separate adjacent station markers at local scale, retaining the geographic anchor.
const offsets={0:[-14,-18],47:[16,20],8:[-18,12],9:[20,-16],38:[-20,-16],39:[20,18]};
export function project(lon,lat){return {x:(lon-5.85)*width/4.8,y:(47.85-lat)*height/2.07};}
export const board=stops.map((row,id)=>{
 const [label,lon,lat,type]=row.split(' '),region=id===0?'チューリッヒ湖':id<6?'中央スイス':id<14?'ベルナーオーバーラント':id<19?'西スイス':id<26?'ヴァレー':id<29?'ゴッタルド':id<34?'ティチーノ':id<46?'グラウビュンデン':'チューリッヒ湖';
 const next=[(id+1)%48];if(id in forks)next.push(forks[id]);
 const anchor=project(lon,lat),[dx,dy]=offsets[id]||[0,0];
 return {id,label,lon:+lon,lat:+lat,anchor,x:anchor.x+dx,y:anchor.y+dy,type,region,worldRegion:region,next};
});
const hergiswil=[8.31,46.98],wildi=[7.87,46.665],spiez=[7.68,46.687],reichenau=[9.41,46.82],oberalp=[8.67,46.66],samedan=[9.87,46.53],pontresina=[9.90,46.49];
// Intermediate junctions and valleys shape one die step. Returning trains retrace them.
const berninaClimb=[[9.957,46.452],[9.991,46.436],[10.011,46.409]];
const poschiavoDescent=[[10.004,46.392],[9.997,46.374],[10.044,46.364],[10.041,46.347],[10.065,46.338]];
const via={
 '2-3':[hergiswil,[8.36,46.91]],'2-5':[hergiswil,[8.24,46.89],[8.16,46.8]],
 '4-5':[[8.424,46.782],[8.400,46.798],3,[8.36,46.91],hergiswil,[8.24,46.89],[8.16,46.8]],'5-6':[[8.18,46.73]],
 '3-4':[[8.400,46.798],[8.424,46.782]],'7-8':[wildi],'7-12':[wildi,[7.9,46.63]],'11-12':[[7.974,46.574],10,[7.997,46.599],[8.021,46.621]],
 '12-13':[[7.90,46.633],wildi,7,[7.858,46.685],[7.775,46.666],[7.70,46.662],spiez],'18-19':[[6.95,46.34],[7,46.22]],'21-22':[[7.8,46.18]],'24-25':[23,22,[7.8,46.18],21],
 '25-26':[[8.15,46.40],[8.35,46.53],[8.52,46.60]],'26-34':[oberalp],
 '28-29':[[8.7,46.48],[8.97,46.36]],'31-32':[30,[8.98,46.16],[8.92,46.12]],'32-33':[[8.97,45.93],[8.98,45.87]],
 '33-34':[[8.98,45.87],[8.97,45.93],32,29,[8.97,46.36],[8.7,46.48],28,27,26,oberalp],
 '34-35':[[9.20,46.77],reichenau],'35-36':[reichenau],'35-44':[45,[9.71,46.91],[9.88,46.87]],
 '39-40':[[9.695,46.651],[9.720,46.637]],'40-41':[[9.84,46.59],[9.89,46.58],samedan],'41-42':[[9.865,46.509],pontresina,...berninaClimb],
 '42-43':poschiavoDescent,'43-44':[...poschiavoDescent.slice().reverse(),42,...berninaClimb.slice().reverse(),pontresina,samedan,[9.89,46.58],[9.84,46.59],40,39,[9.77,46.72]],
 '41-44':[samedan,[9.89,46.58],[9.84,46.59],40,39,[9.77,46.72]],'44-45':[[9.88,46.87],[9.71,46.91]],
 '45-46':[[9.44,47.05],[9.08,47.13],[8.98,47.2]],'46-47':[[8.77,47.23],[8.72,47.241],[8.643,47.269],[8.582,47.318],[8.548,47.366]]
};
export function route(from,to){return [from,...(via[from+'-'+to]||[]),to].map(v=>Array.isArray(v)?project(...v):board[v]);}
let localMap;
export function landscape(){
 if(localMap)return localMap;
 const paths=board.flatMap(n=>n.next.map(to=>route(n.id,to).map(p=>p.x+','+p.y).join(' ')));
 // Retraced legs share track. Tessellate the mixed Titlis descent at Engelberg.
 const segments=new Map();
 for(const n of board)for(const to of n.next){
  const points=route(n.id,to);
  for(let i=1;i<points.length;i++){
   const pair=points.slice(i-1,i+1).map(p=>p.x+','+p.y);
   const key=pair.slice().sort().join(' ');
   if(segments.has(key))continue;
   const cable=n.id===3&&to===4||n.id===4&&to===5&&i<=3;
   const road=n.id===30&&to===31||n.id===31&&to===32&&i===1;
   const walk=transport(n.id,to).mode==='walk';
   const stroke=(color,width,dash='')=>`<polyline points="${pair.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
   const track=cable?stroke('#fff2d2',5)+stroke('#57685e',2):road||walk?stroke('#fff3d5',8)+stroke('#a97752',3,'3 6'):stroke('#fcf0ce',10)+stroke('#99725a',8,'2 5')+stroke('#975d4a',4)+stroke('#f1c79b',1.8);
   segments.set(key,track);
  }
 }
 localMap='<image href="./swiss/painted-terrain.webp" width="7200" height="4800"/>'+waysides(board,route)+[...segments.values()].join('')+scenery(board)+board.map(n=>`<text x="${n.x}" y="${n.y+37}" text-anchor="middle" font-size="13" font-weight="bold" fill="#33483e" stroke="#fff7e5" stroke-width="4" paint-order="stroke">${n.label}</text>`).join('')+overviewLayer(paths);
 return localMap;
}
function overviewLayer(paths){
 const lines=paths.map(points=>`<polyline points="${points}" fill="none" stroke="#a74039" stroke-width="17"/>`).join('');
 const cities=[[0,40,-110,'start'],[7,-80,210,'end'],[14,-80,-95,'end'],[16,-60,270,'middle'],[23,-40,240,'middle'],[29,80,220,'middle'],[35,-120,-125,'end'],[41,-40,260,'end']];
 const points=board.map(n=>`<circle cx="${n.x}" cy="${n.y}" r="${n.next.length>1?53:32}" fill="${n.next.length>1?'#e5ab45':'#fffbec'}" stroke="#734939" stroke-width="12"/>`).join('');
 const names=cities.map(([id,dx,dy,anchor])=>{const n=board[id];return `<text text-anchor="${anchor}" x="${n.x+dx}" y="${n.y+dy}" font-family="sans-serif" font-size="195" font-weight="bold" fill="#273d39" stroke="#fffbef" stroke-width="21" paint-order="stroke">${n.label}</text>`;}).join('');
 return `<g class="swiss-overview" style="display:none"><image href="./swiss/relief.webp" width="7200" height="4800"/>${lines}${points}${names}</g>`;
}
export const transfers={
 '4-5':'ロープウェイでエンゲルベルクへ下り、ヘルギスヴィルで乗換',
 '11-12':'アイガーグレッチャー、クライネ・シャイデックで登山鉄道を乗換',
 '12-13':'インターラーケン、シュピーツ経由でトゥーン湖畔へ',
 '24-25':'ゴルナーグラート鉄道で下山、ツェルマット・フィスプ経由',
 '33-34':'ティチーノを北上。ゲシェネンからアンデルマット経由でオーバーアルプ峠へ',
 '41-44':'アルブラ線をフィリズールへ戻り、ダヴォス方面へ乗換',
 '43-44':'ベルニナ線をポントレジーナへ戻り、サメーダン・フィリズール経由'
};
const transportGroups=[
 ['山岳ゴンドラ','cable',[[3,4]]],
 ['登山鉄道','rail',[[8,9],[9,10],[10,11],[11,12],[23,24],[24,25]]],
 ['氷河特急の沿線','rail',[[25,26],[26,34],[34,35]]],
 ['ゴッタルド線','rail',[[27,28],[28,29]]],
 ['アルブラ線','rail',[[36,37],[37,38],[38,39],[39,40],[40,41]]],
 ['ベルニナ線','rail',[[41,42],[42,43]]],
 ['湖畔の道','walk',[[17,18],[30,31],[47,0]]],
 ['湖畔バス・鉄道','mixed',[[31,32]]],
 ['下山・鉄道乗換','mixed',[[4,5]]],
 ['鉄道乗換','rail',[[33,34],[41,44],[43,44]]]
];
// A single die step can include a change of vehicle. Show a vehicle on the pawn
// only on single-mode legs; the transfer caption covers the complete itinerary.
const transportByEdge=new Map(transportGroups.flatMap(([label,mode,edges])=>
 edges.map(([from,to])=>[from+'-'+to,{label,mode}])
));
export function transport(from,to){return transportByEdge.get(from+'-'+to)||{label:'鉄道の旅',mode:'rail'};}
export const forkNames={
 2:{3:'ティトリス山岳観光',5:'ブリューニック峠へ直行'},
 7:{8:'ユングフラウ登山鉄道',12:'グリンデルワルトへ直行'},
 21:{22:'ゴルナーグラート展望台',25:'ブリークへ直行'},
 26:{27:'ゴッタルド経由でティチーノへ',34:'オーバーアルプ峠越え'},
 35:{36:'アルブラ線でエンガディンへ',44:'ラントクアルト経由でダヴォスへ'},
 41:{42:'ベルニナ線でポスキアーヴォへ',44:'フィリズール経由でダヴォスへ'}
};
