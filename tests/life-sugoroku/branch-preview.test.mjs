import assert from 'node:assert/strict';
import test from 'node:test';
import {branchPreview,forecastBranch} from '../../prototypes/life-sugoroku/branch-preview.mjs';
import {stages,stageFor} from '../../prototypes/life-sugoroku/stage-registry.mjs';

test('every displayed step agrees with reachable route prefixes for every supported die total',()=>{
  for(const {board} of stages)for(const fork of board.filter(n=>n.next.length>1))for(const to of fork.next){
    for(let remaining=1;remaining<=12;remaining++){
      const steps=forecastBranch(board,to,remaining);
      let paths=[[to]];
      assert.equal(steps.length,Math.max(4,remaining));
      for(const ids of steps){
        assert.deepEqual(ids,[...new Set(paths.map(path=>path.at(-1)))]);
        paths=paths.flatMap(path=>board[path.at(-1)].next.map(id=>[...path,id]));
      }
    }
  }
});
test('a nested fork exposes alternative landings; a one-step roll lands on the first space',()=>{
  const stage=stageFor('jungfrau');
  assert.deepEqual(forecastBranch(stage.board,22,2).slice(0,2),[[22],[23,25]]);
  const markup=branchPreview(stage,21,{dice:[2],remaining:2});
  assert.match(markup,/もう一度道をえらびます/);
  assert.match(markup,/止まる候補/);
  assert.match(markup,/data-inspect-node="23"/);
  assert.match(markup,/data-inspect-node="25"/);
  assert.match(markup,/data-path="22"/);
  const short=branchPreview(stage,21,{dice:[1],remaining:1});
  assert.doesNotMatch(short,/止まる候補|もう一度道をえらびます/);
  assert.equal((short.match(/branch-landing"/g)||[]).length,2);
  assert.equal((short.match(/branch-future"/g)||[]).length,6);
  assert.equal((short.match(/data-step="4"/g)||[]).length,2);
  assert.match(short,/1マス目、止まるマス、メンリッヒェン山上駅/);
  assert.match(short,/2マス目、この先、王冠の展望台/);
  assert.match(short,/aria-controls="branch-inspect-22"/);
  assert.match(short,/aria-label="この道に進む（/);
  assert.equal((short.match(/data-inspect-panel/g)||[]).length,2);
  assert.match(short,/この道に進む/);
});

test('convergence after a fork produces one definite landing and keeps the preview past a short roll',()=>{
  const board=[[1],[2,3],[4],[4],[5],[0]].map((next,id)=>({id,next}));
  assert.deepEqual(forecastBranch(board,1,3),[[1],[2,3],[4],[5]]);
  const stage=stageFor('jungfrau');
  for(const remaining of [1,2,3]){
    const markup=branchPreview(stage,4,{dice:[remaining],remaining});
    assert.equal((markup.match(/branch-landing"/g)||[]).length,2);
    assert.equal((markup.match(/branch-future"/g)||[]).length,(4-remaining)*2);
    assert.equal((markup.match(/data-step="4"/g)||[]).length,2);
    assert.match(markup,new RegExp(remaining+'マス目、止まるマス、'));
    assert.match(markup,new RegExp((remaining+1)+'マス目、この先、'));
    assert.match(markup,/branch-short-steps/);
  }
});
