// The private trial stores a small set of postcards separately from the pet
// save. Encoding is one-shot; no framebuffer copy runs during ordinary play.
const key='meguru-expedition:camera-roll:v1';
const labels={spring:'春',summer:'夏',autumn:'秋',winter:'冬',morning:'朝',day:'昼',evening:'夕方',night:'夜',sunny:'晴れ',cloudy:'曇り',rain:'雨',snow:'雪'};
const memory=[];
function saved(){
  try{
    const data=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(data)?data.filter(p=>typeof p?.picture==='string'&&p.picture.startsWith('data:image/jpeg;base64,')&&typeof p.label==='string').slice(-6):[];
  }catch{return [];}
}
function recent(){
  const byId=new Map();
  for(const item of [...saved(),...memory])byId.set(item.id,item);
  return [...byId.values()].sort((a,b)=>a.id-b.id).slice(-6);
}
export function openCameraRoll(host,shutter,where,onClose,revisit){
  const sheet=document.createElement('section');
  sheet.setAttribute('aria-label','浜の写真帳');
  sheet.style.cssText='position:absolute;inset:auto 3% 3%;max-height:87%;overflow:auto;padding:12px;line-height:1.45;touch-action:pan-y;background:#fff7e8;color:#2b423f;border:1px solid #9b987f;border-radius:12px;z-index:12;box-shadow:0 4px 16px #24383444';
  const heading=document.createElement('strong'),tip=document.createElement('p'),photos=document.createElement('div');
  heading.textContent='浜の写真帳';tip.textContent='最近の6枚をこのブラウザに残せます。';
  tip.setAttribute('role','status');tip.style.margin='.35em 0';
  const controls=document.createElement('div');controls.style.cssText='display:flex;gap:8px;align-items:center;margin-bottom:6px';
  const take=document.createElement('button'),close=document.createElement('button');take.type=close.type='button';take.textContent='この景色を撮る';close.textContent='閉じる';
  controls.append(take,close);sheet.append(heading,tip,controls,photos);host.appendChild(sheet);take.focus();
  let shownChart,chartTimer;
  function closeRoll(){
    clearInterval(chartTimer);sheet.remove();onClose();
  }
  close.onclick=closeRoll;
  function refresh(explainChart=false){
    shownChart=revisit?.chart();
    let offChart=false;
    photos.replaceChildren();
    for(const item of recent().reverse()){
      const figure=document.createElement('figure');figure.style.cssText='display:grid;grid-template-columns:88px 1fr;align-items:center;gap:8px;margin:6px 0;padding-top:6px;border-top:1px solid #c9c3af';
      const img=document.createElement('img');img.src=item.picture;img.alt=item.label;img.width=88;img.style.borderRadius='4px';
      const caption=document.createElement('figcaption');caption.append(document.createTextNode(item.label+' '));
      const download=document.createElement('a');download.href=item.picture;download.download='めぐる-'+item.id+'.jpg';download.textContent='写真を保存';caption.appendChild(download);
      const hasLocation=item.chart && [item.x,item.z,item.yaw].every(Number.isFinite);
      if(hasLocation && item.chart!==shownChart)offChart=true;
      if(hasLocation && item.chart===shownChart){
        const find=document.createElement('button');
        find.type='button';find.textContent='撮影地点の方角';
        find.onclick=()=>{
          if(item.chart!==revisit.chart()){
            refresh(true);return;
          }
          closeRoll();revisit.guide(item);
        };
        caption.append(' ',find);
      }
      figure.append(img,caption);photos.appendChild(figure);
    }
    if(explainChart){
      if(revisit && !shownChart)tip.textContent='航海中です。撮影地点の案内は、撮った地域で下船すると使えます。';
      else if(offChart)tip.textContent='ほかの地域で撮った写真は、その地域に戻ると撮影地点を案内できます。';
      else tip.textContent='最近の6枚をこのブラウザに残せます。';
    }
  }
  take.onclick=async()=>{
    take.disabled=true;tip.textContent='撮影中…';
    try{
      const frame=await shutter();if(!frame){tip.textContent='散歩の画面に戻ってから、もう一度撮ってください。';return;}
      const place=frame.place || where();
      const label=[place,frame.env.season,frame.env.time,frame.env.weather].map(k=>labels[k]||k).filter(Boolean).join('・');
      const item={id:Date.now(),label,picture:frame.picture,x:Math.round(frame.x),z:Math.round(frame.z)};
      if(frame.chart && Number.isFinite(frame.yaw))Object.assign(item,{chart:frame.chart,yaw:frame.yaw,place});
      if(item.chart && Number.isFinite(frame.pitch))item.pitch=frame.pitch;
      const items=[...recent(),item].slice(-6);memory.splice(0,memory.length,...items);
      let retained=true;try{localStorage.setItem(key,JSON.stringify(items));}catch{retained=false;}
      tip.textContent=retained?'写真を残しました。':'この散歩の間だけ表示できます。「写真を保存」で書き出せます。';refresh();
    }catch{tip.textContent='写真を取り込めませんでした。もう一度撮影してください。';}
    finally{take.disabled=false;}
  };
  refresh(true);
  // The album can stay open as the ship sails. Query only the current chart
  // until it changes, so the pictures and focus stay put on the same shore.
  if(revisit)chartTimer=setInterval(()=>{
    if(!sheet.isConnected){clearInterval(chartTimer);return;}
    if(shownChart!==revisit.chart())refresh(true);
  },350);
}
