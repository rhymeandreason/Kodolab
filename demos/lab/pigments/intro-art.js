/* The intro card's developed strip: still.js's 3D strip, baked to intro-art.webp by
 * tools/bake-intro-art.js. An image, so the card shows it at once and the page compiles no second
 * WebGL scene while the bench loads. */
const box = document.querySelector('.intro-art');
if (box) {
  const img = new Image();
  img.alt = '';
  img.onload = () => box.classList.add('drawn');
  img.src = new URL('intro-art.webp', import.meta.url).href;
  box.appendChild(img);
  box.introArt = { stop() {} };
}
