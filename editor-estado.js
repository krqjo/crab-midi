// Estado do criador de tela: a tela que está sendo montada, a seleção e o histórico (desfazer e refazer).
// Aqui não há nada de interface: editor.js desenha a partir de S e muda a tela só por change() ou begin()/end().
import {PRESETS, THEMES, clone, ascii, dims, viewDims, rotate, encOf, ENC_DEFAULT} from './crab.js?v=f5b70ceb';
const t = window.t;
const KEY = 'crab', LIMIT = 100, JOIN_MS = 900;

// d: a tela (formato em crab.js); presetId: o preset sem mudanças, ou null
// sel: controle selecionado (-1 = nenhum); enc: encoder selecionado (-1 = nenhum). Nada selecionado = a própria tela.
// many: dois ou mais controles selecionados juntos (aí sel e enc são -1)
export const S = {d: null, presetId: null, sel: 0, enc: -1, many: []};
export const MAX = 32;   // controles por tela (MAX_ITEMS no firmware)
export const picked = () => S.many.length ? S.many : S.sel >= 0 ? [S.sel] : [];
export function pick(list, enc = -1) { S.many = list.length > 1 ? list : []; S.sel = list.length === 1 ? list[0] : -1; S.enc = enc; }

const past = [], future = [];
let listener = () => {}, open = null, group = null, groupAt = 0;
export const onChange = fn => { listener = fn; };
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

const pack = () => JSON.stringify(S);
const content = s => { const {d, presetId} = JSON.parse(s); return JSON.stringify([d, presetId]); };
const unpack = s => Object.assign(S, JSON.parse(s));
function save() { try { localStorage.setItem(KEY, JSON.stringify(S.d)); } catch (e) {} }
function record(before, g) {
  if (content(before) === content(pack())) return false;   // nada mudou: não vira passo
  const now = Date.now();
  // mudanças seguidas do mesmo tipo (digitar um nome, segurar uma seta) viram um passo só
  if (!(g && g === group && now - groupAt < JOIN_MS && past.length)) { past.push(before); if (past.length > LIMIT) past.shift(); }
  group = g; groupAt = now; future.length = 0;
  return true;
}

// Toda mudança na tela passa por aqui. fn altera S; group junta mudanças seguidas num passo;
// keepPreset: a tela continua sendo o preset escolhido (tema, nome e encoders não contam)
export function change(fn, {group: g = null, keepPreset = false} = {}) {
  const before = pack();
  if (!keepPreset) S.presetId = null;
  fn(S.d);
  record(before, g); save(); listener();
}
// Arrastar: begin() ao apertar, end() ao soltar; no meio, quem arrasta mexe direto em S.d
export function begin() { open = pack(); }
export function end() {
  if (!open) return;
  const before = open; open = null;
  if (content(before) === content(pack())) return;
  S.presetId = null; record(before, null); save(); listener();
}
export function undo() { return step(past, future); }
export function redo() { return step(future, past); }
function step(from, to) {
  if (open || !from.length) return false;
  to.push(pack()); unpack(from.pop()); group = null;
  save(); listener(); return true;
}

// ---------- medidas ----------
const snap = v => Math.round(v / 5) * 5;
export function fit(o, layout = S.d) {
  const [W, H] = dims(layout);
  o.w = Math.max(25, Math.min(W, snap(o.w))); o.h = Math.max(25, Math.min(H, snap(o.h)));
  o.x = Math.max(0, Math.min(W - o.w, snap(o.x))); o.y = Math.max(0, Math.min(H - o.h, snap(o.y)));
}

// ---------- ações sobre a tela ----------
const first = () => pick(S.d.a.length ? [0] : []);
export function usePreset(p) { change(() => { S.d = clone(p, S.d.t); S.presetId = p.id; first(); }); }
export function useLayout(layout) { change(() => { S.d = layout; first(); }); }
export function turn() { change(() => { S.d = rotate(S.d); S.d.a.forEach(o => fit(o)); }); }
// põe controles novos na tela e deixa só eles selecionados; false se não couberem na placa
export function add(list) {
  if (S.d.a.length + list.length > MAX) return false;
  change(d => { list.forEach(o => fit(o)); d.a.push(...list); pick(list.map(o => d.a.indexOf(o))); });
  return true;
}
export function remove() {
  const gone = picked();
  change(d => { const next = Math.min(gone[0], d.a.length - gone.length - 1); d.a = d.a.filter((_, i) => !gone.includes(i)); pick(next >= 0 && gone.length === 1 ? [next] : []); });
}
export function clear() { change(d => { d.a = []; pick([]); }); }
// gira os sliders e visores selecionados, cada um no seu lugar, mantendo o formato que aparece na placa (ela estica o
// desenho). Quem ocupa a tela de ponta a ponta continua ocupando no outro sentido.
export const canSpin = o => o.k !== 'PAD';
export function spin() {
  const list = picked().map(i => S.d.a[i]).filter(canSpin); if (!list.length) return false;
  change(d => {
    const [W, H] = dims(d), [vw, vh] = viewDims(d), k = (vw / W) / (vh / H), tall = o => o.h > o.w * k;
    for (const o of list) {
      const {x, y, w, h} = o, was = tall(o);
      o.w = h >= H ? W : h / k; o.h = w >= W ? H : w * k;
      o.x = x + (w - o.w) / 2; o.y = y + (h - o.h) / 2;
      fit(o);
      for (let n = 0; n < 9 && tall(o) === was; n++) { was ? o.w += 5 : o.h += 5; fit(o); }   // quase quadrado: garante a virada
      if (o.k === 'VISOR') o.m = tall(o) ? 1 : 0;   // o texto acompanha o lado comprido
    }
  });
  return true;
}
// quanto o grupo pode andar sem nenhum controle sair da tela, em passos de 5
export function groupStep(boxes, dx, dy) {
  const [W, H] = dims(S.d), lim = (v, a, b) => Math.max(-a, Math.min(b, snap(v))) || 0;
  return [lim(dx, Math.min(...boxes.map(o => o.x)), W - Math.max(...boxes.map(o => o.x + o.w))), lim(dy, Math.min(...boxes.map(o => o.y)), H - Math.max(...boxes.map(o => o.y + o.h)))];
}
// muda uma parte de um encoder: o giro ('turn'), os lados ('r', 'l') ou o clique ('c'); o resto fica como estava,
// mesmo o que ainda usava o padrão
export function setEnc(i, part, v) {
  change(d => {
    const all = [0, 1, 2].map(k => encOf(d, k));
    Object.assign(part === 'turn' ? all[i] : all[i][part], v);
    d.enc = all[0]; d.encs = all.slice(1);
  }, {keepPreset: true});
}

// ---------- início ----------
// a tela guardada no navegador; ?preset=, ?tema= e ?girar=1 vêm do setup
export function start(params) {
  let d = null;
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.a)) d = v; } catch (e) {}
  const asked = PRESETS.find(p => p.id === params.get('preset'));
  if (asked) { d = clone(asked, params.get('tema') || (d && d.t)); S.presetId = asked.id; }
  if (!d) { d = clone(PRESETS[0]); S.presetId = PRESETS[0].id; }
  if (!THEMES.some(x => x.id === d.t)) d.t = THEMES[0].id;
  if (d.o !== 'P') d.o = 'L';
  if (!d.enc) d.enc = {...ENC_DEFAULT};
  if (d.name === undefined) d.name = ascii(t('Minha tela'));
  d.a.forEach(o => { o.m = o.m || 0; });
  if (params.get('girar') === '1') d = rotate(d);
  S.d = d; first(); save();
}
