// Keep the original text available to game hint queries and assistive technology.
function installOfficialHudArt(box, art, descriptors) {
  const tokens = /\uE000|\p{Regional_Indicator}{2}|[#*0-9][\uFE0E\uFE0F]?\u20E3|\p{Extended_Pictographic}[\uFE0E\uFE0F]?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?\p{Emoji_Modifier}?)*/gu;
  function decorate(node) {
    if (!box.contains(node) || node.parentElement?.closest('canvas')) return;
    if (node.nodeType !== Node.TEXT_NODE) {
      for (const child of [...node.childNodes]) decorate(child);
      return;
    }
    const text = node.data;
    const symbols = [...text.matchAll(tokens)].filter(match => descriptors[match[0]]);
    if (!symbols.length) return;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of symbols) {
      fragment.append(text.slice(offset, match.index));
      const icon = document.createElement('canvas');
      icon.className = 'hud-icon';
      icon.width = icon.height = 48;
      icon.textContent = match[0];
      icon.setAttribute('role', 'img');
      icon.setAttribute('aria-label', descriptors[match[0]].label || match[0]);
      art.drawSymbol(icon.getContext('2d'),match[0],0,0,48);
      fragment.append(icon);
      offset = match.index + match[0].length;
    }
    fragment.append(text.slice(offset));
    node.replaceWith(fragment);
  }
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') decorate(record.target);
      else for (const child of record.addedNodes) decorate(child);
    }
  }).observe(box,{subtree:true,childList:true,characterData:true});
}
