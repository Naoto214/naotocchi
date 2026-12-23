import {tileDefinition} from './tiles-v4.mjs';
import {ITEMS} from './data.mjs';
import {numeric,PARTNERS} from './rules-v4.mjs';

const signed=value=>value>0?'＋'+value:value<0?'−'+Math.abs(value):'±0';

function numericEffect(type,definition,player,round){
 // numeric writes only scalar fields and the history log. A private log keeps
 // inspection independent from the live landing, including shield consumption.
 const {delta,protectedBy}=numeric({...player,history:[]},type,round);
 const growth=definition.effect.sodachi!==0;
 const stat=growth?'sodachi':'money',name=growth?'そだち':'お金';
 let reason='';
 if(protectedBy==='charm')reason='おまもりが1回分の減少を防ぎます。';
 else if(protectedBy){
  const partner=PARTNERS.find(npc=>npc.id===protectedBy);
  reason=player.married?`結婚相手の${partner.label}が守ります。`:`恋人の${partner.label}が1回分の減少を防ぎます。`;
 }else if(delta[stat]!==definition.effect[stat]){
  reason=definition.effect[stat]>0?'そだちの上限は100です。':name+'の下限は0です。';
 }
 const description=`${name}${signed(delta[stat])}（${player[stat]} → ${player[stat]+delta[stat]}）。${reason}`;
 return {description,delta,protectedBy};
}

export function inspectTile(tile,state){
 const player=state.players[state.active],type=tile.type,definition=tileDefinition(type);
 const result={type,place:tile.label,label:definition.label,description:definition.description,delta:null,protectedBy:null};
 if(definition.effect.sodachi||definition.effect.money)return {...result,...numericEffect(type,definition,player,state.round)};
 switch(type){
  case 'partner-farewell':{
   const loss=player.partner?Math.min(player.sodachi,player.married?10:5):0;
   result.description=player.partner?`${player.married?'結婚相手':'恋人'}と別れ、そだち${signed(-loss)}（${player.sodachi} → ${player.sodachi-loss}）。`:'恋人がいないため、ひと休みします。';
   result.delta={sodachi:loss===0?0:-loss,money:0};break;
  }
  case 'friend-farewell':
   result.description=player.friends.length?'仲間のうち1人が旅立ちます。'+(player.rerolls?'振り直しが1回減ります。':'残りの振り直しは0回です。'):'仲間がいないため、ひと休みします。';break;
  case 'friend':
   result.description=player.friends.length===3?'仲間が3人いるので、みんなでひと休みします。':'候補3人から仲間を1人選びます。初めて加わる仲間なら振り直しが1回増えます。';break;
  case 'partner':
   result.description=player.married?'結婚相手とひと休みします。':player.partner?'今の恋人と結婚します。':'候補3人から恋人を1人選びます。';break;
  case 'time':
   result.description=player.stage===1?'今の姿から1〜2段階進化します。':player.stage===8?'今の姿から1〜2段階若返ります。':'同じ育成系列で1〜2段階、進化または若返ります。';
   break;
  case 'item':
   if(player.items.length>=3){
    const money=definition.effect.overflowMoney;
    result.description=`もちものがいっぱいなので、お金＋${money}（${player.money} → ${player.money+money}）。`;
    result.delta={sodachi:0,money};
   }else result.description='アイテムをランダムに1個受け取ります。';
   break;
  case 'shop':
   if(player.items.length>=3)result.description='もちものがいっぱいなので買い物はできません。';
   else if(Object.values(ITEMS).every(item=>item.price>player.money))result.description='今のお金で買えるアイテムはありません。';
   else result.description='アイテムを1個まで購入できます。買わずに進むこともできます。';
   break;
  case 'event':result.description='この場所で起きる出来事の選択肢によって、そだちやお金が変わります。';break;
  case 'quick':result.description='全員でクイックに挑戦します。もらえるお金は順位で決まります。';break;
  case 'game':result.description='全員でゲームに挑戦します。増えるそだちは順位で決まります。';break;
 }
 return result;
}
