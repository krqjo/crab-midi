// Interface do criador de tela (editor.html): barra, palco, painel e gavetas.
// Os dados e o histórico ficam em editor-estado.js; o desenho da tela e a conversa com a placa, em crab.js.
import {PRESETS, THEMES, ICONS, ascii, previewSVG, iconSVG, dims, styleOf, themeOf, Board, withBoard, mackieName, usesMackie, encOf, NO_CLICK} from './crab.js?v=f5b70ceb';
import {SOURCES, functionsFor, functionOf, assign, encPart, isMackie, pluginsOf, midiMaps, restore} from './funcoes.js?v=95f9b948';
import {S, MAX, picked, pick, start, onChange, change, begin, end, undo, redo, canUndo, canRedo, fit, usePreset, useLayout, turn, add, remove, clear, spin, canSpin, groupStep, setEnc} from './editor-estado.js?v=0adfdff7';
const $ = i => document.getElementById(i);
const t = window.t;
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const store = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};
const params = new URLSearchParams(location.search);
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const cur = () => S.d.a[S.sel];
const say = text => { $('live').textContent = text; };
if (params.get('from') === 'setup') $('setupBanner').classList.add('show');

// ---------- palavras: o que cada controle faz, e o termo técnico ao lado ----------
const KIND = {PAD: 'Botão', SLIDER: 'Slider', VISOR: 'Visor'};
const iconOf = o => ICONS.icons.find(x => x.id === o.i);
const nameOf = o => o.l || iconOf(o)?.name || t(KIND[o.k]);
const note = n => NOTES[n % 12] + (Math.floor(n / 12) - 2);
function does(o) {
  if (o.k === 'VISOR') return o.n ? t('Mostra o nome da faixa {0}', o.n) : t('Mostra o compasso da música');
  const f = functionOf(S.d, o);
  if (f) return `${f.name} · ${f.from}`;
  if (o.k === 'TURN') return [t('Controla um valor, de 0 a 127'), t('Soma e diminui'), t('Anda na música'), t('Pan da faixa {0}', o.n), o.n === 9 ? t('Volume master') : t('Volume da faixa {0}', o.n)][o.m];
  if (o.m === 2) return o.k === 'PAD' ? mackieName(o.n) : o.n === 9 ? t('Volume master') : t('Volume da faixa {0}', o.n);
  if (o.k === 'SLIDER') return t('Controla um valor, de 0 a 127');
  return o.m === 3 ? t('Liga e desliga a cada toque') : o.m === 1 ? t('Liga enquanto está apertado') : t('Toca a nota {0}', note(o.n));
}
function tech(o) {
  if (isMackie(o)) return o.k === 'PAD' ? t('Mackie, nota {0} · canal 1', o.n) : o.k === 'TURN' && o.m === 2 ? t('Jog do Mackie') : o.k === 'TURN' && o.m === 3 ? t('V-Pot Mackie {0}', o.n) : t('Fader Mackie {0}', o.n);
  return t(o.k === 'PAD' && !o.m ? 'Nota {0} · canal {1}' : 'CC {0} · canal {1}', o.n, o.ch || S.d.ch);
}
// com a placa em pé, os encoders ficam à direita e o primeiro fica em cima
const encName = i => t((S.d.o === 'P' ? ['Encoder de cima', 'Encoder do meio', 'Encoder de baixo'] : ['Encoder da esquerda', 'Encoder do meio', 'Encoder da direita'])[i]);
function encDoes(i) {
  const p = part => encPart(S.d, i, part), click = p('c'), turn = p('turn');
  return (turn ? does(turn) : `${t('Esquerda')}: ${does(p('l'))}. ${t('Direita')}: ${does(p('r'))}`) + (click ? `. ${t('Ao apertar')}: ${does(click)}` : '');
}
// legenda curta embaixo de cada encoder
function encTag(i) {
  const o = encPart(S.d, i, 'turn');
  if (!o) return t('Botões');
  const f = !isMackie(o) && functionOf(S.d, o);
  return f ? f.name : o.m === 2 ? t('Música') : o.m === 3 ? 'Pan ' + o.n : o.m === 4 ? (o.n === 9 ? 'Master' : 'Vol ' + o.n) : 'CC ' + o.n;
}

// ---------- palco ----------
const place = (e, o) => { const [W, H] = dims(S.d); Object.assign(e.style, {left: o.x / W * 100 + '%', top: o.y / H * 100 + '%', width: o.w / W * 100 + '%', height: o.h / H * 100 + '%'}); };
const drawArt = () => { $('art').innerHTML = previewSVG(S.d, t('Desenho da tela')); };
const widgets = () => $('s').querySelectorAll('.w');
const knobs = () => $('knobs').querySelectorAll('.kn');

