// Observation history only. The ordinary pet save and trial wallet are separate.
const storageKey='meguru-coast-expedition:observations:v1';
const species={
  'シロチドリ':'市場と岬の間にある砂浜。波の引き跡を小走りし、近づくと白い翼帯を見せて隣の浜へ移る。',
  '海食洞の貝層':'岬の洞内。波に削られた岩壁に、扇の形の貝が並んでいた。',
  'アジ':'銀色の群れ。明るい時間は桟橋の影に寄ってくる。',
  'アオリイカ':'夜の明かりに集まる小魚を追ってやってくる。',
  'スズキ':'雨の混じる浅瀬で、流れてくる餌を待つ。',
  'メバル':'冷たい海では岩棚に寄り添って過ごす。',
  'イソガニ':'波をかぶる石のきわで、はさみを構えて横歩きする。',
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
