import test from 'node:test';import assert from 'node:assert/strict';
let E={},D={};try{E=await import('../../prototypes/life-sugoroku/engine.mjs');D=await import('../../prototypes/life-sugoroku/data.mjs');}catch{}
const conf=(n=1,rounds=15)=>({seed:123,rounds,players:Array.from({length:4},(_,i)=>({character:{id:'dog',label:'いぬ'},human:i<n,difficulty:i%2?'easy':'normal'}))});
test('48 explicit nodes all reachable, equal fork length, no dead end',()=>{assert.equal(D.BOARD?.length,48);let seen=new Set,stack=[0];while(stack.length){let n=stack.pop();if(seen.has(n))continue;seen.add(n);assert.ok(D.BOARD[n].next.length);stack.push(...D.BOARD[n].next);}assert.equal(seen.size,48);for(let s=0;s<48;s+=12){assert.deepEqual(D.BOARD[s+1].next,[s+2,s+6]);assert.deepEqual(D.BOARD[s+5].next,[s+10]);assert.deepEqual(D.BOARD[s+9].next,[s+10]);}});
test('all seats modes finish and deterministic snapshot commands match',()=>{assert.equal(typeof E.createGame,'function');for(let n=0;n<=4;n++)for(let rounds of [10,15,20]){let s=E.createGame(conf(n,rounds)),steps=0;while(s.phase!=='done'&&steps++<6000){const cmd=E.cpuAction(s);let restored=E.restore(E.serialize(s));s=E.dispatch(s,cmd);assert.deepEqual(s,E.dispatch(restored,cmd));for(const p of s.players){assert.ok(p.sodachi>=0&&p.sodachi<=100);assert.ok(p.money>=0);assert.ok(p.stage>=1&&p.stage<=8);assert.ok(p.items.length<=3);}}assert.equal(s.phase,'done');assert.ok(s.players.every(p=>p.turns===rounds));}});
test('duplicate revisions cannot award twice',()=>{assert.equal(typeof E.createGame,'function');let s=E.createGame(conf());const c=E.cpuAction(s),next=E.dispatch(s,c);assert.throws(()=>E.dispatch(next,c));});
test('legacy saves drop only inventory clocks and keep applied effects',()=>{
 const s=E.createGame(conf()),p=s.players[0];
 p.items=['slow','clock','slow'];p.stage=3;p.suppressUntil=2;p.youth=2;
 p.uses.clock=1;p.purchases.clock=2;
 const next=E.restore(E.serialize(s));assert.deepEqual(next.players[0],{...p,items:['slow','slow']});
 assert.throws(()=>E.dispatch(next,{type:'buy',id:'clock',revision:0}));
});
test('rank ties use money then share rank without stage',()=>{assert.equal(typeof E.rank,'function');const s={players:[{id:0,sodachi:80,money:40,stage:1},{id:1,sodachi:80,money:40,stage:8},{id:2,sodachi:80,money:39},{id:3,sodachi:70,money:500}]};assert.deepEqual(E.rank(s).map(p=>p.rank),[1,1,3,4]);});
test('corrupt snapshots rejected',()=>{assert.equal(typeof E.restore,'function');assert.throws(()=>E.restore('{}'));assert.throws(()=>E.restore('{'));});
