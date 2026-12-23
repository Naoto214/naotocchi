import {studyMaterials} from './world-studies.mjs';
// Stable IDs are independent of display order and translated names.
export const layers=['ground','decoration','fixture','object','actor','foreground'];
export const layerNames=['背景・地面','地面の模様・装飾','地形・ギミック','箱・移動物','主人公・仲間・番人','前景・遮蔽物・演出'];
export const additions=[];
function add(id,name,world,base,layer,art,section){
  additions.push({id,name,worlds:[world],physicsId:base,layer,art,section,status:'未確定',revision:1});
}
// Material, construction and local features are part of the illustration recipe.
const surfaces=[
 ['forest','brick','赤レンガ','brick','#b56d52'],['forest','wood','樫の板張り','plank','#b48a53'],
 ['forest','endgrain','丸太の木口','rings','#ae8553'],['forest','root','根の走る土','root','#ad8860'],
 ['forest','mossstone','苔むす敷石','cobble','#859276'],['sea','shell','貝殻混じりの砂','shell','#dec897'],
 ['sea','ripple','波紋の砂','ripple','#ceb68b'],['sea','wharf','桟橋の厚板','plank','#99846b'],
 ['sea','reefstone','多孔質の礁石','pore','#85a293'],['sky','terrace','空庭のモザイク','mosaic','#bcbf98'],
 ['sky','rope','編み縄','weave','#c3a479'],['sky','slate','屋根の石板','slate','#8398a5'],
 ['snow','powder','風紋の雪','ripple','#d7e6e6'],['snow','icecrack','氷の結晶面','crystal','#a5cdd5'],
 ['snow','pine','松の寄木','weave','#c2a78b'],['earth','strata','土の地層','strata','#b58e68'],
 ['earth','clay','焼き締めたタイル','mosaic','#bf826b'],['earth','brickvault','地下牢の積み石','brick','#849299'],
 ['cave','basalt','玄武岩の石畳','cobble','#757f8b'],['cave','quartz','石英脈の岩','crystal','#9492a1'],
 ['cave','shale','薄く重なる頁岩','slate','#989185'],['cave','fossil','化石を含む石','shell','#b1a391']
];
for(const [world,key,name,pattern,tone] of surfaces){
  for(const wall of [false,true]){
    const base=wall?'terrain.wall':'terrain.floor';
    add('v5.terrain.'+(wall?'block-':'floor-')+key,name+(wall?'のブロック':'の床'),world,base,wall?'fixture':'ground',
      {kind:'surface',pattern,tone,wall},wall?1:0);
  }
}
const props={
 forest:'fern:シダ:frond acorn:どんぐり:nut oakleaf:落ちた樫の葉:leaf log:倒木:log stump:切り株:stump mushrooms:きのこ群:mushroom berry:野いちご:berry nest:小鳥の巣:nest',
 sea:'clam:二枚貝:shell conch:巻き貝:spiral drift:流木:log seaweed:浜の海藻:frond bottle:漂着瓶:bottle float:網の浮き:nut net:干し網:net anemone:イソギンチャク:bloom',
 sky:'feather:羽根:feather streamer:吹き流し:flag chime:風鈴:bell windsock:風見旗:flag rope:結び縄:coil cloudflower:空庭の花:bloom kite:漂う凧:kite',
 snow:'cone:松ぼっくり:nut twig:雪枝:twig frostfern:霜の葉:frond cairn:雪の道標:cairn snowprint:足跡:tracks rime:樹氷:twig snowbell:雪割草:bloom',
 earth:'shovel:使い古しのスコップ:spade basket:採集かご:basket rail:廃坑のレール:rail roots:垂れた根:root jar:素焼きの壺:jar fossil:アンモナイト:spiral pick:石のつるはし:pick chalk:坑道の標識:sign',
 cave:'cluster:水晶群:crystal candle:ろうそく:candle rubble:落石の跡:cairn chain:古い鎖:chain glowcap:光るきのこ:mushroom lantern:携帯灯:lamp trickle:しずく:drop pennant:探検隊の旗:flag'
};
for(const [world,group] of Object.entries(props))for(const text of group.split(' ')){
  const [id,name,motif]=text.split(':');
  add('v5.deco.'+id,name,world,null,['chain','roots','streamer'].includes(id)?'foreground':'decoration',{kind:'prop',motif,world},2);
}
const costumes={
 'fixture.gate':[3,'forest:vine:蔦の石門 sea:shell:貝殻の門 snow:pine:松材の門 cave:crystal:鉱脈の門'],
 'fixture.door':[3,'earth:rivet:鉱車庫の扉 forest:oak:納屋の扉 sea:anchor:水門 sky:copper:展望台の扉'],
 'fixture.plate.hold':[4,'forest:leaf:葉脈の踏石 cave:rivet:坑道の踏板 sky:rope:空桟橋の踏板'],
 'fixture.plate.weight':[4,'sea:anchor:港の荷秤 earth:copper:鉱石の秤'],
 'fixture.warp':[5,'sea:shell:潮のワープ cave:crystal:晶洞のワープ sky:star:星見のワープ'],
 'fixture.burrow':[5,'forest:root:根元の抜け穴 earth:rivet:坑道の出入口 snow:pine:雪洞の出入口'],
 'fixture.oneway':[5,'forest:oak:牧柵の片開き戸 sea:rope:波止場の柵 cave:copper:坑道の逆止め柵'],
 'object.crate':[7,'forest:leaf:苗木箱 sea:anchor:船荷箱 earth:rivet:鉱石箱 snow:pine:越冬用の木箱 sky:rope:吊り荷箱 cave:crystal:標本箱'],
 'fixture.exit':[9,'forest:leaf:森の星の出口 sky:star:天文台の出口 sea:shell:入江の出口 cave:crystal:水晶洞の出口'],
 'field.updraft':[6,'sky:star:星見台の上昇流 earth:rivet:通気孔の上昇流'],
 'terrain.ice':[6,'snow:crystal:凍結した小川 cave:crystal:氷洞の滑面'],
 'field.current':[6,'sea:shell:浅瀬の流れ cave:rivet:暗渠の流れ'],
 'fixture.spike':[6,'earth:rivet:坑道の時の針 cave:copper:古時計の針'],
 'fixture.latch':[4,'earth:rivet:坑口の留め具']
};
for(const [base,[section,rows]] of Object.entries(costumes))for(const row of rows.split(' ')){
  const [world,mark,name]=row.split(':');
  add('skin.'+base+'.'+world+'-'+mark,name,world,base,base==='object.crate'?'object':'fixture',{kind:'skin',mark,world},section);
}
// Candidate visitors use existing transparent character art; no new NPC mechanics.
const visitors=[
 ['forest','cat','道案内のねこ'],['forest','beetle','樹液の見張り'],['forest','stagbeetle','切り株の見張り'],
 ['forest','butterfly','花畑の案内役'],['forest','cicada','夏木立の歌い手'],['forest','mushroom','きのこの住人'],
 ['forest','sakura','花守り'],['forest','dandelion','綿毛の旅人'],['sea','hermit_crab','浜辺の荷運び役'],
 ['sea','jellyfish','海月の道案内'],['sea','starfish','潮だまりの番人'],['sea','turtle','砂浜の長老'],
 ['sea','coral','珊瑚礁の住人'],['sea','salmon','川上りの旅人'],['sky','phoenix','雲上の番人'],
 ['sky','star','星読みの案内役'],['earth','antlion','砂穴の住人'],['earth','venus_flytrap','湿地の番人'],
 ['cave','ghost','洞窟の語り部'],['cave','dragon','洞門の番人'],['snow','plush','雪宿の留守番']
];
for(const [world,species,name] of visitors)add('v5.deco.visitor-'+species,name,world,null,'actor',{kind:'visitor',species},8);
for(const [world,key,name,motif] of [
 ['forest','trailhead','森の分岐標','sign'],['sea','mooring','係留柱','stump'],['sky','camp','飛行隊の目印','flag'],
 ['snow','summit','頂上標','cairn'],['cave','survey','測量の目印','kite'],['earth','spur','廃線の分岐','rail'],
 ['sea','coil','船着場の綱','coil'],['forest','footprint','けもの道の跡','tracks'],['sky','basket','気球のかご','basket'],
 ['snow','cache','雪道の備蓄壺','jar'],['cave','beacon','帰路の標灯','lamp'],['earth','timberyard','材木置き場','log']
])add('v5.deco.landmark-'+key,name,world,null,'decoration',{kind:'prop',motif,world},10);
export const additionsById=new Map([...additions,...studyMaterials].map(e=>[e.id,e]));
export function layerFor(id){
  const record=additionsById.get(id);if(record)return record.layer;
  if(id.startsWith('actor.')||id.startsWith('npc.'))return 'actor';
  if(id.startsWith('object.')||id.startsWith('vehicle.'))return 'object';
  if(id.startsWith('scenery.')||id.startsWith('v5.deco.'))return 'decoration';
  if(id.startsWith('terrain.')||id.startsWith('v5.terrain.'))return 'ground';
  return 'fixture';
}
export function appearanceKey(tile){return tile.params?.id ? tile.catalogId+'@'+tile.params.id : tile.catalogId+'@'+tile.x+','+tile.y}
