import {imageFor} from './adapter.mjs';
import {ITEMS} from './data.mjs';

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
