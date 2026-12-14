// Paired with the geographic board. A nearby panorama is captioned with its
// actual viewpoint, rather than assigning that landmark to a different town.
const views=[
 ['zurich','チューリッヒの旧市街',[0,1,46,47]],
 ['lucerne','ルツェルン湖とカペル橋',[2,3,4,5]],
 ['lauterbrunnen','ラウターブルンネンの滝',[6,7,8,9]],
 ['grindelwald','グリンデルワルトの牧草地',[12,13]],
 ['jungfrau','ユングフラウヨッホの雪原',[10,11]],
 ['chillon','レマン湖とシヨン城',[16,17,18]],
 ['zermatt','ツェルマットから望むマッターホルン',[21,22,23]],
 ['gornergrat','ゴルナーグラート登山鉄道',[24]],
 ['ticino','ティチーノの湖畔',[29,30,31,32,33]],
 ['landwasser','ランドヴァッサー橋',[36,37,38,39,40]],
 ['st-moritz','サンモリッツ湖',[41]],
 ['bernina','ベルニナ峠の赤い列車',[42,43]]
];
export const panoramas=Object.fromEntries(views.flatMap(([name,label,stops])=>
 stops.map(id=>[id,{src:'./swiss/views/'+name+'.webp',label}])
));
