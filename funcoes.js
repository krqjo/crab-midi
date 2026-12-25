// Funções prontas do criador de tela: o que um botão, slider ou encoder pode fazer em cada programa, pelo nome.
// Logic e Ableton usam o Mackie Control; os plugins vêm dos presets de crab.js, com o canal e o número de cada um.
import {PRESETS, ascii, encOf, NO_CLICK, MK_BOTH, MK_LOGIC, MK_ABLETON} from './crab.js?v=f5b70ceb';
const T = (s, ...a) => globalThis.t ? globalThis.t(s, ...a) : s;

// Função: {id, src: filtro, sub: título do grupo, from: programa, name, l: rótulo, i: ícone, kind: 'button'|'value'|'pan'|'jog', m, n, ch, p, pl, learn}
//   p e pl = parâmetros e plugin do mapa MIDI pronto; learn = precisa do MIDI learn uma vez
export const FUNCTIONS = [];
const ICON = {91: 'voltar', 92: 'avancar', 93: 'stop', 94: 'play', 95: 'rec', 86: 'loop', 46: 'esquerda', 47: 'direita', 48: 'esquerda', 49: 'direita', 96: 'cima', 97: 'baixo', 98: 'esquerda', 99: 'direita'};
const SHORT = {46: 'Banco -', 47: 'Banco +', 48: 'Faixa -', 49: 'Faixa +', 98: 'Esquerda', 99: 'Direita', 96: 'Cima', 97: 'Baixo'};
const DAWS = [
  ['logic', 'Logic Pro', MK_LOGIC, {80: 'salvar', 81: 'desfazer', 84: 'marcador', 89: 'metronomo', 90: 'solo'}, [94, 93, 95, 91, 92, 86, 89, 81, 80]],
  ['ableton', 'Ableton Live', MK_ABLETON, {76: 'desfazer', 79: 'refazer', 82: 'marcador', 84: 'marcador', 85: 'marcador', 89: 'inicio', 90: 'fim'}, [94, 93, 95, 91, 92, 86, 89, 76, 79]],
];
const range = n => Array.from({length: n}, (_, i) => i + 1);
for (const [id, src, own, icons, first] of DAWS) {
  const names = {...MK_BOTH, ...own}, all = Object.keys(names).map(Number), add = o => FUNCTIONS.push({src, from: src, sub: src, i: '', ...o, id: id + '/' + o.id});
  for (const n of [...first, ...all.filter(n => !first.includes(n))]) {
    const name = T(names[n]);
    add({id: 'n' + n, kind: 'button', name, l: ascii(SHORT[n] ? T(SHORT[n]) : name.replace(/^.*: | \(.*$/g, '')), i: icons[n] || ICON[n] || '', m: 2, n});
  }
  add({id: 'jog', kind: 'jog', name: T('Anda na música'), l: '', m: 2, n: 0});
  add({id: 'f9', kind: 'value', name: T('Volume master'), l: 'Master', i: 'volume', m: 2, n: 9});
  for (const k of range(8)) add({id: 'f' + k, kind: 'value', name: T('Volume da faixa {0}', k), l: 'Vol ' + k, m: 2, n: k});
  for (const k of range(8)) add({id: 'pan' + k, kind: 'pan', name: T('Pan da faixa {0}', k), l: 'Pan ' + k, m: 3, n: k});
  const strip = [[16, 'Mudo da faixa {0}', 'Mudo {0}', 'mudo'], [8, 'Solo da faixa {0}', 'Solo {0}', 'solo'], [0, 'Armar gravação da faixa {0}', 'Armar {0}', 'rec'], [24, 'Selecionar a faixa {0}', 'Faixa {0}', 'faixa']];
  for (const [base, name, l, i] of strip) for (const k of range(8)) add({id: 'n' + (base + k - 1), kind: 'button', sub: src + ' · ' + T('faixas'), name: T(name, k), l: ascii(T(l, k)), i, m: 2, n: base + k - 1});
}
const BRAND = [[/^neural/, 'Neural DSP'], [/^uad/, 'UAD'], [/^amplitube/, 'AmpliTube'], [/^ssl/, 'SSL'], [/^pro-/, 'FabFilter'], [/^valhalla/, 'Valhalla'], [/^(decapitator|echoboy)/, 'Soundtoys']];
for (const p of PRESETS) {
  if (!p.plug && p.id !== 'bateria' && p.id !== 'daw') continue;
  p.a.forEach((o, i) => FUNCTIONS.push({
    id: p.id + '/' + i, src: BRAND.find(b => b[0].test(p.id))?.[1] || p.name, sub: p.name, from: p.name, kind: o.k === 'PAD' ? 'button' : 'value',
    name: o.l || T({voltar: 'Voltar', play: 'Tocar', stop: 'Parar', rec: 'Gravar'}[o.i] || p.name), l: o.l, i: o.i, m: o.m || 0, n: o.n, ch: p.ch,
    ...(o.p && {p: o.p, pl: p.map}), learn: p.id !== 'bateria' && !o.p, preset: p.id,
  }));
}
// Filtros, na ordem dos presets; Bateria e Outros apps por último
export const SOURCES = [...new Set(FUNCTIONS.map(f => f.src))].sort((a, b) => late(a) - late(b));
function late(src) { return PRESETS.some(p => !p.plug && !p.daw && p.name === src) ? 1 : 0; }

// Funções que servem para um botão (PAD), um slider (SLIDER) ou o giro de um encoder (TURN)
export const functionsFor = k => FUNCTIONS.filter(f => k === 'PAD' ? f.kind === 'button' : k === 'SLIDER' ? f.kind === 'value' : f.kind !== 'button');

// ---------- o que a tela usa ----------
// Todos os pontos da tela que mandam MIDI: controles e partes dos encoders. ref diz qual é ('a3', 'e0turn'...)
export function uses(layout) {
  const list = layout.a.filter(o => o.k !== 'VISOR').map(o => ({...o, ref: 'a' + layout.a.indexOf(o)}));
  for (let i = 0; i < 3; i++) for (const part of ['turn', 'r', 'l', 'c']) { const o = encPart(layout, i, part); if (o) list.push({...o, ref: 'e' + i + part}); }
  return list;
}
// Uma parte do encoder na forma de um controle: o giro (turn), ou um botão: para a direita (r), para a esquerda (l) e o clique (c).
// null = parte que não está em uso
export function encPart(layout, i, part) {
  const e = encOf(layout, i);
  if (part === 'turn') return e.m === 5 ? null : {k: 'TURN', m: e.m, n: e.n, ch: e.ch, p: e.p, pl: e.pl, f: e.f};
  if (part !== 'c' && e.m !== 5 || part === 'c' && e.c.n >= NO_CLICK) return null;
  return {k: 'PAD', ...e[part]};
}
export const isMackie = o => o.k === 'TURN' ? o.m >= 2 : o.m === 2;
const type = o => o.k === 'PAD' && !o.m ? 'nota' : 'cc';
const chOf = (layout, o) => isMackie(o) ? 1 : o.ch || layout.ch;

// A função pronta de um controle, ou null. f guarda a escolha ('' = custom); sem ela, vale o que os presets de plugin trazem
export function functionOf(layout, o) {
  if (o.f !== undefined) return FUNCTIONS.find(f => f.id === o.f) || null;
  if (o.p) return FUNCTIONS.find(f => f.pl === (o.pl || layout.map) && String(f.p) === String(o.p)) || null;
  if (!layout.plug || layout.map || isMackie(o)) return null;
  return FUNCTIONS.find(f => f.learn && f.ch === chOf(layout, o) && f.n === o.n && (f.kind === 'button') === (o.k === 'PAD') && f.preset !== 'daw') || null;
}
// Ajustes para um controle fazer a função f. Se o número já estiver em uso no canal dela, usa um canal livre (moved = o que era)
export function assign(layout, f, k, ref) {
  const v = {m: f.m, n: f.n, f: f.id, p: f.p, pl: f.pl, ch: undefined};
  if (k === 'TURN' && f.kind === 'value' && f.m === 2) v.m = 4;   // fader do Mackie, no giro
  const probe = {k, ...v}, others = uses(layout).filter(o => o.ref !== ref);
  if (isMackie(probe)) return {v, clash: others.some(o => !isMackie(o) && chOf(layout, o) === 1)};
  const mackie = others.some(isMackie) || layout.a.some(o => o.k === 'VISOR');
  const taken = ch => ch === 1 && mackie || others.some(o => !isMackie(o) && chOf(layout, o) === ch && type(o) === type(probe) && o.n === f.n && functionOf(layout, o)?.id !== f.id);
  let ch = f.ch;
  if (taken(ch)) ch = range(16).reverse().find(c => !taken(c)) || f.ch;
  if (ch !== layout.ch) v.ch = ch;
  return {v, moved: ch !== f.ch ? f.ch : 0, ch};
}
export const pluginsOf = layout => {
  const list = uses(layout);
  return {map: !!layout.map || list.some(o => o.pl), learn: !!layout.plug && !layout.map || list.some(o => functionOf(layout, o)?.learn)};
};

// ---------- mapa MIDI dos plugins ----------
// XML da Neural DSP, um por plugin, feito da tela como ela está agora: vale para CC, nota e canal trocados no editor.
// Só entram os controles com p; o canal do arquivo conta a partir de 0.
export function midiMaps(layout) {
  const maps = {};
  for (const o of uses(layout)) {
    const plugin = o.pl || layout.map;
    if (!o.p || !plugin || isMackie(o) || o.k === 'TURN' && o.m) continue;
    const kind = o.k !== 'PAD' || o.m === 3 ? 'cc_absolute' : o.m === 1 ? 'cc_toggle' : 'note_toggle';
    for (const p of o.p) (maps[plugin] ||= []).push(`    <routing type="${kind}" target="${p}" midiChannel="${chOf(layout, o) - 1}" data1="${o.n}" data2="0" value="0.0" enabled="1"/>\n`);
  }
  return Object.entries(maps).map(([plugin, rows]) => ({plugin, xml: `<?xml version="1.0" encoding="UTF-8"?>\n\n<midi>\n  <routings>\n${rows.join('')}  </routings>\n</midi>\n`}));
}
// A placa não guarda as funções nem o mapa: numa tela lida dela, eles voltam pelo nome da tela ou do controle, e pelo CC ou nota.
export function restore(layout) {
  const p = PRESETS.find(x => x.plug && ascii(x.name) === layout.name);
  if (p) { layout.plug = 1; if (p.map) layout.map = p.map; }
  for (const o of layout.a) {
    const s = p?.a.find(x => x.k === o.k && x.n === o.n);
    if (s) { if (s.p) o.p = s.p; continue; }
    if (o.k === 'VISOR' || isMackie(o) || !o.l) continue;
    const f = FUNCTIONS.find(f => f.preset !== 'bateria' && (f.kind === 'button') === (o.k === 'PAD') && f.n === o.n && ascii(f.l) === o.l);
    if (f) Object.assign(o, {f: f.id}, f.p && {p: f.p, pl: f.pl});
  }
  for (let i = 0; i < 3; i++) for (const part of ['turn', 'r', 'l', 'c']) {   // encoder não tem nome: só vale no canal da própria função
    const o = encPart(layout, i, part), e = i ? layout.encs?.[i - 1] : layout.enc;
    if (!o || !e || isMackie(o)) continue;
    const f = FUNCTIONS.find(f => f.p && (f.kind === 'button') === (o.k === 'PAD') && f.n === o.n && f.ch === chOf(layout, o) && type({k: o.k, m: f.m}) === type(o));
    if (f) Object.assign(part === 'turn' ? e : e[part] ||= {...encOf(layout, i)[part]}, {f: f.id, p: f.p, pl: f.pl});
  }
  return layout;
}