function drawStage() {
  const s = $('s'), hadFocus = s.contains(document.activeElement);
  for (const e of widgets()) e.remove();
  $('dev').classList.toggle('portrait', S.d.o === 'P');
  s.setAttribute('aria-label', t(S.d.o === 'P' ? 'Tela da Crab Touch, em pé' : 'Tela da Crab Touch, deitada'));
  drawArt(); drawTabs();
  S.d.a.forEach((o, i) => s.append(widget(o, i)));
  knobs().forEach((b, i) => { const s = encDoes(i); b.setAttribute('aria-label', `${encName(i)}: ${s}`); b.title = s; b.nextSibling.textContent = encTag(i); });
  $('empty').hidden = S.d.a.length > 0; $('clr').disabled = !S.d.a.length;
  mark();
  if (hadFocus) (widgets()[picked()[0]] || $('title')).focus({preventScroll: true});
}
function mark() {
  const on = picked();
  widgets().forEach((e, i) => { e.classList.toggle('sel', on.includes(i)); e.classList.toggle('many', on.length > 1); e.setAttribute('aria-pressed', on.includes(i)); });
  knobs().forEach((b, i) => b.setAttribute('aria-pressed', i === S.enc));
}
function selectAll(list, enc = -1) {
  if (enc === S.enc && String(list) === String(picked())) return;
  pick(list, enc); mark(); inspector();
  $('insp').scrollTop = 0;
}
const select = (sel, enc = -1) => selectAll(sel < 0 ? [] : [sel], enc);
function widget(o, i) {
  const e = document.createElement('div'), g = document.createElement('span');
  e.className = 'w'; g.className = 'grip'; e.append(g);
  e.tabIndex = 0; e.setAttribute('role', 'button');
  e.setAttribute('aria-label', `${t(KIND[o.k])} ${nameOf(o)}: ${does(o)}`);
  place(e, o);
  e.onfocus = () => { if (!boxing && !S.many.includes(i)) select(i); };
  e.onpointerdown = v => {
    if (v.button || v.shiftKey) return;   // com Shift, o palco cuida: soma à seleção ou abre a caixa
    closeDrawer(false);
    const together = S.many.includes(i);
    if (!together) select(i);
    e.setPointerCapture(v.pointerId); begin();
    const s = $('s'), [W, H] = dims(S.d), kx = W / s.clientWidth, ky = H / s.clientHeight, {x, y, w, h} = o, resize = v.target === g;
    const all = together ? S.many.map(n => ({o: S.d.a[n], e: widgets()[n], ...S.d.a[n]})) : [];
    let moved = false;
    e.onpointermove = m => {
      const dx = (m.clientX - v.clientX) * kx, dy = (m.clientY - v.clientY) * ky;
      if (together) {
        if (Math.hypot(m.clientX - v.clientX, m.clientY - v.clientY) > 4) moved = true;
        const [sx, sy] = groupStep(all, dx, dy);
        for (const c of all) { c.o.x = c.x + sx; c.o.y = c.y + sy; place(c.e, c.o); }
        return drawArt();
      }
      if (resize) { o.w = w + dx; o.h = h + dy; } else { o.x = x + dx; o.y = y + dy; }
      fit(o); place(e, o); drawArt(); $('w').value = o.w; $('h').value = o.h;
    };
    e.onpointerup = e.onpointercancel = () => {
      e.onpointermove = e.onpointerup = e.onpointercancel = null; end();
      if (together && !moved) select(i);   // um clique num controle do grupo fica só com ele
    };
  };
  e.onkeydown = v => {
    const a = {ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5]}[v.key];
    if (a && !v.metaKey && !v.ctrlKey && !v.altKey) {
      v.preventDefault();
      const on = picked(), size = v.shiftKey;
      change(d => {
        if (size) for (const n of on) { const c = d.a[n]; c.w += a[0]; c.h += a[1]; fit(c); }
        else { const [sx, sy] = groupStep(on.map(n => d.a[n]), ...a); for (const n of on) { d.a[n].x += sx; d.a[n].y += sy; } }
      }, {group: (size ? 'tamanho' : 'mover') + on});
      const c = S.d.a[on[0]]; say(size ? t('Tamanho {0} por {1}', c.w, c.h) : t('Posição {0}, {1}', c.x, c.y));
    }
    if (v.key.toLowerCase() === 'r' && !v.metaKey && !v.ctrlKey && !v.altKey) { v.preventDefault(); rotateSel(); }
    if (v.key === 'Delete' || v.key === 'Backspace') { v.preventDefault(); drop(); }
    if ((v.metaKey || v.ctrlKey) && v.key.toLowerCase() === 'd') { v.preventDefault(); duplicate(); }
  };
  return e;
}
for (let i = 0; i < 3; i++) {
  const u = document.createElement('div'), b = document.createElement('button'), s = document.createElement('span');
  u.className = 'ku'; b.type = 'button'; b.className = 'kn'; s.className = 'kt'; s.setAttribute('aria-hidden', true);
  b.onclick = () => { closeDrawer(false); select(-1, i); };
  s.onclick = () => b.click();
  u.append(b, s); $('knobs').append(u);
}
// Fundo do palco: arrastar abre a caixa de seleção; um clique mostra os ajustes da tela.
// Com Shift, a caixa e o clique somam à seleção, e a caixa pode começar em cima de um controle.
let boxing = false;
$('stage').addEventListener('pointerdown', v => {
  const over = v.target.closest('.w');
  if (v.button || v.target.closest('.ku,.tools') || over && !v.shiftKey) return;
  if (drawer) return closeDrawer(false);
  const st = $('stage'), box = $('box'), list = [...widgets()], base = v.shiftKey ? picked() : [], at = st.getBoundingClientRect();
  let hit = null;
  boxing = true; st.setPointerCapture(v.pointerId);
  const move = m => {
    if (hit === null && Math.hypot(m.clientX - v.clientX, m.clientY - v.clientY) < 5) return;
    const L = Math.min(v.clientX, m.clientX), R = Math.max(v.clientX, m.clientX), U = Math.min(v.clientY, m.clientY), D = Math.max(v.clientY, m.clientY);
    Object.assign(box.style, {left: L - at.left + 'px', top: U - at.top + 'px', width: R - L + 'px', height: D - U + 'px'}); box.hidden = false;
    hit = list.flatMap((e, i) => { const b = e.getBoundingClientRect(); return base.includes(i) || b.left < R && b.right > L && b.top < D && b.bottom > U ? [i] : []; });
    list.forEach((e, i) => e.classList.toggle('sel', hit.includes(i)));
  };
  const up = m => {
    st.removeEventListener('pointermove', move); st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', up);
    box.hidden = true;
    if (m.type === 'pointercancel') hit = base;
    else if (hit === null) { const i = over ? list.indexOf(over) : -1; hit = i < 0 ? base : base.includes(i) ? base.filter(x => x !== i) : [...base, i].sort((a, b) => a - b); }
    selectAll(hit); mark();
    if (hit.length) { list[hit[0]].focus({preventScroll: true}); if (hit.length > 1) say(t('{0} controles selecionados', hit.length)); }
    boxing = false;
  };
  st.addEventListener('pointermove', move); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
});

