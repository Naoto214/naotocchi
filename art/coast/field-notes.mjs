// Observation history only. The ordinary pet save and trial wallet are separate.
const storageKey='meguru-coast-expedition:observations:v1';
const species={
  'ベニシジミ':'春から夏の明るい浜。ハマヒルガオが開くと、だいだい色のチョウが花から花へ蜜を吸いにくる。',
  '川辺のホタル':'夏の風が弱い夕暮れから夜、湧き水の岸とハンノキ橋の草むらを低く飛ぶ。岸辺で立ち止まると、少し離れた光が応える。',
  '水辺のトンボ':'ハンノキ橋のたもとからヨシの入江にかけて、水面すれすれを青緑の細い体が行き来する。',
  'シロチドリ':'市場と岬の間にある砂浜。波の引き跡を小走りし、近づくと白い翼帯を見せて隣の浜へ移る。',
  '海食洞の貝層':'岬の洞内。波に削られた岩壁に、扇の形の貝が並んでいた。',
  'アジ':'銀色の群れ。明るい時間は桟橋の影に寄ってくる。',
  'アオリイカ':'夜の明かりに集まる小魚を追ってやってくる。',
  'スズキ':'雨の混じる浅瀬で、流れてくる餌を待つ。',
  'メバル':'冷たい海では岩棚に寄り添って過ごす。',
  'イソガニ':'魚市場から釣り桟橋へ向かう浜。平たい石の下から出て二枚貝をつまむ。砂浜に少し退いて潮を待つと、近づいた時とは違う姿を見せる。',
  'サクラガイ':'薄桃色の繊細な二枚貝。','タカラガイ':'波に磨かれた背はつややか。','ホタテガイ':'殻のひだが扇のように広がる。'
};
function loadNotes(storage){
  try{
    const raw=JSON.parse(storage.getItem(storageKey)||'{}');
    return Object.fromEntries(Object.entries(raw).filter(([id,n])=>Object.hasOwn(species,id)&&Number.isSafeInteger(n)&&n>0));
  }catch{return {};}
}
export function makeFieldNotes(storage){
  let notes=loadNotes(storage);
  function record(id){
    if(!Object.hasOwn(species,id))return;
    notes={...notes,...loadNotes(storage)};notes[id]=Math.min(9999,(notes[id]||0)+1);
    try{storage.setItem(storageKey,JSON.stringify(notes));}catch{/* Private browsing keeps this visit in memory. */}
  }
  return {record,entries:()=>Object.entries(notes).map(([name,count])=>({name,count,detail:species[name]}))};
}
export function shoreCatch(env){
  if(env.weather==='rain')return 'スズキ';
  if(env.time==='night')return 'アオリイカ';
  if(env.season==='winter')return 'メバル';
  return 'アジ';
}

export function fishmongerStory(entries, env, watch){
  const bird=entries.some(entry=>entry.name==='シロチドリ');
  const cave=entries.some(entry=>entry.name==='海食洞の貝層');
  if(bird && cave)return '「貝の層、波よりずっと上にあったろう。昔の浜があそこに残って、今日の浜にはあの小鳥が足あとをつけてるんだ」';
  if(bird)return '「白い首輪の子を見たんだね。あの浜を岬まで歩いてごらん。洞の北壁に、岩になった扇貝が並んでるよ」';
  if(cave)return '「あの貝、じいちゃんも子どもの頃に見たんだって。帰りの浜では足もとを見てみな。三つ指の跡は見つけたかい？」';
  if(watch==='landing')return '「おっ、船が戻った！　タイは氷を少しくぼませて並べるんだ。裏の荷受け口では、料理人が籠を持って待ってるよ」';
  if(env.weather==='rain')return '「氷は奥へ寄せてあるよ。雨の浅瀬はスズキの通り道さ。晴れたら小鳥の足あとも見てごらん」';
  if(env.season==='autumn'&&env.time==='evening')return '「夕方は背びれが光るんだ。沖へ目をやってごらん。魚をしまう前に、よくあの色を眺めるよ」';
  if(env.time==='night' || env.weather==='snow')return '「小鳥は今ごろ休んでるよ。砂に残った三つ指の跡を覚えておいて、明るい日にそっと見においで」';
  return '「今朝は小さな足あとが二列あったよ。市場から岬へ、砂浜を歩いてごらん。波が引いたら、少し立ち止まってね」';
}

// At the back hatch the quay cook has a different tide-line memory from the
// fishmonger at the front. Hearing her hint never awards an observation.
export function quayCookStory(entries, roughWater, duty){
  if(duty==='水揚げに籠を差し出す')return '「おかえり！　いま上がった魚は籠で受けて、氷へ。小ぶりのは、あらも残さず浜汁にするのよ」';
  if(duty==='沖から帰ってくる漁船を見守る')return '「あの小さな旗、見えてきた？　船が帰るころには、ここの籠を空けて待ってるの」';
  if(duty==='朝のだし用に魚を選ぶ')return '「朝は、だしをひと口味見してから岩場を見にいくの。カニも朝ごはんに来るのよ」';
  if(duty==='軒の明かりで手を休める')return '「手を温めているの。こんな夜は、食堂の窓で浜汁をどうぞ。明るくなったら磯の平たい石ものぞいてみてね」';
  if(entries.some(entry=>entry.name==='イソガニ'))return '「はさみを口へ運ぶところ、見えた？　あの石は昔から食卓なの。私も籠を洗うとき、そっと脇を通るのよ」';
  if(roughWater)return '「今日は籠をここで洗うわ。波が穏やかになったら、釣り桟橋の手前で平たい石を見てごらん」';
  return '「釣り桟橋の手前の磯に、二枚貝のついた平たい石があるの。砂の上で少し待つと、石の下から小さなはさみが出てくるよ」';
}
