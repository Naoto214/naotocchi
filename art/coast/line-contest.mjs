// Inputs set the reel. Distance and line tension change with foreground play time.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const difficulty={
  common:   {winding:4.5, rest:3.75, run:3.7, pullLimit:3.35, slackLimit:3.6, bite:10},
  uncommon: {winding:6.8, rest:3.25, run:3.25,pullLimit:2.85, slackLimit:3.1, bite:8},
  rare:     {winding:9.0, rest:2.65, run:2.8, pullLimit:2.35, slackLimit:2.5, bite:6.5}
};

export function biteWindowMs(trait,assisted){
  return difficulty[trait.rarity].bite*(assisted?1000:650);
}

export function createLineContest(cm,range,trait,assisted=true){
  const size=clamp((cm-range[0])/(range[1]-range[0]),0,1);
  const pace=difficulty[trait.rarity];
  const power=trait.pull*(.82+.43*size);
  return {cm,trait,pace,power,assisted,tension:.49,progress:0,elapsed:0,running:false,
    phaseTime:0,phaseLength:pace.rest-.35*size,turn:0,control:'rest',stroke:0,held:false,
    duration:pace.winding+1.5*size+cm*.026,
    pullSeconds:pace.pullLimit*(assisted?1:.82)/(.92+.14*size+.08*(trait.pull-1)),
    slackSeconds:pace.slackLimit*(assisted?1:.85),outcome:'playing'};
}

export function setReel(fight,control,event='tap'){
  if(fight.outcome!=='playing')return false;
  if(event==='up'){
    if(control===fight.control){
      fight.held=false;
      if(!fight.assisted && fight.elapsed-fight.heldAt>=.16){fight.control='rest';fight.stroke=0;}
    }
    return false;
  }
  const changed=control!==fight.control || !fight.held && fight.stroke<=0;
  fight.control=control;fight.held=event==='down';fight.heldAt=fight.elapsed;fight.stroke=.66;
  return changed;
}

function changePace(fight){
  const {trait,turn,pace}=fight;
  fight.running=!fight.running;fight.phaseTime=0;
  if(fight.running){
    fight.phaseLength=pace.run+trait.runs[turn%trait.runs.length]*.24+trait.burst*.05;
    fight.turn++;
  }else{
    // Tired fish linger near the shore, giving a new angler a longer last wind.
    fight.phaseLength=pace.rest+fight.progress*.65+trait.runs[turn%trait.runs.length]*.16;
  }
}

function step(fight,dt){
  if(!fight.assisted && !fight.held){
    fight.stroke-=dt;if(fight.stroke<=0)fight.control='rest';
  }
  const wind=fight.control==='wind',ease=fight.control==='ease';
  if(wind && fight.running){
    fight.tension+=.55*dt/fight.pullSeconds;
  }else if(ease && !fight.running){
    fight.tension-=.55*dt/fight.slackSeconds;
  }else{
    // A timely change gently brings the line back to its working tension.
    const target=fight.running && !ease?.63:.50;
    fight.tension+=(target-fight.tension)*Math.min(1,dt*1.7);
  }
  fight.tension=clamp(fight.tension,0,1);
  if(fight.tension>=1)fight.outcome='snapped';
  else if(fight.tension<=0)fight.outcome='slipped';
  else if(wind && !fight.running){
    fight.progress=Math.min(1,fight.progress+dt/fight.duration);
    if(fight.progress===1)fight.outcome='landed';
  }
  fight.elapsed+=dt;fight.phaseTime+=dt;
  if(fight.phaseTime>=fight.phaseLength && fight.outcome==='playing')changePace(fight);
}

export function advanceContest(fight,seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return fight.outcome;
  let time=seconds;
  while(time>.00001 && fight.outcome==='playing'){
    const dt=Math.min(.04,time);step(fight,dt);time-=dt;
  }
  return fight.outcome;
}

// On a slow device every new cue gets a frame before the line reacts to it.
export function advanceDrawnContest(fight,elapsedSeconds){
  const toNextCue=Math.max(0,fight.phaseLength-fight.phaseTime)+.0001;
  return advanceContest(fight,Math.min(elapsedSeconds,1.12,toNextCue));
}