const full = () => toast(t('Cabem até {0} controles numa tela.', MAX));
function duplicate() {
  const list = picked().map(i => structuredClone(S.d.a[i])); if (!list.length) return;
  const [sx, sy] = groupStep(list, 10, 10);
  list.forEach(c => { c.x += sx; c.y += sy; });
  if (!add(list)) return full();
  say(list.length > 1 ? t('{0} controles duplicados', list.length) : t('Controle duplicado'));
}
function drop() {
  const on = picked(); if (!on.length) return;
  const n = nameOf(S.d.a[on[0]]);
  remove(); toast(on.length > 1 ? t('{0} controles apagados.', on.length) : t('"{0}" foi apagado.', n), {undo: true});
}
$('clr').onclick = () => { closeDrawer(false); clear(); toast(t('A tela está vazia. Os encoders ficaram como estavam.'), {undo: true}); };
const rotateSel = () => { if (spin()) say(t('Girado')); };
$('spin').onclick = $('gSpin').onclick = rotateSel;
$('gDup').onclick = duplicate; $('gDel').onclick = drop;
$('dup').onclick = duplicate;
$('del').onclick = drop;
// controle novo: no primeiro espaço livre em que ele cabe, ou no meio se a tela estiver cheia
function put(o) {
  const [W, H] = dims(S.d), free = (x, y) => S.d.a.every(c => x >= c.x + c.w || x + o.w <= c.x || y >= c.y + c.h || y + o.h <= c.y);
  o.x = (W - o.w) / 2; o.y = (H - o.h) / 2;
  spot: for (let y = 0; y <= H - o.h; y += 5) for (let x = 0; x <= W - o.w; x += 5) if (free(x, y)) { o.x = x; o.y = y; break spot; }
  add([o]) || full();
}
const P = () => S.d.o === 'P';
$('ap').onclick = () => put({k: 'PAD', w: 80, h: 70, n: 60, l: ascii(t('Botão')), i: '', c: 0, m: 0});
$('as').onclick = () => put({k: 'SLIDER', w: P() ? 48 : 320, h: P() ? 240 : 45, n: 1, l: 'CC', i: '', c: 0, m: 0});
$('av').onclick = () => put({k: 'VISOR', w: P() ? 240 : 320, h: 50, n: 0, l: '', i: '', c: 0, m: 0});

// ---------- painel ----------
const options = list => list.map(([v, s]) => `<option value="${v}">${t(s)}</option>`).join('');
$('vis').innerHTML = `<option value="0">${t('Relógio da DAW (compasso ou tempo)')}</option>` + Array.from({length: 8}, (_, i) => `<option value="${i + 1}">${t('Nome da faixa {0}', i + 1)}</option>`).join('');

const setVal = (el, v) => { if (el !== document.activeElement) el.value = v; };   // não mexe no campo em que se digita
function inspector() {
  const o = cur(), e = S.enc >= 0, many = S.many.length;
  $('insCtl').hidden = !o; $('insEnc').hidden = !e; $('insGrp').hidden = !many; $('insScr').hidden = e || !!o || !!many;
  if (e) return encoderPanel();
  if (many) {
    const list = S.many.map(i => S.d.a[i]), c = list[0].c || 0;
    $('gSpin').hidden = !list.some(canSpin);
    $('gTitle').textContent = t('{0} controles', many);
    return swatches($('gSw'), list.every(o => (o.c || 0) === c) ? c : -1, c => change(() => { for (const o of list) o.c = c; }));
  }
  if (!o) {
    setVal($('sname'), S.d.name || ''); setVal($('ch'), S.d.ch);
    for (const b of document.querySelectorAll('[data-pos]')) b.setAttribute('aria-pressed', b.dataset.pos === S.d.o);
    return;
  }
  const vis = o.k === 'VISOR';
  $('cTitle').textContent = nameOf(o); $('kind').textContent = t(KIND[o.k]);
  $('spin').hidden = !canSpin(o);
  $('icField').hidden = $('fn-ctl').hidden = vis; $('visField').hidden = !vis;
  (vis ? $('visSize') : $('fn-ctl').querySelector('.in')).append($('size'));
  if (vis) $('vis').value = Math.min(8, o.n); else block('ctl', o);
  setVal($('label'), o.l); setVal($('w'), o.w); setVal($('h'), o.h);
  const [W, H] = dims(S.d); $('w').max = W; $('h').max = H;
  const ic = iconOf(o);
  $('icCur').innerHTML = ic ? iconImg(ic.id) : ''; $('icName').textContent = ic ? ic.name : t('Sem ícone');
  swatches($('sw'), o.c || 0, c => change(() => { cur().c = c; }));
}
// cores do tema atual; c = a escolhida (-1: o grupo tem mais de uma)
function swatches(box, c0, put) {
  const th = themeOf(S.d), now = c0 < 0 ? null : styleOf(th, c0), focus = [...box.children].indexOf(document.activeElement);
  box.textContent = '';
  th.styles.forEach((st, i) => {
    const b = document.createElement('button'), c = document.createElement('i');
    b.type = 'button'; b.className = 'sw'; b.append(c);
    c.style.background = i ? st.swatch : `linear-gradient(135deg, ${st.pad[0]} 50%, ${st.active[0]} 50%)`;
    const n = i ? st.name : t('Padrão do tema');
    b.title = n; b.setAttribute('aria-label', t('Cor {0}', n)); b.setAttribute('aria-pressed', st === now);
    b.onclick = () => put(i);
    box.append(b);
  });
  if (focus >= 0) box.children[focus]?.focus();
}
$('swAll').onclick = () => { const c = cur().c || 0; change(d => d.a.forEach(o => { o.c = c; })); toast(t('Todos os controles estão com a mesma cor.'), {undo: true}); };

