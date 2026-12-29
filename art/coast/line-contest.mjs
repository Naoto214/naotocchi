// The fish spends its own energy while swimming. Inputs choose a reel setting;
// only elapsed simulation time moves the line. The model has no DOM or coast dependency.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createLineContest(cm,range,trait,assisted=true){
  const relative=clamp((cm-range[0])/(range[1]-range[0]),0,1);
  const power=trait.pull*(.82+.43*relative);
  return {cm,trait,power,assisted,tension:.49,progress:0,elapsed:0,running:false,
    lastYield:0,phaseTime:0,phaseLength:1.15+.4*(1-relative),turn:0,control:'rest',stroke:0,held:false,
    duration:3.1+cm*.076+relative*1.6+power*1.25,slackTime:0,excessPayout:0,overpull:0,outcome:'playing'};
}
export function setReel(fight,control,event='tap'){
  if(fight.outcome!=='playing')return false;
  if(event==='up'){
    if(control===fight.control){
      fight.held=false;
      // A deliberate hold stops when the finger lifts. A quick tap still earns
      // a small winding stroke for a player who cannot comfortably hold a button.
      if(!fight.assisted && fight.elapsed-fight.heldAt>=.16){fight.control='rest';fight.stroke=0;}
    }
    return false;
  }
  const changed=control!==fight.control || !fight.held && fight.stroke<=0;
  fight.control=control;fight.held=event==='down';fight.heldAt=fight.elapsed;fight.stroke=.66;
  return changed;
}
function changePace(fight){
  const {trait,turn,power}=fight;
  fight.running=!fight.running;fight.phaseTime=0;
  if(fight.running){
    const span=trait.runs[turn%trait.runs.length];
    fight.phaseLength=(.72+span*.29+trait.burst*.16)*(.80+power*.24);
    fight.turn++;
  }else{
    // The closer a tired fish gets to shore, the longer it rests between bursts.
    fight.phaseLength=1.48+fight.progress*.86+(1.4-power)*.53+trait.runs[turn%trait.runs.length]*.23;
  }
}
function step(fight,dt){
  fight.phaseTime+=dt;fight.elapsed+=dt;
  if(fight.phaseTime>=fight.phaseLength)changePace(fight);
  const {power,assisted,running}=fight;
  const mode=fight.control;
  if(!assisted && !fight.held){
    fight.stroke-=dt;if(fight.stroke<=0)fight.control='rest';
  }
  const wind=mode==='wind',ease=mode==='ease';
  const relaxed=1-fight.progress*.24;
  if(running&&ease&&fight.phaseTime>.18)fight.lastYield=fight.turn;
  // On a properly played line the bending rod absorbs the start of the next
  // surge. Leave a young angler time to see it and move their thumb.
  const shock=assisted&&running&&fight.lastYield===fight.turn-1&&fight.phaseTime<.82?.21:1;
  let force;
  if(running){
    // Giving line during a run lets the fish pull against the drag; a loose
    // spool on a resting fish instead keeps shedding tension until it escapes.
    force=wind ? (.36+.16*power)*power*relaxed*shock*(.36+.64*Math.min(1,fight.phaseTime/.85)) : ease ? (.46-fight.tension)*1.7 : (.80-fight.tension)*.85;
  }else{
    force=wind ? (.60-fight.tension)*1.1 : ease ? -.27 : (.46-fight.tension)*.65;
  }
  fight.tension=clamp(fight.tension+force*dt*(assisted?.81:1),0,1);
  fight.excessPayout=Math.max(0,fight.excessPayout+dt*(ease&&!running?1:wind?-2.5:0));
  if(fight.tension<=.08)fight.slackTime+=dt;
  else fight.slackTime=Math.max(0,fight.slackTime-dt*2);
  // Even a small fish weakens the line when several successive runs are forced.
  // Yielding during a burst takes that strain off the leader.
  fight.overpull=Math.max(0,fight.overpull+dt*(wind&&running?(.75+.55*power)*shock:ease?-1.85:wind?-.035:-.40));
  const workingLimit=assisted && (fight.lastYield>0||fight.turn===1)?1.85:1.5,looseLimit=assisted?3.2:2.6;
  if(running && wind && fight.overpull>workingLimit*.55){
    // Load left in the rod from a previous pull is visible at the next surge.
    fight.tension=Math.max(fight.tension,clamp(fight.overpull/workingLimit,0,1));
  }
  if(ease && !running && fight.excessPayout>1)fight.tension=Math.min(fight.tension,.40*clamp((looseLimit-fight.excessPayout)/(looseLimit-1),0,1));
  if(fight.tension>=.998){fight.outcome='snapped';return;}
  if(fight.slackTime>(assisted?.82:.43)||fight.excessPayout>looseLimit){fight.outcome='slipped';return;}
  const speed=wind?(running?.08:1)/fight.duration:ease?(running?-.012:-.024):0;
  fight.progress=clamp(fight.progress+speed*dt,0,1);
  if(fight.progress>=1)fight.outcome='landed';
}
export function advanceContest(fight,seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return fight.outcome;
  let time=seconds;
  while(time>.00001 && fight.outcome==='playing'){
    const dt=Math.min(.04,time);step(fight,dt);time-=dt;
  }
  return fight.outcome;
}

// A slow device may draw fewer frames. Pay ordinary foreground time up to the
// next change of pace, then show the new cue before applying its consequences.
export function advanceDrawnContest(fight,elapsedSeconds){
  const toNextCue=Math.max(0,fight.phaseLength-fight.phaseTime)+.0001;
  return advanceContest(fight,Math.min(elapsedSeconds,1.12,toNextCue));
}
