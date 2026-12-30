// Water, silhouette, bite and line cues share this species table in both the water and the notebook.
// The run pattern varies the length of each burst. Rarity also guides the encounter and reel timing.
export const tackle = {
  aji:      {rarity:'common', runs:[1,0,1],   pull:1.00, pace:.72, burst:3.2, track:'sweep', run:'横へ弧を描いて走った', tip:'横に泳ぐ影。ひと走りしたら、ひと巻きずつ。'},
  suzuki:   {rarity:'rare', runs:[2,0,1],   pull:1.28, pace:.57, burst:4.7, track:'leap',  run:'水面へ跳ねて、沖へ走った', tip:'水面にはねたら糸を送ろう。二度走る大物もいるよ。'},
  mebaru:   {rarity:'common', runs:[0,1,0,1], pull:.92,  pace:.32, burst:3.4, track:'rise',  run:'浮きを下から押し上げた', tip:'岩陰から上を向くよ。浮きが戻ったところで巻こう。'},
  ika:      {rarity:'uncommon', runs:[2,0,0,1], pull:.98,  pace:.49, burst:3.6, track:'jet',   run:'後ろへ、もうひと噴き', tip:'すうっと後ろに引く間は糸を送る。止まったら近づけよう。'},
  kisu:     {rarity:'common', runs:[1,0,0],   pull:.77,  pace:.68, burst:2.4, track:'dart',  run:'砂の上をさっと走った', tip:'砂をかすめる小さな影。短く走ったあとが巻きどき。'},
  hirame:   {rarity:'uncommon', runs:[0,2,0,0], pull:1.16, pace:.25, burst:4.0, track:'dive',  run:'砂底へぐっともぐった', tip:'平たい影の少し先に。底につっこむ間は張りすぎに気をつけて。'},
  kurodai:  {rarity:'uncommon', runs:[1,2,0],   pull:1.19, pace:.43, burst:4.5, track:'dive',  run:'尾を振り、岩のほうへもぐった', tip:'尾を振って引き返すよ。引きが続くときはもう一度送ろう。'},
  saba:     {rarity:'uncommon', runs:[2,1,0],   pull:1.14, pace:1.23,burst:4.8, track:'sweep', run:'水面を大きく横切った', tip:'速い群れの少し先をねらおう。横走りは最後まで見送って。'},
  kasago:   {rarity:'uncommon', runs:[1,0,0,1], pull:1.03, pace:.22, burst:2.8, track:'dive',  run:'岩陰をめざしてもぐった', tip:'岩ぎわで待つ影。潜りきって動きが止まったら巻こう。'},
  iwashi:   {rarity:'common', runs:[0,1,0],   pull:.72,  pace:1.08,burst:2.3, track:'dart',  run:'きらっと光って向きを変えた', tip:'群れの端にそっと。細かく走ってからすぐに落ち着くよ。'},
  tachiuo:  {rarity:'rare', runs:[1,0,2],   pull:1.17, pace:.46, burst:4.3, track:'rise',  run:'銀の帯が水面へ伸びた', tip:'港の夕暮れ、細い銀の影を探そう。浮きが上がる間は糸を送るよ。'},
  kawahagi: {rarity:'rare', runs:[0,1,1,0], pull:.84,  pace:.35, burst:2.9, track:'peck',  run:'こつこつと糸をつついた', tip:'小さく何度もついばむよ。浮きが深く沈むのを待ってね。'}
};
export const habitatLabels={sand:'砂の浅瀬',reef:'岬の磯',pier:'釣り桟橋',port:'外港の水路',outer:'沖向きの浜'};
// Every habitat retains four possible occupants. Common forage fish take more passages,
// while an evening cutlassfish is a single visiting hunter, and not a quarter of every school.
const schools={
  sand:['kisu','kisu','hirame','aji'],reef:['kasago','kawahagi','mebaru','kurodai'],
  pier:['aji','iwashi','saba','kurodai'],port:['saba','suzuki','aji','kurodai'],outer:['saba','suzuki','hirame','kurodai']
};
const tideSlots=[0,1,2,3,0,2,0,1,0,2,1,0];
function visitorAt(habitat,env,slot){
  const warm=env.season==='summer'||env.season==='autumn'||env.season==='fall';
  if(slot===3 && warm && (habitat==='port'||habitat==='outer') && (env.time==='evening'||env.time==='night'))return 'tachiuo';
  if(slot===1 && env.season==='winter')return 'mebaru';
  if(slot===1 && env.weather==='rain')return 'suzuki';
  if(env.time==='night' && (slot===0||slot===2))return slot===0?'ika':'mebaru';
  if(habitat==='reef' && slot===1 && !warm)return 'kurodai';
  return schools[habitat][slot];
}
export function shoalSpecies(habitat,env,seed){
  const pass=Math.abs(seed)%tideSlots.length;
  const id=visitorAt(habitat,env,tideSlots[pass]);
  // A rare visitor gets its own passage in suitable water. Repeated shoals in
  // the same tide belong to the regular school the visitor was following.
  return pass>=4 && tackle[id].rarity==='rare'?visitorAt(habitat,env,0):id;
}
const difficultyNotes={common:'はじめての一尾におすすめ。ゆっくり引いてみよう。',uncommon:'何度か魚が走るよ。休んだら引こう。',rare:'めずらしい魚。何度も走るから、糸のはりを見てね。'};
const seasonNames={spring:'春',summer:'夏',autumn:'秋',fall:'秋',winter:'冬'};
const timeNames={morning:'朝',day:'昼',evening:'夕方',night:'夜'};
const skyNames={sunny:'晴れ',cloudy:'くもり',rain:'雨',snow:'雪',clear:'晴れ'};
function catchDate(value){
  if(!value)return '';
  const date=new Date(value);
  return Number.isFinite(+date)?date.toLocaleString('ja-JP',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
}
export function presentWaters(id,env){
  if(!env?.time)return [];
  return Object.keys(schools).filter(h=>schools[h].some((_,i)=>shoalSpecies(h,env,i)===id)).map(h=>habitatLabels[h]);
}
// Side views unless the flatfish is observed from above. The drawings use the
// species' markings and fin structure, including both eyes on the flounder.
const plates={
  iwashi:['青く光る小さな群れ','銀色のわき腹に並ぶ暗い点。小さな口で動物プランクトンを食べる。','#456e88','#d7e5e0',8],
  tachiuo:['ゆれる銀の帯','帯のように長く、背びれが頭の後ろから細い尾先まで続く。','#738aa4','#e0e6e7',6],
  aji:['流れに乗る銀の群れ','尾の手前の硬いうろこと、えらの後ろの黒い点。','#4c7774','#efe1ad',11],
  suzuki:['水路を巡る細長い影','大きく開く口。背びれは間をあけて二つに分かれる。','#56796d','#e3e3cb',10],
  mebaru:['岩陰で上を向く影','大きな丸い目で、頭の上を通る小魚を待つ。','#946b55','#dfc38d',16],
  ika:['夜のひかりを泳ぐ影','外とうに沿った大きなひれ。二本の長い触腕でえさをとらえる。','#ba8a71','#ead9bc',12],
  kisu:['砂をすべる細い影','とがった鼻先と小さい口。砂の中の小さな生き物を探す。','#b29b78','#f4e6c9',7],
  hirame:['砂にまぎれる平たい影','上から見ると左右に広く、二つの目が顔の同じ側にある。','#817c54','#c9bf88',16],
  kurodai:['岩と砂を往復する影','高い背と、銀灰色のわき腹に見える細い帯。','#52656b','#d0d1bd',16],
  saba:['沖を横切る速い群れ','青緑の背に波形のしま。細い尾の付け根に小さなひれが並ぶ。','#3d8388','#e0e5cd',11],
  kasago:['岩のすき間で待つ影','頭のこぶ、背のとげ、岩に溶け込む赤褐色のまだら。','#ae6141','#e4b989',14],
  kawahagi:['磯をついばむひし形の影','ひし形の体に小さな口。頭の上に一本の長いとげがある。','#8e8868','#d8c99b',16]
};
const make=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
export function fishSketch(id,shadow=false){
  const [,,top,base,depth]=plates[id],canvas=make('canvas');canvas.width=240;canvas.height=116;
  canvas.setAttribute('aria-hidden','true');canvas.style.cssText='display:block;width:58px;height:auto;max-width:100%';
  const c=canvas.getContext('2d');if(!c)return canvas;
  c.scale(2,2);c.lineJoin='round';c.lineCap='round';
  const ink=shadow?'#637d7b':'#455958',paint=shadow?'#79918e':top;
  function shape(points,color,stroke=true){
    c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();
    c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=ink;c.lineWidth=.68;c.stroke();}
  }
  function line(points,color,width=.8){c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  function ellipse(x,y,a,b,color,angle=0){c.beginPath();c.ellipse(x,y,a,b,angle,0,2*Math.PI);c.fillStyle=color;c.fill();}
  function eye(x,y,size){if(shadow)return;ellipse(x,y,size,size,'#e8d492');ellipse(x+.3,y,size*.60,size*.67,'#253e41');ellipse(x+.6,y-.6,.5,.5,'#f9eed5');}
  if(id==='ika'){
    shape([[9,26],[23,15],[49,13],[69,19],[79,23],[79,36],[58,42],[34,43],[14,36]],paint);
    shape([[11,28],[30,17],[61,18],[73,24],[80,25],[82,34],[72,37],[42,40],[19,34]],shadow?paint:base);
    for(let i=0;i<8;i++){const y=23+i*1.8;line([[77,y],[87,y-1],[96,y+(i-3)*1.65],[101+(i%2)*8,y+(i-4)*1.4]],paint,1.6);}
    if(!shadow)for(let i=0;i<10;i++)ellipse(24+i*4,26+3*Math.sin(i),1,.6,top);
    eye(75,26,2.7);return canvas;
  }
  if(id==='tachiuo'){
    shape([[4,31],[23,28],[46,29],[69,24],[83,21],[96,25],[108,25],[103,29],[93,30],[83,33],[67,33],[42,34],[24,32]],shadow?paint:base);
    shape([[7,30],[25,26],[44,26],[64,22],[80,16],[86,17],[90,23],[80,24],[61,28],[41,30]],paint);
    eye(90,25,2.2);return canvas;
  }
  const diamond=id==='kawahagi',flat=id==='hirame',spiny=id==='mebaru'||id==='kasago'||id==='kurodai';
  const tail=id==='kisu'||id==='suzuki'?7:11;
  shape([[33,27],[19,25],[6,29-tail],[11,29],[6,29+tail],[20,33],[34,32]],paint);
  const belly=shadow?paint:c.createLinearGradient(0,29-depth,0,30+depth);
  if(!shadow){belly.addColorStop(0,top);belly.addColorStop(.49,flat?top:base);belly.addColorStop(1,base);}
  if(spiny){
    const fin=[[35,27],[42,20-depth*.45]];
    for(let i=0;i<7;i++){const x=44+i*4.8;fin.push([x,24-depth-3*Math.sin(i*.46)],[x+2,27-depth]);}fin.push([82,24],[42,28]);shape(fin,paint);
  }else if(diamond)shape([[67,21],[71,4],[74,22]],paint);
  else if(!flat){shape([[37,26],[43,14],[56,22],[61,25]],paint);shape([[60,24],[66,13],[77,22]],paint);}
  const outline=diamond?[[25,29],[42,24],[56,11],[70,9],[81,20],[92,25],[103,29],[92,33],[73,46],[56,47],[41,36]]:
    flat?[[25,29],[35,21],[57,13],[75,13],[92,21],[99,28],[91,36],[69,46],[45,43],[31,35]]:
    [[24,29],[31,26],[44,29-depth*.74],[65,29-depth],[82,29-depth*.78],[94,25],[id==='suzuki'?106:102,29],[96,33],[91,35],[78,29+depth*.78],[60,30+depth],[41,29+depth*.61],[29,32]];
  shape(outline,belly);
  if(!shadow){
    if(id==='iwashi')for(let i=0;i<7;i++)ellipse(39+i*6,28+Math.sin(i),1.35,1.25,'#3e5567');
    if(id==='saba')for(let i=0;i<8;i++){const x=41+i*5;line([[x,24],[x+2,21],[x+4,24],[x+5,22]],'#365d62',1.3);}
    if(id==='kasago'||flat)for(let i=0;i<22;i++){const x=36+(i*17)%48,y=23+(i*13)%14;ellipse(x,y,1.4+(i%3)*.5,.9+(i%2),i%3?'#645e43':'#dfc694',i%3);}
    if(id==='kurodai'||diamond||id==='mebaru')for(let i=0;i<5;i++){const x=43+i*8;line([[x,22],[x+2,28],[x-1,35]],id==='kurodai'?'#84928f':'#94856c',diamond?2.2:1.4);}
    if(id==='aji'){line([[27,30],[42,30],[56,32],[72,30]],'#c5a967',1.8);ellipse(81,26,1.8,1.5,'#3f5554');}
    if(flat){eye(85,23,2.1);eye(89,26,1.9);}
    else{eye(88,id==='kisu'?27:24.6,id==='mebaru'?4:2.5);line([[80,25],[78,30],[79,34]],ink);}
    if(!flat)shape([[72,29],[58,36],[65,29]],base);
    line([[95,31],[101,29]],ink);
  }
  return canvas;
}
export function renderFishBook(main,bag,fish,habitats,env,back){
  const controls=make('div'),list=make('div'),progress=make('p');
  controls.className='fish-book-filters';list.className='fish-book-list';
  progress.textContent='釣った魚 '+Object.keys(fish).filter(id=>bag.dex[id]).length+' / '+Object.keys(fish).length+' 種。';
  const info=make('p','魚影を選ぶと、探す場所や見分け方がわかるよ。');info.className='beach-note';
  const tabs=['すべて','釣った魚','まだの魚'];let mode=tabs[0];
  const buttons=tabs.map(label=>{const b=make('button',label);b.type='button';b.onclick=()=>{mode=label;show();};controls.append(b);return b;});
  function show(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(tabs[i]===mode)));list.replaceChildren();
    for(const [id,sp] of Object.entries(fish)){
      const e=bag.dex[id];if(mode===tabs[1]&&!e||mode===tabs[2]&&e)continue;
      const entry=make('details'),summary=make('summary'),caption=make('span'),label=make('strong',e?sp.name:plates[id][0]);
      caption.append(label,make('small',e?e.count+'回'+(e.best?' · 最大 '+e.best+'cm':''):'まだ釣っていない魚'));
      summary.append(fishSketch(id,!e),caption);entry.append(summary);
      const body=make('div');body.className='fish-book-page';
      if(e){const large=fishSketch(id);large.style.width='min(90%, 220px)';body.append(large,make('p',plates[id][1]));
        const first=catchDate(e.first),last=catchDate(e.last),bestDate=catchDate(e.bestDate);
        body.append(make('p',first?'初めて釣った日時　'+first+'　'+[e.place,seasonNames[e.season],timeNames[e.time],skyNames[e.weather]].filter(Boolean).join('・'):'以前の浜の手帳から引き継いだ記録。最初の日付は未記録。'));
        if(e.count>1 && last)body.append(make('p','いちばん最近　'+last));
        if(e.best && bestDate)body.append(make('p','自己最高　'+e.best+'cm　'+bestDate));
        if(habitats[e.habitat])body.append(make('p','魚がいたところ　'+habitats[e.habitat]));
      }
      body.append(make('p',sp.note),make('p','釣りのめやす　'+difficultyNotes[tackle[id].rarity]),make('p','竿の使い方　'+tackle[id].tip));
      if(env?.time){
        const now=presentWaters(id,env);
        body.append(make('p',(timeNames[env.time]||'今')+'の手掛かり　'+(now.length?now.join('、')+'をのぞいてみよう。':'今は見つけにくいよ。時間や天気が変わったら、また水辺へ。')));
      }
      entry.append(body);list.append(entry);
    }
    if(!list.childElementCount)list.append(make('p',mode===tabs[1]?'最初の一尾は、釣具店で竿を借りて桟橋から。':'この浜の魚を全種類記録したよ。'));
  }
  main.append(progress,info,controls,list);show();back();
}
