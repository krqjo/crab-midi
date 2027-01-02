// Motor da página de backing track: acordes, ritmos, progressões prontas e a banda que toca.
// Sem interface; a página (backing-track.html) só chama o que está em window.Banda.
(function (raiz) {
'use strict';
const { Percussao, Instrumentos, percussao, nota } = raiz.Sons;

// ---------- Acordes: {r: fundamental 0-11, q: tipo, b: baixo 0-11 ou null} ----------
// s e sb guardam '#' ou 'b' quando a pessoa digitou o acidente: vale a grafia dela, até transpor
// tipo: [intervalos, cifra em português, cifra em inglês, outras grafias aceitas]
const TIPOS = {
  M: [[0, 4, 7], '', '', ['maj', 'major']],
  m: [[0, 3, 7], 'm', 'm', ['min', '-']],
  5: [[0, 7], '5', '5', []],
  7: [[0, 4, 7, 10], '7', '7', []],
  m7: [[0, 3, 7, 10], 'm7', 'm7', ['min7', '-7']],
  '7M': [[0, 4, 7, 11], '7M', 'maj7', ['maj7', 'M7', 'Δ', 'Δ7', '7+']],
  m7M: [[0, 3, 7, 11], 'm7M', 'm(maj7)', ['mmaj7', 'mM7', 'm7+']],
  6: [[0, 4, 7, 9], '6', '6', []],
  69: [[0, 4, 7, 9, 14], '6(9)', '6(9)', ['69']],
  m6: [[0, 3, 7, 9], 'm6', 'm6', ['min6', '-6']],
  9: [[0, 4, 7, 10, 14], '9', '9', ['79']],
  m9: [[0, 3, 7, 10, 14], 'm9', 'm9', ['m79', 'min9', '-9']],
  '7M9': [[0, 4, 7, 11, 14], '7M(9)', 'maj9', ['maj9', 'M9', '7M9']],
  13: [[0, 4, 7, 10, 14, 21], '13', '13', ['713']],
  '7b9': [[0, 4, 7, 10, 13], '7(b9)', '7(b9)', ['7b9', '79-']],
  '7#9': [[0, 4, 7, 10, 15], '7(#9)', '7(#9)', ['7#9', '79+']],
  '7#5': [[0, 4, 8, 10], '7(#5)', '7(#5)', ['7#5', '+7', 'aug7', '75+']],
  m7b5: [[0, 3, 6, 10], 'm7(b5)', 'm7(b5)', ['m7b5', 'ø', 'ø7', 'm75-', 'min7b5', '-7b5']],
  dim: [[0, 3, 6, 9], '°', 'dim7', ['dim', 'dim7', 'º', 'º7', '°7', 'o', 'o7']],
  sus4: [[0, 5, 7], 'sus4', 'sus4', ['sus', '4']],
  '7sus4': [[0, 5, 7, 10], '7sus4', '7sus4', ['7sus', '74']],
  add9: [[0, 4, 7, 14], 'add9', 'add9', ['9add']],
  aug: [[0, 4, 8], '+', '+', ['aug', '#5', '5+']],
};
const LETRAS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
const GRAFIA = {};
for (const q in TIPOS) for (const g of [TIPOS[q][1], TIPOS[q][2], q === 'M' ? '' : q, ...TIPOS[q][3]]) GRAFIA[g.replace(/[()\s]/g, '')] = q;
const lerNota = s => { const m = /^([A-Ga-g])([#♯b♭]?)$/.exec(s); return m ? (NATURAL[LETRAS.indexOf(m[1].toUpperCase())] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? 11 : 0)) % 12 : null; };
const sinal = s => /[#♯]/.test(s) ? '#' : /^.[b♭]/.test(s) ? 'b' : undefined;
const ESCRITA = { '#': ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], b: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] };
// "Am7", "F#m7(b5)", "C/E", "D7/9" -> acorde, ou null se não der para entender
function lerAcorde(s) {
  let m = /^([A-Ga-g][#♯b♭]?)(.*)$/.exec(s.trim());
  if (!m) return null;
  const r = lerNota(m[1]); let resto = m[2].replace(/[()\s]/g, '').replace(/♭/g, 'b').replace(/♯/g, '#'), b = null, sb;
  const i = resto.lastIndexOf('/');
  if (i >= 0) { const n = lerNota(resto.slice(i + 1)); if (n !== null) { b = n; sb = sinal(resto.slice(i + 1)); resto = resto.slice(0, i); } resto = resto.replace(/\//g, ''); }
  const q = GRAFIA[resto];
  return q === undefined ? null : { r, q, b: b === r ? null : b, s: sinal(m[1]), sb };
}
const MAX_ACORDES = 8;   // por compasso
// "Dm7 G7 | C7M | %" -> compassos; compasso vazio repete o anterior
function lerCompasso(s) {
  s = s.trim(); if (!s || s === '%') return [];
  const l = s.split(/[\s,]+/).map(lerAcorde);
  return l.includes(null) || l.length > MAX_ACORDES ? null : l;
}
const lerCifra = s => s.split('|').map(lerCompasso);

const TONICAS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], TONICAS_M = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const tonica = (tom, menor) => (menor ? TONICAS_M : TONICAS)[tom];
const GRAU = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6], GRAU_SUS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
// nome da nota como se escreve naquele tom (em Mi bemol, Lá bemol e não Sol sustenido)
function nomeNota(pc, tom, menor, sus) {
  const d = (pc - tom + 12) % 12, l = (LETRAS.indexOf(tonica(tom, menor)[0]) + (sus ? GRAU_SUS : GRAU)[d]) % 7;
  const a = (pc - NATURAL[l] + 18) % 12 - 6;
  if (Math.abs(a) > 1 || (a && [0, 4, 5, 11].includes(pc))) return ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][pc];
  return LETRAS[l] + (a > 0 ? '#' : a < 0 ? 'b' : '');
}
function partes(ac, tom, menor, ing) {
  return [ac.s ? ESCRITA[ac.s][ac.r] : nomeNota(ac.r, tom, menor, ac.q === 'dim' || ac.q === 'm7b5'), TIPOS[ac.q][ing ? 2 : 1], ac.b === null ? '' : '/' + (ac.sb ? ESCRITA[ac.sb][ac.b] : nomeNota(ac.b, tom, menor))];
}
const transpor = (comp, n) => comp.map(c => c.map(a => ({ r: (a.r + n + 12) % 12, q: a.q, b: a.b === null ? null : (a.b + n + 12) % 12 })));
// Em que tempo entra cada acorde do compasso. Os últimos é que se apertam: 3 acordes em 4/4 entram nos
// tempos 1, 3 e 4. Meio tempo, nos ritmos de 3 passos por tempo, cai na colcheia suingada.
const T3 = 1 / 3;
const ENTRA = {
  2: [[0], [0, 1], [0, 1, 1.5], [0, .5, 1, 1.5], [0, .5, 1, 1.5, 1.75], [0, .5, 1, 1.25, 1.5, 1.75], [0, .5, .75, 1, 1.25, 1.5, 1.75], [0, .25, .5, .75, 1, 1.25, 1.5, 1.75]],
  3: [[0], [0, 2], [0, 1, 2], [0, 1, 2, 2.5], [0, 1, 1.5, 2, 2.5], [0, .5, 1, 1.5, 2, 2.5], [0, .5, 1, 1.5, 2, 2 + T3, 2 + 2 * T3], [0, .5, 1, 1 + T3, 1 + 2 * T3, 2, 2 + T3, 2 + 2 * T3]],
  4: [[0], [0, 2], [0, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3, 3.5], [0, 1, 2, 2.5, 3, 3.5], [0, 1, 1.5, 2, 2.5, 3, 3.5], [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]],
};
function efetivo(comp, i) { for (let k = 0; k < comp.length; k++) { const c = comp[(i - k + comp.length) % comp.length]; if (c.length) return c; } return []; }

// ---------- Ritmos ----------
// Passos: X forte, x normal, o fraco, . nada. "tempos" por compasso e "div" passos por tempo.
// Um desenho pode valer 1 ou 2 compassos. harm: o segura, x curto, X curto forte, w curto fraco, - abafa, 1 a 4 uma nota só do acorde.
// baixo: R fundamental, 3 5 6 7 8 graus, g nota fantasma, - abafa; "anda" é walking bass.
// ph é o desenho do primeiro acompanhamento (harm) e ph2 o do segundo (harm2). Uma lista é sorteada a cada compasso. "solto" varia as batidas fracas, como gente tocando.
const E = (nome, familia, bpm, tempos, div, resto) => ({ nome, familia, bpm, tempos, div, kit: 0, ...resto });
const Estilos = {
  rock: E('Rock', 'rock', 120, 4, 4, { harm: 'drive', baixo: 'baixoEletrico', bat: { chimbal: 'X.x.X.x.X.x.X.x.', caixa: '....X.......X...', bumbo: 'X.....x.X.x.....' }, pb: 'R.R.R.R.R.R.R.R.', ph: ['o.....o...o.....', 'o.....o...o...x.'], harm2: 'orgao', ph2: 'o...............' }),
  balada: E('Balada rock', 'rock', 72, 4, 4, { harm: 'limpa', baixo: 'baixoEletrico', bat: { chimbal: 'X.x.X.x.X.x.X.x.', caixa: '....X.......X...', bumbo: 'X.....x.x.......' }, pb: 'R.....R.R...5...', ph: '1.2.3.4.3.2.3.2.', harm2: 'orgao', ph2: 'o...............' }),
  shuffle: E('Shuffle', 'rock', 112, 4, 3, { harm: 'limpa', baixo: 'baixoEletrico', bat: { chimbal: 'X.xX.xX.xX.x', caixa: '...X.....X..', bumbo: 'X....xX....x' }, pb: 'R.R3.35.56.5', ph: ['x..x.xx..x.x', 'x....o...x.x'], harm2: 'orgao', ph2: ['o...........', '...o.....o..'] }),
  swing: E('Swing', 'jazz', 140, 4, 3, { harm: 'jazz', baixo: 'baixoAcustico', bat: { ride: 'x..X.xx..X.x', pe: '...x.....x..', bumbo: 'o..o..o..o..' }, pb: 'anda', ph: ['o....x......', '..x.....o...', '.....o......', 'x.......x...', 'o...........', '..x..x......'], harm2: 'nenhum', ph2: ['o....x......', '........o...', '.....o......'] }),
  baladajazz: E('Balada jazz', 'jazz', 64, 4, 3, { harm: 'jazz', baixo: 'baixoAcustico', bat: { vassoura: 'x..X.ox..X.o', pe: '...x.....x..', bumbo: 'o.....o.....' }, pb: 'R.....5....5', ph: ['o...........', 'o.......o...', 'o.....o.....'], harm2: 'eletrico', ph2: ['......o.....', '............'] }),
  valsa: E('Valsa jazz', 'jazz', 144, 3, 3, { harm: 'jazz', baixo: 'baixoAcustico', bat: { ride: 'X..x.xx..', pe: '...x..x..', bumbo: 'x........' }, pb: ['R.....5..', 'R..3..5..', 'R........'], ph: ['o....x...', '...x..x..', 'o........', '..o......'], harm2: 'nenhum', ph2: ['o........', '...x..x..'] }),
  samba: E('Samba', 'brasil', 96, 2, 4, { harm: 'violao', baixo: 'baixoEletrico', micro: [0, -.04, -.12, -.14], solto: true, antecipa: true, bat: { tamborim: 'X.x.xX.x.X.xX.x.', pandeiroTapa: '....X.......X...', pandeiroGrave: 'x......xx......x', pandeiro: 'oxxo.xxooxxo.xx.', repiqueMao: '..xo.xX...xoxX.x', tanta: 'o..xX..xo..xX.x.', ganza: 'XoxoXoxoXoxoXoxo', surdo2: 'x.......x.......', surdo: '....X.......X..o' }, pb: ['R..55..R', 'R..55..RR..55.5R', 'R.g55..R'], ph: ['x.x..x.o.x..x.x.', 'X..x.x.o.x.X.x..'], harm2: 'cavaco', ph2: ['XwXwXXwXwXwXXwXw', 'XwxwXxwXwxwXXwxX'] }),
  enredo: E('Samba-enredo', 'brasil', 132, 2, 4, { harm: 'cavaco', baixo: 'baixoEletrico', micro: [0, -.03, -.08, -.1], solto: true, antecipa: true, bat: { tamborim: 'X.x.xX.x.X.xX.x.', agogoAlto: 'x..x..x.....x...', agogoBaixo: '.........x....x.', repique: 'x..ox.xo..xox.xo', caixaSamba: 'XooxXoxoXooxXoxo', ganza: 'XoxoXoxoXoxoXoxo', surdoAbafado: '......x....x..x.', surdo2: 'X.......X.......', surdo: '....X.......X...' }, pb: ['R..55..R', 'R...5..R'], ph: ['XwXwXXwXwXwXXwXw', 'XwxwXxwXwxwXXwxX'], harm2: 'violao', ph2: 'x..x.x.o.x..x.x.' }),
  bossa: E('Bossa nova', 'brasil', 68, 2, 4, { harm: 'violao', baixo: 'baixoAcustico', antecipa: true, bat: { aro: 'x..x..x...x..x..', ganza: 'xoxoxoxoxoxoxoxo', bumbo: 'x..xx..xx..xx..x' }, pb: 'R..55..R', ph: 'o..o..o...o..o..', harm2: 'nenhum', ph2: 'o.......' }),
  baiao: E('Baião', 'brasil', 100, 2, 4, { harm: 'sanfona', baixo: 'baixoEletrico', bat: { trianguloAberto: '..X...X.', trianguloFechado: 'xo.xxo.x', bacalhau: '....o.X.', zabumba: 'X..X....' }, pb: 'R..5..8.', ph: ['x..x..x.', '..x..xx.'], harm2: 'violao', ph2: 'x..x..xx' }),
  xote: E('Xote', 'brasil', 72, 2, 4, { harm: 'sanfona', baixo: 'baixoEletrico', bat: { trianguloAberto: '..X...X.', trianguloFechado: 'x..xx..x', bacalhau: '....X..o', zabumba: 'X.....xx' }, pb: 'R..R5.5.', ph: '..x...x.', harm2: 'violao', ph2: 'x.x...x.' }),
  ijexa: E('Ijexá', 'brasil', 88, 2, 4, { harm: 'violao', baixo: 'baixoEletrico', antecipa: true, bat: { agogoAlto: 'x.x.......x.x...', agogoBaixo: '.....x.x.......x', ganza: 'XoxoXoxoXoxoXoxo', congaTapa: '..x...o...x...o.', conga: '......xx......xx', surdo: 'x...x...x...x...' }, pb: 'R..R5...', ph: 'o..o..x...o...x.', harm2: 'limpa', ph2: '..x...x.' }),
  maracatu: E('Maracatu', 'brasil', 92, 2, 4, { harm: 'violao', baixo: 'baixoEletrico', bat: { agogoBaixo: 'x..x..x.x.x..x..', ganza: 'XoxoXoxoXoxoXoxo', caixaSamba: 'xooxooxoxooxooxo', alfaia: 'X..x..X...x.X...' }, pb: 'R..R..5.', ph: ['o.....x.', '..x...x.'], harm2: 'sanfona', ph2: 'o.......' }),
  funk: E('Funk', 'funk', 104, 4, 4, { harm: 'limpa', baixo: 'baixoEletrico', kit: 1, bat: { chimbal: 'XoxoXoxoXoxoXo.o', aberto: '..............x.', caixa: '....X..o.o..X..o', bumbo: 'X.x.......x..x..' }, pb: 'R.gR..8...R.7.8.', ph: ['..x..xx...x..x..', '....x.xx....x.x.'], harm2: 'clavinete', ph2: 'x..x..x...xx..x.' }),
  arrastado: E('Funk arrastado', 'funk', 82, 4, 4, { harm: 'limpa', baixo: 'baixoEletrico', kit: 1, suingue: .58, bat: { chimbal: 'x.xox.x.x.xox.x.', caixa: '....X..o.o..X...', bumbo: 'X..x...x..x.....' }, pb: 'R..R...5..R.7...', ph: ['....x..x....x...', '....x.......x.x.'], harm2: 'eletrico', ph2: ['o......x..x.....', '..x....o........'] }),
  discofunk: E('Disco funk', 'funk', 114, 4, 4, { harm: 'limpa', baixo: 'baixoSynth', kit: 2, bat: { aberto: '..x...x...x...x.', chimbal: 'x..xx..xx..xx..x', palmas: '....x.......x...', caixa: '....x.......x...', bumbo: 'X...X...X...X...' }, pb: 'R.8.R.8.R.8.R.78', ph: 'x.xx.xx.x.xx..x.', harm2: 'eletrico', ph2: 'o.....o.........' }),
};
const Familias = { rock: 'Rock', jazz: 'Jazz', brasil: 'Ritmos brasileiros', funk: 'Funk' };
// Viradas: ocupam o fim do compasso. "cala" some durante a virada; "ataque" vem no compasso seguinte.
const VIRADA = {
  rock: { 4: { caixa: 'XoxxX...', tomAlto: '....xXx.', tomGrave: '......xX' }, 3: { caixa: 'X.xX..', tomAlto: '....x.', tomGrave: '.....X' }, cala: ['chimbal', 'aberto', 'bumbo', 'aro'], ataque: 'ataque' },
  jazz: { 3: { caixa: 'o.xxox', bumbo: '.....X' }, 4: { caixa: '..xox.xx' }, cala: [] },
  brasil: { 4: { repique: 'x.xxx.xX', surdo2: '....x.x.' }, 3: { repique: 'x.xxxx' }, cala: ['tamborim', 'aro', 'agogoAlto', 'agogoBaixo'] },
  funk: { 4: { caixa: 'X.ooX.xX', tomGrave: '..x..x..' }, 3: { caixa: 'x.xxxx' }, cala: ['bumbo', 'palmas'], ataque: 'ataque' },
};
VIRADA.forro = { 4: { bacalhau: 'x.xxx.xX', zabumba: 'X..X..X.' }, 3: {}, cala: [] };

// ---------- Progressões ----------
const Prontas = [
  ['rock', 'Quatro acordes, maior', 'G|D|Em|C|G|D|C|C', 7, 0], ['rock', 'Quatro acordes, menor', 'Am|F|C|G|Am|F|C|G', 9, 1],
  ['rock', 'Blues de 12 compassos', 'A7|D7|A7|A7|D7|D7|A7|A7|E7|D7|A7|E7', 9, 0], ['rock', 'Mixolídio', 'D|C|G|D|D|C|G|A', 2, 0], ['rock', 'Menor descendo', 'Am|G|F|E7|Am|G|F E7|Am', 9, 1],
  ['jazz', 'II V I maior', 'Dm7|G7|C7M|C7M|Dm7|G7|C7M|A7(b9)', 0, 0], ['jazz', 'II V I menor', 'Bm7(b5)|E7(b9)|Am7|Am7|Bm7(b5)|E7(b9)|Am6|Am6', 9, 1],
  ['jazz', 'Blues jazz', 'F7|Bb7|F7|Cm7 F7|Bb7|B°|F7|Am7(b5) D7(b9)|Gm7|C7|F7 D7|Gm7 C7', 5, 0],
  ['jazz', 'Anatole, parte A', 'Bb7M G7|Cm7 F7|Dm7 G7|Cm7 F7|Bb7 Bb7/D|Eb7M E°|Dm7 G7|Cm7 F7', 10, 0], ['jazz', 'Modal de 32 compassos', 'Dm7|%|%|%|%|%|%|%|Dm7|%|%|%|%|%|%|%|Ebm7|%|%|%|%|%|%|%|Dm7|%|%|%|%|%|%|%', 2, 1],
  ['brasil', 'Samba em menor', 'Am7|%|Dm7|%|E7(b9)|%|Am7|E7(b9)|Am7|A7(b9)|Dm7|%|Bm7(b5)|E7(b9)|Am7|E7(b9)', 9, 1], ['brasil', 'Samba em maior', 'C6|A7|Dm7|G7|Em7|A7|Dm7|G7|C7|%|F7M|Fm6|Em7|A7|Dm7|G7', 0, 0],
  ['brasil', 'Bossa em maior', 'D7M|%|E7|%|Em7|A7|D7M|A7(b9)|D7M|%|G7M|Gm6|F#m7|B7(b9)|Em7|A7', 2, 0], ['brasil', 'Baião mixolídio', 'G7|%|C7|G7|G7|F|C7|G7', 7, 0],
  ['brasil', 'Xote em menor', 'Am|%|Dm|%|G7|%|C|E7|Am|%|Dm|%|E7|%|Am|%', 9, 1],
  ['funk', 'Um acorde só', 'E9|%|%|%|%|%|%|%', 4, 0], ['funk', 'Dórico', 'Em7|A7|Em7|A7|Em7|A7|Em7|A7', 4, 1], ['funk', 'Com ponte', 'E9|%|%|%|%|%|%|%|A9|%|%|%|A9|%|B7(#9)|%', 4, 0], ['funk', 'Menor com virada', 'Am7|%|Am7|D9|Am7|%|Fm7 Bb9|E7(#9)', 9, 1],
];
// Blocos de 4 compassos para o sorteio, em Dó maior ou Lá menor. O último grupo fecha a volta.
const BLOCOS = {
  rock: [[['C|G|Am|F', 'C|Bb|F|C', 'C|F|C|G', 'C|Em|F|G', 'C|C|F|F'], ['Am|F|C|G', 'F|G|Am|G', 'F|C|G|G', 'Dm|F|C|G'], ['F|G|C|G', 'F|Fm|C|G', 'Bb|F|C|G']], [['Am|F|C|G', 'Am|G|F|G', 'Am|C|G|D', 'Am|Am|F|G', 'Am|C|D|F'], ['F|G|Am|Am', 'Dm|Am|F|G', 'F|C|G|Am'], ['Dm|F|E7|E7', 'F|G|Am|E7', 'Am|G|F|E7']]],
  jazz: [[['C7M|Am7|Dm7|G7', 'C7M A7|Dm7 G7|Em7 A7|Dm7 G7', 'C7M|C#°|Dm7|G7', 'C7M|Bm7(b5) E7(b9)|Am7|Gm7 C7'], ['F7M|Fm7 Bb7|C7M|A7(b9)', 'Gm7|C7|F7M|F7M', 'Am7|D7|Dm7|G7', 'E7|E7|A7|A7'], ['Dm7|G7|C6|Dm7 G7', 'Em7(b5) A7(b9)|Dm7|G7|C7M', 'F7M Fm6|Em7 A7|Dm7 G7|C6 G7']], [['Am7|Bm7(b5) E7(b9)|Am7|Am7', 'Am7|F7|Bm7(b5)|E7(b9)', 'Dm7|G7|C7M|F7M'], ['Dm7|G7|C7M|C7M', 'Gm7|C7|F7M|F7M', 'Dm7|Dm7|Am7|A7(b9)'], ['Bm7(b5)|E7(b9)|Am6|E7(b9)', 'F7|E7(b9)|Am7|Bm7(b5) E7(b9)']]],
  brasil: [[['C7M|A7(b9)|Dm7|G7', 'C6|C#°|Dm7|G7', 'C7M|C7M|D7|D7', 'C7M|Gm7 C7|F7M|Fm6'], ['F7M|Fm6|Em7|A7(b9)', 'Gm7|C7|F7M|Bb7', 'Am7|D7|Dm7|G7'], ['Dm7|G7|C6|G7', 'Em7|A7|Dm7 G7|C6', 'D7|G7|C6|A7']], [['Am7|Am7|Dm7|E7(b9)', 'Am7|A7(b9)|Dm7|G7', 'Am6|F7|Bm7(b5)|E7(b9)'], ['Dm7|G7|C7M|F7M', 'Dm7|Am7|B7|E7(b9)', 'Gm7|C7|F7M|E7'], ['Bm7(b5)|E7(b9)|Am7|E7(b9)', 'F7|E7(b9)|Am6|E7(b9)']]],
  funk: [[['C9|%|%|%', 'C9|%|F9|%', 'C7|Bb|F|C7', 'C9|C9|C9|G7(#9)'], ['F9|%|C9|%', 'F9|%|%|G9', 'Eb9|F9|C9|%'], ['F9|F9|G7(#9)|%', 'Ab9|G7(#9)|C9|%']], [['Am7|D9|Am7|D9', 'Am7|%|%|%', 'Am7|%|C7|D7', 'Am7|G|D9|Am7'], ['Dm7|%|Am7|%', 'F7M|%|Em7|%', 'Dm7|Em7|Am7|%'], ['F9|E7(#9)|Am7|%', 'Dm7|%|E7(#9)|%']]],
};
function sortear(familia, n, tom, menor) {
  const g = BLOCOS[familia][menor ? 1 : 0], um = l => l[Math.floor(Math.random() * l.length)];
  const A = um(g[0]), B = um(g[1]), C = um(g[2]), q = Math.ceil(n / 4);
  let l = q === 1 ? [um([...g[0], ...g[2]])] : Array.from({ length: q }, (_, i) => i === q - 1 ? C : q > 4 && i >= q / 2 && i < q * .75 ? B : i % 2 ? (q <= 3 ? B : C) : A);
  return transpor(l.join('|').split('|').map(lerCompasso), (tom - (menor ? 9 : 0) + 12) % 12).slice(0, n);
}

// ---------- A banda ----------
const FORCA = { X: 1, x: .7, o: .32 };
const impulsos = new Map();
function ambiente(ctx) {
  if (!impulsos.has(ctx.sampleRate)) {
    const n = Math.round(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = raiz.Sons.dado(20 + c); let lp = 0; for (let i = 0; i < n; i++) { lp += .45 * ((r() * 2 - 1) - lp); d[i] = lp * Math.exp(-i / ctx.sampleRate / .2); } for (const [ms, g] of c ? [[9, 2.2], [17, -1.6], [26, 1.3], [39, -.9]] : [[7, 2.2], [14, 1.7], [23, -1.4], [34, 1]]) d[Math.round(ms * ctx.sampleRate / 1000)] += g; }
    impulsos.set(ctx.sampleRate, b);
  }
  const c = ctx.createConvolver(); c.buffer = impulsos.get(ctx.sampleRate); return c;
}
const ESCALA = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]];
const PAN = { chimbal: .25, aberto: .25, ride: -.3, tomAlto: .2, tomGrave: -.3, surdo2: -.25, repique: .35, repiqueMao: .35, tanta: -.15, surdo: .05, caixaSamba: -.1, reco: .4, cuicaAlta: .35, cuicaBaixa: .35, tamborim: .3, pandeiro: -.3, pandeiroTapa: -.3, pandeiroGrave: -.2, ganza: .4, agogoAlto: -.25, agogoBaixo: -.25, trianguloAberto: .3, trianguloFechado: .3, conga: -.3, congaTapa: -.3, sino: .2 };

class Motor {
  constructor(ctx, destino) {
    this.ctx = ctx; this.saida = ctx.createGain();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = .006; comp.release.value = .16; comp.knee.value = 8;
    const mesa = ctx.createGain(); mesa.gain.value = .5;
    mesa.connect(comp).connect(this.saida).connect(destino || ctx.destination);
    const sala = ambiente(ctx); sala.connect(mesa);
    this.canal = {}; this.pan = {}; this.medidor = {}; this.distorce = {};
    for (const [k, envio] of [['bat', .05], ['perc', .22], ['baixo', 0], ['harm', .16], ['harm2', .16]]) {
      const g = ctx.createGain(), pan = ctx.createStereoPanner(), med = ctx.createAnalyser(); med.fftSize = 1024;
      g.connect(pan).connect(mesa); pan.connect(med); this.canal[k] = g; this.pan[k] = pan; this.medidor[k] = med;
      if (k === 'perc') { const c = ctx.createDynamicsCompressor(), v = ctx.createGain(); c.threshold.value = -32; c.ratio.value = 8; c.attack.value = .004; c.release.value = .09; v.gain.value = .3; pan.connect(c).connect(v).connect(mesa); }
      if (envio) { const e = ctx.createGain(); e.gain.value = envio; pan.connect(e).connect(sala); }
    }
    this.pans = {}; this.soando = { harm: [], harm2: [], baixo: [] }; this.vozes = {}; this.media = {}; this.ult = {}; this.grave = 36; this.virada = false; this.meta = null;
  }
  // guitarra com drive: distorce o acorde inteiro, depois tira o chiado como um falante
  drive(canal, gravada) {
    if (gravada) return this.cola(canal);
    if (this.distorce[canal]) return this.distorce[canal];
    const ctx = this.ctx, d = ctx.createWaveShaper(), curva = new Float32Array(1025), corta = ctx.createBiquadFilter(), grave = ctx.createBiquadFilter(), meio = ctx.createBiquadFilter(), v = ctx.createGain();
    for (let i = 0; i < 1025; i++) { const x = (i - 512) / 512; curva[i] = Math.tanh(7 * x + .25) - Math.tanh(.25); }
    d.curve = curva; d.oversample = '4x'; corta.type = 'lowpass'; corta.frequency.value = 3600; grave.type = 'highpass'; grave.frequency.value = 95; meio.type = 'peaking'; meio.frequency.value = 850; meio.gain.value = -3; v.gain.value = .3;
    d.connect(grave).connect(meio).connect(corta).connect(v).connect(this.canal[canal]);
    return this.distorce[canal] = d;
  }
  // a guitarra gravada já vem do amplificador, nota por nota: aqui as notas do acorde só se misturam um pouco
  cola(canal) {
    const k = canal + 'g'; if (this.distorce[k]) return this.distorce[k];
    const d = this.ctx.createWaveShaper(), curva = new Float32Array(1025); for (let i = 0; i < 1025; i++) curva[i] = Math.tanh(1.8 * (i - 512) / 512) / 1.8;
    d.curve = curva; d.oversample = '4x'; d.connect(this.canal[canal]); return this.distorce[k] = d;
  }
  volumes(e) {
    const t = this.ctx.currentTime, solo = Object.values(e.solo).some(Boolean);
    for (const k in this.canal) { this.canal[k].gain.setTargetAtTime(e.mudo[k] || (solo && !e.solo[k]) ? 0 : (e.vol[k] / 75) ** 2, t, .015); this.pan[k].pan.setTargetAtTime(e.pan[k] / 100, t, .015); }
  }
  nivel(k) { const d = this.onda ||= new Float32Array(1024); this.medidor[k].getFloatTimeDomainData(d); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); return p; }
  desligar() { const t = this.ctx.currentTime; this.saida.gain.setTargetAtTime(0, t, .025); setTimeout(() => this.saida.disconnect(), 250); }
  bater(som, forca, t, kit) {
    const P = Percussao[som], n = P.naipe || 1;
    if (!this.pans[som]) this.pans[som] = Array.from({ length: n }, (_, i) => { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, (PAN[som] || 0) + (i - (n - 1) / 2) * .35)); p.connect(this.canal[P.perc ? 'perc' : 'bat']); return p; });
    for (let i = 0; i < n; i++) {
      const p = percussao(this.ctx, som, kit); if (!p) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = p.buffer; s.playbackRate.value = (1 + (i - (n - 1) / 2) * .035) * (1 + (Math.random() - .5) * .02);
      g.gain.value = p.v * forca * (.88 + Math.random() * .2) / Math.pow(n, .6);
      // batida fraca também soa mais escura
      if (forca < .5) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5200; s.connect(f).connect(g); } else s.connect(g);
      g.connect(this.pans[som][i]); s.start(t + (i ? .002 + Math.random() * .011 : 0));
      if (som === 'aberto') this.chimbal = g; else if ((som === 'chimbal' || som === 'pe') && this.chimbal) { this.chimbal.gain.setTargetAtTime(0, t, .008); this.chimbal = null; }
    }
  }
  calar(canal, t, rapido = .025) { for (const v of this.soando[canal]) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, rapido); v.s.stop(t + .3); } this.soando[canal] = []; }
  tocarNota(canal, inst, midi, forca, t, dur) {
    const I = Instrumentos[inst], som = nota(this.ctx, inst, midi); if (!som) return;
    const { buffer, vel, v, laco, gravada } = som, s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = buffer; s.playbackRate.value = vel; s.loop = !!laco; if (laco?.length) [s.loopStart, s.loopEnd] = laco;
    s.connect(g).connect(I.drive ? this.drive(canal, gravada) : this.canal[canal]); s.start(t);
    const pico = v * forca;
    if (laco) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + .018); } else g.gain.setValueAtTime(pico, t);
    if (dur) { g.gain.setTargetAtTime(0, t + dur, .03); s.stop(t + dur + .3); } else this.soando[canal].push({ s, g });
  }
  // posição do acorde mais perto da anterior, para a harmonia andar sem saltos
  montar(ac, e, canal = 'harm') {
    const I = Instrumentos[e[canal]], iv = TIPOS[ac.q][0], centro = I.centro || 62;
    if (I.quinta) { const f = 40 + (ac.r - 4 + 12) % 12, q = iv.find(i => i >= 6 && i <= 8) || 7; return this.vozes[canal] = [f, f + q, f + 12]; }
    let n = iv.slice();
    if (n.length === 4 && Estilos[e.estilo].familia === 'jazz' && n.includes(7) && n[3] >= 10) { const nove = (ac.r + 2) % 12; if (ESCALA[e.menor ? 1 : 0].includes((nove - e.tom + 12) % 12)) n = [...n.slice(1), 14]; }
    if (n.length > 4) n = n.slice(1);
    if (n.length > 4) n = n.filter(i => i !== 7);
    const pcs = [...new Set(n.map(i => (ac.r + i) % 12))], alvo = this.media[canal] || centro;
    let melhor, nota0 = 1e9;
    for (let b = centro - 10; b <= centro + 4; b++) {
      if (!pcs.includes(b % 12)) continue;
      const v = pcs.map(p => b + (p - b % 12 + 12) % 12).sort((x, y) => x - y), m = v.reduce((x, y) => x + y) / v.length, c = Math.abs(m - alvo) + .5 * Math.abs(m - centro);
      if (c < nota0) { nota0 = c; melhor = v; this.novaMedia = m; }
    }
    this.media[canal] = this.novaMedia;
    // nas cordas o acorde é aberto, como a mão monta no braço; fechado, soaria como piano
    if (I.corda) { if (melhor.length === 3) melhor = [...melhor, melhor[0] + 12]; const k = melhor.length - 2; if (k > 0) melhor = [melhor[k] - 12, ...melhor.filter((_, i) => i !== k)].sort((x, y) => x - y); }
    return this.vozes[canal] = melhor;
  }
  acorde(ac, e, t, forca, dur, canal = 'harm') {
    const I = Instrumentos[e[canal]], v = this.montar(ac, e, canal), dedos = I.dedos || 0;
    this.calar(canal, t);
    // palhetada para baixo nos ataques fortes, para cima nos outros
    const ordem = dedos && e[canal] !== 'violao' && (this.mao = !this.mao) ? v.slice().reverse() : v;
    ordem.forEach((m, i) => this.tocarNota(canal, e[canal], m, forca * (I.drive ? .5 : 1.15 / Math.sqrt(v.length)) * (.92 + Math.random() * .12), t + i * dedos * (.8 + Math.random() * .4), dur));
  }
  // um acompanhamento (harm ou harm2) neste passo
  acompanhar(canal, ph, e, t, { s, pos, muda, ac, agora, dur }) {
    if (!Instrumentos[e[canal]]) return this.calar(canal, t, .05);
    const h = ph[pos % ph.length], igual = (a, b) => a && b && a.r === b.r && a.q === b.q && a.b === b.b;
    if (/[1-4]/.test(h)) { if (muda || !this.vozes[canal] || !igual(this.ult[canal], agora)) { this.montar(agora, e, canal); this.calar(canal, t, .08); } this.ult[canal] = agora; const v = this.vozes[canal]; this.tocarNota(canal, e[canal], v[Math.min(h - 1, v.length - 1)] + (h - 1 >= v.length ? 12 : 0), .75, t); }
    else if (/[oxXw]/.test(h) || (muda && s > 0)) { this.ult[canal] = agora; this.acorde(agora, e, t, { x: .72, X: .95, w: .3 }[h] || .8, /[xXw]/.test(h) ? Math.min(.24, dur * (h === 'w' ? .7 : 1.1)) : 0, canal); }
    else if (h === '-' || (muda && !igual(this.ult[canal], ac))) { this.calar(canal, t, .05); this.ult[canal] = null; }
  }
  grau(ac, g) {
    const iv = TIPOS[ac.q][0], raizM = 28 + ((ac.b ?? ac.r) - 4 + 12) % 12;
    if (g === 'R' || g === 'g') return raizM;
    if (g === '8') return raizM + 12;
    const i = g === '3' ? iv.find(x => x >= 3 && x <= 5) ?? 12 : g === '5' ? iv.find(x => x >= 6 && x <= 8) ?? 7 : g === '6' ? 9 : iv.find(x => x === 10 || x === 11) ?? 12;
    const m = 28 + (ac.r - 4 + 12) % 12 + i; return m > 45 ? m - 12 : m;
  }
  andar(ac, prox, primeira, ultima) {   // walking bass: fundamental, notas do acorde, e um semitom antes do próximo
    const raizM = this.grau(ac, 'R'), ult = this.grave;
    let m;
    if (primeira) m = Math.abs(raizM + 12 - ult) < Math.abs(raizM - ult) && raizM + 12 <= 45 ? raizM + 12 : raizM;
    else if (ultima) { const a = this.grau(prox, 'R'), alvo = Math.abs(a + 12 - ult) < Math.abs(a - ult) && a + 12 <= 45 ? a + 12 : a; m = alvo + (Math.random() < .2 ? 7 : ult > alvo ? 1 : -1); if (m === ult) m = alvo + (ult > alvo ? -1 : 1); }
    else {
      const notas = []; for (const i of TIPOS[ac.q][0].filter(i => i < 12)) for (const o of [-12, 0, 12]) { const x = 28 + (ac.r - 4 + 12) % 12 + i + o; if (x >= 28 && x <= 48 && x !== ult) notas.push(x); }
      notas.sort((a, b) => Math.abs(a - ult) - Math.abs(b - ult)); m = notas[Math.floor(Math.random() * Math.min(3, notas.length))] ?? raizM;
    }
    return this.grave = Math.max(28, m);
  }
  // Toca um passo. volta conta os compassos desde o começo (para desenhos de 2 compassos); c é o compasso da cifra.
  passo(e, volta, c, s, t) {
    const E = Estilos[e.estilo], pc = E.tempos * E.div, dur = 60 / e.bpm / E.div;
    const atraso = E.div === 4 ? (E.micro ? E.micro[s % 4] : s % 2 ? ((E.suingue || .5) - .5) * 2 : 0) * dur : 0;
    t = Math.max(this.ctx.currentTime, t + atraso);
    const solta = () => t + Math.random() * .004;
    // bateria
    const forro = e.estilo === 'baiao' || e.estilo === 'xote', V = VIRADA[forro ? 'forro' : E.familia], n = e.comp.length;
    const vira = e.viradas && e.bat.some(([, p]) => /[Xxo]/.test(p)) && ((c + 1) % e.viradas === 0 || (c === n - 1 && n >= 4));
    const fim = V[E.div], tam = 2 * E.div, k = s - (pc - tam), naVirada = vira && k >= 0;
    for (const [som, p] of e.bat) {
      const f = FORCA[p[(volta % (p.length / pc)) * pc + s]];
      if (f && !(naVirada && (V.cala.includes(som) || fim[som]))) {
        const fantasma = E.solto && f < .5;
        if (!fantasma || Math.random() > .14) this.bater(som, fantasma ? f * (.75 + Math.random() * .7) : f, solta(), e.kit);
      }
    }
    if (naVirada) for (const som in fim) { const f = FORCA[fim[som][k]]; if (f) this.bater(som, f * .9, solta(), e.kit); }
    if (s === 0) { if (this.virada && V.ataque) this.bater(V.ataque, .8, t, e.kit); this.virada = vira; }
    // acordes deste ponto
    const lista = efetivo(e.comp, c), entra = ENTRA[E.tempos][Math.max(0, lista.length - 1)].map(x => Math.round(x * E.div));
    if (!lista.length) return;
    let i = 0; while (i + 1 < lista.length && entra[i + 1] <= s) i++;
    const muda = entra[i] === s, ac = lista[i], fimAc = i + 1 < lista.length ? entra[i + 1] : pc;
    const prox = i + 1 < lista.length ? lista[i + 1] : efetivo(e.comp, (c + 1) % n)[0], ultimo = s === fimAc - 1;
    const agora = E.antecipa && ultimo && fimAc - entra[i] >= E.div ? prox : ac;
    if (s === 0 || !this.sorte) { const um = p => Array.isArray(p) ? p[Math.floor(Math.random() * p.length)] : p; this.sorte = { ph: um(E.ph), ph2: um(E.ph2), pb: um(E.pb) }; }
    const onde = { s, pos: volta * pc + s, muda, ac, agora, dur };
    this.acompanhar('harm', this.sorte.ph, e, t, onde);
    this.acompanhar('harm2', this.sorte.ph2, e, t, onde);
    // baixo
    const pb = this.sorte.pb;
    if (pb === 'anda' && Instrumentos[e.baixo]) {
      if (muda || s % E.div === 0) {
        const m = this.andar(ac, prox || ac, muda, fimAc - s <= E.div);
        this.calar('baixo', t, .02); this.tocarNota('baixo', e.baixo, m, muda ? .95 : .82, solta());
      }
      return;
    }
    let b = pb[((volta % (pb.length / pc)) * pc + s) % pb.length];
    if (muda && s > 0) b = 'R';
    if (b === '.' || !Instrumentos[e.baixo]) return;
    this.calar('baixo', t, .015);
    if (b !== '-') this.tocarNota('baixo', e.baixo, this.grau(agora, b), b === 'g' ? .3 : s ? .8 : .95, solta(), b === 'g' ? .03 : 0);
  }
}
// batida editável de um ritmo: [[som, passos], ...], todas as linhas do mesmo tamanho
function batida(estilo) {
  const E = Estilos[estilo], pc = E.tempos * E.div, l = Object.entries(E.bat), n = Math.max(...l.map(([, p]) => p.length), E.tempos === 2 ? pc * 2 : pc);
  return l.map(([s, p]) => [s, p.repeat(n / p.length)]);
}
// tudo o que esta configuração pode tocar, para baixar antes: batida, viradas, contagem e instrumentos
const sonsDe = e => { const V = VIRADA[e.estilo === 'baiao' || e.estilo === 'xote' ? 'forro' : Estilos[e.estilo].familia]; return [...e.bat.map(l => l[0]), ...(e.viradas ? [...Object.keys(V[Estilos[e.estilo].div] || {}), V.ataque] : []), e.baixo, e.harm, e.harm2].filter(Boolean); };
raiz.Banda = { sonsDe, MAX_ACORDES, ENTRA, TIPOS, Estilos, Familias, Prontas, Motor, lerAcorde, lerCompasso, lerCifra, tonica, nomeNota, partes, transpor, efetivo, sortear, batida };
})(typeof window === 'undefined' ? globalThis : window);