$('label').oninput = e => { const l = ascii(e.target.value); change(() => { cur().l = l; }, {group: 'nome' + S.sel}); };
$('label').onchange = e => { if (cur()) e.target.value = cur().l; };
$('vis').onchange = e => change(() => { cur().n = +e.target.value; });
for (const k of ['w', 'h']) $(k).onchange = e => { change(() => { cur()[k] = +e.target.value || 0; fit(cur()); }); e.target.value = cur()[k]; };

// ---------- função de um controle ou de uma parte do encoder ----------
// O mesmo bloco serve para o controle selecionado (ctl) e para cada parte do encoder: giro (turn), lados (l, r) e clique (c)
const PARTS = [['ctl', 'Função'], ['turn', 'Ao girar'], ['l', 'Girar para a esquerda'], ['r', 'Girar para a direita'], ['c', 'Ao apertar']];
const CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 1.5L8.5 6L4 10.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const OFF = {k: 'PAD', m: 'off', n: NO_CLICK};
const target = part => part === 'ctl' ? cur() : encPart(S.d, S.enc, part) || (part === 'c' ? OFF : null);
const assignTo = (part, v) => part === 'ctl' ? change(() => Object.assign(cur(), v)) : setEnc(S.enc, part, v);
const NO_FN = {f: undefined, p: undefined, pl: undefined};
for (const [part, title] of PARTS) {
  const id = k => `${k}-${part}`;
  $(id('fn')).innerHTML = `<div class="field"><span class="lb" id="${id('fnT')}">${t(title)}</span>
      <button type="button" class="b pick" id="${id('pick')}" aria-labelledby="${id('fnT')} ${id('does')}" aria-haspopup="dialog"><span id="${id('does')}"></span>${CHEV}</button></div>
    <details class="midi" id="${id('midi')}"><summary><b>${t('Ajustes MIDI')}</b><small id="${id('tech')}"></small>${CHEV}</summary><div class="in">
      <div class="field"><label for="${id('msg')}">${t('Tipo de mensagem')}</label><select id="${id('msg')}"></select><span class="note" id="${id('msgNote')}"></span></div>
      <div class="field" id="${id('numField')}"><label for="${id('num')}" id="${id('numLabel')}"></label><input id="${id('num')}" type="number"><span class="note" id="${id('numNote')}"></span></div>
      <div class="field" id="${id('chField')}"><label for="${id('chan')}">${t('Canal MIDI')}</label><select id="${id('chan')}"></select></div>
    </div></details>`;
  $(id('pick')).onclick = () => openFns(part);
  $(id('msg')).onchange = e => {
    if (e.target.value === 'off') return assignTo(part, {...NO_FN, ch: undefined, m: 0, n: NO_CLICK});
    const o = target(part), m = +e.target.value, was = isMackie(o), now = isMackie({k: o.k, m}), v = {m};
    if (o.m === 'off') v.n = now ? 94 : 60;
    else if (o.k === 'TURN') { if (now) v.n = S.enc + 1; else if (was) v.n = S.enc ? 16 + S.enc : 1; }
    else if (o.k === 'SLIDER') { if (now) v.n = Math.max(1, Math.min(9, o.n)); }
    else if (now && !was) v.n = 94;
    assignTo(part, {...v, ...((was || now) && NO_FN)});
  };
  $(id('num')).onchange = e => {
    const o = target(part), n = Math.max(+e.target.min, Math.min(+e.target.max, Math.round(+e.target.value || 0)));
    e.target.value = n; assignTo(part, {n, ...(isMackie(o) && NO_FN)});
  };
  $(id('chan')).onchange = e => assignTo(part, {ch: +e.target.value || undefined});
}
// ajustes MIDI do controle: fechados na primeira visita; depois, como a pessoa deixou
$('midi-ctl').open = store.get('crab-midi') === '1';
$('midi-ctl').ontoggle = () => store.set('crab-midi', $('midi-ctl').open ? '1' : '0');

