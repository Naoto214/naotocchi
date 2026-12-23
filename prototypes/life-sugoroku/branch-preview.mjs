import {branchChoices,tileDefinition} from './tiles-v4.mjs';
import {tileIllustration} from './tile-art-v4.mjs';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// A die step always consumes one directed edge, including trips with transfers.
// Deduplicate per step so converging routes share a single landing candidate.
export function forecastBranch(board,to,remaining){
  let ids=[to];
  const steps=[];
  for(let step=1;step<=Math.max(4,remaining);step++){
    steps.push(ids);
    ids=[...new Set(ids.flatMap(id=>board[id].next))];
  }
  return steps;
}

function stepRow(board,ids,step,remaining,panelId){
  const landing=step===remaining;
  const heading=landing?(ids.length===1?'止まるマス':'止まる候補'):(step>remaining?'この先':'通過');
  const buttons=ids.map(id=>{
    const n=board[id],label=tileDefinition(n.type).label;
    return `<button type="button" class="branch-stop" aria-pressed="false" data-inspect-node="${id}" aria-pressed="false" aria-controls="${panelId}" aria-label="${esc(`${step}マス目、${heading}、${n.label}、${label}の詳細`)}">
      ${tileIllustration(n.type)}<span><strong>${esc(n.label)}</strong><small>${esc(label)}</small></span></button>`;
  }).join('');
  return `<div class="branch-step${landing?' branch-landing':step>remaining?' branch-future':''}" data-step="${step}">
    <span class="branch-step-number">${step}マス目<span>${heading}</span></span><div class="branch-candidates">${buttons}</div></div>`;
}

export function branchPreview(stage,from,pending){
  const {board}=stage,remaining=pending.remaining;
  const cards=branchChoices(from,board).map(({to,label})=>{
    const name=stage.forkNames?.[from]?.[to];
    const panelId='branch-inspect-'+to;
    const steps=forecastBranch(board,to,remaining);
    const rows=steps.map((ids,i)=>stepRow(board,ids,i+1,remaining,panelId));
    const split=steps.findIndex(ids=>ids.length>1);
    const note=split<0||split>=remaining?'':`<p class="branch-forecast-note">${split}マス進んだ先で、もう一度道をえらびます。</p>`;
    const compact=steps.length===4 && steps.every(ids=>ids.length===1);
    const preview=rows.length<=4?`<div class="${compact?'branch-short-steps':'branch-steps'}">${rows.join('')}</div>`:
      rows[0]+`<details class="branch-middle"><summary>途中の${rows.length-2}マスを見る</summary>${rows.slice(1,-1).join('')}</details>`+rows.at(-1);
    return `<article class="branch-route" data-branch-to="${to}" data-inspect-scope aria-labelledby="branch-name-${to}">
      <h4 id="branch-name-${to}">${esc(name||label)}</h4>${name?`<p class="branch-direction">${esc(label)}</p>`:''}
      ${note}${preview}<div id="${panelId}" data-inspect-panel aria-live="polite"></div>
      <button type="button" class="branch-confirm" data-path="${to}" aria-label="${esc('この道に進む（'+(name||label)+'）')}">この道に進む</button></article>`;
  }).join('');
  return `<section class="speech branch-preview"><h3>どっちの道へ？</h3>
    <p>サイコロ ${pending.dice.join('＋')} · あと<strong>${remaining}マス</strong></p>
    <p class="branch-help">マスをタップすると、効果を確認できます。</p>${cards}</section>`;
}
