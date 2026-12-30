import test from 'node:test';
import assert from 'node:assert/strict';
import {makePantry,pantryKey,fish,tideInterval,catchSpecies} from '../../../art/coast/beach-pantry.mjs';
import {shoalSpecies,presentWaters} from '../../../art/coast/fish-journal.mjs';

function fixture(){
  const rows=new Map([['pet.save','existing pet data']]);
  const storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v)};
  let time=1750000000000,serial=0;
  const open=()=>makePantry(storage,undefined,()=>time);
  const pantry=open();
  const doIt=async(op,token=String(++serial))=>{
    const reply=await pantry.commit(op,token);
    assert.equal(reply.ok,true,reply.message);
  };
  return {storage,rows,pantry,doIt,open,advance:()=>{time+=tideInterval;}};
}

test('every shoreline exchange, preparation and meal uses only the private inventory',async()=>{
  const {pantry,doIt,rows,open}=fixture();
  assert.equal(pantry.current.tickets,2);
  await doIt({kind:'buy',species:'aji'});
  assert.equal(pantry.current.tickets,1);assert.equal(pantry.current.items['bought|aji'],1);
  assert.deepEqual(pantry.current.dex,{});
  await doIt({kind:'gather',spot:'strand-first',id:'bottle'});
  await doIt({kind:'deliver',id:'bottle'});assert.equal(pantry.current.tickets,2);
  await doIt({kind:'gather',spot:'strand-near-pier',id:'sakura'});
  await doIt({kind:'deliver',id:'sakura'});assert.equal(pantry.current.discovered.sakura,1);
  await doIt({kind:'rod',borrow:true});
  for(const cm of [17,23,18])await doIt({kind:'catch',species:'aji',cm,season:'summer',time:'evening'});
  assert.equal(pantry.current.dex.aji.count,3);assert.equal(pantry.current.dex.aji.best,23);
  await doIt({kind:'deliver',id:'caught|aji'});assert.equal(pantry.current.tickets,4);
  await doIt({kind:'cook',id:'bought|aji',recipe:'fillet'});
  await doIt({kind:'cook',id:'caught|aji',recipe:'grill'});
  await doIt({kind:'eat',id:'fillet|aji'});await doIt({kind:'eat',id:'grill|aji'});
  await doIt({kind:'order',species:'aji',eatHere:true});
  await doIt({kind:'order',species:'aji',eatHere:false});assert.equal(pantry.current.tickets,0);
  assert.deepEqual(pantry.current.items,{'caught|aji':1,'grill|aji':1});
  await doIt({kind:'rod',borrow:false});
  assert.deepEqual(open().current,pantry.current);
  assert.equal(pantry.current.dex.aji.count,3);
  assert.deepEqual([...rows.keys()],['pet.save',pantryKey]);
  assert.equal(rows.get('pet.save'),'existing pet data');
});

test('zero tickets can recover, pickups stay gone until the next tide, double receipts and stale purchases cannot spend',async()=>{
  const {pantry,doIt,advance,open}=fixture();
  await doIt({kind:'buy',species:'mebaru'},'purchase-once');
  const zero=JSON.stringify(pantry.current);
  for(const [op,token] of [[{kind:'buy',species:'mebaru'},'purchase-once'],[{kind:'buy',species:'aji'},'too-poor'],
    [{kind:'cook',id:'caught|aji',recipe:'grill'},'no-raw'],[{kind:'deliver',id:'bought|mebaru'},'no-arbitrage']]){
    assert.equal((await pantry.commit(op,token)).ok,false);assert.equal(JSON.stringify(pantry.current),zero);
  }
  await doIt({kind:'rps',hand:1,opponent:0});assert.equal(pantry.current.tickets,0);
  await doIt({kind:'rps',hand:1,opponent:1});assert.equal(pantry.current.tickets,0);
  await doIt({kind:'rps',hand:0,opponent:1},'round-one');assert.equal(pantry.current.tickets,1);
  const other=open();
  assert.equal((await other.commit({kind:'rps',hand:0,opponent:1},'round-one')).ok,false);
  const pickup={kind:'gather',spot:'strand-near-pier',id:'sakura'};
  const attempts=await Promise.all([pantry.commit(pickup,'world-one'),other.commit(pickup,'world-two')]);
  assert.equal(attempts.filter(r=>r.ok).length,1);assert.equal(open().current.items.sakura,1);
  advance();await doIt(pickup);assert.equal(open().current.items.sakura,2);
});