function block(part, o) {
  const $$ = k => $(`${k}-${part}`), pad = o.k === 'PAD', turning = o.k === 'TURN', off = o.m === 'off', mk = !off && isMackie(o), fader = mk && (o.k === 'SLIDER' || o.m === 4), pan = turning && o.m === 3;
  $$('does').textContent = off ? t('Nada') : does(o); $$('tech').textContent = off ? '' : tech(o);
  $$('msg').innerHTML = options(pad
    ? [...(part === 'c' ? [['off', 'Nada']] : []), [0, 'Toca uma nota (nota MIDI)'], [1, 'Liga enquanto aperta (CC)'], [3, 'Alterna a cada toque (CC)'], [2, 'Logic e Ableton (Mackie)']]
    : turning ? [[0, 'Controla um valor (CC absoluto)'], [1, 'Soma e diminui (CC relativo)'], [4, 'Move um fader (Mackie)'], [3, 'Pan da faixa (V-Pot do Mackie)'], [2, 'Anda na música (jog do Mackie)']]
    : [[0, 'Controla um valor (CC)'], [2, 'Logic e Ableton (Mackie)']]);
  $$('msg').value = o.m || 0;
  $$('numField').hidden = off || turning && o.m === 2; $$('chField').hidden = off || mk;
  $$('numLabel').textContent = t(fader ? 'Fader (1 a 8; 9 = master)' : pan ? 'Faixa (1 a 8)' : mk ? 'Botão Mackie (nota)' : pad && !o.m ? 'Nota MIDI' : 'Número do CC');
  $$('num').min = fader || pan ? 1 : 0; $$('num').max = fader ? 9 : pan ? 8 : 127; if (!off) setVal($$('num'), o.n);
  $$('numNote').textContent = off || pan ? '' : fader ? (o.n === 9 ? t('Volume master') : t('Volume da faixa {0} do banco atual', o.n))
    : mk ? mackieName(o.n) : pad && !o.m ? note(o.n) + t(' · 36 é o bumbo na maioria dos apps') : t('Ex.: 7 volume, 1 modulação, 74 filtro');
  $$('msgNote').textContent = off ? '' : mk ? t('Funciona sem mapear nada, depois de ligar o Mackie Control na DAW. Veja em Como ligar, na barra.')
    : turning ? t(o.m === 1 ? 'Manda 1 a 63 para um lado e 65 a 127 para o outro (no "MIDI learn", escolha Relative / Signed Bit).' : 'Cada passo soma ou tira 2 do valor.')
    : o.m === 3 ? t('Um toque manda 127 e o seguinte manda 0. O botão fica aceso enquanto está ligado. Precisa da versão atual do firmware na placa.')
    : o.m === 1 ? t('Bom para ligar e desligar efeitos com o "MIDI learn".') : '';
  $$('chan').innerHTML = `<option value="0">${t('O da tela ({0})', S.d.ch)}</option>` + Array.from({length: 16}, (_, i) => `<option value="${i + 1}">${t('Canal {0}', i + 1)}</option>`).join('');
  $$('chan').value = o.ch || 0;
}
function encoderPanel() {
  const split = encOf(S.d, S.enc).m === 5;
  $('eTitle').textContent = encName(S.enc);
  for (const b of document.querySelectorAll('[data-turn]')) b.setAttribute('aria-pressed', (b.dataset.turn === '5') === split);
  $('fn-turn').hidden = split; $('fn-l').hidden = $('fn-r').hidden = !split;
  for (const part of ['turn', 'l', 'r', 'c']) { const o = target(part); if (o) block(part, o); }
}
for (const b of document.querySelectorAll('[data-turn]')) b.onclick = () => {
  const m = +b.dataset.turn, e = encOf(S.d, S.enc);
  if ((e.m === 5) !== (m === 5)) setEnc(S.enc, 'turn', {m, ...(m ? NO_FN : {n: S.enc ? 16 + S.enc : 1}), ch: undefined});
};

// escolher uma função pelo nome, filtrando por programa
let fnPart = 'ctl', fnSrc = store.get('crab-fonte');
function openFns(part) {
  fnPart = part;
  const f = functionOf(S.d, target(part)), list = functionsFor(target(part).k);
  if (f) fnSrc = f.src;
  if (!SOURCES.includes(fnSrc) || !list.some(x => x.src === fnSrc)) fnSrc = '';
  $('fnTitle').textContent = part === 'ctl' ? t('O que "{0}" faz', nameOf(cur())) : `${encName(S.enc)}: ${$('fnT-' + part).textContent.toLowerCase()}`;
  $('fnSearch').value = ''; fnList(); $('fns').showModal(); $('fnSearch').focus();
}
function fnList() {
  const o = target(fnPart), now = functionOf(S.d, o)?.id ?? (isMackie(o) ? 'n' + o.n : ''), all = functionsFor(o.k), q = norm($('fnSearch').value.trim());
  const chip = (src, name) => `<button type="button" data-src="${esc(src)}" aria-pressed="${src === fnSrc}">${esc(name)}</button>`;
  $('fnCats').innerHTML = chip('', t('Todos')) + SOURCES.filter(s => all.some(f => f.src === s)).map(s => chip(s, s)).join('') + `<button type="button" data-custom>${t('Custom')}</button>`;
  const subs = new Map();
  for (const f of all) if ((!fnSrc || f.src === fnSrc) && q.split(/\s+/).every(w => norm(`${f.name} ${f.src} ${f.sub}`).includes(w))) subs.set(f.sub, [...(subs.get(f.sub) || []), f]);
  $('fnGrid').innerHTML = [...subs].map(([sub, list]) => `<h3>${esc(sub)}</h3><div class="fg">${list.map(f => `<button type="button" class="fi" data-fn="${f.id}" aria-pressed="${f.id === now}">${f.i ? iconImg(f.i) : '<i></i>'}<span>${esc(f.name)}</span></button>`).join('')}</div>`).join('')
    || `<p class="empty">${t('Nenhuma função com esse nome. Tente outro programa, ou use Custom para escolher a mensagem MIDI.')}</p>`;
}
$('fnSearch').oninput = fnList;
$('fnCats').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('custom' in b.dataset) {   // na mão: solta da função pronta e abre os ajustes MIDI
    $('fns').close();
    if (target(fnPart).m !== 'off') assignTo(fnPart, {f: '', p: undefined, pl: undefined});
    $('midi-' + fnPart).open = true; $('msg-' + fnPart).focus();
    return;
  }
  fnSrc = b.dataset.src; store.set('crab-fonte', fnSrc); fnList();
  [...$('fnCats').children].find(x => x.dataset.src === fnSrc)?.focus();
};
$('fnGrid').onclick = e => {
  const b = e.target.closest('[data-fn]'); if (!b) return;
  const o = target(fnPart), f = functionsFor(o.k).find(x => x.id === b.dataset.fn), {v, moved, ch, clash} = assign(S.d, f, o.k, fnPart === 'ctl' ? 'a' + S.sel : 'e' + S.enc + fnPart);
  $('fns').close();
  assignTo(fnPart, fnPart === 'ctl' ? {...v, l: ascii(f.l), i: f.i} : v);
  if (moved) toast(t('"{0}" vai usar o canal {1}, para não se misturar com outro controle no canal {2}.', f.name, ch, moved), {undo: true});
  else if (clash) toast(t('Esta tela tem controles no canal 1, o mesmo do Mackie Control. Para um não acionar o outro, mude o canal da tela.'));
  $('pick-' + fnPart).focus();
};
$('fnClose').onclick = () => $('fns').close();
$('fns').onclick = e => { if (e.target === $('fns')) $('fns').close(); };

