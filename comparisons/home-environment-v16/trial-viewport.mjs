// 393 × 844 is a comparison reference, not an estimate of a particular Safari's chrome.
export const reference={width:393,height:844};
export const editions={main:'baseline-game',claude:'claude-game',v13:'candidate',v14:'polished',v15:'polished15',v16:'polished16'};
export const shortName={main:'本番枠',claude:'Claude',v13:'v13',v14:'v14',v15:'v15',v16:'v16'};
export function viewportMode(value){return ['auto','measured','direct'].includes(value)?value:'auto';}
export function dimension(value,fallback){
  const n=Number(value);return Number.isInteger(n)&&n>=240&&n<=4096?n:fallback;
}
export function viewportFit(width,height,mode,refWidth,refHeight,standalone=false){
  const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height));
  let vw=w,vh=h;
  if(!standalone&&mode==='measured'){
    vw=dimension(refWidth,reference.width);vh=dimension(refHeight,reference.height);
  }else if(!standalone&&mode==='auto'&&w<600&&w<h){
    vh=Math.max(h,Math.round(w*reference.height/reference.width));
  }
  const scale=Math.min(1,w/vw,h/vh);
  return {width:vw,height:vh,scale,left:(w-vw*scale)/2,top:(h-vh*scale)/2};
}
export function editionURL(base,id,params,hash,framed){
  if(!Object.hasOwn(editions,id))throw new Error('Unknown home version');
  const search=new URLSearchParams(params),mode=viewportMode(search.get('fit'));
  const wrapper=framed && mode!=='direct';
  const url=new URL(wrapper?'play.html':editions[id]+'/index.html',base);
  if(wrapper)search.set('edition',id);else search.delete('edition');
  search.set('fit',mode);url.search=search;url.hash=hash;return url;
}
