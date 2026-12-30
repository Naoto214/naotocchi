// The field guide and the bag use the same specimen identity as the animal or
// fossil in the world. Only the coastal trial ledger records these discoveries.
export const fieldTools = {
  net: {name:'虫あみ',verb:'虫あみを持つ',hint:'木や草花で虫を見つけたら、近づいてあみを振ろう。'},
  shovel: {name:'スコップ',verb:'スコップを持つ',hint:'浜に出ている骨のかけらと小石の筋を探して、そばで掘ってみよう。'}
};
export const specimens = {
  aburazemi: {kind:'insect',name:'アブラゼミ',icon:'🪲',hint:'林の幹にとまる、茶色の羽を探そう。',note:'木の色に似た茶色の羽を屋根のようにたたむ。幹をしっかり抱いてとまるよ。'},
  tonosama: {kind:'insect',name:'トノサマバッタ',icon:'🦗',hint:'草の間から跳ねる緑の虫を見てみよう。',note:'太い後ろ脚を伸ばして、草から草へ跳ぶよ。止まったところが観察のチャンス。'},
  ageha: {kind:'insect',name:'ナミアゲハ',icon:'🦋',hint:'花辺をゆっくりめぐる、黄色い羽が目印。',note:'淡い黄色と黒のしま模様をしたチョウ。後ろ羽には細いしっぽのような突起があるよ。'},
  'hadrosaur-tooth': {kind:'fossil',name:'ハドロサウルス類の歯',icon:'🦷',hint:'地面に細いすじと、硬いかけらが見えるよ。',note:'植物を食べた恐竜の歯。たくさんの歯を列にして、すりつぶすようにかんでいたよ。'},
  'theropod-track': {kind:'fossil',name:'獣脚類の足あと化石',icon:'🐾',hint:'地層がのぞく砂地で、小さな石が寄った印を探そう。',note:'泥に残った足あとが石になったもの。前を向く三本の指から、恐竜が歩いた向きがわかるよ。'},
  'ceratopsian-frill': {kind:'fossil',name:'角竜類のえり骨',icon:'🦴',hint:'砂に出た小石の筋の下を掘ってみよう。',note:'角竜の頭の後ろに広がった、えり飾りの骨のかけら。厚い縁と薄い面が続いているよ。'}
};