// tela
$('title').onclick = () => { closeDrawer(false); select(-1); if (matchMedia('(min-width:861px)').matches) $('sname').select(); };
$('sname').oninput = e => { const n = ascii(e.target.value); change(d => { d.name = n; }, {group: 'tela', keepPreset: true}); };
$('sname').onchange = e => { e.target.value = S.d.name; };
$('ch').onchange = e => { const c = Math.max(1, Math.min(16, Math.round(+e.target.value || 1))); e.target.value = c; change(d => { d.ch = c; }); };
for (const b of document.querySelectorAll('[data-pos]')) b.onclick = () => { if (b.dataset.pos !== S.d.o) turn(); };

// ---------- ícones ----------
const iconImg = id => `<svg viewBox="0 0 32 32" aria-hidden="true">${iconSVG(id, 16, 16, 26, 'currentColor')}</svg>`;
let icCat = 'todos';
function iconGrid() {
  const q = norm($('icSearch').value.trim()), now = cur()?.i || '';
  const match = ic => (icCat === 'todos' || ic.cat === icCat) && (!q || norm(ic.name + ' ' + ic.tags + ' ' + ic.id).includes(q));
  const btn = (id, name, svg) => `<button class="ic" data-id="${id}" aria-pressed="${id === now}">${svg}${name}</button>`;
  let html = q || icCat !== 'todos' ? '' : `<div class="g">${btn('', t('Sem ícone'), '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="2"/><line x1="8" y1="24" x2="24" y2="8" stroke="currentColor" stroke-width="2"/></svg>')}</div>`;
  for (const c of ICONS.categories) {
    const list = ICONS.icons.filter(ic => ic.cat === c.id && match(ic));
    if (list.length) html += `<h3>${c.name}</h3><div class="g">${list.map(ic => btn(ic.id, ic.name, iconImg(ic.id))).join('')}</div>`;
  }
  $('icGrid').innerHTML = html || `<p class="empty">${t('Nenhum ícone com esse nome. Tente outra palavra, como "tocar" ou "bateria".')}</p>`;
  for (const b of $('icGrid').querySelectorAll('.ic')) b.onclick = () => { change(() => { cur().i = b.dataset.id; }); $('icons').close(); };
}
$('icCats').innerHTML = [{id: 'todos', name: t('Todos')}, ...ICONS.categories].map(c => `<button data-cat="${c.id}" aria-pressed="${c.id === 'todos'}">${c.name}</button>`).join('');
for (const b of $('icCats').children) b.onclick = () => { icCat = b.dataset.cat; for (const x of $('icCats').children) x.setAttribute('aria-pressed', x === b); iconGrid(); };
$('icSearch').oninput = iconGrid;
$('icOpen').onclick = () => { $('icSearch').value = ''; iconGrid(); $('icons').showModal(); $('icSearch').focus(); };
$('icClose').onclick = () => $('icons').close();
$('icons').onclick = e => { if (e.target === $('icons')) $('icons').close(); };

// ---------- gavetas ----------
let drawer = null, opener = null;
const FILL = {modelos: models, temas: themes, ligar: () => {}, placa: () => {}, mais: layoutH};
function openDrawer(id, from) {
  closeDrawer(false); hideToast();
  drawer = id; opener = from; $(id).hidden = false; FILL[id]();
  document.querySelector(`[data-open="${id}"]`).setAttribute('aria-expanded', true);
  $(id).querySelector('.db').scrollTop = 0; $(id + 'T').focus({preventScroll: true});
}
function closeDrawer(back = true) {
  if (!drawer) return;
  $(drawer).hidden = true; document.querySelector(`[data-open="${drawer}"]`).setAttribute('aria-expanded', false);
  drawer = null; if (back) opener?.focus({preventScroll: true});
}
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => drawer === b.dataset.open ? closeDrawer() : openDrawer(b.dataset.open, b);
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => closeDrawer();

const card = (id, name, desc, on, svg) => `<button type="button" class="pc" data-id="${id}" title="${esc(desc)}" aria-pressed="${on}"><span class="th">${svg}</span>${esc(name)}</button>`;
const GROUPS = [['Programas de música', p => p.daw || p.id === 'daw'], ['Tocar', p => !p.plug && !p.daw && p.id !== 'daw'], ['Plugins', p => p.plug]];
function models() {
  const q = norm($('find').value.trim());
  const html = GROUPS.map(([name, test]) => {
    const list = PRESETS.filter(p => test(p) && (!q || norm(`${p.name} ${p.id} ${p.map || ''} ${p.desc}`).includes(q)));
    return list.length ? `<h3>${t(name)}</h3><div class="gal">${list.map(p => card(p.id, p.name, p.desc, p.id === S.presetId, previewSVG({...p, t: S.d.t}, t('Prévia do preset {0}', p.name)))).join('')}</div>` : '';
  }).join('');
  $('presets').innerHTML = html || `<p class="empty">${t('Nenhum modelo com esse nome.')}</p>`;
}
$('find').oninput = models;
$('presets').onclick = e => {
  const b = e.target.closest('.pc'); if (!b) return;
  const p = PRESETS.find(x => x.id === b.dataset.id);
  usePreset(p); closeDrawer(); toast(t('Tela trocada por "{0}".', p.name), {undo: true});
};
// temas: a tela atual em cada um, com um botão aceso para mostrar a cor do toque; a gaveta fica aberta para comparar
function themes() {
  const focus = document.activeElement?.closest('#themes .pc')?.dataset.id, lit = S.d.a.findIndex(o => o.k === 'PAD');
  $('themes').innerHTML = THEMES.map(x => card(x.id, x.name, x.desc, x.id === S.d.t, previewSVG({...S.d, t: x.id}, t('Prévia do tema'), {active: lit}))).join('');
  if (focus) $('themes').querySelector(`[data-id="${focus}"]`).focus({preventScroll: true});
}
$('themes').onclick = e => { const b = e.target.closest('.pc'); if (b) change(d => { d.t = b.dataset.id; }, {keepPreset: true}); };

