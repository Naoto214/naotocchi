// Same-origin wrapper owns every modern comparison link. Preserve historical
// portrait deep links while allowing an explicitly direct top-level game.
(() => {
  // Some hosts embed the whole Site on another origin. Only our own same-origin
  // comparison shell is the game's layout parent.
  try { if(parent!==self && parent.NaotocchiTrialFit)return; } catch {}
  if(navigator.standalone || matchMedia('(display-mode: standalone)').matches)return;
  const q=new URLSearchParams(location.search);if(q.get('fit')==='direct')return;
  q.set('edition',document.currentScript.dataset.edition);
  const url=new URL('play.html',document.baseURI);url.search=q;url.hash=location.hash;
  location.replace(url);
})();
