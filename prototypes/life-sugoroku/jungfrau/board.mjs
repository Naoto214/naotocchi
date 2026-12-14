import {TYPES} from '../tiles-v4.mjs';

// An illustrated summer circuit. Coordinates are WGS84, north up. Tiny marker
// offsets separate nearby boarding points without changing the trip geography.
export const width=3072, height=2048;
// Register the perspective painting to surveyed landmarks. The last two
// columns are positions in the painting, as fractions of its width and height.
const anchors=[
 [7.869, 46.6905, 0.167, 0.088],
 [7.869, 46.6676, 0.193, 0.21],
 [7.8997, 46.6327, 0.344, 0.327],
 [7.9078, 46.5985, 0.252, 0.581],
 [7.8917, 46.5596, 0.104, 0.768],
 [7.9017, 46.5552, 0.17, 0.826],
 [7.9207, 46.6056, 0.356, 0.488],
 [7.9419, 46.6132, 0.489, 0.43],
 [7.9616, 46.585, 0.544, 0.625],
 [7.9744, 46.5744, 0.677, 0.644],
 [7.9841, 46.5475, 0.641, 0.852],
 [8.034, 46.6243, 0.747, 0.383],
 [8.0537, 46.6595, 0.897, 0.186],
 [8.0236, 46.6696, 0.79, 0.143],
 [7.8948, 46.6902, 0.259, 0.06],
 [7.805, 46.709, 0, 0],
 [8.093, 46.709, 1, 0],
 [7.805, 46.529, 0, 1],
 [8.093, 46.529, 1, 1],
 [7.8909, 46.5965, 0.15, 0.458],
 [7.8968, 46.5813, 0.151, 0.632],
 [7.8936, 46.5473, 0.084, 0.843],
 [7.9051, 46.5896, 0.195, 0.549],
 [7.914, 46.5698, 0.199, 0.734],
 [7.913, 46.5811, 0.218, 0.674],
 [8.0524, 46.647, 0.873, 0.27],
 [8.066, 46.6585, 0.946, 0.199],
];
// Neighboring landmarks form a triangle mesh over both valleys.
const triangles=[
 [16,14,15],[10,18,17],[14,0,15],[18,26,16],[23,9,10],[9,11,18],
 [10,9,18],[6,2,7],[1,0,14],[2,1,14],[0,1,15],[1,2,19],
 [1,17,15],[1,19,17],[11,25,18],[25,26,18],[11,8,7],[9,8,11],
 [8,6,7],[8,9,23],[13,14,16],[2,13,7],[13,2,14],[13,11,7],
 [13,25,11],[5,23,10],[5,4,23],[3,22,19],[2,3,19],[6,3,2],
 [22,20,19],[19,20,17],[20,4,17],[4,20,23],[8,24,6],[24,3,6],
 [3,24,22],[24,8,23],[20,24,23],[24,20,22],[25,12,26],[13,12,25],
 [26,12,16],[12,13,16],[4,21,17],[5,21,4],[21,10,17],[21,5,10],
];
export function project(lon,lat){
 for(const [i,j,k] of triangles){
  const [a,b,c]=[anchors[i],anchors[j],anchors[k]];
  const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  const u=((b[1]-c[1])*(lon-c[0])+(c[0]-b[0])*(lat-c[1]))/det;
  const v=((c[1]-a[1])*(lon-c[0])+(a[0]-c[0])*(lat-c[1]))/det;
  const w=1-u-v;
  if(Math.min(u,v,w)>=-1e-8)return {x:(u*a[2]+v*b[2]+w*c[2])*width,y:(u*a[3]+v*b[3]+w*c[3])*height};
 }
 throw new RangeError('地点がユングフラウ地方の絵地図の外です');
}
const places=[
 ['インターラーケン東駅',7.8690,46.6905],['アーレ川の遊歩道',7.8633,46.6923],
 ['ヘーエマッテの芝生',7.8600,46.6860],['マッテンの家並み',7.8664,46.6807],
 ['ヴィルダースヴィル駅',7.8690,46.6676],['ブライトラウエネン',7.8956,46.6598],
 ['シーニゲ・プラッテ',7.9113,46.6524],['グシュタイクヴィラー',7.8725,46.6553],
 ['ツヴァイリュッチネン駅',7.8997,46.6327],['ザントヴァイトリ',7.9020,46.6127],
 ['ラウターブルンネン駅前',7.9078,46.5985],['グリュッチアルプ',7.8909,46.5965],
 ['ヴィンターエッグ',7.8968,46.5813],['ミューレンの村道',7.8917,46.5596],
 ['ギンメルヴァルト',7.8936,46.5473],['シュテッヘルベルク谷駅',7.9017,46.5552],
 ['トリュンメルバッハの滝',7.9140,46.5698],['白リュッチネの川辺',7.9130,46.5811],
 ['シュタウプバッハの滝',7.9051,46.5896],['ヴェンゲン線ホーム',7.9082,46.5987],
 ['ヴェングヴァルト駅',7.9108,46.6114],['ヴェンゲンの村',7.9207,46.6056],
 ['メンリッヒェン山上駅',7.9419,46.6132],['王冠の展望台',7.9384,46.6189],
 ['アルプの遊び場',7.9435,46.6118],['ホーネックの花道',7.9565,46.6001],
 ['ロートシュテックリの山道',7.9650,46.5908],['クライネ・シャイデック',7.9616,46.5850],
 ['ファルボーデン湖',7.9684,46.5784],['アイガーグレッチャー駅',7.9744,46.5744],
 ['ユングフラウヨッホ',7.9841,46.5475],['アルピグレン',8.0028,46.5998],
 ['ブランデッグ',8.0099,46.6097],['グリンデルワルト・グルント',8.0233,46.6227],
 ['グリンデルワルト村',8.0340,46.6243],['フィルストバーン谷駅',8.0413,46.6252],
 ['ボルト中間駅',8.0524,46.6470],['シュレックフェルト',8.0660,46.6585],
 ['フィルスト展望台',8.0537,46.6595],['バッハアルプ湖',8.0236,46.6696],
 ['ヴァルトシュピッツ',8.0436,46.6507],['ボルトの牧場道',8.0491,46.6448],
 ['氷河峡谷の入り口',8.0464,46.6131],['グリンデルワルト・ターミナル',8.0185,46.6247],
 ['シュヴェンディ駅',8.0038,46.6292],['ブルクラウエネン駅',7.9757,46.6357],
 ['リュッチェンタール',7.9506,46.6376],['ベーニゲン湖畔',7.8948,46.6902],
];
export const forkNames={
 4:{5:'歯車列車で展望台へ',7:'村をつなぐ散歩道'},
 10:{11:'空中ケーブルでミューレンの段丘へ',18:'谷底で滝を見にいく'},
 21:{22:'メンリッヒェンの尾根道',27:'登山鉄道で峠へ'},
 22:{23:'山頂のロイヤルウォーク',25:'花のパノラマトレイル'},
 29:{30:'登山鉄道で氷の峠へ',31:'アイガートレイルを歩く'},
 38:{39:'バッハアルプ湖の水辺へ',40:'アルプの牧草地を下る'},
};
const regionNames=['インターラーケン','ラウターブルンネン谷','ヴェンゲンとメンリッヒェン','アイガー山麓','グリンデルワルトとフィルスト','黒リュッチネ谷'];
const offsets={0:[19,4],1:[-13,-8],10:[-30,15],19:[36,-12],22:[-10,10],23:[-18,-21],24:[36,48],29:[18,10],33:[16,23],43:[-18,-22],36:[21,-12],41:[-26,18]};
export const board=places.map(([label,lon,lat],id)=>{
 const region=regionNames[[8,20,27,33,44,48].findIndex(limit=>id<limit)];
 const anchor=project(lon,lat),[dx,dy]=offsets[id]||[0,0];
 return {id,label,lon,lat,anchor,x:anchor.x+dx,y:anchor.y+dy,type:TYPES[id],region,worldRegion:region,
  next:forkNames[id]?Object.keys(forkNames[id]).map(Number):[(id+1)%places.length]};
});