function layoutH() {
  $('out').value = '// ' + t('Gerado pelo criador de tela. Tela: 320 x 240.') + '\n#pragma once\nenum Kind { PAD, SLIDER };\n' +
    'struct Widget { Kind kind; int x, y, w, h, num; const char* label; };\nconst int MIDI_CHANNEL = ' + S.d.ch + ';\nconst Widget WIDGETS[] = {\n' +
    S.d.a.filter(o => o.k !== 'VISOR').map(o => `  {${o.k}, ${o.x}, ${o.y}, ${o.w}, ${o.h}, ${o.n}, ${JSON.stringify(ascii(o.l))}},`).join('\n') + '\n};\n';
}
$('cp').onclick = async () => { try { await navigator.clipboard.writeText($('out').value); $('cp').textContent = t('Copiado'); } catch (e) { $('out').select(); } };

// ---------- avisos ----------
let toastTimer = 0;
function toast(text, {undo: u = false, help = false, cls = ''} = {}) {
  clearTimeout(toastTimer);
  $('toast').className = 'toast ' + cls; $('toastText').textContent = text; $('toast').hidden = false; say(text);
  const b = $('toastAct');
  b.hidden = !u && !help; b.textContent = u ? t('Desfazer') : t('Como ligar');
  b.onclick = () => { hideToast(); if (u) doUndo(); else openDrawer('ligar', $('helpBtn')); };
  if (u) toastTimer = setTimeout(hideToast, 8000);   // o Desfazer da barra continua lá
}
function hideToast() {
  if ($('toast').hidden) return;
  const had = $('toast').contains(document.activeElement);
  $('toast').hidden = true; if (had) $('title').focus({preventScroll: true});
}
$('toastX').onclick = hideToast;
function ask(text, yes) {
  $('askText').textContent = text; $('askYes').textContent = yes; $('ask').returnValue = '';
  $('ask').showModal(); $('askNo').focus();
  return new Promise(r => { $('ask').onclose = () => r($('ask').returnValue === 'sim'); });
}
$('askYes').onclick = () => $('ask').close('sim');
$('askNo').onclick = () => $('ask').close('');

// ---------- desfazer, refazer e teclado ----------
const doUndo = () => { if (undo()) { hideToast(); say(t('Desfeito')); } };
const doRedo = () => { if (redo()) { hideToast(); say(t('Refeito')); } };
$('undo').onclick = doUndo; $('redo').onclick = doRedo;
$('kUndo').textContent = MAC ? '⌘ Z' : 'Ctrl Z'; $('kRedo').textContent = MAC ? '⇧ ⌘ Z' : 'Ctrl Y'; $('kDup').textContent = MAC ? '⌘ D' : 'Ctrl D'; $('kAll').textContent = MAC ? '⌘ A' : 'Ctrl A';
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') {
    if (drawer) closeDrawer(); else if (!$('toast').hidden) hideToast(); else if (picked().length || S.enc >= 0) { select(-1); $('title').focus({preventScroll: true}); }
    return;
  }
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  if (e.target.matches('input,textarea')) return;   // no campo de texto, vale o desfazer do navegador
  const k = e.key.toLowerCase();
  if (k === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
  if (k === 'a') { e.preventDefault(); selectAll(S.d.a.map((_, i) => i)); widgets()[0]?.focus({preventScroll: true}); }
  if (k === 'y' && !MAC) { e.preventDefault(); doRedo(); }
});

// ---------- mapa MIDI do plugin ----------
// baixa pelo botão, ou junto com o envio da tela se mudou desde o último download
let lastMap = '';
function getMap() {
  const maps = midiMaps(S.d);
  maps.forEach(({plugin, xml}, i) => setTimeout(() => {   // um arquivo por plugin, com uma pausa para o navegador aceitar todos
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([xml], {type: 'application/xml'}));
    a.href = url; a.download = `Crab ${plugin}.xml`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, i * 400));
  if (maps.length) lastMap = JSON.stringify(maps);
  return maps.length > 0;
}
$('mapGet').onclick = () => { if (!getMap()) toast(t('Nenhum controle desta tela está ligado ao plugin.')); };

