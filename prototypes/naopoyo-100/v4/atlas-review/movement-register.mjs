import {approvedMovement,movementMaterials} from './approved-movement.mjs';
import {loadArt} from '../../render.mjs';
await loadArt();
const root=document.querySelector('#movement-register');
for(const [key,id,name] of movementMaterials){
  const card=document.createElement('article'),title=document.createElement('h3');
  title.textContent=name;card.dataset.material=id;card.append(title);
  const roles=key==='burrow'?['entrance','exit']:['entrance'];
  for(const role of roles){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=144;
    canvas.style.width=canvas.style.height='72px';canvas.setAttribute('aria-label',name+(role==='exit'?' EXIT':''));
    const c=canvas.getContext('2d');c.scale(144,144);approvedMovement(c,key,{role});card.append(canvas);
  }
  root.append(card);
}
