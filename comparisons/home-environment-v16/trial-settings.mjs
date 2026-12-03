import {editionURL} from './trial-viewport.mjs';
export const versions = {
  main: ['baseline-game', '本番比較枠'],
  claude: ['claude-game', 'Claude の環境演出'],
  v13: ['candidate', '承認済み v13'],
  v14: ['polished', '保存版 v14'],
  v15: ['polished15', '保存版 v15'],
  v16: ['polished16', '自然演出 v16']
};
export const options = {
  region: [['home','おうち'],['forest','もり'],['river_lake','かわ'],['city','とかい'],['countryside','いなか'],['mountain','やま'],['snow','ゆきぐに'],['sea','うみ'],['jungle','ジャングル'],['desert','さばく'],['deepsea','しんかい'],['star_stop','ほしぞら'],['memory_lake','きおくのみずうみ']],
  season: [['spring','春'],['summer','夏'],['autumn','秋'],['winter','冬']],
  time: [['morning','朝'],['day','昼'],['evening','夕'],['night','夜']],
  weather: [['sunny','晴れ'],['cloudy','曇り'],['rain','雨'],['snow','雪'],['auto','自動']],
  wind: [['','自動'],['0.22','弱'],['1','中'],['1.45','強']],
  sky: [['','自然な空'],['clear','雲のない快晴']],
  density: [['','自然な量'],['0.55','少'],['1','中'],['1.45','多']],
  wildlife: [['auto','自然に出現'],['off','表示を休止']],
  count: [['1','1体'],['4','4体'],['28','28体']],
  zoom: [['1','1倍'],['2','2倍'],['5','5倍'],['10','10倍']]
};
export const defaults={region:'forest', season:'spring', time:'day', weather:'sunny',wind:'',sky:'',density:'',wildlife:'auto',count:'4',zoom:'1'};
export function settings(params){
  return Object.fromEntries(Object.entries(options).map(([key,list])=>[
    key,list.some(([value])=>value===params.get(key)) ? params.get(key) : defaults[key]
  ]));
}
export function trialURL(base, version, state) {
  const url=new URL(versions[version][0]+'/index.html',base);
  for(const [key,value] of Object.entries(state)) if(value) url.searchParams.set(key,value);
  const indices=['region','season','weather','time'].map(key=>options[key].findIndex(([value])=>value===state[key]));
  url.hash='g'+(version==='main'?'A':'E')+'-'+[state.count,...indices,6].join('-');
  return editionURL(base,version,url.searchParams,url.hash,true);
}