// ---------- placa ----------
const supported = Board.supported();
$('boardOk').hidden = !supported; $('boardNo').hidden = supported;
async function busy(btn, label, fn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = label;
  try { await fn(); } catch (e) { if (e.name !== 'NotFoundError') toast(e.message, {cls: 'err'}); }   // NotFoundError: fechou a lista de portas
  finally { btn.disabled = false; btn.textContent = old; }
}
let board = null;   // última leitura da placa: {cur, slots: [{slot, name}]}
const slotName = i => board?.slots.find(x => x.slot === i)?.name;
function drawBoard() {
  const v = $('slot').value;
  $('slot').innerHTML = Array.from({length: 8}, (_, i) => `<option value="${i}">${t('Aba {0}', i + 1)}${board ? ' · ' + esc(slotName(i) ?? t('vazia')) : ''}</option>`).join('');
  $('slot').value = v || (board ? board.cur : 0);
  drawTabs();
  const ul = $('slots'); ul.hidden = !board; if (!board) return;
  ul.innerHTML = board.slots.map(s => `<li><div class="n"><span>${s.slot + 1}</span><b>${esc(s.name)}</b>${s.slot === board.cur ? `<span class="cur">${t('na tela')}</span>` : ''}</div>
    <div class="acts"><button type="button" class="b" data-load="${s.slot}">${t('Editar aqui')}</button>${s.slot === board.cur ? '' : `<button type="button" class="b" data-use="${s.slot}">${t('Mostrar')}</button>`}<button type="button" class="b del" data-del="${s.slot}" aria-label="${t('Apagar a tela {0}', s.slot + 1)}">${t('Apagar')}</button></div></li>`).join('');
}
// abas no alto da tela: as da placa, se já foi lida, com a tela atual no lugar escolhido
function drawTabs() {
  const at = +$('slot').value || 0, mine = S.d.name || ascii(t('Minha tela'));
  const list = board ? Array.from({length: 8}, (_, i) => i === at ? mine : slotName(i)).map((n, i) => [n, i === at]).filter(x => x[0] !== undefined) : [[mine, true]];
  $('abas').innerHTML = list.map(([n, on]) => `<span class="${on ? 'on' : ''}">${esc(n)}</span>`).join('');
}
$('slot').onchange = drawTabs;
$('slots').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.load) busy(b, t('Lendo...'), async () => {
    const n = +b.dataset.load, l = await withBoard(x => x.getLayout(n));
    useLayout(restore(l)); $('slot').value = n; drawTabs(); closeDrawer();
    toast(t('Tela da aba {0} carregada.', n + 1), {undo: true, cls: 'ok'});
  });
  if (b.dataset.use) busy(b, '...', async () => {
    board = await withBoard(async x => { await x.useSlot(+b.dataset.use); return x.list(); });
    drawBoard(); toast(t('Pronto, a placa está mostrando essa tela.'), {cls: 'ok'});
  });
  if (b.dataset.del) {
    const n = +b.dataset.del;
    if (!await ask(t('Apagar a tela {0} da placa? Isso não pode ser desfeito.', n + 1), t('Apagar'))) return;
    busy(b, '...', async () => {
      board = await withBoard(async x => { await x.deleteSlot(n); return x.list(); });
      drawBoard(); toast(t('Tela apagada.'), {cls: 'ok'});
    });
  }
};
$('list').onclick = () => busy($('list'), t('Lendo...'), async () => {
  await withBoard(async b => { board = await b.list(); if (b.encoders > 1) $('quick').value = await b.quickAccess(); });
  drawBoard();
});
$('send').onclick = () => {
  if (!supported) { openDrawer('placa', $('send')); return; }
  if (!S.d.a.length) return toast(t('A tela está vazia. Adicione pelo menos um controle para enviar.'), {cls: 'err'});
  return busy($('send'), t('Enviando...'), async () => {
    const slot = +$('slot').value, layout = structuredClone(S.d), name = ascii(layout.name || '') || ascii(t('Minha tela'));
    const put = async b => { const n = await b.sendLayout(layout, slot); board = await b.list(); return n; };
    // lê a placa antes: uma tela com outro nome só é substituída se a pessoa confirmar
    let n = await withBoard(async b => {
      board = await b.list();
      const there = slotName(slot);
      return there !== undefined && there !== name ? null : put(b);
    });
    drawBoard();
    if (n === null) {
      if (!await ask(t('A aba {0} já tem a tela "{1}". Substituir por "{2}"?', slot + 1, slotName(slot), name), t('Substituir'))) return;
      n = await withBoard(put);
      drawBoard();
    }
    const map = JSON.stringify(midiMaps(S.d)) !== lastMap && getMap();
    toast(t('Pronto! A tela "{0}", com {1} controles, está na aba {2} e já aparece na Crab Touch.', name, n, slot + 1)
      + (map ? ' ' + t('O mapa MIDI foi baixado: importe no plugin.') : ''), {cls: 'ok', help: !$('helpBtn').hidden});
  });
};
$('quickSave').onclick = () => busy($('quickSave'), t('Salvando...'), async () => {
  await withBoard(b => b.quickAccess(+$('quick').value));
  toast(t('Pronto! O quick access agora abre o MIDI Learn do {0}.', $('quick').selectedOptions[0].textContent), {cls: 'ok'});
});

// ---------- teclado do celular ----------
// com ele aberto sobra pouca altura: a página encolhe e mostra só a tela e o campo
const vv = window.visualViewport;
function viewport() {
  const narrow = matchMedia('(max-width:860px)').matches;
  document.body.style.setProperty('--vh', vv.height + 'px');
  const typing = narrow && vv.height < 560 && document.activeElement?.matches('.insp input');
  document.body.classList.toggle('typing', !!typing);
  if (typing) { scrollTo(0, 0); document.activeElement.scrollIntoView({block: 'nearest'}); }
}
if (vv) { vv.addEventListener('resize', viewport); document.addEventListener('focusin', viewport); document.addEventListener('focusout', viewport); viewport(); }

// ---------- tudo junto ----------
function draw() {
  $('titleName').textContent = S.d.name || ascii(t('Minha tela'));
  $('undo').disabled = !canUndo(); $('redo').disabled = !canRedo();
  const mackie = usesMackie(S.d), plug = pluginsOf(S.d);
  $('helpBtn').hidden = !mackie && !plug.map && !plug.learn;
  $('dawPanel').hidden = !mackie; $('plugPanel').hidden = !plug.map && !plug.learn; $('mapHelp').hidden = !plug.map; $('learnHelp').hidden = !plug.learn;
  if (drawer === 'ligar' && $('helpBtn').hidden) closeDrawer(false);
  drawStage(); inspector();
  if (drawer && drawer !== 'ligar' && drawer !== 'placa') FILL[drawer]();
}
start(params);
onChange(draw);
drawBoard();
draw();
