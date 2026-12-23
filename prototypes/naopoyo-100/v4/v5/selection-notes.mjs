// Review the archived drawing, not the physics or the status of its original.
const surfaceNotes={
 brick:['里の舗装','目地は読めるが、平滑な表面で素焼きの欠けがない'],
 wood:['家屋の板床','板の継ぎ目はあるが、同じ曲線が各板に反復する'],
 endgrain:['輪切り丸太の小道','同心円に節と樹皮がなく、丸太の外形が消えている'],
 root:['森の踏み跡','波線から分かれる細線だけで、太い根の盛り上がりがない'],
 mossstone:['湿った石庭','丸い石目はあるが、苔が石の継ぎ目に生えていない'],
 shell:['潮の引いた浜','小さな楕円に殻の筋がなく、砂利と区別しづらい'],
 ripple:['浅海の砂底','砂の稜線と谷が同じ明度の線で描かれている'],
 wharf:['船着き場の床','樫の板張りと同じ継ぎ目で、水際の摩耗がない'],
 reefstone:['浅瀬の岩礁','孔が輪郭線だけで、中の暗さや周囲の隆起がない'],
 terrace:['庭園の舗装','交差線が続き、石片ごとの形と明暗がない'],
 rope:['吊り足場','交差線に縄の上下関係と繊維のねじれがない'],
 slate:['石板を葺いた屋根','長方形が同じ厚さで、石板の重なりが見えない'],
 powder:['吹きだまり','波紋の砂と曲線が同じで、雪の柔らかな面がない'],
 icecrack:['氷の割れ目','線が中央に集まり、氷中に走る深さを感じにくい'],
 pine:['寄木の床','編み縄と同じ格子で、木片を組んだ方向が読めない'],
 strata:['露出した地層','平行な曲線だけで、硬い岩層と砂の層を描き分けていない'],
 clay:['地下の焼き物舗装','空庭のモザイクと同じ斜線で、釉薬や角の欠けがない'],
 brickvault:['地下牢の石積み','赤レンガと同じ目地で、石積みの重量感が弱い'],
 basalt:['暗い岩の道','苔むす敷石と同じ丸角の列で、岩の割れ面がない'],
 quartz:['鉱脈の露頭','氷の結晶面と線の位置が同じで、白い脈の太さが変わらない'],
 shale:['層状の岩盤','屋根の石板と同じ目地で、薄い岩層の断面がない'],
 fossil:['化石の露頭','貝殻混じりの砂と同じ楕円で、殻の巻きがない']
};
const propNotes={
 fern:'葉が一枚の面にまとまり、シダの小葉が読めない',acorn:'帽子は見えるが木の実の断面が平坦',oakleaf:'葉先と一本の葉脈だけで、樫らしい切れ込みがない',
 log:'木口と幹の向きは明快だが、年輪や樹皮がない',stump:'根張りの輪郭はあるが、切断面と樹皮の描き分けが弱い',
 mushrooms:'名称は群生だが原画は一つの傘と軸',berry:'二つの実と葉は見えるが、苺の粒と萼がない',nest:'浅い椀の形で、交差する枝の厚みが出ていない',
 clam:'扇形と放射状の筋は読めるが、殻の厚みがない',conch:'渦は見えるが巻き貝の開口部がない',drift:'倒木と同じ木口で、漂白や浸食の跡がない',
 seaweed:'シダと同じ輪郭で、水中にたなびく帯状の葉がない',bottle:'瓶口の形は明快だが、ガラスを通る光がない',float:'どんぐりの帽子と同じ形で、浮きを結ぶ網がない',
 net:'交差線の網目は伝わるが、たるみや結び目がない',anemone:'花と同じ茎と花弁で、触手や岩への付着部がない',feather:'羽軸と先端は読めるが、羽枝の細かな割れがない',
 streamer:'一枚旗の輪郭で、風を示す細長い布がない',chime:'鐘形に見え、風を受ける短冊がない',windsock:'吹き流しと同じ旗形で、筒の口がない',
 rope:'輪は見えるが、縄の撚りと結び目を描いていない',cloudflower:'花の正面形だけで、葉や植生のまとまりがない',kite:'菱形と尾は明快だが、紙の張りと竹の骨が平面的',
 cone:'どんぐりと同じ帽子形で、重なる鱗片がない',twig:'枝分かれは見えるが、雪を頂いた上面がない',frostfern:'シダと同じ面で、縁の霜が表現されていない',
 cairn:'三段の石に見えるが、接面と影がない',snowprint:'二つの楕円で、踏み込んだ雪の縁がない',rime:'雪枝と同じ枝で、霧氷の厚みがない',snowbell:'空庭の花と同じ花形で、雪から顔を出す姿がない',
 shovel:'柄と先端は読めるが木と鉄が同じ色面',basket:'取っ手は見えるが籐の編み目は横線のみ',rail:'一対の軌条は読めるが枕木の厚みがない',
 roots:'分かれた根は見えるが土から垂れる根元がない',jar:'膨らんだ胴は明快だが、口の内側と焼き肌がない',fossil:'巻き貝と同じ渦で、殻の節と母岩がない',
 pick:'柄と刃の形は読めるが、刃の厚みと留め金がない',chalk:'指し示す板は読めるが、坑道の標識を特徴づける支えがない',
 cluster:'結晶の尖端は読めるが、個々の晶面の明暗が弱い',candle:'火と胴は読めるが、蝋の垂れと芯がない',rubble:'道標のように三段積みで、崩落して散った形がない',
 chain:'環のつながりは見えるが、鉄の厚みがない',glowcap:'きのこ群と同じ一枚傘で、発光部の構造差がない',lantern:'灯具の屋根は読めるが、ガラスと金属の差がない',
 trickle:'しずく一粒で、水が伝う岩肌との関係が分からない',pennant:'吹き流しと同形で、探検隊固有の造りがない',
 'landmark-trailhead':'坑道の標識と同じ板と一本柱で、分岐を表す枝がない','landmark-mooring':'切り株と同じ根張りで、綱を止める突起がない',
 'landmark-camp':'探検隊の旗と同じ支柱と旗で、飛行隊を示す構造がない','landmark-summit':'雪の道標と同じ三段の石で、山頂固有の目印がない',
 'landmark-survey':'漂う凧と同じ菱形と尾で、測量用の脚がない','landmark-spur':'廃坑のレールと同じ平行線で、軌道が分岐していない',
 'landmark-coil':'結び縄と同じ巻き方で、桟橋向けの違いは配色のみ','landmark-footprint':'雪の足跡と同じ楕円で、獣の爪や肉球がない',
 'landmark-basket':'採集かごと同じ取っ手で、気球につなぐ吊り索がない','landmark-cache':'素焼きの壺と同形で、備蓄用の蓋がない',
 'landmark-beacon':'携帯灯と同じ形で、固定灯の取付部がない','landmark-timberyard':'倒木と同じ一本の幹で、材木を積んだ構造がない'
};
const propFamilies={frond:'葉の装飾',nut:'木の実',log:'倒木',stump:'切り株',spiral:'渦状の小物',bloom:'野の花',flag:'布の旗',coil:'巻いた綱',kite:'凧',twig:'枯枝',cairn:'石積み',tracks:'足跡',rail:'線路',basket:'編みかご',jar:'素焼きの壺',sign:'道標',lamp:'灯具',mushroom:'きのこ'};
const roles={
 cat:'分岐で何を知らせるか',beetle:'樹液と道をどう結ぶか',stagbeetle:'樹液の見張りとどこが違うか',butterfly:'花間を飛ぶ動きがどう案内になるか',cicada:'鳴き声に対応する盤面の手掛かり',mushroom:'植物装飾と住人を区別する振る舞い',sakura:'守る花と助ける条件',dandelion:'風に乗る性質を使う場面',hermit_crab:'運ぶ荷と経路',jellyfish:'潮に漂う動きが示す経路',starfish:'潮だまりを守る条件',turtle:'長老と出会うことで分かること',coral:'動かない珊瑚と住人の違い',salmon:'川を上る性質に合う水路',phoenix:'飛行する番人を通過する条件',star:'星と行き先を結ぶ手掛かり',antlion:'砂穴に潜む性質と通行の関係',venus_flytrap:'湿地と地下の地形のつながり',ghost:'洞窟で知らせる道順',dragon:'守る洞門と通行条件',plush:'雪宿で担う具体的な役目'
};
const portraits={
 cat:'丸まって眠る姿は里に馴染むが、進む先を示す身ぶりはない',
 beetle:'丸い幼虫の節は読めるが、クワガタの幼虫と輪郭が近い',
 stagbeetle:'幼虫の頭部の違いは小さく、カブトの見張りと小マスで区別しづらい',
 butterfly:'原画は緑の幼虫で、羽や花間を飛ぶ姿は描かれていない',
 cicada:'脚のある褐色の幼虫で、木で鳴く成虫の姿とは異なる',
 mushroom:'小さな球が集まった姿で、きのこの傘は現れていない',
 sakura:'芽を出した種が主役で、花守りの目印になる花はない',
 dandelion:'種と綿毛の構造は伝わるが、細い綿毛は小マスで弱くなる',
 hermit_crab:'殻とはさみは明瞭だが、運ぶ荷物は描かれていない',
 jellyfish:'岩に付いたポリプ状の姿で、流れに漂う傘はない',
 starfish:'青い幼生の輪郭で、五本腕のヒトデを連想しにくい',
 turtle:'甲羅のある小さな子ガメに見え、長老という設定の手掛かりがない',
 coral:'丸い桃色の姿で、枝状の珊瑚礁とは形状が離れている',
 salmon:'横向きの魚体はよく読めるが、水流との関係は示されていない',
 phoenix:'炎をまとった雛の個性は出ているが、通行を守る動作はない',
 star:'青い星雲の姿で、星読みが方向を示す様子は読み取れない',
 antlion:'砂に潜む色と姿が合うが、同色の砂地では輪郭が埋まりやすい',
 venus_flytrap:'現段階は種子の姿で、獲物をはさむ葉はない',
 ghost:'青い小さな人魂は判別できるが、語り掛ける身ぶりはない',
 dragon:'赤い幼竜は輪郭が明快だが、門に対する立ち位置が定まっていない',
 plush:'赤い蝶結びのぬいぐるみは読めるが、雪宿と結び付く装備はない'
};
const marks={vine:'葉',leaf:'葉',shell:'貝殻',crystal:'水晶',oak:'丸太',pine:'枝',rope:'巻き縄',anchor:'巻き縄',rivet:'木の実形',star:'凧形',copper:'渦',root:'根'};
const fixtureNeeds={'fixture.gate':'数値条件の読み取り','fixture.door':'開いた格子と対応印','fixture.plate.hold':'踏石の段差','fixture.plate.weight':'秤皿の数字と支柱','fixture.warp':'対になる門の本体色','fixture.burrow':'穴の縁と出入りの表示','fixture.oneway':'進行方向の矢印','object.crate':'板組みと中央の重量数字','fixture.exit':'ゴールの条件表示','field.updraft':'上向きの流れ','terrain.ice':'滑面の連続性','field.current':'水流の向き','fixture.spike':'針の数値条件','fixture.latch':'留め具の作動状態'};