// Profiles for the notebook, drawn in the same small field-sketch format as the fish.
export function specimenPortrait(id,seen=true){
  const canvas=document.createElement('canvas');
  canvas.width=208;canvas.height=124;canvas.style.cssText='width:92px;max-width:100%;height:auto;display:block';
  canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('2d');
  if(!g)return canvas;
  g.scale(2,2);g.lineCap='round';g.lineJoin='round';
  const ink=seen?'#413e36':'#71817a';
  function shape(path,fill,stroke=ink,width=1.3){
    const outline=new Path2D(path);
    if(fill){g.fillStyle=seen?fill:'#a5b3a5';g.fill(outline);}
    if(stroke){g.strokeStyle=seen?stroke:ink;g.lineWidth=width;g.stroke(outline);}
  }
  function detail(path,color=ink,width=1){if(seen)shape(path,null,color,width);}
  if(id==='ageha'){
    for(const side of [1,-1]){
      g.save();g.translate(52,0);g.scale(side,1);
      shape('M0 35 Q4 16 32 7 Q43 3 42 12 Q39 26 19 33 Q29 31 27 41 L20 47 L21 55 L16 49 Q4 50 0 38Z','#e8ca76');
      detail('M2 30 Q14 14 36 10 M5 35 Q23 35 40 13 M8 39 L25 40 M12 42 L18 48','#3d3e39',2.4);
      detail('M12 22 L18 25 M21 16 L27 20 M29 12 L33 14','#4c4939',3);
      detail('M11 44 L14 45','#618d9c',2.5);detail('M17 45 L20 44','#c46b47',2.8);g.restore();
    }
    shape('M51 24 Q47 25 50 31 L51 46 Q53 50 54 35 L54 27Z','#4d493a');
    detail('M52 25 Q47 17 44 18 M53 25 Q58 17 61 17');
  }else if(id==='aburazemi'){
    shape('M25 30 Q22 19 36 17 L48 20 Q64 24 75 35 L64 39 Q47 36 29 33Z','#775038');
    shape('M37 21 Q53 11 81 28 L93 43 Q73 46 45 34 Q37 31 37 21Z','#b68b60');
    detail('M39 23 Q62 21 89 41 M45 23 L59 32 L76 40 M52 22 L69 27 L87 38 M60 31 L71 30','#735039');
    detail('M37 32 L31 44 L19 46 M47 35 L42 45 L53 47 M40 34 L43 40','#493e31',1.7);
    shape('M24 23 Q27 18 31 23 Q31 29 26 28Z','#443324');detail('M26 23 L27 22','#f1d598',1.5);
  }else if(id==='tonosama'){
    shape('M20 29 Q22 15 34 21 L42 25 Q64 24 88 36 L82 39 L39 35 Q24 39 20 29Z','#829752');
    shape('M36 26 Q48 18 83 32 L92 38 Q67 37 43 32Z','#afaa62');
    shape('M44 33 Q54 22 70 29 L59 32 L39 46 L31 48Z','#8d9850');
    detail('M68 30 L85 48 L96 49 M40 34 L31 42 L24 42 M23 23 L9 13 M26 22 L15 10','#574936',1.7);
    detail('M45 27 L83 35 M50 29 L58 26','#596e41');shape('M23 25 Q26 21 29 24 Q30 29 26 29Z','#484a29');
  }else if(id==='hadrosaur-tooth'){
    shape('M19 42 Q25 26 49 13 Q61 8 77 13 L80 20 L58 33 Q43 42 30 51 L22 51Z','#a57e56');
    shape('M29 40 Q48 28 71 16 Q57 28 36 44Z','#e3bc7a');detail('M24 44 Q35 35 41 29 M57 19 L61 15','#73543c');
  }else if(id==='theropod-track'){
    shape('M13 32 L22 16 L55 9 L83 16 L92 38 L76 50 L43 54 L15 46Z','#b89769');
    shape('M43 42 Q45 35 34 26 L31 21 Q36 19 46 27 L48 16 L51 12 Q55 16 54 26 L63 18 L70 15 Q72 19 64 27 L56 36 Q55 45 48 46Z','#775b44','#8a6a4d');
    detail('M17 40 L29 43 L34 48 M78 22 L73 27 M58 49 L75 44','#dbc398',1.4);
  }else{
    shape('M15 41 Q15 33 24 25 L26 19 L33 19 Q39 12 47 13 L53 9 L61 14 L68 14 L70 19 L79 23 L83 30 L92 38 L78 46 L63 44 L51 50 L37 44 L27 46Z','#c0a17a');
    detail('M19 36 Q32 19 52 17 Q71 17 85 34','#8b6e53',3);detail('M34 38 L43 29 L45 23 M45 29 L53 32 M62 39 L59 27 L63 20','#9d8161',1.5);
  }
  return canvas;
}

export function renderSpecimenBook(main,book,kind){
  const list=document.createElement('div');list.className='fish-book-list';
  const entries=Object.entries(specimens).filter(([,sp])=>sp.kind===kind);
  const tally=document.createElement('p');tally.textContent='見つけたのは '+entries.filter(([id])=>book[id]).length+' / '+entries.length+' 種';
  main.append(tally,list);
  for(const [id,sp] of entries){
    const record=book[id],entry=document.createElement('details'),summary=document.createElement('summary');
    const label=document.createElement('strong');
    label.textContent=record?sp.name:(kind==='insect'?'まだ見ぬ虫':'まだ見ぬ化石');
    summary.append(specimenPortrait(id,!!record),label);
    const body=document.createElement('div');body.className='fish-book-page';
    const note=document.createElement('p');note.textContent=record?sp.note:sp.hint;body.append(note);
    if(record){
      const facts=document.createElement('p');
      facts.textContent='発見 '+record.count+'回　はじめて '+new Date(record.first).toLocaleDateString('ja-JP')+'　'+record.place;
      body.append(facts);
    }
    entry.append(summary,body);list.append(entry);
  }
}
