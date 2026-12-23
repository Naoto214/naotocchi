// Review-only layers. Existing board painters retain their original presentation.
import {paintCrate} from '../atlas-review/crate-painter.mjs';
import {paintSwitch} from '../atlas-review/switch-art.mjs';
import {tile} from '../../render.mjs';
import {paintGate} from '../../../naopoyo-shared/gate-design.mjs';
import {drawExit,drawCondition} from '../../../naopoyo-rescue/fixtures.mjs';
import {drawSprite} from '../../../naopoyo-rescue/sprites.mjs';
import {approvedMovement} from '../atlas-review/approved-movement.mjs';

const fixtures=['fixture.plate.hold','fixture.plate.weight','fixture.door'];
const directions={E:0,S:1,W:2,N:3};
const speciesNames={dog:'犬',frog:'蛙',fish:'魚',penguin:'ペン'};
const actorPattern=/^actor\.(dog|frog|fish|penguin)\.([1-8])$/;
const dir=p=>p.orientation??p.direction??'E';

function glyph(c,text,x,y,size,fill='#fff7df',stroke='#263e46',width=3,font='800'){
  if(text===undefined||text===null||text==='')return;
  c.save();c.translate(x,y);c.scale(.01,.01);
  c.font=font+' '+size+'px system-ui,sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=width;
  c.strokeStyle=stroke;c.strokeText(String(text),0,0,88);
  c.fillStyle=fill;c.fillText(String(text),0,0,88);c.restore();
}
function condition(p){
  if(p.exact!==undefined)return '='+p.exact;
  if(p.min!==undefined&&p.max!==undefined)return p.min+'–'+p.max;
  if(p.min!==undefined)return '≥'+p.min;
  if(p.max!==undefined)return '≤'+p.max;
  return '';
}
function oneWay(c,p,arrow){
  c.save();c.translate(.5,.5);c.rotate((directions[dir(p)]??0)*Math.PI/2);c.translate(-.5,-.5);
  c.scale(.01,.01);c.lineJoin=c.lineCap='round';
  if(arrow){
    c.strokeStyle='#eff5d6';c.lineWidth=4;c.stroke(new Path2D('M35 49 H58 M50 41 L58 49 L50 57'));
  }else{
    c.strokeStyle='#abc1b9';c.lineWidth=6;c.stroke(new Path2D('M15 22 V84 M85 22 V84'));
    const pane=new Path2D('M19 30 L66 20 V66 L19 80 Z');
    const g=c.createLinearGradient(20,12,70,88);g.addColorStop(0,'#b0d4c1');g.addColorStop(1,'#599d91');
    c.fillStyle=g;c.fill(pane);c.strokeStyle='#253b40';c.stroke(pane);
  }
  c.restore();
}

export function paintFormalBody(c,id,p={},active=false){
  const actor=actorPattern.exec(id),kind=fixtures.indexOf(id);
  if(actor){drawSprite(c,actor[1],Number(actor[2]),{x:.08,y:.05,w:.84,h:.90});return true}
  if(id==='object.crate'){paintCrate(c,'');return true}
  if(kind!==-1){c.save();c.scale(.01,.01);paintSwitch(c,kind,active,kind===2?'body':'press','');c.restore();return true}
  switch(id){
    case 'fixture.gate':paintGate(c,{x:0,y:0,exact:''},{opening:active?1:0});break;
    case 'fixture.exit':drawExit(c,{x:0,y:0});break;
    case 'fixture.warp':case 'fixture.burrow':case 'terrain.tunnel':tile(c,id,{});break;
    case 'fixture.oneway':oneWay(c,p,false);break;
    default:return false;
  }
  return true;
}

export function paintFormalInfo(c,id,p={},active=false){
  const actor=actorPattern.exec(id),kind=fixtures.indexOf(id),cond=condition(p);
  const species=speciesNames[p.species]||'';
  if(actor){glyph(c,actor[2],.5,.15,25);return true}
  if(id==='object.crate'){
    glyph(c,p.weight??2,.46,.565,43,'#5e4936','#f4dfb6',2.5);
    if((p.min!==undefined&&p.min!==(p.weight??2))||p.exact!==undefined||p.max!==undefined||species)
      glyph(c,cond+species,.52,.14,17);
    return true;
  }
  if(kind!==-1){
    const y=kind===2?.53:kind===1?(active?.55:.30):(active?.67:.42);
    const inputs=[p.needs?.join('＋'),p.any?.join('／')].filter(Boolean).join('＋');
    const link=p.linkLabel??(inputs||p.connection||p.id||'');
    const mark=kind===1?(p.exact??cond):link;
    glyph(c,mark,.5,y,String(mark??'').length>1?28:37,'#324840','#d5ded1');
    if(species||kind===0&&cond)glyph(c,(kind===0?cond:'')+species,.5,.91,17);
    return true;
  }
  switch(id){
    case 'fixture.gate':
      glyph(c,p.exact??cond,.5,.57,49,'#fff2d0','#294941',4,'900');
      if(species)glyph(c,species,.5,.84,19);
      break;
    case 'fixture.exit':drawCondition(c,{...p,x:0,y:0});break;
    case 'terrain.tunnel':glyph(c,cond,.5,.16,19);glyph(c,species,.5,.91,17);break;
    case 'fixture.oneway':oneWay(c,p,true);break;
    case 'fixture.warp':case 'fixture.burrow':
      // Pair colour belongs to the chosen pairing, not the neutral hole or portal image.
      approvedMovement(c,id==='fixture.warp'?'warp':'burrow',{
        pair:p.pairId??'A',role:p.role,direction:dir(p),marksOnly:true
      });
      glyph(c,cond+species,.5,.12,17);break;
    default:return false;
  }
  return true;
}
