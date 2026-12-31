// The phone's own keyboard always opens the way the phone is held, across the sideways game. On touch screens text is typed on this one instead, inside the 16:9 stage.
const stage = document.querySelector('#stage'), touch = document.documentElement.classList.contains('coarse');
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const LAY = { kk: ['әіңғүұқөһё', 'йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'], en: ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], num: ['1234567890', '-_@&()/:;"', '.,?!\'+*=#%', '№$₸<>[]'] };
const text = i => i?.tagName === 'INPUT' && !/file|range|checkbox|radio|button|submit/.test(i.type);
let box, inp = null, lay = 'kk', up = false, words = () => ({ done: 'Дайын', space: 'бос орын' });
const own = i => text(i) && i.dataset.kb === '1';
export const prep = i => { if (touch && text(i) && !i.readOnly && !i.dataset.kb) { i.dataset.kb = '1'; i.readOnly = true; } return i; }; // read-only keeps the system keyboard closed; call it before focus()
function mark(n) { for (const i of n.querySelectorAll?.('input') || []) prep(i); }
function set(v) { if (inp.maxLength > 0) v = [...v].slice(0, inp.maxLength).join(''); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); see(); }
function see() { if (!inp || !box) return; const s = box.querySelector('.kv'); s.textContent = inp.type === 'password' ? '•'.repeat(inp.value.length) : inp.value; s.dataset.ph = inp.value ? '' : inp.placeholder || inp.getAttribute('aria-label') || ''; }
const type = c => { set(inp.value + (up ? c.toUpperCase() : c)); if (up && !/plate|reg/.test(inp.id)) { up = false; draw(); } };
function enter() { const i = inp, f = i.form; close(); if (i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) && f) f.requestSubmit(); }
const act = { shift() { up = !up; draw(); }, back() { set([...inp.value].slice(0, -1).join('')); }, num() { lay = lay === 'num' ? act.last || 'kk' : (act.last = lay, 'num'); draw(); }, lang() { lay = lay === 'kk' ? 'en' : 'kk'; draw(); }, space() { type(' '); }, done: enter };
function draw() {
  const w = words(), rows = LAY[lay], key = (t, a, c = '') => { const b = el('button', c, t); b.type = 'button'; b.tabIndex = -1; if (a) b.dataset.a = a; else b.dataset.c = t; return b; };
  const k = [el('div', 'kv')]; rows.forEach((r, n) => { const d = el('div', 'kr'); if (n === 3) d.append(key('⇧', 'shift', 'w' + (up ? ' on' : ''))); for (const c of r) { const b = key(up ? c.toUpperCase() : c); b.dataset.c = c; d.append(b); } if (n === 3) d.append(key('⌫', 'back', 'w')); k.push(d); });
  const d = el('div', 'kr'); d.append(key(lay === 'num' ? 'АБВ' : '123', 'num', 'w'), key(lay === 'en' ? 'ҚАЗ' : 'ENG', 'lang', 'w'), key(w.space, 'space', 'sp'), key(w.done, 'done', 'go')); k.push(d); box.replaceChildren(...k); see();
}
function open(i) { if (inp === i) return; inp?.classList.remove('typing'); inp = i; i.classList.add('typing'); const t = i.id; lay = i.inputMode === 'numeric' ? 'num' : /plate/.test(t) || i.autocapitalize === 'none' ? 'en' : 'kk'; act.last = 'kk'; up = /plate/.test(t) || i.dataset.cap === '1' && !i.value; box.hidden = false; stage.classList.add('kb'); draw(); }
function close() { if (!inp) return; const i = inp; inp = null; i.classList.remove('typing'); box.hidden = true; stage.classList.remove('kb'); i.blur(); }
export function keyboard(w) {
  words = w; if (!touch || box) return; box = el('div'); box.id = 'keys'; box.hidden = true; stage.append(box); mark(stage); new MutationObserver(m => { for (const r of m) for (const n of r.addedNodes) if (n.nodeType === 1) { if (own(n) || text(n)) mark(n.parentNode); else mark(n); } if (inp && !inp.isConnected) { inp = null; box.hidden = true; stage.classList.remove('kb'); } }).observe(stage, { childList: true, subtree: true });
  stage.addEventListener('focusin', e => { if (own(e.target)) open(e.target); }); stage.addEventListener('click', e => { if (own(e.target)) open(e.target); });
  addEventListener('pointerdown', e => { if (inp && !box.contains(e.target) && e.target !== inp) close(); }, true);
  let rep; const stop = () => clearInterval(rep); box.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const b = e.target.closest('button'); if (!b || !inp) return; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 120); if (b.dataset.a) { if (b.dataset.a === 'done') return; act[b.dataset.a](); if (b.dataset.a === 'back') { stop(); let n = 0; rep = setInterval(() => inp ? ++n > 4 && act.back() : stop(), 90); } } else type(b.dataset.c); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, stop); for (const k of ['mousedown', 'touchend']) box.addEventListener(k, e => { if (e.cancelable && k === 'mousedown') e.preventDefault(); }); box.addEventListener('click', e => { if (e.target.closest('[data-a=done]') && inp) enter(); });
  stage.addEventListener('keydown', e => { if (!e.isTrusted || !inp || e.target !== inp || e.ctrlKey || e.metaKey) return; if (e.key === 'Backspace') act.back(); else if (e.key.length === 1) set(inp.value + e.key); }); // a real keyboard still works
}
// a small question inside the stage, in place of window.prompt
export function askText(title, value, ok, no) { return new Promise(res => { const d = el('div', 'dlg'), s = el('form'), i = el('input'), b = el('button', 'btn hot', ok), n = el('button', 'btn', no), end = v => { d.remove(); res(v); }; i.value = value || ''; i.maxLength = 80; i.setAttribute('aria-label', title); n.type = 'button'; n.onclick = () => end(null); s.onsubmit = e => { e.preventDefault(); end(i.value); }; prep(i); s.append(el('b', '', title), i, b, n); d.append(s); stage.append(d); i.focus(); }); }
