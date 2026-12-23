// Illustration selection only. No movement, condition, save or catalog changes.
import {tile} from '../../render.mjs';
import {renderDraft} from '../v6/render.mjs';
import {sceneFor} from './scenes.mjs';
import {createGameState} from '../../engine.mjs';
import {paintCrate} from './crate-painter.mjs';
export {paintCrate};
export function drawCrateSwatch(canvas,px,style='new',value=2){
 const dpr=Math.min(globalThis.devicePixelRatio||1,2);canvas.width=canvas.height=px*dpr;if(canvas.style)canvas.style.width=canvas.style.height=px+'px';const c=canvas.getContext('2d');c.setTransform(px*dpr,0,0,px*dpr,0,0);if(style==='old')tile(c,'object.crate',{weight:value,min:value});else paintCrate(c,value);
}
export function crateScene(){const scene=sceneFor('object.crate');return{d:scene.d,state:createGameState(scene.d.board)};}
const backgrounds=new WeakMap();
export function drawCrateBoard(canvas,scene,style='old'){
 renderDraft(canvas,scene.d,scene.state,{reduced:true,now:1});if(style!=='new')return;
 let bg=backgrounds.get(canvas);if(!bg){bg=document.createElement('canvas');backgrounds.set(canvas,bg);}bg.getBoundingClientRect=()=>canvas.getBoundingClientRect();renderDraft(bg,scene.d,scene.state,{reduced:true,now:1},{gimmicks:false,actors:false});
 const c=canvas.getContext('2d'),unit=canvas.width/8;c.save();c.setTransform(1,0,0,1,0,0);
 for(const t of scene.d.board.tiles.filter(t=>t.catalogId==='object.crate')){
  c.drawImage(bg,t.x*unit,t.y*unit,unit,unit,t.x*unit,t.y*unit,unit,unit);
  c.save();c.translate(t.x*unit,t.y*unit);c.scale(unit,unit);paintCrate(c,t.params.weight);c.restore();
 }
 c.restore();
}
