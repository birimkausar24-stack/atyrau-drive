// The whole game lives in one 16:9 stage: as large as the window allows, centred, laid out at least LOW pixels high and scaled to fit.
// On a phone held upright the stage is turned a quarter, so the game stays wide.
const LOW = 410, el = document.querySelector('#stage');
export const stage = { w: 1280, h: 720, k: 1, up: false };
let l = 0, t = 0, r = 0;
export function fit() {
  const W = innerWidth, H = innerHeight, touch = document.documentElement.classList.contains('coarse'), up = touch && H > W, a = up ? H : W, b = up ? W : H;
  const h = Math.max(1, Math.min(b, a * 9 / 16)), w = h * 16 / 9, k = Math.min(1, h / LOW), lw = Math.round(w / k), lh = Math.round(h / k);
  Object.assign(stage, { w: lw, h: lh, k, up }); l = up ? (W - h) / 2 : (W - w) / 2; t = up ? (H - w) / 2 : (H - h) / 2; r = l + h;
  el.style.cssText = `width:${lw}px;height:${lh}px;transform:${up ? `translate(${r}px,${t}px) rotate(90deg)` : `translate(${l}px,${t}px)`} scale(${k})`; el.classList.toggle('up', up);
}
// pointer position and element box in stage pixels
const at = (x, y) => stage.up ? [(y - t) / stage.k, (r - x) / stage.k] : [(x - l) / stage.k, (y - t) / stage.k];
export const X = e => at(e.clientX, e.clientY)[0], Y = e => at(e.clientX, e.clientY)[1];
export const box = n => { const q = n.getBoundingClientRect(), a = at(q.left, q.top), b = at(q.right, q.bottom), left = Math.min(a[0], b[0]), top = Math.min(a[1], b[1]), right = Math.max(a[0], b[0]), bottom = Math.max(a[1], b[1]); return { left, top, right, bottom, width: right - left, height: bottom - top }; };
document.documentElement.classList.toggle('coarse', matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window);
fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 250));
