// Candidate artwork for the owner's comparison only. Coordinates are one board cell.
// Keep text, wiring, direction arrows and turn information in the independent overlay.
import {paintTile} from '../../../../docs/naopoyo-gimmick-atlas-v2/tile-art.mjs';
import {tile} from '../../render.mjs';

function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function gradient(c,light,shade){
  const g=c.createLinearGradient(.20,.12,.70,.88);
  g.addColorStop(0,light);g.addColorStop(1,shade);return g;
}
function phaseBody(c,active){
  ellipse(c,.50,.85,.34,.05,'#10263130');
  ellipse(c,.50,.48,.32,.32,gradient(c,active?'#c0d8bc':'#c4c2a2',active?'#82aa98':'#839d9b'));
  ellipse(c,.50,.48,.24,.24,'#344f59');
  // Closed shutters meet in the centre; the open pair retract to the rim.
  c.save();c.beginPath();c.arc(.50,.48,.225,0,2*Math.PI);c.clip();
  const retract=active?.18:0;
  c.fillStyle=gradient(c,'#afc4b7','#617c79');
  c.fillRect(.26-retract,.24,.23,.48);c.fillRect(.51+retract,.24,.23,.48);c.restore();
}
function currentBody(c){
  paintTile(c,'terrain.water');
  c.strokeStyle='#d9f8e1aa';c.lineWidth=.02;
  c.stroke(new Path2D('M0 .35 Q.25 .26 .50 .35 T1 .35 M0 .63 Q.25 .54 .50 .63 T1 .63'));
}
const originalBody=new Set(['fixture.toggle','fixture.signalLamp','fixture.crumble','fixture.platform',
  'field.bubble','field.wind','field.updraft']);
const companions=new Set(['npc.owl','npc.bear','npc.otter','npc.squirrel','npc.penguin']);

export function paintBody(c,id,p={},active=false){
  c.save();
  try{
    if(id==='fixture.spike')tile(c,id,{power:p.power??1});
    else if(id==='fixture.latch'||id==='fixture.sequence'){
      // This is the very same round pedestal without the V2 key or example step chain.
      paintTile(c,'fixture.plate.hold',{phase:active?1:0});
    }else if(id==='fixture.phase')phaseBody(c,active);
    else if(id==='field.current')currentBody(c);
    else if(id==='field.waterlevel')paintTile(c,'terrain.water');
    else if(id==='field.wave')paintTile(c,active?'field.wave':'terrain.water');
    else if(id==='fixture.rotor'){
      ellipse(c,.50,.85,.34,.05,'#10263130');
      ellipse(c,.50,.56,.36,.21,gradient(c,'#bbad86','#71888a'));
      ellipse(c,.50,.56,.05,.04,'#e5d5a2'); // physical spindle
    }else if(companions.has(id)){
      if(id==='npc.owl'&&active){
        // A visibly raised perch, occupying the edge left clear by the original sprite.
        ellipse(c,.50,.86,.33,.065,'#476f62');
        ellipse(c,.50,.84,.33,.055,'#a5d8ad');c.translate(0,-.025);
      }
      tile(c,id,{}); // draws the formal transparent animal without any connection or condition
    }else if(originalBody.has(id)){
      paintTile(c,id,{phase:id==='fixture.crumble'?(active?0:1):Number(active)});
    }else return false;
    return true;
  }finally{c.restore()}
}
