<style>
#listening {position:fixed;z-index:2147483600;top:max(6px,env(safe-area-inset-top));right:6px;max-width:calc(100vw - 12px);max-height:90dvh;overflow:auto;padding:.55rem .8rem;border-radius:.8rem;background:#fffaf0;color:#283d35;font:15px system-ui;box-shadow:0 2px 12px #0003}
#listening summary {cursor:pointer;font-weight:650} #mix-fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem;margin:.6rem 0}
#listening label {display:grid;gap:.15rem} #listening select {font:inherit}
body[data-listen-only="true"]:before {content:'';position:fixed;inset:0;background:#e9eee8;z-index:2147483599}
</style>
<details id="listening" open><summary>ホームの試聴室</summary><div id="mix-fields"></div>
<label>環境音の音量 <input id="listen-level" type="range" min="0" max="100" value="32"></label>
<button id="listen-start" type="button">試聴する</button>
</details>
<script>
(() => {
 const fields=document.querySelector('#mix-fields');
 function menu(label,choices) {
   const field=document.createElement('label'),select=document.createElement('select');
   field.textContent=label;
   for(const [value,title] of Object.entries(choices))select.add(new Option(title,value));
   field.append(select);fields.append(field);return select;
 }
 const region=menu('地域',{forest:'もり',countryside:'いなか',river_lake:'かわ',mountain:'やま',home:'おうち',city:'とかい',jungle:'ジャングル',snow:'ゆきぐに',desert:'さばく',sea:'うみ',deepsea:'しんかい',memory_lake:'きおくのみずうみ',star_stop:'ほしぞら'});
 const season=menu('季節',{spring:'春',summer:'夏',autumn:'秋',winter:'冬'});
 const time=menu('時間',{morning:'朝',day:'昼',evening:'夕',night:'夜'});
 const weather=menu('天気',{sunny:'晴れ',cloudy:'曇り',rain:'雨',snow:'雪'});
 const wind=menu('風',{auto:'自然に変化',light:'弱風',strong:'強風'});
 const mix=menu('音の組み合わせ',{ambient:'環境音のみ',both:'BGMと環境音',bgm:'BGMのみ'});
 const view=menu('表示',{home:'ホームで聞く',audio:'音だけ'});
 const level=document.querySelector('#listen-level');
 function update(){
   window.NaotocchiDaypartsQA={region:region.value,season:season.value,time:time.value,weather:weather.value};
   window.NaotocchiClimate=wind.value==='auto'?{}:{wind:wind.value==='light'?.22:1.45};
   window.previewAudio={soundBgm:mix.value!=='ambient',soundAmbience:mix.value!=='bgm',ambienceVolume:Number(level.value)/100,timeMode:time.value};
   document.body.dataset.listenOnly=view.value==='audio';
   window.dispatchEvent(new Event('dayparts-qa-change'));
   window.updatePreviewAudio?.();
 }
 fields.onchange=update;level.oninput=update;
 document.querySelector('#listen-start').onclick=()=>{update();document.querySelector('#listen-start').textContent='試聴中';};
 update();
})();
</script>
