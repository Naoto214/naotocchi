// Run with Node. Official-game scores are fixtures to isolate route decisions.
import {createGame,dispatch,cpuAction,serialize,restore,rank} from '../../../prototypes/life-sugoroku/engine-v4.mjs';
import {stageFor} from '../../../prototypes/life-sugoroku/stage-registry.mjs';
const stageId=process.argv.includes('--jungfrau')?'jungfrau':'swiss';
const {board}=stageFor(stageId);
if(stageId==='swiss'&&process.argv.includes('--original')){
 for(const [a,b] of [[3,20],[37,47]])[board[a].type,board[b].type]=[board[b].type,board[a].type];
}
const results=[];
for(const seats of [2,3,4])for(const rounds of [10,15,20]){
 const totals=['観光','直行'].map(policy=>({policy,players:0,wins:0,growth:0,money:0,stops:{},destinations:Array(48).fill(0),married:0,outcomes:{}}));
 for(let seed=1;seed<=48;seed++){
  let s=createGame({stageId,seed,rounds,players:['dog','cat','frog','penguin'].slice(0,seats).map(id=>({character:{id,label:id},human:false,difficulty:'normal'}))});
  const policy=id=>(id+seed)%2;
  while(s.phase!=='done'){
   if(seed===1)s=restore(serialize(s));
   const p=s.players[s.active],bucket=totals[policy(p.id)];
   let action=cpuAction(s);
   if(s.phase==='branch')action.to=board[p.pos].next[policy(p.id)];
   if(s.phase==='official'){
    const m=s.pending;
    action={type:'official-checkpoint',revision:s.revision,requestId:m.requestId,seat:m.seat,snapshot:{gameId:m.gameId,seed:m.seed,difficulty:'normal',cpu:true,frame:1,inputs:[],done:true,score:(m.seed%101+37*m.seat)%101,summary:'固定テスト成績'}};
   }
   if(['branch','moving'].includes(s.phase)&&s.pending.remaining===1){
    const n=board[action.to??board[p.pos].next[0]];bucket.stops[n.type]=(bucket.stops[n.type]||0)+1;bucket.destinations[n.id]++;
   }
   s=dispatch(s,action);
  }
  for(const p of rank(s)){
   const t=totals[policy(p.id)];t.players++;t.wins+=Number(p.rank===1);t.growth+=p.sodachi;t.money+=p.money;t.married+=Number(p.married);
   for(const h of p.history)t.outcomes[h.type]=(t.outcomes[h.type]||0)+1;
  }
 }
 results.push({seats,rounds,seeds:48,totals});
}
console.log(JSON.stringify(results,null,2));
