import assert from 'node:assert/strict';
import test from 'node:test';
import {board,route,transport} from '../../prototypes/life-sugoroku/jungfrau/board.mjs';
import {pilotBoard,pilotRoute,pilotRoads} from '../../prototypes/life-sugoroku/jungfrau/pilot-routes.mjs';

const stops=new Map(pilotBoard.map(stop=>[stop.id,stop]));
const edges=pilotBoard.flatMap(n=>n.next.map(to=>[n.id,to]));
const point=({x,y})=>({x,y});

test('the valley slice retains regional IDs, stops, effects and the real station fork',()=>{
  assert.deepEqual([...stops.keys()],Array.from({length:12},(_,i)=>10+i));
  for(const n of pilotBoard){
    const original=board[n.id];
    for(const field of ['id','label','type','lon','lat','region','worldRegion'])assert.equal(n[field],original[field]);
    assert.notStrictEqual(n,original);
    assert.notStrictEqual(n.anchor,original.anchor);
    assert.deepEqual(n.next,original.next.filter(id=>stops.has(id)));
  }
  assert.deepEqual(stops.get(10).next,[11,18]);
  assert.deepEqual(stops.get(21).next,[]);
  assert.deepEqual(board[21].next,[22,27]);
  assert.equal(board.length,48);
  assert.notDeepEqual(point(board[10]),point(stops.get(10)));
  assert.deepEqual(point(route(10,11)[0]),point(board[10]));
  assert.throws(()=>pilotRoute(21,22),RangeError);
  assert.throws(()=>pilotRoute(10,12),RangeError);
});

test('the complete fork and shortcut share the same endpoints used for drawing and movement',()=>{
  assert.equal(edges.length,12);
  const reached=new Set();
  function visit(id){
    if(reached.has(id))return;
    reached.add(id);
    stops.get(id).next.forEach(visit);
  }
  visit(10);
  assert.equal(reached.size,12);
  for(const [from,to] of edges){
    const points=pilotRoute(from,to);
    assert.deepEqual(points[0],point(stops.get(from)));
    assert.deepEqual(points.at(-1),point(stops.get(to)));
    for(const [i,p] of points.entries()){
      assert.ok(p.x>0 && p.y>0 && p.x<900 && p.y<760);
      if(i)assert.ok(Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)<8);
      for(const n of pilotBoard.filter(n=>n.id!==from && n.id!==to)){
        assert.ok(Math.hypot(n.x-p.x,n.y-p.y)>26,`edge ${from}–${to} runs through stop ${n.id}`);
      }
    }
  }
});

test('each road layer follows its movement polyline and uses the regional transport mode',()=>{
  const svg=pilotRoads();
  assert.equal((svg.match(/data-route=/g)||[]).length,edges.length);
  assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
  for(const [from,to] of edges){
    const mode=transport(from,to).mode;
    const group=svg.split(`<g data-route="${from}-${to}" data-mode="${mode}">`)[1];
    assert.ok(group,`missing ${mode} edge ${from}–${to}`);
    const layer=group.split('</g><g data-route=')[0];
    if(mode==='cable'){
      // Twin wires run above the moving cabin; their contacts align with the stops.
      const a=stops.get(from),b=stops.get(to);
      for(const h of [12,18])assert.ok(layer.includes(`M${a.x} ${a.y-h}Q`) && layer.includes(` ${b.x} ${b.y-h}"`));
    }else{
      const d='M'+pilotRoute(from,to).map(p=>Number(p.x.toFixed(2))+' '+Number(p.y.toFixed(2))).join('L');
      assert.ok(layer.includes('d="'+d+'"'));
      if(mode==='rail')assert.match(layer,/stroke-dasharray="1 7"/);
    }
  }
});

test('only the waterfall to Wengen platform walk crosses the river and traverses the bridge deck',()=>{
  const bank=514;
  const crossings=edges.filter(([a,b])=>pilotRoute(a,b).some((p,i,ps)=>i && (p.x-bank)*(ps[i-1].x-bank)<=0));
  assert.deepEqual(crossings,[[18,19]]);
  const onDeck=pilotRoute(18,19).filter(p=>p.x>=480 && p.x<=554);
  assert.ok(onDeck.length>8 && onDeck.every(p=>Math.abs(p.y-326)<.01));
  assert.match(pilotRoads(),/aria-label="谷川の木橋"/);
});

test('the assembled pilot retains every official tile icon and resolves its scenery locally',async()=>{
  const {pilotScene}=await import('../../prototypes/life-sugoroku/jungfrau/pilot.mjs');
  const {tileDefinition}=await import('../../prototypes/life-sugoroku/tiles-v4.mjs');
  const scene=pilotScene();
  const ids=[...scene.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,ref] of scene.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(ref),ref);
  assert.doesNotMatch(scene,/<image\b|NaN|undefined|Infinity/);
  assert.deepEqual([...scene.matchAll(/data-tile-icon="([^"]+)"/g)].map(match=>match[1]),
    pilotBoard.map(stop=>tileDefinition(stop.type).icon));
});
