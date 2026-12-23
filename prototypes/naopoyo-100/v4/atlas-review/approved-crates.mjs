import {paintCrate} from './crate-art.mjs';

// Illustration variants share the existing crate material and its approved painter.
export const approvedCrates = Object.freeze(Array.from({length: 8}, (_, i) =>
  Object.freeze({material: 'object.crate', design: 'A', digit: i + 1, status: '採用済み'})));

for (const entry of approvedCrates) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  canvas.style.width = canvas.style.height = '72px';
  const context = canvas.getContext('2d');
  context.scale(144, 144);
  paintCrate(context, entry.digit);
  const caption = document.createElement('figcaption');
  caption.textContent = '木箱 ' + entry.digit;
  figure.style.margin = '4px';
  figure.style.textAlign = 'center';
  figure.append(canvas, caption);
  document.querySelector('#approved-crates').append(figure);
}
