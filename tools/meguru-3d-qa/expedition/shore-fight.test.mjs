import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {fish,trade} from '../../../art/coast/beach-pantry.mjs';
import {startFight,swimmerLength,hookedMotion,baitApproach} from '../../../art/coast/shore-angling.mjs';
import {shoalSpecies,tackle} from '../../../art/coast/fish-journal.mjs';
import {fishBody} from '../../../art/coast/pier-visitor.mjs';

import {advanceContest,biteWindowMs,setReel} from '../../../art/coast/line-contest.mjs';

const distribution = (values) => Object.fromEntries([...new Set(values)].map(value => [value,values.filter(v=>v===value).length]));
function fishRound(id,size) {
  const fight=startFight(size,id),moves=[];
  let outcome='playing';
  for(let i=0;i<1800 && outcome==='playing';i++){
    const action=fight.running?'ease':'wind';
    if(action!==fight.control){moves.push(action);setReel(fight,action);}
    outcome=advanceContest(fight,.04);
  }
  return {outcome,moves,seconds:fight.elapsed};

}

test('all twelve visitors have visible size before casting; records are less common than typical catches',()=>{
  assert.deepEqual(Object.keys(tackle).sort(),Object.keys(fish).sort());
  for(const [id,species] of Object.entries(fish)){
    const [lo,hi]=species.cm,sizes=Array.from({length:2400},(_,i)=>swimmerLength(id,i*1.76,37));
    assert.ok(sizes.every(size=>Number.isInteger(size)&&size>=lo&&size<=hi));
    assert.equal(sizes[65],swimmerLength(id,65*1.76,37));
    const medianBand=sizes.filter(cm=>cm>=lo+.4*(hi-lo) && cm<=lo+.6*(hi-lo)).length;
    const recordBand=sizes.filter(cm=>cm>lo+.9*(hi-lo)).length;
    assert.ok(recordBand>0 && recordBand*4<medianBand,id);
  }
  const env={time:'night',season:'summer',weather:'sunny'};
  const appearance=distribution(Array.from({length:12},(_,i)=>shoalSpecies('outer',env,i)));
  assert.equal(appearance.tachiuo,1);assert.ok(appearance.ika>appearance.tachiuo);
});

test('a patient child can finish every size, with a species-specific visible fight and cost-free first meal',()=>{
  const patterns=new Set(),strokes={};
  for(const [id,species] of Object.entries(fish)){
    for(const cm of [species.cm[0],Math.round((species.cm[0]+species.cm[1])/2),species.cm[1]]){
      const {moves,outcome,seconds}=fishRound(id,cm);
      assert.equal(outcome,'landed',id);assert.ok(moves.length>=3 && moves.length<=37,id);
      assert.ok(moves.includes('wind')&&moves.includes('ease'),id);
      if(cm===species.cm[1]){patterns.add(seconds.toFixed(1));strokes[id]=seconds;}
    }
    const bag={items:{},tickets:0,rod:false,dex:{}};
    trade(bag,{kind:'rod',borrow:true},1000);
    trade(bag,{kind:'catch',species:id,cm:species.cm[1],place:'浜の浅瀬'},2000);
    trade(bag,{kind:'cook',id:'caught|'+id,recipe:'grill'},3000);
    trade(bag,{kind:'eat',id:'grill|'+id},4000);
    assert.equal(bag.tickets,0);assert.equal(bag.dex[id].count,1);
    trade(bag,{kind:'catch',species:id,cm:species.cm[0],place:'浜の浅瀬'},5000);
    trade(bag,{kind:'deliver',id:'caught|'+id},6000);
    assert.equal(bag.tickets,species.price);assert.equal(bag.dex[id].best,species.cm[1]);
    assert.equal(bag.dex[id].count,2);
    const body=fishBody(THREE,species.name);
    body.computeBoundingBox();
    assert.ok(body.userData.jawX>0 && body.userData.jawX<=body.boundingBox.max.x+.0001,id);
    body.dispose();
  }
  assert.ok(patterns.size>=7,'the best response must reflect the animal on the hook');
  assert.ok(strokes.saba>strokes.iwashi);
});

test('common, uncommon and rare fish leave progressively shorter hook windows and ask for more decisions',()=>{
  const responseTimes={common:2.2,uncommon:1.6,rare:1.1};
  const decisions={common:[],uncommon:[],rare:[]};
  for(const [id,species] of Object.entries(fish)){
    const trait=tackle[id],tier=trait.rarity;
    for(const cm of [species.cm[0],species.cm[1]]){
      const fight=startFight(cm,id);
      setReel(fight,'wind'); // The initial assisted hook starts the first wind.
      let switches=1,lastRun=false,nextInput=0;
      while(fight.outcome==='playing' && fight.elapsed<90){
        if(lastRun!==fight.running){
          lastRun=fight.running;nextInput=fight.elapsed+responseTimes[tier];
        }
        const action=lastRun?'ease':'wind';
        if(fight.elapsed>=nextInput && fight.control!==action){setReel(fight,action);switches++;}
        advanceContest(fight,.05);
      }
      assert.equal(fight.outcome,'landed',id+' at '+cm+' cm');
      if(tier==='common')assert.ok(switches<=5,id+' should leave time to read each arrow');
      decisions[tier].push(fishRound(id,cm).moves.length);
    }
    assert.equal(biteWindowMs(trait,true),{common:10000,uncommon:8000,rare:6500}[tier]);
    assert.ok(biteWindowMs(trait,false)<biteWindowMs(trait,true));
  }
  assert.ok(Math.max(...decisions.common)<Math.min(...decisions.uncommon));
  assert.ok(Math.max(...decisions.uncommon)<Math.min(...decisions.rare));
});

test('rare visitors share the same seasonal schools as their journal and only pass once per local tide',()=>{
  for(const habitat of ['sand','reef','pier','port','outer']){
    for(const season of ['summer','winter','spring','autumn'])for(const time of ['day','night','evening'])for(const weather of ['sunny','rain','snow']){
      const env={season,time,weather},ids=Array.from({length:12},(_,pass)=>shoalSpecies(habitat,env,pass));
      for(const [id,count] of Object.entries(distribution(ids))){
        if(tackle[id].rarity==='rare')assert.equal(count,1,[habitat,id,season,time,weather].join(' '));
      }
    }
  }
});

test('deep pull, surface rise, squid jet, sideways run and peck move the actual float differently',()=>{
  const sample=track=>Array.from({length:81},(_,i)=>hookedMotion(track,i*.05,true,1));
  assert.ok(sample('dive').every(p=>p.dip<-2));
  assert.ok(sample('rise').every(p=>p.dip>0));
  assert.ok(Math.max(...sample('leap').map(p=>p.dip))>6);
  assert.ok(Math.min(...sample('sweep').map(p=>p.offset))<-17);
  assert.ok(sample('jet').every(p=>p.offset>=3));
  assert.ok(Math.max(...sample('peck').map(p=>Math.abs(p.offset)))<4);
});

test('a filefish pecks and draws back before taking the float; other fish can wait but always reach it',()=>{
  for(const {track} of Object.values(tackle)){
    assert.equal(baitApproach(track,0),0);assert.equal(baitApproach(track,1),1);
    for(let n=1;n<100;n++)assert.ok(baitApproach(track,n/100)>=0 && baitApproach(track,n/100)<1,track);
  }
  assert.ok(baitApproach('peck',.51)>.9);
  assert.ok(baitApproach('peck',.65)<baitApproach('peck',.51));
  assert.ok(baitApproach('sweep',.65)>baitApproach('sweep',.51));
});