export function assess(entry) {
  const {id,name,art,physicsId}=entry;
  if(art.kind==='surface'){
    const key=id.split('-').pop(),[use,detail]=surfaceNotes[key];
    return {group:'外観案に集約',need:art.wall?use+'の境界を示す壁が必要。':use+'を歩ける床として区別したい。',unique:art.wall?'床版と同一模様で、追加は外周と下端の影。':'同じ床ルールの外観として扱える。',quality:detail+'。',target:art.wall?'固定壁の外観':'歩行床の外観'};
  }
  if(art.kind==='skin')return {group:'レイヤーで再現',need:fixtureNeeds[physicsId]+'を優先。',unique:'土台の構造は共通で、左下に'+marks[art.mark]+'を追加。',quality:'小マスでは'+marks[art.mark]+'が小さく、地域差が本体に表れない。',target:physicsId+' ＋ 独立した装飾'};
  if(art.kind==='visitor')return {group:'役割を保留',need:roles[art.species]+'を決める必要がある。',unique:'既存の種族原画を転用。固有の振る舞いは未設定。',quality:portraits[art.species]+'。',target:'種族原画の参照を保存'};
  const key=id.replace('v5.deco.',''),family=propFamilies[art.motif];
  return {group:family?'外観案に集約':'描き直し候補',need:name+'を土地の特徴として置く用途。',unique:family?'同じ輪郭を使う「'+family+'」の系列。':'単体の輪郭があり、他の素材と重ねられる。',quality:propNotes[key]+'。',target:family||'独立した装飾の原案'};
}
