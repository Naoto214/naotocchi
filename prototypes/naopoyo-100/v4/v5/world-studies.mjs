// Stable appearance IDs also serve as keys in saved editor drafts.
// The reference artwork is an existing handbook entry used for side-by-side comparison.
export const studies = [
  {key:'forest',name:'森・里山',region:'forest',actor:'dog',title:'雑木林を抜ける小道',materials:[
    ['背の低い野芝','terrain.grass'],['踏み固めた土の道','terrain.path'],['刈り込んだ生垣','terrain.grove'],['里山の広葉樹','scenery.tree'],['苔むした倒木','deco.moss']],
    map:['##..f..#','##f..ppp','...ppp.f','..pp..r.','f.p..##.','..pp.##.','r..ap..f','....pp..']},
  {key:'castle',name:'古城・遺跡',region:'cave',actor:'dog',title:'城壁に囲まれた中庭',materials:[
    ['古城の敷石','terrain.cavefloor'],['中庭のモザイク','terrain.platform'],['積み石の城壁','terrain.bedrock'],['城跡の野ばら','deco.leaves'],['欠けた石の獅子像','deco.pebbles']],
    map:['###pp###','#f.pp.f#','#..pp..#','#r.pp.r#','pppppppp','pppapppp','#f.pp.f#','###pp###']},
  {key:'sea',name:'海・海底',region:'sea',actor:'fish',title:'珊瑚礁の貝殻道',materials:[
    ['浅瀬の砂底','terrain.sand'],['貝殻まじりの砂利','terrain.path'],['珊瑚の石灰岩','terrain.reef'],['揺れる海藻','deco.kelp'],['枝珊瑚','deco.coral']],
    map:['...f.##r','..pp..##','.ppa..f.','pp..r...','...##.p.','.f.##.pp','..r..pp.','#..fpp..']},
  {key:'ice',name:'雪原・氷の洞窟',region:'snow',actor:'penguin',title:'氷壁の奥の凍った湖',materials:[
    ['柔らかな雪原','terrain.snowfield'],['凍った湖面','terrain.seaWater'],['青氷の壁','terrain.snowwall'],['雪をかぶった針葉樹','scenery.tree'],['つららの岩棚','deco.icicles']],
    map:['###r...f','##r.....','#..ppp..','..ppppp.','..ppapp.','.f.ppp.#','.....r##','f....###']},
  {key:'desert',name:'砂漠',region:'earth',actor:'frog',title:'風紋を横切る涸れ川',materials:[
    ['風紋の砂丘','terrain.sand'],['ひび割れた粘土地','terrain.earthpath'],['砂岩の段崖','terrain.soil'],['花サボテン','scenery.grass'],['アンモナイトの化石','deco.pebbles']],
    map:['pp..###.','.pp.##.r','..p.f...','..app...','f...pp..','##..rpp.','###...pp','....f..p']},
  {key:'mine',name:'鉱山・地下洞窟',region:'cave',actor:'dog',title:'鉱脈に沿った坑道',materials:[
    ['坑道の礫床','terrain.cavefloor'],['坑道の板敷き','terrain.path'],['鉱脈の岩壁','terrain.caverock'],['灯る傘キノコ','deco.light'],['紫水晶の母岩','deco.crystals']],
    map:['###r..##','##.ppp.#','#.pp#p.f','..p##p..','f.ap.pp#','.pp.r.p#','pp.##.p.','..###..r']}
];
const roles=['floor','path','wall','flora','relic'];
export const studyMaterials=studies.flatMap(world=>world.materials.map(([name,legacy],i)=>{
  const slot=roles[i],terrain=i<3,physicsId=terrain?(i===2?'terrain.wall':'terrain.floor'):null;
  const id='v5.'+(terrain?'terrain.':'deco.')+'study-'+world.key+'-'+slot;
  return {id,name,physicsId,layer:terrain?'ground':'decoration',section:i<2?0:i===2?1:2,
    worlds:[world.region],study:world.key,reference:legacy.startsWith('scenery.')?legacy:'v5.'+legacy,
    art:{kind:'illustration',file:world.key+'-'+slot+'.webp'},status:'未確定',revision:1,
    rule:terrain?(i===2?'既存の固定壁と同じく進入を止めます。':'既存の床と同じように通れます。水・氷などの追加効果はありません。'):'地面に独立して重ねる装飾です。通行条件は変わりません。'};
}));