test('bad or future save and quota errors cannot erase balances, undo inventory or award fish',async()=>{
  const {storage,open,pantry,doIt,rows}=fixture();
  await doIt({kind:'rod',borrow:true});
  const previous=rows.get(pantryKey);
  storage.setItem=()=>{throw Object.assign(Error('quota'),{name:'QuotaExceededError'});};
  assert.equal((await pantry.commit({kind:'buy',species:'aji'},'bad-write')).ok,false);
  assert.equal(rows.get(pantryKey),previous);assert.equal(pantry.current.tickets,2);
  rows.set(pantryKey,'{"v":2}');const unknown=open();
  assert.ok(unknown.fault);assert.equal((await unknown.commit({kind:'rod',borrow:true},'future')).ok,false);
  assert.equal(rows.get(pantryKey),'{"v":2}');
});

test('water conditions influence both fish encounters and their measured size range',()=>{
  const env={season:'summer',time:'day',weather:'sunny'};
  assert.equal(catchSpecies(env,'pier'),'aji');assert.equal(catchSpecies(env,'reef'),'mebaru');
  assert.equal(catchSpecies({...env,time:'evening'},'outer'),'suzuki');
  assert.equal(catchSpecies({...env,time:'night'},'pier'),'ika');
  assert.equal(catchSpecies({...env,weather:'rain'},'pier'),'suzuki');
  assert.equal(catchSpecies({...env,season:'winter'},'pier'),'mebaru');
  assert.ok(fish.suzuki.cm[1]>fish.aji.cm[1]);
});

test('v40 observations keep historical catch counts without inventing dates, sizes or stock',async()=>{
  const {pantry,doIt}=fixture();
  await doIt({kind:'import-notes',counts:{aji:4,ika:1,unknown:20}});
  await doIt({kind:'import-notes',counts:{aji:5}});
  assert.equal(pantry.current.dex.aji.count,4);assert.equal(pantry.current.dex.aji.first,null);
  assert.equal(pantry.current.dex.ika.best,0);assert.equal(pantry.current.dex.unknown,undefined);
  assert.deepEqual(pantry.current.items,{});
  await doIt({kind:'rod',borrow:true});
  await doIt({kind:'catch',species:'aji',cm:26,season:'summer',time:'evening'});
  assert.equal(pantry.current.dex.aji.count,5);assert.equal(pantry.current.dex.aji.best,26);
});

test('old balances open unchanged, sorted litter pays once, and restaurant receipts match each real dish',async()=>{
  const {pantry,doIt,rows,open}=fixture();
  await doIt({kind:'order',species:'aji',eatHere:true});
  const historical=JSON.parse(rows.get(pantryKey));delete historical.purse;
  rows.set(pantryKey,JSON.stringify(historical));assert.equal(open().current.tickets,0);
  for(const [i,id] of ['can','spool','bottle','can'].entries())await doIt({kind:'gather',id,spot:'strand-test-'+i});
  const exchange={kind:'cleanup',quantities:[1,1,2]};
  await doIt(exchange,'four-items');
  for(const key of ['four-items','stale-count'])assert.equal((await pantry.commit(exchange,key)).ok,false);
  assert.deepEqual(pantry.current.items,{});assert.equal(pantry.current.tickets,4);
  await doIt({kind:'order',recipe:'broth',species:'mebaru',eatHere:false});
  assert.equal(pantry.current.items['broth|mebaru'],1);assert.equal(pantry.current.tickets,1);
  const firstReplay=open().current;
  assert.deepEqual(firstReplay.purse,[{label:'浜そうじ',delta:4},{label:'浜の食堂',delta:-3}]);
  assert.equal((await pantry.commit({kind:'order',species:'aji',recipe:'broth'},'invalid-course')).ok,false);
  await doIt({kind:'eat',id:'broth|mebaru'});
  assert.deepEqual(open().current.items,{});assert.deepEqual(open().current.dex,{});
  assert.deepEqual(open().current.discovered,{can:2,spool:1,bottle:1});
  assert.equal(rows.get('pet.save'),'existing pet data');
});