// One die step may include a ride or transfer. Bend points never resolve tiles.
const gsteig=[7.872,46.6669], burglauenen=[7.977,46.6354], isenfluh=[7.8975,46.6191];
const wengernalp=[7.9416,46.5727], allmend=[7.9243,46.5949], eigerwand=[8.0057,46.5761], eismeer=[8.0219,46.5683];
const glacierTrain=[eigerwand,eismeer,[8.018,46.5595]], eigerTrail=[[7.9835,46.5807],[7.992,46.5882],[8.0105,46.5911],[8.008,46.5951]];
const schynige=[[7.878,46.6627],[7.8847,46.6650],[7.8926,46.6635]];
const ridge=[[7.9492,46.6084],[7.9512,46.6042]], gummi=[[8.044,46.6587],[8.0389,46.6547]];
const via={
 '0-1':[[7.8682,46.6918]],'1-2':[[7.8576,46.6907],[7.8569,46.6877]],'2-3':[[7.8611,46.6834]],
 '3-4':[[7.867,46.677],[7.8638,46.6709]],'4-5':[gsteig,...schynige],'5-6':[[7.9025,46.6586],[7.9119,46.6555]],
 '6-7':[[7.9119,46.6555],[7.9025,46.6586],5,...schynige.slice().reverse(),gsteig,4,gsteig,[7.8751,46.6611]],
 '4-7':[gsteig,[7.8751,46.6611]],'7-8':[[7.8784,46.6479],[7.8877,46.6419],[7.8949,46.6364]],
 '8-9':[[7.8965,46.6285],isenfluh],'9-10':[[7.9075,46.6043]],'10-18':[[7.9088,46.5942],[7.9081,46.5913]],
 '11-12':[[7.8913,46.5901],[7.8946,46.5863]],'12-13':[[7.8989,46.5742],[7.8984,46.5689],[7.8956,46.5647]],
 '13-14':[[7.8892,46.5557],[7.8914,46.5529],[7.8894,46.5497]],'15-16':[[7.9085,46.563],[7.9116,46.5682]],
 '16-17':[[7.9116,46.5709],[7.9139,46.5757]],'17-18':[[7.912,46.5843],[7.9087,46.5876]],'18-19':[[7.9081,46.5913],[7.9093,46.5953]],
 '19-20':[[7.9142,46.6034],[7.9138,46.608]],'20-21':[[7.9151,46.6125],[7.9194,46.6094]],'21-22':[[7.9226,46.6065]],
 '21-27':[allmend,[7.926,46.5853],wengernalp,[7.9539,46.5793]],'23-24':[22],'22-25':[24,...ridge],'24-25':ridge,
 '25-26':[[7.9606,46.5982],[7.9663,46.595]],'26-27':[[7.964,46.5878]],'27-28':[[7.9596,46.5818],[7.9635,46.5807]],
 '28-29':[[7.9703,46.5776]],'29-30':glacierTrain,'29-31':eigerTrail,'30-31':[...glacierTrain.slice().reverse(),29,...eigerTrail],
 '31-32':[[8.005,46.6019],[8.0109,46.6055]],'32-33':[[8.0176,46.6147],[8.0294,46.6145],[8.0274,46.6192]],
 '33-34':[[8.0258,46.6245],[8.029,46.6257]],'34-35':[[8.0378,46.6238]],'38-39':[[8.0482,46.6621],[8.0409,46.6648],[8.0336,46.6661]],
 '38-40':gummi,'39-40':[[8.0314,46.6641],[8.0334,46.6589],[8.036,46.6558]],
 '40-41':[[8.0459,46.6498],[8.0485,46.6471]],'41-42':[[8.0526,46.6391],[8.0494,46.632],[8.0438,46.6265],[8.0493,46.619]],
 '42-43':[[8.04,46.6159],[8.0352,46.6162],[8.0273,46.6195],33],'43-44':[[8.0113,46.6253]],'44-45':[[7.9907,46.6323],burglauenen],
 '45-46':[[7.9639,46.6369]],'46-47':[[7.9325,46.6345],[7.9162,46.6317],8,[7.8919,46.6365],[7.88,46.644],4,gsteig,[7.8786,46.6766],[7.8934,46.6834]],
 '47-0':[[7.8905,46.6914],[7.8796,46.6909],[7.8733,46.6932],[7.8692,46.6920]],
};
export function route(from,to){
 return [from,...(via[from+'-'+to]||[]),to].map(k=>Array.isArray(k)?project(...k):board[k]);
}
const rides={
 rail:[['シーニゲ・プラッテ鉄道',['4-5','5-6']],['ミューレン鉄道',['11-12']],['ヴェンゲルンアルプ鉄道',['19-20','20-21','21-27','32-33']],['ユングフラウ鉄道',['29-30']],['ベルナーオーバーラント鉄道',['43-44','44-45','45-46']]],
 cable:[['グリュッチアルプのロープウェイ',['10-11']],['ギンメルヴァルトのロープウェイ',['14-15']],['メンリッヒェンのロープウェイ',['21-22']],['フィルストのゴンドラ',['35-36','36-37','37-38']]],
 mixed:[['歯車列車と村の散歩道',['6-7']],['氷河の列車と山道',['30-31']],['谷の列車と湖畔散歩',['46-47']]],
};
const byEdge=new Map();
for(const [mode,lines] of Object.entries(rides))for(const [label,edges] of lines)for(const key of edges)byEdge.set(key,{mode,label,icon:{rail:'🚞',cable:'🚡',mixed:'🚆'}[mode]});
export const transport=(from,to)=>byEdge.get(from+'-'+to)||{mode:'walk',label:'歩いて旅する',icon:'🥾'};
export const transfers={
 '6-7':'ヴィルダースヴィル駅へ下り、村道を歩く',
 '30-31':'アイガーグレッチャー駅へ戻り、アイガートレイルを下る',
 '46-47':'ツヴァイリュッチネン経由でヴィルダースヴィルへ。川辺から湖畔まで歩く',
};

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
