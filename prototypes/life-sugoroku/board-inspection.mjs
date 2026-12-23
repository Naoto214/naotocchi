// Visual hit targets share the board's actual SVG-to-screen transform, even
// when a pawn or a follower covers the centre of its tile.
export function hitTile(event,svg,board){
 const tile=event.target.closest?.('[data-node]');
 if(tile)return Number(tile.dataset.node);
 const matrix=svg?.getScreenCTM();
 if(!matrix)return null;
 let nearest=null, radius=20;
 for(const node of board){
  const center=new DOMPoint(node.x,node.y).matrixTransform(matrix);
  const distance=Math.hypot(center.x-event.clientX,center.y-event.clientY);
  if(distance<radius){nearest=node.id;radius=distance;}
 }
 return nearest;
}

export function showTileDetail(panel,detail){
 if(!panel)return;
 const place=document.createElement('small');
 place.textContent=detail.place;
 const name=document.createElement('strong');
 name.textContent=detail.label;
 const effect=document.createElement('span');
 effect.textContent=detail.description;
 panel.hidden=false;
 panel.replaceChildren(place,name,effect);
}