test('a v49 loan opens packed, can be equipped away from water, and returns with the loan',async()=>{
  const {rows,pantry,open,doIt}=fixture();
  await doIt({kind:'rod',borrow:true});
  const old=JSON.parse(rows.get(pantryKey));delete old.rodEquipped;rows.set(pantryKey,JSON.stringify(old));
  assert.equal(open().current.rodEquipped,false);
  assert.equal(JSON.parse(rows.get(pantryKey)).rodEquipped,undefined,'opening old data is read-only');
  await doIt({kind:'equip-rod',equipped:true});
  assert.equal(open().current.rodEquipped,true);assert.equal(pantry.current.tickets,2);
  await doIt({kind:'equip-rod',equipped:false});assert.ok(open().current.rod);
  await doIt({kind:'equip-rod',equipped:true});await doIt({kind:'rod',borrow:false});
  assert.equal(open().current.rodEquipped,false);
  assert.equal((await pantry.commit({kind:'equip-rod',equipped:true},'without-loan')).ok,false);
});

test('the same saved catch supplies the celebration, inventory and dated book, including after a reload',async()=>{
  const {pantry,open,doIt,advance}=fixture();await doIt({kind:'rod',borrow:true});
  const fish=(cm)=>({kind:'catch',species:'aji',cm,habitat:'port',place:'外港の桟橋',season:'summer',time:'evening',weather:'rain'});
  const first=await pantry.commit(fish(17),'first-cast');
  assert.deepEqual([first.ok,first.firstCatch,first.newBest,first.previousBest,first.count],[true,true,true,0,1]);
  assert.equal(pantry.current.dex.aji.first,first.date);
  await Promise.all([pantry.commit(fish(17),'first-cast'),open().commit(fish(17),'first-cast')]);
  advance();const second=await open().commit(fish(23),'second-cast');advance();
  const tied=await pantry.commit(fish(23),'third-cast');
  assert.deepEqual([second.firstCatch,second.newBest,second.previousBest,second.count],[false,true,17,2]);
  assert.deepEqual([tied.firstCatch,tied.newBest,tied.best,tied.count],[false,false,23,3]);
  const journal=open().current.dex.aji;
  assert.deepEqual([journal.first,journal.bestDate,journal.last],[first.date,second.date,tied.date]);
  assert.equal(open().current.items['caught|aji'],3);
});

test('shore release, restaurant service, resale and cooking consume the right stock once and retain discoveries',async()=>{
  const {pantry,open,doIt,rows}=fixture();await doIt({kind:'rod',borrow:true});
  await doIt({kind:'buy',species:'aji'});
  for(let index=0;index<5;index++)await doIt({kind:'catch',species:'aji',cm:20+index});
  const journal=structuredClone(pantry.current.dex);
  const release={kind:'release',species:'aji'},takeaway={kind:'bring-catch',species:'aji',recipe:'broth',eatHere:false};
  await doIt(release,'one-release');await doIt(takeaway,'one-plate');
  assert.equal((await open().commit(release,'one-release')).ok,false);
  assert.equal((await open().commit(takeaway,'one-plate')).ok,false);
  await doIt({...takeaway,recipe:'rice',eatHere:true});
  assert.equal(pantry.current.items['rice|aji'],undefined);assert.equal(pantry.current.tickets,1);
  await doIt({kind:'eat',id:'broth|aji'});
  await doIt({kind:'cook',id:'caught|aji',recipe:'fillet'});await doIt({kind:'eat',id:'fillet|aji'});
  await doIt({kind:'deliver',id:'caught|aji'});assert.equal(pantry.current.tickets,2);
  for(const op of [takeaway,release])assert.equal((await open().commit(op,op.kind+'-empty')).ok,false);
  assert.deepEqual(open().current.items,{'bought|aji':1});assert.deepEqual(open().current.dex,journal);
  assert.equal(rows.get('pet.save'),'existing pet data');
});

