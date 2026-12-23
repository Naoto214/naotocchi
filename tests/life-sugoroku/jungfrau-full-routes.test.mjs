import assert from 'node:assert/strict';
import test from 'node:test';
import {board} from '../../prototypes/life-sugoroku/jungfrau/board.mjs';
import {pilotBoard,pilotRoute} from '../../prototypes/life-sugoroku/jungfrau/pilot-routes.mjs';
import {fullBoard,fullWidth,fullHeight,fullRoute,fullJourney,fullRoads,pilotOrigin} from '../../prototypes/life-sugoroku/jungfrau/full-routes.mjs';

const point=p=>({x:p.x,y:p.y});
const translate=p=>({x:p.x+pilotOrigin.x,y:p.y+pilotOrigin.y});
test('all original effects and branch destinations remain reachable in the full vector board',()=>{
  const visited=new Set();
  function visit(id){
    if(visited.has(id))return;
    visited.add(id);
    fullBoard[id].next.forEach(visit);
  }
  visit(0);assert.equal(visited.size,48);
  for(const n of fullBoard){
    const original=board[n.id];
    for(const key of ['label','region','worldRegion','lon','lat','type','next'])assert.deepEqual(n[key],original[key]);
    for(const to of n.next){
      const path=fullRoute(n.id,to);
      assert.deepEqual(path[0],point(n));
      assert.deepEqual(path.at(-1),point(fullBoard[to]));
      for(const p of path)assert.ok(p.x>=0 && p.y>=0 && p.x<=fullWidth && p.y<=fullHeight);
    }
  }
});
test('every approved valley curve and stop retains its original shape at the production translation',()=>{
  for(const n of pilotBoard){
    assert.deepEqual(point(fullBoard[n.id]),translate(n));
    for(const to of n.next)assert.deepEqual(fullRoute(n.id,to),pilotRoute(n.id,to).map(translate));
  }
});
test('mixed trips retrace their physical railways and switch vehicles at the stations',()=>{
  for(const [from,to,station,expected] of [[6,7,4,['rail','rail','walk']],[30,31,29,['rail','walk']],[46,47,4,['rail','rail','walk']]]){
    const trip=fullJourney(from,to);
    assert.deepEqual(trip.map(p=>p.mode),expected);
    trip.slice(1).forEach((leg,i)=>assert.deepEqual(leg.points[0],trip[i].points.at(-1)));
    assert.deepEqual(trip.at(-1).points[0],point(fullBoard[station]));
    assert.deepEqual(fullRoute(from,to),trip.flatMap((leg,i)=>i?leg.points.slice(1):leg.points));
  }
  assert.deepEqual(fullJourney(30,31)[0].points,[...fullRoute(29,30)].reverse());
});
test('shared ways are painted once and bridges span the five surveyed outer route crossings',()=>{
  const svg=fullRoads();
  const ways=[...svg.matchAll(/data-full-way="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ways).size,ways.length);
  assert.deepEqual([...svg.matchAll(/data-bridge="([^"]+)"/g)].map(match=>match[1]).sort(),['4-5','32-33','46-8','4-47','47-0'].sort());
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
});

test('a return ride changes from train to walking at the same frame as the junction',async()=>{
  const {animateJourney}=await import('../../prototypes/life-sugoroku/journey-art.mjs');
  const trip=fullJourney(30,31),frames=fullRoute(30,31).length-1;
  const vehicles=[],steps=[];
  const pawn={
    insertAdjacentHTML(_,svg){this.lastElementChild={style:{},animate:(keys,timing)=>vehicles.push({svg,timing})};},
    querySelector(){return {animate:(keys,timing)=>steps.push(timing)};},
  };
  // Ten milliseconds per interval makes it possible to locate the exact transfer frame.
  animateJourney(pawn,trip,15,25,frames*10);
  const junction=(trip[0].points.length-1)*10;
  assert.equal(vehicles.length,1);
  assert.equal(vehicles[0].timing.delay,0);
  assert.ok(Math.abs(vehicles[0].timing.duration-junction)<1e-8);
  assert.equal(steps.length,1);
  assert.ok(Math.abs(steps[0].delay-junction)<1e-8);
});
