import {imageFor} from './adapter.mjs';
import {ITEMS,SCHEDULE,naturalGrowthDue} from './data.mjs';

function form(player){
 const {character,stage}=player;
 return {stage,name:character.stages?.[stage-1] || character.label,image:imageFor(character,stage)};
}

export function evolutionPresentation(previous,current,command){
 const player=previous.players[previous.active],next=current.players[player.id];
 const transformed=player.character.id!==next.character.id;
 if(command.type==='skip-cpu'||(!transformed&&player.stage===next.stage))return null;
 const entry=next.history.slice(player.history.length).find(row=>['evolve','rewind','transform'].includes(row.type));
 const rewind=next.stage<player.stage;
 let reason;
 if(transformed)reason='へんしんマスで新しい姿を選びました。';
 else if(entry?.source==='time')reason='ときマスに止まり、時間の扉をくぐりました。';
 else if(command.type==='item')reason=ITEMS[command.id].name+'を使いました。';
 else if(command.type==='continue')reason='第'+previous.round+'ターンを終え、自然に成長しました。';
 else reason=entry?.text || '旅の途中で姿が変わりました。';
 return {seat:player.id+1,before:form(player),after:form(next),title:transformed?'へんしん':rewind?'若返り':'進化',reason,rewind,human:player.human};
}

export function naturalGrowthProgress(player,rounds){
 if(player.stage>=8)return {status:'maximum'};
 const target=SCHEDULE[rounds].find(round=>round>player.turns && naturalGrowthDue(player,round,rounds));
 if(!target)return {status:'finished'};
 const last=player.history.findLastIndex(row=>row.type==='evolve'||row.type==='rewind');
 const change=player.history[last];
 // Older saves identify natural growth by its position after the turn's day entry.
 const atTurnEnd=change && (change.source==='natural' || (player.history[last-1]?.type==='day' && player.history[last-1].round===change.round));
 const start=change?Math.min(player.turns,change.round-(atTurnEnd?0:1)):0;
 return {status:'growing',target,elapsed:player.turns-start,total:target-start,remaining:target-player.turns};
}

export function naturalGrowthGauge(player,rounds){
 const progress=naturalGrowthProgress(player,rounds);
 if(progress.status==='maximum')return '<p class="natural-growth">自然進化 · 最高段階に到達</p>';
 if(progress.status==='finished')return '<p class="natural-growth">この旅の自然進化の予定は終了</p>';
 const {target,elapsed,total,remaining}=progress;
 let delay=player.suppressUntil>player.turns?`若返りのため第${Math.min(player.suppressUntil,rounds)}ラウンドまで自然進化はお休み。`:'';
 if(!delay && player.evolvedRound>player.turns && SCHEDULE[rounds].includes(player.evolvedRound))delay='この番はすでに進化しました。';
 return `<div class="natural-growth"><strong>自然進化まで あと${remaining}ターン</strong><progress aria-label="次の自然進化までの経過ターン" value="${elapsed}" max="${total}"></progress><small>${delay}${elapsed}／${total}ターン経過 · 第${target}ラウンドの自分の番が終わると進化</small></div>`;
}