test('the seasonal notebook hints point to a real visitor within one twelve-slot passage',()=>{
  for(const season of ['winter','spring','summer','autumn']){
    const warm=season==='summer'||season==='autumn';
    const day={season,time:'day',weather:'sunny'},dusk={...day,time:'evening'};
    const group=(water,env)=>Array.from({length:12},(_,slot)=>shoalSpecies(water,env,slot));
    assert.equal(group('outer',dusk).filter(id=>id==='tachiuo').length,warm?1:0);
    assert.equal(group('reef',day).includes('kawahagi'),warm);
    assert.equal(presentWaters('tachiuo',dusk).includes('沖向きの浜'),warm);
    assert.equal(presentWaters('kawahagi',day).includes('岬の磯'),warm);
  }
});

test('v51 fishing records and an outstanding loan survive switching between the three tools',async()=>{
  const {pantry,doIt,open,rows}=fixture();
  await doIt({kind:'rod',borrow:true});
  await doIt({kind:'equip-rod',equipped:true});
  await doIt({kind:'catch',species:'aji',cm:21});
  const old=JSON.parse(rows.get(pantryKey));
  delete old.fieldTool;delete old.fieldBook;
  rows.set(pantryKey,JSON.stringify(old));
  const loaded=open();
  assert.deepEqual(loaded.current.fieldBook,{});
  assert.equal(loaded.current.fieldTool,null);
  assert.equal(loaded.current.rodEquipped,true);
  assert.equal(rows.get(pantryKey),JSON.stringify(old));
  for(const tool of ['net','shovel']){
    await doIt({kind:'equip-field',tool});
    const state=open().current;
    assert.deepEqual([state.fieldTool,state.rodEquipped,state.rod],[tool,false,true]);
  }
  await doIt({kind:'equip-rod',equipped:true});
  assert.equal(open().current.fieldTool,null);
  await doIt({kind:'equip-field',tool:'net'});await doIt({kind:'equip-field',tool:null});
  assert.deepEqual([pantry.current.fieldTool,pantry.current.rodEquipped],[null,false]);
  assert.deepEqual(pantry.current.dex,old.dex);assert.deepEqual(pantry.current.items,old.items);
  assert.equal(pantry.current.tickets,old.tickets);
});

test('each coastal insect and fossil has one durable acquisition per find and its own notebook entry',async()=>{
  const {open,pantry,doIt,rows,advance}=fixture();
  const groups={net:['aburazemi','tonosama','ageha'],shovel:['hadrosaur-tooth','theropod-track','ceratopsian-frill']};
  for(const [tool,ids] of Object.entries(groups)){
    for(const id of ids){
      const op={kind:'collect-field',id,spot:'field:'+id+':0',place:'最初の浜'};
      assert.equal((await pantry.commit(op,'wrong-'+id)).ok,false);
      await doIt({kind:'equip-field',tool});
      assert.equal((await pantry.commit({...op,spot:'field:other:0'},'mismatch-'+id)).ok,false);
      const receipts=await Promise.all([open().commit(op,'one-'+id),open().commit(op,'two-'+id)]);
      const first=receipts.filter(r=>r.ok);
      assert.equal(first.length,1);assert.equal(first[0].firstFind,true);
      assert.equal((await open().commit(op,'one-'+id)).ok,false);
      const saved=open().current.fieldBook[id];assert.equal(saved.place,op.place);assert.equal(saved.count,1);
      advance();
      const newFind=await pantry.commit({...op,place:'別の浜'},'later-'+id);
      assert.deepEqual([newFind.ok,newFind.firstFind,newFind.count],[true,false,2]);
      const book=open().current.fieldBook[id];
      assert.equal(book.first,saved.first);assert.equal(book.place,saved.place);assert.ok(book.last>book.first);
      assert.equal(open().current.items[id],2);await doIt({kind:'equip-field',tool:null});
    }
  }
  const ledger=open().current;
  assert.equal(Object.keys(ledger.fieldBook).length,6);
  assert.deepEqual([ledger.tickets,ledger.dex,ledger.discovered],[2,{},{}]);
  assert.deepEqual([...rows.keys()],['pet.save',pantryKey]);assert.equal(rows.get('pet.save'),'existing pet data');
});
